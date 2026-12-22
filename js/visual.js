/* 映像: 鳴った音を「点」として検出し、線・音程名・等高線の膜でつなぐ。 */
(function (root) {
  'use strict';

  const PAPERS = [
    { name: '灰', bg: [229, 229, 228], ink: [78, 95, 112], cool: [150, 176, 196], warm: [214, 172, 160] },
    { name: '藍', bg: [22, 28, 44], ink: [190, 205, 226], cool: [58, 92, 150], warm: [150, 84, 110] },
    { name: '苔', bg: [214, 220, 209], ink: [62, 82, 72], cool: [140, 176, 158], warm: [214, 192, 128] },
    { name: '墨', bg: [17, 17, 18], ink: [214, 212, 206], cool: [70, 84, 96], warm: [128, 82, 62] },
    { name: '桜', bg: [246, 226, 228], ink: [110, 50, 70], cool: [200, 170, 205], warm: [240, 150, 160] },
    { name: '海', bg: [16, 62, 78], ink: [206, 234, 232], cool: [30, 110, 130], warm: [60, 140, 120] },
    { name: '檸檬', bg: [246, 222, 92], ink: [64, 54, 20], cool: [214, 196, 90], warm: [246, 160, 70] },
    { name: '夕焼け', bg: [236, 128, 92], ink: [66, 22, 40], cool: [170, 80, 110], warm: [250, 190, 110] },
    { name: '葡萄', bg: [44, 24, 58], ink: [230, 212, 240], cool: [86, 60, 140], warm: [160, 60, 110] },
    { name: '氷', bg: [224, 238, 244], ink: [40, 84, 110], cool: [150, 200, 225], warm: [190, 190, 235] },
    { name: '珈琲', bg: [58, 40, 32], ink: [238, 220, 198], cool: [110, 84, 66], warm: [180, 110, 60] },
    { name: '青写真', bg: [24, 64, 160], ink: [226, 236, 255], cool: [60, 110, 220], warm: [120, 150, 240] },
    { name: '砂', bg: [232, 216, 190], ink: [92, 66, 44], cool: [190, 180, 160], warm: [226, 160, 110] },
    { name: '電光', bg: [10, 10, 14], ink: [200, 255, 90], cool: [40, 90, 60], warm: [120, 40, 140] },
  ];
  // 音程ごとの情景 [情景, 度数]
  const INTERVAL = [
    null, ['すきま風', '短2度'], ['歩幅', '長2度'], ['夕暮れ', '短3度'], ['陽だまり', '長3度'], ['水平線', '完全4度'], ['まわり道', '増4度'],
    ['大きな橋', '完全5度'], ['遠い窓', '短6度'], ['灯り', '長6度'], ['帰り道', '短7度'], ['一番星', '長7度'], ['こだま', '完全8度'],
  ];
  const MAX = 36;

  const FRAG = `#version 300 es
  precision highp float;
  uniform vec2 uRes; uniform float uTime, uWarp; uniform int uN;
  uniform vec4 uP[${MAX}]; uniform vec2 uQ[${MAX}];
  uniform vec3 uBg, uInk, uCool, uWarm;
  out vec4 o;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
  void main(){
    float mn = min(uRes.x, uRes.y);
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / mn;
    vec2 q = p + uWarp * vec2(sin(p.y*7.0 + uTime*.42) + .5*sin(p.y*15. - uTime*.31 + p.x*4.),
                              cos(p.x*6.0 - uTime*.37) + .5*cos(p.x*13. + uTime*.27 + p.y*5.));
    float f = 0., w = 0., c = 0.;
    for (int i = 0; i < uN; i++) {
      vec2 d = q - uP[i].xy; float r = uP[i].z;
      float g = uP[i].w * exp(-dot(d,d) / (r*r));
      f += g; c += g * uQ[i].x; w += g;
    }
    c = w > 1e-4 ? c / w : .5;
    float body = smoothstep(.16, 1.5, f);
    vec3 col = mix(uBg, mix(uCool, uWarm, smoothstep(.15,.85,c)), body * .72);
    // 等高線
    float v = f * 7.0, fw = max(fwidth(v), 1e-4);
    float ln = 1. - smoothstep(.1, 1.1, abs(fract(v - .5) - .5) / fw);
    ln *= smoothstep(1.5, 1.9, v) * (1. - smoothstep(.25, .6, fw));
    float edge = 1. - smoothstep(.2, 1.25, abs(v - 1.) / fw);
    col = mix(col, uInk, ln * .3 + edge * .5);
    col += (h(gl_FragCoord.xy) - .5) * .012;
    o = vec4(col, 1.);
  }`;

  class Visual {
    constructor(canvas) {
      this.cv = canvas; this.c = canvas.getContext('2d');
      this.mode = 'both'; this.paper = 0; this.labels = true; this.nodes = []; this.links = []; this.tags = [];
      this.fixed = null; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
      this.col = this._target(); this._gl(); this.motion = new Motion(this); this.resize();
    }
    _target() { const p = PAPERS[this.paper]; return { bg: [...p.bg], ink: [...p.ink], cool: [...p.cool], warm: [...p.warm] }; }
    _gl() {
      const g = document.createElement('canvas'), gl = g.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
      if (!gl) return;
      this.gl = gl;
      const p = this.program(FRAG);
      const u = {}; ['uRes', 'uTime', 'uWarp', 'uN', 'uP', 'uQ', 'uBg', 'uInk', 'uCool', 'uWarm'].forEach((n) => (u[n] = gl.getUniformLocation(p, n)));
      this.g = g; this.u = u; this.prog = p;
      this.P = new Float32Array(MAX * 4); this.Q = new Float32Array(MAX * 2);
    }
    program(frag) {
      const { gl } = this;
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s.trim()); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0,1); }'));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      return p;
    }
    /* 録画中は 1080×1080 に固定する */
    setFixed(size) { this.fixed = size; this.resize(); }
    resize() {
      let W, H;
      if (this.fixed) W = H = this.fixed;
      else {
        const r = this.cv.getBoundingClientRect(); let d = Math.min(2, devicePixelRatio || 1);
        d = Math.min(d, Math.sqrt(3.6e6 / Math.max(1, r.width * r.height)));
        W = Math.max(1, Math.round(r.width * d)); H = Math.max(1, Math.round(r.height * d));
      }
      if (this.cv.width !== W || this.cv.height !== H) {
        const ox = this.W, oy = this.H; this.wipe = null;
        this.cv.width = W; this.cv.height = H; this.W = W; this.H = H;
        if (ox) this.nodes.forEach((n) => { n.x *= W / ox; n.y *= H / oy; });
        if (this.g) { this.g.width = W; this.g.height = H; }
      }
    }
    clear() { this.nodes = []; this.links = []; this.tags = []; this.lastMel = null; this.motion.reset(); }
    chord(ch, t) { this.sec = ch.sec; this.motion.chord(ch.name, ch.light, t); }

    /* 録画する映像の左下に、アドレスや音源のクレジットを小さく焼き込む */
    stamp(lines) {
      const { c, W, H } = this, fs = Math.min(W, H) * 0.0135, x = fs * 1.8;
      c.save(); c.font = `500 ${fs}px "Helvetica Neue","Segoe UI","Hiragino Sans",sans-serif`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
      c.lineWidth = fs * 0.35; c.strokeStyle = `rgb(${this.col.bg.map(Math.round)})`; c.fillStyle = `rgb(${this.col.ink.map(Math.round)})`;
      lines.forEach((s, i) => { const y = H - fs * (1.8 + (lines.length - 1 - i) * 1.45); c.strokeText(s, x, y); c.fillText(s, x, y); });
      c.restore();
    }
    /* 場面転換なしで、まっさらな状態から始める */
    cut() { this.sec = null; this.shown = null; this.wipe = null; }
    note(e, t) {
      this.motion.note(e, t);
      const W = this.W, H = this.H, mn = Math.min(W, H), span = Math.min(W * 0.8, H * 1.45);
      // 高さ=音高、横=時間とともにゆっくり巡る軌道。声部ごとに位相をずらす
      const mel = e.role === 'melody', bass = e.role === 'bass';
      const ph = mel ? t * 0.95 : bass ? t * 0.31 + 2.2 : t * 0.52 + e.m * 1.9;
      const wob = Math.sin(e.m * 12.9898 + Math.floor(t * 2) * 4.1) * 0.12;
      const x = W / 2 + span * 0.5 * Math.max(-1, Math.min(1, (mel ? 0.72 : bass ? 0.6 : 0.88) * Math.sin(ph) + wob));
      const k = Math.max(0, Math.min(1, (e.m - 32) / 58));
      const y = H * (0.8 - 0.62 * k);
      const n = { x, y, t, m: e.m, v: e.v, role: e.role, light: e.light, life: mel ? 2.6 : bass ? 3 : 1.5,
        r: mn * (0.011 + 0.011 * e.v + (bass ? 0.005 : 0)), dx: Math.cos(ph) * mn * 0.006, dy: -mn * 0.004, s: Math.random() * 9 };

      const near = this.nodes.filter((o) => t - o.t < 0.75 && Math.hypot(o.x - x, o.y - y) > mn * 0.02).slice(-5);
      near.forEach((o, i) => this.links.push({ a: o, b: n, t, life: 0.8 + 0.5 * e.v, w: i === near.length - 1 ? 1 : 0.55 }));
      if (mel) {
        if (this.lastMel && t - this.lastMel.t < 2.5 && !near.includes(this.lastMel)) this.links.push({ a: this.lastMel, b: n, t, life: 1.5, w: 1 });
        if (this.lastMel) this._tag(this.lastMel, n, t);
        this.lastMel = n;
      } else {
        const o = near.filter((q) => q.m !== e.m && Math.abs(q.m - e.m) <= 12).pop();
        if (o && e.v > 0.2) this._tag(o, n, t);
      }
      this.nodes.push(n); if (this.nodes.length > MAX) this.nodes.shift();
    }
    _tag(a, b, t) {
      const d = Math.abs(a.m - b.m); if (!d || d > 12) return;
      const mn = Math.min(this.W, this.H), fs = this._fs(), x = (a.x + b.x) / 2 + mn * 0.012, y = (a.y + b.y) / 2 + fs * 1.9;
      const live = this.tags.filter((q) => t - q.t < q.life);
      if (live.length >= 5) return;
      const wd = fs * 6, ht = fs * 3.2; // 重なる文字は出さない
      if (x + wd > this.W || live.some((q) => Math.abs(q.x - x) < wd && Math.abs(q.y - y) < ht)) return;
      if (this.nodes.concat(b).some((n) => t - n.t < 0.8 && n.x > x - n.r && n.x < x + wd * 0.8 && Math.abs(n.y - y) < ht * 0.5)) return;
      this.tags.push({ x, y, t, life: 1.35, i: INTERVAL[d] });
    }
    _fs() { return Math.max(Math.min(this.W, this.H) * 0.0145, 10 * (this.fixed ? 1 : this.W / Math.max(1, this.cv.clientWidth))); }

    /* 「おまかせ」は曲の場面ごとに映像を替える */
    draw(t, dt, real = dt) { // real は一時停止中も進む時間。色替えと場面転換に使う
      this.real = real;
      const auto = { intro: 'liquid', A: 'solid', B: 'shapes', "A'": ['track', 'curve', 'line'][(this.seed || 0) % 3], "B'": 'shapes', C: 'net', "C'": 'net', D: 'liquid', "D'": 'liquid', inter: 'both', outro: 'both', end: 'both' };
      const now = this.mode === 'auto' ? auto[this.sec] || 'liquid' : this.mode;
      if (this.shown && now !== this.shown && !this.calm.matches) {
        const s = document.createElement('canvas'); s.width = this.W; s.height = this.H; s.getContext('2d').drawImage(this.cv, 0, 0);
        this.wipe = { s, k: 0, x: this.W * (0.3 + 0.4 * Math.random()), y: this.H * (0.3 + 0.4 * Math.random()) };
      }
      this.shown = now;
      this._scene(now, t, dt);
      if (this.wipe) { // 前の場面に、ゆがんだ丸い穴が開いて次が現れる
        const w = this.wipe, { c } = this; w.k += real / 1.1;
        if (w.k >= 1) { this.wipe = null; return; }
        const e = w.k < 0.5 ? 8 * w.k ** 4 : 1 - Math.pow(-2 * w.k + 2, 4) / 2, R = e * Math.hypot(this.W, this.H) * 0.95;
        c.save(); c.beginPath(); c.rect(0, 0, this.W, this.H);
        for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2, r = R * (1 + 0.13 * Math.sin(a * 3 + w.k * 4) + 0.07 * Math.sin(a * 5 - w.k * 6)); c[i ? 'lineTo' : 'moveTo'](w.x + Math.cos(a) * r, w.y + Math.sin(a) * r); }
        c.closePath(); c.clip('evenodd'); c.drawImage(w.s, 0, 0); c.restore();
      }
    }
    _scene(mode, t, dt) {
      const { c, W, H } = this, mn = Math.min(W, H), calm = this.calm.matches;
      const to = PAPERS[this.paper], k = 1 - Math.exp(-this.real * 3.5);
      for (const n of ['bg', 'ink', 'cool', 'warm']) for (let i = 0; i < 3; i++) this.col[n][i] += (to[n][i] - this.col[n][i]) * k;
      const ink = this.col.ink.map(Math.round).join(',');

      this.nodes = this.nodes.filter((n) => t - n.t < n.life && t >= n.t - 0.1);
      this.links = this.links.filter((l) => t - l.t < l.life);
      this.tags = this.tags.filter((l) => t - l.t < l.life);
      if (!calm) for (const n of this.nodes) { n.x += n.dx * dt * 3; n.y += n.dy * dt * 3; }

      if (mode === 'liquid' || mode === 'solid' || mode === 'shapes' || mode === 'track' || mode === 'curve' || mode === 'line') return this.motion.draw(mode, t, dt);

      const { gl, u } = this;
      if (gl && mode !== 'net') {
        if (this.g.width !== W || this.g.height !== H) { this.g.width = W; this.g.height = H; }
        gl.useProgram(this.prog);
        let N = 0;
        for (const n of this.nodes) {
          const a = t - n.t, env = (1 - Math.exp(-a * 16)) * Math.pow(Math.max(0, 1 - a / n.life), 1.5);
          this.P.set([n.x / mn, n.y / mn, (n.role === 'bass' ? 0.17 : n.role === 'melody' ? 0.115 : 0.09) * (0.85 + 0.12 * a), env * (0.5 + 1.1 * n.v)], N * 4);
          this.Q.set([n.role === 'melody' ? 0.35 + 0.65 * n.light : 0.75 * n.light, 0], N * 2); N++;
        }
        gl.viewport(0, 0, W, H);
        gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uTime, t % 1000); gl.uniform1f(u.uWarp, calm ? 0.004 : 0.013); gl.uniform1i(u.uN, N);
        gl.uniform4fv(u.uP, this.P); gl.uniform2fv(u.uQ, this.Q);
        for (const [n, v] of [['uBg', 'bg'], ['uInk', 'ink'], ['uCool', 'cool'], ['uWarm', 'warm']]) gl.uniform3f(u[n], ...this.col[v].map((x) => x / 255));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        c.drawImage(this.g, 0, 0);
      } else { c.fillStyle = `rgb(${this.col.bg.map(Math.round).join(',')})`; c.fillRect(0, 0, W, H); }

      const net = mode !== 'blob', lw = Math.max(1, mn * 0.0012);
      if (net) {
        c.lineWidth = lw;
        for (const l of this.links) {
          const a = t - l.t, g = calm ? 1 : 1 - Math.pow(1 - Math.min(1, a / 0.16), 3), al = Math.pow(1 - a / l.life, 1.3) * 0.72 * l.w;
          const ang = Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x), dist = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
          const s = l.a.r, e = Math.max(s, (dist - l.b.r) * g);
          c.strokeStyle = `rgba(${ink},${al.toFixed(3)})`; c.beginPath();
          c.moveTo(l.a.x + Math.cos(ang) * s, l.a.y + Math.sin(ang) * s); c.lineTo(l.a.x + Math.cos(ang) * e, l.a.y + Math.sin(ang) * e); c.stroke();
        }
      }
      for (const n of this.nodes) {
        const a = t - n.t, al = Math.pow(1 - a / n.life, 1.2) * (net ? 0.95 : 0.4);
        if (a < 0) continue;
        c.strokeStyle = `rgba(${ink},${al.toFixed(3)})`; c.lineWidth = lw * (1 + 0.7 * Math.exp(-a * 5));
        // 弦のように輪郭が震える
        const sh = calm ? 0 : 0.17 * n.v * Math.exp(-a * 3.2), R = n.r * (1 - 0.35 * Math.exp(-a * 22));
        c.beginPath();
        for (let i = 0; i <= 48; i++) {
          const th = (i / 48) * Math.PI * 2, q = R * (1 + sh * Math.sin(3 * th + n.s) * Math.cos(a * 26) + sh * 0.6 * Math.sin(5 * th - n.s) * Math.cos(a * 37));
          c.lineTo(n.x + Math.cos(th) * q, n.y + Math.sin(th) * q);
        }
        c.closePath(); c.stroke();
      }
      if (this.labels && net) {
        const fs = this._fs(); c.textBaseline = 'middle';
        for (const l of this.tags) {
          const a = t - l.t, al = Math.min(1, a / 0.12) * Math.min(1, (l.life - a) / 0.5) * 0.88;
          c.fillStyle = `rgba(${ink},${al.toFixed(3)})`;
          c.font = `600 ${fs}px "Helvetica Neue","Hiragino Sans","Yu Gothic UI","Noto Sans JP",sans-serif`;
          c.fillText(l.i[0], l.x, l.y - fs * 0.75);
          c.fillText(l.i[1], l.x, l.y + fs * 0.75);
        }
      }
    }
  }
  root.Visual = Visual; root.INTERVAL = INTERVAL; root.PAPERS = PAPERS;
})(self);
