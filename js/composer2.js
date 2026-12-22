/* 作曲 第2版: 番号 1000000 以上の曲。拍子・和音進行・構成・伴奏・長さ(60〜240秒)を毎回組み立てる。
   それより小さい番号は composer.js がこれまで通りに作るので、共有済みのアドレスの曲は変わらない。 */
(function (root) {
  'use strict';
  const { rng, compose: composeV1, voice, mod, NAME_S, NAME_F, KEY_JA, FLAT, QUALITY: Q1 } = root.Composer;
  const FIRST = 1000000, LAST = 9999999, MIN = 60, MAX = 240, TAIL = 7.5;

  const QUALITY = { ...Q1, add9: [0, 4, 7, 14], 69: [0, 4, 7, 9, 14], 'M9♯11': [0, 4, 11, 14, 18], 13: [0, 4, 10, 14, 21], m11: [0, 3, 10, 14, 17], mM9: [0, 3, 7, 11, 14], dim7: [0, 3, 6, 9] };
  const LABEL = { M9: 'maj9', 'M9♯11': 'maj9♯11', 69: '6(9)', mM9: 'm(maj9)' };
  const LIGHT = { M9: 1, '9sus4': 1, 'M9♯11': 1, add9: 1, 69: 0.9, 9: 0.7, 13: 0.7, m11: 0.4, m9: 0.3, m7: 0.3 };
  const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10] };
  const JA = { dorian: 'ドリア旋法', lydian: 'リディア旋法', mixo: 'ミクソリディア旋法' };
  const dark = (mode) => mode === 'minor' || mode === 'dorian';

  // 主音からの半音:和音の種類/ベース。4 小節ずつの前半(head)と後半(tail)を組み合わせて 8 小節にする
  const parse = (s) => s.trim().split('\n').map((l) => l.trim().split(/\s+/).map((c) => { const [, r, q, b] = c.match(/^(\d+):([^/]+)(?:\/(\d+))?$/); return [+r, q, b === undefined ? undefined : +b]; }));
  const PROG = {
    minor: { head: parse(`
      0:m9 8:M9 5:m9 7:m7
      8:M9 10:9 7:m7 0:m9
      5:m9 10:9 3:M9 8:M9
      0:m9 7:m7/10 8:M9 3:M9/7
      0:m9 10:add9 8:M9 10:9sus4
      0:m9 0:mM9/11 0:m7/10 5:9/9
      0:m9 3:M9 10:add9 5:m9
      8:M9 3:M9/7 5:m9 0:m9
      0:m9 1:M9♯11 0:m9 10:9sus4
      5:m9 0:m9/3 8:M9 7:m7
      3:M9 10:add9/2 8:M9 5:m9
      0:m9 5:m9 8:M9 1:M9♯11
      0:m9 8:M9/0 5:m9/0 0:m9`), tail: parse(`
      5:m9 0:m9/3 2:m7♭5 7:7♭9
      8:M9 10:9 3:M9 7:7♭9
      5:m9 8:M9 10:9sus4 10:9
      2:m7♭5 7:7♭9 0:m9 0:m9/10
      8:M9 7:m7 5:m9 10:9sus4
      1:M9♯11 0:m9/3 2:m7♭5 7:7♭9
      5:m6 0:m9 8:M9 7:7♭9
      8:M9 10:add9 0:m9 0:m9
      5:m9 7:m7 8:M9 10:9sus4
      3:M9 2:m7♭5 7:7♭9 0:m9`) },
    major: { head: parse(`
      5:M9 4:m7 9:m9 0:M9
      0:M9 4:m7 5:M9 5:m6
      5:M9 7:9sus4 4:m7 9:m9
      0:M9 7:9sus4/11 9:m9 4:m7/7
      0:M9 9:m9 2:m9 7:9sus4
      0:add9 0:M9/4 5:M9 7:add9
      0:M9 2:9/0 5:m6/0 0:M9
      0:M9 11:m7♭5 4:7♭9 9:m9
      5:M9 5:m6 4:m7 9:m9
      0:M9 10:M9♯11 5:M9 0:M9/4
      0:M9 3:dim7 2:m9 7:13
      0:69 8:M9 5:M9 7:9sus4
      9:m9 5:M9 0:M9/4 7:9sus4
      0:M9 5:M9/0 0:M9 5:M9/0`), tail: parse(`
      5:M9 4:m7 2:m9 7:9sus4
      0:M9/4 9:m9 2:m9 7:9sus4
      2:m9 7:9sus4 0:M9 0:9
      5:M9 0:M9/4 2:m9 7:9sus4
      2:m9 4:m7 5:M9 7:9sus4
      8:M9 10:9 0:M9 0:M9
      5:M9 5:m6 0:M9/7 7:9sus4
      4:m7 9:7♭9 2:m9 7:13
      5:M9 6:dim7 0:M9/7 7:9sus4
      2:m9 1:9 0:M9 7:9sus4`) },
    dorian: { head: parse(`
      0:m9 5:9 0:m9 5:9
      0:m9 2:m9 3:M9 5:9
      0:m9 10:M9 5:9/9 0:m9
      3:M9 5:9 0:m9 10:M9
      0:m11 10:M9/0 0:m11 5:add9/0`), tail: parse(`
      3:M9 2:m9 0:m9 7:m7
      10:M9 5:9/9 2:m9 7:m7
      2:m9 3:M9 5:9 7:9sus4
      5:9 3:M9 10:M9 0:m9`) },
    lydian: { head: parse(`
      0:M9♯11 2:9/0 0:M9♯11 2:9/0
      0:M9 2:add9 11:m7 4:m9
      0:M9♯11 9:m9 4:m9 2:9
      0:M9 11:m7 9:m9 2:9`), tail: parse(`
      9:m9 2:9 7:M9 7:M9
      4:m9 2:9/6 0:M9 2:9
      9:m9 11:m7 0:M9 2:9
      4:m9 11:m7 0:M9 0:M9♯11`) },
    mixo: { head: parse(`
      0:9sus4 10:M9 5:M9 0:add9
      0:add9 10:M9/0 5:add9/0 0:add9
      0:add9 7:m9 5:M9 10:M9
      10:M9 5:M9/9 0:add9 7:m9`), tail: parse(`
      5:M9 2:m9 10:M9 0:9sus4
      10:M9 5:M9/9 7:m9 0:9sus4
      7:m9 10:M9 5:M9 0:add9
      2:m9 5:M9 10:M9 10:M9`) },
  };

  // g=拍ごとの刻みの数 half=小節の途中で和音を替える位置 bpm=1 拍の速さの範囲 unit=bpm の 1 拍が何刻みか
  const METER = [
    { w: 36, name: '4/4', g: [4, 4, 4, 4], half: 8, bpm: [60, 104], unit: 4 },
    { w: 24, name: '3/4', g: [4, 4, 4], half: 8, bpm: [74, 132], unit: 4 },
    { w: 16, name: '6/8', g: [6, 6], half: 6, bpm: [44, 66], unit: 6 },
    { w: 12, name: '12/8', g: [3, 3, 3, 3], half: 6, bpm: [52, 76], unit: 3 },
    { w: 7, name: '5/4', g: [4, 4, 4, 4, 4], half: 12, bpm: [84, 122], unit: 4 },
    { w: 5, name: '7/8', g: [4, 4, 6], half: 8, bpm: [80, 108], unit: 4 },
  ];
  // 1 拍の中のリズム。負の数は休み
  const CELL = {
    4: [[4], [4], [4], [2, 2], [2, 2], [3, 1], [-2, 2], [2, 1, 1], [-4]],
    6: [[6], [6], [4, 2], [4, 2], [2, 2, 2], [2, 4], [-2, 2, 2], [3, 1, 2]],
    3: [[3], [3], [2, 1], [2, 1], [1, 1, 1], [-1, 1, 1], [1, 2]],
  };
  // 8 小節を 1 文字とした曲の形
  const FORM = {
    1: ['A'], 2: ['AB', 'AA', 'AB'], 3: ['ABA', 'AAB', 'ABC', 'ABB'], 4: ['AABA', 'ABAC', 'ABAB', 'ABCA', 'AABC'],
    5: ['ABACA', 'AABCA', 'ABCBA', 'AABAB', 'ABCAB'], 6: ['AABACA', 'ABABCA', 'AABBCA', 'ABCABC', 'ABACBA'],
    7: ['ABACABA', 'AABABCA', 'AABBCAA', 'ABCADBA', 'ABABCAB'], 8: ['AABBCCAA', 'AABACADA', 'ABABCDAB', 'ABCDABCA', 'AABACABA'],
    9: ['ABACABADA', 'AABBAACCA', 'ABCABCDAB', 'AABBCDCAA'], 10: ['AABBACCABA', 'AABBCCDDAA', 'ABACADABCA', 'ABABCDCABA'],
    11: ['AABBACCADAA', 'ABACABADABA', 'ABCABCDDABC'], 12: ['AABBAACCDDAA', 'ABACABADABCA', 'AABBCCAABBDA'],
  };
  const ORDER = ['0123', '012321', '3210', '0213', '1232', '0231', '013231', '2031', '0121', '3120', '01', '1323', '321012'];

  function compose(seed) {
    if (seed < FIRST) return composeV1(seed);
    const R = rng(seed), roll = (list) => { let x = R() * list.reduce((a, o) => a + o.w, 0); return list.find((o) => (x -= o.w) < 0) || list[0]; };
    const target = R.range(MIN + 1, MAX - 1), meter = roll(METER), G = meter.g, S = G.reduce((a, b) => a + b, 0);
    const beats = G.map((_, i) => G.slice(0, i).reduce((a, b) => a + b, 0)), isBeat = (s) => beats.includes(s);
    const mode = roll([{ w: 34, v: 'minor' }, { w: 32, v: 'major' }, { w: 13, v: 'dorian' }, { w: 11, v: 'lydian' }, { w: 10, v: 'mixo' }]).v;
    const key = Math.floor(R() * 12), swing = meter.unit === 4 ? R.pick([0, 0, 0.04, 0.09]) : 0;
    const jazz = R.pick([0, 0.12, 0.3]), touch = R.range(0.88, 1.08), grace = R.pick([0, 0.12, 0.3]);

    /* ---- 小節数と曲の形 ---- */
    const span = target - 0.47 - TAIL, bpm0 = R.range(...meter.bpm);
    const want = Math.max(12, Math.min(104, Math.round((span * bpm0 * meter.unit) / 60 / S / 1.03))), plans = []; // 1.03: 緩急で延びる分
    for (const introN of [0, 2, 4, 4, 4, 8]) for (const outroN of [2, 4, 4]) for (const bridgeN of [0, 0, 4]) for (let units = 1; units <= 12; units++) {
      const N = introN + outroN + bridgeN + units * 8;
      if (Math.abs(N - want) <= 1 && !(bridgeN && units < 2) && !(introN === 8 && units < 4)) plans.push({ N, introN, outroN, bridgeN, units });
    }
    const { N, introN, outroN, bridgeN, units } = R.pick(plans);
    const form = R.pick(FORM[units]).split('');

    /* ---- 和音 ---- */
    const mk = ([r, q, b], k, m) => {
      const names = FLAT[dark(m) ? 'minor' : 'major'].includes(k) ? NAME_F : NAME_S, rt = mod(k + r, 12), bass = b === undefined ? rt : mod(k + b, 12);
      const tones = QUALITY[q], pcs = tones.map((t) => mod(rt + t, 12)), sc = SCALE[m].map((s) => mod(s + k, 12));
      const alien = pcs.filter((p) => !sc.includes(p));
      const scale = sc.filter((p) => !alien.some((a) => mod(a - p, 12) === 1 || mod(p - a, 12) === 1)).concat(alien);
      return { root: rt, bass, tones, pcs, scale, minor: tones.includes(3), name: names[rt] + (LABEL[q] || q) + (bass !== rt ? '/' + names[bass] : ''), light: LIGHT[q] || 0, names };
    };
    // 次の和音へ引き寄せる和音
    const lead = (next, k, m) => (R.chance(0.2) ? mk([mod(next.root + 1 - k, 12), '9'], k, m) : mk([mod(next.root + 7 - k, 12), next.minor ? '7♭9' : R.pick(['13', '9sus4', '9'])], k, m));
    const usedProg = [];
    const progression = (m) => { for (let i = 0; ; i++) { const h = R.pick(PROG[m].head), t = R.pick(PROG[m].tail), id = m + PROG[m].head.indexOf(h); if (i > 9 || !usedProg.includes(id)) { usedProg.push(id); return h.concat(t); } } };

    /* ---- メロディ ---- */
    const nearest = (target_, pcs, avoid) => {
      for (let d = 0; d < 12; d++) for (const s of target_ >= 77 ? [-1, 1] : [1, -1]) { const n = target_ + d * s; if (pcs.includes(mod(n, 12)) && n !== avoid) return n; }
      return target_;
    };
    const chordAt = (bars, abs) => { const b = bars[Math.min(bars.length - 1, Math.floor(abs / S))], s = abs - Math.floor(abs / S) * S; return b.filter((c) => c.from <= s).pop().ch; };
    // 伸ばす音は、途中で替わる和音とも濁らないものだけを残す
    const calmPcs = (bars, s, d) => {
      const now = chordAt(bars, s), last = chordAt(bars, Math.min(bars.length * S - 1, s + d - 1));
      const p = now.pcs.slice(now.pcs.length > 4 ? 1 : 0), ok = last === now ? p : p.filter((x) => !last.pcs.some((q) => mod(x - q, 12) === 1));
      return ok.length ? ok : last.pcs.slice(1);
    };
    const merge = (cells) => { // [長さ(負は休み)] → [開始, 長さ]
      const out = []; let s = 0; for (const d of cells) { if (d > 0) out.push([s, d]); s += Math.abs(d); } return out;
    };
    const dense = R.pick([0.35, 0.6, 0.85]); // 旋律の細かさは曲ごとに違う
    const rhythm = () => {
      for (;;) {
        const cells = [];
        for (let bar = 0; bar < 2; bar++) G.forEach((g, i) => {
          const tail = bar === 1 && i >= Math.ceil(G.length / 2);
          if (tail || !R.chance(dense)) { const p = cells[cells.length - 1]; if (cells.length && p > 0 && p < S && R.chance(tail ? 0.85 : 0.5)) cells[cells.length - 1] += g; else cells.push(g); }
          else cells.push(...R.pick(CELL[g]));
        });
        const r = merge(cells); if (r.length >= 3 && r.length <= 11 && r[0][0] < S / 2) return r;
      }
    };
    const cadence = () => { // 落ち着く 2 小節: 少し動いて、長く伸ばす
      const cells = []; G.forEach((g) => cells.push(...(R.chance(0.45) ? R.pick(CELL[g].filter((c) => c[0] > 0)) : [g])));
      if (R.chance(0.4)) { const late = G[0]; return merge([...cells, -late, S - late]); }
      return merge([...cells, S]);
    };
    const contour = (len) => {
      const kind = R.pick(['leap', 'arch', 'fall', 'rise', 'wave', 'turn']), out = [0]; let dir = kind === 'fall' ? -1 : kind === 'rise' ? 1 : R.chance(0.6) ? 1 : -1;
      for (let i = 1; i < len; i++) {
        if (i === 1 && kind === 'leap') { out.push(dir * R.pick([4, 5, 7, 9])); dir = -dir; continue; }
        if (kind === 'arch') dir = i < len / 2 ? 1 : -1; else if (kind === 'wave') { if (i % 2 === 0) dir = -dir; } else if (kind === 'turn') dir = i % 3 === 0 ? 1 : -1; else if (R.chance(0.25)) dir = -dir;
        out.push(dir * R.pick(kind === 'wave' ? [2, 3, 4, 5] : [1, 2, 2, 2, 3]));
      }
      return out;
    };
    const makeMelody = (bars, center) => {
      const motif = () => { const r = rhythm(); return [r, contour(r.length)]; }, a = motif(), b = motif(), c = motif(), rc = cadence(), cad = [rc, contour(rc.length)], up = R.pick([2, 3, 4, 5]), dn = R.pick([-2, -3, 2]);
      const inv = [a[0], a[1].map((x) => -x)];
      const plan = R.pick([
        [[a, 0], [a, dn], [b, up], [cad, 0]], [[a, 0], [b, up], [a, 0], [cad, 0]], [[a, 0], [a, 2], [a, up], [cad, 0]],
        [[a, 0], [b, 2], [b, up], [cad, 0]], [[a, 0], [inv, up], [a, dn], [cad, 0]], [[a, 0], [b, 0], [c, up], [cad, 0]],
      ]);
      const notes = []; let p1 = -1, p2 = -1;
      plan.forEach(([[rh, ct], shift], ph) => {
        let cur = center + shift;
        rh.forEach(([st, d], i) => {
          const s = ph * 2 * S + st; cur += ct[i]; if (cur > center + 12) cur -= 7; if (cur < center - 8) cur += 5;
          const strong = d >= 4 || isBeat(st % S), good = strong ? calmPcs(bars, s, d) : chordAt(bars, s).scale;
          let n = nearest(cur, good); if (n === p1 && (n === p2 || !strong)) n = nearest(cur, good, n);
          cur = n; p2 = p1; p1 = n; notes.push({ s, d, m: n, strong });
        });
      });
      return notes;
    };

    /* ---- 主題を用意する ---- */
    const center = R.pick([68, 70, 71, 73]), slow = R.chance(0.16), theme = {};
    [...new Set(form)].forEach((id, i) => {
      let m = mode, k = key;
      if (i) { // 中間部は、ときどき別の調や旋法へ移る
        const go = R.pick(['stay', 'stay', 'relative', 'color', 'far']);
        if (go === 'relative') { m = dark(mode) ? 'major' : 'minor'; k = mod(key + { minor: 3, dorian: 10, major: 9, lydian: 4, mixo: 2 }[mode], 12); }
        else if (go === 'color') m = R.pick(dark(mode) ? ['minor', 'dorian', 'major'] : ['major', 'lydian', 'mixo', 'minor']);
        else if (go === 'far') k = mod(key + R.pick([3, 5, 8]), 12);
      }
      const cells = progression(m), crawl = slow && R.chance(0.7); // crawl: 和音を 2 小節ずつゆっくり替える
      theme[id] = { m, k, cells: crawl ? cells.slice(0, 4).flatMap((c) => [c, c]) : cells, c: center + (i ? R.pick([0, 2, 4, 5]) : 0), cuts: cells.map(() => R()) };
    });
    const build = (th, tr, from, to, next) => { // 和音を小節へ並べる。next は次の場面の最初の和音
      const k = mod(th.k + tr, 12), chs = th.cells.map((c) => mk(c, k, th.m)).slice(from, to);
      return chs.map((ch, i) => {
        const nx = chs[i + 1] || next, one = [{ ch, from: 0 }];
        if (!nx || nx.name === ch.name || S - meter.half < 4) return one;
        const border = i === chs.length - 1 && nx.out;
        if (!border && !(i % 2 && th.cuts[(from + i) % 8] < jazz)) return one;
        const v = lead(nx, k, th.m); return mod(v.root - ch.root, 12) === 0 ? one : [{ ch, from: 0 }, { ch: v, from: meter.half }];
      });
    };

    /* ---- 場面を並べる ---- */
    const quick = (span / (N * S)) < 0.142; // 16 分音符が速すぎる曲では、細かく流れる伴奏を使わない
    const BUSY = quick ? ['arp', 'dance', 'syncop', 'rock'] : ['arp', 'flow', 'rock', 'dance', 'syncop', 'wide'], CALM = ['sparse', 'chorale', 'wide', 'arp', 'bell'];
    const sections = [], seen = {}, first = theme.A, lift = units >= 3 && R.chance(0.24) ? R.pick([1, 2, 2, 3]) : 0;
    let baseTex = R.pick(['arp', 'rock', 'wide', 'dance', quick ? 'arp' : 'flow', 'chorale']);
    if (introN) sections.push({ id: 'intro', th: first, n: introN, tr: 0, lev: 0.41, tex: R.pick(['sparse', 'arp', 'chorale', 'bell', 'wide']), mel: 0, hint: introN >= 4 && R.chance(0.4) });
    const bridge = bridgeN ? 1 + Math.floor(R() * (units - 1)) : -1, peak = Math.max(1, Math.round((units - 1) * R.range(0.55, 0.9)));
    form.forEach((id, i) => {
      if (i === bridge) sections.push({ id: 'inter', th: theme[form[i]], n: 4, tr: 0, lev: 0.44, tex: R.pick(['bell', 'sparse', 'chorale']), mel: 0 });
      const k = (seen[id] = (seen[id] || 0) + 1) - 1, rise = 1 - Math.abs(i - peak) / Math.max(peak, units - 1 - peak, 1);
      const lev = 0.52 + 0.2 * rise, tr = lift && i === units - 1 ? lift : 0;
      const how = k === 0 ? 'plain' : R.pick(['orn', 'orn', 'oct', 'duo', 'tenor', 'solo']);
      const tex = i === 0 ? baseTex : how === 'tenor' ? R.pick(['arp', 'rock']) : R.chance(0.2) ? R.pick(CALM) : id === 'A' && R.chance(0.35) ? baseTex : R.pick(BUSY);
      sections.push({ id: k ? id + "'" : id, th: theme[id], key: id, n: 8, tr, lev: tex === 'chorale' || tex === 'sparse' || tex === 'bell' ? lev * 0.9 : lev, tex, mel: 1, how, dbl: how === 'duo' ? 0.85 : rise > 0.7 ? 0.5 : 0.15 });
    });
    const lastTr = sections[sections.length - 1].tr;
    const outro = { id: 'outro', th: first, n: outroN, tr: lastTr, lev: 0.39, tex: R.pick(['sparse', 'bell', 'chorale', 'wide']), mel: 0, hint: outroN === 4 && R.chance(0.35) };
    if (R.chance(0.45)) outro.th = { ...first, cells: [[0, dark(mode) ? 'm9' : 'M9'], mode === 'minor' ? [8, 'M9', 0] : mode === 'dorian' ? [5, '9', 0] : mode === 'lydian' ? [2, '9', 0] : [5, 'M9', 0]].flatMap((c, i, a) => [c, a[1 - i]]).slice(0, 2).concat([[0, dark(mode) ? 'm9' : 'M9'], mode === 'mixo' ? [10, 'M9', 0] : [5, dark(mode) ? 'm9' : 'm6', 0]]) }; // 主音を鳴らし続けて終わる
    sections.push(outro);
    for (let i = sections.length - 1; i >= 0; i--) {
      const s = sections[i], nx = sections[i + 1]; let next = null;
      if (nx) { next = { ...nx.bars[0][0].ch }; next.out = mod(nx.th.k + nx.tr - s.th.k - s.tr, 12) !== 0 || nx.th.m !== s.th.m; }
      s.bars = build(s.th, s.tr, 0, s.n, next);
    }
    // 旋律は主題ごとに一度だけ作り、戻ってきたときは同じ旋律を変奏する
    sections.forEach((s) => {
      if (!s.mel && !s.hint) return;
      const th = s.th;
      if (!th.mel) th.mel = makeMelody(build({ ...th }, 0, 0, 8, null), th.c);
      let mel = s.how === 'solo' ? makeMelody(build(th, 0, 0, 8, null), th.c + R.pick([0, 3, 5])) : th.mel;
      if (s.hint) mel = th.mel.filter((n) => n.s < (s.n / 2) * S).map((n) => ({ ...n, soft: true }));
      const top = Math.max(...mel.map((n) => n.m)), shift = s.how === 'oct' && top <= 78 ? 12 : s.how === 'tenor' ? -12 : 0;
      s.notes = mel.map((n) => {
        let m = n.m + s.tr + shift; const now = chordAt(s.bars, n.s);
        if (n.strong) m = nearest(m, calmPcs(s.bars, n.s, n.d)); else if (!now.scale.includes(mod(m, 12))) m = nearest(m, now.scale);
        return { ...n, m };
      });
    });

    /* ---- 時間: 全体が決めた長さにちょうど収まるように刻みの速さを決める ---- */
    const flex = R.range(0.006, 0.02), ks = [];
    sections.forEach((s, si) => s.bars.forEach((_, i) => {
      let k = 1 + flex * Math.sin(i * 1.6 + seed % 97); if (i === s.n - 1) k = sections[si + 1] && sections[si + 1].id === 'outro' ? 1.11 : 1.05;
      if (s.id === 'outro') k = 1.06 + (0.24 * (i + 1)) / s.n; if (s.id === 'inter') k += 0.03;
      ks.push(k);
    }));
    const step = span / (ks.reduce((a, b) => a + b, 0) * S), barStep = ks.map((k) => k * step), barTime = [0.35];
    barStep.forEach((b) => barTime.push(barTime[barTime.length - 1] + b * S));
    const at = (bar, st) => barTime[bar] + (st + (Math.floor(st) % 2 === 1 ? swing : 0)) * barStep[bar];
    const bpm = Math.round(60 / (step * meter.unit));

    /* ---- 伴奏の型を拍子に合わせて組む。B=低音 F=5度上 0-3=内声 C=和音 ---- */
    const pattern = (tex) => {
      const p = Array(S).fill('.'), ord = R.pick(ORDER), gap = G[0] === 3 ? 1 : 2; let q = 0; const nextV = () => ord[q++ % ord.length];
      if (tex === 'flow' || tex === 'arp' || tex === 'rock') {
        const g = tex === 'flow' && gap === 2 ? 1 : gap, o = tex === 'rock' ? R.pick(['03', '02', '13', '0323', '1312']) : ord;
        for (let s = g; s < S; s += g) p[s] = o[q++ % o.length];
        if (R.chance(0.5)) p[R.chance(0.5) ? g : meter.half] = 'F';
      } else if (tex === 'dance') { // ワルツなど、低音と和音の踊り
        beats.slice(1).forEach((b, i) => (p[b] = G.length > 3 && i % 2 === 1 && R.chance(0.6) ? 'F' : 'C'));
        if (G.length === 2) p[S - 2] = p[4] = 'C';
      } else if (tex === 'syncop') {
        const spots = []; for (let s = gap; s < S; s += gap) if (!isBeat(s) || R.chance(0.25)) spots.push(s);
        spots.forEach((s) => { if (R.chance(0.7)) p[s] = R.chance(0.7) ? 'C' : nextV(); }); if (!p.includes('C')) p[meter.half - gap] = 'C';
      } else if (tex === 'chorale') { p[0] = 'D'; if (R.chance(0.7)) p[meter.half] = 'C'; if (R.chance(0.3)) p[beats[beats.length - 1]] = 'C'; }
      else if (tex === 'wide') { p[gap] = 'F'; p[gap * 2] = '1'; p[gap * 3] = '3'; for (let s = meter.half; s < S; s += R.pick([gap, gap * 2])) if (p[s] === '.') p[s] = nextV(); }
      else if (tex === 'bell') { beats.forEach((b, i) => { if (i && R.chance(0.6)) p[b] = 'H'; }); p[S - gap] = 'H'; if (R.chance(0.6)) p[meter.half] = 'C'; }
      else { p[meter.half] = R.chance(0.5) ? 'C' : nextV(); beats.slice(1).forEach((b) => { if (p[b] === '.' && R.chance(0.45)) p[b] = nextV(); }); }
      if (p.slice(1).every((c) => c === '.')) p[meter.half] = 'C'; // 1 小節に 1 音だけの間延びを防ぐ
      if (p[0] === '.') p[0] = 'B'; return p;
    };

    /* ---- 音符にする ---- */
    const ev = [], chords = [], hum = (v) => (R() + R() - 1) * v;
    const push = (t, m, v, off, role, light) => { while (m > 98) m -= 12; while (m < 24) m += 12; ev.push({ t: Math.max(0, t), m, v: Math.min(0.95, Math.max(0.06, v)), off, role, light }); };
    let bar = 0, prev = null;
    sections.forEach((sec) => {
      const pats = [pattern(sec.tex)]; pats.push(R.chance(0.5) ? pats[0] : pattern(sec.tex));
      const mel = sec.notes || [], tenor = sec.how === 'tenor';
      sec.bars.forEach((parts, i) => {
        const pat = pats[i % 2], lev = sec.lev * touch, arc = 0.88 + 0.2 * Math.sin((Math.PI * (i + 0.5)) / Math.min(8, sec.n)), base0 = i * S;
        const melAt = (st) => { let r = null; for (const n of mel) if (n.s <= base0 + st && n.s + n.d > base0 + st) r = n; return r; };
        parts.forEach((part, pi) => {
          const ch = part.ch, v = (prev = voice(ch, prev)), to = parts[pi + 1] ? parts[pi + 1].from : S;
          let bass = 36 + ch.bass; if (bass > 44) bass -= 12;
          const fifth = bass + (ch.bass === ch.root && ch.tones.includes(7) ? 7 : 12), pedal = at(bar, to) + 0.06;
          chords.push({ t: at(bar, part.from), name: ch.name, light: ch.light, sec: sec.id });
          for (let st = part.from; st < to; st++) {
            let c = pat[st]; if (st === part.from && st) c = 'B'; if (c === '.') continue;
            const base = lev * arc * (st === 0 ? 1.1 : isBeat(st) ? 1 : 0.86), t = at(bar, st) + hum(0.009), m = melAt(st), up = tenor ? 12 : 0;
            const free = (n) => !m || (tenor ? n > m.m + 2 : n < m.m - 2);
            const block = () => v.forEach((n, k) => { if (free(n + up)) push(t + 0.01 + k * R.range(0.008, 0.02), n + up, base * (0.42 + 0.03 * k), pedal, 'inner', ch.light); });
            if (c === 'B' || c === 'D') {
              push(t, bass, base * 0.78, pedal, 'bass', ch.light);
              if (sec.lev > 0.62 && st === 0 && bass >= 36) push(t + 0.012, bass - 12, base * 0.42, pedal, 'bass', ch.light);
              if (c === 'D') block();
            } else if (c === 'F') { if (!m || fifth < m.m - 2) push(t, fifth, base * 0.52, pedal, 'bass', ch.light); }
            else if (c === 'C') block();
            else if (c === 'H') { const n = nearest(R.pick([79, 82, 86, 89]), ch.pcs.slice(1)); if (!m || Math.abs(n - m.m) > 2) push(t, n, base * 0.5, pedal, 'inner', ch.light); }
            else { const n = v[+c] + up; if (free(n) && (isBeat(st) || !R.chance(0.07))) push(t, n, base * R.range(0.46, 0.58), pedal, 'inner', ch.light); }
          }
        });
        mel.filter((n) => n.s >= base0 && n.s < base0 + S).forEach((n) => {
          const st = n.s - base0, ch = chordAt(sec.bars, n.s), t = at(bar, st) + hum(0.008) + 0.006, endSt = st + n.d, cut = parts[1] && st < parts[1].from ? parts[1].from : S;
          const over = Math.floor(endSt / S), offAt = bar + over < barStep.length ? at(bar + over, endSt - over * S) : barTime[barTime.length - 1];
          const off = Math.max(offAt + 0.12, at(bar, cut) + 0.06), vary = sec.how === 'orn';
          const vel = lev * arc * (n.strong ? 1.16 : 0.98) * R.range(0.95, 1.05) * (n.soft ? 0.85 : 1); let m = n.m;
          if (vary && n.d <= 2 && R.chance(0.35)) m = nearest(m + R.pick([-3, 3]), ch.scale);
          if (n.d >= 6 && R.chance(vary ? grace + 0.2 : grace)) push(t - 0.075, nearest(m - 1, ch.scale, m), vel * 0.5, t + 0.05, 'melody', ch.light);
          push(t, m, vel, off, 'melody', ch.light);
          if (sec.dbl && n.strong && !tenor && R.chance(sec.dbl)) {
            const low = (sec.how === 'duo' && R.chance(0.3) ? [12] : [3, 4, 5, 7, 8, 9]).map((d) => m - d).filter((x) => ch.pcs.includes(mod(x, 12)));
            if (low.length) push(t - 0.01, R.pick(low), vel * 0.6, off, 'melody', ch.light);
          }
          // 長い音の間に、上へ抜ける小さな応答を添える
          if (vary && n.d >= S * 0.6 && st <= S * 0.4 && !parts[1] && R.chance(0.6)) [4, 6, 8].forEach((d, k) => { if (st + d < S) push(at(bar, st + d), nearest(m + 5 + k * 4, ch.pcs), vel * 0.42, off, 'melody', ch.light); });
        });
        bar++;
      });
    });

    /* ---- 終止: 最後の和音の色と鳴らし方も変える ---- */
    const end = barTime[barTime.length - 1] + 0.12, hq = { minor: ['m9', 'm9', 'm11', 'add9', 'M9'], dorian: ['m9', 'm11', 'm6'], major: ['M9', '69', 'add9', 'M9♯11'], lydian: ['M9♯11', 'M9'], mixo: ['add9', '69', '9sus4'] }[mode];
    const home = mk([0, R.pick(hq)], mod(key + lastTr, 12), mode), v = voice(home, prev), tops = [home.pcs[2], home.pcs[home.pcs.length - 1]];
    let hb = 36 + home.root; if (hb > 44) hb -= 12;
    const last = [hb, hb + 7, ...v, nearest(R.pick([74, 77, 82]), tops)]; if (R.chance(0.4)) last.push(nearest(89, tops));
    const gapT = R.pick([0.03, 0.085, 0.085, 0.16, 0.24]);
    last.forEach((n, k) => push(end + k * gapT, n, 0.37 - k * 0.012, end + 7, k < 2 ? 'bass' : 'inner', home.light));
    chords.push({ t: end, name: home.name, light: home.light, sec: 'end' });

    ev.sort((a, b) => a.t - b.t);
    const keyName = JA[mode] ? KEY_JA.major[key].replace('長調', '調') + JA[mode] : KEY_JA[mode][key];
    return { seed, bpm, mode, key, keyName, meter: meter.name, form: sections.map((s) => s.id).join(' '), tex: sections.map((s) => s.tex), prog: usedProg.join(), events: ev, chords, duration: end + TAIL };
  }

  // 新しい曲の番号を 1 つ選ぶ
  const pick = () => FIRST + Math.floor(Math.random() * (LAST - FIRST + 1));
  Object.assign(root.Composer, { compose, pick, LAST });
})(typeof self !== 'undefined' ? self : globalThis);
