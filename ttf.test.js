// node test/ttf.test.js
// The TTF-style sheet, Flow's sheet numbers and the Yours / Mine calls.
//  1. every sheet (every expiry count, strike step, strikes each side) passes validation, and random portfolios
//     at fair +/- a tick never make a riskless profit on any expiry
//  2. Yours / Mine: the called price is on the tick and positive, its fair value is the legs re-added here, and the
//     expected answer follows the rule worked out independently here (bid > fair: yours, offer < fair: mine)
//  3. Flow on sheet numbers: every leg on the tick, every answer the signed sum
const B = require('../js/board.js');
const SH = require('../js/sheet.js');
const SP = require('../js/speed.js');
const FL = require('../js/flow.js');

let checks = 0, failures = 0;
function ok(cond, msg) { checks++; if (!cond) { failures++; if (failures < 30) console.log('FAIL:', msg); } }

function noArb(x, rng, trials) {
  const n = x.rows.length;
  for (let t = 0; t < trials; t++) {
    const port = { F: 0, C: new Array(n).fill(0), P: new Array(n).fill(0) };
    for (let l = 0, m = 1 + Math.floor(rng() * 5); l < m; l++) {
      const q = Math.floor(rng() * 5) - 2, u = Math.floor(rng() * (2 * n + 1));
      if (u === 2 * n) port.F += q; else if (u < n) port.C[u] += q; else port.P[u - n] += q;
    }
    const half = x.tick; // fair +/- one tick: the tightest market anyone could show off the sheet
    const cost = (q, p) => q * p + Math.abs(q) * half;
    let c = cost(port.F, x.F);
    x.rows.forEach((r, i) => { c += cost(port.C[i], r.C) + cost(port.P[i], r.P); });
    if (port.F + port.C.reduce((s, v) => s + v, 0) < 0) continue;
    const pay = (S) => port.F * S + x.rows.reduce((s, r, i) => s + port.C[i] * Math.max(S - r.K, 0) + port.P[i] * Math.max(r.K - S, 0), 0);
    let minPay = pay(0);
    x.rows.forEach(r => { minPay = Math.min(minPay, pay(r.K)); });
    ok(minPay - c <= 0, `${x.name}: arb ${JSON.stringify(port)}`);
  }
}

const t0 = Date.now();
let sheets = 0, calls = 0, sums = 0, moved = 0;
const answers = { yours: 0, mine: 0, pass: 0 }, fams = {};
for (const nExp of [1, 2, 3]) for (const step of [0.5, 1]) for (const nSide of [3, 4, 5, 6]) {
  for (let seed = 0; seed < 25; seed++) {
    const rng = B.mulberry32(seed * 97 + nExp * 13 + nSide * 7 + step * 1000);
    const sheet = SH.newSheet({ tick: 1, nExp, nSide, step }, rng);
    sheets++;
    ok(SH.validateSheet(sheet).length === 0, 'sheet invalid');
    ok(sheet.exps.length === nExp && sheet.strikes.length === 2 * nSide + 1, 'sheet shape');
    sheet.exps.forEach(x => {
      ok(x.F >= 2000 && x.F <= 10000, `${x.name}: future ${x.F} out of the TTF range`);
      noArb(x, rng, 300);
    });
    // the market moving: 15 moves in a row, every one clean, same strikes, a new price somewhere
    let mv = sheet;
    for (let m = 0; m < 15; m++) {
      const nx = SH.moveSheet(mv, rng);
      ok(SH.validateSheet(nx).length === 0, 'moved sheet invalid');
      ok(JSON.stringify(nx.strikes) === JSON.stringify(sheet.strikes), 'strikes changed on a move');
      ok(nx.exps.every(x => SH.atmIndex(x) >= 1 && SH.atmIndex(x) <= nx.strikes.length - 2), 'future wandered off the strikes');
      if (nx !== mv) moved++;
      mv = nx;
      nx.exps.forEach(x => noArb(x, rng, 40));
    }
    for (const level of ['simple', 'advanced']) for (const calendars of [false, true]) {
      for (let k = 0; k < 25; k++) {
        const c = SP.nextCall(sheet, { level, calendars }, rng);
        calls++; answers[c.answer]++; fams[c.familyName] = (fams[c.familyName] || 0) + 1;
        // fair value recomputed here, leg by leg
        let fair = c.cash || 0;
        c.legs.forEach(l => { const x = sheet.exps[l.e]; fair += l.q * (l.k === 'F' ? x.F : x.rows[l.i][l.k]); });
        ok(fair === c.theo, `${c.label}: fair ${fair} vs ${c.theo}`);
        ok(c.price % sheet.tick === 0 && c.price > 0, `${c.label}: price ${c.price}`);
        const expect = c.side === 'bid' ? (c.price > fair ? 'yours' : 'pass') : (c.price < fair ? 'mine' : 'pass');
        ok(c.answer === expect, `${c.label}: ${c.side} ${c.price} vs fair ${fair} -> ${c.answer}, expected ${expect}`);
        ok(Math.abs(c.price - fair) <= 5 * sheet.tick, `${c.label}: edge too big`);
        ok(!SP.SKIP.has(c.family), `${c.label}: trivial structure called`);
        ok(!(level === 'simple' && c.familyName === 'Straddle calendar'), 'straddle calendar on Simple');
        if (c.family === 'calendar') ok(calendars && nExp > 1 && new Set(c.legs.map(l => l.e)).size === 2, 'calendar legs');
        else ok(new Set(c.legs.map(l => l.e)).size === 1, `${c.label}: legs across months`);
      }
    }
  }
}
for (const tick of [1, 2, 5]) for (const maxLegs of [2, 3, 4]) {
  const rng = B.mulberry32(tick * 10 + maxLegs);
  for (let k = 0; k < 3000; k++) {
    const q = FL.nextQuestionSheet(tick, rng, null, maxLegs);
    sums++;
    ok(q.vals.length <= maxLegs && q.vals.every(v => v % tick === 0 && v >= tick && v <= 3000), `flow leg ${q.text}`);
    ok(q.coefs.reduce((s, c, i) => s + c * q.vals[i], 0) === q.answer, `flow sum ${q.text}`);
  }
}
console.log(`market moves: ${moved} of ${sheets * 15} found a clean sheet`);
console.log(`${sheets} sheets, ${calls} calls, ${sums} flow sums, ${checks} checks, ${failures} failures, ${Date.now() - t0} ms`);
console.log('answers:', JSON.stringify(answers));
console.log('structures called:', Object.keys(fams).length, JSON.stringify(fams));
process.exit(failures ? 1 : 0);
