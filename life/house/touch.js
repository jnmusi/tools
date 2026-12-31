/* 手勢：拖曳轉頭、一甩往前走、點東西走過去、點地板走到那裡；方向鍵也能走 */
const THREE = await import('../body3d/three.min.js' + new URL(import.meta.url).search);

const D2R = Math.PI / 180,
  DOWN = -62 * D2R;
/** 頭能抬多高：屋裡看到天花板為止，陽台上看得到頭頂的星星 */
export const clampPitch = (y, pitch) => Math.max(DOWN, Math.min((y > 2.1 ? 86 : 38) * D2R, pitch));
export function makeTouch(H, W) {
  const {stage, st, cam, META, pick} = H,
    P = META.P,
    {coffee: PC, vinyl: PV} = P,
    BATH = META.bath;
  // 直接點東西：每樣東西給一個看不見的盒子，手指寬度的餘裕隨距離放大；被牆擋住的不算
  const BOX = [
    ...(PC ? [['coffee', [PC[0] - 0.26, PC[1] - 0.26, PC[2] - 0.14], [PC[0] + 0.2, PC[1] + 0.26, PC[2] + 0.26], 1]] : []),
    ['pills', [P.pills[0] - 0.2, P.pills[1] - 0.1, 0.56], [P.pills[0] + 0.2, P.pills[1] + 0.1, 0.65], 1],
    ['cup', [P.cup[0] - 0.06, P.cup[1] - 0.06, 0.56], [P.cup[0] + 0.06, P.cup[1] + 0.06, 0.75], 1],
    ['vinyl', [PV[0] - 0.26, PV[1] - 0.2, PV[2] - 0.12], [PV[0] + 0.26, PV[1] + 0.2, PV[2] + 0.16], 1],
    ...(P.bell ? [['bell', P.bell.map(v => v - 0.1), P.bell.map(v => v + 0.1), 1]] : []),
    ['meal', [P.meal[0] - 0.2, P.meal[1] - 0.2, 0.56], [P.meal[0] + 0.2, P.meal[1] + 0.2, 0.78], 1],
    ['money', [P.money[0] - 0.17, P.money[1] - 0.13, 0.56], [P.money[0] + 0.17, P.money[1] + 0.13, 0.68], 1],
    ['watch', [P.watch[0] - 0.11, P.watch[1] - 0.11, 0.56], [P.watch[0] + 0.11, P.watch[1] + 0.11, 0.78], 1],
    ['water', [P.water[0] - 0.35, P.water[1] - 0.3, 0.9], [P.water[0] + 0.15, P.water[1] + 0.3, 1.35], 1],
    ['supp', [P.supp[0] - 0.18, P.supp[1] - 0.22, 0.88], [P.supp[0] + 0.18, P.supp[1] + 0.22, 1.06], 1],
    ['body', [P.body[0] - 0.2, P.body[1] - 0.2, 1.66], [P.body[0] + 0.2, P.body[1] + 0.14, 2.2], 1],
    ['plant', [P.plant[0] - 0.28, P.plant[1] - 0.28, 0.45], [P.plant[0] + 0.28, P.plant[1] + 0.28, 1.35], 1],
    ['stretch', [P.stretch[0] - 0.36, P.stretch[1] - 0.2, 0], [P.stretch[0] + 0.36, P.stretch[1] + 0.2, 0.24], 1],
    ['meal', [-0.5, -0.75, 0.5], [0.9, 0.62, 0.6], 0],
    ['desk', [2.05, 0.7, 0.0], [3, 2.0, 1.45], 0],
    ['nap', [-2.8, -0.2, 0], [-1.8, 2.0, 1.05], 0],
    ['water', [2.33, -2.95, 0], [3, -0.35, 1.0], 0],
    ['sea', [-2.2, 2.04, 0], [1.8, 2.1, 2.8], 0],
    ['bath', [BATH.x0, BATH.y - 0.06, 0], [BATH.x1, BATH.y + 0.04, 2.1], 0],
    ['gym', [-2.93, -2.5, 0], [-2.83, -0.5, 2.4], 0],
  ];
  function rayBox(o, d, a, b, g) {
    let t0 = 0,
      t1 = 60;
    for (const [k, i] of [
      ['x', 0],
      ['y', 1],
      ['z', 2],
    ]) {
      const q = 1 / (d[k] || 1e-9);
      let u = (a[i] - g - o[k]) * q,
        w = (b[i] + g - o[k]) * q;
      if (u > w) [u, w] = [w, u];
      t0 = Math.max(t0, u);
      t1 = Math.min(t1, w);
      if (t0 > t1) return -1;
    }
    return t0;
  }
  function wallT(o, d) {
    let T = 60;
    const hit = (k, at, c, lo, hi) => {
      if (Math.abs(d[k]) < 1e-6) return;
      const t = (at - o[k]) / d[k];
      if (t > 0.05 && t < T) {
        const p = o[c] + d[c] * t,
          z = o.z + d.z * t;
        if (z > 2.45 || p < lo || p > hi) T = t;
      }
    };
    hit('x', -2.88, 'y', -2.5, -0.5);
    hit('y', -3.48, 'x', -0.85, 0.75);
    return T;
  }
  function objAt(x, y, w, h) {
    pick.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, -(y / h) * 2 + 1), cam);
    const o = pick.ray.origin,
      d = pick.ray.direction,
      wt = wallT(o, d) + 0.3;
    let best = null,
      bs = 1e9;
    for (const [id, a, b, sm] of BOX) {
      if (id === st.spot && id !== 'gym' && id !== 'vinyl') continue; // 唱片站在前面也能再點一下停掉
      const near = rayBox(o, d, a, b, 0),
        t = near >= 0 ? near : rayBox(o, d, a, b, sm ? 0.022 * Math.hypot(a[0] - o.x, a[1] - o.y) : 0.01);
      if (t < 0 || t > wt) continue;
      const sc = t - (sm ? (near >= 0 ? 1.1 : 0.7) : 0);
      if (sc < bs) {
        bs = sc;
        best = id;
      }
    }
    return best;
  }
  /* 轉頭的角度夾在能看的範圍 */
  const turn = (yaw, pitch) => {
    st.yaw = H.wrap(yaw);
    st.pitch = clampPitch(st.y, pitch);
  };
  const perPixel = () => (st.fov * D2R) / stage.clientHeight;
  let ptr = null;
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button,dialog,a')) return;
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* 有些瀏覽器不給，照樣能拖 */
    }
    const now = performance.now();
    ptr = {id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: now, yaw0: st.yaw, pitch0: st.pitch, trail: [[now, e.clientX, e.clientY]]};
    H.held = true;
    st.vy = st.vp = 0;
    H.kick();
  });
  stage.addEventListener('pointermove', e => {
    if (!ptr || e.pointerId !== ptr.id) return;
    const dx = e.clientX - ptr.x,
      dy = e.clientY - ptr.y,
      now = performance.now();
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.trail.push([now, e.clientX, e.clientY]);
    while (ptr.trail.length > 2 && now - ptr.trail[0][0] > 110) ptr.trail.shift();
    if (H.walk || H.frozen) return;
    turn(st.yaw - dx * perPixel(), st.pitch + dy * perPixel());
    H.dirty = 2;
  });
  const up = e => {
    if (!ptr || e.pointerId !== ptr.id) return;
    const p = ptr,
      now = performance.now(),
      T = now - p.t0,
      DX = e.clientX - p.x0,
      DY = e.clientY - p.y0,
      dist = Math.hypot(DX, DY);
    ptr = null;
    H.held = false;
    if (e.type === 'pointercancel') return;
    if (dist < 9 && T < 450) return tap(e.clientX, e.clientY);
    if (H.walk || H.frozen) return;
    const a = p.trail[0],
      dt = Math.max(16, now - a[0]),
      vx = (e.clientX - a[1]) / dt,
      vy = (e.clientY - a[2]) / dt;
    // 短、快、直上直下 → 走；其他是看（帶一點慣性）
    if (T < 320 && dist > 70 && Math.abs(DY) > Math.abs(DX) * 1.6 && Math.hypot(vx, vy) > 0.75) {
      turn(p.yaw0, p.pitch0);
      return DY < 0 ? W.forward() : W.back();
    }
    if (H.still || now - p.trail[p.trail.length - 1][0] > 60) return;
    const k = perPixel() * 1000,
      cap = v => Math.max(-3, Math.min(3, v));
    st.vy = -cap(vx) * k;
    st.vp = cap(vy) * k;
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  function tap(x, y) {
    if (H.walk) return;
    if (H.closeMenu()) return;
    if (H.frozen) return;
    const r = stage.getBoundingClientRect();
    x -= r.left;
    y -= r.top;
    if (H.stars && (H.stars.tapSky(x, y, r.width, r.height) || H.stars.hideStar())) return;
    const id = objAt(x, y, r.width, r.height);
    if (id) {
      H.glow(x, y);
      if (id === 'stretch') st.spot === 'gym' || H.visit('gym'); // 運動室裡的東西
      else H.visit(id === 'gym' && st.room === 'gym' ? 'living' : id);
      return;
    }
    W.walkTo(pick.ray.origin, pick.ray.direction);
  }
  stage.addEventListener('keydown', e => {
    if (e.target !== stage) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') st.vy = k === 'ArrowLeft' ? -1.5 : 1.5;
    else if (k === 'PageUp' || k === 'PageDown') st.vp = k === 'PageUp' ? 1 : -1;
    else if (k === 'ArrowUp') W.forward();
    else if (k === 'ArrowDown') W.back();
    else if (k === 'Escape' || k === 'Backspace') H.closeMenu() || (H.stars && H.stars.hideStar()) || H.goHome();
    else return;
    e.preventDefault();
    H.dirty = 2;
    H.kick();
  });
  return {objAt, turn};
}
