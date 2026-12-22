/* 作曲 第1版(番号 999999 まで): seed から 1 曲ぶんの音符イベントを作る。DOM/Audio に依存しない純関数。 */
(function (root) {
  'use strict';

  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    const f = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (lo, hi) => lo + (hi - lo) * f();
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    return f;
  }

  const QUALITY = {
    m9: [0, 3, 7, 10, 14], m7: [0, 3, 7, 10], M9: [0, 4, 7, 11, 14],
    '9sus4': [0, 5, 7, 10, 14], '9': [0, 4, 7, 10, 14],
    'm7♭5': [0, 3, 6, 10], '7♭9': [0, 4, 7, 10, 13], m6: [0, 3, 7, 9, 14],
  };
  const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };

  // [主音からの半音, 和音の種類, 転回時のベース(省略可)] を 1 小節ずつ、8 小節。
  const PROG = {
    minor: [
      [[0, 'm9'], [8, 'M9'], [5, 'm9'], [7, 'm7'], [0, 'm9'], [8, 'M9'], [5, 'm9'], [10, '9sus4']],
      [[8, 'M9'], [10, '9'], [7, 'm7'], [0, 'm9'], [8, 'M9'], [10, '9'], [3, 'M9'], [7, '7♭9']],
      [[5, 'm9'], [10, '9'], [3, 'M9'], [8, 'M9'], [2, 'm7♭5'], [7, '7♭9'], [0, 'm9'], [0, 'm9', 10]],
      [[0, 'm9'], [7, 'm7', 10], [8, 'M9'], [3, 'M9', 7], [5, 'm9'], [0, 'm9', 3], [2, 'm7♭5'], [7, '7♭9']],
    ],
    major: [
      [[5, 'M9'], [4, 'm7'], [9, 'm9'], [0, 'M9'], [5, 'M9'], [4, 'm7'], [2, 'm9'], [7, '9sus4']],
      [[0, 'M9'], [4, 'm7'], [5, 'M9'], [5, 'm6'], [0, 'M9', 4], [9, 'm9'], [2, 'm9'], [7, '9sus4']],
      [[5, 'M9'], [7, '9sus4'], [4, 'm7'], [9, 'm9'], [2, 'm9'], [7, '9sus4'], [0, 'M9'], [0, '9']],
      [[0, 'M9'], [7, '9sus4', 11], [9, 'm9'], [4, 'm7', 7], [5, 'M9'], [0, 'M9', 4], [2, 'm9'], [7, '9sus4']],
    ],
  };

  // 2 小節(32 ステップ)のメロディのリズム [開始, 長さ]
  const RHYTHM = [
    [[0, 6], [6, 2], [8, 8], [18, 2], [20, 4], [24, 8]],
    [[2, 2], [4, 2], [6, 6], [12, 4], [16, 14]],
    [[0, 4], [4, 4], [8, 6], [14, 2], [16, 10], [28, 2], [30, 2]],
    [[0, 3], [3, 3], [6, 6], [12, 4], [16, 3], [19, 3], [22, 10]],
    [[4, 4], [8, 2], [10, 2], [12, 4], [16, 12], [28, 4]],
    [[0, 10], [10, 2], [12, 4], [16, 6], [22, 10]],
  ];
  const CADENCE = [
    [[0, 4], [4, 4], [8, 8], [16, 16]],
    [[2, 2], [4, 4], [8, 4], [12, 4], [16, 16]],
    [[0, 6], [6, 2], [8, 8], [20, 12]],
  ];

  // 伴奏の型。B=低音 F=低音の5度上 0-3=内声 C=内声を和音で
  const TEXTURE = {
    sparse: ['B.......C.......', 'B.....1...2.3...', 'B...0...1...2...'],
    eighth: ['B.F.1.2.3.2.1.2.', 'B.F.0.2.1.3.2.1.', 'B.0.2.1.3.1.2.0.'],
    flow: ['BF01232101232121', 'B.F0123F01232101', 'BF02132F02132120', 'B012F1230123F232'],
    pulse: ['B..C..C...C..C..', 'B.C...C.F.C...C.', 'B..C..1.F.C..12.'],
  };

  const mod = (a, n) => ((a % n) + n) % n;
  const NAME_S = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
  const NAME_F = 'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ');
  const KEY_JA = {
    major: ['ハ長調', '変ニ長調', 'ニ長調', '変ホ長調', 'ホ長調', 'ヘ長調', '変ト長調', 'ト長調', '変イ長調', 'イ長調', '変ロ長調', 'ロ長調'],
    minor: ['ハ短調', '嬰ハ短調', 'ニ短調', '変ホ短調', 'ホ短調', 'ヘ短調', '嬰ヘ短調', 'ト短調', '嬰ト短調', 'イ短調', '変ロ短調', 'ロ短調'],
  };
  const FLAT = { major: [1, 3, 5, 6, 8, 10], minor: [0, 2, 3, 5, 7, 10] };

  function voice(chord, prev) {
    // 根音を除いた 4 声を、直前の和音からなるべく動かさずに置く
    let tones = chord.tones.slice(1);
    if (tones.length < 4) tones = tones.concat(0);
    const pcs = tones.map((t) => mod(chord.root + t, 12));
    const ref = prev || [55, 59, 62, 66];
    let best = null, bestCost = 1e9;
    const walk = (i, acc) => {
      if (i === pcs.length) {
        const v = acc.slice().sort((a, b) => a - b);
        let c = 0;
        for (let k = 0; k < 4; k++) c += Math.abs(v[k] - ref[k]);
        for (let k = 1; k < 4; k++) {
          const g = v[k] - v[k - 1];
          if (g > 7) c += (g - 7) * 3;
          if (g === 1) c += k === 3 ? 9 : 4; // 一番上の半音はにごりやすい
        }
        c += Math.abs((v[0] + v[3]) / 2 - 60) * 0.8;
        if (c < bestCost) { bestCost = c; best = v; }
        return;
      }
      for (let n = 51; n <= 70; n++) if (mod(n, 12) === pcs[i]) walk(i + 1, acc.concat(n));
    };
    walk(0, []);
    return best;
  }

  function compose(seed) {
    const R = rng(seed);
    const mode = R.chance(0.6) ? 'minor' : 'major';
    const key = Math.floor(R() * 12);
    const bpm = Math.round(R.range(70, 94));
    const names = FLAT[mode].includes(key) ? NAME_F : NAME_S;
    const swing = R.pick([0, 0, 0.04, 0.09]);
    const scalePcs = SCALE[mode].map((s) => mod(s + key, 12));

    const progA = R.pick(PROG[mode]);
    let progB = R.pick(PROG[mode]);
    while (progB === progA) progB = R.pick(PROG[mode]);

    const mk = ([r, q, b]) => {
      const root = mod(key + r, 12), bass = b === undefined ? root : mod(key + b, 12);
      const tones = QUALITY[q];
      const pcs = tones.map((t) => mod(root + t, 12));
      const alien = pcs.filter((p) => !scalePcs.includes(p));
      const scale = scalePcs.filter((p) => !alien.some((a) => mod(a - p, 12) === 1 || mod(p - a, 12) === 1)).concat(alien);
      // 和音の構成音の半音上は、長く伸ばすと濁るので強拍から外す
      return {
        root, bass, tones, pcs, scale,
        name: names[root] + (q === 'M9' ? 'maj9' : q) + (bass !== root ? '/' + names[bass] : ''),
        light: q === 'M9' || q === '9sus4' ? 1 : q === '9' ? 0.7 : q === 'm9' || q === 'm7' ? 0.3 : 0,
      };
    };
    const A = progA.map(mk), B = progB.map(mk);
    const home = mk([0, mode === 'minor' ? 'm9' : 'M9']);

    /* ---- メロディ ---- */
    const nearest = (target, pcs, avoid) => {
      for (let d = 0; d < 12; d++) for (const s of target >= 76 ? [-1, 1] : [1, -1]) {
        const n = target + d * s;
        if (pcs.includes(mod(n, 12)) && n !== avoid) return n;
      }
      return target;
    };
    const contour = (len) => {
      const out = [0]; let dir = R.chance(0.6) ? 1 : -1;
      for (let i = 1; i < len; i++) {
        if (i === 1 && R.chance(0.65)) { out.push(dir * R.pick([4, 5, 7])); dir = -dir; continue; }
        if (R.chance(0.28)) dir = -dir;
        out.push(dir * R.pick([1, 2, 2, 2, 3]));
      }
      return out;
    };
    const makeMelody = (chords, center) => {
      const r1 = R.pick(RHYTHM); let r2 = R.pick(RHYTHM); while (r2 === r1) r2 = R.pick(RHYTHM);
      const c1 = contour(r1.length), c2 = contour(r2.length), rc = R.pick(CADENCE), cc = contour(rc.length);
      const plan = [[r1, c1, 0], [r1, c1, R.pick([-2, 2, 3])], [r2, c2, R.pick([3, 5])], [rc, cc, 0]];
      const notes = []; let p1 = -1, p2 = -1;
      plan.forEach(([rh, ct, shift], ph) => {
        let cur = center + shift;
        rh.forEach(([st, du], i) => {
          const abs = ph * 32 + st, ch = chords[Math.floor(abs / 16)];
          cur += ct[i];
          if (cur > center + 12) cur -= 7;
          if (cur < center - 8) cur += 5;
          const strong = du >= 4 || st % 8 === 0;
          const good = strong ? ch.pcs.slice(ch.pcs.length > 4 ? 1 : 0) : ch.scale;
          let n = nearest(cur, good);
          if (n === p1 && (n === p2 || !strong)) n = nearest(cur, good, n);
          if (ph === 3 && i === rh.length - 1) n = nearest(cur, [ch.pcs[1], ch.pcs[2]]);
          cur = n; p2 = p1; p1 = n;
          notes.push({ s: abs, d: du, m: n, strong });
        });
      });
      return notes;
    };
    const melA = makeMelody(A, 71), melB = makeMelody(B, 75);

    /* ---- 構成 ---- */
    const texA = R.pick(['eighth', 'flow']);
    const sections = [
      { id: 'intro', chords: A.slice(0, 4), tex: R.pick(['sparse', 'eighth']), lev: 0.42, mel: null },
      { id: 'A', chords: A, tex: texA, lev: 0.55, mel: melA },
      { id: 'B', chords: B, tex: R.pick(['pulse', 'flow']), lev: 0.72, mel: melB, dbl: 0.6 },
      { id: "A'", chords: A, tex: 'flow', lev: 0.66, mel: melA, dbl: 0.4, vary: true },
      { id: 'outro', chords: A.slice(0, 2), tex: 'sparse', lev: 0.4, mel: null },
    ];

    /* ---- 時間: 小節ごとに緩急をつける ---- */
    const step = 60 / bpm / 4;
    const barTime = [0.35]; const barStep = [];
    const totalBars = sections.reduce((n, s) => n + s.chords.length, 0);
    let bi = 0;
    sections.forEach((s) => s.chords.forEach((_, i) => {
      const last = i === s.chords.length - 1;
      let k = 1 + 0.012 * Math.sin(i * 1.6 + seed);
      if (last) k = 1.07;
      if (s.id === 'outro') k = 1.1 + 0.16 * i;
      barStep.push(step * k); barTime.push(barTime[bi] + step * k * 16); bi++;
    }));
    const at = (bar, st) => barTime[bar] + (st + (st % 2 === 1 ? swing : 0)) * barStep[bar];

    /* ---- 音符にする ---- */
    const ev = [], chordsOut = [];
    const hum = (v) => (R() + R() - 1) * v;
    const push = (t, m, v, off, role, light) => ev.push({ t: Math.max(0, t), m, v: Math.min(0.95, Math.max(0.06, v)), off, role, light });

    let bar = 0, prev = null;
    sections.forEach((sec) => {
      const pat = R.pick(TEXTURE[sec.tex]);
      const mel = sec.mel || [];
      sec.chords.forEach((ch, i) => {
        const v = (prev = voice(ch, prev));
        let bass = 36 + mod(ch.bass - 0, 12); if (bass > 44) bass -= 12;
        const fifth = bass + (ch.bass === ch.root ? (ch.tones.includes(7) ? 7 : 12) : 12);
        const pedal = barTime[bar + 1] + 0.06;
        const arc = 0.88 + 0.2 * Math.sin((Math.PI * (i + 0.5)) / Math.min(8, sec.chords.length));
        chordsOut.push({ t: barTime[bar], name: ch.name, light: ch.light, sec: sec.id });

        // この小節で鳴っているメロディ
        const here = mel.filter((n) => n.s >= i * 16 && n.s < i * 16 + 16);
        const melAt = (st) => { let r = null; for (const n of mel) if (n.s <= i * 16 + st && n.s + n.d > i * 16 + st) r = n; return r; };

        for (let st = 0; st < 16; st++) {
          const c = pat[st]; if (c === '.') continue;
          const lift = st % 8 === 0 ? 1.1 : st % 4 === 0 ? 1 : 0.86;
          const base = sec.lev * arc * lift;
          const t = at(bar, st) + hum(0.009);
          const m = melAt(st), top = m ? m.m - 2 : 99;
          if (c === 'B') {
            push(t, bass, base * 0.78, pedal, 'bass', ch.light);
            if (sec.lev > 0.6 && st === 0 && bass >= 36) push(t + 0.012, bass - 12, base * 0.42, pedal, 'bass', ch.light);
          } else if (c === 'F') push(t, fifth, base * 0.52, pedal, 'bass', ch.light);
          else if (c === 'C') v.forEach((n, k) => { if (n < top) push(t + k * R.range(0.008, 0.02), n, base * (0.44 + 0.03 * k), pedal, 'inner', ch.light); });
          else {
            const n = v[+c];
            if (n >= top || (st % 4 && R.chance(0.07))) continue;
            push(t, n, base * R.range(0.46, 0.58), pedal, 'inner', ch.light);
          }
        }

        here.forEach((n) => {
          const st = n.s - i * 16, t = at(bar, st) + hum(0.008) + 0.006;
          const off = Math.max(at(bar, Math.min(16, st + n.d)) + 0.12, pedal);
          let vel = sec.lev * arc * (n.strong ? 1.16 : 0.98) * R.range(0.95, 1.05);
          let m = n.m;
          if (sec.vary && n.d <= 2 && R.chance(0.35)) m = nearest(m + R.pick([-3, 3]), ch.scale);
          if (n.d >= 8 && R.chance(sec.vary ? 0.4 : 0.15)) push(t - 0.075, nearest(m - 1, ch.scale, m), vel * 0.5, t + 0.05, 'melody', ch.light);
          push(t, m, vel, off, 'melody', ch.light);
          if (sec.dbl && n.strong && R.chance(sec.dbl)) {
            const low = [3, 4, 5, 7, 8, 9].map((d) => m - d).filter((x) => ch.pcs.includes(mod(x, 12)));
            if (low.length) push(t - 0.01, R.pick(low), vel * 0.6, off, 'melody', ch.light);
          }
          // 再現部の長い音には、上へ抜ける小さな応答を添える
          if (sec.vary && n.d >= 10 && st <= 6 && R.chance(0.7)) {
            [4, 6, 8].forEach((d, k) => push(at(bar, Math.min(15.5, st + d)), nearest(m + 5 + k * 4, ch.pcs), vel * 0.42, off, 'melody', ch.light));
          }
        });
        bar++;
      });
    });

    /* ---- 終止 ---- */
    const end = barTime[totalBars] + 0.12, v = voice(home, prev);
    let hb = 36 + home.root; if (hb > 44) hb -= 12;
    [hb, hb + 7, ...v, nearest(77, [home.pcs[2], home.pcs[4]])].forEach((n, k) =>
      push(end + k * 0.085, n, 0.36 - k * 0.012, end + 7, k < 2 ? 'bass' : 'inner', home.light));
    chordsOut.push({ t: end, name: home.name, light: home.light, sec: 'end' });

    ev.sort((a, b) => a.t - b.t);
    return { seed, bpm, mode, key, keyName: KEY_JA[mode][key], events: ev, chords: chordsOut, duration: end + 7.5 };
  }

  root.Composer = { compose, rng, voice, mod, NAME_S, NAME_F, KEY_JA, FLAT, QUALITY }; // 後半は composer2.js も使う
})(typeof self !== 'undefined' ? self : globalThis);
