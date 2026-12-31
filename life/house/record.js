/* 唱片機放的音樂。現在是程式即時合成的慢板；要換成真的音樂，換掉這個檔就好，別的地方不用改。
   約定：makePlayer(ctx, out) 回傳 { play(), pause(), tick() }。聲音都接到 out，音量、淡入淡出、讓路由 sound.js 管；tick() 每半秒叫一次 */
export function makePlayer(c, out) {
  const bus = c.createGain();
  const dl = c.createDelay(1.2),
    fb = c.createGain(),
    wt = c.createGain();
  dl.delayTime.value = 0.42;
  fb.gain.value = 0.38;
  wt.gain.value = 0.3;
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2300;

  bus.connect(tone);
  tone.connect(out);
  tone.connect(dl);
  dl.connect(fb);
  fb.connect(dl);
  dl.connect(wt);
  wt.connect(out);
  {
    const cr = c.createBuffer(1, c.sampleRate * 6, c.sampleRate),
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
    g.connect(out);
    s.start();
  }
  const note = (f, t, v, len) => {
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    g.connect(bus);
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
  let on = false;
  function tick() {
    if (!on) return;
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
  return {
    play() {
      on = true;
      nextBar = 0;
      tick();
    },
    pause() {
      on = false;
    },
    tick,
  };
}
