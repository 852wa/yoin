(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const vis = new Visual($('stage'));
  const SITE = '852wa.github.io/yoin'; // 録画の左下に入れるアドレス
  const CREDIT = ['Piano: Salamander Grand Piano by Alexander Holm', 'CC BY 3.0 (creativecommons.org/licenses/by/3.0), modified'];
  const AHEAD = 2.6; // 秒。タブが裏に回っても途切れないよう先まで予約する

  let ctx, g, bank, rec = null, token = 0;
  let tone = 'salamander', active = tone; // 選んだ音色 / いま鳴っている音色
  let piece, ci = 0, state = 'idle', t0 = 0, si = 0, vi = 0, live = [], idleStart = performance.now() / 1000;

  /* 映像と色のランダム選択。曲の番号から決めるので、同じ番号なら録画し直しても共有しても同じ見た目になる */
  const LOOKS = ['liquid', 'solid', 'shapes', 'track', 'curve', 'line', 'both', 'net', 'blob'];
  const look = (seed) => { const r = Composer.rng(seed * 31 + 7); r(); return { mode: r.pick(LOOKS), paper: Math.floor(r() * PAPERS.length) }; };
  /* 次の曲は、映像も色も今と違うものになる番号を選ぶ */
  const newSeed = () => {
    for (;;) {
      const s = Composer.pick(), a = look(s), b = piece && look(piece.seed);
      if (!b || (a.mode !== b.mode && a.paper !== b.paper)) return s;
    }
  };
  const fromHash = () => { const n = parseInt(location.hash.slice(1), 10); return n > 0 && n <= Composer.LAST ? n : null; };

  function setPiece(seed) {
    piece = Composer.compose(seed); vis.seed = seed; applyLook(); si = vi = ci = 0; vis.clear();
    history.replaceState(null, '', '#' + seed);
    $('title').textContent = `No. ${seed}`;
    $('meta').textContent = `${piece.keyName} · ${piece.meter || '4/4'} · ${piece.bpm} BPM · ${Math.floor(piece.duration / 60)}:${String(Math.floor(piece.duration % 60)).padStart(2, '0')}`;
    $('chord').textContent = '';
  }
  function setState(s) {
    state = s; document.body.dataset.state = s;
    $('play').textContent = s === 'playing' ? '一時停止' : s === 'loading' ? '準備中' : '再生';
    $('rec').disabled = !!rec; $('next').disabled = !!rec;
    wake();
  }
  function audio() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    g = Piano.graph(ctx, ctx.destination); bank = new Piano.Bank(ctx.sampleRate);
  }
  function silence() {
    live.forEach(({ s }) => { try { s.stop(); } catch (_) {} }); live = [];
  }

  async function start() {
    const my = ++token; audio(); ctx.resume();
    silence(); si = vi = ci = 0; vis.clear(); setState('loading');
    do {
      active = tone;
      try { await bank.load(piece, active, (p) => { if (my === token) $('bar').style.transform = `scaleX(${p})`; }); } catch (_) { missing(); }
      if (my !== token) return false;
    } while (active !== tone);
    g.setTone(active); bank.keep(active);
    await ctx.resume();
    g.master.gain.cancelScheduledValues(0); g.master.gain.setValueAtTime(1, ctx.currentTime);
    t0 = ctx.currentTime + 0.25; setState('playing'); pump();
    return true;
  }
  function pump() {
    if (state !== 'playing') return;
    const now = ctx.currentTime - t0;
    while (si < piece.events.length && piece.events[si].t < now + AHEAD) {
      const e = piece.events[si++], when = Math.max(ctx.currentTime, t0 + e.t);
      live.push({ s: Piano.play(ctx, g, bank.at(e.m, active), e, when, active), when });
    }
    if (live.length > 400) live = live.slice(-200);
    if (now > piece.duration) { if (rec) stopRec(); else { setPiece(newSeed()); start(); } }
  }
  setInterval(pump, 100);

  function missing() { // 録音素材を読めなかったら、合成のグランドで続ける
    say('録音素材を読み込めなかったため、グランドで演奏します'); $('tone').value = 'grand'; return setTone('grand');
  }
  /* 音色の変更: 裏で波形を用意し、まだ鳴っていない音から差し替える */
  async function setTone(name) {
    tone = name; $('credit').hidden = !Piano.TONES[name].sampled; const my = token;
    if (!ctx || state === 'idle' || state === 'loading') return;
    say('音色を準備しています');
    try { await bank.load(piece, name); } catch (_) { return missing(); }
    if (my !== token || tone !== name) return;
    const cut = ctx.currentTime + 0.05;
    live = live.filter((n) => { if (n.when <= cut) return true; try { n.s.stop(); } catch (_) {} return false; });
    si = piece.events.findIndex((e) => t0 + e.t > cut); if (si < 0) si = piece.events.length;
    active = name; g.setTone(name); bank.keep(name); pump(); say('');
  }

  async function toggle() {
    if (state === 'playing') { if (rec) return stopRec(); setState('paused'); await ctx.suspend(); }
    else if (state === 'paused') { await ctx.resume(); setState('playing'); }
    else if (state === 'idle') await start();
  }
  async function change(seed) {
    if (rec) return;
    const was = state;
    if (ctx && was === 'playing') {
      const my = ++token;
      g.master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      await new Promise((r) => setTimeout(r, 450)); if (my !== token) return;
    }
    setPiece(seed); await start();
  }

  /* ---- 録画: 1 曲ぶんを正方形の動画にする ---- */
  const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  async function record() {
    if (rec) return stopRec();
    const type = window.MediaRecorder && TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return say('このブラウザは録画に対応していません');
    audio();
    rec = { stop() {} }; document.body.classList.add('rec'); vis.setFixed(1080);
    // 直前まで鳴っていた残響が冒頭に混ざらないよう、音の通り道を新しくする
    silence(); g.master.disconnect(); g = Piano.graph(ctx, ctx.destination);
    if (!(await start())) return endRec();
    vis.cut();
    const dest = ctx.createMediaStreamDestination(); g.master.connect(dest);
    const stream = $('stage').captureStream(60); dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 256e3 }), parts = [], seed = piece.seed;
    mr.ondataavailable = (e) => e.data.size && parts.push(e.data);
    mr.onstop = () => {
      g.master.disconnect(dest); stream.getTracks().forEach((t) => t.stop());
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type: type.split(';')[0] }));
      a.download = `yoin-${seed}.${type.includes('mp4') ? 'mp4' : 'webm'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      endRec(); say(Piano.TONES[active].sampled ? '動画を保存しました。左下にアドレスと音源のクレジットが入っています' : '動画を保存しました');
    };
    rec = mr; mr.start(1000); setState('playing');
    say('この曲を最初から録画しています。このタブを開いたままにしてください');
  }
  function stopRec() { if (rec && rec.state === 'recording') rec.stop(); }
  function endRec() {
    rec = null; document.body.classList.remove('rec'); vis.setFixed(null); silence(); ++token;
    setPiece(piece.seed); idleStart = performance.now() / 1000; setState('idle');
  }

  let sayT; function say(s) { $('say').textContent = s; clearTimeout(sayT); sayT = setTimeout(() => ($('say').textContent = ''), 5000); }

  /* ---- 操作 ---- */
  $('play').onclick = $('begin').onclick = toggle;
  $('next').onclick = () => change(newSeed());
  $('rec').onclick = record; $('stoprec').onclick = stopRec;
  const MODES = { random: 'ランダム', auto: '曲の中で変化', liquid: '流体', solid: '立体', shapes: '図形', track: '追跡（直角）', curve: '追跡（曲線）', line: '追跡（直線）', both: '網と膜', net: '網', blob: '膜' };
  const store = { get(k) { try { return localStorage.getItem('yoin-' + k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem('yoin-' + k, v); } catch (_) {} } };
  /* 選択欄を作り、前回の選択を復元する */
  function choice(id, options, apply, first) {
    const el = $(id), saved = store.get(id);
    for (const [v, label] of Object.entries(options)) el.add(new Option(label, v));
    if (first) el.value = first;
    if (saved in options) el.value = saved;
    el.onchange = () => { store.set(id, el.value); apply(el.value); };
    apply(el.value);
    return () => { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.onchange(); };
  }
  function applyLook() {
    if (!piece) return;
    const r = look(piece.seed), m = $('mode'), c = $('paper');
    vis.mode = m.value === 'random' ? r.mode : m.value;
    vis.paper = c.value === 'random' ? r.paper : +c.value.slice(1);
    // ランダムのときは、いま何が選ばれているかも見せる
    m.options[0].text = m.value === 'random' ? `ランダム: ${MODES[r.mode]}` : 'ランダム';
    c.options[0].text = c.value === 'random' ? `ランダム: ${PAPERS[r.paper].name}` : 'ランダム';
    const p = PAPERS[vis.paper];
    document.documentElement.style.setProperty('--bg', `rgb(${p.bg})`); document.documentElement.style.setProperty('--ink', `rgb(${p.ink})`);
  }
  const nextMode = choice('mode', MODES, applyLook);
  const nextTone = choice('tone', Object.fromEntries(Object.entries(Piano.TONES).map(([k, t]) => [k, t.name])), setTone, tone);
  // 数字だけのキーは先頭に並べ替えられるので、名前の前に p を付ける
  const nextPaper = choice('paper', { random: 'ランダム', ...Object.fromEntries(PAPERS.map((p, i) => ['p' + i, p.name])) }, applyLook);
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'Space') { if (/^(BUTTON|SELECT)$/.test(e.target.tagName)) return; e.preventDefault(); toggle(); }
    else if (e.key === 'n') change(newSeed()); else if (e.key === 'v') nextMode(); else if (e.key === 't') { if (!rec) nextTone(); } else if (e.key === 'c') nextPaper();
  });
  let wakeT; function wake() { document.body.classList.remove('quiet'); clearTimeout(wakeT); wakeT = setTimeout(() => state === 'playing' && document.body.classList.add('quiet'), 3200); }
  ['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach((n) => addEventListener(n, wake, { passive: true }));
  addEventListener('resize', () => vis.resize());
  addEventListener('hashchange', () => { const s = fromHash(); if (s && s !== piece.seed) state === 'idle' ? setPiece(s) : change(s); });

  /* ---- 描画 ---- */
  let last = performance.now(), vt = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (state === 'playing') vt = ctx.currentTime - t0 - Math.min(0.3, ctx.outputLatency || ctx.baseLatency || 0);
    else if (state === 'idle') { // 再生前は、これから弾く曲を無音で下見せする
      vt = now / 1000 - idleStart; if (vt > piece.duration) { idleStart = now / 1000; vi = ci = 0; vis.clear(); vt = 0; }
    } else if (state === 'loading') vt = -1;
    while (ci < piece.chords.length && piece.chords[ci].t <= vt) { const c = piece.chords[ci++]; vis.chord(c, c.t); }
    while (vi < piece.events.length && piece.events[vi].t <= vt) { const e = piece.events[vi++]; if (vt - e.t < 0.5) vis.note(e, e.t); }
    const ch = ci ? piece.chords[ci - 1].name : '';
    if ($('chord').textContent !== ch) $('chord').textContent = ch;
    if (state !== 'loading') $('bar').style.transform = `scaleX(${state === 'idle' ? 0 : Math.max(0, Math.min(1, vt / piece.duration))})`;
    vis.draw(vt, state === 'paused' ? 0 : dt, dt);
    if (rec) vis.stamp(Piano.TONES[active].sampled ? [SITE, ...CREDIT] : [SITE]);
  }
  setPiece(fromHash() || newSeed()); setState('idle'); requestAnimationFrame(frame);
  window.__yoin = { get state() { return state; }, get piece() { return piece; }, get ctx() { return ctx; }, get bank() { return bank; }, vis };
})();
