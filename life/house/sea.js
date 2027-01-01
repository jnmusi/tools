/* 海上的東西：照時間走的大小船與船燈、遠遠出水的海豚 */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {ST, stencil} = await import('./shaders.js' + V),
  {fishBoat, squidBoat, sailBoat, dolphin} = await import('./hulls.js' + V);

const FARZ = 'gl_Position.z=gl_Position.w*.99985;';
export function makeSea(H, starU) {
  const {scene, U, V3} = H;
  const add2 = (o, ro) => {
    o.frustumCulled = false;
    o.renderOrder = ro;
    scene.add(o);
    return o;
  };
  // 船：位置照時間走，大船在海平線上，漁船和帆船也在一公里多以外；往左（南）看到紅燈，往右（北）看到綠燈
  const SHIPS = [],
    B = (P, C, I, x0, z0, x1, z1, c, x2 = x0, x3 = x1) => {
      const o = P.length / 3;
      P.push(x0, 0, z0, x1, 0, z0, x3, 0, z1, x2, 0, z1);
      for (let i = 0; i < 4; i++) C.push(...c);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
  function hull(kind) {
    const P = [],
      C = [],
      I = [],
      b = (...a) => B(P, C, I, ...a),
      W = [0.93, 0.92, 0.88],
      R = [0.46, 0.17, 0.13],
      D = [0.14, 0.17, 0.2];
    let L = []; // 船頭朝 +x；燈：[x,z,顏色,大小]
    const w = [1, 0.95, 0.82],
      r = [1, 0.22, 0.16],
      g = [0.25, 1, 0.55],
      y = [1, 0.78, 0.45];
    if (kind === 'box') {
      b(-150, 0, 150, 3, R, -150, 152);
      b(-150, 3, 152, 15, D, -150, 162);
      const cs = [
        [0.62, 0.25, 0.18],
        [0.2, 0.35, 0.42],
        [0.72, 0.6, 0.36],
        [0.3, 0.42, 0.33],
        [0.55, 0.55, 0.53],
        [0.44, 0.24, 0.22],
      ];
      let q = 7;
      for (let x = -128; x < 128; x += 14.5) {
        if (x > -108 && x < -86) continue;
        const h = 3 + ((q = (q * 31 + 11) % 97) % 4);
        for (let k = 0; k < h; k++) b(x, 15 + k * 4.6, x + 13.6, 15 + k * 4.6 + 4.3, cs[(q + k * 5) % 6]);
      }
      b(-107, 15, -90, 46, W);
      b(-109, 41, -88, 45, W);
      b(-101, 46, -95, 54, [0.8, 0.45, 0.2]);
      L = [
        [110, 40, w, 1.5],
        [-98, 56, w, 1.7],
        [-98, 48, y, 1.1],
        [-104, 30, y, 0.9],
        [-93, 30, y, 0.9],
        [0, 17, 0, 1.2],
      ];
    }
    if (kind === 'tank') {
      b(-120, 0, 120, 2.5, R, -120, 122);
      b(-120, 2.5, 122, 11, [0.2, 0.13, 0.12], -120, 132);
      b(-112, 11, -92, 33, W);
      b(-98, 33, -93, 41, [0.2, 0.25, 0.3]);
      for (let x = -70; x < 100; x += 34) b(x, 11, x + 1.6, 20, [0.7, 0.68, 0.6]);
      b(-80, 12.5, 110, 13.4, [0.55, 0.3, 0.2]);
      L = [
        [108, 24, w, 1.4],
        [-101, 38, w, 1.6],
        [-107, 24, y, 1],
        [-97, 24, y, 1],
        [0, 13, 0, 1.2],
      ];
    }
    if (kind === 'ferry') {
      b(-62, 0, 60, 2, D, -62, 62);
      b(-62, 2, 62, 9, W, -62, 72);
      b(-56, 9, 44, 13.5, W, -55, 41);
      b(-50, 13.5, 34, 18, W, -48, 30);
      b(10, 18, 28, 22, W, 12, 25);
      b(-34, 18, -24, 26, [0.8, 0.42, 0.28], -36, -27);
      for (let x = -52; x < 40; x += 4.6) {
        b(x, 10.4, x + 2.8, 12.2, [0.24, 0.32, 0.36]);
        if (x > -46 && x < 26) b(x, 14.8, x + 2.8, 16.6, [0.24, 0.32, 0.36]);
      }
      L = [
        [24, 25, w, 1.4],
        [-30, 28, w, 1.3],
        [0, 19, 0, 1.1],
      ];
      for (let x = -50; x < 42; x += 11.5) L.push([x, 11.3, y, 0.95]);
      for (let x = -42; x < 28; x += 14) L.push([x, 15.7, y, 0.85]);
    }
    /* 這三種的形狀在 hulls.js，這裡只有燈 */
    if (kind === 'fish')
      L = [
        [-3.2, 10.4, w, 1.0],
        [-1.4, 5.6, 0, 0.9],
        [-6, 4.6, y, 0.8],
      ];
    if (kind === 'squid') {
      const s = [0.86, 1, 0.93];
      for (let x = -10; x <= 10; x += 4) L.push([x, 8, s, 2.1]);
    }
    if (kind === 'yacht')
      L = [
        [0.3, 15.2, w, 0.8],
        [2, 1.8, 0, 0.7],
      ];
    return {P, C, I, L};
  }
  /* 立體的小船：照太陽的方向受光，慢慢搖；水裡有一道晃動的倒影。凸的零件由下往上畫，背面不畫，就不用另外比前後 */
  function solid(k, D, v, ph, ty, L) {
    const u = {
        o: {value: V3(0, D, -10.5)},
        yaw: {value: (v < 0 ? Math.PI : 0) + (v < 0 ? -1 : 1) * (0.2 + 0.25 * ph)}, // 稍微斜一點，看得到船頭
        sc: {value: 1.15},
        hz: {value: Math.min(0.5, D / 6500)},
      },
      g = SOLID[k](),
      make = (flip, order) =>
        add2(
          new THREE.Mesh(
            g,
            stencil(
              new THREE.ShaderMaterial({
                uniforms: Object.assign({flip: {value: flip}}, u, U),
                side: flip < 0 ? THREE.BackSide : THREE.FrontSide,
                transparent: true,
                depthWrite: false,
                vertexShader: `attribute vec3 nor,col; uniform vec3 o; uniform float yaw,sc,time,flip; varying vec3 c,n; varying float z;
  void main(){ float ph=o.x*.01+o.y; float ro=.035*sin(time*.55+ph), pi=.022*sin(time*.43+ph*1.7); vec3 p=position,m=nor;
  p.yz=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*p.yz; m.yz=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*m.yz; p.z+=p.x*pi+.10*sin(time*.7+ph);
  mat2 r=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw)); p.xy=r*p.xy; m.xy=r*m.xy; c=col; n=m; z=p.z;
  if(flip<0.) p.x+=.55*sin(p.z*2.3-time*1.6+ph)*min(1.,p.z*.25);
  vec3 q=o+vec3(p.xy*sc,p.z*sc*(flip<0.?-.62:1.)); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); ${FARZ} }`,
                fragmentShader: `precision highp float; uniform vec3 w,hor,sunDir,sunCol; uniform float hz,flip,ov; varying vec3 c,n; varying float z;
  void main(){ if(z<-.05) discard; vec3 N=normalize(n); float sun=max(dot(N,sunDir),0.)*(1.-.8*ov), sk=.5+.5*N.z;
  vec3 l=w.x*(vec3(.66,.71,.75)*(.62+.38*sk)+vec3(.62,.58,.50)*sun)+w.y*(vec3(.30,.25,.28)*(.55+.45*sk)+vec3(.72,.42,.26)*sun)+w.z*vec3(.045,.055,.075);
  vec3 d=c*l*1.12; d=mix(d,pow(hor,vec3(1./2.2))*(w.x*.86+w.y*.8+w.z),hz*(w.x+w.y*.9+w.z*.5)); gl_FragColor=vec4(d,flip<0.?.34*(1.-w.z*.5)*smoothstep(9.,0.,z):1.); }`,
              }),
              ST.NotEqual,
            ),
          ),
          order,
        );
    const under = make(-1, 5.48),
      o = make(1, 5.5);
    SHIPS.push({k, D, v, ph, ty, o, under, u, L});
  }
  const shipDefs = [
    ['box', 6200, 8.6, 0.12, 1],
    ['tank', 5200, -6.4, 0.63, 1],
    ['ferry', 3000, 8.2, 0.4, 1],
    ['squid', 2700, 0.7, 0.3, 2],
    ['squid', 3300, -0.6, 0.71, 2],
    ['fish', 1900, 2.6, 0.24, 0],
    ['fish', 1450, -2.1, 0.66, 0],
    ['fish', 2500, -3.0, 0.88, 0],
    ['yacht', 1400, 1.7, 0.55, 3],
  ];
  const LP = [],
    SOLID = {fish: fishBoat, squid: squidBoat, yacht: sailBoat};
  for (const [k, D, v, ph, ty] of shipDefs) {
    const h = hull(k),
      g = new THREE.BufferGeometry();
    if (SOLID[k]) {
      solid(k, D, v, ph, ty, h.L);
      for (const l of h.L) LP.push([SHIPS.length - 1, l]);
      continue;
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(h.P, 3));
    g.setAttribute('col', new THREE.Float32BufferAttribute(h.C, 3));
    g.setIndex(h.I);
    const u = {
      o: {value: V3(0, D, -10.5)},
      s: {value: v < 0 ? -1 : 1},
      sc: {value: 1.15},
      hz: {value: Math.min(0.62, D / 9500)},
    };
    const o = add2(
      new THREE.Mesh(
        g,
        stencil(
          new THREE.ShaderMaterial({
            uniforms: Object.assign(u, U),
            side: THREE.DoubleSide,
            transparent: true,
            depthWrite: false,
            vertexShader: `attribute vec3 col; uniform vec3 o; uniform float s,sc,time; varying vec3 c; varying float z;
  void main(){ c=col; z=position.z; vec3 p=o+vec3(position.x*s*sc,0.,position.z*sc); p.z+=sin(time*.9+o.x*.01)*.12*sc;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); ${FARZ} }`,
            fragmentShader: `precision highp float; uniform vec3 w,hor; uniform float hz; varying vec3 c; varying float z;
  void main(){ vec3 d=c*(w.x*1.+w.y*vec3(.52,.36,.36)+w.z*vec3(.045,.055,.075)); vec3 h=pow(hor,vec3(1./2.2));
  d=mix(d,h,hz*(w.x*.62+w.y*.55+w.z*.35)); gl_FragColor=vec4(d,1.); }`,
          }),
          ST.NotEqual,
        ),
      ),
      5.5,
    );
    SHIPS.push({k, D, v, ph, ty, o, u, L: h.L});
    for (const l of h.L) LP.push([SHIPS.length - 1, l]);
  }
  // 船燈與水裡的倒影
  const NL = LP.length,
    lG = new THREE.BufferGeometry();
  {
    const P = new Float32Array(NL * 8 * 3),
      K = new Float32Array(NL * 8 * 3),
      Cc = new Float32Array(NL * 8 * 3),
      I = [];
    LP.forEach(([si, l], i) => {
      for (let j = 0; j < 8; j++) K.set([j % 4, j < 4 ? 0 : 1, l[3] * (SHIPS[si].D > 2000 ? 0.92 : 1.15)], (i * 8 + j) * 3);
      for (const b of [0, 4]) I.push(i * 8 + b, i * 8 + b + 1, i * 8 + b + 3, i * 8 + b, i * 8 + b + 3, i * 8 + b + 2);
    });
    lG.setAttribute('position', new THREE.BufferAttribute(P, 3));
    lG.setAttribute('k', new THREE.BufferAttribute(K, 3));
    lG.setAttribute('col', new THREE.BufferAttribute(Cc, 3));
    lG.setIndex(I);
  }
  add2(
    new THREE.Mesh(
      lG,
      stencil(
        new THREE.ShaderMaterial({
          uniforms: Object.assign({px: starU.px}, U),
          transparent: true,
          depthWrite: false,
          vertexShader: `attribute vec3 k,col; uniform vec3 px,w; uniform float time; varying vec2 c; varying vec4 q;
  varying float rf; void main(){ c=vec2(mod(k.x,2.),floor(k.x*.5))*2.-1.; rf=k.y; vec4 p=projectionMatrix*viewMatrix*vec4(position,1.);
  float r=k.z*px.z*2.5; vec2 s=k.y>.5?vec2(r*.62,r*5.2):vec2(r); vec2 o=c*s; if(k.y>.5) o.y-=s.y;
  p.xy+=o/px.xy*2.*p.w; gl_Position=p; ${FARZ} q=vec4(col,(w.z+w.y*.5)*(k.y>.5?.40:1.)); }`,
          fragmentShader: `precision highp float; uniform float time; varying vec2 c; varying vec4 q; varying float rf;
  void main(){ float a; if(rf>.5){ float y=(1.-c.y)*.5; a=exp(-c.x*c.x*3.)*(1.-y)*(1.-y)*(.45+.55*sin(y*34.-time*3.+q.x*9.)*sin(y*13.+time*1.7));
  a=max(a,0.); } else { float r=length(c); a=exp(-r*r*7.)+.30*exp(-r*3.)*max(0.,1.-r); } gl_FragColor=vec4(mix(q.rgb,vec3(1.),rf>.5?0.:exp(-dot(c,c)*14.)*.8),clamp(a,0.,1.)*q.a);
  }`,
        }),
        ST.NotEqual,
      ),
    ),
    5.6,
  );
  function ships() {
    const t = Date.now() / 1000,
      P = lG.attributes.position,
      C = lG.attributes.col;
    for (const s of SHIPS) {
      const W = s.D * (s.D > 2000 ? 1.35 : 1.6),
        span = 2 * W;
      const x = ((((s.ph * span + s.v * (t % 864000)) % span) + span) % span) - W;
      s.x = x;
      s.u.o.value.set(x, s.D, -10.5);
      s.o.visible = !(s.ty === 3 && H.mw[2] > 0.5) && !(s.ty === 2 && H.mw[0] > 0.5);
      if (s.under) s.under.visible = s.o.visible;
    }
    LP.forEach(([si, l], i) => {
      const s = SHIPS[si],
        sg = s.v < 0 ? -1 : 1,
        sc = s.u.sc.value,
        on = s.o.visible,
        col = l[2] === 0 ? (sg < 0 ? [1, 0.2, 0.14] : [0.22, 1, 0.52]) : l[2];
      for (let j = 0; j < 8; j++) {
        const n = (i * 8 + j) * 3;
        P.array[n] = s.x + l[0] * sg * sc;
        P.array[n + 1] = on ? s.D : -9e3;
        P.array[n + 2] = j < 4 ? -10.5 + l[1] * sc : -10.5;
        C.array.set(col, n);
      }
    });
    P.needsUpdate = C.needsUpdate = true;
  }
  /* 海豚：遠遠三四隻，安靜地換氣。沿著一個大圓弧滑過水面，只露出背和背鰭，再滑下去；沒有跳躍、沒有水花 */
  const COUNT = 4,
    LAST = 17; // 一次大約幾秒
  const dolU = {c: {value: V3(0, 240, -10.5)}, t: {value: -1}, yaw: {value: 0}};
  const dolphins = add2(
    new THREE.Mesh(
      dolphin(COUNT),
      stencil(
        new THREE.ShaderMaterial({
          uniforms: Object.assign(dolU, U),
          side: THREE.FrontSide,
          transparent: true,
          depthWrite: false,
          vertexShader: `attribute vec3 nor; attribute vec2 k; uniform vec3 c; uniform float t,yaw,time; varying vec3 q,n; varying float vk,al;
  const float L=2.9,R=3.7; // 身長、弧的半徑（公尺）
  void main(){ float d=k.x, size=1.-.13*mod(d*1.7,1.)-.16*step(2.5,d), len=L*size; float tt=t-(d*.95+.5*step(1.5,d)), rep=clamp(floor(tt/4.6),0.,2.), l=tt-rep*4.6;
  float th=-1.02+l*.62; vk=k.y; al=step(0.,tt)*step(l,3.5); vec2 at=vec2(rep*6.2-d*2.6+tt*.25,(mod(d,2.)*2.-1.)*(1.6+1.3*d)); vec3 P;
  if(k.y>1.5){ float e=clamp((l-.7)/2.8,0.,1.); P=vec3(at.x+mix(-.9,1.1,e)+position.x*(1.3+1.5*e)*size,at.y+position.y*(.9+1.5*e)*size,.03); q=vec3(position.xy,e); n=vec3(0.,0.,1.); al*=smoothstep(0.,.25,e)*smoothstep(1.,.45,e); }
  else { float a=th+(.44-position.x)*len/R, r=R+position.y*len; float sa=sin(a),ca=cos(a); P=vec3(at.x+r*sa,at.y+position.z*len,r*ca-R+.03*size); n=vec3(-nor.x*ca+nor.y*sa,nor.z,nor.x*sa+nor.y*ca); q=vec3(position.xy,P.z-.035*sin(time*1.7+P.x*2.1)); }
  mat2 m=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw)); P.xy=m*P.xy; n.xy=m*n.xy; gl_Position=projectionMatrix*viewMatrix*vec4(c+P,1.); ${FARZ} }`,
          fragmentShader: `precision highp float; uniform vec3 w,hor,sunDir; uniform float time,ov; varying vec3 q,n; varying float vk,al; void main(){ if(al<.01) discard;
  vec3 sky=pow(hor,vec3(1./2.2));
  if(vk>1.5){ float r=length(q.xy); float rg=sin(r*15.-q.z*9.)*smoothstep(1.,.5,r)*smoothstep(.12,.4,r); gl_FragColor=vec4(rg>0.?sky:vec3(.10,.16,.20)*(w.x+w.y*.8+w.z*.3),al*.17*abs(rg)); return; }
  if(q.z<0.) discard; vec3 N=normalize(n); float sun=max(dot(N,sunDir),0.)*(1.-.8*ov);
  vec3 a=mix(vec3(.43,.47,.49),vec3(.19,.225,.25),smoothstep(-.02,.045,q.y)); a=mix(a,vec3(.16,.19,.215),step(.5,vk));
  vec3 V=normalize(vec3(0.,-1.,.06)),Hh=normalize(sunDir+V); float sp=pow(max(dot(N,Hh),0.),38.)*(1.-ov), fr=pow(1.-max(dot(N,V),0.),3.);
  vec3 c=a*(w.x*(vec3(.66,.72,.78)*(.6+.4*N.z)+vec3(.55,.52,.46)*sun)+w.y*(vec3(.44,.38,.42)*(.6+.4*N.z)+vec3(.66,.40,.26)*sun)+w.z*vec3(.17,.21,.27));
  c=mix(c,sky*(w.x*.8+w.y*.75+w.z*1.),fr*.34+.10)+vec3(1.,.96,.88)*sp*(w.x*.42+w.y*.38+w.z*.06); c=mix(c,sky,smoothstep(.07,0.,q.z)*.38);   // 濕的背反著天光；貼水的一圈淡淡的白
  gl_FragColor=vec4(c,smoothstep(0.,.05,q.z)); }`,
        }),
        ST.NotEqual,
      ),
    ),
    5.45,
  );
  dolphins.visible = false;
  let wait = 14 + Math.random() * 22, // 還有幾秒出現
    age = -1;
  function appear() {
    const far = 170 + Math.random() * 110;
    dolU.yaw.value = (Math.random() < 0.5 ? Math.PI : 0) + (Math.random() - 0.5) * 0.7;
    dolU.c.value.set((Math.random() - 0.5) * far * 0.55, far, -10.5);
    age = 0;
    dolphins.visible = true;
  }

  function step(dt) {
    ships();
    wait -= dt;
    if (wait <= 0 && age < 0 && H.st.room !== 'entry') {
      appear();
      wait = 55 + Math.random() * 70;
    }
    if (age < 0) return;
    age += dt;
    dolU.t.value = age;
    if (age > LAST) {
      age = -1;
      dolphins.visible = false;
    }
  }
  return {step, busy: () => age >= 0, appear, ships: SHIPS, pod: dolU};
}
