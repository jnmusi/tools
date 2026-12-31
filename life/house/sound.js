/* 聲音：海浪（房間裡很小聲、陽台上大一點）與唱片。都是程式合成的，沒有音檔 */
/** busy()：現在有沒有別的聲音要讓 */
export function makeSound(H, busy) {
  const st = H.st;
  const AU = {ctx: null, on: true, rec: false};
  let hush = false; // 有別的聲音要出來（鬧鐘、伸展語音）：先讓路
  try {
    AU.on = localStorage.getItem('life-house-sound') !== '0';
  } catch {
    /* 讀不到就照預設開著 */
  }
  function start() {
    if (AU.ctx || !AU.on) return;
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = (AU.ctx = new A()),
      sr = c.sampleRate,
      N = sr * 9,
      buf = c.createBuffer(2, N, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0,
        b1 = 0,
        b2 = 0;
      for (let i = 0; i < N; i++) {
        const x = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + x * 0.099046;
        b1 = 0.963 * b1 + x * 0.2965164;
        b2 = 0.57 * b2 + x * 1.0526913;
        d[i] = (b0 + b1 + b2 + x * 0.1848) * 0.16;
      }
      const F = (sr * 0.5) | 0;
      for (let i = 0; i < F; i++) {
        const k = i / F;
        d[i] = d[i] * k + d[N - F + i] * (1 - k);
      }
    }
    AU.m = c.createGain();
    AU.m.gain.value = 1;
    AU.m.connect(c.destination);
    AU.lp = c.createBiquadFilter();
    AU.lp.type = 'lowpass';
    AU.lp.frequency.value = 420;
    AU.sea = c.createGain();
    AU.sea.gain.value = 0;
    AU.lp.connect(AU.sea);
    AU.sea.connect(AU.m);
    for (const [f, per, dp, off, rate] of [
      [900, 8.7, 0.5, 0, 1],
      [1900, 11.3, 0.42, 3.1, 1.13],
      [320, 14.9, 0.5, 5.7, 0.8],
    ]) {
      const s = c.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.loopEnd = 8.5;
      s.playbackRate.value = rate;
      const bp = c.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.value = f * 1.6;
      const g = c.createGain();
      g.gain.value = 0.5;
      const o = c.createOscillator(),
        og = c.createGain();
      o.frequency.value = 1 / per;
      og.gain.value = dp * 0.9;
      o.connect(og);
      og.connect(g.gain);
      s.connect(bp);
      bp.connect(g);
      g.connect(AU.lp);
      s.start(0, off);
      o.start();
    }
    AU.mus = c.createGain();
    AU.mus.gain.value = 0;
    const dl = c.createDelay(1.2),
      fb = c.createGain(),
      wt = c.createGain();
    dl.delayTime.value = 0.42;
    fb.gain.value = 0.38;
    wt.gain.value = 0.3;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2300;
    AU.bus = c.createGain();
    AU.bus.connect(tone);
    tone.connect(AU.mus);
    tone.connect(dl);
    dl.connect(fb);
    fb.connect(dl);
    dl.connect(wt);
    wt.connect(AU.mus);
    AU.mus.connect(AU.m);
    {
      const cr = c.createBuffer(1, sr * 6, sr),
        d = cr.getChannelData(0);
      for (let i = 0; i < 70; i++) {
        const p = (Math.random() * (d.length - 400)) | 0,
          a = 0.05 + Math.random() * 0.16;
        for (let j = 0; j < 60; j++) d[p + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / 9);
      }
      const s = c.createBufferSource();
      s.buffer = cr;
      s.loop = true;
      const g = c.createGain();
      g.gain.value = 0.5;
      s.connect(g);
      g.connect(AU.mus);
      s.start();
    }
    mix();
  }
  function mix() {
    if (!AU.ctx) return;
    const t = AU.ctx.currentTime,
      out = st.y > 2.1,
      near = H.door ? H.door.t : 0;
    AU.sea.gain.setTargetAtTime(AU.on && !hush && H.shown ? (out ? 0.34 : 0.05 + 0.08 * near) : 0, t, hush ? 0.12 : 0.7);
    AU.lp.frequency.setTargetAtTime(out ? 3200 : 420 + 900 * near, t, 0.6);
    AU.mus.gain.setTargetAtTime(AU.on && AU.rec && !hush && H.shown ? (out ? 0.14 : 0.42) : 0, t, hush ? 0.12 : 0.5);
  }
  const note = (f, t, v, len) => {
    const c = AU.ctx,
      g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    g.connect(AU.bus);
    [
      [1, 1],
      [2, 0.3],
      [3, 0.1],
      [4.02, 0.04],
    ].forEach(([m, a]) => {
      const o = c.createOscillator(),
        h = c.createGain();
      o.type = 'sine';
      o.frequency.value = f * m;
      h.gain.value = a;
      o.connect(h);
      h.connect(g);
      o.start(t);
      o.stop(t + len + 0.05);
    });
  };
  const mf = n => 440 * Math.pow(2, (n - 69) / 12),
    CH = [
      [48, 55, 64, 71, 74],
      [45, 52, 60, 67, 71],
      [41, 48, 57, 64, 67],
      [43, 50, 57, 60, 64],
      [40, 47, 55, 62, 66],
      [45, 52, 60, 64, 67],
      [50, 57, 60, 65, 69],
      [43, 50, 59, 65, 69],
    ],
    SC = [72, 74, 76, 79, 81, 84, 83];
  let bar = 0,
    nextBar = 0,
    last_ = 3;
  function music() {
    if (!AU.ctx || !AU.rec || !AU.on || hush || !H.shown) return;
    const c = AU.ctx;
    if (nextBar < c.currentTime) nextBar = c.currentTime + 0.1;
    while (nextBar < c.currentTime + 2.5) {
      const h = CH[bar % 8],
        B4 = 0.92;
      h.forEach((n, i) => note(mf(n), nextBar + (i < 2 ? 0 : i * 0.045 + (bar % 2 ? B4 : 0)), i < 1 ? 0.2 : 0.1, 4.6));
      const nn = bar % 4 === 3 ? 2 : 3 + ((Math.random() * 2) | 0);
      let tt = nextBar + B4 * (Math.random() < 0.5 ? 1 : 0.5);
      for (let i = 0; i < nn; i++) {
        last_ = Math.max(0, Math.min(6, last_ + [-2, -1, -1, 1, 1, 2][(Math.random() * 6) | 0]));
        note(mf(SC[last_]), tt + Math.random() * 0.02, 0.085 + Math.random() * 0.05, 3.2);
        tt += B4 * [0.5, 1, 1, 1.5][(Math.random() * 4) | 0];
        if (tt > nextBar + 3.6) break;
      }
      nextBar += B4 * 4;
      bar++;
    }
  }

  /* 碰過畫面才開始出聲（瀏覽器的規定）；離開首頁或分頁藏起來就整個停下 */
  const wake = () => {
    if (!H.shown || document.hidden) return;
    start();
    if (AU.ctx && AU.ctx.state === 'suspended') AU.ctx.resume();
  };
  addEventListener('pointerup', wake);
  let sleep = 0;
  const rest = () => {
    clearTimeout(sleep);
    if (!AU.ctx) return;
    if (document.hidden) AU.ctx.suspend();
    else if (H.shown) AU.ctx.resume();
    else sleep = setTimeout(() => AU.ctx.suspend(), 2500); // 等聲音淡掉
    mix();
  };
  document.addEventListener('visibilitychange', rest);
  setInterval(() => {
    const h = !!busy();
    if (h !== hush) {
      hush = h;
      mix();
    }
    music();
  }, 500);
  let was = '';
  return {
    get on() {
      return AU.on;
    },
    get playing() {
      return AU.rec && AU.on;
    },
    get state() {
      return {running: !!AU.ctx && AU.ctx.state === 'running', hush, level: AU.ctx ? AU.sea.gain.value : 0};
    },
    toggle() {
      AU.on = !AU.on;
      try {
        localStorage.setItem('life-house-sound', AU.on ? '1' : '0');
      } catch {
        /* 這次有效就好 */
      }
      start();
      mix();
    },
    record() {
      AU.rec = !AU.rec;
      if (AU.rec) AU.on = true;
      start();
      nextBar = 0;
      mix();
      music();
    },
    rest,
    /* 走到陽台、門開了：聲音跟著變 */
    step() {
      const k = [st.y > 2.1, H.door && H.door.t > 0.5].join();
      if (k !== was) {
        was = k;
        mix();
      }
    },
  };
}
