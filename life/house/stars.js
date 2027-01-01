/* 真的夜空：星星、星座、行星、月亮照台北此刻的位置；偶爾有流星。站在陽台點一顆，說它是誰。星表是 d3-celestial 的（BSD，見 ../CREDITS.md） */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {ST, stencil} = await import('./shaders.js' + V);

const D2R = Math.PI / 180,
  FARZ = 'gl_Position.z=gl_Position.w*.99985;',
  CARD_MS = 25000; // 星星的介紹留多久
export function makeStars(H, SD) {
  const {scene, cam, stage, U, V3, st, wrap, SKY, pick} = H;
  const LAT = 25.04 * D2R,
    LON = 121.56,
    AZ0 = 270 * D2R; // 台北；窗戶朝正西
  const add2 = (o, ro) => {
    o.frustumCulled = false;
    o.renderOrder = ro;
    scene.add(o);
    return o;
  };
  // 赤道座標 → 房間座標（x 右＝北、y 前＝西、z 上）
  function eqMat(ms) {
    const d = ms / 864e5 + 2440587.5 - 2451545,
      L = ((280.46061837 + 360.98564736629 * d + LON) % 360) * D2R,
      cL = Math.cos(L),
      sL = Math.sin(L),
      cp = Math.cos(LAT),
      sp = Math.sin(LAT),
      cA = Math.cos(AZ0),
      sA = Math.sin(AZ0);
    const n = [-sp * cL, -sp * sL, cp],
      e = [-sL, cL, 0],
      u = [cp * cL, cp * sL, sp];
    return {r: n.map((v, i) => -v * sA + e[i] * cA), f: n.map((v, i) => v * cA + e[i] * sA), u, d};
  }
  const mul = (M, v) => [M.r[0] * v[0] + M.r[1] * v[1] + M.r[2] * v[2], M.f[0] * v[0] + M.f[1] * v[1] + M.f[2] * v[2], M.u[0] * v[0] + M.u[1] * v[1] + M.u[2] * v[2]];
  const sph = (ra, de) => [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)],
    EPS = 23.4393 * D2R;
  const ecl = (l, b) => {
    const x = Math.cos(b) * Math.cos(l),
      y = Math.cos(b) * Math.sin(l),
      z = Math.sin(b);
    return [x, y * Math.cos(EPS) - z * Math.sin(EPS), y * Math.sin(EPS) + z * Math.cos(EPS)];
  };
  function sunL(d) {
    const g = (357.528 + 0.9856003 * d) * D2R;
    return (280.46 + 0.9856474 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R;
  }
  function moonLB(d) {
    const s = x => Math.sin(x * D2R),
      L = 218.316 + 13.176396 * d,
      M = 134.963 + 13.064993 * d,
      F = 93.272 + 13.22935 * d,
      D = 297.85 + 12.190749 * d,
      Ms = 357.528 + 0.9856003 * d;
    return [
      (L + 6.289 * s(M) + 1.274 * s(2 * D - M) + 0.658 * s(2 * D) + 0.214 * s(2 * M) - 0.186 * s(Ms) - 0.114 * s(2 * F)) * D2R,
      (5.128 * s(F) + 0.281 * s(M + F) + 0.278 * s(M - F) + 0.173 * s(2 * D - F)) * D2R,
    ];
  }
  // 行星（JPL 近似軌道根數）
  const PL = {
    水星: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 149472.67411175, 0.16047689, -0.12534081],
    金星: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 58517.81538729, 0.00268329, -0.27769418],
    火星: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 19140.30268499, 0.44441088, -0.29257343],
    木星: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, 3034.74612775, 0.21252668, 0.20469106],
    土星: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, 1222.49362201, -0.41897216, -0.28867794],
  };
  const EARTH = [1.00000261, 0.01671123, 0, 100.46457166, 102.93768193, 0, 35999.37244981, 0.32327364, 0];
  const PI_ = {
      水星: '離太陽最近的行星，只在日出前或日落後短短出現。',
      金星: '除了月亮以外，夜空裡最亮的天體，古人叫太白。',
      火星: '帶著紅色的行星，紅是因為表面都是鐵鏽。',
      木星: '最大的行星，用普通雙筒望遠鏡就看得到旁邊幾顆衛星。',
      土星: '有光環的行星，用小型天文望遠鏡就看得到環。',
    },
    PM_ = {水星: 0, 金星: -4, 火星: 0.6, 木星: -2.3, 土星: 0.8};
  function helio(e, d) {
    const T = d / 36525,
      a = e[0],
      ec = e[1],
      I = e[2] * D2R,
      L = e[3] + e[6] * T,
      W = e[4] + e[7] * T,
      N = (e[5] + e[8] * T) * D2R,
      w = W * D2R - N;
    let M = wrap(((L - W) % 360) * D2R),
      E = M;
    for (let i = 0; i < 8; i++) E = M + ec * Math.sin(E);
    const x = a * (Math.cos(E) - ec),
      y = a * Math.sqrt(1 - ec * ec) * Math.sin(E),
      cw = Math.cos(w),
      sw = Math.sin(w),
      cN = Math.cos(N),
      sN = Math.sin(N),
      ci = Math.cos(I),
      si = Math.sin(I);
    return [(cw * cN - sw * sN * ci) * x + (-sw * cN - cw * sN * ci) * y, (cw * sN + sw * cN * ci) * x + (-sw * sN + cw * cN * ci) * y, sw * si * x + cw * si * y];
  }
  // 星
  let starU, starG, starO;
  const raw = Uint8Array.from(atob(SD.s), c => c.charCodeAt(0)),
    dv = new DataView(raw.buffer),
    SN = SD.n,
    SV = [];
  {
    const P = new Float32Array((SN + 5) * 12),
      K = new Float32Array((SN + 5) * 8),
      Cc = new Float32Array((SN + 5) * 12),
      I = [];
    for (let i = 0; i < SN + 5; i++) {
      let v = [0, 0, -1],
        m = 9,
        bv = 0.6;
      if (i < SN) {
        v = sph((dv.getInt16(i * 6, true) / 32767) * Math.PI, ((dv.getInt16(i * 6 + 2, true) / 32767) * Math.PI) / 2);
        m = dv.getUint8(i * 6 + 4) / 30 - 1.6;
        bv = dv.getUint8(i * 6 + 5) / 100 - 0.4;
        SV.push([v, m]);
      }
      const t = Math.max(0, Math.min(1, (bv + 0.3) / 1.9)),
        col = t < 0.35 ? [0.74 + (0.26 * t) / 0.35, 0.84 + (0.14 * t) / 0.35, 1] : [1, 0.98 - (0.34 * (t - 0.35)) / 0.65, 1 - (0.62 * (t - 0.35)) / 0.65];
      for (let k = 0; k < 4; k++) {
        P.set(v, (i * 4 + k) * 3);
        K.set([k, m], (i * 4 + k) * 2);
        Cc.set(col, (i * 4 + k) * 3);
      }
      I.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('k', new THREE.BufferAttribute(K, 2));
    g.setAttribute('col', new THREE.BufferAttribute(Cc, 3));
    g.setIndex(I);
    starU = {mr: {value: V3(1, 0, 0)}, mf: {value: V3(0, 1, 0)}, mu: {value: V3(0, 0, 1)}, px: {value: V3(1, 1, 1)}, moon: {value: V3(0, 0, -1)}, hi: {value: V3(0, 0, -1)}};
    starG = g;
    starO = add2(
      new THREE.Mesh(
        g,
        stencil(
          new THREE.ShaderMaterial({
            uniforms: Object.assign(starU, U),
            transparent: true,
            depthWrite: false,
            vertexShader: `attribute vec2 k; attribute vec3 col; uniform float ov; uniform vec3 mr,mf,mu,px,moon,hi,w; uniform sampler2D cl2;
  uniform float time; varying vec2 c; varying vec4 q; void main(){ vec3 d=vec3(dot(mr,position),dot(mf,position),dot(mu,position));
  c=vec2(mod(k.x,2.),floor(k.x*.5))*2.-1.; float m=k.y; float b=clamp(pow(10.,-.4*(m-1.2)*.62),0.,3.2);
  vec4 p=projectionMatrix*viewMatrix*vec4(d*20.+cameraPosition,1.); float r=(1.55+2.5*pow(b,.6))*px.z; p.xy+=c*r/px.xy*2.*p.w; gl_Position=p; ${FARZ}
  float az=atan(d.x,d.y); float cl=texture2D(cl2,vec2(az/6.2831853+.5,clamp(asin(clamp(d.z,0.,1.))/1.11701,0.,1.))).a;
  cl*=smoothstep(.03,.16,cl)*smoothstep(1.10,.98,asin(clamp(d.z,0.,1.))); float hs=dot(d,hi)>.99995?1.:0.;
  float tw=.80+.20*sin(time*(2.+fract(position.x*91.)*4.)+position.y*400.)*(1.-.6*d.z); float a=clamp(.34+b*1.0,0.,1.)*tw*smoothstep(.0,.10,d.z)*(1.-.8*cl)*(1.-ov)*w.z;
  if(dot(d,moon)>.9992) a=0.; if(d.z<.0) gl_Position=vec4(2.,2.,2.,1.); q=vec4(col,max(a,hs*w.z));
  }`,
            fragmentShader: `precision highp float; varying vec2 c; varying vec4 q; void main(){ float r=length(c); float a=exp(-r*r*5.5)+.18*exp(-r*2.2)*(1.-r);
  if(r>1.) discard; gl_FragColor=vec4(mix(q.rgb,vec3(1.),exp(-r*r*9.)*.75),clamp(a,0.,1.)*q.a);
  }`,
          }),
          ST.NotEqual,
        ),
      ),
      5.2,
    );
  }
  // 星座連線（點到才浮出來）
  const conM = new THREE.ShaderMaterial({
    uniforms: Object.assign({op: {value: 0}}, {mr: starU.mr, mf: starU.mf, mu: starU.mu}, U),
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform vec3 mr,mf,mu; varying float z; void main(){ vec3 d=vec3(dot(mr,position),dot(mf,position),dot(mu,position));
  z=d.z; gl_Position=projectionMatrix*viewMatrix*vec4(d*20.+cameraPosition,1.); ${FARZ} }`,
    fragmentShader: `precision highp float; uniform float op; varying float z; void main(){ gl_FragColor=vec4(1.,.95,.82,op*.55*smoothstep(0.,.05,z)); }`,
  });
  const conO = add2(new THREE.LineSegments(new THREE.BufferGeometry(), stencil(conM, ST.NotEqual)), 5.3);
  conO.visible = false;
  let conTo = 0,
    aim = null; // 鏡頭正要轉過去的方向
  /* 星座有一部分在畫面外：鏡頭轉到看得到整個星座 */
  function aimAt(lines) {
    const D = [];
    for (const l of lines) for (let i = 0; i + 1 < l.length; i += 2) D.push(mul(EM, sph((l[i] / 10) * D2R, (l[i + 1] / 10) * D2R)));
    const m = [0, 1, 2].map(i => D.reduce((a, v) => a + v[i], 0)),
      n = Math.hypot(...m) || 1,
      [x, y, z] = m.map(v => v / n);
    const out = D.some(v => {
      const q = V3(...v)
        .multiplyScalar(20)
        .add(cam.position)
        .project(cam);
      return v[2] > 0 && (q.z > 1 || Math.abs(q.x) > 0.9 || q.y > 0.82 || q.y < -0.35);
    });
    if (out && z > 0.05) aim = {yaw: Math.atan2(x, y), pitch: Math.min(80 * D2R, Math.max(0.12, Math.asin(z) - st.fov * D2R * 0.13))};
  }
  function showCon(id) {
    const c = SD.C[id];
    if (!c) {
      conTo = 0;
      return;
    }
    aimAt(c);
    const P = [];
    for (const l of c)
      for (let i = 0; i + 3 < l.length; i += 2) {
        P.push(...sph((l[i] / 10) * D2R, (l[i + 1] / 10) * D2R), ...sph((l[i + 2] / 10) * D2R, (l[i + 3] / 10) * D2R));
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    conO.geometry.dispose();
    conO.geometry = g;
    conO.visible = true;
    conM.uniforms.op.value = 0;
    conTo = 1;
  }
  // 月亮：真的位置與月相；沒升起就沒有月光
  const moon = {dir: [0, 0, -1], ill: 0, age: 0, name: ''};
  let EM = null,
    plan = [];
  const base2 = {sunCol: SKY[2].sunCol, glow: SKY[2].glow, glit: SKY[2].glit},
    hx = (h, k) =>
      '#' +
      [1, 3, 5]
        .map(i =>
          Math.round(parseInt(h.substr(i, 2), 16) * k)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('');
  function sky() {
    const ms = Date.now();
    EM = eqMat(ms);
    starU.mr.value.set(...EM.r);
    starU.mf.value.set(...EM.f);
    starU.mu.value.set(...EM.u);
    const sl = sunL(EM.d),
      [ml, mb] = moonLB(EM.d),
      me = ecl(ml, mb),
      se = ecl(sl, 0),
      md = mul(EM, me),
      sd = mul(EM, se);
    {
      md[2] -= 0.0166 * Math.sqrt(1 - md[2] * md[2]);
      const n = Math.hypot(...md);
      for (let i = 0; i < 3; i++) md[i] /= n;
    }
    moon.dir = md;
    const el = ((((ml - sl) / D2R) % 360) + 360) % 360;
    moon.ill = (1 - Math.cos(el * D2R) * Math.cos(mb)) / 2;
    moon.age = (el / 360) * 29.53;
    moon.name = el < 8 || el > 352 ? '新月' : el < 82 ? '眉月' : el < 98 ? '上弦月' : el < 172 ? '盈凸月' : el < 188 ? '滿月' : el < 262 ? '虧凸月' : el < 278 ? '下弦月' : '殘月';
    U.mSun.value.set(...sd);
    const up = Math.max(0, Math.min(1, (md[2] + 0.01) / 0.06)),
      k = up * (0.25 + 0.75 * Math.pow(moon.ill, 0.7));
    SKY[2].sun = up > 0 ? md : [0, 0.05, -1];
    SKY[2].sunCol = hx(base2.sunCol, up);
    SKY[2].glow = hx(base2.glow, Math.min(1, k) * 0.8);
    SKY[2].glit = base2.glit * k;
    starU.moon.value.set(...md);
    const gN = mul(EM, sph(192.86 * D2R, 27.13 * D2R)),
      gC = mul(EM, sph(266.4 * D2R, -28.94 * D2R));
    U.gN.value.set(...gN);
    U.gC.value.set(...gC);
    const eh = helio(EARTH, EM.d);
    plan = Object.keys(PL).map(n => {
      const h = helio(PL[n], EM.d),
        g = [h[0] - eh[0], h[1] - eh[1], h[2] - eh[2]],
        r = Math.hypot(...g);
      return {n, v: ecl(Math.atan2(g[1], g[0]), Math.asin(g[2] / r)), m: PM_[n]};
    });
    const p = starG.attributes.position,
      kk = starG.attributes.k;
    plan.forEach((o, i) => {
      for (let j = 0; j < 4; j++) {
        const q = (SN + i) * 4 + j;
        p.array.set(o.v, q * 3);
        kk.array[q * 2] = j;
        kk.array[q * 2 + 1] = o.m;
      }
    });
    p.needsUpdate = kk.needsUpdate = true;
    H.relight();
  }
  // 流星
  const metU = {a: {value: V3(0, 1, 1)}, b: {value: V3(0, 1, 1)}, p: {value: 0}, px: starU.px};
  const metO = add2(
    new THREE.Mesh(
      (() => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        return g;
      })(),
      stencil(
        new THREE.ShaderMaterial({
          uniforms: Object.assign(metU, U),
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader: `uniform vec3 a,b,px; uniform float p; varying vec2 v; void main(){ v=position.xy; float h=clamp(p*1.35,0.,1.), t=clamp(p*1.35-.42,0.,1.);
  vec3 A=normalize(mix(a,b,t)), B=normalize(mix(a,b,h)); vec4 ca=projectionMatrix*viewMatrix*vec4(A*20.+cameraPosition,1.), cb=projectionMatrix*viewMatrix*vec4(B*20.+cameraPosition,1.);
  vec2 sa=ca.xy/ca.w*px.xy, sb=cb.xy/cb.w*px.xy; vec2 n=normalize(vec2(-(sb-sa).y,(sb-sa).x)+1e-5);
  vec4 q=mix(ca,cb,position.x); q.xy+=n*position.y*(.6+1.5*position.x)*px.z*2./px.xy*q.w; gl_Position=q;
  if(ca.w<0.||cb.w<0.) gl_Position=vec4(2.,2.,2.,1.); ${FARZ} }`,
          fragmentShader: `precision highp float; uniform float p; uniform vec3 w; varying vec2 v; void main(){ float a=pow(v.x,1.8)*(1.-v.y*v.y)*smoothstep(0.,.08,p)*smoothstep(1.,.72,p);
  gl_FragColor=vec4(mix(vec3(.75,.86,1.),vec3(1.),v.x),a*w.z); }`,
        }),
        ST.NotEqual,
      ),
    ),
    5.4,
  );
  metO.visible = false;
  let metT = 18 + Math.random() * 50,
    metA = 0;
  function meteor() {
    const az = (Math.random() - 0.5) * 1.5,
      el = 0.42 + Math.random() * 0.5,
      d = (Math.random() < 0.5 ? -1 : 1) * (0.18 + Math.random() * 0.28),
      f = (z, e) => [Math.sin(z) * Math.cos(e), Math.cos(z) * Math.cos(e), Math.sin(e)];
    metU.a.value.set(...f(az, el));
    metU.b.value.set(...f(az + d, el - 0.12 - Math.random() * 0.16));
    metA = 1e-3;
    metO.visible = true;
  }
  // 點天空：這顆是誰
  const card = stage.querySelector('.h-star');
  let cardOn = false,
    cardOf = '', // 正在介紹哪一顆
    cardT = 0;
  const hideStar = () => {
    if (!cardOn) return false;
    cardOn = false;
    aim = null;
    clearTimeout(cardT);
    card.classList.remove('on');
    conTo = 0;
    starU.hi.value.set(0, 0, -1);
    H.dirty = 2;
    return true;
  };
  function showStar(id, t, sub, txt, dir, con) {
    cardOn = true;
    H.note('', 0); // 有介紹了，提示就收掉
    cardOf = id;
    aim = null;
    clearTimeout(cardT);
    cardT = setTimeout(hideStar, CARD_MS);
    card.innerHTML = '';
    for (const [c, x] of [
      ['n', t],
      ['s', sub],
      ['x', txt],
    ])
      if (x) {
        const e = document.createElement('div');
        e.className = c;
        e.textContent = x;
        card.appendChild(e);
      }
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = '收起';
    x.setAttribute('aria-label', '收起星星介紹');
    x.onclick = hideStar;
    card.appendChild(x);
    card.classList.add('on');
    starU.hi.value.set(...dir);
    con ? showCon(con) : (conTo = 0);
    H.dirty = 2;
    H.kick();
  }
  function tapSky(x, y, wide, tall) {
    if (st.y < 2.1 || H.mode !== 2 || U.ov.value > 0.6) return false;
    pick.setFromCamera(new THREE.Vector2((x / wide) * 2 - 1, -(y / tall) * 2 + 1), cam);
    const d = pick.ray.direction;
    if (d.z < 0.02) {
      return hideStar();
    }
    const dot = v => v[0] * d.x + v[1] * d.y + v[2] * d.z,
      ang = v => Math.acos(Math.min(1, dot(v))) / D2R;
    if (moon.dir[2] > 0 && ang(moon.dir) < 3.5) {
      if (cardOn && cardOf === 'moon') return hideStar();
      const az = ((Math.atan2(moon.dir[0], moon.dir[1]) + AZ0) / D2R + 360) % 360;
      showStar(
        'moon',
        '月亮',
        moon.name + '・亮面 ' + Math.round(moon.ill * 100) + '%',
        '現在在' +
          ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][Math.round(az / 45) % 8] +
          '方，高度 ' +
          Math.round(Math.asin(moon.dir[2]) / D2R) +
          ' 度。它每天大約晚 50 分鐘升起。',
        moon.dir,
      );
      return true;
    }
    let best = null,
      bs = 13;
    for (const p of plan) {
      const v = mul(EM, p.v);
      if (v[2] < 0.02) continue;
      const a = ang(v) - 2.5;
      if (a < bs) {
        bs = a;
        best = {p, v};
      }
    }
    SD.N.forEach((n, i) => {
      const v = mul(EM, SV[i][0]);
      if (v[2] < 0.02) return;
      const a = ang(v) + SV[i][1] * 1.1;
      if (a < bs) {
        bs = a;
        best = {n, v};
      }
    });
    if (!best) return hideStar();
    const id = best.p ? best.p.n : best.n[1] + best.n[2];
    if (cardOn && (ang(best.v) > 3.2 || cardOf === id)) return hideStar(); // 開著的時候：點別處、再點同一顆都是收起
    if (best.p) showStar(id, best.p.n, '行星', PI_[best.p.n], best.v);
    else {
      const n = best.n,
        z = SD.Z[n[2]] || '';
      showStar(id, n[0] || n[1] || z, (n[1] && n[0] ? n[1] + '・' : '') + z, [n[4], SD.I[n[2]]].filter(Boolean).join('\n') || '視星等 ' + n[3] + '，屬於' + z + '。', best.v, n[2]);
    }
    return true;
  }

  let wait = 0,
    hinted = false;
  function step(dt) {
    if (aim) {
      if (H.held || H.walk || !cardOn) aim = null;
      else {
        const f = H.still ? 1 : 1 - Math.exp(-dt * 2.6),
          dy = wrap(aim.yaw - st.yaw),
          dp = aim.pitch - st.pitch;
        st.vy = st.vp = 0;
        st.yaw = wrap(st.yaw + dy * f);
        st.pitch += dp * f;
        H.dirty = 2;
        if (Math.abs(dy) + Math.abs(dp) < 0.004) aim = null;
      }
    }
    const k = H.renderer.getPixelRatio();
    starU.px.value.set(stage.clientWidth * k, stage.clientHeight * k, k); // 星星的大小用實際像素算
    wait -= dt;
    if (wait <= 0) {
      wait = 20;
      sky();
    }
    const night = H.mw[2] > 0.5 && U.ov.value < 0.6;
    starO.visible = H.mw[2] > 0.01 && U.ov.value < 0.98;
    if (conO.visible) {
      const o = conM.uniforms.op;
      o.value += (conTo - o.value) * Math.min(1, dt * 3);
      if (conTo === 0 && o.value < 0.02) conO.visible = false;
    }
    metT -= dt;
    if (metT <= 0 && !metA && night && st.room !== 'entry') {
      meteor();
      metT = 45 + Math.random() * 80;
    }
    if (metA) {
      metA += dt / 1.05;
      metU.p.value = metA;
      if (metA >= 1) {
        metA = 0;
        metO.visible = false;
      }
    }
    if (cardOn && (H.walk || st.y < 2.1 || H.mode !== 2)) hideStar();
    if (!hinted && !H.walk && st.spot === 'sea' && night) {
      hinted = true;
      H.note('點一顆亮星，看它是誰', 4200);
    }
  }
  return {step, tapSky, hideStar, uniforms: starU, open: () => cardOn, busy: () => aim || metA || (conO.visible && Math.abs(conTo - conM.uniforms.op.value) > 0.02)};
}
