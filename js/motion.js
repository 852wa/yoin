/* モーショングラフィックス風の映像。
   流体: 平らな色の塊が跳ね、分かれ、溶け合う / 図形: 音がマス目の図形になる / 立体: 同じ塊を 3D で描く / 追跡: 角ばった塊を枠で追いかける */
(function (root) {
  'use strict';

  // 紙ごとの 4 色 [主, 差し色, 中間, 淡]
  const COLORS = [
    [[31, 42, 58], [238, 96, 62], [150, 180, 208], [247, 245, 240]],
    [[232, 237, 246], [255, 122, 104], [74, 104, 214], [44, 56, 92]],
    [[32, 62, 50], [232, 172, 62], [128, 166, 146], [244, 245, 236]],
    [[236, 230, 218], [226, 88, 48], [104, 116, 128], [40, 40, 43]],
    [[122, 38, 66], [240, 90, 120], [226, 158, 172], [255, 250, 248]],
    [[214, 240, 236], [255, 158, 94], [52, 142, 156], [24, 88, 106]],
    [[48, 44, 36], [236, 84, 52], [86, 150, 140], [255, 250, 226]],
    [[74, 24, 52], [255, 214, 120], [176, 62, 92], [255, 238, 220]],
    [[236, 220, 244], [255, 120, 150], [120, 84, 190], [74, 44, 96]],
    [[30, 74, 110], [90, 110, 230], [140, 200, 222], [255, 255, 255]],
    [[240, 224, 202], [226, 140, 70], [140, 100, 76], [84, 58, 46]],
    [[240, 246, 255], [255, 220, 80], [90, 140, 240], [18, 46, 122]],
    [[86, 62, 48], [204, 92, 52], [172, 162, 132], [253, 246, 232]],
    [[200, 255, 80], [255, 60, 160], [70, 90, 255], [36, 38, 48]],
  ];
  const MAXB = 18, TAU = Math.PI * 2;
  const outExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * Math.max(0, x)));
  const outBack = (x) => { x = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
  const mix = (a, b, k) => a + (b - a) * k;

  const HEAD = `#version 300 es
  precision highp float; precision highp int;
  uniform vec2 uRes, uC; uniform float uTime, uMn; uniform int uN;
  uniform vec4 uB[${MAXB}], uV[${MAXB}], uK[${MAXB}];
  uniform vec3 uCol[4], uBg; uniform vec4 uRing;
  out vec4 o;`;

  const LIQUID = HEAD + `
  float sdB(vec2 p, int i, out vec2 q){
    vec2 d = p - uB[i].xy; float s = uV[i].z;
    q = vec2(dot(d, uV[i].xy) / s, dot(d, vec2(-uV[i].y, uV[i].x)) * s);
    return (length(q) - uB[i].z) / max(1., s * .8);
  }
  float body(vec2 p){ float a = 0.; vec2 q; for (int i = 0; i < uN; i++) a += exp(-sdB(p, i, q) * 24.); return -log(a + 1e-9) / 24.; }
  void main(){
    vec2 p = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uC) / uMn;
    p += .006 * vec2(sin(p.y * 9. + uTime * .7), cos(p.x * 8. - uTime * .6));
    float fw = 1.2 / uMn, a = 0.; vec4 w = vec4(0);
    for (int i = 0; i < uN; i++) {
      vec2 q; float d = sdB(p, i, q); a += exp(-d * 24.);
      float e = exp(clamp(-d * 70., -60., 40.));
      // 音が鳴るたび、中心から新しい色が開く
      float k = smoothstep(-fw, fw, uK[i].z - length(q));
      float nu = smoothstep(-fw, fw, uV[i].w - length(q + uV[i].w * .35)); // 核
      w[int(uK[i].x)] += e * (1. - k) * (1. - nu); w[int(uK[i].y)] += e * k * (1. - nu); w[int(uK[i].y) == 3 ? 1 : 3] += e * nu * 1.5;
    }
    float d = -log(a + 1e-9) / 24.;
    int b1 = 0; for (int i = 1; i < 4; i++) if (w[i] > w[b1]) b1 = i;
    int b2 = b1 == 0 ? 1 : 0; for (int i = 0; i < 4; i++) if (i != b1 && w[i] > w[b2]) b2 = i;
    float sm = smoothstep(-fw, fw, log((w[b1] + 1e-20) / (w[b2] + 1e-20)) / 140.);
    vec3 c1 = uCol[b1], c2 = uCol[b2];
    // 中間色には細い縞を流す
    float st = (p.x + p.y) * 46. - uTime * .9, ln = smoothstep(.0, .12, abs(fract(st) - .5) - .33);
    if (b1 == 2) c1 = mix(c1, uCol[3], ln * .55); if (b2 == 2) c2 = mix(c2, uCol[3], ln * .55);
    vec3 col = mix(mix(c1, c2, .5), c1, sm);
    float ew = max(fwidth(d), 1e-5) * .75, in_ = smoothstep(ew, -ew, d);
    // 切り紙のような影と、低音で広がる輪
    float sh = smoothstep(.012, -.012, body(p - vec2(.016, .024))) * .16;
    float rg = uRing.y * smoothstep(fw * 1.6, fw * .4, abs(d - uRing.x)) + uRing.w * smoothstep(fw * 1.6, fw * .4, abs(d - uRing.z));
    vec4 res = vec4(uBg * .12, 1.) * sh;
    res = mix(res, vec4(uCol[1], 1.), clamp(rg, 0., 1.) * (1. - in_));
    o = mix(res, vec4(col, 1.), in_);
  }`;

  const SOLID = HEAD + `
  float map(vec3 p){ float a = 0.; for (int i = 0; i < uN; i++) a += exp(-(length(p - vec3(uB[i].xy, uB[i].w)) - uB[i].z) * 19.); return -log(a + 1e-9) / 19.; }
  void main(){
    vec2 p = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uC) / uMn;
    float px = 1. / uMn, z = .62, d = 0., near = 1.; bool hit = false;
    for (int i = 0; i < 72; i++) {
      d = map(vec3(p, z)); near = min(near, d);
      if (d < .0012) { hit = true; break; }
      z -= d * .92; if (z < -.6) break;
    }
    // 紙に落ちる柔らかい影
    float f = 0.; for (int i = 0; i < uN; i++) { vec2 q = p - uB[i].xy - vec2(.05, .085); f += exp(-(length(q) - uB[i].z) * 17.); }
    float sh = smoothstep(.075, -.09, -log(f + 1e-9) / 17.) * .2;
    vec4 back = vec4(uBg * .1, 1.) * sh;
    float cov = hit ? 1. : smoothstep(px * 1.6, 0., near);
    if (cov <= 0.) { o = back; return; }
    vec3 P = vec3(p, z), e = vec3(.0025, 0, 0);
    vec3 n = normalize(vec3(map(P + e.xyy) - map(P - e.xyy), map(P + e.yxy) - map(P - e.yxy), map(P + e.yyx) - map(P - e.yyx)));
    vec3 col = vec3(0); float w = 0.;
    for (int i = 0; i < uN; i++) { float g = exp(-(length(P - vec3(uB[i].xy, uB[i].w)) - uB[i].z) * 30.);
      vec3 c = mix(uCol[int(uK[i].x)], uCol[int(uK[i].y)], clamp(uK[i].w, 0., 1.)); col += c * c * g; w += g; }
    col = sqrt(col / max(w, 1e-6));
    vec3 L = normalize(vec3(-.5, -.75, .65));
    float dif = .5 + .5 * dot(n, L), fr = pow(1. - max(n.z, 0.), 2.6);
    vec3 film = .5 + .5 * cos(6.2831 * (vec3(0., .33, .67) + n.y * .55 + n.x * .35 + uTime * .03));
    vec3 c = col * mix(.42, 1.12, dif * dif * (3. - 2. * dif));
    c = mix(c, mix(film, vec3(1), .35), fr * .62);
    // スタジオの照明が四角く映り込む
    vec3 r = reflect(vec3(0, 0, -1), n);
    vec2 s = r.xy / max(r.z + 1., .2) - vec2(-.4, -.52);
    float box = smoothstep(.02, -.02, max(abs(s.x + s.y * .25) - .13, abs(s.y) - .1));
    float strip = smoothstep(.02, -.02, max(abs(s.x - .92) - .025, abs(s.y - .72) - .28));
    c = mix(c, vec3(1), box * .82 + strip * .3);
    o = mix(back, vec4(c, 1.), cov);
  }`;

  /* 図形: 四隅それぞれが 丸(0) か 角(1)。花は花びらの数と深さを持つ */
  const SHAPES = [
    { q: [0, 0, 0, 0], n: 0, a: 0 }, { q: [1, 0, 1, 0], n: 0, a: 0 }, { q: [0, 0, 0, 1], n: 0, a: 0 }, { q: [0, 0, 1, 1], n: 0, a: 0 },
    { q: [0, 0, 0, 0], n: 4, a: 0.2 }, { q: [0, 0, 0, 0], n: 8, a: 0.1 }, { q: [0, 0, 0, 0], n: 0, a: 0, soft: 1 },
  ];
  const SEG = 72;
  const polar = SHAPES.map((s) => Float32Array.from({ length: SEG }, (_, i) => {
    const th = (i / SEG) * TAU, sq = 1 / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
    if (s.soft) return Math.pow(Math.cos(th) ** 4 + Math.sin(th) ** 4, -0.25);
    return mix(1, sq, s.q[Math.floor((i / SEG) * 4)]) * (1 - s.a + s.a * Math.cos(s.n * th));
  }));

  class Motion {
    constructor(vis) {
      this.v = vis; this.reset();
      const { gl } = vis; if (!gl) return;
      const make = (f) => {
        const p = vis.program(f), u = {};
        ['uRes', 'uC', 'uTime', 'uMn', 'uN', 'uB', 'uV', 'uK', 'uCol', 'uBg', 'uRing'].forEach((n) => (u[n] = gl.getUniformLocation(p, n)));
        return { p, u };
      };
      this.liquid = make(LIQUID); this.solid = make(SOLID);
      this.B = new Float32Array(MAXB * 4); this.V = new Float32Array(MAXB * 4); this.K = new Float32Array(MAXB * 4);
    }
    reset() {
      // 0=低音 1-4=内声 5=メロディ
      this.b = Array.from({ length: 6 }, (_, i) => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, tx: 0, ty: 0, r: 0.001, vr: 0, base: i === 0 ? 0.15 : i === 5 ? 0.075 : 0.088 - (i % 2) * 0.016,
        c0: [0, 2, 0, 3, 2, 1][i], c1: [0, 2, 0, 3, 2, 1][i], ct: -9, on: false }));
      this.drops = []; this.tiles = []; this.tracks = []; this.hits = []; this.trail = []; this.ids = 0; this.rings = [-9, -9];
      this.lay = 0; this.rot = 0; this.rotT = 0; this.zoom = 1; this.word = null; this.prev = null; this.cap = null; this.last = null; this.col = 0; this.count = 0;
    }
    half() { const { W, H } = this.v, m = Math.min(W, H); return [Math.min((W / m) * 0.5 - 0.17, 0.6), Math.min((H / m) * 0.5 - 0.2, 0.46)]; }

    /* 和音が変わるたびに、全員の並び方を組み替える */
    place() {
      const [hx, hy] = this.half(), n = this.b.length;
      this.b.forEach((b, i) => {
        if (i === 5) return;
        const k = (i + this.lay) % 5, u = k / 4 - 0.5, a = this.rotT + (k / 5) * TAU;
        const f = [
          () => [Math.cos(a) * 0.24, Math.sin(a) * 0.24],
          () => [u * 1.7 * hx, -u * 1.3 * hy],
          () => [(k % 2 ? 0.55 : -0.55) * hx, u * 1.7 * hy],
          () => [Math.cos(a * 1.0) * hx * 0.85, Math.sin(a) * hy * 0.7],
          () => [u * 1.9 * hx, Math.cos(k * Math.PI) * 0.09],
          () => [u * 0.42, u * 0.5 + 0.02],
        ][this.lay % 6]();
        b.tx = f[0]; b.ty = f[1];
      });
    }
    chord(name, light, t) {
      this.prev = this.word; if (this.prev) this.prev.out = t;
      this.word = { s: name.replace(/♭/g, 'b').replace(/♯/g, '#'), t, light }; this.lay++; this.rotT += Math.PI * 0.4; this.place();
      this.shift = t; this.count++;
      const dir = this.count % 2 ? 1 : -1; // 図形: 段ごとに互い違いへ滑る
      this.tiles.forEach((q) => { q.cx += ((Math.round(q.cy) % 2) * 2 - 1) * dir; });
    }
    note(e, t) {
      const calm = this.v.calm.matches, [hx, hy] = this.half();
      const mel = e.role === 'melody', i = e.role === 'bass' ? 0 : mel ? 5 : 1 + Math.max(0, Math.min(3, Math.floor((e.m - 51) / 5)));
      const b = this.b[i];
      if (mel) { const ph = t * 0.95; b.tx = Math.sin(ph) * hx; b.ty = mix(hy * 0.55, -hy * 1.02, Math.min(1, Math.max(0, (e.m - 60) / 28))); }
      else if (!calm) { const a = e.m * 2.4 + t; b.vx += Math.cos(a) * 0.5 * e.v; b.vy += Math.sin(a) * 0.5 * e.v; }
      if (!b.on) { b.on = true; b.x = b.tx * 0.3; b.y = b.ty * 0.3; }
      this.hits.push({ i, t, m: e.m, v: e.v }); if (this.hits.length > 5) this.hits.shift();
      b.vr += (i === 0 ? 0.75 : 1.1) * e.v * (calm ? 0.4 : 1);
      { // 色の入れ替え
        // 和音ごとに配色を 1 つずつずらし、隣どうしが同じ色に偏らないようにする
        const next = [0, 2, 1, 3][(i + this.lay) % 4]; if (next !== b.c1) { b.c0 = b.c1; b.c1 = next; b.ct = t; }
      }
      if (i === 0 && t - this.rings[0] > 0.6) this.rings = [t, this.rings[0]];
      if (!calm && e.v > 0.18) {
        const n = mel ? 2 : 1;
        for (let k = 0; k < n && this.drops.length < 12; k++) {
          const a = e.m * 1.7 + t * 2.3 + k * 2.4;
          this.drops.push({ i, a, t, life: 0.75 + 0.5 * Math.random(), d: b.base + 0.05 + 0.2 * e.v * (0.6 + Math.random() * 0.7), r: 0.014 + 0.022 * Math.random(), c: b.c1 });
        }
      }
      if (mel) {
        if (this.last && e.m !== this.last.m && Math.abs(e.m - this.last.m) <= 12 && (!this.cap || t - this.cap.t > 0.9)) this.cap = { t, i: root.INTERVAL[Math.abs(e.m - this.last.m)] };
        this.last = e;
      }
      this.tile(e, t, i);
    }
    grid() {
      const { W, H } = this.v, m = Math.min(W, H), s = m / 7.4;
      return { s, nx: Math.max(4, Math.min(10, Math.floor((W * 0.9) / s))), ny: Math.max(5, Math.min(9, Math.floor((H * 0.76) / s))) };
    }
    tile(e, t, i) {
      const { nx, ny } = this.grid(), big = i === 0, k = Math.min(1, Math.max(0, (e.m - 51) / 30));
      this.col += e.role === 'melody' ? 1 : 3;
      const cy = big ? ny - 2 : Math.round((1 - k) * (ny - 3)), cx = big ? (this.count * 3 + (e.m % 2) * 2) % (nx - 1) : (this.col + e.m) % nx;
      const kind = (e.m * 5 + this.count) % SHAPES.length, color = big ? (this.count % 2 ? 0 : 2) : i === 5 ? 1 : [0, 2, 3, 0, 2][i];
      const same = this.tiles.find((q) => !!q.big === big && Math.round(q.cx) === cx && Math.round(q.cy) === cy);
      if (same) { // 同じマスなら、消さずに回して別の形へ変える
        Object.assign(same, { from: same.kind, kind: kind === same.kind ? (kind + 1) % SHAPES.length : kind, hit: t, end: t + 2.2, r0: same.r1, r1: same.r1 + 1, c0: same.c1, c1: (same.c1 + 1) % 4 });
        return;
      }
      this.tiles.push({ cx, cy, x: cx, y: cy, big, kind, from: 0, born: t, hit: t, end: t + (big ? 2.8 : i === 5 ? 2.4 : 1.7), r0: (e.m % 4) - 1, r1: e.m % 4, c0: color, c1: color, eye: i === 5, v: e.v });
      if (this.tiles.length > 34) this.tiles.shift();
    }

    step(t, dt) {
      const calm = this.v.calm.matches, [K, D] = calm ? [40, 13] : [120, 11.5];
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let s = 0; s < n; s++) this.b.forEach((b, i) => {
        if (!b.on) return;
        const k = i === 5 ? K * 0.75 : i === 0 ? K * 0.6 : K, w = 0.012;
        b.vx += ((b.tx + Math.sin(t * 0.8 + i * 2) * w - b.x) * k - b.vx * D) * h; b.vy += ((b.ty + Math.cos(t * 0.7 + i) * w - b.y) * k - b.vy * D) * h;
        b.x += b.vx * h; b.y += b.vy * h;
        b.vr += ((b.base - b.r) * 210 - b.vr * 12) * h; b.r = Math.max(0.004, b.r + b.vr * h);
        b.z = Math.sin(t * 0.55 + i * 1.9) * 0.09 + (i === 5 ? 0.09 : 0);
      });
      this.drops = this.drops.filter((d) => t - d.t < d.life);
    }
    upload(P, t, w, h) {
      const { gl, W, H } = this.v, { u } = P, k = w / W; let N = 0; const flat = P === this.liquid;
      const put = (x, y, z, r, vx, vy, st, c0, c1, open, prog, core = 0) => {
        if (N >= MAXB) return;
        this.B.set([x, y, r, z], N * 4); const l = Math.hypot(vx, vy) || 1;
        this.V.set([vx / l || 1, vy / l || 0, st, core], N * 4); this.K.set([c0, c1, open, prog], N * 4); N++;
      };
      const calm = this.v.calm.matches;
      for (const b of this.b) if (b.on) {
        const sp = Math.hypot(b.vx, b.vy), pr = outExpo((t - b.ct) / 0.6);
        put(b.x, b.y, b.z, b.r, b.vx, b.vy, calm ? 1 : 1 + Math.min(0.55, sp * 0.32), b.c0, b.c1, pr * b.r * 2.4 - 0.01, pr, this.b.indexOf(b) % 5 ? 0 : Math.max(0, b.r - b.base * 0.55) * 0.62);
      }
      for (const d of this.drops) { // 飛び出して、また本体へ吸い込まれるしずく
        const b = this.b[d.i], q = (t - d.t) / d.life, r = Math.sin(Math.PI * Math.pow(q, 0.55)), a = d.a + q * 1.1;
        put(b.x + Math.cos(a) * d.d * r, b.y + Math.sin(a) * d.d * r, b.z, d.r * (0.45 + 0.75 * r) * (flat ? 1 : 1.25), 1, 0, 1, d.c, d.c, 0, 0);
      }
      const g = this.v.g; if (g.width !== w || g.height !== h) { g.width = w; g.height = h; }
      gl.useProgram(P.p); gl.viewport(0, 0, w, h);
      gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uC, w / 2, h * 0.49); gl.uniform1f(u.uTime, Math.max(0, t) % 1000); gl.uniform1f(u.uMn, Math.min(W, H) * k); gl.uniform1i(u.uN, N);
      gl.uniform4fv(u.uB, this.B); gl.uniform4fv(u.uV, this.V); gl.uniform4fv(u.uK, this.K);
      gl.uniform3fv(u.uCol, this.pal.flat().map((x) => x / 255)); gl.uniform3f(u.uBg, ...this.v.col.bg.map((x) => x / 255));
      const [r0, r1] = this.rings.map((x) => (t - x) / 1.5);
      gl.uniform4f(u.uRing, outExpo(r0 * 0.7) * 0.2, r0 < 1 ? Math.pow(1 - r0, 2) : 0, outExpo(r1 * 0.7) * 0.2 + 0.03, r1 < 1 ? Math.pow(1 - r1, 2) * 0.6 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.v.c.drawImage(g, 0, 0, w, h, 0, 0, W, H);
    }

    /* 和音名を、画面いっぱいの文字として 1 字ずつ入れ替える */
    type(t) {
      const { c, W, H } = this.v, m = Math.min(W, H), calm = this.v.calm.matches;
      const word = (w, out) => {
        if (!w || t < w.t) return;
        let fs = m * 0.36; const f = (z) => `700 ${z}px "Helvetica Neue","Segoe UI","Hiragino Sans",sans-serif`;
        c.font = f(fs); const full = c.measureText(w.s).width; fs *= Math.min(1, (W * 0.86) / full); c.font = f(fs);
        let x = (W - c.measureText(w.s).width) / 2; const y = H * 0.49;
        c.textBaseline = 'middle'; c.fillStyle = `rgba(${this.v.col.ink.map(Math.round)},0.13)`;
        c.save(); c.beginPath(); c.rect(0, y - fs * 0.56, W, fs * 1.1); c.clip();
        [...w.s].forEach((ch, i) => {
          const p = calm ? 1 : outExpo((t - (out ? w.out : w.t + 0.08) - i * 0.035) / 0.7), oy = out ? -p : 1 - p;
          if (Math.abs(oy) < 1) c.fillText(ch, x, y + oy * fs * 1.15);
          x += c.measureText(ch).width;
        });
        c.restore();
      };
      if (!calm && this.prev && t - this.prev.out < 1.1) word(this.prev, true);
      word(this.word, false);
    }
    caption(t) { // メロディの塊に付いて回る、引き出し線つきの音程名
      const q = this.cap, b = this.b[5]; if (!q || !b.on || !this.v.labels) return;
      const a = t - q.t; if (a < 0 || a > 1.8) return;
      const { c, W, H } = this.v, m = Math.min(W, H), fs = this.v._fs(), k = outExpo(a / 0.5), al = Math.min(1, (1.8 - a) / 0.35);
      const x = W / 2 + b.x * m, y = H * 0.49 + b.y * m, s = x > W * 0.62 ? -1 : 1, r = b.r * m;
      const x1 = x + s * r * 0.9, y1 = y - r * 0.9, x2 = x1 + s * m * 0.045 * k, y2 = y1 - m * 0.045 * k, x3 = x2 + s * fs * 6 * k;
      const ink = this.v.col.ink.map(Math.round);
      c.globalAlpha = al; c.strokeStyle = c.fillStyle = `rgb(${ink})`; c.lineWidth = Math.max(1, m * 0.0014);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y2); c.stroke();
      c.save(); c.beginPath(); c.rect(Math.min(x2, x3), y2 - fs * 4, Math.abs(x3 - x2) + fs * 2, fs * 4); c.clip();
      c.fillStyle = `rgb(${this.v.col.bg.map(Math.round)})`; c.fillRect(Math.min(x2, x3), y2 - fs * 3.4, Math.abs(x3 - x2), fs * 3.4 - c.lineWidth / 2); c.fillStyle = `rgb(${ink})`;
      c.textBaseline = 'alphabetic'; c.textAlign = s < 0 ? 'right' : 'left'; c.font = `600 ${fs}px "Helvetica Neue","Hiragino Sans","Yu Gothic UI",sans-serif`;
      c.fillText(q.i[0], x2 + s * fs * 0.6, y2 - fs * 1.9 + (1 - k) * fs * 2); c.fillText(q.i[1], x2 + s * fs * 0.6, y2 - fs * 0.55 + (1 - k) * fs * 2);
      c.restore(); c.textAlign = 'left'; c.globalAlpha = 1;
    }
    tilesDraw(t, dt) {
      const { c, W, H } = this.v, { s, nx, ny } = this.grid(), calm = this.v.calm.matches;
      const ox = (W - nx * s) / 2, oy = H * 0.49 - (ny * s) / 2, rgb = (i) => `rgb(${this.pal[i].map(Math.round)})`;
      // 目印の小さな点
      c.fillStyle = `rgba(${this.v.col.ink.map(Math.round)},0.3)`; const dr = Math.max(1, s * 0.014);
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { c.beginPath(); c.arc(ox + i * s, oy + j * s, dr, 0, TAU); c.fill(); }
      this.tiles.forEach((q) => { const w = q.big ? 2 : 1; if ((q.cx < 0 || q.cx + w > nx) && q.end > t + 0.3) q.end = t + 0.3; });
      this.tiles = this.tiles.filter((q) => t < q.end);
      const ease = 1 - Math.exp(-dt * 9);
      for (const q of [...this.tiles].sort((a, b) => !!b.big - !!a.big)) {
        q.x += (q.cx - q.x) * ease; q.y += (q.cy - q.y) * ease;
        const u = q.big ? 2 : 1, R = (s * u) / 2, k = calm ? 1 : outBack((t - q.hit) / 0.5), grow = calm ? 1 : outBack((t - q.born) / 0.45), out = Math.min(1, (q.end - t) / 0.3);
        const z = Math.max(0, grow) * (1 - Math.pow(1 - out, 3)); if (z <= 0) continue;
        const A = polar[q.from], B = polar[q.kind];
        const path = (r) => { c.beginPath(); for (let i = 0; i < SEG; i++) { const th = (i / SEG) * TAU, p = mix(A[i], B[i], k) * r; c.lineTo(Math.cos(th) * p, Math.sin(th) * p); } c.closePath(); };
        c.save(); c.translate(ox + (q.x + u / 2) * s, oy + (q.y + u / 2) * s); c.rotate(((calm ? q.r1 : mix(q.r0, q.r1, k)) * Math.PI) / 2); c.scale(z, z);
        path(R); c.fillStyle = rgb(q.c0); c.fill();
        c.clip(); const iris = calm ? 1 : outExpo((t - q.hit) / 0.55);
        if (q.c1 !== q.c0) { c.fillStyle = rgb(q.c1); c.beginPath(); c.arc(-R * 0.6, R * 0.6, R * 2.6 * iris, 0, TAU); c.fill(); }
        if (q.big) { // 低音は同心の輪が開く
          c.lineWidth = R * 0.045; c.strokeStyle = rgb(q.c1 === 3 ? 0 : 3); c.globalAlpha = 0.75;
          for (let i = 1; i <= 4; i++) { path((R * i * 0.21) * outExpo((t - q.born - i * 0.06) / 0.8)); c.stroke(); } c.globalAlpha = 1;
        } else if (q.eye) { c.fillStyle = rgb(3); c.beginPath(); c.arc(0, 0, R * 0.3 * Math.max(0, k), 0, TAU); c.fill(); }
        c.restore();
      }
    }

    /* 追跡: 塊を粗いマスで描き、つながった領域を毎フレーム実際に検出して枠で追う */
    /* 枠の中心どうしを結ぶ。curve: たわむ曲線と、その上を走る光 / 直線: 全員を結ぶ網と距離 */
    web(t, curve, line, bg, fs, lw) {
      const { c, W, H } = this.v, m = Math.min(W, H), cy = H * 0.49, calm = this.v.calm.matches;
      const pts = this.tracks.filter((q) => q.w > 2).map((q) => ({ x: q.x + q.w / 2, y: q.y + q.h / 2, k: 't' + q.id, big: true }));
      this.b.forEach((b, i) => { // 溶け合って 1 つの枠になった塊も、声部ごとの中心は残す
        if (!b.on) return; const x = b.x * m + W / 2, y = b.y * m + cy;
        if (pts.every((p) => Math.hypot(p.x - x, p.y - y) > m * 0.045)) pts.push({ x, y, k: 'v' + i });
      });
      const pairs = [];
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) pairs.push([pts[i], pts[j], Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)]);
      pairs.sort((a, b) => a[2] - b[2]);
      const h = this.hits[this.hits.length - 1], beat = h && !calm ? Math.exp(-Math.max(0, t - h.t) * 5) * h.v : 0, deg = new Map(); let n = 0;
      for (const [a, b, d] of pairs) {
        if (curve) { // 近い相手から 3 本まで
          if ((deg.get(a) || 0) >= 3 || (deg.get(b) || 0) >= 3) continue;
          deg.set(a, (deg.get(a) || 0) + 1); deg.set(b, (deg.get(b) || 0) + 1);
        }
        n++; const al = Math.max(0.16, 0.85 - (d / m) * 0.65);
        c.strokeStyle = line(al.toFixed(3)); c.lineWidth = lw * (1.2 + beat * 1.6);
        c.beginPath(); c.moveTo(a.x, a.y);
        if (curve) {
          const s = (n % 2 ? 1 : -1) * (0.3 + (calm ? 0 : 0.1 * Math.sin(t * 1.3 + n)) + beat * 0.12), nx = (-(b.y - a.y)) * s, ny = (b.x - a.x) * s;
          const p1 = [a.x + (b.x - a.x) * 0.25 + nx, a.y + (b.y - a.y) * 0.25 + ny], p2 = [a.x + (b.x - a.x) * 0.75 + nx * (n % 3 ? 1 : -0.8), a.y + (b.y - a.y) * 0.75 + ny * (n % 3 ? 1 : -0.8)];
          c.bezierCurveTo(...p1, ...p2, b.x, b.y); c.stroke();
          if (!calm) { // 線の上を走る粒
            const u = (t * 0.45 + n * 0.37) % 1, w = 1 - u, z = m * 0.007;
            const q = (k) => { const [A, B, C, D] = k ? [a.y, p1[1], p2[1], b.y] : [a.x, p1[0], p2[0], b.x]; return w * w * w * A + 3 * w * w * u * B + 3 * w * u * u * C + u * u * u * D; };
            c.fillStyle = line(1); c.fillRect(q(0) - z / 2, q(1) - z / 2, z, z);
          }
        } else {
          c.lineTo(b.x, b.y); c.stroke();
          if (a.big && b.big && d > m * 0.2 && n <= 9) { // 線の中ほどに中心間の距離
            const s = String(Math.round((d / m) * 1000)), w = c.measureText(s).width + fs * 0.7, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
            c.fillStyle = bg; c.fillRect(x - w / 2, y - fs * 0.7, w, fs * 1.4); c.fillStyle = line(0.9); c.textAlign = 'center'; c.fillText(s, x, y + fs * 0.05); c.textAlign = 'left';
          }
        }
      }
      for (const p of pts) { // 中心の印
        const z = m * (p.big ? 0.0085 : 0.006) * (1 + beat * 0.8);
        c.fillStyle = bg; c.fillRect(p.x - z * 1.6, p.y - z * 1.6, z * 3.2, z * 3.2); c.lineWidth = lw; c.strokeStyle = line(1); c.strokeRect(p.x - z * 1.6, p.y - z * 1.6, z * 3.2, z * 3.2);
        c.fillStyle = line(1); c.fillRect(p.x - z * 0.7, p.y - z * 0.7, z * 1.4, z * 1.4);
      }
    }

    track(t, dt, kind = 'track') {
      const { c, W, H } = this.v, m = Math.min(W, H), s = m / 52, nx = Math.ceil(W / s), ny = Math.ceil(H / s), cy = H * 0.49, calm = this.v.calm.matches;
      const rgb = (i, a = 1) => `rgba(${this.pal[i].map(Math.round)},${a})`, ink = this.v.col.ink.map(Math.round), bg = `rgb(${this.v.col.bg.map(Math.round)})`;
      const src = this.b.filter((b) => b.on).map((b) => [b.x * m + W / 2, b.y * m + cy, b.r * m * 0.95, b.c1]);
      for (const d of this.drops) {
        const b = this.b[d.i], q = (t - d.t) / d.life, r = Math.sin(Math.PI * Math.pow(q, 0.55)), a = Math.round(d.a / (Math.PI / 4)) * (Math.PI / 4);
        src.push([(b.x + Math.cos(a) * d.d * r) * m + W / 2, (b.y + Math.sin(a) * d.d * r) * m + cy, d.r * m, d.c]);
      }
      // 塊をマスに落とす。円ではなく四角い距離で測るので角ばる
      const N = nx * ny, on = new Uint8Array(N), K = 26 / m;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = (i + 0.5) * s, y = (j + 0.5) * s; let a = 0, best = 1e9, col = 0;
        for (const q of src) {
          const dx = Math.abs(x - q[0]), dy = Math.abs(y - q[1]), d = 0.8 * Math.max(dx, dy) + 0.2 * Math.hypot(dx, dy) - q[2];
          if (d < best) { best = d; col = q[3]; }
          if (d < m * 0.2) a += Math.exp(-d * K);
        }
        if (a <= 0.35) continue;
        const d = -Math.log(a) / K / s, z = Math.min(1, Math.max(0.16, 0.62 - d * 0.42)); // 縁ほど小さなマス
        c.fillStyle = rgb(col); c.fillRect(x - (s * z) / 2, y - (s * z) / 2, s * z + (z === 1 ? 0.5 : 0), s * z + (z === 1 ? 0.5 : 0));
        if (d < 0) on[j * nx + i] = 1;
      }
      // つながった領域を探し、外接する枠を求める
      const found = [], st = [];
      for (let k = 0; k < N; k++) if (on[k] === 1) {
        let x0 = nx, x1 = 0, y0 = ny, y1 = 0, n = 0; st.push(k); on[k] = 2;
        while (st.length) {
          const p = st.pop(), i = p % nx, j = (p - i) / nx; n++;
          if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j;
          if (i > 0 && on[p - 1] === 1) { on[p - 1] = 2; st.push(p - 1); } if (i < nx - 1 && on[p + 1] === 1) { on[p + 1] = 2; st.push(p + 1); }
          if (j > 0 && on[p - nx] === 1) { on[p - nx] = 2; st.push(p - nx); } if (j < ny - 1 && on[p + nx] === 1) { on[p + nx] = 2; st.push(p + nx); }
        }
        if (n > 3) found.push({ x: (x0 - 0.8) * s, y: (y0 - 0.8) * s, w: (x1 - x0 + 2.6) * s, h: (y1 - y0 + 2.6) * s, n });
      }
      // 前のフレームの枠と近いものを同じ番号で引き継ぐ
      found.sort((a, b) => b.n - a.n); const e = calm ? 1 : 1 - Math.exp(-dt * 16); this.tracks.forEach((q) => (q.hit = false));
      for (const f of found) {
        let q = null, bd = m * 0.22;
        for (const o of this.tracks) { const d = Math.hypot(o.x + o.w / 2 - f.x - f.w / 2, o.y + o.h / 2 - f.y - f.h / 2); if (!o.hit && d < bd) { bd = d; q = o; } }
        if (!q) this.tracks.push((q = { id: ++this.ids, x: f.x + f.w / 2, y: f.y + f.h / 2, w: 0, h: 0, born: t }));
        q.hit = true; q.seen = t; for (const k of ['x', 'y', 'w', 'h']) q[k] += (f[k] - q[k]) * e;
      }
      this.tracks = this.tracks.filter((q) => t - q.seen < 0.22);

      const lw = Math.max(1, m * 0.0013), fs = this.v._fs() * 0.92, mono = 'ui-monospace,Consolas,"SF Mono",Menlo,monospace';
      const line = (a) => `rgba(${ink},${a})`; c.lineWidth = lw; c.lineJoin = 'miter';
      const mel = this.b[5], P = (i) => [this.b[i].x * m + W / 2, this.b[i].y * m + cy];
      const web = kind !== 'track';
      if (mel.on) { // メロディの照準と足跡
        const [x, y] = P(5); if (!web) { c.strokeStyle = line(0.22); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
        const l = this.trail[this.trail.length - 1]; if (dt && (!l || t - l.t > 0.09)) this.trail.push({ x: mel.x, y: mel.y, t });
        this.trail = this.trail.filter((q) => t - q.t < 1.4);
        for (const q of this.trail) { const z = s * 0.5 * (1 - (t - q.t) / 1.4); c.fillStyle = line(0.6); c.fillRect(q.x * m + W / 2 - z / 2, q.y * m + cy - z / 2, z, z); }
      }
      // 直前に鳴った声部どうしを、直角に折れる線で結ぶ
      const hs = this.hits.filter((h) => t >= h.t && t - h.t < 1.1);
      for (let k = 1; k < hs.length && !web; k++) {
        const [ax, ay] = P(hs[k - 1].i), [bx, by] = P(hs[k].i); if (hs[k].i === hs[k - 1].i) continue;
        const g = calm ? 1 : outExpo((t - hs[k].t) / 0.35), L = Math.abs(bx - ax) + Math.abs(by - ay);
        c.strokeStyle = line((0.75 * (1 - (t - hs[k].t) / 1.1)).toFixed(3)); c.setLineDash([L * g, L * 2]);
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, ay); c.lineTo(bx, by); c.stroke();
      }
      c.setLineDash([]); c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `600 ${fs}px ${mono}`;
      if (web) this.web(t, kind === 'curve', line, bg, fs, lw);
      // 検出枠
      for (const q of this.tracks) {
        const { x, y, w, h } = q, L = Math.min(w, h) * 0.2; if (w < s) continue;
        c.strokeStyle = line(0.4); c.lineWidth = lw; c.strokeRect(x, y, w, h);
        c.strokeStyle = line(1); c.lineWidth = lw * 2.6; c.beginPath();
        for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { c.moveTo(px + dx * L, py); c.lineTo(px, py); c.lineTo(px, py + dy * L); }
        c.stroke(); c.lineWidth = lw;
        const id = String(q.id).padStart(3, '0'), tw = c.measureText(id).width + fs, up = y > fs * 2 ? y - fs * 1.7 : y;
        c.fillStyle = line(1); c.fillRect(x - lw, up, tw, fs * 1.7); c.fillStyle = bg; c.fillText(id, x + fs * 0.5 - lw, up + fs * 0.9);
        const at = `${Math.round(((x + w / 2) / W) * 1000)},${Math.round(((y + h / 2) / H) * 1000)}`;
        c.fillStyle = bg; c.fillRect(x + tw - lw, up, c.measureText(at).width + fs, fs * 1.7);
        c.fillStyle = line(0.85); c.fillText(at, x + tw + fs * 0.5 - lw, up + fs * 0.9);
        if (w > fs * 6) { c.textAlign = 'right'; c.fillText(`${Math.round(w / s)}×${Math.round(h / s)}`, x + w, y + h + fs * 1.1); c.textAlign = 'left'; }
      }
      // 鳴った声部: 小さな枠が締まり、一瞬だけ反転する
      const seen = {}; for (const h of hs) seen[h.i] = h;
      for (const h of Object.values(seen)) {
        const a = t - h.t, b = this.b[h.i], [x, y] = P(h.i), g = calm ? 1 : outExpo(a / 0.3), R = b.base * m * (1.7 - 0.95 * g), al = 1 - a / 1.1;
        if (a < 0.16 && !calm && h.v > 0.3) { c.save(); c.globalCompositeOperation = 'difference'; c.fillStyle = '#fff'; c.fillRect(x - R, y - R, R * 2, R * 2); c.restore(); }
        const nm = 'C C# D D# E F F# G G# A A# B'.split(' ')[h.m % 12] + (Math.floor(h.m / 12) - 1), tw = c.measureText(nm).width + fs * 0.8;
        c.globalAlpha = al; c.strokeStyle = line(1); c.strokeRect(x - R, y - R, R * 2, R * 2);
        c.fillStyle = bg; c.fillRect(x + R, y - fs * 0.8, tw, fs * 1.6); c.strokeRect(x + R, y - fs * 0.8, tw, fs * 1.6); c.fillStyle = line(1); c.fillText(nm, x + R + fs * 0.4, y + fs * 0.05); c.globalAlpha = 1;
      }
    }

    draw(mode, t, dt) {
      const { c, W, H } = this.v;
      const to = COLORS[this.v.paper], k = 1 - Math.exp(-this.v.real * 3.5);
      if (!this.pal) this.pal = to.map((x) => [...x]);
      this.pal.forEach((p, i) => p.forEach((_, j) => (p[j] += (to[i][j] - p[j]) * k)));
      this.step(t, dt);
      c.fillStyle = `rgb(${this.v.col.bg.map(Math.round)})`; c.fillRect(0, 0, W, H);
      this.type(t);
      if (mode === 'track' || mode === 'curve' || mode === 'line') this.track(t, dt, mode);
      else if (mode === 'shapes' || !this.v.gl) this.tilesDraw(t, dt);
      else if (mode === 'liquid') { this.upload(this.liquid, t, W, H); this.caption(t); }
      else { // 余力のある端末では大きめに描いて縮小し、輪郭をなめらかにする
        const q = Math.min(1.7, Math.sqrt((matchMedia('(pointer: coarse)').matches ? 0.6e6 : 2.2e6) / (W * H))); this.upload(this.solid, t, Math.round(W * q), Math.round(H * q)); this.caption(t); }
    }
  }
  root.Motion = Motion;
})(self);
