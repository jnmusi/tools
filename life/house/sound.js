/* 聲音：海浪（房間裡很小聲、陽台上大一點）與唱片。都是程式合成的，沒有音檔 */
const {makePlayer} = await import('./record.js' + new URL(import.meta.url).search);

/** busy()：現在有沒有別的聲音要讓 */
export function makeSound(H, busy) {
  const st = H.st;
  const AU = {ctx: null, on: true, rec: false};
  let noise = null,
    next = 0;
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
    /* 兩波之間只剩很淡的一點沙沙聲 */
    noise = buf;
    next = c.currentTime + 0.6;
    const s = c.createBufferSource(),
      h = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = buf;
    s.loop = true;
    s.loopEnd = 8.5;
    h.type = 'highpass';
    h.frequency.value = 700;
    g.gain.value = 0.028;
    s.connect(h);
    h.connect(g);
    g.connect(AU.lp);
    s.start();
    AU.mus = c.createGain();
    AU.mus.gain.value = 0;
    AU.mus.connect(AU.m);
    AU.player = makePlayer(c, AU.mus);
    mix();
  }
  /* 一波：遠遠推過來 → 碎在沙上 → 慢慢退回去。沒有低頻，不會轟轟響 */
  function wave(t) {
    const c = AU.ctx,
      big = 0.55 + Math.random() * 0.45,
      up = 2.6 + Math.random() * 1.2,
      down = 4.2 + Math.random() * 2.2;
    const s = c.createBufferSource(),
      hp = c.createBiquadFilter(),
      lp = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = noise;
    s.loop = true;
    s.loopEnd = 8.5;
    hp.type = 'highpass';
    hp.frequency.value = 420;
    lp.type = 'lowpass';
    lp.Q.value = 0.2;
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.exponentialRampToValueAtTime(2600 + 900 * big, t + up);
    lp.frequency.exponentialRampToValueAtTime(900, t + up + down);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16 * big, t + up * 0.7);
    g.gain.linearRampToValueAtTime(0.46 * big, t + up);
    g.gain.setTargetAtTime(0.0001, t + up + 0.12, down / 3.4);
    s.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    if (c.createStereoPanner) {
      const side = c.createStereoPanner();
      side.pan.value = (Math.random() - 0.5) * 0.9;
      g.connect(side);
      side.connect(AU.lp);
    } else g.connect(AU.lp);
    s.start(t, Math.random() * 7);
    s.stop(t + up + down + 2.5);
  }
  /* 先排好後面三秒的浪，兩波相隔 7.5 到 13 秒 */
  function sea() {
    if (!AU.ctx || AU.ctx.state !== 'running' || !AU.on) return;
    const now = AU.ctx.currentTime;
    if (next < now) next = now + 0.2;
    while (next < now + 3) {
      wave(next);
      next += 7.5 + Math.random() * 5.5;
    }
  }
  function mix() {
    if (!AU.ctx) return;
    const t = AU.ctx.currentTime,
      out = st.y > 2.1,
      near = H.door ? H.door.t : 0;
    AU.sea.gain.setTargetAtTime(AU.on && !hush && H.shown ? (out ? 0.36 : 0.1 + 0.1 * near) : 0, t, hush ? 0.12 : 0.7);
    AU.lp.frequency.setTargetAtTime(out ? 3200 : 420 + 900 * near, t, 0.6);
    AU.mus.gain.setTargetAtTime(AU.on && AU.rec && !hush && H.shown ? (out ? 0.14 : 0.42) : 0, t, hush ? 0.12 : 0.5);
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
    sea();
    if (AU.player && AU.rec && AU.on && !hush && H.shown) AU.player.tick();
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
      mix();
      if (AU.player) AU.rec ? AU.player.play() : AU.player.pause();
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
