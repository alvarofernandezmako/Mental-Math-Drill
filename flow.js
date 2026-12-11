// Flow mode: zetamac-style sums on prices, no board.
//
// Every number is a price on the tick, in integer cents, so every answer is exact. A question is a signed sum of
// 2 to 4 prices, shaped like the combos on the board: a spread or straddle (2 legs), a fly (+1 -2 +1) or a
// 3-leg package, a condor (+1 -1 -1 +1) or an iron structure (+1 +1 -1 -1).
// Prices cover everything from a one-tick wing to a 200 future. Most legs in a question sit near a shared
// scale (like the options on one board); the rest are drawn from the whole range.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const B = node ? require('./board.js') : root.MMBoard;
  const SH = node ? require('./sheet.js') : root.MMSheet;
  const { fmt } = B;

  const MIN = 5, MAX = 20000;            // cents: 0.05 to 200.00
  const logUniform = (rng, lo, hi) => Math.exp(Math.log(lo) + rng() * (Math.log(hi) - Math.log(lo)));

  // a price on the tick, at least one tick
  function price(rng, tick, scale) {
    const c = rng() < 0.7 ? scale * (0.25 + 1.5 * rng()) : logUniform(rng, MIN, MAX);
    return Math.max(tick, Math.round(c / tick) * tick);
  }

  // shapes: coefficients on the legs, in the order they are shown
  const SHAPES = [
    { name: '2 legs', coefs: [1, 1], w: 3 },
    { name: '2 legs', coefs: [1, -1], w: 3 },
    { name: '3 legs', coefs: [1, -2, 1], w: 2 },
    { name: '3 legs', coefs: [1, 1, -1], w: 1 },
    { name: '3 legs', coefs: [1, -1, -1], w: 1 },
    { name: '4 legs', coefs: [1, -1, -1, 1], w: 1.5 },
    { name: '4 legs', coefs: [1, 1, -1, -1], w: 1.5 },
  ];

  // maxLegs (2 to 4): only ask sums with at most that many legs
  function nextQuestion(tick, rng, prevText, maxLegs) {
    rng = rng || Math.random;
    const shapes = SHAPES.filter(s => s.coefs.length <= (maxLegs || 4));
    let r = rng() * shapes.reduce((s, x) => s + x.w, 0), shape = shapes[0];
    for (const s of shapes) { r -= s.w; if (r < 0) { shape = s; break; } }
    for (let tries = 0; ; tries++) {
      const scale = logUniform(rng, 20, MAX / 1.75);   // so scale x 1.75 stays inside the range
      const vals = shape.coefs.map(() => price(rng, tick, scale));
      // a plain difference is usually quoted big minus small; keep a negative answer now and then
      if (shape.coefs.length === 2 && shape.coefs[1] < 0 && vals[0] < vals[1] && rng() < 0.85) vals.reverse();
      if (shape.coefs.length === 2 && vals[0] === vals[1]) continue;
      const answer = shape.coefs.reduce((s, c, i) => s + c * vals[i], 0);
      // credits happen, but most combos are paid for: redraw most negative sums
      if (answer < 0 && rng() < 0.8 && tries < 20) continue;
      const text = exprText(shape.coefs, vals);
      if (text === prevText && tries < 20) continue;
      return { shape: shape.name, coefs: shape.coefs, vals, answer, text };
    }
  }

  // "20.19 − 2 × 7.10 + 1.58"
  function exprText(coefs, vals) {
    return coefs.map((c, i) => {
      const n = Math.abs(c) === 1 ? fmt(vals[i]) : `${Math.abs(c)} × ${fmt(vals[i])}`;
      if (i === 0) return (c < 0 ? '−' : '') + n;
      return (c < 0 ? ' − ' : ' + ') + n;
    }).join('');
  }

  // ---------------------------------------------------------------- TTF-sheet numbers
  // The legs are real prices off a TTF-style sheet (futures 25-95, strikes 0.50 or 1.00 apart, 1-3 monthly
  // expiries, vols 40-90 with skew), picked the way the structure would pick them: a fly is three strikes in a row,
  // a condor four, a calendar the same strike in two months. A fresh hidden sheet every 8 sums.
  const pickI = (rng, n) => Math.floor(rng() * n);
  let sheetCache = null;
  function hiddenSheet(rng, fresh) {
    if (!sheetCache || fresh) {
      sheetCache = SH.newSheet({ tick: 1, nExp: 1 + pickI(rng, 3), nSide: 4 + pickI(rng, 2), step: rng() < 0.7 ? 0.5 : 1 }, rng);
      sheetCache.used = 0;
    }
    return sheetCache;
  }
  // a strike index near the money (within 2 strikes of the ATM), leaving room for `span` strikes above it
  function nearAtm(rng, x, span, below) {
    const a = SH.atmIndex(x), n = x.rows.length;
    const lo = Math.max(0, a - 2 - (below ? span : 0)), hi = Math.min(n - 1 - span, a + 2);
    return lo + pickI(rng, Math.max(1, hi - lo + 1));
  }
  // returns [{p (cents), tag}] matching the coefficient pattern, plus a description
  function structureLegs(sh, coefs, rng) {
    const e = pickI(rng, sh.exps.length), x = sh.exps[e], R = x.rows;
    const T = rng() < 0.5 ? 'C' : 'P';
    const tag = (r, t) => `${B.fmtK(r.K)}${t}`;
    const key = coefs.join(',');
    const mon = sh.exps.length > 1 ? x.name + ' ' : '';
    if (key === '1,1') {
      const i = nearAtm(rng, x, 1, false), j = rng() < 0.4 ? i : i + 1;
      return { legs: [{ p: R[i].P, t: tag(R[i], 'P') }, { p: R[j].C, t: tag(R[j], 'C') }], what: mon + (i === j ? `${B.fmtK(R[i].K)} straddle` : `${B.fmtK(R[i].K)}/${B.fmtK(R[j].K)} strangle`) };
    }
    if (key === '1,-1') {
      const u = rng();
      if (u < 0.2 && sh.exps.length > 1) { // calendar: same strike, two months
        const e2 = 1 + pickI(rng, sh.exps.length - 1), e1 = pickI(rng, e2), i = SH.atmIndex(sh.exps[e1]);
        const near = sh.exps[e1].rows[i], far = sh.exps[e2].rows[i];
        return { legs: [{ p: far[T], t: tag(far, T) }, { p: near[T], t: tag(near, T) }], what: `${sh.exps[e1].name}/${sh.exps[e2].name} ${B.fmtK(near.K)} ${T === 'C' ? 'call' : 'put'} calendar` };
      }
      const i = nearAtm(rng, x, 2, false), j = i + 1 + pickI(rng, 2);
      if (u < 0.75) {
        const lo = R[i], hi = R[j];
        return T === 'C'
          ? { legs: [{ p: lo.C, t: tag(lo, 'C') }, { p: hi.C, t: tag(hi, 'C') }], what: `${mon}${B.fmtK(lo.K)}/${B.fmtK(hi.K)} call spread` }
          : { legs: [{ p: hi.P, t: tag(hi, 'P') }, { p: lo.P, t: tag(lo, 'P') }], what: `${mon}${B.fmtK(hi.K)}/${B.fmtK(lo.K)} put spread` };
      }
      return { legs: [{ p: R[j].C, t: tag(R[j], 'C') }, { p: R[i].P, t: tag(R[i], 'P') }], what: `${mon}${B.fmtK(R[i].K)}/${B.fmtK(R[j].K)} risk reversal` };
    }
    if (key === '1,-2,1') {
      const broken = rng() < 0.3;
      const i = nearAtm(rng, x, broken ? 3 : 2, true);
      const ks = broken ? (T === 'C' ? [i, i + 2, i + 3] : [i, i + 1, i + 3]) : [i, i + 1, i + 2];
      return { legs: ks.map(k => ({ p: R[k][T], t: tag(R[k], T) })), what: `${mon}${ks.map(k => B.fmtK(R[k].K)).join('/')} ${broken ? 'broken ' : ''}${T === 'C' ? 'call' : 'put'} fly` };
    }
    if (key === '1,-1,-1') { // ladder
      const i = nearAtm(rng, x, 2, true);
      const ks = T === 'C' ? [i, i + 1, i + 2] : [i + 2, i + 1, i];
      return { legs: ks.map(k => ({ p: R[k][T], t: tag(R[k], T) })), what: `${mon}${ks.map(k => B.fmtK(R[k].K)).join('/')} ${T === 'C' ? 'call' : 'put'} ladder` };
    }
    if (key === '1,1,-1') { // seagull-style: buy a put spread's top, buy a call, sell the put below
      const i = nearAtm(rng, x, 2, true);
      return { legs: [{ p: R[i + 1].P, t: tag(R[i + 1], 'P') }, { p: R[i + 2].C, t: tag(R[i + 2], 'C') }, { p: R[i].P, t: tag(R[i], 'P') }], what: `${mon}${B.fmtK(R[i].K)}/${B.fmtK(R[i + 1].K)}/${B.fmtK(R[i + 2].K)} seagull (put spread + call)` };
    }
    if (key === '1,-1,-1,1') {
      const i = nearAtm(rng, x, 3, true), ks = [i, i + 1, i + 2, i + 3];
      return { legs: ks.map(k => ({ p: R[k][T], t: tag(R[k], T) })), what: `${mon}${ks.map(k => B.fmtK(R[k].K)).join('/')} ${T === 'C' ? 'call' : 'put'} condor` };
    }
    if (key === '1,1,-1,-1') { // iron fly / iron condor, as the credit: sell the body, buy the wings
      const i = nearAtm(rng, x, 3, true), fly = rng() < 0.5;
      const a = R[i], b = R[i + 1], c = fly ? R[i + 1] : R[i + 2], d = R[fly ? i + 2 : i + 3];
      return { legs: [{ p: b.P, t: tag(b, 'P') }, { p: c.C, t: tag(c, 'C') }, { p: a.P, t: tag(a, 'P') }, { p: d.C, t: tag(d, 'C') }], what: `${mon}${[a, b, c, d].filter((r, k, arr) => arr.indexOf(r) === k).map(r => B.fmtK(r.K)).join('/')} iron ${fly ? 'fly' : 'condor'} (credit)` };
    }
    throw new Error('no structure for ' + key);
  }

  // like nextQuestion, but every price comes off a TTF-style sheet; prices rounded to the drill's tick
  function nextQuestionSheet(tick, rng, prevText, maxLegs) {
    rng = rng || Math.random;
    const shapes = SHAPES.filter(s => s.coefs.length <= (maxLegs || 4));
    let r = rng() * shapes.reduce((s, x) => s + x.w, 0), shape = shapes[0];
    for (const s of shapes) { r -= s.w; if (r < 0) { shape = s; break; } }
    let sh = hiddenSheet(rng, false);
    if (sh.used >= 8) sh = hiddenSheet(rng, true);
    sh.used++;
    for (let tries = 0; ; tries++) {
      const st = structureLegs(sh, shape.coefs, rng);
      const vals = st.legs.map(l => Math.max(tick, Math.round(l.p / tick) * tick));
      if (vals.length === 2 && vals[0] === vals[1] && tries < 20) continue;
      const answer = shape.coefs.reduce((s, c, i) => s + c * vals[i], 0);
      if (answer < 0 && rng() < 0.8 && tries < 20) continue;
      const text = exprText(shape.coefs, vals);
      if (text === prevText && tries < 20) continue;
      return { shape: shape.name, coefs: shape.coefs, vals, answer, text, what: st.what, legTags: st.legs.map(l => l.t) };
    }
  }

  const api = { SHAPES, nextQuestion, nextQuestionSheet, exprText, MIN, MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MMFlow = api;
})(typeof window !== 'undefined' ? window : globalThis);
