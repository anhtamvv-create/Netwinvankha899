/* ================= TÀI XỈU MD5 — app ================= */
(() => {
  'use strict';

  /* ---------- config ---------- */
  const CFG = {
    bettingMs: 25000,
    rollingMs: 5200,
    resultMs: 4200,
    startBalance: 5000000,
    storeKey: 'txmd5_state_v1',
  };

  const CHIPS = [
    { v: 1000,    img: 'chip_1k.png',   label: '1K' },
    { v: 10000,   img: 'chip_10k.png',  label: '10K' },
    { v: 50000,   img: 'chip_50k.png',  label: '50K' },
    { v: 100000,  img: 'chip_100k.png', label: '100K' },
    { v: 500000,  img: 'chip_500k.png', label: '500K' },
    { v: 1000000, img: 'chip_1m.png',   label: '1M' },
    { v: 10000000,img: 'chip_10m.png',  label: '10M' },
    { v: 50000000,img: 'chip_50m.png',  label: '50M' },
  ];

  const BOT_NAMES = ['Minh Tuấn','Hải Đăng','Trang Nhung','Quang Huy','Bảo Ngọc','Văn Sơn','Thùy Linh',
    'Đức Anh','Kim Oanh','Hoàng Long','Phương Thảo','Tuấn Kiệt','Lan Anh','Duy Mạnh','Thu Hà','Công Thành',
    'Mỹ Duyên','Tiến Đạt','Ngọc Hân','Gia Bảo','Thanh Vân','Quốc Bảo','Diễm Quỳnh','Trọng Nghĩa'];
  const BOT_TAGS = ['VIP 1','VIP 2','VIP 3','VIP 5','VIP 8','SVIP','Kim cương','Đại gia'];

  /* ---------- helpers ---------- */
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = arr => arr[rndInt(0, arr.length - 1)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => Math.round(n).toLocaleString('de-DE').replace(/\./g, '.');
  const fmtShort = n => {
    if (n >= 1e9) return (n / 1e9).toFixed(n % 1e9 === 0 ? 0 : 1) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(n % 1e3 === 0 ? 0 : 1) + 'K';
    return String(Math.round(n));
  };
  const nowStr = () => {
    const d = new Date();
    const p = x => String(x).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${p(d.getDate())}/${p(d.getMonth() + 1)}`;
  };

  /* ---------- state ---------- */
  const defaultState = () => ({
    balance: CFG.startBalance,
    session: rndInt(100000, 999999),
    history: [],          // {s, dice:[], sum, side, my:{side,amount}, win}
    stats: { games: 0, wins: 0, best: 0, totalWin: 0 },
    sound: true,
    username: 'ZakaPlayer',
  });

  let S = load();
  function load() {
    try {
      const raw = localStorage.getItem(CFG.storeKey);
      if (!raw) return defaultState();
      const o = JSON.parse(raw);
      return Object.assign(defaultState(), o, { stats: Object.assign({ games: 0, wins: 0, best: 0, totalWin: 0 }, o.stats) });
    } catch (e) { return defaultState(); }
  }
  let saveT = null;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      try { localStorage.setItem(CFG.storeKey, JSON.stringify(S)); } catch (e) {}
    }, 150);
  }

  /* ---------- runtime ---------- */
  const R = {
    phase: 'idle',        // idle | betting | rolling | result
    endsAt: 0,
    bet: { side: null, amount: 0 },
    lastBet: null,
    chip: CHIPS[1],
    totals: { tai: 0, xiu: 0 },
    players: { tai: 0, xiu: 0 },
    dice: [1, 2, 3],
    botTimer: null,
    chatTimer: null,
    tickTimer: null,
    locked: false,
  };

  /* ---------- audio ---------- */
  let actx = null;
  const ensureAudio = () => {
    if (!S.sound) return null;
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  };
  const tone = (freq, dur, type = 'sine', gain = 0.12, delay = 0) => {
    const ac = ensureAudio(); if (!ac) return;
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  };
  const noiseBurst = (dur = 0.09, gain = 0.10, hp = 900) => {
    const ac = ensureAudio(); if (!ac) return;
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = ac.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(ac.destination); src.start();
  };
  const SFX = {
    tap()   { tone(680, 0.07, 'triangle', 0.06); },
    chip()  { noiseBurst(0.06, 0.06, 2200); tone(1180, 0.05, 'square', 0.03); },
    dice()  { for (let i = 0; i < 7; i++) setTimeout(() => noiseBurst(0.06, 0.07, 1200 + Math.random() * 1400), i * 90); },
    win()   { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.10, i * 0.085)); },
    lose()  { tone(240, 0.24, 'sawtooth', 0.07); tone(160, 0.42, 'sine', 0.09, 0.09); },
    tick()  { tone(980, 0.045, 'square', 0.03); },
    big()   { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'sine', 0.11, i * 0.09)); },
  };

  /* ---------- dice ---------- */
  const PIPS = {
    1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
  };
  function buildDie(value) {
    const d = document.createElement('div');
    d.className = 'die';
    for (let f = 1; f <= 6; f++) {
      const face = document.createElement('div');
      face.className = 'face';
      face.dataset.f = String(f);
      for (let i = 0; i < 9; i++) {
        const cell = document.createElement('span');
        if (PIPS[f].includes(i)) { cell.className = 'pip'; }
        face.appendChild(cell);
      }
      d.appendChild(face);
    }
    d.dataset.value = String(value);
    d.style.transform = faceTransform(value);
    return d;
  }
  function faceTransform(v) {
    switch (v) {
      case 1: return 'rotateX(0deg) rotateY(0deg)';
      case 2: return 'rotateX(0deg) rotateY(-90deg)';
      case 3: return 'rotateX(-90deg) rotateY(0deg)';
      case 4: return 'rotateX(90deg) rotateY(0deg)';
      case 5: return 'rotateX(0deg) rotateY(90deg)';
      case 6: return 'rotateX(0deg) rotateY(180deg)';
      default: return 'rotateX(0deg) rotateY(0deg)';
    }
  }
  function rollDieTo(die, value, i) {
    const spins = 360 * (2 + rndInt(1, 2));
    const rx = { 1: 0, 2: 0, 3: -90, 4: 90, 5: 0, 6: 0 }[value];
    const ry = { 1: 0, 2: -90, 3: 0, 4: 0, 5: 90, 6: 180 }[value];
    die.style.transition = `transform ${1.05 + i * 0.12}s cubic-bezier(.18,.85,.25,1)`;
    die.style.transform = `rotateX(${rx + spins}deg) rotateY(${ry + spins}deg)`;
  }

  /* ---------- money ---------- */
  const setBalance = (v, animate = false) => {
    S.balance = Math.max(0, Math.round(v));
    const el = $('#balance');
    if (animate) {
      el.style.transition = 'none'; el.style.transform = 'scale(1.14)'; el.style.color = '#8bf0b4';
      requestAnimationFrame(() => { el.style.transition = '.45s'; el.style.transform = 'scale(1)'; el.style.color = ''; });
    }
    el.textContent = fmt(S.balance);
    save();
  };

  /* ---------- toast / overlay ---------- */
  function toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = msg;
    $('#toastWrap').appendChild(el);
    setTimeout(() => el.remove(), 2300);
  }
  function showWinOverlay(win, amount, dice, sum) {
    const ov = $('#winOverlay');
    ov.classList.toggle('lose', !win);
    $('#winTitle').textContent = win ? 'BẠN THẮNG' : 'CHÚC MAY MẮN LẦN SAU';
    $('#winAmount').textContent = (win ? '+' : '-') + fmt(amount);
    $('#winSub').textContent = `${dice.join(' · ')}  —  Tổng ${sum}`;
    ov.classList.add('show');
    setTimeout(() => ov.classList.remove('show'), 2100);
  }

  /* ---------- render: dice ---------- */
  function renderDice(values) {
    R.dice = values.slice();
    $$('.die-slot').forEach((slot, i) => {
      slot.innerHTML = '';
      slot.appendChild(buildDie(values[i]));
    });
  }

  /* ---------- render: zones ---------- */
  function renderZones() {
    $('#totalTai').textContent = fmtShort(R.totals.tai);
    $('#totalXiu').textContent = fmtShort(R.totals.xiu);
    $('#playersTai').textContent = R.players.tai;
    $('#playersXiu').textContent = R.players.xiu;
    $('#mineTai').textContent = R.bet.side === 'tai' && R.bet.amount ? fmtShort(R.bet.amount) : '';
    $('#mineXiu').textContent = R.bet.side === 'xiu' && R.bet.amount ? fmtShort(R.bet.amount) : '';
    $$('.zone').forEach(z => {
      z.classList.toggle('picked', z.dataset.side === R.bet.side && !!R.bet.amount);
    });
  }

  /* ---------- render: history ---------- */
  function renderHistory() {
    const wrap = $('#history');
    wrap.innerHTML = '';
    const items = S.history.slice(0, 14);
    if (!items.length) {
      for (let i = 0; i < 8; i++) {
        const d = document.createElement('div');
        d.className = 'h-item empty';
        d.innerHTML = '<b>–</b>—';
        wrap.appendChild(d);
      }
      return;
    }
    items.forEach(h => {
      const d = document.createElement('div');
      d.className = 'h-item ' + h.side;
      const lbl = h.side === 'tai' ? 'TÀI' : h.side === 'xiu' ? 'XỈU' : '3X';
      d.innerHTML = `<b>${h.sum}</b>${lbl}`;
      wrap.appendChild(d);
    });
  }

  /* ---------- chips ---------- */
  function renderChips() {
    const wrap = $('#chips');
    wrap.innerHTML = '';
    CHIPS.forEach(c => {
      const b = document.createElement('button');
      b.className = 'chip' + (c.v === R.chip.v ? ' active' : '');
      b.dataset.v = c.v;
      b.innerHTML = `<img src="assets/img/${c.img}" alt="${c.label}">`;
      b.addEventListener('click', () => {
        R.chip = c;
        $('#chipValue').textContent = fmt(c.v);
        renderChips(); SFX.tap();
      });
      wrap.appendChild(b);
    });
  }

  /* ---------- session / timing ---------- */
  function newSession() {
    S.session = rndInt(100000, 999999);
    $('#sessionNo').textContent = '#' + S.session;
    $('#md5Text').textContent = 'MD5: ' + randomHash();
    save();
  }
  function randomHash() {
    const chars = '0123456789abcdef';
    let s = '';
    for (let i = 0; i < 10; i++) s += chars[rndInt(0, 15)];
    return s;
  }
  function hashOf(dice, session) {
    let h = 5381;
    const str = dice.join('-') + ':' + session;
    for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    let s = h.toString(16);
    while (s.length < 10) s = '0' + s;
    return s.slice(0, 10);
  }

  function startBetting() {
    R.phase = 'betting';
    R.locked = false;
    R.bet = { side: null, amount: 0 };
    R.totals = { tai: rndInt(3, 18) * 1e6 + rndInt(0, 9) * 1e5, xiu: rndInt(3, 18) * 1e6 + rndInt(0, 9) * 1e5 };
    R.players = { tai: rndInt(20, 90), xiu: rndInt(20, 90) };
    R.endsAt = Date.now() + CFG.bettingMs;
    $('#stageMsg').innerHTML = 'Chọn mức cược rồi bấm <b>TÀI</b> hoặc <b>XỈU</b>';
    $('#resultBadge').className = 'result-badge';
    $('#bowl').classList.remove('lift');
    $('#diceRow').classList.remove('show');
    newSession();
    renderZones();
    // dice under the bowl (visual filler)
    renderDice([rndInt(1, 6), rndInt(1, 6), rndInt(1, 6)]);
    startBots();
    tickLoop();
  }

  function lockBets() {
    R.locked = true;
    $('#stageMsg').innerHTML = 'Đã khoá cược — chuẩn bị mở bát…';
  }

  function startRolling() {
    R.phase = 'rolling';
    stopBots();
    $('#stageMsg').innerHTML = 'Đang lắc bát…';
    $('#diceRow').classList.add('show');
    $('#bowl').classList.add('lift');
    SFX.dice();

    const dice = [rndInt(1, 6), rndInt(1, 6), rndInt(1, 6)];
    const sum = dice.reduce((a, b) => a + b, 0);
    const side = sum >= 11 && !(dice[0] === dice[1] && dice[1] === dice[2]) ? 'tai'
                : sum <= 10 && !(dice[0] === dice[1] && dice[1] === dice[2]) ? 'xiu' : 'triple';

    $$('.die-slot').forEach((slot, i) => {
      slot.classList.add('rolling');
      const die = slot.querySelector('.die');
      setTimeout(() => {
        slot.classList.remove('rolling');
        if (die) rollDieTo(die, dice[i], i);
      }, 1500 + i * 130);
    });

    const settleAt = Date.now() + CFG.rollingMs;
    R.pending = { dice, sum, side, settleAt };
  }

  function settle() {
    const { dice, sum, side } = R.pending;
    R.phase = 'result';
    $('#md5Text').textContent = 'MD5: ' + hashOf(dice, S.session);

    const badge = $('#resultBadge');
    badge.textContent = side === 'triple' ? 'BỘ BA' : side === 'tai' ? 'TÀI' : 'XỈU';
    badge.className = 'result-badge show ' + side;

    const mySide = R.bet.side, myAmt = R.bet.amount;
    let win = 0, won = false;
    if (myAmt > 0) {
      won = mySide === side;
      win = won ? myAmt : -myAmt;
    }

    // push history
    S.history.unshift({
      s: S.session, dice, sum, side,
      my: myAmt ? { side: mySide, amount: myAmt, win: won } : null,
      win,
    });
    if (S.history.length > 80) S.history.length = 80;

    if (myAmt > 0) {
      if (won) {
        setBalance(S.balance + myAmt * 2, true); // stake already deducted at placement
        S.stats.wins++; S.stats.totalWin += myAmt;
        if (myAmt > S.stats.best) S.stats.best = myAmt;
        SFX.win();
        if (myAmt >= 500000) SFX.big();
      } else {
        SFX.lose();
      }
      S.stats.games++;
    }

    renderHistory();
    $$('.zone').forEach(z => {
      if (z.dataset.side === side) { z.classList.add('win-flash'); setTimeout(() => z.classList.remove('win-flash'), 950); }
    });

    if (myAmt > 0) {
      const txt = won ? 'BẠN THẮNG' : (side === 'triple' ? 'BỘ BA — TÀI/XỈU THUA' : 'BẠN THUA');
      $('#stageMsg').innerHTML = `<b>${txt}</b> · ${dice.join(' · ')} = ${sum}`;
      showWinOverlay(won, Math.abs(win), dice, sum);
    } else {
      $('#stageMsg').innerHTML = `Kết quả: <b>${side === 'triple' ? 'BỘ BA' : side === 'tai' ? 'TÀI' : 'XỈU'}</b> · ${dice.join(' · ')} = ${sum}`;
    }

    // chat flavour
    if (side === 'triple') pushChat({ sys: true, text: `Phiên #${S.session}: bộ ba ${dice[0]}-${dice[1]}-${dice[2]} — Tài/Xỉu thua!` });
    else if (Math.random() < 0.5) {
      const big = rndInt(2, 40) * 1e6;
      pushChat({ name: pick(BOT_NAMES), text: `Vừa ăn ${fmtShort(big)} bên ${side === 'tai' ? 'Tài' : 'Xỉu'} 🔥` });
    }

    setTimeout(() => {
      R.phase = 'wait';
      startBetting();
    }, CFG.resultMs);
  }

  /* ---------- loop ---------- */
  function tickLoop() {
    clearInterval(R.tickTimer);
    R.tickTimer = setInterval(() => {
      const left = Math.max(0, R.endsAt - Date.now());
      const total = CFG.bettingMs;
      const sec = Math.ceil(left / 1000);
      const pct = clamp(left / total, 0, 1);
      const circle = $('#prog');
      circle.style.strokeDashoffset = String(119.4 * (1 - pct));
      $('#timerNum').textContent = R.phase === 'betting' ? sec : '—';
      $('#timer').classList.toggle('warn', R.phase === 'betting' && sec <= 5);

      if (R.phase === 'betting') {
        if (sec <= 5 && !R.locked) { lockBets(); SFX.tick(); }
        if (left <= 0) {
          clearInterval(R.tickTimer);
          startRolling();
          setTimeout(() => { if (R.phase === 'rolling') settle(); }, CFG.rollingMs);
        }
      }
      if (R.phase === 'rolling') {
        $('#timerNum').textContent = Math.max(0, Math.ceil((R.pending.settleAt - Date.now()) / 1000));
      }
    }, 120);
  }

  /* ---------- bots ---------- */
  function startBots() {
    stopBots();
    R.botTimer = setInterval(() => {
      if (R.phase !== 'betting') return;
      const side = Math.random() < 0.52 ? 'tai' : 'xiu';
      const amt = pick([1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7]);
      R.totals[side] += amt;
      R.players[side] += 1;
      renderZones();
      if (Math.random() < 0.22) {
        pushChat({ name: pick(BOT_NAMES), text: pick([
          `Theo ${side === 'tai' ? 'Tài' : 'Xỉu'} ${fmtShort(amt)} 💰`,
          `Hôm nay ${side === 'tai' ? 'Tài' : 'Xỉu'} đang đỏ lắm`,
          `Ai theo ${side === 'tai' ? 'Tài' : 'Xỉu'} không?`,
          `${side === 'tai' ? 'Tài' : 'Xỉu'} thẳng tiến 🚀`,
        ]) });
      }
    }, 1100);
  }
  function stopBots() { clearInterval(R.botTimer); R.botTimer = null; }

  /* ---------- place bet ---------- */
  function placeBet(side, amount) {
    if (R.phase !== 'betting') { toast('Phiên này đã khoá cược rồi', 'bad'); SFX.lose(); return; }
    if (R.locked) { toast('Đã hết thời gian đặt cược', 'bad'); return; }
    if (amount <= 0) { toast('Chọn mức cược trước đã', 'bad'); return; }
    if (amount > S.balance) { toast('Không đủ xu — bấm dấu + để nhận thêm', 'bad'); return; }

    // đổi cửa thì hoàn lại tiền cửa cũ trước
    if (R.bet.amount > 0 && R.bet.side !== side) {
      setBalance(S.balance + R.bet.amount);
      R.totals[R.bet.side] -= R.bet.amount;
      R.bet = { side: null, amount: 0 };
    }
    setBalance(S.balance - amount);
    R.bet = { side, amount: R.bet.amount + amount };
    R.totals[side] += amount;
    R.players[side] += 1;
    R.lastBet = { side, amount };
    renderZones();
    SFX.chip();
    flyChip(side);
  }

  function flyChip(side) {
    const zone = $(`.zone[data-side="${side}"]`);
    const rect = zone.getBoundingClientRect();
    const img = document.createElement('img');
    img.src = `assets/img/${R.chip.img}`;
    img.className = 'fly-chip';
    const startX = window.innerWidth / 2 - 28, startY = window.innerHeight - 120;
    img.style.left = startX + 'px'; img.style.top = startY + 'px';
    document.body.appendChild(img);
    requestAnimationFrame(() => {
      const dx = rect.left + rect.width / 2 - 28 - startX;
      const dy = rect.top + rect.height / 2 - 17 - startY;
      img.style.transform = `translate(${dx}px,${dy}px) scale(.7) rotate(${rndInt(-140, 140)}deg)`;
      img.style.opacity = '0.15';
    });
    setTimeout(() => img.remove(), 700);
  }

  /* ---------- chat ---------- */
  const chatQueue = [];
  function pushChat(m) {
    chatQueue.push(m);
    if (chatQueue.length > 40) chatQueue.shift();
    renderChat();
    if (!m.sys && !m.me) {
      $('#chatBadge').style.display = 'grid';
      $('#chatBadge').textContent = String(Math.min(9, Number($('#chatBadge').textContent || 0) + 1));
    }
  }
  function renderChat() {
    const list = $('#chatList');
    list.innerHTML = '';
    chatQueue.forEach(m => {
      const d = document.createElement('div');
      if (m.sys) { d.className = 'msg sys'; d.textContent = m.text; }
      else {
        d.className = 'msg' + (m.me ? ' me' : '');
        d.innerHTML = `<span class="n">${m.name}</span><span class="t">${escapeHtml(m.text)}</span>`;
      }
      list.appendChild(d);
    });
    list.scrollTop = list.scrollHeight;
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  /* ---------- modals ---------- */
  const MODALS = {
    history() {
      $('#modalTitle').textContent = 'Lịch sử phiên';
      if (!S.history.length) return '<div class="m-empty">Chưa có phiên nào. Đặt cược phiên đầu tiên đi!</div>';
      const rows = S.history.slice(0, 40).map(h => {
        const cls = h.side === 'tai' ? 'tai' : h.side === 'xiu' ? 'xiu' : 'tri';
        const lbl = h.side === 'tai' ? 'TÀI' : h.side === 'xiu' ? 'XỈU' : 'BỘ BA';
        const mine = h.my ? `${fmtShort(h.my.amount)} · <span style="color:${h.my.win ? '#8bf0b4' : '#ff8b9c'}">${h.my.win ? '+' + fmtShort(h.my.amount) : '-' + fmtShort(h.my.amount)}</span>` : '<span style="color:#8a7565">—</span>';
        return `<tr><td>#${h.s}</td><td>${h.dice.join('·')} = <b>${h.sum}</b></td><td class="${cls}">${lbl}</td><td>${mine}</td></tr>`;
      }).join('');
      return `<table class="m-table"><thead><tr><th>Phiên</th><th>Xúc xắc</th><th>Kết quả</th><th>Cược của bạn</th></tr></thead><tbody>${rows}</tbody></table>`;
    },

    soicau() {
      $('#modalTitle').textContent = 'Soi cầu';
      const hist = S.history.slice(0, 30);
      if (hist.length < 3) return '<div class="m-empty">Cần ít nhất 3 phiên để phân tích cầu.</div>';
      const cells = hist.slice().reverse().map(h => {
        const cls = h.side === 'tai' ? 'tai' : h.side === 'xiu' ? 'xiu' : 'triple';
        return `<div class="cau-cell ${cls}">${h.sum}</div>`;
      }).join('');

      // streak analysis
      let streak = 1;
      for (let i = 1; i < hist.length; i++) { if (hist[i].side === hist[0].side) streak++; else break; }
      const sideVN = s => s === 'tai' ? 'TÀI' : s === 'xiu' ? 'XỈU' : 'BỘ BA';
      const last = sideVN(hist[0].side);
      let pattern = 'Cầu 1-1 (so le)';
      if (streak >= 3) pattern = `Cầu bệt ${last} (${streak} phiên)`;
      else if (hist.length >= 3 && hist[0].side === hist[2].side && hist[1].side !== hist[0].side) pattern = 'Cầu 1-1 (so le)';
      else if (hist.length >= 4 && hist[0].side === hist[1].side && hist[2].side === hist[3].side) pattern = 'Cầu 3-2';

      const taiCount = hist.filter(h => h.side === 'tai').length;
      const pct = Math.round(taiCount / hist.length * 100);

      return `
        <div class="cau-grid">${cells}</div>
        <div class="cau-note">
          <b>Nhận định:</b> ${pattern}<br>
          <b>Thống kê ${hist.length} phiên:</b> Tài ${taiCount} · Xỉu ${hist.length - taiCount} (${pct}% Tài)
        </div>
        <p style="color:#8a7565;font-size:11px;margin-top:12px">
          * Thống kê chỉ mang tính tham khảo cho vui. Mỗi phiên xúc xắc đều ngẫu nhiên, kết quả trước không ảnh hưởng kết quả sau.
        </p>`;
    },

    bxh() {
      $('#modalTitle').textContent = 'Bảng vinh danh';
      const hist = S.history.slice(0, 20);
      const players = [];
      for (let i = 0; i < 9; i++) {
        players.push({ name: pick(BOT_NAMES), tag: pick(BOT_TAGS), amt: rndInt(3, 320) * 1e6 });
      }
      if (S.stats.totalWin > 0) players.push({ name: S.username + ' (bạn)', tag: 'Bạn', amt: S.stats.totalWin + rndInt(0, 20) * 1e6 });
      players.sort((a, b) => b.amt - a.amt);
      return players.slice(0, 10).map((p, i) => `
        <div class="rank-row">
          <div class="rank-no">${i + 1}</div>
          <div class="rank-name">${escapeHtml(p.name)} <span style="color:#8a7565;font-size:10px">· ${p.tag}</span></div>
          <div class="rank-amt">${fmtShort(p.amt)} xu</div>
        </div>`).join('') +
        `<p style="color:#8a7565;font-size:11px;margin-top:12px">Bảng tổng kết thắng lớn trong 20 phiên gần nhất.</p>`;
    },

    guide() {
      $('#modalTitle').textContent = 'Hướng dẫn & Luật chơi';
      return `
        <div class="g-step"><div class="g-no">1</div><p><b>Chọn mức cược</b> — bấm vào một con chip ở thanh dưới (1K, 10K, 100K…).</p></div>
        <div class="g-step"><div class="g-no">2</div><p><b>Đặt cược</b> — bấm vào ô <b>TÀI</b> hoặc <b>XỈU</b>. Có thể bấm nhiều lần để cộng dồn.</p></div>
        <div class="g-step"><div class="g-no">3</div><p><b>Chờ mở bát</b> — 30 giây đếm ngược, 5 giây cuối khoá cược.</p></div>
        <div class="g-step"><div class="g-no">4</div><p><b>Nhận thưởng</b> — thắng nhận <b>cược × 2</b> (gồm cả vốn) ngay lập tức.</p></div>
        <h4 style="color:#ffe9a8;margin:18px 0 6px;font-size:13px">Luật tính kết quả</h4>
        <ul class="rule-list">
          <li>3 xúc xắc, tổng điểm <b>11 – 17</b> là <b>TÀI</b>.</li>
          <li>Tổng điểm <b>4 – 10</b> là <b>XỈU</b>.</li>
          <li><b>Bộ ba</b> (3 xúc xắc giống nhau: 111, 222 … 666) — cả TÀI và XỈU đều thua, nhà cái thắng.</li>
          <li>Tỉ lệ trả thưởng TÀI/XỈU: <b>1 : 1</b>.</li>
        </ul>
        <h4 style="color:#ffe9a8;margin:18px 0 6px;font-size:13px">Minh bạch MD5</h4>
        <p style="margin:0;color:#d9bfa4;font-size:12px">Mỗi phiên có mã MD5 riêng hiển thị ở đầu bàn cược, mã được chốt cùng lúc với kết quả để đối chiếu tính minh bạch.</p>
        <p style="color:#8a7565;font-size:11px;margin-top:16px">Đây là bản mô phỏng giải trí, xu ảo không có giá trị quy đổi.</p>`;
    },

    topup() {
      $('#modalTitle').textContent = 'Nạp xu (demo)';
      return `
        <p style="margin-top:0;color:#d9bfa4">Bản demo dùng <b>xu ảo</b> — nhận miễn phí để trải nghiệm bàn cược.</p>
        <div style="display:grid;gap:9px;margin-top:14px">
          ${[['1.000.000 xu', 'Tân thủ', 1000000], ['5.000.000 xu', 'Phổ biến', 5000000], ['20.000.000 xu', 'Đại gia', 20000000]].map(([a, b, v], i) => `
            <button class="ctrl ghost" data-topup="${v}" style="height:52px;display:flex;align-items:center;justify-content:space-between;padding:0 14px">
              <span style="font-size:13px;color:#ffe9a8">${a}</span>
              <span style="font-size:10px;color:#c8ab8e">${b}</span>
            </button>`).join('')}
        </div>
        <p style="color:#8a7565;font-size:11px;margin-top:14px">Không có giao dịch tiền thật. Toàn bộ số dư chỉ lưu trong trình duyệt của bạn.</p>`;
    },
  };

  function openModal(key) {
    const fn = MODALS[key];
    if (!fn) return;
    $('#modalBody').innerHTML = fn();
    $('#modal').classList.add('open');
    $$('[data-topup]').forEach(b => b.addEventListener('click', () => {
      const v = Number(b.dataset.topup);
      setBalance(S.balance + v, true);
      toast('+' + fmt(v) + ' xu (demo)', 'good');
      SFX.chip();
      $('#modal').classList.remove('open');
    }));
  }

  /* ---------- boot ---------- */
  function boot() {
    $('#uname').textContent = S.username;
    setBalance(S.balance);
    renderChips();
    renderHistory();
    $('#chipValue').textContent = fmt(R.chip.v);
    renderZones();

    // start after loader
    setTimeout(() => {
      $('#loader').classList.add('hide');
      startBetting();
    }, 1100);

    // events
    $$('.zone').forEach(z => z.addEventListener('click', () => {
      ensureAudio();
      placeBet(z.dataset.side, R.chip.v);
    }));
    $('#btnCancel').addEventListener('click', () => {
      if (R.phase !== 'betting' || !R.bet.amount) { toast('Chưa có cược để huỷ'); return; }
      setBalance(S.balance + R.bet.amount, true);
      R.totals[R.bet.side] -= R.bet.amount;
      R.bet = { side: null, amount: 0 };
      renderZones(); toast('Đã huỷ cược, hoàn xu', 'good'); SFX.chip();
    });
    $('#btnRepeat').addEventListener('click', () => {
      if (!R.lastBet) { toast('Chưa có phiên cược trước đó'); return; }
      placeBet(R.lastBet.side, R.lastBet.amount);
    });
    $('#btnAll').addEventListener('click', () => {
      if (R.phase !== 'betting') { toast('Đã khoá cược'); return; }
      const side = R.bet.side || (Math.random() < 0.5 ? 'tai' : 'xiu');
      if (S.balance <= 0) { toast('Không còn xu để đặt', 'bad'); return; }
      placeBet(side, S.balance);
    });
    $('#btnTopUp').addEventListener('click', () => openModal('topup'));
    $$('[data-modal]').forEach(b => b.addEventListener('click', () => openModal(b.dataset.modal)));
    $('#modalClose').addEventListener('click', () => $('#modal').classList.remove('open'));
    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') $('#modal').classList.remove('open'); });

    // chat
    const panel = $('#chatPanel');
    $('#btnChat').addEventListener('click', () => {
      panel.classList.add('open');
      $('#chatBadge').style.display = 'none';
      $('#chatBadge').textContent = '0';
    });
    $('#chatClose').addEventListener('click', () => panel.classList.remove('open'));
    $('#chatSend').addEventListener('click', sendMsg);
    $('#chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendMsg(); });
    function sendMsg() {
      const v = $('#chatInput').value.trim();
      if (!v) return;
      pushChat({ name: S.username, text: v, me: true });
      $('#chatInput').value = '';
      setTimeout(() => pushChat({ name: pick(BOT_NAMES), text: pick(['Chuẩn luôn 👍', 'Theo bạn này', 'Hên thế 😅', 'Tài đi ae ơi', 'Xỉu nay đỏ lắm']) }), 900);
    }

    // ambient chat
    pushChat({ sys: true, text: 'Chào mừng đến bàn TÀI XỈU MD5 — chúc may mắn!' });
    pushChat({ name: 'Hệ thống', text: 'Phiên mới bắt đầu, mời đặt cược.' });
    R.chatTimer = setInterval(() => {
      if (Math.random() < 0.55) pushChat({ name: pick(BOT_NAMES), text: pick([
        'Vào kèo thôi 🔥', 'Nay bệt Tài 4 phiên rồi', 'Ai all-in không',
        'Vừa gỡ lại hết rồi 😎', 'Bát này hơi lạ nha', 'Xỉu thẳng tiến',
        'Chúc cả bàn may mắn 🍀', 'Đổi gió sang Tài phát',
      ]) });
    }, 7000);

    // resume audio on first touch
    document.addEventListener('pointerdown', ensureAudio, { once: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
