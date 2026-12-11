# Mental Math Drill

A speed drill for pricing combos off a board. You get a full board of **theos and total widths** — the delta-1 (future or stock), and a call and a put at every strike — and underneath it, one combo after another. For each one, type its **theo** and its **width** as fast as you can.

No backend, no build step. Double-click `index.html` to play (or run `python -m http.server` in this folder and open `http://localhost:8000`).

There are three modes, picked at the top of the setup screen:

- **Board:** the full drill below.
- **Flow:** zetamac-style sums with no board (see [Flow mode](#flow-mode)). By default the numbers come off a TTF-style sheet.
- **Yours / Mine:** the speed game on a TTF-style sheet (see [Yours / Mine](#yours--mine)).

## Settings

- **Delta-1:** future or stock. Rates are zero for both, so put-call parity is exact: `C − P = F − K`.
- **Tick size:** 0.01, 0.02 or 0.05. Every theo is on the tick, and every width is an even number of ticks, so each implied bid and offer (theo ∓ half the width) is on the tick too.
- **Strikes:** 3 to 7.
- **Level:**
  - **Simple:** call and put spreads (including wide call spreads), call and put flies, straddles, strangles, risk reversals, synthetic futures, P+S and buy-writes.
  - **Advanced:** mostly wide put spreads, iron and broken flies, call/put/iron condors, ladders, boxes, conversions, collars and 1x2s, plus the simple ones.
- **Answer as:** *Theo + width* (two boxes: theo and total width), or *Bid / offer*: you're just asked your market, and the right answer is **bid = theo − width / 2, offer = theo + width / 2**, using the same tightest width. Widths are always an even number of ticks, so both sides land on the tick.
- **Dynamic:** every 5 combos the market moves. The delta-1 moves (about a day's move, pulled back toward the middle strike), vol moves a point or two, and a day passes. Everything reprices, and the cells flash green or red.
- **Show legs:** prints the legs under each combo, e.g. `+95P −2×100P +105P`.
- **Session time:** 1 to 15 minutes.

## Flow mode

Pure arithmetic, zetamac-style. Each question is a signed sum of 2 to 4 prices, in the shapes the combos take on the board:

| Sum | Shape |
|---|---|
| 2 legs | a + b (straddle, strangle), a − b (spread) |
| 3 legs | a − 2 × b + c (fly), a + b − c, a − b − c |
| 4 legs | a − b − c + d (condor), a + b − c − d (iron) |

- **Numbers: TTF sheet** (default). Every price is a real option price off a hidden TTF-style sheet (futures 25–95, strikes 0.50 or 1.00 apart, 1–3 monthly expiries, vols 40–90 with skew; a fresh sheet every 8 sums), picked the way the structure picks it: a spread is two strikes in a row, a fly three, a condor four, a calendar the same strike in two months, an iron fly/condor the credit. The structure is named under the sum (e.g. *Feb-27 26/26.5/27 call fly*) so you get used to the sizes each one comes out at. Prices are rounded to the tick setting.
- **Numbers: Wide range.** The original generator: prices on the tick from one tick to 200, most legs of a similar size. About 1 sum in 10 comes out negative (a credit) in either setting.
- There is one box. The next sum appears as soon as the box holds the right answer, so there's no Enter. Enter on a wrong answer shakes the box and counts a wrong entry. **Skip** shows the answer and moves on.
- **Settings:** tick size (0.01, 0.02 or 0.05), legs (2 only, up to 3 or up to 4) and session time. The other settings only apply to Board mode, and they are hidden.
- The results show the number right, the number per minute, the average time, skips and wrong entries, broken down by 2, 3 and 4 legs.

## Yours / Mine

The end-of-mock speed game. You get a TTF-style sheet: 1–3 monthly expiries (each its own future), strikes 0.50 or 1.00 apart, and in every cell just the **fair value and the delta** (puts negative). The at-the-money row of each month is pink.

A price is called in a structure on the sheet, like *Jan-27 35/36 call spread — 0.62 bid* or *at 0.58* (an offer):

| Called | Against fair | You say |
|---|---|---|
| a bid | above fair | **Yours** (Y): you sell it to them |
| an offer | below fair | **Mine** (M): you buy it from them |
| a bid | at or below fair | nothing (Space, or wait) |
| an offer | at or above fair | nothing (Space, or wait) |

You can never say Yours to an offer or Mine to a bid.

- **Scoring:** +1 for calling a good one before the rival, +1 for staying quiet on a trap, **−2 for a wrong call**, 0 if the rival gets there first or you pass on a good one.
- **The rival** only ever calls the good ones, after its reaction time (slider, 1–20 s, with some randomness; traps run for 1.35× that before they count as a quiet +1, or press Space to pass straight away). The grey bar under the price is the time for that call: it runs the same length whether the call is good or a trap, so it gives nothing away.
- **The calls:** 60% are good, 30% are traps (the bid under fair, the offer over it) and 10% are exactly at fair. Mostly 1–3 ticks from fair, never more than 5. Every called price is positive.
- **Structures:** the Simple or Advanced combo set on that month (Advanced adds broken flies, condors, iron flies/condors, collars, ladders…), plus, with 2 or more expiries, **calendars** at the same strike: call and put calendars on Simple, straddle calendars only on Advanced, buying the far month and selling the near. Structures that are just the future or a strike (synthetic, conversion, box) are never called, and neither are put + future or buy-writes (they aren't quoted that way).
- **Market moves** (setting, on by default): every 20 calls the market moves and the sheet reprices on the same strikes. The front future moves up to about 1½ strikes (always staying well inside the strikes), later months move with it, keeping roughly the same spread to the front, and each month's vol moves up to 2 points (pulled back toward where the session started). Cells that went up flash green, down red, and the moves are shown and logged. The new sheet passes the same checks. Turn it off to keep one sheet all session. **Explain Last Answer** pauses the clock and shows the legs on the sheet, their fair values added up, and the call.
- **Results:** points, calls won, beaten by the rival, traps avoided, wrong calls and average winning time, by structure, weakest first.

### How the TTF sheet is built

Black-76 with rates at zero. Front month 10–30 days, then a month apart; each month's future a little away from the last (the curve); an ATM vol of 40–90 that falls further out, with skew and smile. Prices are rounded to 0.01 and the puts come from the calls by parity, so call and put always agree. Each month is checked with the same rules as the Board (curve strictly decreasing and convex from (0, F), every spread and fly worth at least a tick, every option at least two ticks of time value), so nothing on a month can be arbed. Different months are different futures, so there's no arbitrage across months to rule out.

## The answer

- **Theo** is the signed sum of the legs' theos. Any route gives the same number, because parity is exact on the board.
- **Width** is the **tightest** the board can make the combo. A put is a call minus the delta-1 plus K in cash, so any put leg can be traded as a call and the delta-1, and the other way round. The answer is the cheapest of those routes, not just the legs as named.
  - A box or a conversion pays fixed cash. With zero rates that is **0 wide**.
  - A synthetic future is as wide as the delta-1, unless some strike's call + put is tighter.
  - An in-the-money option is often wider than its out-of-the-money partner plus the delta-1, so the tightest route goes through the partner.

1 point for each box: the theo and the width, or the bid and the offer. If you get it wrong, you're shown the right answer and the tightest route. **Explain Last Answer** (on the right edge) pauses the clock and shows the working:

- the board, with the named legs (orange) and the tightest route (green) highlighted;
- a leg-by-leg table for each;
- a sentence on why.

The results screen shows accuracy and speed by combo type, weakest first.

### Conventions

| Combo | Legs |
|---|---|
| K1/K2 call spread | +C1 −C2 |
| K2/K1 put spread | +P2 −P1 (buy the upper strike) |
| K straddle | +C +P |
| K1/K2 strangle | +P1 +C2 |
| K1/K2 risk reversal | call K2 against put K1, quoted positive: "calls over" = +C2 −P1, "puts over" = +P1 −C2 |
| K synthetic future | +C −P, priced as the future it makes: K + C − P |
| P+S / buy-write | +P +F / +F −C |
| Call / put fly | +1 −2 +1 |
| Iron fly | sell the body straddle, buy the wings, priced as the credit: +C2 +P2 −P1 −C3 |
| Call / put condor | +1 −1 −1 +1 |
| Iron condor | sell the inner strangle, buy the wings, priced as the credit: +P2 +C3 −P1 −C4 |
| Box | call spread + put spread = K2 − K1 |
| Conversion | +F +P −C = K |
| Collar | +F +P1 −C2 |
| Broken call fly K1/K2/K3 | +C1 −2C2 +C3, lower wing twice as wide |
| Broken put fly | the mirror image: upper wing twice as wide |
| Call ladder K1/K2/K3 | +C1 −C2 −C3 (put ladder: +P3 −P2 −P1); can be a credit |
| K straddle/call/put calendar | buy the far month, sell the near one, same strike |
| 1x2 call / put spread | +C1 −2C2 / +P2 −2P1 (can be a credit, so enter it negative) |

## How the board is kept clean

Theos are Black-Scholes values (zero rates) rounded to the tick, and the puts come from the calls by parity. A board is shown, and after a dynamic move re-shown, only if all of these hold:

- the call curve, starting from the point (0, F), is strictly decreasing and strictly convex;
- every call spread and put spread is worth at least a tick;
- every fly is worth at least a tick;
- every option has at least two ticks of time value;
- no bid is below intrinsic or at zero.

Those conditions are what it takes for the theos to come from a real distribution of prices at expiry. So no portfolio of the board's markets can be bought for less than the least it pays: no arbitrage.

Widths follow vega (an out-of-the-money option is quoted a set number of vol points wide). The in-the-money option at a strike is quoted the same width or wider.

## Tests

```
node test/fuzz.test.js
node test/ttf.test.js
```

`ttf.test.js` (about 20 s) builds 600 TTF sheets in every setting and checks each month passes validation and can't be arbed at fair ± a tick; makes 60,000 Yours / Mine calls and checks the fair value (re-added leg by leg), that the price is positive, on the tick and at most 5 ticks off, and that the expected answer follows the rule worked out independently; and checks 27,000 Flow sums on sheet numbers.

`fuzz.test.js`:

The test builds 21,600 boards: every tick, 3–7 strikes, future and stock, with runs of 12 dynamic moves. It checks 259,200 questions (about 7.3 million checks, roughly 3 minutes):

- every board passes validation;
- random portfolios priced at the board's bids and offers never make a riskless profit;
- each combo's theo matches an independent closed form (call fly = put fly, iron fly = wing − fly, box = gap, conversion = K, synthetic = F, …);
- the theo and both sides of the market (theo ∓ width / 2) are on the tick;
- the tightest width matches a brute-force search over every replication, is never wider than the named legs, and its route really replicates the payoff.

| File | What it does |
|---|---|
| `js/board.js` | Black-Scholes, board generation and validation, dynamic moves, tightest-replication solver (exact, in integer cents) |
| `js/combos.js` | The combo families and their legs |
| `js/flow.js` | Flow mode's sum generators (TTF sheet numbers and wide range) |
| `js/sheet.js` | The TTF-style sheet: curve, vol skew, validation |
| `js/speed.js` | Yours / Mine: the calls and the rule |
| `js/app.js` | Screens, the question loops (Board and Flow), scoring, Explain Last Answer, results |
