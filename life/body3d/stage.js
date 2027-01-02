/* 3D 舞台：整個頁面只開一個 WebGL，畫好再貼到各個畫面的 canvas。
   讀 figure.glb、算姿勢修正（關節不塌、背心不穿過皮膚）、柔光著色（烘好的環境光加即時主光與陰影）、部位光暈 */
const Q = new URL(import.meta.url).search, T = await import('./three.min.js' + Q), { Rig, relaxed, openPose } = Object.assign({}, await import('./rig.js' + Q), await import('./moves.js' + Q));
const V3 = T.Vector3;

/* ---------- 讀 GLB：只認得自己做的這一份，不用整套 glTF 讀取程式 ---------- */
function parse(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('模型檔不對'); const n = dv.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), bin = 20 + n + 8;
  const views = g.bufferViews.map(v => { const x = v.extensions && (v.extensions.EXT_meshopt_compression || v.extensions.KHR_meshopt_compression); if (!x) return { d: new Uint8Array(buf, bin + (v.byteOffset || 0), v.byteLength), s: v.byteStride }; const out = new Uint8Array(x.count * x.byteStride); T.MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, new Uint8Array(buf, bin + (x.byteOffset || 0), x.byteLength), x.mode, x.filter); return { d: out, s: x.byteStride }; });
  const TY = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }, W = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const acc = i => { const a = g.accessors[i], v = views[a.bufferView], [C, mx] = TY[a.componentType], w = W[a.type], st = v.s || w * C.BYTES_PER_ELEMENT, o = new Float32Array(a.count * w), src = v.d.buffer.slice(v.d.byteOffset, v.d.byteOffset + v.d.byteLength), all = new C(src, 0, Math.floor(src.byteLength / C.BYTES_PER_ELEMENT)), k = st / C.BYTES_PER_ELEMENT, off = (a.byteOffset || 0) / C.BYTES_PER_ELEMENT; for (let r = 0; r < a.count; r++) for (let c = 0; c < w; c++) o[r * w + c] = a.normalized ? all[off + r * k + c] / mx : all[off + r * k + c]; return o; };
  const p = g.meshes[0].primitives[0], sk = g.skins[0], A = {}; Object.keys(p.attributes).forEach(k => { A[k] = acc(p.attributes[k]); });
  /* 骨架：名稱、上一節、靜止位置 */
  const up = {}; g.nodes.forEach((x, i) => (x.children || []).forEach(c => { up[c] = i; })); const at = i => { const t = g.nodes[i].translation || [0, 0, 0], b = i in up && sk.joints.includes(up[i]) ? at(up[i]) : [0, 0, 0]; return t.map((x, k) => x + b[k]); };
  return { A, index: Uint32Array.from(acc(p.indices)), ibm: acc(sk.inverseBindMatrices), sk: { names: sk.joints.map(j => g.nodes[j].name), parent: sk.joints.map(j => sk.joints.indexOf(up[j])), head: sk.joints.map(at) } };
}

/* ---------- 角色資料與姿勢修正 ---------- */
export function build(buf) {
  const { A, index: idx, ibm, sk } = parse(buf), rig = new Rig(sk), n = A.POSITION.length / 3, pos = new Float32Array(n * 3), si = Uint8Array.from(A.JOINTS_0), sw = A.WEIGHTS_0, mat = new Uint8Array(n), v = new V3(), M = new T.Matrix4().fromArray(ibm, 0), h = rig.H[0];
  for (let i = 0; i < n; i++) { v.fromArray(A.POSITION, i * 3).applyMatrix4(M).add(h).toArray(pos, i * 3); let s = 0; for (let k = 0; k < 4; k++) s += sw[i * 4 + k]; for (let k = 0; k < 4; k++) sw[i * 4 + k] /= s || 1; mat[i] = Math.round(A._AO[i * 4 + 1] * 255 / 60); }
  const deg = new Uint32Array(n + 1), E = new Set(); for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3]; E.add(a < b ? a * 131072 + b : b * 131072 + a); }
  const ea = []; for (const e of E) { const b = e % 131072, a = (e - b) / 131072; ea.push(a, b); deg[a + 1]++; deg[b + 1]++; } for (let i = 0; i < n; i++) deg[i + 1] += deg[i]; const nb = new Uint32Array(deg[n]), fill = deg.slice(); for (let i = 0; i < ea.length; i += 2) { nb[fill[ea[i]]++] = ea[i + 1]; nb[fill[ea[i + 1]]++] = ea[i]; }
  const smooth = (X, it, w) => { let a = Float32Array.from(X), b = new Float32Array(X.length); for (let t = 0; t < it; t++) { for (let i = 0; i < n; i++) { const q = i * 3, m = w[i] * .5; if (!m) { b[q] = a[q]; b[q + 1] = a[q + 1]; b[q + 2] = a[q + 2]; continue; } const s = deg[i], e = deg[i + 1], c = e - s || 1; let x = 0, y = 0, z = 0; for (let k = s; k < e; k++) { const j = nb[k] * 3; x += a[j]; y += a[j + 1]; z += a[j + 2]; } b[q] = a[q] + (x / c - a[q]) * m; b[q + 1] = a[q + 1] + (y / c - a[q + 1]) * m; b[q + 2] = a[q + 2] + (z / c - a[q + 2]) * m; } [a, b] = [b, a]; } return a; };
  const normals = P => { const N = new Float32Array(n * 3); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; } for (let i = 0; i < n; i++) { const q = i * 3, l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; N[q] /= l; N[q + 1] /= l; N[q + 2] /= l; } return N; };
  const is = re => sk.names.map(s => re.test(s)), fing = is(/^finger/), armB = is(/^(upperarm|lowerarm|wrist|finger)/), headB = is(/^head/), sum = (L, i) => { let s = 0; for (let k = 0; k < 4; k++) if (L[si[i * 4 + k]]) s += sw[i * 4 + k]; return s; };
  const soft = new Float32Array(n), cloth = new Float32Array(n); for (let i = 0; i < n; i++) { soft[i] = mat[i] === 3 ? 0 : Math.max(0, 1 - 2 * sum(fing, i) - 1.6 * sum(headB, i)); cloth[i] = mat[i] === 1 ? 1.6 : 0; }
  const tmp = new Float64Array(16), base = smooth(pos, 40, soft); let rel = null, near = null;
  /* delta mush：把蒙皮後擠壞的關節抹順，再把原本的細節貼回去。每個姿勢第一次用到時算一次，不用另外存檔 */
  const correct = p => {
    rig.solve(p); const SM = sk.names.map((_, i) => new T.Matrix4().compose(rig.P[i], rig.W[i], new V3(1, 1, 1)).multiply(new T.Matrix4().makeTranslation(-rig.H[i].x, -rig.H[i].y, -rig.H[i].z)).elements), P = new Float32Array(n * 3), B = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) { tmp.fill(0); for (let k = 0; k < 4; k++) { const w = sw[i * 4 + k]; if (w) { const e = SM[si[i * 4 + k]]; for (let j = 0; j < 16; j++) tmp[j] += e[j] * w; } } const q = i * 3, x = pos[q], y = pos[q + 1], z = pos[q + 2]; P[q] = tmp[0] * x + tmp[4] * y + tmp[8] * z + tmp[12]; P[q + 1] = tmp[1] * x + tmp[5] * y + tmp[9] * z + tmp[13]; P[q + 2] = tmp[2] * x + tmp[6] * y + tmp[10] * z + tmp[14]; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) B[i * 9 + c * 3 + r] = tmp[c * 4 + r]; }
    const sp = smooth(P, 40, soft), O = new Float32Array(n * 3), D = new Float32Array(n * 3), NB = new Float32Array(n * 3), m3 = new T.Matrix3(), m0 = new T.Matrix3();
    for (let i = 0; i < n; i++) { const q = i * 3, f = mat[i] === 0 ? soft[i] : mat[i] === 3 ? 0 : 1; if (!f) { O[q] = P[q]; O[q + 1] = P[q + 1]; O[q + 2] = P[q + 2]; continue; } m3.fromArray(B, i * 9); if (mat[i] === 0) v.set(pos[q] - base[q], pos[q + 1] - base[q + 1], pos[q + 2] - base[q + 2]).applyMatrix3(m3); else if (rel) { m0.fromArray(rel.B, i * 9).invert(); v.set(rel.P[q] - rel.s[q], rel.P[q + 1] - rel.s[q + 1], rel.P[q + 2] - rel.s[q + 2]).applyMatrix3(m0).applyMatrix3(m3); } else v.set(P[q] - sp[q], P[q + 1] - sp[q + 1], P[q + 2] - sp[q + 2]); O[q] = P[q] + (sp[q] + v.x - P[q]) * f; O[q + 1] = P[q + 1] + (sp[q + 1] + v.y - P[q + 1]) * f; O[q + 2] = P[q + 2] + (sp[q + 2] + v.z - P[q + 2]) * f; }
    let N = normals(O);
    if (!near) { /* 背心每一點記住附近的皮膚，之後都離身一樣遠 */
      near = []; const cell = .022, G = new Map(), key = (x, y, z) => Math.floor(x / cell) * 1e6 + Math.floor(y / cell) * 1e3 + Math.floor(z / cell); for (let i = 0; i < n; i++) { const y = O[i * 3 + 1]; if (mat[i] || y < .95 || y > 1.5 || sum(armB, i) > .45) continue; const g = key(O[i * 3], y, O[i * 3 + 2]); if (G.has(g)) G.get(g).push(i); else G.set(g, [i]); }
      for (let i = 0; i < n; i++) { if (mat[i] !== 1) continue; const x = O[i * 3], y = O[i * 3 + 1], z = O[i * 3 + 2], c = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) (G.get(key(x + a * cell, y + b * cell, z + d * cell)) || []).forEach(j => { const e = Math.hypot(O[j * 3] - x, O[j * 3 + 1] - y, O[j * 3 + 2] - z); if (e < .024) c.push([e, j]); }); if (c.length < 3) continue; c.sort((p, q) => p[0] - q[0]); const s = c.slice(0, 6).map(([e, j]) => [j, 1 / (e + .003) ** 2]), t = s.reduce((p, q) => p + q[1], 0); let hh = 0; s.forEach(q => { q[1] /= t; hh += q[1] * ((x - O[q[0] * 3]) * N[q[0] * 3] + (y - O[q[0] * 3 + 1]) * N[q[0] * 3 + 1] + (z - O[q[0] * 3 + 2]) * N[q[0] * 3 + 2]); }); near.push([i, s, Math.min(hh, y < 1.045 ? .0012 : .0048)]); }
    } else for (let pass = 0; pass < 3; pass++) { const dv = new Float32Array(n * 3); for (const [i, s, want] of near) { const q = i * 3; let hh = 0, x = 0, y = 0, z = 0; for (const [j, w] of s) { const J = j * 3; hh += w * ((O[q] - O[J]) * N[J] + (O[q + 1] - O[J + 1]) * N[J + 1] + (O[q + 2] - O[J + 2]) * N[J + 2]); x += w * N[J]; y += w * N[J + 1]; z += w * N[J + 2]; } if (hh < want) { const l = (want - hh) / (Math.hypot(x, y, z) || 1); dv[q] = x * l; dv[q + 1] = y * l; dv[q + 2] = z * l; } } const e = pass < 2 ? smooth(dv, 3, cloth) : dv; for (let i = 0; i < n * 3; i++) O[i] += e[i]; N = normals(O); }
    for (let i = 0; i < n; i++) { const q = i * 3; m3.fromArray(B, i * 9); const m = m0.copy(m3).transpose(); v.fromArray(N, q).applyMatrix3(m).normalize().toArray(NB, q); m3.invert(); v.set(O[q] - P[q], O[q + 1] - P[q + 1], O[q + 2] - P[q + 2]).applyMatrix3(m3).toArray(D, q); }
    if (!rel) rel = { P: P.slice(), s: sp, B }; return { D, N: NB, O, NO: N };
  };
  const c0 = correct(relaxed), i8 = a => { const o = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(a[i * 3 + k] * 127); return o; }, P0 = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P0[i] = pos[i] + c0.D[i];
  const geo = new T.BufferGeometry(), set = (k, a, s, nn) => geo.setAttribute(k, new T.BufferAttribute(a, s, !!nn)); set('position', P0, 3); set('normal', i8(c0.N), 4, true); set('skinIndex', si, 4); set('skinWeight', sw, 4); set('ao0', Uint8Array.from(A.COLOR_0, x => Math.round(x * 255)), 4, true); const ao1 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { ao1[i * 3] = A._AO[i * 4] * 2; ao1[i * 3 + 1] = mat[i]; ao1[i * 3 + 2] = sum(armB, i); } set('ao1', ao1, 3); set('rpos', c0.O, 3);
  ['A', 'B'].forEach(k => { set('c' + k, new Float32Array(n * 3), 3); set('n' + k, i8(c0.N), 4, true); }); geo.setIndex(new T.BufferAttribute(idx, 1));
  const made = new Map(), peak = (key, p) => { if (!made.has(key)) { const c = correct(p); for (let i = 0; i < n * 3; i++) c.D[i] -= c0.D[i]; made.set(key, { D: c.D, N: i8(c.N) }); } return made.get(key); }; let on = {};
  return { geo, rig, sk, idx, mat, rest: c0.O, restN: c0.NO, correct, peak,
    /* 把某個姿勢的修正放進 A 或 B 槽 */
    use(slot, key, p) { if (on[slot] === key) return; on[slot] = key; const c = peak(key, p); geo.attributes['c' + slot].array.set(c.D); geo.attributes['n' + slot].array.set(c.N); geo.attributes['c' + slot].needsUpdate = geo.attributes['n' + slot].needsUpdate = true; } };
}
void openPose;

/* ---------- 著色 ---------- */
const HOT = 10, VS = `
#include <common>
#include <skinning_pars_vertex>
attribute vec4 ao0;attribute vec3 ao1;attribute vec3 cA,cB,rpos;attribute vec4 nA,nB;uniform vec2 uW,uLift,uHand;uniform mat4 uSM;varying vec3 vN,vW,vR,vAO,vRN;varying float vM,vArm;varying vec4 vS;
void main(){vArm=ao1.z;vec3 objectNormal=normalize(normal.xyz*max(0.,1.-uW.x-uW.y)+nA.xyz*uW.x+nB.xyz*uW.y);vec3 transformed=position+cA*uW.x+cB*uW.y;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*objectNormal);vR=rpos;vRN=normal.xyz;vM=ao1.y;float l=mix(uLift.y,uLift.x,smoothstep(-.05,.05,rpos.x));float hl=mix(uHand.y,uHand.x,smoothstep(-.05,.05,rpos.x)),low=hl*smoothstep(.98,.88,rpos.y);vAO=ao0.rgb*ao0.rgb*mix(1.,ao1.x,max(l,low));if(ao1.y<.5&&rpos.y>.5)vAO=mix(vAO,max(vAO,vec3(.70,.66,.60)),low);vS=uSM*w;gl_Position=projectionMatrix*viewMatrix*w;}`;
const NOISE = `
uniform sampler2D uSh;varying vec4 vS;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shadow(float bias,float rad){vec3 s=vS.xyz/vS.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float a=ign(gl_FragCoord.xy)*6.2832,o=0.;for(int i=0;i<11;i++){float r=sqrt((float(i)+.5)/11.)*rad,t=float(i)*2.39996+a;o+=step(s.z-bias,texture2D(uSh,s.xy+r*vec2(cos(t),sin(t))).r);}vec2 e=min(s.xy,1.-s.xy);return mix(1.,o/11.,smoothstep(0.,.07,min(e.x,e.y)));}
vec3 tone(vec3 c){c=max(c,0.);c=mix(c,c*(1.+c*.18)/(1.+c*.62)*1.28,.65);return pow(c,vec3(1./2.2));}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const FS = NOISE + `
uniform vec3 uKey,uKeyC,uAmb,uRim,uSkin,uTank,uPants,uHair,uLip,uLo,uHi,uPast,uBone;uniform vec4 uA[${HOT}],uB[${HOT}],uP[4],uQ[4];uniform float uSpan,uPull,uPair,uFlip,uT,uDark;
varying vec3 vN,vW,vR,vAO,vRN;varying float vM,vArm;uniform float uArm;
float cap(vec3 p,vec3 a,vec3 b){vec3 d=b-a;float t=clamp(dot(p-a,d)/max(dot(d,d),1e-6),0.,1.);return length(p-a-d*t);}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);bool back=!gl_FrontFacing;if(back)N=-N;float mS=1.-step(.5,vM),mT=step(.5,vM)*(1.-step(1.5,vM)),mP=step(1.5,vM)*(1.-step(2.5,vM)),mH=step(2.5,vM);vec3 p=vR;float px=length(fwidth(p)),ax=abs(p.x);
vec3 alb=uSkin*mS+uTank*mT+uPants*mP+uHair*mH;float gl=0.;
if(mS>.5){float f=ns(p*38.)*.5+ns(p*95.)*.3;alb*=1.+(f-.4)*.06;vec2 k=vec2(ax-.043,p.y-1.548)/vec2(.021,.015);float bl=exp(-dot(k,k))*smoothstep(.07,.12,p.z)*.42+exp(-dot(vec2(ax,p.y-1.541)/vec2(.011,.012),vec2(ax,p.y-1.541)/vec2(.011,.012)))*smoothstep(.13,.155,p.z)*.30;bl+=smoothstep(.075,.09,ax)*smoothstep(1.52,1.54,p.y)*smoothstep(1.62,1.6,p.y)*.30+smoothstep(.06,0.,p.y)*.25;alb=mix(alb,alb*vec3(1.03,.78,.70),clamp(bl,0.,1.));
 if(p.z>.085&&p.y>1.49&&p.y<1.62){float aa=max(px*.8,.00035);
  /* 睫毛：順著闔上的眼縫，中間濃兩端淡 */
  float ex=ax-.0312,ly=__LASH__;float lw=.00062*(1.-.55*pow(abs(ex)/.0165,2.));float lid=1.-smoothstep(lw,lw+aa*1.2,abs(p.y-ly));lid*=smoothstep(.0172,.0150,abs(ex));alb=mix(alb,uHair*1.15,lid*.80);
  /* 眉：外側淡、內側圓，一筆帶過 */
  float bx=ax-.0335,by=__BROW__;float bw=mix(.0021,.0009,smoothstep(-.012,.019,bx));float br=1.-smoothstep(bw*.35,bw+aa,abs(p.y-by));br*=smoothstep(-.0185,-.0125,bx)*smoothstep(.0205,.0125,bx);br*=.72+.28*ns(vec3(p.x*1500.,p.y*420.,0.));alb=mix(alb,uHair*1.3,br*.62);
  /* 唇：柔柔的一層色，邊緣化開 */
  float m=__SEAM__,h=1.-pow(ax/.0245,2.);if(h>0.){float u=p.y>m?(p.y-m)/(.0066*sqrt(h)*(1.-.16*exp(-pow(ax/.0032,2.)))):(m-p.y)/(.0078*sqrt(h));float lp=(1.-smoothstep(.62,1.08,u))*smoothstep(0.,.25,h);alb=mix(alb,uLip,lp*.62);gl=lp*.5;}}}
float fab=mT+mP,fine=1.-smoothstep(.0006,.0022,px);if(fab>.5){float sl=ns(vec3(p.x*60.,p.y*900.,p.z*60.))+ns(vec3(p.x*900.,p.y*60.,p.z*900.)),big=ns(p*22.);alb*=1.+(sl-1.)*.20*fine+(big-.5)*.07;N=normalize(N+(vec3(ns(p*vec3(700.,90.,700.)),ns(p*vec3(90.,700.,90.)),.5)-.5)*.22*fine);}if(mH>.5)alb*=.88+.3*ns(p*160.);
/* 部位：w 是強度，負的是最近幾天的痕跡 */
float gA=0.,gH=0.,pA=0.;if(uSpan>.5&&mH<.5)for(int i=0;i<${HOT};i++){float v=uB[i].w;if(v==0.)continue;float d=cap(p,uA[i].xyz,uB[i].xyz)/uA[i].w;if(v<0.)pA=max(pA,(1.-smoothstep(.3,1.25,d))*-v);else{float r=mix(1.05,1.75,v),g=1.-smoothstep(r*.12,r,d);if(g>gA){gA=g;gH=v*mix(.72,1.,g);}}}
/* 伸展：正在拉長或出力的地方，光沿著方向流 */
if(uPull>.001&&mH<.5){vec3 s=vec3(uPair>.5?ax:p.x*uFlip,p.y,p.z);float d=9.;for(int i=0;i<4;i++)if(uP[i].w>0.)d=min(d,cap(s,uP[i].xyz,uQ[i].xyz)/uP[i].w);float g=(1.-smoothstep(.2,1.,d))*uPull*(uArm>.5?smoothstep(.35,.6,vArm):1.-smoothstep(.45,.75,vArm))*(.86+.14*sin(p.y*70.+uT*2.6));gA=max(gA,g);gH=max(gH,g);}
alb=mix(alb,uPast,pA*(.42-.10*uDark));vec3 gc=mix(uLo,uHi,smoothstep(.1,.95,gH));alb=mix(alb,gc,gA*(.55+.38*gH));
float ndl=dot(N,uKey),sh=shadow(.0016+.003*(1.-max(ndl,0.)),.0075);vec3 wr=mix(vec3(.10),vec3(.38,.20,.13),mS),dif=clamp((ndl+wr)/(1.+wr),0.,1.);dif*=dif*.35+.65;vec3 sc=mix(vec3(sh),pow(vec3(sh),vec3(.62,.95,1.15)),mS),ao=vAO;if(back)ao*=.35;
vec3 col=alb*(ao*uAmb*(.86+.28*(.5+.5*N.y))+uKeyC*dif*sc)+alb*vec3(.13,.04,.018)*mS*smoothstep(-.35,.05,ndl)*smoothstep(.45,.05,ndl)*ao.r;float fr=pow(1.-max(dot(N,V),0.),3.5);vec3 H=normalize(uKey+V);float nh=max(dot(N,H),0.);
col+=uRim*fr*(.35+.65*max(dot(N,normalize(vec3(-uKey.x,.35,-.5))),0.))*ao*1.4*(1.-mH*.5);col+=uKeyC*sc*max(ndl,0.)*(mS*(pow(nh,18.)*(.055+gl*.10)+pow(nh,70.)*(.035+gl*.12))+mH*pow(nh,26.)*.16+fab*fr*.10);col+=gc*gA*(.10+.20*gH)*(1.+uDark*.5);
if(back&&mS>.5&&p.y>1.49&&p.z>.06)col=mix(uSkin,uHair,.72)*(.35+.4*(1.-uDark));gl_FragColor=vec4(tone(col)+(ign(gl_FragCoord.xy+3.)-.5)*.012,1.);}`;
/* 頂點色與臉上的線用的是放鬆站姿的座標；三條曲線照成品模型量的 */
const LINES = { __LASH__: '1.5676+19.*ex*ex+.02*ex', __BROW__: '1.6030-9.5*(bx-.003)*(bx-.003)+.03*bx', __SEAM__: '1.5011+6.5*ax*ax' };
const face = s => Object.keys(LINES).reduce((a, k) => a.replace(k, LINES[k]), s);
const WVS = 'uniform mat4 uSM;varying vec4 vS;varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vS=uSM*w;gl_Position=projectionMatrix*viewMatrix*w;}';
/* 背景：拱形壁龕加一格窗光。牆永遠正對鏡頭，換角度也看得到 */
const WFS = NOISE + `uniform vec3 uWall,uLit,uBg,uCam,uKeyC;uniform float uDark,uMidY,uSize,uFloor;varying vec3 vW,vN;uniform vec3 uRight;
void main(){vec2 p=vec2(dot(vW,uRight),vW.y-uMidY)/uSize;float n=ns(vec3(p*6.,1.))*.5+ns(vec3(p*18.,2.))*.3+ns(vec3(p*64.,3.))*.2;vec3 c=uWall*(1.+(n-.5)*.09);vec2 a=p-vec2(.01,.02);float d=a.y>0.?length(a)-.44:abs(a.x)-.44,k=1.-smoothstep(-.002,.002,d);c*=mix(1.,.90,k);c*=1.-.22*k*exp(-max(-d,0.)*24.)*(.55+.45*smoothstep(-.2,.45,a.y-a.x));c*=1.+.05*(1.-k)*exp(-max(d,0.)*66.);
vec2 w=mat2(.94,.34,-.34,.94)*(p-vec2(.08,.09));float g=smoothstep(.02,-.05,abs(w.x)-.36)*smoothstep(.03,-.06,abs(w.y)-.47);g*=mix(1.,.72,smoothstep(.020,.007,abs(w.x)));g*=mix(1.,.72,smoothstep(.020,.007,abs(w.y-.10)));float sh=shadow(.002,.020);c*=mix(mix(.70,.62,uDark),1.,sh);c+=uLit*g*sh;
c=mix(c,c*vec3(.90,.88,.85),smoothstep(uFloor+.012,uFloor-.004,vW.y));c=mix(uBg,c,smoothstep(1.02,.30,length(p*vec2(1.1,.92))));gl_FragColor=vec4(tone(c)+(ign(gl_FragCoord.xy)-.5)*.014,1.);}`;
const SFS = NOISE + 'uniform vec3 uKey,uKeyC,uAmb,uWood;varying vec3 vW,vN;uniform float uStool;void main(){vec3 N=normalize(vN);float g=ns(vec3(vW.x*22.,vW.y*90.,vW.z*160.));vec3 c=uWood*(.86+.26*g);c*=uAmb*(.34+.16*N.y)+uKeyC*max(dot(N,uKey),0.)*shadow(.004,.008);gl_FragColor=vec4(tone(c),smoothstep(0.,1.,uStool));}';
const THEME = {
  light: { uSkin: '#dfb091', uTank: '#a9b596', uPants: '#4a5f50', uHair: '#43362d', uLip: '#b9705a', uWall: '#e6d8c3', uBg: '#efe5d5', uLo: '#d98a45', uHi: '#a33a20', uPast: '#c07a55', uWood: '#b98d5f', uAmb: [1.02, 1.12, 1.27], uKeyC: [.93, .84, .73], uRim: [.42, .36, .27], uLit: [.13, .105, .065], uDark: 0 },
  dark: { uSkin: '#d3a283', uTank: '#98a586', uPants: '#43574a', uHair: '#3a2f28', uLip: '#a86350', uWall: '#4b4438', uBg: '#24271f', uLo: '#e39a48', uHi: '#bf4426', uPast: '#d0835a', uWood: '#8d6b48', uAmb: [.47, .49, .50], uKeyC: [1.10, .90, .67], uRim: [.40, .31, .20], uLit: [.11, .075, .036], uDark: 1 }
};
/* 線與箭頭的顏色：明暗各一 */
export const INK = { light: { arrow: '#b8652f', near: '#8a6040', seam: '#fff6e6', bone: '#fffaf0' }, dark: { arrow: '#f3dcae', near: '#fff3dc', seam: '#f1e2c6', bone: '#f6ead2' } };

/* ---------- 唯一的 WebGL ---------- */
export class Stage {
  constructor(buf) {
    this.fig = build(buf); const f = this.fig, cv = this.cv = document.createElement('canvas'), gl = this.gl = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'low-power' }); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.autoClear = false; gl.setPixelRatio(1); this.lost = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (this.onlost) this.onlost(); }); cv.addEventListener('webglcontextrestored', () => { this.lost = false; this.last = ''; if (this.onback) this.onback(); });
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(22, 1, .1, 30); this.bones = f.sk.names.map(() => new T.Bone()); f.sk.parent.forEach((p, i) => { if (p >= 0) this.bones[p].add(this.bones[i]); }); this.skel = new T.Skeleton(this.bones, f.rig.H.map(h => new T.Matrix4().makeTranslation(-h.x, -h.y, -h.z)));
    const v4 = k => ({ value: Array.from({ length: k }, () => new T.Vector4()) }), u = this.u = { uW: { value: new T.Vector2() }, uLift: { value: new T.Vector2() }, uHand: { value: new T.Vector2() } /* 手離開身側多少：手垂著時烘的暗處要收掉 */, uSM: { value: new T.Matrix4() }, uSh: { value: null }, uKey: { value: new V3() }, uSpan: { value: 0 }, uA: v4(HOT), uB: v4(HOT), uP: v4(4), uQ: v4(4), uPull: { value: 0 }, uPair: { value: 0 }, uFlip: { value: 1 }, uT: { value: 0 }, uMidY: { value: 1.2 }, uSize: { value: 1.2 }, uFloor: { value: 0 }, uRight: { value: new V3(1, 0, 0) }, uStool: { value: 0 }, uArm: { value: 0 }, uCam: { value: new V3() }, uBone: { value: new T.Color() } };
    Object.keys(THEME.light).forEach(k => { u[k] = { value: k === 'uDark' ? 0 : Array.isArray(THEME.light[k]) ? new V3() : new T.Color() }; });
    this.lc = new T.OrthographicCamera(-1, 1, 1, -1, .3, 6); const rt = this.rt = new T.WebGLRenderTarget(1024, 1024, { depthTexture: new T.DepthTexture(1024, 1024, T.UnsignedIntType) }); rt.depthTexture.minFilter = rt.depthTexture.magFilter = T.NearestFilter;
    const mk = o => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, side: T.DoubleSide, ...o }); this.skin = mk({ fragmentShader: face(FS) }); this.depth = mk({ fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', colorWrite: false });
    const m = this.mesh = new T.SkinnedMesh(f.geo, this.skin); m.frustumCulled = false; m.add(this.bones[0]); m.bind(this.skel, new T.Matrix4()); this.scene.add(m);
    this.wall = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShaderMaterial({ uniforms: u, vertexShader: WVS, fragmentShader: WFS })); this.scene.add(this.wall);
    const st = this.stool = new T.Group(), wood = new T.ShaderMaterial({ transparent: true, uniforms: u, vertexShader: WVS, fragmentShader: SFS }), cy = (r0, r1, h, x, y, z, s) => { const c = new T.Mesh(new T.CylinderGeometry(r0, r1, h, s || 40), wood); c.position.set(x, y, z); st.add(c); return c; }; cy(.165, .158, .034, 0, .474, -.12); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const c = cy(.013, .017, .47, a * .112, .232, -.12 + b * .112, 14); c.rotation.set(b * .07, 0, -a * .07); }); this.scene.add(st);
    this.extra = new T.Group(); this.scene.add(this.extra); this.theme('light'); this.last = '';
  }
  theme(t) { if (this.th === t) return; this.th = t; Object.entries(THEME[t]).forEach(([k, v]) => { const x = this.u[k]; if (k === 'uDark') x.value = v; else if (Array.isArray(v)) x.value.set(...v); else x.value.set(v); }); }
  pose(sol) { const R = this.fig.rig, H = R.H, P = this.fig.sk.parent; this.bones.forEach((b, i) => { b.quaternion.copy(sol.rot[i]); b.position.copy(H[i]); if (P[i] >= 0) b.position.sub(H[P[i]]); else b.position.add(sol.root); }); }
  light(dir, mid, half) { const c = this.lc; this.u.uKey.value.set(...dir).normalize(); c.left = c.bottom = -half; c.right = c.top = half; c.position.copy(this.u.uKey.value).multiplyScalar(3).add(new V3(...mid)); c.lookAt(...mid); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.u.uSM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); }
  /* 畫一張：o { w, h 實際像素、eye、to、wall 要不要背景、fov }，畫完貼到 ctx */
  draw(ctx, o) {
    if (this.lost) return; const g = this.gl, c = this.cam, { w, h } = o, s = g.getSize(new T.Vector2()); if (s.x < w || s.y < h) g.setSize(Math.max(s.x, w), Math.max(s.y, h), false); const H = this.cv.height;
    c.fov = o.fov || 22; c.aspect = w / h; c.position.set(...o.eye); c.up.set(0, 1, 0); c.lookAt(...o.to); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.wall.visible = !!o.wall; this.stool.visible = this.u.uStool.value > .01;
    if (o.wall) { const e = new V3(...o.eye), t = new V3(...o.to), d = t.clone().sub(e); d.y = 0; d.normalize(); this.wall.position.set(...o.mid).addScaledVector(d, o.wall); this.wall.lookAt(this.wall.position.clone().sub(d)); this.u.uRight.value.set(-d.z, 0, d.x); this.u.uMidY.value = o.mid[1]; this.u.uSize.value = o.size; }
    this.light(o.key, o.mid || o.to, o.half || .8); const wall = this.wall.visible, ex = this.extra.visible, mats = this.mesh.material; this.mesh.material = this.depth; this.wall.visible = this.extra.visible = false; this.u.uSh.value = null; g.setRenderTarget(this.rt); g.clear(); g.render(this.scene, this.lc); g.setRenderTarget(null); this.u.uSh.value = this.rt.depthTexture; this.mesh.material = mats; this.wall.visible = wall; this.extra.visible = ex;
    g.setViewport(0, 0, w, h); g.setScissor(0, 0, w, h); g.setScissorTest(true); g.clear(); g.render(this.scene, c); g.setScissorTest(false); ctx.clearRect(0, 0, w, h); ctx.drawImage(this.cv, 0, H - h, w, h, 0, 0, w, h);
  }
  /* 世界座標 → 這張圖上的位置（0 到 1）與深度 */
  project(p) { const q = new V3(...p).project(this.cam); return [q.x * .5 + .5, .5 - q.y * .5, q.z]; }
  ray(x, y) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), this.cam); return r.ray; }
  /* 點在站姿的身體上哪裡：回 { p, n, mat } */
  hit(ray) { const { idx, rest: R, restN: N, mat } = this.fig, a = new V3(), b = new V3(), c = new V3(), h = new V3(); let best = Infinity, out = null; for (let t = 0; t < idx.length; t += 3) { a.fromArray(R, idx[t] * 3); b.fromArray(R, idx[t + 1] * 3); c.fromArray(R, idx[t + 2] * 3); if (ray.intersectTriangle(a, b, c, false, h)) { const d = h.distanceTo(ray.origin); if (d < best) { best = d; const q = idx[t] * 3; out = { p: h.toArray(), n: [N[q], N[q + 1], N[q + 2]], mat: mat[idx[t]], d }; } } } return out; }
}
export { T, HOT };
