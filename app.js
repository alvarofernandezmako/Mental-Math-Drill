// Mental Math Drill: screens, the question loops (Board, Flow and Yours / Mine), scoring, explanations.
(function () {
  'use strict';
  const B = window.MMBoard, Q = window.MMCombos, FL = window.MMFlow;
  const $ = (id) => document.getElementById(id);
  const fmt = B.fmt, fmtK = B.fmtK;

  // ---------------------------------------------------------------- config
  const DEFAULTS = { mode: 'board', flowLegs: 4, flowNums: 'ttf', ysExp: 2, ysSide: 4, ysStep: 0.5, ysCal: true, ysRival: 3, ysMove: true, delta1: 'future', tick: 5, nStrikes: 5, level: 'simple', dynamic: false, showLegs: true, minutes: 3, answer: 'theo' };
  let cfg = Object.assign({}, DEFAULTS);
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('mmdrill.cfg') || '{}')); } catch (e) { /* no storage */ }
  const saveCfg = () => { try { localStorage.setItem('mmdrill.cfg', JSON.stringify(cfg)); } catch (e) { /* ignore */ } };

  const MODE_SUB = {
    board: 'A full board of theos and widths. Price the combos underneath it as fast as you can, as a theo and total width or as your market (bid / offer). Widths are the tightest the board can make. Rates are zero.',
    flow: 'Zetamac-style sums, no board: add up 2 to 4 prices shaped like spreads, straddles, flies and condors. With TTF sheet numbers every price is a real option price off a TTF-style sheet. Type the answer and the next one appears as soon as it is right.',
    speed: 'A TTF-style sheet (fair value and delta). A price gets called in a structure: say Yours (Y) to a bid above fair, Mine (M) to an offer below fair, and stay quiet (Space) otherwise. Beat the rival to it.',
  };

  const LEVEL_HINT = {
    simple: 'Call and put spreads (incl. wide call spreads), call and put flies, straddles, strangles, risk reversals, synthetic futures, P+S and buy-writes (those three Board only). Yours / Mine: call and put calendars.',
    advanced: 'Mostly: wide put spreads, iron and broken flies, call/put/iron condors, ladders, boxes, conversions, collars and 1x2s — plus the simple ones. Yours / Mine: straddle calendars too.',
  };

  const ANSWER_HINT = {
    theo: 'Type the theo and the total width (tightest route).',
    market: 'Type your market: bid = theo − width / 2, offer = theo + width / 2 (tightest route).',
  };

  // what the two boxes ask for, and the right answers, in the session's answer mode
  function spec(q, mode) {
    if (mode === 'market') return { n1: 'Bid', n2: 'Offer', v1: q.theo - q.width / 2, v2: q.theo + q.width / 2 };
    return { n1: 'Theo', n2: 'Width', v1: q.theo, v2: q.width };
  }

  function bindConfig() {
    const syncMode = () => {
      $('modeSub').textContent = MODE_SUB[cfg.mode];
      document.querySelectorAll('[data-modes]').forEach(el => el.classList.toggle('hidden', !el.dataset.modes.split(' ').includes(cfg.mode)));
    };
    document.querySelectorAll('input[name="mode"]').forEach(r => {
      r.checked = r.value === cfg.mode;
      r.addEventListener('change', () => { cfg.mode = r.value; saveCfg(); syncMode(); });
    });
    syncMode();
    document.querySelectorAll('input[name="flowLegs"]').forEach(r => {
      r.checked = +r.value === cfg.flowLegs;
      r.addEventListener('change', () => { cfg.flowLegs = +r.value; saveCfg(); });
    });
    document.querySelectorAll('input[name="flowNums"]').forEach(r => {
      r.checked = r.value === cfg.flowNums;
      r.addEventListener('change', () => { cfg.flowNums = r.value; saveCfg(); });
    });
    document.querySelectorAll('input[name="ysExp"]').forEach(r => {
      r.checked = +r.value === cfg.ysExp;
      r.addEventListener('change', () => { cfg.ysExp = +r.value; saveCfg(); });
    });
    document.querySelectorAll('input[name="ysStep"]').forEach(r => {
      r.checked = +r.value === cfg.ysStep;
      r.addEventListener('change', () => { cfg.ysStep = +r.value; saveCfg(); });
    });
    $('cfgYsSide').value = cfg.ysSide; $('ysSideLabel').textContent = cfg.ysSide;
    $('cfgYsSide').addEventListener('input', e => { cfg.ysSide = +e.target.value; $('ysSideLabel').textContent = cfg.ysSide; saveCfg(); });
    $('cfgYsRival').value = cfg.ysRival; $('ysRivalLabel').textContent = cfg.ysRival.toFixed(1) + 's';
    $('cfgYsRival').addEventListener('input', e => { cfg.ysRival = +e.target.value; $('ysRivalLabel').textContent = cfg.ysRival.toFixed(1) + 's'; saveCfg(); });
    $('cfgYsMove').checked = cfg.ysMove;
    $('cfgYsMove').addEventListener('change', e => { cfg.ysMove = e.target.checked; saveCfg(); });
    $('cfgYsCal').checked = cfg.ysCal;
    $('cfgYsCal').addEventListener('change', e => { cfg.ysCal = e.target.checked; saveCfg(); });
    const syncAnswer = () => { $('answerHint').textContent = ANSWER_HINT[cfg.answer]; };
    document.querySelectorAll('input[name="answer"]').forEach(r => {
      r.checked = r.value === cfg.answer;
      r.addEventListener('change', () => { cfg.answer = r.value; saveCfg(); syncAnswer(); });
    });
    syncAnswer();
    document.querySelectorAll('input[name="delta1"]').forEach(r => {
      r.checked = r.value === cfg.delta1;
      r.addEventListener('change', () => { cfg.delta1 = r.value; saveCfg(); });
    });
    document.querySelectorAll('input[name="tick"]').forEach(r => {
      r.checked = +r.value === cfg.tick;
      r.addEventListener('change', () => { cfg.tick = +r.value; saveCfg(); });
    });
    const syncLevel = () => { $('levelHint').textContent = LEVEL_HINT[cfg.level]; };
    document.querySelectorAll('input[name="level"]').forEach(r => {
      r.checked = r.value === cfg.level;
      r.addEventListener('change', () => { cfg.level = r.value; saveCfg(); syncLevel(); });
    });
    syncLevel();
    $('cfgStrikes').value = cfg.nStrikes; $('strikesLabel').textContent = cfg.nStrikes;
    $('cfgStrikes').addEventListener('input', e => { cfg.nStrikes = +e.target.value; $('strikesLabel').textContent = cfg.nStrikes; saveCfg(); });
    $('cfgMinutes').value = cfg.minutes; $('minutesLabel').textContent = cfg.minutes + ' min';
    $('cfgMinutes').addEventListener('input', e => { cfg.minutes = +e.target.value; $('minutesLabel').textContent = cfg.minutes + ' min'; saveCfg(); });
    $('cfgDynamic').checked = cfg.dynamic;
    $('cfgDynamic').addEventListener('change', e => { cfg.dynamic = e.target.checked; saveCfg(); });
    $('cfgShowLegs').checked = cfg.showLegs;
    $('cfgShowLegs').addEventListener('change', e => { cfg.showLegs = e.target.checked; saveCfg(); });
    const start = () => countdown(cfg.mode === 'flow' ? startFlow : cfg.mode === 'speed' ? startSpeed : startDrill);
    $('startBtn').addEventListener('click', start);
    $('retryBtn').addEventListener('click', start);
    $('reconfigBtn').addEventListener('click', () => show('config'));
    $('fullscreenBtn').addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      else document.exitFullscreen();
    });
  }

  let curScreen = 'config';
  function show(screen) {
    $('configScreen').classList.toggle('hidden', screen !== 'config');
    $('drillScreen').classList.toggle('hidden', screen !== 'drill');
    $('flowScreen').classList.toggle('hidden', screen !== 'flow');
    $('speedScreen').classList.toggle('hidden', screen !== 'speed');
    curScreen = screen;
    $('resultsScreen').classList.toggle('hidden', screen !== 'results');
    $('explainBtn').classList.toggle('hidden', !((screen === 'drill' && S && S.last) || (screen === 'speed' && YS && YS.last)));
  }

  function countdown(then) {
    let n = 3;
    $('countdownOverlay').classList.remove('hidden');
    $('countdownNumber').textContent = n;
    const iv = setInterval(() => {
      n--;
      if (n === 0) { clearInterval(iv); $('countdownOverlay').classList.add('hidden'); then(); }
      else $('countdownNumber').textContent = n;
    }, 650);
  }

  // ---------------------------------------------------------------- board rendering
  // hl: { named: Set of ids, route: Set of ids }, diff: previous board (flash what moved)
  function boardHTML(board, hl, diff) {
    hl = hl || { named: new Set(), route: new Set() };
    const cls = (id, now, before) => {
      let c = 'chip';
      if (hl.named.has(id)) c += ' hl-named';
      if (hl.route.has(id)) c += ' hl-route';
      if (diff && before !== undefined && now !== before) c += now > before ? ' up' : ' down';
      return c;
    };
    const chip = (id, theo, w, before) =>
      `<span class="${cls(id, theo, before)}" data-id="${id}">${fmt(theo)} <span class="w">${fmt(w)}</span></span>`;
    const d1 = board.delta1 === 'stock' ? 'S' : 'F';
    let h = `<div class="bd-delta1"><span class="lbl">${d1} =</span>${chip('F', board.F, board.wF, diff && diff.F)}</div>`;
    h += '<div class="bd-grid"><div class="bd-head">Call</div><div class="bd-head">Strike</div><div class="bd-head">Put</div>';
    board.rows.forEach((r, i) => {
      const pr = diff && diff.rows[i];
      h += `<div class="bd-cell">${chip('C' + i, r.C, r.wC, pr && pr.C)}</div>`;
      h += `<div class="bd-strike">${fmtK(r.K)}</div>`;
      h += `<div class="bd-cell">${chip('P' + i, r.P, r.wP, pr && pr.P)}</div>`;
    });
    h += '</div>';
    h += `<div class="bd-meta">theo &nbsp;<span style="color:#777">w = total width (bid to offer)</span> · rates 0, so C − P = ${d1} − K</div>`;
    return h;
  }
  const legId = (l) => (l.k === 'F' ? 'F' : l.k + l.i);

  // ---------------------------------------------------------------- session state
  let S = null;
  let timerIv = null;

  function startDrill() {
    clearInterval(ysIv); YS = null; FS = null;
    const sess = B.newSession({ tick: cfg.tick, nStrikes: cfg.nStrikes, delta1: cfg.delta1 });
    S = {
      sess, board: sess.board,
      cfg: Object.assign({}, cfg),
      score: 0, streak: 0, bestStreak: 0,
      n: 0, sinceMove: 0, log: [], last: null,
      endAt: performance.now() + cfg.minutes * 60000, pausedAt: null,
      phase: 'answer', q: null, qStart: 0,
    };
    $('history').innerHTML = '';
    show('drill');
    renderBoard();
    nextQuestion();
    clearInterval(timerIv);
    timerIv = setInterval(tick, 200);
    tick();
  }

  function remainingMs() {
    const now = S.pausedAt !== null ? S.pausedAt : performance.now();
    return Math.max(0, S.endAt - now);
  }
  function tick() {
    if (!S) return;
    const ms = remainingMs();
    const s = Math.ceil(ms / 1000);
    $('timer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (ms <= 0 && S.pausedAt === null) endDrill();
  }
  function pause() { if (S && S.pausedAt === null) S.pausedAt = performance.now(); }
  function resume() {
    if (S && S.pausedAt !== null) {
      const dt = performance.now() - S.pausedAt;
      S.endAt += dt; S.qStart += dt; S.pausedAt = null;
    }
  }

  function renderBoard(prev) {
    $('boardCard').innerHTML = boardHTML(S.board, null, prev);
    if (prev) setTimeout(() => document.querySelectorAll('#boardCard .chip.up, #boardCard .chip.down')
      .forEach(el => el.classList.remove('up', 'down')), 1600);
  }

  function updateTop() {
    $('scoreVal').textContent = S.score;
    $('streakVal').textContent = S.streak >= 3 ? `· streak ${S.streak}` : '';
    const badge = $('moveBadge');
    if (S.cfg.dynamic) {
      badge.classList.remove('hidden');
      const left = 5 - S.sinceMove;
      badge.textContent = left === 1 ? 'Market moves after this one' : `Market moves in ${left}`;
    } else badge.classList.add('hidden');
  }

  function nextQuestion() {
    S.q = Q.nextQuestion(S.board, S.cfg.level, Math.random, S.q && S.q.label);
    S.phase = 'answer';
    S.qStart = performance.now();
    $('qCount').textContent = `Combo ${S.n + 1}`;
    $('qLabel').textContent = S.q.label;
    $('qLegs').textContent = S.cfg.showLegs ? Q.legsText(S.board, S.q.legs, S.q.cash) : '';
    $('qNote').textContent = S.q.note || '';
    const sp = spec(S.q, S.cfg.answer);
    $('lbl1').textContent = sp.n1; $('lbl2').textContent = sp.n2;
    $('inTheo').value = ''; $('inWidth').value = '';
    $('inTheo').disabled = false; $('inWidth').disabled = false;
    $('feedback').innerHTML = '';
    $('inTheo').focus();
    updateTop();
  }

  function parseCents(s) {
    s = String(s).trim().replace(',', '.').replace('−', '-');
    if (s === '' || !/^-?\d*\.?\d*$/.test(s) || s === '-' || s === '.') return null;
    return Math.round(parseFloat(s) * 100);
  }

  function routeText(board, q) {
    return Q.legsText(board, q.route, 0);
  }

  function submit(skipped) {
    if (S.phase !== 'answer') { if (S.phase === 'wrong') advance(); return; }
    const q = S.q, board = S.board, mode = S.cfg.answer;
    const sp = spec(q, mode);
    const a1 = skipped ? null : parseCents($('inTheo').value);
    const a2 = skipped ? null : parseCents($('inWidth').value);
    if (!skipped && (a1 === null || a2 === null)) {
      $('feedback').innerHTML = `<span class="bad">Enter both a ${sp.n1.toLowerCase()} and ${mode === 'market' ? 'an' : 'a'} ${sp.n2.toLowerCase()}.</span>`;
      if (a1 === null) $('inTheo').focus(); else $('inWidth').focus();
      return;
    }
    const secs = (performance.now() - S.qStart) / 1000;
    const ok1 = a1 === sp.v1, ok2 = a2 === sp.v2;
    S.score += (ok1 ? 1 : 0) + (ok2 ? 1 : 0);
    S.n++;
    if (ok1 && ok2) { S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else S.streak = 0;
    const rec = { q, board, mode, a1, a2, ok1, ok2, secs, skipped: !!skipped };
    S.log.push(rec);
    S.last = rec;
    $('explainBtn').classList.remove('hidden');
    addHistory(rec);
    $('inTheo').disabled = true; $('inWidth').disabled = true;

    if (ok1 && ok2) {
      const txt = mode === 'market'
        ? `✓ ${fmt(sp.v1)} / ${fmt(sp.v2)}`
        : `✓ ${fmt(q.theo)} theo, ${fmt(q.width)} wide`;
      $('feedback').innerHTML = `<span class="good">${txt}</span> <span class="muted">(${secs.toFixed(1)}s)</span>`;
      S.phase = 'done';
      updateTop();
      setTimeout(() => { if (S && S.phase === 'done' && S.pausedAt === null) advance(); else if (S) S.phase = 'wrong'; }, 450);
      return;
    }
    const part = (ok, name, v, you) => ok
      ? `<span class="good">${name} ${fmt(v)} ✓</span>`
      : `<span class="bad">${name} ${fmt(v)}</span>${you !== null ? ` <span class="muted">(you: ${fmt(you)})</span>` : ''}`;
    let h = part(ok1, sp.n1, sp.v1, a1) + ' &nbsp;·&nbsp; ' + part(ok2, sp.n2, sp.v2, a2);
    if (mode === 'market') h += `<br>Theo ${fmt(q.theo)}, ${fmt(q.width)} wide → ${fmt(q.theo)} ∓ ${fmt(q.width / 2)}`;
    const widthWrong = mode === 'market' ? !(ok1 && ok2) : !ok2;
    if (widthWrong) {
      if (q.width === 0) h += '<br>Pure cash payoff: nothing to cross, so 0 wide.';
      else if (q.width < q.namedWidth) h += `<br>Tightest route: <span class="eq">${routeText(board, q)}</span> (the legs as named are ${fmt(q.namedWidth)} wide)`;
    }
    h += '<br><span class="cont">Enter to continue · Explain Last Answer for the working</span>';
    $('feedback').innerHTML = h;
    S.phase = 'wrong';
    updateTop();
    $('answerForm').querySelector('.go-btn').focus();
  }

  function advance() {
    if (!S) return;
    S.sinceMove++;
    if (S.cfg.dynamic && S.sinceMove >= 5) {
      S.sinceMove = 0;
      const prev = S.board;
      S.sess = B.moveSession(S.sess);
      S.board = S.sess.board;
      renderBoard(prev);
      const d1 = S.board.delta1 === 'stock' ? 'Stock' : 'Future';
      const dF = S.board.F - prev.F;
      const volTxt = S.board.vol > prev.vol + 0.004 ? ', vol up' : S.board.vol < prev.vol - 0.004 ? ', vol down' : '';
      const msg = `Market moved: ${d1} ${fmt(prev.F)} → ${fmt(S.board.F)} (${dF >= 0 ? '+' : ''}${fmt(dF)})${volTxt}`;
      toast(msg);
      const div = document.createElement('div');
      div.className = 'h-item h-move'; div.textContent = msg;
      $('history').prepend(div);
    }
    nextQuestion();
  }

  function histAnswer(rec, mark) {
    const sp = spec(rec.q, rec.mode);
    if (rec.mode === 'market') return `${mark(rec.ok1)} ${fmt(sp.v1)} / ${mark(rec.ok2)} ${fmt(sp.v2)}`;
    return `${mark(rec.ok1)} ${fmt(sp.v1)} &nbsp; ${mark(rec.ok2)} ${fmt(sp.v2)}w`;
  }

  function addHistory(rec) {
    const div = document.createElement('div');
    div.className = 'h-item';
    const mark = (ok) => ok ? '<span class="h-ok">✓</span>' : '<span class="h-bad">✗</span>';
    div.innerHTML = `<div class="h-l">${rec.q.label}</div>
      <div class="h-a">${histAnswer(rec, mark)} &nbsp; <span class="muted">${rec.skipped ? 'skipped' : rec.secs.toFixed(1) + 's'}</span></div>`;
    $('history').prepend(div);
  }

  let toastT = null;
  function toast(msg) {
    $('toast').textContent = msg;
    $('toast').classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(() => $('toast').classList.add('hidden'), 2800);
  }

  // ---------------------------------------------------------------- explain
  function openExplain() {
    if (!S || !S.last) return;
    pause();
    const { q, board, a1, a2, ok1, ok2, mode } = S.last;
    const sp = spec(q, mode);
    const named = new Set(q.legs.map(legId));
    const route = new Set(q.route.map(legId));
    const sameRoute = q.width === q.namedWidth;
    const d1 = board.delta1 === 'stock' ? 'stock' : 'future';
    const legName = (l) => l.k === 'F' ? d1 : `${fmtK(board.rows[l.i].K)} ${l.k === 'C' ? 'call' : 'put'}`;
    const legTheo = (l) => l.k === 'F' ? board.F : board.rows[l.i][l.k];

    const table = (legs, cash, title) => {
      let t = `<table><tr><th>${title}</th><th>qty</th><th>theo</th><th>width</th><th>qty × theo</th><th>|qty| × width</th></tr>`;
      let tt = cash || 0, tw = 0;
      legs.forEach(l => {
        const th = legTheo(l), w = B.legWidth(board, l);
        tt += l.q * th; tw += Math.abs(l.q) * w;
        t += `<tr><td>${legName(l)}</td><td>${l.q > 0 ? '+' : ''}${l.q}</td><td>${fmt(th)}</td><td>${fmt(w)}</td><td>${fmt(l.q * th)}</td><td>${fmt(Math.abs(l.q) * w)}</td></tr>`;
      });
      if (cash) t += `<tr><td>cash (strikes)</td><td></td><td></td><td></td><td>${fmt(cash)}</td><td>0.00</td></tr>`;
      t += `<tr class="tot"><td>Total</td><td></td><td></td><td></td><td>${fmt(tt)}</td><td>${fmt(tw)}</td></tr></table>`;
      return t;
    };

    let why = `<p><b>${q.label}</b> &nbsp;<span class="eq">${Q.legsText(board, q.legs, q.cash)}</span></p>`;
    why += `<p>Answer: theo <b>${fmt(q.theo)}</b>, width <b>${fmt(q.width)}</b>`;
    if (mode === 'market') why += ` → market <b>${fmt(sp.v1)} / ${fmt(sp.v2)}</b> (theo ∓ half the width, ${fmt(q.width / 2)})`;
    why += '. ';
    why += S.last.skipped ? '<span class="muted">(skipped)</span>' :
      `You: <span class="${ok1 ? 'good' : 'bad'}">${fmt(a1)}</span> / <span class="${ok2 ? 'good' : 'bad'}">${fmt(a2)}</span>`;
    why += '</p>';
    why += `<p><b>Theo</b> is the legs' theos added up with their signs (any route gives the same number, because parity is exact on the board).</p>`;
    why += table(q.legs, q.cash, 'Legs as named');
    if (q.width === 0) {
      why += `<p><b>Width:</b> put the legs together and the payoff is the same at every price: fixed cash of ${fmt(q.theo)}. With rates at zero cash costs nothing to hold, so there is nothing to cross: <b>0 wide</b>. Crossing every leg (${fmt(q.namedWidth)}) is what you'd pay if you had to leg it, not where the structure is worth quoting.</p>`;
    } else if (sameRoute) {
      why += `<p><b>Width:</b> crossing each leg costs ${fmt(q.namedWidth)} in total, and no other route on the board is tighter, so it's <b>${fmt(q.width)}</b>.</p>`;
    } else {
      why += `<p><b>Width:</b> crossing the legs as named costs ${fmt(q.namedWidth)}, but the same payoff can be built more cheaply. A put is a call minus the ${d1} plus K in cash (C − P = ${d1 === 'future' ? 'F' : 'S'} − K), so any put can be traded as a call and the ${d1}, and any call as a put and the ${d1}:</p>`;
      why += table(q.route, q.theo - B.theoOf(board, q.route, 0), 'Tightest route');
      why += `<p>Same payoff, <b>${fmt(q.width)}</b> wide (the cash line is the strikes you pick up or pay away when you swap a put for a call and the ${d1}; at zero rates cash is free, so the theo comes out the same).</p>`;
    }
    why += `<p class="muted"><span class="key n"></span>legs as named &nbsp; <span class="key r"></span>tightest route</p>`;

    $('explain').innerHTML = `<div class="ex-card">
      <div class="ex-head"><h2>Explain last answer</h2><span class="muted">Timer paused</span><button class="ex-close" id="exClose">Close (Esc)</button></div>
      <div class="ex-body"><div id="exBoard"><div class="boardCard" style="background:linear-gradient(#fbfcfc,#f1f3f3);border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.18);padding:14px 20px">${boardHTML(board, { named, route })}</div></div>
      <div class="ex-why">${why}</div></div></div>`;
    $('explain').classList.remove('hidden');
    $('exClose').addEventListener('click', closeExplain);
  }
  function closeExplain() {
    $('explain').classList.add('hidden');
    resume();
    ysResume();
    if (S && S.phase === 'answer') $('inTheo').focus();
    else if (S) $('answerForm').querySelector('.go-btn').focus();
  }

  // ---------------------------------------------------------------- end
  function endDrill() {
    clearInterval(timerIv);
    if (!$('explain').classList.contains('hidden')) $('explain').classList.add('hidden');
    const log = S.log;
    const n = log.length;
    const pct = (k) => n ? Math.round(100 * log.filter(r => r[k]).length / n) + '%' : '–';
    const both = n ? Math.round(100 * log.filter(r => r.ok1 && r.ok2).length / n) + '%' : '–';
    const sp0 = spec({ theo: 0, width: 0 }, S.cfg.answer);
    const n1 = sp0.n1.toLowerCase(), n2 = sp0.n2.toLowerCase();
    const answered = log.filter(r => !r.skipped);
    const avg = answered.length ? (answered.reduce((s, r) => s + r.secs, 0) / answered.length).toFixed(1) + 's' : '–';
    $('finalScore').textContent = `${S.score} points`;
    let h = `<div class="stat-row">
      <div class="stat"><b>${n}</b>combos</div>
      <div class="stat"><b>${pct('ok1')}</b>${n1} right</div>
      <div class="stat"><b>${pct('ok2')}</b>${n2} right</div>
      <div class="stat"><b>${both}</b>both right</div>
      <div class="stat"><b>${avg}</b>avg time</div>
      <div class="stat"><b>${S.bestStreak}</b>best streak</div></div>`;
    const fam = {};
    log.forEach(r => {
      const f = fam[r.q.familyName] || (fam[r.q.familyName] = { n: 0, t: 0, w: 0, secs: 0, timed: 0 });
      f.n++; if (r.ok1) f.t++; if (r.ok2) f.w++;
      if (!r.skipped) { f.secs += r.secs; f.timed++; }
    });
    const rows = Object.entries(fam).sort((a, b) => (a[1].t + a[1].w) / a[1].n - (b[1].t + b[1].w) / b[1].n);
    if (rows.length) {
      h += `<table><tr><th>Combo</th><th>asked</th><th>${n1} right</th><th>${n2} right</th><th>avg time</th></tr>`;
      rows.forEach(([name, f]) => {
        h += `<tr><td>${name}</td><td>${f.n}</td><td>${f.t}/${f.n}</td><td>${f.w}/${f.n}</td><td>${f.timed ? (f.secs / f.timed).toFixed(1) + 's' : '–'}</td></tr>`;
      });
      h += '</table><p class="muted" style="font-size:.85em">Weakest first.</p>';
    }
    $('finalStats').innerHTML = h;
    show('results');
  }

  // ---------------------------------------------------------------- flow
  // Zetamac-style: one box, the next sum appears the moment the box holds the right answer. Enter on a wrong
  // answer shakes the box and counts a miss; Skip shows the answer and moves on.
  let FS = null;

  function startFlow() {
    S = null;
    clearInterval(ysIv); YS = null;
    FS = { nums: cfg.flowNums, tick: cfg.tick, maxLegs: cfg.flowLegs, minutes: cfg.minutes, score: 0, misses: 0, log: [], q: null, qStart: 0, qMisses: 0, endAt: performance.now() + cfg.minutes * 60000 };
    $('flowHistory').innerHTML = '';
    $('flowFeedback').textContent = 'It moves on as soon as your answer is right. Negatives are fine.';
    show('flow');
    flowNext();
    clearInterval(timerIv);
    timerIv = setInterval(flowTick, 200);
    flowTick();
  }

  function flowTick() {
    if (!FS) return;
    const ms = Math.max(0, FS.endAt - performance.now());
    const s = Math.ceil(ms / 1000);
    $('flowTimer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (ms <= 0) endFlow();
  }

  function flowNext() {
    FS.q = (FS.nums === 'wide' ? FL.nextQuestion : FL.nextQuestionSheet)(FS.tick, Math.random, FS.q && FS.q.text, FS.maxLegs);
    $('flowWhat').textContent = FS.q.what || '';
    FS.qStart = performance.now();
    FS.qMisses = 0;
    $('flowExpr').textContent = FS.q.text + ' =';
    $('flowIn').value = '';
    $('flowIn').classList.remove('shake');
    $('flowIn').focus();
    $('flowScore').textContent = FS.score;
  }

  function flowRecord(ok) {
    const rec = { q: FS.q, ok, misses: FS.qMisses, secs: (performance.now() - FS.qStart) / 1000 };
    FS.log.push(rec);
    const div = document.createElement('div');
    div.className = 'h-item';
    div.innerHTML = `<div class="h-l">${rec.q.text}</div>
      <div class="h-a">${ok ? '<span class="h-ok">✓</span>' : '<span class="h-bad">✗</span>'} ${fmt(rec.q.answer)} &nbsp; <span class="muted">${ok ? rec.secs.toFixed(1) + 's' : 'skipped'}</span></div>`;
    $('flowHistory').prepend(div);
  }

  function flowInput() {
    if (!FS) return;
    $('flowIn').classList.remove('shake');
    if (parseCents($('flowIn').value) !== FS.q.answer) return;
    FS.score++;
    flowRecord(true);
    $('flowFeedback').textContent = '';
    flowNext();
  }

  function flowEnter() {
    if (!FS || $('flowIn').value.trim() === '') return;
    FS.misses++; FS.qMisses++;
    const el = $('flowIn');
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }

  function flowSkip() {
    if (!FS) return;
    flowRecord(false);
    $('flowFeedback').innerHTML = `<span class="bad">${FS.q.text} = ${fmt(FS.q.answer)}</span>`;
    flowNext();
  }

  function endFlow() {
    clearInterval(timerIv);
    if (!FS) return;
    const log = FS.log, right = log.filter(r => r.ok);
    const avg = (rs) => rs.length ? (rs.reduce((s, r) => s + r.secs, 0) / rs.length).toFixed(1) + 's' : '–';
    const mins = Math.max((performance.now() - (FS.endAt - FS.minutes * 60000)) / 60000, 1 / 60);
    $('finalScore').textContent = `${FS.score} right`;
    let h = `<div class="stat-row">
      <div class="stat"><b>${(FS.score / mins).toFixed(1)}</b>per minute</div>
      <div class="stat"><b>${avg(right)}</b>avg time</div>
      <div class="stat"><b>${log.length - right.length}</b>skipped</div>
      <div class="stat"><b>${FS.misses}</b>wrong entries</div></div>`;
    const by = {};
    log.forEach(r => {
      const f = by[r.q.shape] || (by[r.q.shape] = { n: 0, ok: 0, secs: 0, misses: 0 });
      f.n++; f.misses += r.misses;
      if (r.ok) { f.ok++; f.secs += r.secs; }
    });
    const rows = Object.entries(by).sort((a, b) => a[0].localeCompare(b[0]));
    if (rows.length) {
      h += '<table><tr><th>Sum</th><th>asked</th><th>right</th><th>wrong entries</th><th>avg time</th></tr>';
      rows.forEach(([name, f]) => {
        h += `<tr><td>${name}</td><td>${f.n}</td><td>${f.ok}/${f.n}</td><td>${f.misses}</td><td>${f.ok ? (f.secs / f.ok).toFixed(1) + 's' : '–'}</td></tr>`;
      });
      h += '</table>';
    }
    h += `<p class="muted" style="font-size:.85em">Tick ${fmt(FS.tick)} · ${FS.maxLegs === 2 ? '2 legs' : 'up to ' + FS.maxLegs + ' legs'} · ${FS.minutes} min · ${FS.nums === 'wide' ? 'wide-range' : 'TTF sheet'} numbers.</p>`;
    $('finalStats').innerHTML = h;
    FS = null;
    show('results');
  }

  // ---------------------------------------------------------------- yours / mine
  // A TTF-style sheet (fair value and delta only). A price is called in a structure; Y = "Yours" (sell to a bid
  // above fair), M = "Mine" (buy an offer below fair), Space = pass. A rival calls the good ones after its reaction
  // time; it never calls a bad one. +1 for beating the rival or staying quiet on a trap, -2 for a wrong call.
  const SPD = window.MMSpeed, SHT = window.MMSheet;
  let YS = null;
  let ysIv = null;

  function sheetHTML(sheet, hl, prev) {
    hl = hl || new Set();
    const mv = (now, before) => (prev && before !== undefined && now !== before ? (now > before ? ' up' : ' down') : '');
    const n = sheet.exps.length;
    let h = '<table class="sheet"><thead><tr><th rowspan="2" class="sk">Strike</th>';
    sheet.exps.forEach((x, e) => {
      h += `<th colspan="4" class="sx${e ? ' gap' : ''}">${x.name}<small>F ${fmt(x.F)} · ${x.days}d</small></th>`;
    });
    h += '</tr><tr>';
    sheet.exps.forEach((x, e) => { h += `<th class="${e ? 'gap' : ''}">Call</th><th>Δ</th><th>Put</th><th>Δ</th>`; });
    h += '</tr></thead><tbody>';
    const atm = sheet.exps.map(x => SHT.atmIndex(x));
    sheet.strikes.forEach((K, i) => {
      h += `<tr><td class="sk">${fmtK(K)}</td>`;
      sheet.exps.forEach((x, e) => {
        const r = x.rows[i], a = atm[e] === i ? ' atm' : '';
        const c = (id) => `${a}${hl.has(id) ? ' hl' : ''}`;
        const pr = prev && prev.exps[e] && prev.exps[e].rows[i];
        h += `<td class="px${e ? ' gap' : ''}${c(`${e}C${i}`)}${mv(r.C, pr && pr.C)}">${fmt(r.C)}</td><td class="dl${a}">${r.dC}</td>`;
        h += `<td class="px${c(`${e}P${i}`)}${mv(r.P, pr && pr.P)}">${fmt(r.P)}</td><td class="dl${a}">${r.dP}</td>`;
      });
      h += '</tr>';
    });
    return h + `</tbody></table><div class="bd-meta">Fair value and delta (puts negative). Pink = at the money in that month. Rates 0, so C − P = F − K.</div>`;
  }

  function newYSSheet() {
    return SHT.newSheet({ tick: 1, nExp: cfg.ysExp, nSide: cfg.ysSide, step: cfg.ysStep });
  }

  function startSpeed() {
    S = null; FS = null;
    YS = {
      cfg: Object.assign({}, cfg), sheet: newYSSheet(), score: 0, log: [], call: null, n: 0,
      endAt: performance.now() + cfg.minutes * 60000, pausedAt: null, phase: 'idle', last: null,
    };
    $('ysHistory').innerHTML = '';
    $('ysSheet').innerHTML = sheetHTML(YS.sheet);
    show('speed');
    ysNext();
    clearInterval(ysIv);
    ysIv = setInterval(ysTick, 40);
  }

  function ysNow() { return YS.pausedAt !== null ? YS.pausedAt : performance.now(); }

  function ysNext() {
    if (YS.cfg.ysMove && YS.n > 0 && YS.n % 20 === 0) {
      const prev = YS.sheet;
      YS.sheet = SHT.moveSheet(prev);
      $('ysSheet').innerHTML = sheetHTML(YS.sheet, null, prev);
      setTimeout(() => document.querySelectorAll('#ysSheet td.up, #ysSheet td.down').forEach(el => el.classList.remove('up', 'down')), 1800);
      const moves = YS.sheet.exps.map((x, e) => { const d = x.F - prev.exps[e].F; return `${x.name} ${fmt(prev.exps[e].F)} → ${fmt(x.F)} (${d >= 0 ? '+' : ''}${fmt(d)})`; });
      toast('Market moved: ' + moves.join(' · '));
      const div = document.createElement('div');
      div.className = 'h-item h-move'; div.textContent = 'Market moved: ' + moves.join(', ');
      $('ysHistory').prepend(div);
    }
    const base = YS.cfg.ysRival * 1000;
    const c = SPD.nextCall(YS.sheet, { level: YS.cfg.level, calendars: YS.cfg.ysCal }, Math.random, YS.call && YS.call.label);
    YS.call = c;
    YS.t0 = performance.now();
    YS.window = base * 1.35;
    YS.rivalAt = c.answer === 'pass' ? null : base * (0.75 + Math.random() * 0.5);
    YS.phase = 'live';
    YS.n++;
    $('ysCount').textContent = `Call ${YS.n}`;
    $('ysStruct').textContent = c.label;
    $('ysPrice').textContent = SPD.callText(c);
    $('ysPrice').className = c.side === 'bid' ? 'bid' : 'offer';
    $('ysFeedback').innerHTML = '<span class="muted">Y = Yours · M = Mine · Space = pass</span>';
    document.querySelectorAll('#ysBtns button').forEach(b => { b.disabled = false; });
    $('ysScore').textContent = YS.score;
  }

  function ysTick() {
    if (!YS) return;
    const now = ysNow();
    const ms = Math.max(0, YS.endAt - now);
    const s = Math.ceil(ms / 1000);
    $('ysTimer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (YS.pausedAt !== null) return;
    if (ms <= 0) { endSpeed(); return; }
    if (YS.phase !== 'live') return;
    const el = now - YS.t0;
    $('ysBar').style.width = Math.min(100, 100 * el / YS.window) + '%';
    if (YS.rivalAt !== null && el >= YS.rivalAt) ysResolve('rival');
    else if (YS.rivalAt === null && el >= YS.window) ysResolve('quiet');
  }

  function ysAct(a) { if (YS && YS.phase === 'live' && YS.pausedAt === null) ysResolve(a); }

  function ysResolve(a) {
    const c = YS.call, secs = (performance.now() - YS.t0) / 1000;
    YS.phase = 'shown';
    document.querySelectorAll('#ysBtns button').forEach(b => { b.disabled = true; });
    let pts = 0, res;
    if (a === 'rival') { res = 'lost'; }
    else if (a === 'quiet' || a === 'pass') { res = c.answer === 'pass' ? 'quiet' : 'missed'; pts = c.answer === 'pass' ? 1 : 0; }
    else if (a === c.answer) { res = 'won'; pts = 1; }
    else { res = 'wrong'; pts = -2; }
    YS.score += pts;
    const rec = { c, a, res, pts, secs, sheet: YS.sheet };
    YS.log.push(rec); YS.last = rec;
    $('explainBtn').classList.remove('hidden');
    $('ysScore').textContent = YS.score;
    const word = { yours: 'Yours', mine: 'Mine', pass: 'stay quiet' }[c.answer];
    const ticks = Math.abs(c.price - c.theo) / YS.sheet.tick;
    const rel = c.price === c.theo ? 'at fair' : `${ticks} tick${ticks === 1 ? '' : 's'} ${c.price > c.theo ? 'above' : 'below'} fair`;
    const why = `Fair ${fmt(c.theo)} → ${SPD.callText(c)} is ${rel}: <b>${word}</b>.`;
    const head = {
      won: `<span class="good">✓ ${word}! (${secs.toFixed(2)}s) +1</span>`,
      quiet: `<span class="good">✓ Stayed quiet +1</span>`,
      lost: `<span class="bad">Rival: “${word}!” — too slow</span>`,
      missed: `<span class="bad">Missed it — that was ${word}</span>`,
      wrong: `<span class="bad">✗ ${a === 'yours' ? 'Yours' : 'Mine'} was wrong −2</span>${(c.side === 'bid' && a === 'mine') || (c.side === 'offer' && a === 'yours') ? ' <span class="muted">(you can’t ' + (a === 'mine' ? 'buy from a bid' : 'sell to an offer') + ')</span>' : ''}`,
    }[res];
    $('ysFeedback').innerHTML = `${head}<br>${why}`;
    const div = document.createElement('div');
    div.className = 'h-item';
    div.innerHTML = `<div class="h-l">${c.label}</div><div class="h-a">${SPD.callText(c)} · fair ${fmt(c.theo)} · <span class="${pts > 0 ? 'h-ok' : 'h-bad'}">${res} ${pts > 0 ? '+' : ''}${pts}</span></div>`;
    $('ysHistory').prepend(div);
    setTimeout(() => { if (YS && YS.phase === 'shown' && YS.pausedAt === null) ysNext(); else if (YS) YS.phase = 'waitNext'; }, pts > 0 ? 1100 : 2600);
  }

  function ysPause() { if (YS && YS.pausedAt === null) YS.pausedAt = performance.now(); }
  function ysResume() {
    if (YS && YS.pausedAt !== null) {
      const dt = performance.now() - YS.pausedAt;
      YS.endAt += dt; YS.t0 += dt; YS.pausedAt = null;
      if (YS.phase === 'waitNext') ysNext();
    }
  }

  function openSpeedExplain() {
    if (!YS || !YS.last) return;
    ysPause();
    const { c, sheet } = YS.last;
    const hl = new Set(c.legs.map(l => `${l.e}${l.k}${l.i}`));
    let t = '<table><tr><th>Leg</th><th>qty</th><th>fair</th><th>qty × fair</th></tr>';
    c.legs.forEach(l => {
      const x = sheet.exps[l.e], p = l.k === 'F' ? x.F : x.rows[l.i][l.k];
      const nm = l.k === 'F' ? `${x.name} future` : `${sheet.exps.length > 1 ? x.name + ' ' : ''}${fmtK(x.rows[l.i].K)} ${l.k === 'C' ? 'call' : 'put'}`;
      t += `<tr><td>${nm}</td><td>${l.q > 0 ? '+' : ''}${l.q}</td><td>${fmt(p)}</td><td>${fmt(l.q * p)}</td></tr>`;
    });
    if (c.cash) t += `<tr><td>cash</td><td></td><td></td><td>${fmt(c.cash)}</td></tr>`;
    t += `<tr class="tot"><td>Fair</td><td></td><td></td><td>${fmt(c.theo)}</td></tr></table>`;
    const word = { yours: 'Yours — sell it to them', mine: 'Mine — buy it from them', pass: 'stay quiet' }[c.answer];
    let why = `<p><b>${c.label}</b></p>${t}`;
    why += `<p>Called: <span class="eq">${SPD.callText(c)}</span> against fair <b>${fmt(c.theo)}</b> → <b>${word}</b>.</p>`;
    why += '<p class="muted">A bid above fair is yours; an offer below fair is mine. A bid at or under fair, or an offer at or over it, you leave alone — and you can never sell to an offer or buy from a bid.</p>';
    $('explain').innerHTML = `<div class="ex-card">
      <div class="ex-head"><h2>Explain last call</h2><span class="muted">Timer paused</span><button class="ex-close" id="exClose">Close (Esc)</button></div>
      <div class="ex-body"><div class="sheetwrap">${sheetHTML(sheet, hl)}</div><div class="ex-why">${why}</div></div></div>`;
    $('explain').classList.remove('hidden');
    $('exClose').addEventListener('click', closeExplain);
  }

  function endSpeed() {
    clearInterval(ysIv);
    if (!YS) return;
    $('explain').classList.add('hidden');
    const log = YS.log, cnt = (r) => log.filter(x => x.res === r).length;
    const goods = log.filter(x => x.c.answer !== 'pass'), traps = log.filter(x => x.c.answer === 'pass');
    const wins = log.filter(x => x.res === 'won');
    const avg = wins.length ? (wins.reduce((s, r) => s + r.secs, 0) / wins.length).toFixed(2) + 's' : '–';
    $('finalScore').textContent = `${YS.score} points`;
    let h = `<div class="stat-row">
      <div class="stat"><b>${log.length}</b>calls</div>
      <div class="stat"><b>${cnt('won')}/${goods.length}</b>won</div>
      <div class="stat"><b>${cnt('lost')}</b>rival first</div>
      <div class="stat"><b>${cnt('quiet')}/${traps.length}</b>traps avoided</div>
      <div class="stat"><b>${cnt('wrong')}</b>wrong calls</div>
      <div class="stat"><b>${avg}</b>avg win time</div></div>`;
    const fam = {};
    log.forEach(r => {
      const f = fam[r.c.familyName] || (fam[r.c.familyName] = { n: 0, ok: 0, wrong: 0, secs: 0, w: 0 });
      f.n++; if (r.pts > 0) f.ok++; if (r.res === 'wrong') f.wrong++; if (r.res === 'won') { f.secs += r.secs; f.w++; }
    });
    const rows = Object.entries(fam).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
    if (rows.length) {
      h += '<table><tr><th>Structure</th><th>calls</th><th>right</th><th>wrong calls</th><th>avg win time</th></tr>';
      rows.forEach(([name, f]) => { h += `<tr><td>${name}</td><td>${f.n}</td><td>${f.ok}/${f.n}</td><td>${f.wrong}</td><td>${f.w ? (f.secs / f.w).toFixed(2) + 's' : '–'}</td></tr>`; });
      h += '</table><p class="muted" style="font-size:.85em">Weakest first. Rival reaction ~' + YS.cfg.ysRival.toFixed(1) + 's.</p>';
    }
    $('finalStats').innerHTML = h;
    YS = null;
    show('results');
  }

  // ---------------------------------------------------------------- keys
  function bindDrill() {
    $('answerForm').addEventListener('submit', (e) => { e.preventDefault(); submit(false); });
    $('inTheo').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); if (S.phase === 'answer') $('inWidth').focus(); }
    });
    $('inWidth').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submit(false); }
    });
    $('skipBtn').addEventListener('click', () => { if (S.phase === 'answer') submit(true); else advance(); });
    $('endBtn').addEventListener('click', () => endDrill());
    $('explainBtn').addEventListener('click', () => (curScreen === 'speed' ? openSpeedExplain() : openExplain()));
    $('btnYours').addEventListener('click', () => ysAct('yours'));
    $('btnMine').addEventListener('click', () => ysAct('mine'));
    $('btnPass').addEventListener('click', () => ysAct('pass'));
    $('ysEndBtn').addEventListener('click', () => endSpeed());
    document.addEventListener('keydown', (e) => {
      if (curScreen !== 'speed' || !$('explain').classList.contains('hidden')) return;
      const k = e.key.toLowerCase();
      if (k === 'y') { e.preventDefault(); ysAct('yours'); }
      else if (k === 'm') { e.preventDefault(); ysAct('mine'); }
      else if (k === ' ') { e.preventDefault(); ysAct('pass'); }
    });
    $('flowForm').addEventListener('submit', (e) => { e.preventDefault(); flowEnter(); });
    $('flowIn').addEventListener('input', flowInput);
    $('flowSkipBtn').addEventListener('click', flowSkip);
    $('flowEndBtn').addEventListener('click', endFlow);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('explain').classList.contains('hidden')) closeExplain();
    });
  }

  window.MMDebug = () => S; // for the browser test
  bindConfig();
  bindDrill();
  show('config');
})();
