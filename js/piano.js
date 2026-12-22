/* ピアノ: 弦の倍音を足し合わせて 1 音ずつ波形を合成し、Web Audio で鳴らす。「実録音グランド」だけは録音素材(samples/)を使う。 */
(function (root) {
  'use strict';

  /* 音色ごとの鳴らし方。波形そのものの違いは renderNote の中にある。
     base/vel: 弱音の明るさ/強打で開く量、wet: 残響、shelf: 高域、detune: 1 音ごとの音程の揺れ(cent)、trem: 左右の揺れ */
  const TONES = {
    felt: { name: 'フェルト', base: 420, vel: 3800, wet: 0.42, shelf: -3, level: 1 },
    grand: { name: 'グランド', base: 900, vel: 13000, wet: 0.36, shelf: 0.5, level: 1 },
    upright: { name: '古いアップライト', base: 700, vel: 5200, wet: 0.24, shelf: -5, level: 1, detune: 5 },
    epiano: { name: 'エレピ', base: 700, vel: 6500, wet: 0.3, shelf: -1, level: 0.85, trem: 0.32 },
    glass: { name: '硝子', base: 2200, vel: 6000, wet: 0.62, shelf: -1, level: 0.72 },
    salamander: { name: '実録音グランド', base: 1800, vel: 18000, wet: 0.3, shelf: 2.5, level: 1.5, sampled: true },
  };

  // Worker へ文字列として渡すので、外の変数を参照しないこと。
  function renderNote(midi, sr, tone) {
    if (tone === 'epiano' || tone === 'glass') return renderBar(midi, sr, tone);
    const T = {
      felt: { cut: 430, trk: 0.85, slope: 1.1, max: 40, top: 9000, slow: 0.62, fast: 2.6, c0: 0.25, c1: 0.55, noise: 0.42, nf: 520, thump: 1, at: 1 },
      grand: { cut: 1500, trk: 1.5, slope: 0.92, max: 64, top: 14000, slow: 0.5, fast: 2.1, c0: 0.12, c1: 0.4, noise: 0.3, nf: 1500, thump: 0.7, at: 0.45, third: 0.24 },
      upright: { cut: 900, trk: 1.1, slope: 0.95, max: 48, top: 10000, slow: 0.95, fast: 3.4, c0: 2.2, c1: 3.2, noise: 0.6, nf: 900, thump: 1.7, at: 0.6, third: 0.3 },
    }[tone || 'felt'];
    const f0 = 440 * Math.pow(2, (midi - 69) / 12);
    const dur = Math.min(8, Math.max(2.6, 9.5 - (midi - 30) * 0.105));
    const N = Math.floor(dur * sr);
    const L = new Float32Array(N), R = new Float32Array(N);
    let s = midi * 7919 + 17;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

    // 弦の硬さで倍音がわずかに上へずれる
    const inh = Math.exp(0.0926 * midi - 13.64) + Math.exp(-0.0847 * midi - 5.82);
    const cut = T.cut + f0 * T.trk;                         // フェルトの柔らかさ
    const s0 = 6.9 / (15 * Math.pow(2, -(midi - 36) / 17)); // 基音の減衰
    const hit = 0.118;
    for (let n = 1; n <= T.max; n++) {
      const f = (n * f0 * Math.sqrt(1 + inh * n * n)) / Math.sqrt(1 + inh);
      if (f > T.top || f > sr * 0.45) break;
      let a = (Math.abs(Math.sin(n * Math.PI * hit)) / Math.sin(Math.PI * hit)) / Math.pow(n, T.slope);
      a *= Math.exp(-Math.max(0, f - f0) / cut) * (0.78 + 0.44 * rnd());
      a *= 1 / (1 + Math.pow(105 / f, 2));                // 響板は低すぎる音を出せない
      if (a < 2e-5) continue;
      const damp = s0 + 0.16 * (n - 1) + f * f * 3.2e-7;
      const pan = (rnd() - 0.5) * 0.5;
      // 1 本は速く、もう 1 本はゆっくり減衰し、わずかな音程差でうなる
      const cents = T.c0 + T.c1 * rnd();
      for (let k = 0; k < (T.third ? 3 : 2); k++) {
        const w = (2 * Math.PI * f * Math.pow(2, ((k === 2 ? cents * 0.3 : k ? cents : -cents) / 1200))) / sr;
        const d = Math.exp(-(k ? damp * T.slow * (k === 2 ? 1.5 : 1) : damp * T.fast) / sr);
        const g = a * (k === 2 ? T.third : k ? 0.42 : 0.58), p = k === 2 ? 0 : k ? -pan : pan;
        const gl = g * (1 - p), gr = g * (1 + p);
        const c = Math.cos(w) * d, q = Math.sin(w) * d, ph = rnd() * 0.6;
        let x = Math.cos(ph), y = Math.sin(ph);
        for (let i = 0; i < N; i++) {
          L[i] += y * gl; R[i] += y * gr;
          const t = x * c - y * q; y = x * q + y * c; x = t;
        }
      }
    }
    // 打鍵: こもったノイズと胴鳴り
    let l1 = 0, l2 = 0; const kn = Math.floor(0.12 * sr), kc = 1 - Math.exp((-2 * Math.PI * T.nf) / sr);
    for (let i = 0; i < kn; i++) {
      const e = Math.exp(-i / (0.016 * sr));
      l1 += kc * ((rnd() * 2 - 1) - l1); l2 += kc * (l1 - l2);
      const th = Math.sin((2 * Math.PI * 96 * i) / sr) * 0.035 + Math.sin((2 * Math.PI * 171 * i) / sr) * 0.022;
      const z = (l2 * T.noise + th * T.thump) * e; L[i] += z; R[i] += z * 0.92;
    }
    // 立ち上がりと末尾を整え、音量を揃える
    const at = Math.floor(T.at * (0.0025 + 0.004 * Math.max(0, (72 - midi) / 40)) * sr), fo = Math.floor(0.5 * sr);
    let e = 0; const m = Math.floor(0.4 * sr);
    for (let i = 0; i < N; i++) {
      let g = i < at ? 0.5 - 0.5 * Math.cos((Math.PI * i) / at) : 1;
      if (i > N - fo) g *= (N - i) / fo;
      L[i] *= g; R[i] *= g;
      if (i < m) e += L[i] * L[i] + R[i] * R[i];
    }
    const norm = (0.16 * Math.pow(2, -(midi - 60) / 60)) / Math.sqrt(e / (2 * m) + 1e-12);
    for (let i = 0; i < N; i++) { L[i] *= norm; R[i] *= norm; }
    return { L, R };
  }

  /* エレピ(音叉のような金属片)と硝子(自由に震える棒)。弦と違い、倍音が整数倍に並ばない */
  function renderBar(midi, sr, tone) {
    const f0 = 440 * Math.pow(2, (midi - 69) / 12), ep = tone === 'epiano';
    const N = Math.floor((ep ? 6.5 : 7) * Math.pow(2, -Math.max(0, midi - 48) / 48) * sr);
    const L = new Float32Array(N), R = new Float32Array(N), w = (2 * Math.PI * f0) / sr;
    const low = Math.max(0, Math.min(1, (72 - midi) / 36));
    // [倍率, 強さ, 減衰(1/秒), 左右のうなり(cent)]
    const P = ep
      ? [[1, 1, 0.75, 0.5], [2, 0.2 + 0.16 * low, 1.7, 0.4], [3, 0.07 + 0.09 * low, 2.6, 0.4], [4, 0.05 * low, 3.6, 0.4], [7.02, 0.09, 9, 1], [14.3, 0.03, 22, 1]]
      : [[1, 1, 0.8, 2.2], [2.003, 0.2 + 0.3 * low, 1.3, 2], [2.756, 0.16, 3.2, 1.5], [5.404, 0.07, 6.5, 1], [8.93, 0.025, 13, 1]];
    for (const [m, a0, d, c] of P) {
      if (f0 * m > 13000) continue;
      const a = a0 / (1 + Math.pow(70 / (f0 * m), 2)); // 低すぎる音のこもりを抑える
      const k = d * (0.7 + f0 / 900), wl = w * m * Math.pow(2, -c / 1200), wr = w * m * Math.pow(2, c / 1200);
      for (let i = 0; i < N; i++) { const g = a * Math.exp((-k * i) / sr); L[i] += g * Math.sin(wl * i); R[i] += g * Math.sin(wr * i); }
    }
    const at = Math.floor((ep ? 0.003 : 0.005) * sr), fo = Math.floor(0.5 * sr), M = Math.floor(0.4 * sr); let e = 0;
    for (let i = 0; i < N; i++) {
      let g = i < at ? 0.5 - 0.5 * Math.cos((Math.PI * i) / at) : 1; if (i > N - fo) g *= (N - i) / fo;
      L[i] *= g; R[i] *= g; if (i < M) e += L[i] * L[i] + R[i] * R[i];
    }
    const norm = (0.16 * Math.pow(2, -(midi - 60) / 60)) / Math.sqrt(e / (2 * M) + 1e-12);
    for (let i = 0; i < N; i++) { L[i] *= norm; R[i] *= norm; }
    return { L, R };
  }

  /* 音の波形を Worker で用意する。Worker が使えなければその場で計算する。 */
  class Bank {
    constructor(sampleRate) {
      this.sr = sampleRate; this.buf = new Map(); this.wait = new Map();
      try {
        const src = renderNote.toString() + ';' + renderBar.toString() + ';onmessage=e=>{const d=e.data,r=renderNote(d.m,d.sr,d.tone);postMessage({key:d.key,L:r.L,R:r.R},[r.L.buffer,r.R.buffer])}';
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
        this.workers = Array.from({ length: n }, () => {
          const w = new Worker(url);
          w.onmessage = (e) => this._done(e.data);
          w.onerror = () => this._fallback();
          return w;
        });
      } catch (_) { this.workers = null; }
      this.next = 0;
    }
    _done({ key, L, R }) {
      const w = this.wait.get(key); if (!w) return;
      const b = new AudioBuffer({ numberOfChannels: 2, length: L.length, sampleRate: this.sr });
      b.copyToChannel(L, 0); b.copyToChannel(R, 1);
      this.buf.set(key, b); this.wait.delete(key); w.res(b);
    }
    _here(key) { const [tone, m] = key.split(':'); this._done({ key, ...renderNote(+m, this.sr, tone) }); }
    _fallback() {
      if (!this.workers) return;
      this.workers = null;
      [...this.wait.keys()].forEach((k) => this._here(k));
    }
    /* 録音素材は選ばれたときに初めて読み込む。script として読むので、ファイルを直接開いても動く */
    _samples() {
      return (this.samples ||= (async () => {
        if (!root.SALAMANDER) await new Promise((ok, ng) => {
          const s = document.createElement('script'); s.src = 'samples/salamander.js'; s.onload = ok;
          s.onerror = () => { s.remove(); ng(new Error('samples')); }; document.head.append(s);
        });
        const dec = new OfflineAudioContext(2, 1, this.sr), out = new Map();
        await Promise.all(Object.entries(root.SALAMANDER).map(async ([m, b64]) => {
          const b = await dec.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
          const L = b.getChannelData(0), R = b.getChannelData(b.numberOfChannels - 1); let pk = 0, on = 0, e = 0;
          for (let i = 0; i < this.sr && i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
          while (Math.max(Math.abs(L[on]), Math.abs(R[on])) < pk * 0.02) on++;
          const n = Math.floor(0.4 * this.sr); for (let i = on; i < on + n; i++) e += L[i] * L[i] + R[i] * R[i];
          // 音ごとの大きさを他の音色と同じ基準にそろえ、頭の無音を飛ばす
          out.set(+m, { buffer: b, offset: Math.max(0, on / this.sr - 0.003), gain: (0.16 * Math.pow(2, -(m - 60) / 60)) / Math.sqrt(e / (2 * n)) });
        }));
        return out;
      })().catch((e) => { this.samples = null; throw e; }));
    }
    async _sampled(m, key) {
      const all = await this._samples(); let near = 60;
      for (const k of all.keys()) if (Math.abs(k - m) < Math.abs(near - m)) near = k;
      const v = { ...all.get(near), rate: Math.pow(2, (m - near) / 12) }; this.buf.set(key, v); return v;
    }
    get(m, tone = 'felt') {
      const key = tone + ':' + m;
      if (this.buf.has(key)) return Promise.resolve(this.buf.get(key));
      if (TONES[tone].sampled) return this._sampled(m, key);
      if (this.wait.has(key)) return this.wait.get(key).p;
      let res; const p = new Promise((r) => (res = r));
      this.wait.set(key, { p, res });
      if (this.workers) this.workers[this.next++ % this.workers.length].postMessage({ key, m, tone, sr: this.sr });
      else setTimeout(() => this._here(key));
      return p;
    }
    at(m, tone) { return this.buf.get(tone + ':' + m); }
    load(piece, tone = 'felt', onProgress) {
      const need = [...new Set(piece.events.map((e) => e.m))]; let n = 0;
      return Promise.all(need.map((m) => this.get(m, tone).then(() => onProgress && onProgress(++n / need.length))));
    }
    /* 使わなくなった音色を捨てる */
    keep(tone) { for (const k of this.buf.keys()) if (!k.startsWith(tone + ':')) this.buf.delete(k); if (!TONES[tone].sampled) this.samples = null; }
  }

  function impulse(ctx) {
    const sr = ctx.sampleRate, N = Math.floor(sr * 3.6), b = ctx.createBuffer(2, N, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0, hp = 0;
      for (let i = 0; i < N; i++) {
        const t = i / sr, k = 0.42 * Math.exp(-t * 1.5) + 0.035; // 奥へ行くほど暗く
        lp += k * ((Math.random() * 2 - 1) - lp); hp += 0.02 * (lp - hp);
        d[i] = (lp - hp) * Math.exp(-t * 1.95) * Math.min(1, t / 0.022);
      }
    }
    return b;
  }

  function graph(ctx, out) {
    const bus = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), pre = ctx.createDelay(0.1);
    const rev = ctx.createConvolver(), tone = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), lim = ctx.createDynamicsCompressor(), master = ctx.createGain();
    rev.buffer = impulse(ctx); pre.delayTime.value = 0.018;
    dry.gain.value = 0.86; wet.gain.value = 0.42; master.gain.value = 1;
    tone.type = 'highshelf'; tone.frequency.value = 2600; tone.gain.value = -3;
    body.type = 'peaking'; body.frequency.value = 230; body.Q.value = 0.7; body.gain.value = 1.5;
    lim.threshold.value = -9; lim.ratio.value = 5; lim.attack.value = 0.006; lim.release.value = 0.28; lim.knee.value = 12;
    // エレピ用の左右の揺れ。普段は深さ 0
    const sway = ctx.createStereoPanner(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 3.4; depth.gain.value = 0; lfo.connect(depth); depth.connect(sway.pan); lfo.start();
    const setTone = (name) => {
      const T = TONES[name], t = ctx.currentTime;
      wet.gain.setTargetAtTime(T.wet, t, 0.05); tone.gain.setTargetAtTime(T.shelf, t, 0.05); depth.gain.setTargetAtTime(T.trem || 0, t, 0.05);
    };
    bus.connect(sway); sway.connect(body); body.connect(tone);
    tone.connect(dry); tone.connect(pre); pre.connect(rev); rev.connect(wet);
    // 最後に、突出したピークだけを丸めて音割れを防ぐ（上限 0.93）
    const trim = ctx.createGain(), soft = ctx.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 2048 - 1) * 2, a = Math.abs(x), k = 0.55;
      curve[i] = Math.sign(x) * (a < k ? a : k + 0.38 * Math.tanh((a - k) / 0.38));
    }
    soft.curve = curve; trim.gain.value = 0.5;
    dry.connect(lim); wet.connect(lim); lim.connect(trim); trim.connect(soft); soft.connect(master); master.connect(out);
    return { bus, master, setTone };
  }

  function play(ctx, g, sound, ev, when, tone = 'felt') {
    const T = TONES[tone];
    const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), amp = ctx.createGain(), pan = ctx.createStereoPanner();
    const { buffer, rate = 1, gain = 1, offset = 0 } = sound instanceof AudioBuffer ? { buffer: sound } : sound;
    src.buffer = buffer; src.playbackRate.value = rate;
    if (T.detune) src.detune.value = (Math.random() * 2 - 1) * T.detune;
    lp.type = 'lowpass'; lp.Q.value = 0.3;
    lp.frequency.value = Math.min(12000, T.base + 440 * Math.pow(2, (ev.m - 69) / 12) * 1.6 + ev.v * ev.v * T.vel);
    pan.pan.value = Math.max(-0.45, Math.min(0.45, (ev.m - 62) / 62));
    const lev = Math.pow(ev.v, 1.4) * (ev.m < 46 ? 1.3 : 1.75) * T.level * gain, end = when + Math.max(0.08, ev.off - ev.t);
    amp.gain.setValueAtTime(lev, when);
    amp.gain.setValueAtTime(lev, end);
    amp.gain.setTargetAtTime(0, end, ev.m < 48 ? 0.17 : 0.12);
    src.connect(lp); lp.connect(amp); amp.connect(pan); pan.connect(g.bus);
    src.start(when, offset); src.stop(end + 1.1);
    src.onended = () => pan.disconnect();
    return src;
  }

  root.Piano = { Bank, graph, play, renderNote, TONES };
})(typeof self !== 'undefined' ? self : globalThis);
