// TTF-style pricing sheet: 1 to 3 monthly expiries of options on gas futures, the way the mock hands it out.
// Each expiry has its own future (a curve, not one price), its own vol with a skew/smile, and the same strikes.
// The sheet shows fair value and delta only.
//
// Everything is in integer cents. Theos are Black-76 values (rates zero) rounded to the tick, and every put comes
// from its call by parity (P = C - F + K, exact), so a call and a put at a strike never disagree. Each expiry is
// shown only if it passes MMBoard.validateBoard: the call curve from (0, F) is strictly decreasing and strictly
// convex, every spread and fly worth at least a tick, every option at least two ticks of time value -- the
// conditions for its prices to come from a real distribution, so nothing on an expiry can be arbed.
// Different months are different futures, so there is no arbitrage between expiries to rule out.
(function (root) {
  'use strict';
  const B = (typeof module !== 'undefined' && module.exports) ? require('./board.js') : root.MMBoard;
  const { bsCall, bsDelta, rnd, rndInt, pick } = B;
  const roundTo = (x, step) => Math.round(x / step) * step;

  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // the next `n` contract months after today, e.g. ['Jan-27', 'Feb-27']
  function monthNames(n, today) {
    const d = today || new Date();
    const out = [];
    for (let i = 1; i <= n; i++) {
      const m = (d.getMonth() + i) % 12, y = d.getFullYear() + Math.floor((d.getMonth() + i) / 12);
      out.push(`${MON[m]}-${String(y % 100).padStart(2, '0')}`);
    }
    return out;
  }

  function volAt(e, K) { // K and e.F in cents
    const m = 100 * Math.log(K / e.F); // moneyness in %
    const sc = 1 / Math.sqrt(1 + e.days / 30);
    return Math.max(0.15, (e.atm + e.skew * sc * m + e.curv * sc * m * m) / 100);
  }

  function priceExpiry(e, strikes, tick) {
    const T = e.days / 365, Fp = e.F / 100;
    const rows = strikes.map(K => {
      const Kp = K / 100, v = volAt(e, K);
      const C = roundTo(bsCall(Fp, Kp, T, v) * 100, tick);
      const dC = Math.round(100 * bsDelta(Fp, Kp, T, v));
      return { K, C, P: C - e.F + K, dC, dP: dC - 100, wC: 2 * tick, wP: 2 * tick, vol: v };
    });
    return { name: e.name, days: e.days, F: e.F, wF: 2 * tick, tick, rows, delta1: 'future' };
  }

  // cfg: { tick (cents), nExp (1..3), nSide (strikes each side, 3..6), step (points: 0.25 | 0.5 | 1) }
  function newSheet(cfg, rng, today) {
    rng = rng || Math.random;
    const tick = cfg.tick, step = cfg.step, stepC = Math.round(step * 100);
    const names = monthNames(cfg.nExp, today);
    for (let attempt = 0; attempt < 20000; attempt++) {
      const F1 = roundTo(rnd(rng, 25, 95) * 100, tick);
      const centre = Math.round(F1 / stepC) * stepC;
      const strikes = [];
      for (let k = -cfg.nSide; k <= cfg.nSide; k++) strikes.push(centre + k * stepC);
      if (strikes[0] <= 0) continue;
      const atm1 = rnd(rng, 40, 90);
      const skew = rnd(rng, -0.4, 1.6), curv = rnd(rng, 0.005, 0.04);
      const front = rndInt(rng, 10, 30);
      let F = F1;
      const exps = [];
      for (let i = 0; i < cfg.nExp; i++) {
        if (i > 0) F = F + roundTo(rnd(rng, -1.5, 1.0) * 100, tick); // the curve: next month a bit away
        exps.push({
          name: names[i], days: front + i * rndInt(rng, 28, 32) + (i > 1 ? 1 : 0),
          F, atm: atm1 * (i === 0 ? 1 : rnd(rng, 0.8, 0.98) ** i), skew, curv,
        });
      }
      // keep every month's future near the strikes, so each month has an at-the-money row
      if (exps.some(e => Math.abs(e.F - centre) > (cfg.nSide - 1) * stepC)) continue;
      exps.forEach(e => { e.atm0 = e.atm; e.F0 = e.F; });
      const sheet = { tick, step, strikes, exps: exps.map(e => priceExpiry(e, strikes, tick)), params: exps };
      if (validateSheet(sheet).length === 0) return sheet;
    }
    throw new Error('could not build a clean sheet');
  }

  function validateSheet(sheet) {
    const errs = [];
    sheet.exps.forEach(x => {
      B.validateBoard(x).forEach(m => errs.push(`${x.name}: ${m}`));
      x.rows.forEach(r => {
        if (!(r.dC > 0 && r.dC < 100)) errs.push(`${x.name}: delta @${r.K}`);
      });
      for (let i = 1; i < x.rows.length; i++) if (x.rows[i].dC > x.rows[i - 1].dC) errs.push(`${x.name}: delta order`);
    });
    return errs;
  }

  // The at-the-money strike index for an expiry (nearest its own future)
  function atmIndex(x) {
    let best = 0;
    x.rows.forEach((r, i) => { if (Math.abs(r.K - x.F) < Math.abs(x.rows[best].K - x.F)) best = i; });
    return best;
  }

  // The market moves: the front future by up to about 1.5 strikes (never off the strikes), the later months by most of that plus a little of their own, each month's vol by up to 2 points. The
  // strikes and days to expiry stay. Only a clean sheet is accepted; if none turns up the sheet is left as it was.
  function moveSheet(sheet, rng) {
    rng = rng || Math.random;
    const tick = sheet.tick, strikes = sheet.strikes, mid = strikes[Math.floor(strikes.length / 2)];
    const stepC = strikes[1] - strikes[0], nSide = Math.floor(strikes.length / 2);
    const p0 = sheet.params[0];
    for (let attempt = 0; attempt < 400; attempt++) {
      // the front future moves up to about 1.5 strikes, and always ends up well inside the strikes
      const room = (nSide - 1.5) * stepC, cap = 1.5 * stepC;
      const lo = Math.max(-cap, mid - room - p0.F), hi = Math.min(cap, mid + room - p0.F);
      let d1 = roundTo(rnd(rng, lo, hi), tick);
      if (Math.abs(d1) < 2 * tick) d1 = (d1 < 0 || (d1 === 0 && rng() < 0.5) ? -1 : 1) * tick * rndInt(rng, 2, 6);
      const params = sheet.params.map((e, i) => {
        // later months: keep their spread to the front month, which jiggles a little and is pulled back to where it started
        const sp = e.F - p0.F, sp0 = (e.F0 || e.F) - (p0.F0 || p0.F);
        const dF = i === 0 ? d1 : roundTo(d1 + rnd(rng, -0.12, 0.12) * 100 - 0.3 * (sp - sp0), tick);
        const base = e.atm0 || e.atm; // pulled back towards where the session started
        const atm = Math.max(25, Math.min(110, e.atm + rnd(rng, -2, 2) - 0.3 * (e.atm - base)));
        return Object.assign({}, e, { F: e.F + dF, atm });
      });
      if (params.some(e => Math.abs(e.F - mid) > (nSide - 1) * stepC)) continue;
      const next = Object.assign({}, sheet, { exps: params.map(e => priceExpiry(e, strikes, tick)), params });
      if (validateSheet(next).length === 0) return next;
    }
    return sheet;
  }

  const api = { newSheet, moveSheet, validateSheet, monthNames, atmIndex, priceExpiry };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MMSheet = api;
})(typeof window !== 'undefined' ? window : globalThis);
