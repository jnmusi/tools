/* 時段與天氣的光：白天、傍晚、夜裡三套顏色，換的時候慢慢混過去；陰雨把天光、海色、沙灘都壓灰。這裡的藍是窗外的海，介面不用 */
const THREE = await import('../body3d/three.min.js' + new URL(import.meta.url).search),
  {ease} = await import('./walk.js' + new URL(import.meta.url).search);

/** 幾點是哪一段：0 白天、1 傍晚、2 夜裡（index.html 開場那一行用同一個規則） */
export const modeOf = h => (h >= 6 && h < 16 ? 0 : h >= 16 && h < 19 ? 1 : 2);
export const hex = h => new THREE.Color(h).convertSRGBToLinear();
/* 天氣 → 陰的程度、雨的大小 */
const WET = {clear: [0, 0], cloudy: [0.38, 0], overcast: [0.92, 0], fog: [1, 0], rain: [1, 0.75], storm: [1, 1]};
export function makeLight(H, first) {
  const {U} = H,
    EXPO = [1.42, 1.85, 1.95];
  const SKY = [
    {
      sun: [-2, 4.6, 3.55],
      hor: '#EDF8F8',
      sunCol: '#FFF8E6',
      sea: '#2F93B4',
      seaNear: '#74D6C8',
      sand: '#F1E8D6',
      land: '#7C927C',
      glow: '#FFF6DE',
      star: 0,
      lamp: 0,
      disc: 0.9994,
      sat: 1.0,
      lsat: 0.95,
      glit: 0.8,
      wb: [1.035, 1, 0.955],
      win: 1.0,
    },
    {
      sun: [-2.7, 6, 0.52],
      hor: '#E9C7A6',
      sunCol: '#FFE2A8',
      sea: '#4A6A8C',
      seaNear: '#7E9AA2',
      sand: '#C7AC98',
      land: '#585663',
      glow: '#F6A860',
      star: 0.0,
      lamp: 0.85,
      disc: 0.99975,
      sat: 0.94,
      lsat: 0.9,
      glit: 0.9,
      wb: [1.0, 1, 1.03],
      win: 0.8,
    },
    {
      sun: [-1.2, 5.3, 1.15],
      hor: '#303B4A',
      sunCol: '#F6F3E4',
      sea: '#111E2B',
      seaNear: '#1D3038',
      sand: '#3B3B38',
      land: '#10171C',
      glow: '#70828A',
      star: 1,
      lamp: 1,
      disc: 0.99972,
      sat: 0.95,
      lsat: 0.85,
      glit: 1.3,
      wb: [0.96, 1, 1.08],
      win: 0.1,
    },
  ];
  H.relight = () => {
    const mw = H.mw,
      ov = U.ov.value,
      wet = U.rain.value;
    const c = k => {
        const o = new THREE.Color(0, 0, 0);
        SKY.forEach((s, i) => {
          const q = hex(s[k]);
          o.r += q.r * mw[i];
          o.g += q.g * mw[i];
          o.b += q.b * mw[i];
        });
        return o;
      },
      f = k => SKY.reduce((a, s, i) => a + s[k] * mw[i], 0);
    U.w.value.set(...mw);
    U.expo.value = EXPO.reduce((a, e, i) => a + e * mw[i], 0) * (1 - ov * (0.16 + 0.06 * wet)); // 陰天屋裡暗一點
    U.lamp.value = f('lamp');
    U.sat.value = f('sat');
    U.lsat.value = f('lsat');
    U.star.value = f('star') * (1 - ov);
    U.discSize.value = f('disc');
    const big = mw.indexOf(Math.max(...mw));
    U.sunDir.value.set(...SKY[big].sun).normalize();
    U.hor.value.copy(dull(c('hor'), 0.75, 0.86));
    U.sunCol.value.copy(c('sunCol')).multiplyScalar(1 - 0.9 * ov);
    U.seaCol.value.copy(dull(c('sea'), 0.62, 0.62));
    U.seaNear.value.copy(dull(c('seaNear'), 0.55, 0.7));
    U.sand.value.copy(dull(c('sand'), 0.35, 0.78));
    U.land.value.copy(dull(c('land'), 0.45, 0.72));
    U.glit.value = f('glit') * (1 - ov);
    U.wb.value.set(...[0, 1, 2].map(i => SKY.reduce((a, s, k) => a + s.wb[i] * mw[k], 0)));
    {
      const wl = c('hor');
      wl.multiplyScalar(f('win') * (1 - 0.45 * ov));
      U.winL.value.copy(wl);
    }
    U.glow.value.copy(c('glow')).multiplyScalar(1 - ov);
    H.dirty = 2;
  };

  /* 壓灰：g 往灰靠多少、d 暗到幾成 */
  function dull(c, g, d) {
    const ov = U.ov.value,
      m = c.r * 0.3 + c.g * 0.59 + c.b * 0.11,
      k = ov * g,
      b = 1 - ov * (1 - d);
    return c.setRGB((c.r + (m - c.r) * k) * b, (c.g + (m - c.g) * k) * b, (c.b + (m * 1.02 - c.b) * k) * b);
  }
  H.SKY = SKY;
  H.mode = first;
  H.mw = [0, 1, 2].map(i => (i === first ? 1 : 0));
  let to = null,
    sky = [0, 0];
  return {
    /** 換時段；光照圖要先放好（H.ready） */
    mode(m) {
      if (m === H.mode || !H.ready[m]) return;
      to = {from: H.mw.slice(), to: [0, 1, 2].map(i => (i === m ? 1 : 0)), t: 0};
      H.mode = m;
      H.kick();
    },
    weather(kind, now) {
      sky = WET[kind] || WET.clear;
      if (now) [U.ov.value, U.rain.value] = sky;
      H.relight();
      H.kick();
    },
    busy: () => to || Math.abs(U.ov.value - sky[0]) > 0.01 || Math.abs(U.rain.value - sky[1]) > 0.01,
    step(dt) {
      let moved = false;
      ['ov', 'rain'].forEach((k, i) => {
        const d = sky[i] - U[k].value;
        if (!d) return;
        U[k].value = Math.abs(d) < 0.01 ? sky[i] : U[k].value + d * Math.min(1, H.still ? 1 : dt * 0.9);
        moved = true;
      });
      if (to) {
        to.t = Math.min(1, to.t + dt / (H.still ? 0.01 : 1.4));
        const e = ease(to.t);
        H.mw = to.from.map((a, i) => a + (to.to[i] - a) * e);
        if (to.t >= 1) to = null;
        moved = true;
      }
      if (moved) H.relight();
    },
  };
}
