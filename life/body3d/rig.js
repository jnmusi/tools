/* 姿勢引擎：骨頭靜止時都和世界同軸（+x 角色的左邊、+y 上、+z 前面），單位公尺、度。
   手和腳都用兩段 IK：動作只要寫「手放哪、手指朝哪、掌心朝哪、手肘往哪」「腳踩哪」。左右對稱的只寫左邊 */
const { Quaternion: Q, Vector3: V, Matrix4: M, Euler } = await import('./three.min.js' + new URL(import.meta.url).search);
const D = Math.PI / 180, v = a => new V(a[0], a[1], a[2]);
const basis = (x, y) => { x = x.clone().normalize(); const z = x.clone().cross(y).normalize(), w = z.clone().cross(x); return new Q().setFromRotationMatrix(new M().makeBasis(x, w, z)); };
const between = (f0, g0, f1, g1) => basis(f1, g1).multiply(basis(f0, g0).invert());
const eul = (x = 0, y = 0, z = 0) => new Q().setFromEuler(new Euler(x * D, y * D, z * D, 'YZX'));
const part = (q, t) => new Q().slerp(q, t);
/* 沿著軸轉的那一份 */
const twist = (q, a) => { const p = a.clone().multiplyScalar(new V(q.x, q.y, q.z).dot(a)), t = new Q(p.x, p.y, p.z, q.w); return t.lengthSq() < 1e-9 ? new Q() : t.normalize(); };

export class Rig {
  constructor(sk) {
    this.sk = sk; this.n = sk.names; this.i = Object.fromEntries(sk.names.map((n, i) => [n, i])); this.H = sk.head.map(v); this.arm = {}; this.leg = {};
    for (const s of 'LR') {
      const at = n => this.H[this.i[n + '.' + s]], m = s === 'L' ? 1 : -1, u = at('lowerarm01').clone().sub(at('upperarm01')), f = at('wrist').clone().sub(at('lowerarm01'));
      const fd = at('finger3-1').clone().sub(at('wrist')).normalize(), kn = at('finger5-1').clone().sub(at('finger2-1')).normalize(), pn = fd.clone().cross(kn).multiplyScalar(-m).normalize();
      this.arm[s] = { u, f, L1: u.length(), L2: f.length(), hinge: u.clone().cross(f).normalize(), fd, pn, kn };
      const U = at('lowerleg01').clone().sub(at('upperleg01')), S = at('foot').clone().sub(at('lowerleg01')); this.leg[s] = { u: U, f: S, L1: U.length(), L2: S.length(), hinge: new V(1, 0, 0) };
    }
    /* 站著放鬆時肩膀在哪：聳肩時手跟著肩膀走要用 */
    this.home = null;
  }
  /* 從每根骨頭的區域旋轉算世界位置 */
  world(rot, root) { const W = [], P = []; this.sk.parent.forEach((a, k) => { if (a < 0) { W[k] = rot[k].clone(); P[k] = this.H[k].clone().add(root); } else { W[k] = W[a].clone().multiply(rot[k]); P[k] = this.H[k].clone().sub(this.H[a]).applyQuaternion(W[a]).add(P[a]); } }); this.W = W; this.P = P; }
  two(r, S, t, pole) { /* 兩段 IK：回上段與下段的世界旋轉 */
    const a = t.clone().sub(S); let d = a.length(); const mx = (r.L1 + r.L2) * .997; if (d > mx) { t = S.clone().add(a.multiplyScalar(mx / d)); d = mx; } const ax = t.clone().sub(S).normalize();
    const b = pole.clone().sub(ax.clone().multiplyScalar(pole.dot(ax))).normalize(), ca = Math.min(1, (r.L1 ** 2 + d * d - r.L2 ** 2) / (2 * r.L1 * d)), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const u = ax.clone().multiplyScalar(ca).add(b.clone().multiplyScalar(sa)), el = S.clone().add(u.clone().multiplyScalar(r.L1)), f = t.clone().sub(el).normalize(), h = b.clone().cross(ax).normalize();
    return { Ru: between(r.u, r.hinge, u, h), Rf: between(r.f, r.hinge, f, h) };
  }
  solve(p) {
    const i = this.i, N = this.n.length, L = Array.from({ length: N }, () => new Q()), root = v(p.root || [0, 0, 0]); L[0] = eul(...(p.hips || [0, 0, 0]));
    const spread = (names, e, w) => names.forEach((n, k) => L[i[n]].multiply(eul(e[0] * w[k], e[1] * w[k], e[2] * w[k])));
    spread(['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], p.spine || [0, 0, 0], [.2, .25, .2, .2, .15]); spread(['neck01', 'neck02', 'neck03', 'head'], p.neck || [0, 0, 0], [.24, .24, .24, .28]); if (p.head) L[i.head].multiply(eul(...p.head));
    for (const s of 'LR') { const c = p.clav[s], m = s === 'L' ? 1 : -1; L[i['clavicle.' + s]] = eul(0, -m * c[1] * .6, m * c[0] * .6); L[i['shoulder01.' + s]] = eul(0, -m * c[1] * .4, m * c[0] * .4); }
    this.world(L, root); const W = this.W, P = this.P, par = this.sk.parent;
    if (!this.home) { if (!this.first) { this.first = true; const q = this.solve({ ...p, root: [0, 0, 0], hips: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], clav: { L: [-6, 0], R: [-6, 0] } }); this.home = { L: this.P[i['upperarm01.L']].clone(), R: this.P[i['upperarm01.R']].clone() }; void q; return this.solve(p); } }
    for (const s of 'LR') {
      const a = p.arm[s], r = this.arm[s], id = n => i[n + '.' + s], S = P[id('upperarm01')], m = s === 'L' ? 1 : -1; let t = v(a.at); const fd = v(a.finger).normalize(), pn = v(a.palm).normalize(), pole = v(a.pole);
      if (!a.hang) { const b = i.spine01; t.sub(this.H[b]).applyQuaternion(W[b]).add(P[b]); fd.applyQuaternion(W[b]); pn.applyQuaternion(W[b]); pole.applyQuaternion(W[b]); if (this.home) t.add(S).sub(this.home[s].clone().sub(this.H[b]).applyQuaternion(W[b]).add(P[b])); }
      else if (this.home) { const g = this.home[s].clone().sub(this.H[i.spine01]).applyQuaternion(W[i.spine01]).add(P[i.spine01]), q = t.clone().sub(this.H[i.spine01]).applyQuaternion(W[i.spine01]).add(P[i.spine01]).add(S).sub(g); t.add(S).sub(this.home[s]); t.lerp(q, 1 - a.hang); }
      const { Ru, Rf } = this.two(r, S, t, pole), Rh = between(r.fd, r.pn, fd, pn), lu = W[par[id('upperarm01')]].clone().invert().multiply(Ru), au = r.u.clone().normalize(), tu = twist(lu, au);
      L[id('upperarm01')] = lu.clone().multiply(tu.clone().invert()).multiply(part(tu, .4)); L[id('upperarm02')] = part(tu, .6);
      const rh = Rf.clone().invert().multiply(Rh), tf = twist(rh, r.f.clone().normalize()); if (tf.w < 0) tf.set(-tf.x, -tf.y, -tf.z, -tf.w);
      L[id('lowerarm01')] = Ru.clone().invert().multiply(Rf).multiply(part(tf, .3)); L[id('lowerarm02')] = part(tf, .55); L[id('wrist')] = Rf.clone().multiply(part(tf, .85)).invert().multiply(Rh);
      /* 手指：每根 [根, 中, 末] 彎幾度，spread 張開幾度 */
      for (let k = 1; k <= 5; k++) { const ax = k === 1 ? r.pn.clone().multiplyScalar(-m).add(r.kn.clone().multiplyScalar(.5)).normalize() : r.fd.clone().cross(r.pn).normalize(); for (let j = 1; j <= 3; j++) { const n = i[`finger${k}-${j}.${s}`]; L[n] = new Q().setFromAxisAngle(ax, a.curl[k - 1][j - 1] * D); if (j === 1 && a.spread) L[n].premultiply(new Q().setFromAxisAngle(r.pn, -m * (k === 1 ? -1.4 : k - 3) * a.spread * D)); } }
    }
    for (const s of 'LR') {
      const f = p.foot[s], r = this.leg[s], id = n => i[n + '.' + s], S = P[id('upperleg01')], m = s === 'L' ? 1 : -1, { Ru, Rf } = this.two(r, S, v(f.at), v([m * (f.out || 0), 0, 1])), lu = W[par[id('upperleg01')]].clone().invert().multiply(Ru), ax = r.u.clone().normalize(), tw = twist(lu, ax);
      L[id('upperleg01')] = lu.clone().multiply(tw.clone().invert()).multiply(part(tw, .4)); L[id('upperleg02')] = part(tw, .6); L[id('lowerleg01')] = Ru.clone().invert().multiply(Rf); L[id('foot')] = Rf.clone().invert().multiply(eul(f.pitch || 0, m * (f.yaw || 0), 0)); if (f.toe) L[id('toe')] = eul(f.toe, 0, 0);
    }
    this.world(L, root); return { root, rot: L };
  }
}

/* ---------- 姿勢的寫法 ---------- */
const flipV = a => a && [-a[0], a[1], a[2]], flipE = e => e && [e[0], -e[1], -e[2]], flipArm = a => ({ ...a, at: flipV(a.at), finger: flipV(a.finger), palm: flipV(a.palm), pole: flipV(a.pole) }), flipFoot = f => ({ ...f, at: flipV(f.at) });
/* 整個姿勢左右對調 */
export const mirror = p => ({ ...p, root: flipV(p.root), hips: flipE(p.hips), spine: flipE(p.spine), neck: flipE(p.neck), head: flipE(p.head), clav: { L: p.clav.R, R: p.clav.L }, arm: { L: flipArm(p.arm.R), R: flipArm(p.arm.L) }, foot: { L: flipFoot(p.foot.R), R: flipFoot(p.foot.L) } });
const ARM = { at: [.243, .845, .035], finger: [-.03, -1, .16], palm: [-1, 0, -.35], pole: [.35, 0, -1], curl: [[14, 16, 10], [14, 22, 12], [19, 26, 14], [23, 28, 16], [26, 30, 16]], spread: 0, hang: 0 }, FOOT = { at: [.113, .069, -.004], pitch: 0, yaw: 4, toe: 0, out: .06 };
/* 只寫和站著放鬆不一樣的地方。armL、armR 只動一邊，arm 兩邊一樣（照左邊寫）；clav、foot 同理 */
export const pose = (o = {}) => {
  const pick = (k, base, flip) => { const L = { ...base, ...o[k], ...o[k + 'L'] }, R = { ...base, ...o[k], ...o[k + 'R'] }; return { L, R: flip(R) }; };
  return { root: o.root || [0, 0, 0], hips: o.hips || [0, 0, 0], spine: o.spine || [0, 0, 0], neck: o.neck || [0, 0, 0], head: o.head || [0, 0, 0], clav: { L: o.clavL || o.clav || [-6, 0], R: o.clavR || o.clav || [-6, 0] }, arm: pick('arm', ARM, flipArm), foot: pick('foot', FOOT, flipFoot), stool: o.stool || 0 };
};
export const relaxed = pose();
/* 兩個姿勢之間：手繞著肩膀走弧線，不走直線穿過身體 */
const lerp = (a, b, t) => a + (b - a) * t, mixA = (a, b, t) => a.map((x, k) => lerp(x, b[k], t)), SH = { L: [.198, 1.322, .016], R: [-.198, 1.322, .016] };
const turn = (a, b, t) => { const A = v(a).normalize(), B = v(b).normalize(), w = Math.acos(Math.max(-1, Math.min(1, A.dot(B)))); if (w < 1e-3) return B.toArray(); if (w > 3.1) B.add(new V(.02, .01, 0)).normalize(); return A.multiplyScalar(Math.sin((1 - t) * w) / Math.sin(w)).add(B.multiplyScalar(Math.sin(t * w) / Math.sin(w))).toArray(); };
const hand = (a, b, t) => { const q = basis(v(a.finger), v(a.palm)).slerp(basis(v(b.finger), v(b.palm)), t); return [new V(1, 0, 0).applyQuaternion(q).toArray(), new V(0, 1, 0).applyQuaternion(q).toArray()]; };
const mixArm = (a, b, t, s) => { const o = SH[s], ra = a.at.map((x, k) => x - o[k]), rb = b.at.map((x, k) => x - o[k]), len = lerp(Math.hypot(...ra), Math.hypot(...rb), t), dir = turn(ra, rb, t), [finger, palm] = hand(a, b, t); return { at: dir.map((x, k) => x * len + o[k]), finger, palm, pole: mixA(a.pole, b.pole, t), curl: a.curl.map((c, k) => mixA(c, b.curl[k], t)), spread: lerp(a.spread, b.spread, t), hang: lerp(a.hang, b.hang, t) }; };
const mixFoot = (a, b, t) => ({ at: mixA(a.at, b.at, t), pitch: lerp(a.pitch, b.pitch, t), yaw: lerp(a.yaw, b.yaw, t), toe: lerp(a.toe, b.toe, t), out: lerp(a.out, b.out, t) });
export const blend = (a, b, t) => t <= 0 ? a : t >= 1 ? b : { root: mixA(a.root, b.root, t), hips: mixA(a.hips, b.hips, t), spine: mixA(a.spine, b.spine, t), neck: mixA(a.neck, b.neck, t), head: mixA(a.head, b.head, t), clav: { L: mixA(a.clav.L, b.clav.L, t), R: mixA(a.clav.R, b.clav.R, t) }, arm: { L: mixArm(a.arm.L, b.arm.L, t, 'L'), R: mixArm(a.arm.R, b.arm.R, t, 'R') }, foot: { L: mixFoot(a.foot.L, b.foot.L, t), R: mixFoot(a.foot.R, b.foot.R, t) }, stool: lerp(a.stool, b.stool, t) };
