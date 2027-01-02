/* 走路：站位、路線、哪裡站得進去。座標單位是公尺，x 右、y 往海、z 上 */
export const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const wrap = a => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};
export function makeWalk(H, veil) {
  const {META} = H,
    BATH = META.bath;
  const P = META.P,
    TB = [0.2, -0.05],
    TW = META.tow,
    BXc = (BATH.x0 + BATH.x1) / 2;
  const ROOMS = {living: {n: '客廳', r: [-2.8, 3.0, -3.4, 2.05]}, entry: {n: '玄關', r: [-1, 0.9, -5.3, -3.4]}, gym: {n: '運動室', r: [-6.3, -2.8, -2.9, 2.05]}};
  const roomAt = (x, y) => {
    for (const k in ROOMS) {
      const r = ROOMS[k].r;
      if (x >= r[0] && x <= r[1] && y >= r[2] && y <= r[3]) return k;
    }
    return null;
  };
  const lookAt = (p, t) => ({yaw: Math.atan2(t[0] - p[0], t[1] - p[1]), pitch: Math.atan2(t[2] - p[2], Math.hypot(t[0] - p[0], t[1] - p[1]))});
  // pos 眼睛位置、at 看哪裡
  const {counter: PC, vinyl: PV} = P,
    bowl = META.mat.bowl,
    toward = META.mat.u;
  const SPOTS = {
    seat: {n: '桌邊', pos: [0.17, -1.74, 1.2], at: [0.17, 1.2, 0.48]},
    door: {n: '門口', pos: [-0.15, -3.5, 1.45], at: [-0.1, 1.6, 0.85]},
    pills: {n: '保健品', pos: [P.pills[0] - 0.03, P.pills[1] - 0.62, 1.14], at: [P.pills[0], P.pills[1] + 0.02, 0.58]},
    cup: {n: '喝水', pos: [P.cup[0] - 0.06, P.cup[1] - 0.66, 1.06], at: [P.cup[0], P.cup[1], 0.66]},
    living: {n: '客廳', pos: [-0.1, -2.3, 1.5], at: [-0.2, 1.8, 0.95]},
    meal: {n: '吃飯', pos: [bowl[0] + toward[0] * 0.84, bowl[1] + toward[1] * 0.84, 1.16], at: [bowl[0] + toward[0] * 0.35, bowl[1] + toward[1] * 0.35, 0.57]},
    water: {n: '喝水', pos: [P.cup[0] - 0.08, P.cup[1] - 1.02, 1.2], at: [P.cup[0], (P.cup[1] + P.pills[1]) / 2, 0.6]}, // 杯子和藥盒都看得到
    money: {n: '記帳', pos: [-0.22, -1.42, 1.05], at: P.money},
    watch: {n: '手錶', pos: [1.42, -0.42, 1.02], at: P.watch},
    desk: {n: '每日行程', pos: [0, 1, 2].map(i => META.screen.c[i] + META.screen.n[i] * 0.95), at: META.screen.c}, // 站在螢幕正前方，和螢幕垂直：螢幕是方的，字不會上寬下窄
    body: {n: '身體感覺', pos: [1.45, 1.02, 1.5], at: P.body},
    nap: {n: '午休', pos: [-2.27, 0.32, 1.06], at: [-0.9, 2.05, 1.15]},
    coffee: {n: '咖啡', pos: [1.72, PC[1] + 0.25, 1.5], at: PC},
    vinyl: {n: '唱片', pos: [PV[0] + 0.12, PV[1] + 1.0, 1.42], at: PV},
    camera: {n: '家中攝影', pos: [P.frame[0] + 1.12, P.frame[1] - 0.45, 1.5], at: P.frame},
    cook: {n: '烹飪', pos: [P.stove[0] - 0.95, P.stove[1] + 0.3, 1.5], at: P.stove},
    plant: {n: '盆栽', pos: [-1.38, 0.5, 1.4], at: P.plant},
    sea: {n: '看海', pos: [-0.12, 2.72, 1.56], at: [-0.12, 9, 1.98]},
    kitchen: {n: '廚房', pos: [1.5, 0.45, 1.5], at: [2.72, -2.2, 1.05]},
    sofa: {n: '沙發', pos: [-0.95, -1.1, 1.5], at: [-2.3, 0.85, 0.62]},
    bath: {n: '浴室', pos: [BXc - 0.25, -2.2, 1.5], at: [BXc, BATH.y, 1.12]},
    gym: {n: '運動室', pos: [-3.55, -1.62, 1.5], at: [-5.1, 1.5, 0.95]},
    mirror: {n: '鏡牆', pos: [-4.3, 0.55, 1.5], at: [-4.75, -2.9, 1.05]},
  };
  for (const k in SPOTS) {
    const s = SPOTS[k];
    s.id = k;
    Object.assign(s, lookAt(s.pos, s.at));
    s.room = roomAt(s.pos[0], s.pos[1]);
  }
  // 走得到的地方
  const WALK = [
    [-1.0, 0.7, 2.3, 2.8],
    [-2.5, 2.2, -3.05, 1.75],
    [-0.6, 0.5, -5.0, -3.0],
    [-3.4, -2.4, -2.3, -0.7],
    [-6.0, -3.2, -2.55, 1.75],
  ];
  const BLOCK = [
      [TB[0], TB[1], 1.12],
      [P.plant[0], P.plant[1], 0.42],
      [0.62, 1.5, 0.45],
      [1.42, 1.62, 0.4],
      [-1.52, -0.02, 0.4],
      [1.98, 1.3, 0.5],
      [-3.42, 1.5, 0.6],
      [1.0, -3.05, 0.5],
      [-5.92, 1.68, 0.5],
    ],
    BOXES = [
      [-2.8, -1.72, -0.38, 1.9],
      [-2.8, -0.95, -3.4, -2.85],
      [2.22, 3.0, -3.4, 0.05],
      [2.2, 3.0, 0.5, 2.05],
      [-4.95, -3.8, -0.95, -0.15],
      [-6.3, -5.85, -2.5, -1.0],
    ];
  const canStand = (x, y) =>
    WALK.some(r => x >= r[0] && x <= r[1] && y >= r[2] && y <= r[3]) &&
    !BLOCK.some(b => Math.hypot(x - b[0], y - b[1]) < b[2]) &&
    !BOXES.some(r => x >= r[0] && x <= r[1] && y >= r[2] && y <= r[3]);
  // 牆：線段，門洞留空。用來判斷那邊是不是走得過去
  const WALLS = [
    [-2.8, -3.48, -0.85, -3.48],
    [0.75, -3.48, 3.0, -3.48],
    [-2.88, -3.4, -2.88, -2.5],
    [-2.88, -0.5, -2.88, 2.05],
    [-1, -5.3, -1, -3.48],
    [0.9, -5.3, 0.9, -3.48],
  ];
  const cross = (a, b, c, d) => {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  const blocked = (a, b) => WALLS.some(w => cross(a, b, [w[0], w[1]], [w[2], w[3]]));
  const st = H.st;
  let hist = [];
  const DOORS = {'entry|living': [-0.05, -3.48], 'living|gym': [-2.88, -1.5]};
  function route(a, b) {
    const ra = roomAt(a[0], a[1]) || 'living',
      rb = roomAt(b[0], b[1]) || 'living';
    let pts = [a];
    const via = (r1, r2) => DOORS[r1 + '|' + r2] || DOORS[r2 + '|' + r1];
    if (ra !== rb) {
      if (via(ra, rb)) pts.push(via(ra, rb));
      else {
        if (ra !== 'living' && via(ra, 'living')) pts.push(via(ra, 'living'));
        if (rb !== 'living' && via(rb, 'living')) pts.push(via(rb, 'living'));
      }
    }
    {
      const G = [-0.12, 1.86],
        o0 = a[1] > 2.05,
        o1 = b[1] > 2.05;
      if (o0 && !o1) pts.splice(1, 0, G);
      else if (o1 && !o0) pts.push(G);
    }
    pts.push(b);
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = out[out.length - 1],
        q = pts[i],
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        L2 = dx * dx + dy * dy || 1,
        t = Math.max(0, Math.min(1, ((TB[0] - p[0]) * dx + (TB[1] - p[1]) * dy) / L2)),
        cx = p[0] + dx * t,
        cy = p[1] + dy * t,
        d = Math.hypot(cx - TB[0], cy - TB[1]);
      if (d < 1.0 && t > 0.05 && t < 0.95) {
        const ux = d > 0.01 ? (cx - TB[0]) / d : -dy / Math.sqrt(L2),
          uy = d > 0.01 ? (cy - TB[1]) / d : dx / Math.sqrt(L2);
        out.push([TB[0] + ux * 1.18, TB[1] + uy * 1.18]);
      }
      out.push(q);
    }
    return out;
  }
  function go(target, opt = {}) {
    if (H.walk && H.walk.skip) H.walk.skip(); // 還在進門：直接算走到了
    if (H.walk && !opt.force) return;
    const from = [st.x, st.y],
      pts = route(from, [target.pos[0], target.pos[1]]);
    let len = 0;
    const seg = [];
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(l);
      len += l;
    }
    if (!opt.noHist) hist.push({pos: [st.x, st.y, st.z], yaw: st.yaw, pitch: st.pitch, spot: st.spot});
    if (hist.length > 12) hist.shift();
    const dur = H.still ? 0 : Math.max(0.75, Math.min(target.pos[1] > 2.05 || st.y > 2.05 ? 4.2 : 2.6, 0.55 + len / (target.pos[1] > 2.05 || st.y > 2.05 ? 1.75 : 2.1)));
    H.walk = {
      pts,
      seg,
      len,
      t: 0,
      dur,
      z0: st.z,
      z1: target.pos[2],
      yaw0: st.yaw,
      dyaw: wrap(target.yaw - st.yaw),
      p0: st.pitch,
      p1: target.pitch,
      spot: target.id || null,
      act: opt.act,
      tall: was,
    };
    if (target.id !== 'seat') H.depart();
    H.desk.away();
    st.vy = st.vp = 0;
    if (H.still) {
      veil.style.opacity = 1;
      setTimeout(() => {
        veil.style.opacity = 0;
      }, 230);
    }
    H.dirty = 2;
    H.kick();
  }
  function stepWalk(dt) {
    const w = H.walk;
    if (w.dive) return w.dive(dt); // 電腦桌的鏡頭拉近（desk.js）
    w.t = Math.min(1, w.dur ? w.t + dt / w.dur : 1);
    const e = ease(w.t);
    let d = e * w.len,
      i = 0;
    while (i < w.seg.length - 1 && d > w.seg[i]) {
      d -= w.seg[i];
      i++;
    }
    const a = w.pts[i],
      b = w.pts[i + 1] || a,
      f = w.seg[i] ? d / w.seg[i] : 0;
    st.x = a[0] + (b[0] - a[0]) * f;
    st.y = a[1] + (b[1] - a[1]) * f;
    st.z = w.z0 + (w.z1 - w.z0) * e + (H.still ? 0 : 0.012 * Math.sin(e * w.len * 4.2) * Math.sin(Math.PI * w.t));
    const turn = ease(Math.min(1, w.t * 1.25));
    st.yaw = w.yaw0 + w.dyaw * turn;
    st.pitch = w.p0 + (w.p1 - w.p0) * turn;
    if (w.t >= 1) {
      H.walk = null;
      arrive(w);
    }
  }
  /* 已經站在開場的位置：不用走。tall 是站的時候照哪個方向；和現在不同（載入途中轉過）就換過去 */
  function here(s, tall = was) {
    placed = tall;
    st.spot = s.id;
    st.room = s.room;
    H.dirty = 2;
    H.arrived(s.id);
    settle();
  }
  function arrive(w) {
    const r = roomAt(st.x, st.y) || st.room;
    st.spot = w.spot || '';
    if (st.spot === 'seat') placed = w.tall;
    if (r !== st.room && !w.act) H.say(ROOMS[r].n);
    st.room = r;
    H.arrived(st.spot, w.act);
  }
  /* 往後退：桌邊退到門口看整間，其他地方退回上一個站的地方 */
  function back() {
    if (st.spot === 'seat' || (!hist.length && st.spot !== 'door')) return go(SPOTS.door, {noHist: true});
    const h = hist.pop();
    if (h && h.spot === 'seat') return home(); // 中途可能轉過方向，照現在的方向回開場位置
    if (h) go({pos: h.pos, yaw: h.yaw, pitch: h.pitch, id: h.spot}, {noHist: true});
  }
  /* 往眼前最近、最正的站位走；在門口就是走回桌邊坐下 */
  function forward() {
    if (st.spot === 'door') return go(SPOTS.seat, {noHist: true});
    let best = null,
      bs = 1e9;
    for (const k of ['seat', 'door', 'living', 'meal', 'sea', 'gym', 'mirror', 'kitchen', 'sofa', 'desk', 'nap', 'body', 'plant', 'water', 'bath']) {
      const s = SPOTS[k];
      if (k === st.spot) continue;
      const dx = s.pos[0] - st.x,
        dy = s.pos[1] - st.y,
        d = Math.hypot(dx, dy);
      if (d < 0.6) continue;
      const da = Math.abs(wrap(Math.atan2(dx, dy) - st.yaw));
      if (da > 0.75) continue;
      if (blocked([st.x, st.y], [s.pos[0], s.pos[1]]) && s.room === st.room) continue;
      const sc = d * (1 + da * 1.6);
      if (sc < bs) {
        bs = sc;
        best = s;
      }
    }
    if (best) return go(best);
    const fx = st.x + Math.sin(st.yaw) * 1.4,
      fy = st.y + Math.cos(st.yaw) * 1.4;
    if (canStand(fx, fy) && !blocked([st.x, st.y], [fx, fy])) go({pos: [fx, fy, 1.5], yaw: st.yaw, pitch: st.pitch});
  }
  /* 點地板：走到那裡；站不進去就停在前面一點 */
  function walkTo(o, d) {
    if (d.z >= -0.05) return;
    const t = -o.z / d.z;
    let fx = o.x + d.x * t,
      fy = o.y + d.y * t;
    if (Math.hypot(fx - st.x, fy - st.y) >= 9 || (blocked([st.x, st.y], [fx, fy]) && !roomAt(fx, fy))) return;
    if (!canStand(fx, fy)) {
      let ok = null;
      for (let s = 0.1; s <= 1 && !ok; s += 0.1) {
        const q = [fx + (st.x - fx) * s, fy + (st.y - fy) * s];
        if (canStand(...q)) ok = q;
      }
      if (!ok || Math.hypot(ok[0] - st.x, ok[1] - st.y) < 0.4) return;
      [fx, fy] = ok;
    }
    const ya = Math.atan2(fx - st.x, fy - st.y);
    go({pos: [fx, fy, 1.5], yaw: Math.abs(wrap(ya - st.yaw)) < 0.9 ? st.yaw : ya, pitch: Math.max(st.pitch, -0.3)});
  }
  /* 開場與門口的位置。橫的畫面：站在唱片機旁，窗、電腦桌、廚房、圓桌一眼看完；直的畫面：坐在桌邊，近一點、往下看一點 */
  let was = null,
    placed = null; // 現在這個開場位置是照哪個方向站的
  function fitTo(tall) {
    const D = SPOTS.door,
      S = SPOTS.seat;
    S.pos = tall ? [0.2, -1.6, 1.22] : [-1.63, -2.2, 1.42];
    S.at = tall ? [0.17, 0.9, 0.55] : [0.46, 1.2, 0.98];
    Object.assign(S, lookAt(S.pos, S.at));
    D.pos = tall ? [-0.15, -3.2, 1.56] : [-0.15, -3.5, 1.45];
    D.at = tall ? [-0.2, 0.7, 0.15] : [-0.1, 1.6, 0.85];
    Object.assign(D, lookAt(D.pos, D.at));
    was = tall;
    settle();
  }
  /* 平板轉方向：站在開場位置、或正走回去的，換到那個方向的位置；走向別處的不打擾。人在別頁時先不動，回房間再換 */
  function settle() {
    if (H.frozen || !H.ok || !H.shown || (H.walk ? H.walk.spot !== 'seat' || H.walk.tall === was : st.spot !== 'seat' || placed === null || placed === was)) return;
    go(SPOTS.seat, {noHist: true, force: true});
  }
  const home = () => {
    if (H.walk && H.walk.skip) H.walk.skip();
    hist = [];
    H.walk = null;
    go(SPOTS.seat, {noHist: true, force: true});
  };
  return {SPOTS, go, step: stepWalk, back, forward, home, walkTo, fitTo, settle, here};
}
