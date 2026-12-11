// Yours / Mine: the speed game on a TTF-style sheet.
// Someone calls a price in a structure: "0.62 bid" or "at 0.58". Against the sheet's fair value:
//   a bid ABOVE fair   -> "Yours" (sell it to them)        a bid at or below fair -> stay quiet
//   an offer BELOW fair -> "Mine" (buy it from them)       an offer at or above fair -> stay quiet
// Saying "Yours" to an offer, or "Mine" to a bid, is always wrong (you can't hit an offer or lift a bid).
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const B = node ? require('./board.js') : root.MMBoard;
  const Q = node ? require('./combos.js') : root.MMCombos;
  const SH = node ? require('./sheet.js') : root.MMSheet;
  const { fmt, fmtK, pick } = B;

  // never called: structures whose price is just the future or a strike (nothing to work out), and put + future
  // and buy-writes, which aren't quoted that way
  const SKIP = new Set(['synthetic', 'conversion', 'box', 'ps', 'bw']);
  const EDGES = [1, 1, 1, 2, 2, 2, 3, 3, 4, 5]; // ticks away from fair: mostly tight

  function sheetTheo(sheet, legs) {
    return legs.reduce((s, l) => s + l.q * (l.k === 'F' ? sheet.exps[l.e].F : sheet.exps[l.e].rows[l.i][l.k]), 0);
  }

  // a structure on one expiry (from the combo library) or a calendar across two
  function structure(sheet, opts, rng, avoid) {
    const nExp = sheet.exps.length;
    for (let tries = 0; tries < 400; tries++) {
      if (opts.calendars && nExp > 1 && rng() < 0.25) {
        const e2 = 1 + Math.floor(rng() * (nExp - 1)), e1 = Math.floor(rng() * e2);
        const a = SH.atmIndex(sheet.exps[e1]);
        const i = Math.max(0, Math.min(sheet.strikes.length - 1, a + pick(rng, [-1, 0, 0, 0, 1])));
        const type = pick(rng, opts.level === 'advanced' ? ['C', 'P', 'S'] : ['C', 'P']); // straddle calendars are advanced
        const n1 = sheet.exps[e1].name, n2 = sheet.exps[e2].name, K = fmtK(sheet.strikes[i]);
        const legs = type === 'S'
          ? [{ e: e1, k: 'C', i, q: -1 }, { e: e1, k: 'P', i, q: -1 }, { e: e2, k: 'C', i, q: 1 }, { e: e2, k: 'P', i, q: 1 }]
          : [{ e: e1, k: type, i, q: -1 }, { e: e2, k: type, i, q: 1 }];
        const what = type === 'S' ? 'straddle' : type === 'C' ? 'call' : 'put';
        const q = {
          label: `${n1}/${n2} ${K} ${what} calendar (buy ${n2}, sell ${n1})`,
          legs, cash: 0, family: 'calendar', familyName: `${what[0].toUpperCase() + what.slice(1)} calendar`,
        };
        q.theo = sheetTheo(sheet, legs);
        if (q.label !== avoid && q.theo >= 6 * sheet.tick) return q;
        continue;
      }
      const e = nExp === 1 ? 0 : (rng() < 0.5 ? 0 : 1 + Math.floor(rng() * (nExp - 1)));
      const x = sheet.exps[e];
      const raw = Q.nextQuestion(x, opts.level, rng);
      if (SKIP.has(raw.family)) continue;
      const label = (nExp > 1 ? x.name + ' ' : '') + raw.label;
      if (label === avoid || raw.theo < 6 * sheet.tick) continue; // keep every called price positive
      return {
        label, legs: raw.legs.map(l => Object.assign({ e }, l)), cash: raw.cash || 0,
        family: raw.family, familyName: raw.familyName, theo: raw.theo,
      };
    }
    throw new Error('no structure');
  }

  // opts: { level: 'simple'|'advanced', calendars: bool }
  function nextCall(sheet, opts, rng, avoid) {
    rng = rng || Math.random;
    const s = structure(sheet, opts, rng, avoid);
    const side = rng() < 0.5 ? 'bid' : 'offer';
    const u = rng();
    const kind = u < 0.6 ? 'good' : u < 0.9 ? 'trap' : 'fair';
    const edge = kind === 'fair' ? 0 : pick(rng, EDGES);
    // good bid: above fair; trap bid: below. good offer: below fair; trap offer: above.
    const sign = kind === 'trap' ? -1 : 1;
    const price = side === 'bid' ? s.theo + sign * edge * sheet.tick : s.theo - sign * edge * sheet.tick;
    return Object.assign(s, { side, kind, edge, price, answer: correctAnswer(side, price, s.theo) });
  }

  // the rule, on its own so the tests can check it independently of how calls are made
  function correctAnswer(side, price, theo) {
    if (side === 'bid') return price > theo ? 'yours' : 'pass';
    return price < theo ? 'mine' : 'pass';
  }

  // "0.62 bid" / "at 0.58"
  function callText(c) { return c.side === 'bid' ? `${fmt(c.price)} bid` : `at ${fmt(c.price)}`; }

  const api = { nextCall, correctAnswer, callText, sheetTheo, SKIP };
  if (node) module.exports = api;
  else root.MMSpeed = api;
})(typeof window !== 'undefined' ? window : globalThis);
