/* 聲音：海浪（房間裡很小聲、陽台上大一點）、很遠的鯨魚與海豚，都是程式合成的，沒有音檔；唱片機是網路電台（radio.js） */
const {makeRadio} = await import('./radio.js' + new URL(import.meta.url).search);
const RADIO = {room: 0.4, balcony: 0.16, page: 0.4}; // 電台的音量

/** busy()：現在有沒有別的聲音要讓；onRadio(狀態, 停下的原因) */
export function makeSound(H, busy, onRadio) {
  const st = H.st;
  const AU = {ctx: null, on: true, calls: 0};
  let noise = null,
    next = 0;
  let hush = false; // 有別的聲音要出來（鬧鐘、伸展語音）：先讓路
  try {
    AU.on = localStorage.getItem('life-house-sound') !== '0';
  } catch {
    /* 讀不到就照預設開著 */
  }
  const radio = makeRadio(onRadio, () => (hush ? 0 : !H.shown ? RADIO.page : st.y > 2.1 ? RADIO.balcony : RADIO.room));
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
  /* 很遠的鯨魚或海豚：幾乎只剩回音，隔很久才一次 */
  function farAway() {
    const c = AU.ctx,
      n = (c.sampleRate * 4.5) | 0,
      echo = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = echo.getChannelData(ch);
      let y = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        y += (Math.random() * 2 - 1 - y) * (0.5 - 0.38 * k);
        d[i] = y * Math.pow(1 - k, 2.6) * Math.min(1, i / (c.sampleRate * 0.05));
      }
    }
    const room = c.createConvolver(),
      dry = c.createGain(),
      lp = c.createBiquadFilter();
    AU.far = c.createGain();
    AU.far.gain.value = 0;
    AU.farIn = c.createGain();
    room.buffer = echo;
    dry.gain.value = 0.1;
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    AU.farIn.connect(room);
    AU.farIn.connect(dry);
    room.connect(lp);
    dry.connect(lp);
    lp.connect(AU.far);
    AU.far.connect(AU.m);
  }
  /* 一聲：音高照 points 滑過去，帶一點抖 */
  function tone(t, len, points, loud, [rate, depth]) {
    const c = AU.ctx,
      o = c.createOscillator(),
      over = c.createOscillator(),
      overGain = c.createGain(),
      g = c.createGain(),
      shake = c.createOscillator(),
      shakeGain = c.createGain();
    overGain.gain.value = 0.16;
    points.forEach(([p, f], i) => {
      const how = i ? 'exponentialRampToValueAtTime' : 'setValueAtTime';
      o.frequency[how](f, t + p * len);
      over.frequency[how](f * 2, t + p * len);
    });
    shake.frequency.value = rate;
    shakeGain.gain.value = depth;
    shake.connect(shakeGain);
    shakeGain.connect(o.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + len * 0.35);
    g.gain.linearRampToValueAtTime(loud * 0.7, t + len * 0.7);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g);
    over.connect(overGain);
    overGain.connect(g);
    g.connect(AU.farIn);
    for (const x of [o, over, shake]) {
      x.start(t);
      x.stop(t + len + 0.1);
    }
  }
  function call() {
    if (!AU.far) farAway();
    mix();
    AU.calls++;
    const t = AU.ctx.currentTime + 0.15;
    if (Math.random() < 0.6) {
      const b = 300 + Math.random() * 90; // 鯨魚：低、長
      tone(t, 3.4, [[0, b], [0.4, b * 1.42], [1, b * 0.92]], 0.085, [3.1, 5]);
      tone(t + 4.6, 2.6, [[0, b * 1.25], [0.6, b * 1.75], [1, b * 1.5]], 0.062, [3.8, 6]);
      if (Math.random() < 0.6) tone(t + 8.6, 3.8, [[0, b * 1.1], [1, b * 0.72]], 0.07, [2.6, 4]);
      return;
    }
    const n = 3 + ((Math.random() * 2) | 0); // 海豚：短短幾聲
    for (let i = 0, x = t; i < n; i++) {
      const f = 1500 + Math.random() * 700;
      tone(x, 0.42 + Math.random() * 0.3, [[0, f], [0.5, f * 1.55], [1, f * (Math.random() < 0.5 ? 1.2 : 1.9)]], 0.075, [9, 14]);
      x += 0.7 + Math.random() * 1.1;
    }
  }
  /* 下一聲還有幾秒：白天 95～225、夜裡 32～70；只算真的聽得到海的時間 */
  const gap = () => (H.mode === 2 ? 32 + Math.random() * 38 : 95 + Math.random() * 130);
  let left = 40 + Math.random() * 50,
    leftMode = -1;
  function distant(sec) {
    if (H.mode !== leftMode) {
      leftMode = H.mode;
      if (H.mode === 2) left = Math.min(left, 18);
    }
    left -= sec;
    if (left > 0) return;
    call();
    left = gap();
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
    radio.mix();
    if (!AU.ctx) return;
    const t = AU.ctx.currentTime,
      out = st.y > 2.1,
      near = H.door ? H.door.t : 0;
    AU.sea.gain.setTargetAtTime(AU.on && !hush && H.shown ? (out ? 0.36 : 0.1 + 0.1 * near) : 0, t, hush ? 0.12 : 0.7);
    AU.lp.frequency.setTargetAtTime(out ? 3200 : 420 + 900 * near, t, 0.6);
    if (AU.far) AU.far.gain.setTargetAtTime(AU.on && !hush && H.shown ? (out ? 0.115 : 0.05 + 0.03 * near) : 0, t, hush ? 0.12 : 0.6);
  }
  /* 碰過畫面才開始出聲（瀏覽器的規定）；離開首頁或分頁藏起來，海就整個停下。電台像收音機，照常播 */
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
    if (radio.state !== 'off' && window.LIFE && LIFE.track && LIFE.track.live()) radio.stop(); // 午休開始就斷線，不在背後白用流量
    if (h !== hush) {
      hush = h;
      mix();
    }
    sea();
    if (AU.ctx && AU.ctx.state === 'running' && AU.on && !hush && H.shown && !document.hidden) distant(0.5);
  }, 500);
  let was = '';
  return {
    get on() {
      return AU.on;
    },
    get playing() {
      return radio.state !== 'off';
    },
    get state() {
      return {running: !!AU.ctx && AU.ctx.state === 'running', hush, level: AU.ctx ? AU.sea.gain.value : 0, calls: AU.calls, radio: radio.state, volume: radio.volume};
    },
    toggle() {
      AU.on = !AU.on;
      if (!AU.on) radio.stop(); // 關掉聲音＝電台也停、也斷線
      try {
        localStorage.setItem('life-house-sound', AU.on ? '1' : '0');
      } catch {
        /* 這次有效就好 */
      }
      start();
      mix();
    },
    record() {
      if (radio.state === 'off') AU.on = true;
      radio.toggle();
      start();
      mix();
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
