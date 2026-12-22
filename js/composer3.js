/* 作曲 第3版: 番号 10000000 以上の曲。
   初版の響きを土台に、曲ごとに「性格」を 1 つ決め、拍子・速さ・伴奏・和音の流れをその性格に合うものだけで揃える。
   旋律は 1 つの短い動機から作り、候補を複数作曲して、濁り・間延び・跳びすぎが最も少ないものを採用する。 */
(function (root) {
  'use strict';
  const { rng, compose: older, voice, mod, NAME_S, NAME_F, KEY_JA, FLAT, QUALITY: Q1 } = root.Composer;
  const FIRST = 10000000, LAST = 19999999, MIN = 60, MAX = 240, TAIL = 7.5, TRIES = 10;
  const QUALITY = { ...Q1, add9: [0, 4, 7, 14] };
  const LIGHT = { M9: 1, '9sus4': 1, add9: 1, 9: 0.7, m9: 0.3, m7: 0.3 };
  const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };

  // 主音からの半音:種類/ベース。4 小節の前半と後半。どの組み合わせでも自然につながるものだけに絞る
  const parse = (s) => s.trim().split('\n').map((l) => l.trim().split(/\s+/).map((c) => { const [, r, q, b] = c.match(/^(\d+):([^/]+)(?:\/(\d+))?$/); return [+r, q, b === undefined ? undefined : +b]; }));
  const PROG = {
    minor: { home: parse(`
      0:m9 8:M9 5:m9 7:m7
      0:m9 7:m7/10 8:M9 3:M9/7
      0:m9 10:add9 8:M9 10:9sus4
      0:m9 5:m9 10:9 3:M9
      0:m9 8:M9 3:M9 10:add9`), away: parse(`
      8:M9 10:9 7:m7 0:m9
      5:m9 10:9 3:M9 8:M9
      8:M9 3:M9/7 5:m9 0:m9
      5:m9 0:m9/3 8:M9 7:m7
      3:M9 10:add9/2 8:M9 5:m9`), tail: parse(`
      5:m9 0:m9/3 2:m7♭5 7:7♭9
      8:M9 10:9 3:M9 7:7♭9
      0:m9 8:M9 5:m9 10:9sus4
      2:m7♭5 7:7♭9 0:m9 0:m9/10
      8:M9 7:m7 5:m9 10:9sus4
      5:m9 7:m7 8:M9 10:9sus4`),
      loop: parse(`
      8:M9 0:m9 8:M9 0:m9
      5:m9 0:m9 8:M9 0:m9
      0:m9 8:M9 3:M9 10:add9
      8:M9 10:add9 0:m9 0:m9
      0:m9 3:M9 8:M9 5:m9
      5:m9 8:M9 0:m9 10:add9`) },
    major: { home: parse(`
      0:M9 4:m7 5:M9 5:m6
      0:M9 7:9sus4/11 9:m9 4:m7/7
      0:M9 9:m9 2:m9 7:9sus4
      0:add9 0:M9/4 5:M9 7:add9
      0:M9 5:M9 9:m9 5:M9`), away: parse(`
      5:M9 4:m7 9:m9 0:M9
      5:M9 7:9sus4 4:m7 9:m9
      9:m9 5:M9 0:M9/4 7:9sus4
      2:m9 7:9sus4 4:m7 9:m9`), tail: parse(`
      5:M9 4:m7 2:m9 7:9sus4
      0:M9/4 9:m9 2:m9 7:9sus4
      5:M9 0:M9/4 2:m9 7:9sus4
      2:m9 4:m7 5:M9 7:9sus4
      9:m9 4:m7 5:M9 7:9sus4`),
      loop: parse(`
      5:M9 0:M9 5:M9 9:m9
      0:M9 5:M9 9:m9 5:M9
      5:M9 7:add9 9:m9 0:M9
      2:m9 5:M9 0:M9 0:M9/4
      9:m9 5:M9 0:M9 7:add9`) },
  };

  /* 曲の性格。r=2 小節のリズム [開始,長さ]、cad=締めの 2 小節、calm/main/rich=伴奏の型(静か・基本・豊か)
     B=低音 F=5度上 0-3=内声 C=和音 */
  const R4 = [[[0, 6], [6, 2], [8, 8], [18, 2], [20, 4], [24, 8]], [[2, 2], [4, 2], [6, 6], [12, 4], [16, 14]], [[0, 4], [4, 4], [8, 6], [14, 2], [16, 10], [28, 2], [30, 2]],
    [[0, 3], [3, 3], [6, 6], [12, 4], [16, 3], [19, 3], [22, 10]], [[4, 4], [8, 2], [10, 2], [12, 4], [16, 12], [28, 4]], [[0, 10], [10, 2], [12, 4], [16, 6], [22, 10]], [[0, 8], [8, 4], [12, 4], [16, 12], [28, 4]]];
  const C4 = [[[0, 4], [4, 4], [8, 8], [16, 16]], [[2, 2], [4, 4], [8, 4], [12, 4], [16, 16]], [[0, 6], [6, 2], [8, 8], [20, 12]]];
  const E4 = ['B.F.1.2.3.2.1.2.', 'B.F.0.2.1.3.2.1.', 'B.0.2.1.3.1.2.0.'], F4 = ['BF01232101232121', 'B.F0123F01232101', 'BF02132F02132120', 'B012F1230123F232'], P4 = ['B..C..C...C..C..', 'B.C...C.F.C...C.', 'B..C..1.F.C..12.'];
  const KIND = [
    { w: 32, id: '余韻', meter: '4/4', S: 16, beat: 4, bpm: [70, 94], r: R4, cad: C4, calm: E4, main: E4.concat(F4), rich: F4.concat(P4), c: [69, 71] },
    // 途切れない 16 分音符の上で、短い動機を繰り返す。強調は 3+3+2+3+2+3
    { w: 26, id: '流れ', meter: '4/4', S: 16, beat: 4, bpm: [84, 98], loop: true, acc: [0, 3, 6, 8, 11, 13],
      r: [[[0, 3], [3, 3], [6, 5], [11, 5], [16, 3], [19, 5], [24, 8]], [[0, 6], [6, 2], [8, 3], [11, 5], [16, 6], [22, 10]], [[3, 3], [6, 2], [8, 3], [11, 5], [19, 3], [22, 5], [27, 5]], [[0, 3], [3, 5], [8, 8], [16, 3], [19, 5], [24, 3], [27, 5]]],
      cad: [[[0, 3], [3, 3], [6, 5], [11, 5], [16, 16]], [[0, 6], [6, 5], [11, 5], [16, 16]]],
      calm: ['B.F1.2F1.21F1.2.', 'B1.2F1.23.1F2.1.'], main: ['B1F21F2B1F21F21.', 'BF12F1F212F1F21.', 'BF1F21F3F12F13F2'], rich: ['BF12F13F212F13F2', 'B1F2132F1213F231', 'BF1231F2132F1321'], c: [64, 66, 67] },
    { w: 18, id: '円舞', meter: '3/4', S: 12, beat: 4, bpm: [86, 116],
      r: [[[0, 8], [8, 4], [12, 12]], [[0, 4], [4, 4], [8, 4], [12, 8], [20, 4]], [[0, 6], [6, 2], [8, 4], [12, 12]], [[4, 4], [8, 4], [12, 8], [20, 4]], [[0, 8], [8, 2], [10, 2], [12, 8], [20, 4]]],
      cad: [[[0, 4], [4, 4], [8, 4], [12, 12]], [[0, 8], [8, 4], [12, 12]]],
      calm: ['B.F.1.2.1.F.', 'B.1.2.3.2.1.'], main: ['B.F.1.3.2.1.', 'B.0.2.3.2.0.', 'B.F.C...C.1.', 'B.F.2.1.3.2.'], rich: ['B.F.C.1.C.2.', 'B.F.1.2.3.2.', 'B.F.C.2.C.1.'], c: [70, 72] },
    { w: 13, id: '舟', meter: '6/8', S: 12, beat: 6, bpm: [50, 63],
      r: [[[0, 6], [6, 4], [10, 2], [12, 12]], [[0, 4], [4, 2], [6, 6], [12, 10], [22, 2]], [[0, 6], [6, 2], [8, 2], [10, 2], [12, 12]], [[2, 2], [4, 2], [6, 6], [12, 12]]],
      cad: [[[0, 4], [4, 2], [6, 6], [12, 12]], [[0, 6], [6, 6], [12, 12]]],
      calm: ['B.F.1.2.1.F.', 'B.F.1.3.2.1.'], main: ['B.F.123.2.1.', 'B.F1.23.21.1', 'B.F.1.3212F.'], rich: ['BF0123212F12', 'BF1232F12321', 'B.F123F12321'], c: [69, 71] },
    { w: 11, id: '夜想', meter: '12/8', S: 12, beat: 3, bpm: [60, 76],
      r: [[[0, 6], [6, 3], [9, 3], [12, 9], [21, 3]], [[0, 5], [5, 1], [6, 6], [12, 12]], [[3, 3], [6, 3], [9, 3], [12, 9], [21, 3]], [[0, 3], [3, 2], [5, 1], [6, 6], [12, 12]]],
      cad: [[[0, 3], [3, 3], [6, 6], [12, 12]], [[0, 6], [6, 6], [12, 12]]],
      calm: ['BF1F1F2F1F1F', 'BF1213F12131'], main: ['BF1232F12321', 'BF12F123F121', 'B12312F12321'], rich: ['BF1232123212', 'BF1231F13231'], c: [70, 72] },
  ];
  const FORM = { 1: ['A'], 2: ['AB', 'AA', 'AB'], 3: ['ABA', 'AAB', 'ABA'], 4: ['AABA', 'ABAB', 'ABBA'], 5: ['AABBA', 'ABABA', 'AABAA'], 6: ['AABBAA', 'AABABA', 'ABACBA'], 7: ['AABACBA', 'AABBCBA', 'ABACABA'], 8: ['AABACABA', 'AABBCABA', 'ABABCABA'] };

  function draft(seed, attempt) {
    // 曲の骨格(性格・調・長さ・形)は番号だけで決め、作り直すのは和音と旋律だけにする
    const R0 = rng(seed), R = rng(seed * 13 + attempt), roll = (f, l) => { let x = f() * l.reduce((a, o) => a + o.w, 0); return l.find((o) => (x -= o.w) < 0) || l[0]; };
    const K = roll(R0, KIND), S = K.S, target = R0.range(MIN + 1, MAX - 1), mode = R0.chance(0.6) ? 'minor' : 'major', key = Math.floor(R0() * 12), swing = S === 16 && !K.loop ? R0.pick([0, 0, 0.04, 0.09]) : 0;
    const beat = K.beat, unit = beat, span = target - 0.47 - TAIL, bpm0 = R0.range(...K.bpm), isBeat = (s) => s % beat === 0;
    const want = Math.max(12, Math.min(140, Math.round((span * bpm0 * unit) / 60 / S / 1.02))), plans = [];
    for (const intro of [2, 4, 4, 4]) for (const outro of [2, 2, 4]) for (let units = 1; units <= 17; units++) for (const br of [0, 4]) { const N = intro + outro + br + units * 8; if (!(br && units < 4)) plans.push({ intro, outro, units, br, off: Math.abs(N - want) }); }
    const close = Math.max(1, Math.min(...plans.map((x) => x.off)));
    const { intro, outro, units, br } = R0.pick(plans.filter((x) => x.off <= close));
    // 長い曲は 16 小節を 1 まとまりとして、同じ主題を続けて歌う
    const form = units <= 8 ? R0.pick(FORM[units]).split('') : [...R0.pick(FORM[units >> 1])].flatMap((x) => [x, x]).concat(units % 2 ? ['A'] : []);

    /* ---- 和音 ---- */
    const mk = ([r, q, b], k, m) => {
      const names = FLAT[m].includes(k) ? NAME_F : NAME_S, rt = mod(k + r, 12), bass = b === undefined ? rt : mod(k + b, 12), tones = QUALITY[q], pcs = tones.map((t) => mod(rt + t, 12));
      const sc = SCALE[m].map((s) => mod(s + k, 12)), alien = pcs.filter((p) => !sc.includes(p));
      return { root: rt, bass, tones, pcs, scale: sc.filter((p) => !alien.some((a) => mod(a - p, 12) === 1 || mod(p - a, 12) === 1)).concat(alien), name: names[rt] + (q === 'M9' ? 'maj9' : q) + (bass !== rt ? '/' + names[bass] : ''), light: LIGHT[q] || 0 };
    };
    const P = PROG[mode], shiftB = !K.loop && R.chance(0.3); // 中間部だけ、同じ音階を使う平行調の進行にすることがある
    const relM = mode === 'minor' ? 'major' : 'minor', relK = mod(key + (mode === 'minor' ? 3 : 9), 12);
    const loopA = R.pick(P.loop); let loopB = R.pick(P.loop); while (loopB === loopA) loopB = R.pick(P.loop);
    const tailA = R.pick(P.tail), chordsOf = {
      A: (K.loop ? loopA.concat(loopA) : R.pick(P.home).concat(tailA)).map((c) => mk(c, key, mode)),
      B: K.loop ? loopB.concat(loopB).map((c) => mk(c, key, mode)) : R.pick((shiftB ? PROG[relM] : P).away).map((c) => mk(c, shiftB ? relK : key, shiftB ? relM : mode)).concat(tailA.map((c) => mk(c, key, mode))),
    };
    chordsOf.C = K.loop ? chordsOf.A : chordsOf.B.slice(0, 4).concat(chordsOf.A.slice(4));

    /* ---- 旋律: 1 つの動機を繰り返し、3 句目で高まり、締める ---- */
    const near = (t, pcs, avoid) => { for (let d = 0; d < 12; d++) for (const s of t >= 76 ? [-1, 1] : [1, -1]) { const n = t + d * s; if (pcs.includes(mod(n, 12)) && n !== avoid) return n; } return t; };
    const harsh = (m, ch) => ch.pcs.some((q) => mod(m - q, 12) === 1); // 和音の構成音の半音上
    const contour = (len) => { // 跳んだら、逆向きに順次進行で戻る
      const out = [0]; let dir = R.chance(0.6) ? 1 : -1;
      for (let i = 1; i < len; i++) { if (i === 1 && R.chance(0.55)) { out.push(dir * R.pick([4, 5, 7])); dir = -dir; continue; } if (R.chance(0.25)) dir = -dir; out.push(dir * R.pick([1, 2, 2, 2, 3])); }
      return out;
    };
    const center = R0.pick(K.c), r1 = R0.pick(K.r); let r2 = R0.pick(K.r); while (r2 === r1) r2 = R0.pick(K.r);
    const rc = R0.pick(K.cad), c1 = contour(r1.length), c2 = contour(r2.length), cc = contour(rc.length);
    const sing = (chs, c, plan) => {
      const notes = []; let p1 = -1, p2 = -1, first = null;
      plan.forEach(([rh, ct, shift], ph) => {
        let cur = c + shift; const line = [];
        rh.forEach(([st, d], i) => {
          const s = ph * 2 * S + st, ch = chs[Math.floor(s / S)], strong = d >= 4 || isBeat(st), endCh = chs[Math.min(7, Math.floor((s + d - 1) / S))];
          cur += ct[i]; if (cur > c + 11) cur -= 7; if (cur < c - 8) cur += 5;
          let good = strong ? ch.pcs.slice(ch.pcs.length > 4 ? 1 : 0) : ch.scale; good = good.filter((p) => !harsh(p, ch) && !harsh(p, endCh)); if (!good.length) good = ch.pcs;
          let n = near(cur, good);
          // 繰り返しの句は、和音とぶつからない限り同じ高さで歌う。動機として耳に残るように
          if (first && rh === r1 && shift === 0) { const m = first[i]; if (!harsh(m, ch) && !harsh(m, endCh) && (ch.scale.includes(mod(m, 12)))) n = m; }
          if (n === p1 && n === p2) n = near(cur, good, n);
          if (ph === 3 && i === rh.length - 1) n = near(cur, [ch.pcs[1], ch.pcs[2]].concat(ch.pcs[0]));
          cur = n; p2 = p1; p1 = n; line.push(n); notes.push({ s, d, m: n, strong });
        });
        if (!first) first = line;
      });
      return notes;
    };
    const up = R.pick([3, 5]), mel = {
      A: sing(chordsOf.A, center, [[r1, c1, 0], [r1, c1, K.loop ? 0 : R.pick([0, -2, 2])], [K.loop ? r1 : r2, K.loop ? c1 : c2, K.loop ? 0 : up], [rc, cc, 0]]),
      B: sing(chordsOf.B, center + (K.loop ? 3 : 4), [[r2, c2, 0], [r2, c2, R.pick([-2, 2])], [r1, c1, R.pick([2, 3])], [rc, cc, 0]]),
      C: sing(chordsOf.C, center + 2, [[r1, c1.map((x) => -x), 0], [r1, c1.map((x) => -x), 0], [r2, c2, 2], [rc, cc, 0]]),
    };

    /* ---- 場面: 伴奏は曲の中で 3 種類まで。戻ってきた主題は同じ伴奏で歌う ---- */
    const pat = { calm: R0.pick(K.calm), main: R0.pick(K.main), rich: R0.pick(K.rich) }, sections = [{ id: 'intro', ch: chordsOf.A.slice(0, intro), pat: pat.calm, lev: 0.44 }];
    const L = form.length, peak = L < 3 ? L - 1 : Math.round((L - 1) * R0.range(0.6, 0.85)), dip = L >= 5 ? Math.max(2, Math.floor(L * 0.45)) : -1, seen = {};
    form.forEach((id, i) => {
      if (br && i === dip) sections.push({ id: 'inter', ch: chordsOf.A.slice(0, 4), pat: pat.calm, lev: 0.47 });
      const k = (seen[id] = (seen[id] || 0) + 1) - 1, rise = i <= peak ? i / Math.max(1, peak) : 1 - (0.5 * (i - peak)) / Math.max(1, L - 1 - peak), quiet = i === dip && !br;
      const lev = quiet ? 0.52 : 0.55 + (K.loop ? 0.1 : 0.17) * rise;
      sections.push({ id: k ? id + "'" : id, ch: chordsOf[id], pat: quiet ? pat.calm : id === 'A' && rise < 0.75 ? pat.main : pat.rich, lev, mel: mel[id], dbl: k || rise > 0.7 ? 0.45 : 0, vary: k > 0, echo: k > 0 && (K.loop ? 0.5 : 0.65) });
    });
    sections.push({ id: 'outro', ch: chordsOf.A.slice(0, outro), pat: pat.calm, lev: 0.41 });

    /* ---- 時間 ---- */
    const ks = [];
    sections.forEach((s, si) => s.ch.forEach((_, i) => {
      let k = 1 + (K.loop ? 0.004 : 0.011) * Math.sin(i * 1.6 + (seed % 97)); if (i === s.ch.length - 1) k = K.loop ? 1.015 : 1.05;
      if (s.id === 'outro') k = 1.03 + (0.2 * (i + 1)) / s.ch.length; ks.push(k);
    }));
    const step = span / (ks.reduce((a, b) => a + b, 0) * S), barTime = [0.35]; ks.forEach((k) => barTime.push(barTime[barTime.length - 1] + k * step * S));
    const at = (bar, st) => { while (st >= S && bar < ks.length - 1) { st -= S; bar++; } return barTime[bar] + (st + (st % 2 === 1 ? swing : 0)) * ks[bar] * step; };

    /* ---- 音符にする ---- */
    const ev = [], chords = [], hum = (v) => (R() + R() - 1) * v, push = (t, m, v, off, role, light) => ev.push({ t: Math.max(0, t), m: m > 96 ? m - 12 : m, v: Math.min(0.95, Math.max(0.06, v)), off: Math.max(off, t + 0.15), role, light });
    let bar = 0, prev = null;
    sections.forEach((sec) => {
      const ms = sec.mel || [];
      sec.ch.forEach((ch, i) => {
        const v = (prev = voice(ch, prev)), base0 = i * S, pedal = barTime[bar + 1] + 0.05, arc = K.loop ? 0.97 + 0.06 * Math.sin((Math.PI * (i + 0.5)) / 8) : 0.88 + 0.2 * Math.sin((Math.PI * (i + 0.5)) / Math.min(8, sec.ch.length));
        let bass = 36 + ch.bass; if (bass > 44) bass -= 12; const fifth = bass + (ch.bass === ch.root && ch.tones.includes(7) ? 7 : 12);
        chords.push({ t: barTime[bar], name: ch.name, light: ch.light, sec: sec.id });
        const melAt = (st) => ms.find((n) => n.s <= base0 + st && n.s + n.d > base0 + st);
        for (let st = 0; st < S; st++) {
          const c = sec.pat[st]; if (c === '.') continue;
          const lift = K.acc ? (K.acc.includes(st) ? 1.16 : 0.84) : st === 0 ? 1.1 : isBeat(st) ? 1 : 0.86, base = sec.lev * arc * lift, t = at(bar, st) + hum(K.loop ? 0.005 : 0.009), m = melAt(st), top = m ? m.m - 2 : 99;
          if (c === 'B') { push(t, bass, base * 0.78, pedal, 'bass', ch.light); if (sec.lev > 0.62 && st === 0 && bass >= 36) push(t + 0.012, bass - 12, base * 0.4, pedal, 'bass', ch.light); }
          else if (c === 'F') push(t, fifth, base * 0.52, pedal, 'bass', ch.light);
          else if (c === 'C') v.forEach((n, k) => { if (n < top) push(t + k * R.range(0.008, 0.02), n, base * (0.42 + 0.03 * k), pedal, 'inner', ch.light); });
          else { // 旋律とぶつかる内声は、下の空いている声へ置き換えて流れを切らさない
            let q = +c; while (q >= 0 && v[q] >= top) q--; const n = q >= 0 ? v[q] : fifth; push(t, n, base * R.range(0.46, 0.57), pedal, 'inner', ch.light);
          }
        }
        ms.forEach((n, ni) => {
          if (n.s < base0 || n.s >= base0 + S) return;
          const st = n.s - base0, t = at(bar, st) + hum(0.007) + 0.006, nx = ms[ni + 1], inCh = ch.pcs.includes(mod(n.m, 12));
          // 経過音や、次の音と隣り合う音は響かせ残さない。濁りの主な原因になるため
          const own = at(bar, st + n.d) + 0.1, off = !inCh || (nx && nx.m !== n.m && Math.abs(nx.m - n.m) <= 2 && nx.s < base0 + S) ? own : Math.max(own, pedal);
          const vel = sec.lev * arc * (n.strong ? 1.18 : 0.98) * R.range(0.95, 1.05);
          if (n.d >= 8 && R.chance(sec.vary && !K.loop ? 0.3 : 0.08)) push(t - 0.075, near(n.m - 1, ch.scale, n.m), vel * 0.45, t + 0.05, 'melody', ch.light);
          push(t, n.m, vel, off, 'melody', ch.light);
          if (sec.dbl && n.strong && inCh && R.chance(sec.dbl)) { const low = [3, 4, 5, 7, 8, 9].map((d) => n.m - d).filter((x) => x > 55 && ch.pcs.includes(mod(x, 12)) && !v.some((q) => Math.abs(q - x) === 1)); if (low.length) push(t - 0.01, R.pick(low), vel * 0.55, off, 'melody', ch.light); }
          // 長く伸ばす間は、上で小さく応える
          if (sec.echo && n.d >= S / 2 && n.d + st <= S + beat && st + 6 <= S && R.chance(sec.echo)) { const e = K.beat === 4 ? [4, 6, 8] : [2, 4, 6]; e.forEach((d, k) => { if (st + d < S) push(at(bar, st + d), near(n.m + 5 + k * 4, ch.pcs), vel * 0.4, pedal, 'melody', ch.light); }); }
        });
        bar++;
      });
    });
    const end = barTime[ks.length] + 0.12, home = mk([0, mode === 'minor' ? 'm9' : 'M9'], key, mode), v = voice(home, prev); let hb = 36 + home.root; if (hb > 44) hb -= 12;
    [hb, hb + 7, ...v, near(77, [home.pcs[2], home.pcs[4]])].forEach((n, k) => push(end + k * 0.085, n, 0.36 - k * 0.012, end + 7, k < 2 ? 'bass' : 'inner', home.light));
    chords.push({ t: end, name: home.name, light: home.light, sec: 'end' });
    ev.sort((a, b) => a.t - b.t);
    return { seed, bpm: Math.round(60 / (step * unit)), mode, key, keyName: KEY_JA[mode][key], meter: K.meter, kind: K.id, form: sections.map((s) => s.id).join(' '), events: ev, chords, duration: end + TAIL, mel };
  }

  /* 曲としての出来を減点法で測る。小さいほどよい */
  function judge(p) {
    const e = p.events, body = p.duration - TAIL; let rub = 0, long = 0, gap = 0, leap = 0, moves = 0, wide = 0;
    for (let i = 0; i < e.length; i++) {
      if (i && e[i].t < body) gap = Math.max(gap, e[i].t - e[i - 1].t);
      if (e[i].role !== 'melody') continue; long++;
      for (let j = Math.max(0, i - 40); j < Math.min(e.length, i + 24); j++) { // 半音で触れ合ったまま伸びる時間
        const d = Math.abs(e[j].m - e[i].m); if (d !== 1 && d !== 13) continue;
        const lap = Math.min(e[i].off, e[j].off) - Math.max(e[i].t, e[j].t); if (lap > 0.25) { rub += Math.min(1, lap) * (d === 1 ? 1 : 0.5); }
      }
    }
    for (const id of ['A', 'B']) { const m = p.mel[id].map((n) => n.m); for (let i = 1; i < m.length; i++) { moves++; const d = Math.abs(m[i] - m[i - 1]); if (d > 7) leap++; if (i > 1 && d > 4 && Math.abs(m[i - 1] - m[i - 2]) > 4) leap += 0.5; } wide += Math.max(0, Math.max(...m) - Math.min(...m) - 14); if (new Set(m).size < 4) wide += 4; }
    return { score: (rub / long) * 10 + (leap / moves) * 8 + Math.max(0, gap - 0.9) * 3 + wide * 0.25, rub: rub / long, gap, leap: leap / moves };
  }

  function compose(seed) {
    if (seed < FIRST) return older(seed);
    let best = null, q = null;
    for (let i = 0; i < TRIES; i++) { const p = draft(seed, i), s = judge(p); if (!best || s.score < q.score) { best = p; q = s; } }
    delete best.mel; best.quality = q; return best;
  }
  const pick = () => FIRST + Math.floor(Math.random() * (LAST - FIRST + 1));
  Object.assign(root.Composer, { compose, pick, LAST });
})(typeof self !== 'undefined' ? self : globalThis);
