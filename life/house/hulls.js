/* 近一點的小船（漁船、釣船、帆船）與海豚的立體形狀。只產生幾何，怎麼動、怎麼上色在 sea.js */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  WHITE = [0.84, 0.84, 0.8],
  GLASS = [0.16, 0.2, 0.23],
  STEEL = [0.5, 0.49, 0.45];

/* 一塊一塊接起來；每塊自己算法線，接縫才會是硬的 */
function builder() {
  const P = [],
    N = [],
    C = [],
    I = [];
  const part = (pts, idx, col) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const o = P.length / 3,
      n = g.attributes.normal.array;
    for (let i = 0; i < pts.length; i++) {
      P.push(pts[i]);
      N.push(n[i]);
    }
    for (let i = 0; i < pts.length / 3; i++) C.push(...(typeof col === 'function' ? col(i) : col));
    for (const i of idx) I.push(o + i);
  };
  /* 格子面：rows[i][j] 是一個點；兩面都看得到時 both */
  const sheet = (rows, col, flip, both) => {
    const w = rows[0].length,
      idx = [];
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < w - 1; j++) {
        const a = i * w + j,
          q = [a, a + 1, a + w, a + 1, a + w + 1, a + w];
        idx.push(...(flip ? [q[0], q[2], q[1], q[3], q[5], q[4]] : q));
      }
    part(rows.flat(2), idx, col);
    if (both) sheet(rows, col, !flip);
  };
  /* 箱子：上窄下寬可以用 k 收 */
  const box = (x0, x1, y, z0, z1, col, k = 1, shift = 0) => {
    const c = (x0 + x1) / 2,
      h = (x1 - x0) / 2,
      r = (z, s, dx) => [
        [c - h * s + dx, -y * s, z],
        [c + h * s + dx, -y * s, z],
        [c + h * s + dx, y * s, z],
        [c - h * s + dx, y * s, z],
      ],
      a = r(z0, 1, 0),
      b = r(z1, k, shift);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      part([...a[i], ...a[j], ...b[j], ...b[i]], [0, 1, 2, 0, 2, 3], col);
    }
    part(b.flat(), [0, 1, 2, 0, 2, 3], col);
  };
  const pole = (x, z0, z1, r, col = STEEL, lean = 0) => box(x - r, x + r, r, z0, z1, col, 0.6, lean);
  const geometry = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('nor', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('col', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    return g;
  };
  return {part, sheet, box, pole, geometry};
}

/* 船身：船尾平、船頭往上翹往外張。bands 是由下往上每一段漆色與到哪個高度（0 到 1） */
function hull(b, {x0, x1, beam, deck, rise, rake, bands, floor}) {
  const S = 14,
    at = (t, h) => {
      const full = t < 0.55 ? 0.86 + 0.14 * Math.sin((t / 0.55) * Math.PI * 0.5) : Math.pow(Math.max(0, Math.cos(((t - 0.55) / 0.45) * Math.PI * 0.5)), 0.72),
        wide = beam * full * (0.7 + 0.3 * Math.pow(h, 0.7) - 0.24 * t * (1 - h)),
        top = deck + 0.25 * (1 - t) * (1 - t) + rise * Math.pow(clamp((t - 0.35) / 0.65, 0, 1), 2);
      return [x0 + (x1 - x0) * t + rake * h * t * t, wide, top * h];
    };
  let h0 = 0;
  for (const [h1, col] of bands) {
    for (const side of [1, -1]) {
      const rows = [];
      for (let i = 0; i <= S; i++) {
        const t = i / S;
        rows.push([h0, (h0 + h1) / 2, h1].map(h => {
          const p = at(t, h);
          return [p[0], p[1] * side, p[2]];
        }));
      }
      b.sheet(rows, col, side > 0);
    }
    const a = at(0, h0),
      c = at(0, h1);
    b.part([a[0], a[1], a[2], a[0], -a[1], a[2], c[0], -c[1], c[2], c[0], c[1], c[2]], [0, 2, 1, 0, 3, 2], col); // 船尾板
    h0 = h1;
  }
  /* 甲板：比船舷低一點，顏色暗 */
  const rows = [];
  for (let i = 0; i <= S; i++) {
    const p = at(i / S, 0.9);
    rows.push([
      [p[0], -p[1] * 0.96, p[2]],
      [p[0], p[1] * 0.96, p[2]],
    ]);
  }
  b.sheet(rows, floor, true);
  return at;
}

export function fishBoat() {
  const b = builder();
  hull(b, {x0: -8, x1: 9, beam: 2.25, deck: 1.9, rise: 1.7, rake: 1.7, bands: [[0.2, [0.27, 0.15, 0.13]], [0.68, [0.16, 0.27, 0.31]], [0.74, [0.62, 0.5, 0.3]], [1, WHITE]], floor: [0.34, 0.33, 0.29]});
  b.box(-5.2, -0.4, 1.45, 1.8, 4.1, WHITE, 0.96);
  b.box(-4.9, -0.34, 1.47, 2.95, 3.6, GLASS, 0.99);
  b.box(-5.5, 0.1, 1.62, 4.1, 4.28, [0.66, 0.66, 0.62]);
  b.box(-3.9, -1.5, 1.0, 4.28, 5.5, WHITE, 0.94);
  b.box(-3.7, -1.46, 1.02, 4.75, 5.2, GLASS);
  b.pole(-3.2, 5.5, 10.2, 0.1);
  b.pole(4.6, 2.2, 6.6, 0.1, STEEL, -0.5);
  b.box(1.4, 3.3, 0.9, 1.9, 2.7, [0.3, 0.37, 0.36], 0.9);
  b.box(-7.5, -6.2, 1.2, 1.9, 2.5, [0.55, 0.36, 0.22], 0.9);
  return b.geometry();
}
export function squidBoat() {
  const b = builder();
  hull(b, {x0: -13, x1: 13, beam: 3, deck: 2.6, rise: 1.8, rake: 2, bands: [[0.2, [0.27, 0.15, 0.13]], [1, WHITE]], floor: [0.36, 0.35, 0.31]});
  b.box(-6, 1.5, 2, 2.6, 6.2, WHITE, 0.95);
  b.box(-5.6, 1.56, 2.03, 4.3, 5.3, GLASS);
  b.box(-11, 11, 0.12, 8.4, 8.7, STEEL);
  for (const x of [-10.5, 0, 10.5]) b.pole(x, 2.8, 8.5, 0.1);
  return b.geometry();
}
export function sailBoat() {
  const b = builder(),
    cloth = [0.9, 0.89, 0.85];
  hull(b, {x0: -5, x1: 5.6, beam: 1.5, deck: 1.05, rise: 0.35, rake: 0.8, bands: [[0.16, [0.2, 0.25, 0.28]], [1, WHITE]], floor: [0.5, 0.42, 0.32]});
  b.box(-1.8, 1.6, 0.85, 1.05, 1.6, WHITE, 0.86);
  b.pole(0.3, 1.1, 15, 0.08);
  /* 帆：往一邊鼓起來 */
  const sail = (foot0, foot1, z0, z1, top, belly) => {
    const rows = [];
    for (let i = 0; i <= 10; i++) {
      const h = i / 10,
        a = foot0 + (top - foot0) * h,
        c = foot1 + (top - foot1) * Math.pow(h, 1.12);
      rows.push([0, 0.25, 0.5, 0.75, 1].map(u => [a + (c - a) * u, belly * Math.sin(u * Math.PI * 0.86) * (1 - h * 0.75), z0 + (z1 - z0) * h]));
    }
    b.sheet(rows, cloth, false, true);
  };
  sail(0.2, -4.5, 2, 14.4, 0.2, 0.75);
  sail(5.9, 0.9, 1.6, 12.6, 0.5, 0.6);
  return b.geometry();
}

/* 海豚：沿著脊線放一圈一圈的截面。position＝(從吻到尾 0..1, 往背的高度, 側向)，單位是身長 */
export function dolphin(count) {
  const P = [],
    N = [],
    K = [],
    I = [],
    /* [位置, 背的高度, 腹的深度, 半寬] */
    RING = [
      [0, 0.006, 0.006, 0.006],
      [0.03, 0.014, 0.014, 0.013],
      [0.075, 0.019, 0.018, 0.018],
      [0.095, 0.034, 0.024, 0.026],
      [0.13, 0.056, 0.037, 0.043],
      [0.2, 0.073, 0.056, 0.061],
      [0.3, 0.084, 0.071, 0.073],
      [0.42, 0.088, 0.074, 0.075],
      [0.55, 0.078, 0.062, 0.062],
      [0.68, 0.058, 0.044, 0.042],
      [0.8, 0.039, 0.029, 0.023],
      [0.9, 0.024, 0.018, 0.011],
      [0.96, 0.014, 0.011, 0.008],
    ],
    M = 14;
  const put = (d, part, pts, idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const o = P.length / 3;
    P.push(...pts);
    N.push(...g.attributes.normal.array);
    for (let i = 0; i < pts.length / 3; i++) K.push(d, part);
    for (const i of idx) I.push(o + i);
  };
  for (let d = 0; d < count; d++) {
    /* 水面的漣漪先畫 */
    put(d, 2, [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]);
    const pts = [],
      idx = [];
    for (const [u, up, dn, w] of RING)
      for (let j = 0; j < M; j++) {
        const a = (j / M) * Math.PI * 2,
          c = Math.cos(a);
        pts.push(u, c * (c > 0 ? up : dn), Math.sin(a) * w);
      }
    for (let i = 0; i < RING.length - 1; i++)
      for (let j = 0; j < M; j++) {
        const a = i * M + j,
          b = i * M + ((j + 1) % M);
        idx.push(a, b, a + M, b, b + M, a + M);
      }
    put(d, 0, pts, idx);
    /* 背鰭：往後彎的鐮刀形，有一點厚 */
    const fin = [
      [0.42, 0.06], // 根部埋進背裡
      [0.47, 0.118],
      [0.515, 0.156],
      [0.565, 0.172],
      [0.556, 0.14],
      [0.56, 0.106],
      [0.6, 0.05],
      [0.42, 0.06],
    ];
    for (const side of [1, -1]) {
      const f = [0.52, 0.1, 0.007 * side];
      for (const [u, h] of fin) f.push(u, h, 0);
      const t = [];
      for (let i = 1; i < fin.length; i++) t.push(...(side > 0 ? [0, i, i + 1] : [0, i + 1, i]));
      put(d, 1, f, t);
    }
    /* 尾鰭：水平的兩片 */
    for (const side of [1, -1]) {
      const f = [0.93, 0.002, 0, 0.985, 0, 0.095 * side, 1.0, 0, 0.088 * side, 0.975, 0, 0];
      put(d, 1, f, [0, 1, 2, 0, 2, 3]);
      put(d, 1, f, [0, 2, 1, 0, 3, 2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('nor', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2));
  g.setIndex(I);
  return g;
}
