/* 海上的東西：照時間走的大小船與船燈、遠遠出水的海豚 */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {ST, stencil} = await import('./shaders.js' + V);

const FARZ = 'gl_Position.z=gl_Position.w*.99985;';
export function makeSea(H, starU) {
  const {scene, U, V3} = H;
  const add2 = (o, ro) => {
    o.frustumCulled = false;
    o.renderOrder = ro;
    scene.add(o);
    return o;
  };
  // 船：位置照時間走，大船遠、小船近；往左（南）看到紅燈，往右（北）看到綠燈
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
    if (kind === 'fish') {
      b(-8, 0, 8, 2.0, [0.18, 0.38, 0.42], -8.4, 10.2);
      b(-8.4, 2, 10.2, 2.5, W, -8.4, 10.8);
      b(-3, 2.5, 2.4, 5.6, W, -3, 1.8);
      b(-2.2, 3.8, 1.4, 4.9, [0.2, 0.26, 0.3]);
      b(-1.2, 5.6, -0.9, 10, [0.55, 0.5, 0.42]);
      b(-7, 2.5, -6.8, 7, [0.55, 0.5, 0.42]);
      b(5.6, 2.5, 5.8, 6.4, [0.55, 0.5, 0.42]);
      L = [
        [-1, 10.2, w, 1.1],
        [-1, 7, 0, 1],
        [-5, 5.4, y, 0.9],
      ];
    }
    if (kind === 'squid') {
      b(-13, 0, 13, 2.6, [0.86, 0.86, 0.82], -13.4, 15);
      b(-5, 2.6, 3, 7, W, -5, 2);
      b(-11, 8.4, 11, 8.8, [0.5, 0.5, 0.48]);
      const s = [0.86, 1, 0.93];
      for (let x = -10; x <= 10; x += 4) L.push([x, 8, s, 2.1]);
    }
    if (kind === 'yacht') {
      b(-5, 0, 5, 1.2, W, -5.2, 6.4);
      b(-0.6, 1.6, -0.4, 15, [0.75, 0.7, 0.6]);
      b(-0.4, 2.2, 4.6, 14.4, [0.97, 0.96, 0.92], -0.4, -0.3);
      b(-4.6, 2.2, -0.7, 13.2, [0.97, 0.96, 0.92], -0.8, -0.7);
      L = [
        [0, 15.4, w, 0.9],
        [2, 1.8, 0, 0.8],
      ];
    }
    return {P, C, I, L};
  }
  const shipDefs = [
    ['box', 6200, 8.6, 0.12, 1],
    ['tank', 5200, -6.4, 0.63, 1],
    ['ferry', 3000, 8.2, 0.4, 1],
    ['squid', 2700, 0.7, 0.3, 2],
    ['squid', 3300, -0.6, 0.71, 2],
    ['fish', 820, 2.6, 0.24, 0],
    ['fish', 560, -2.1, 0.66, 0],
    ['fish', 1150, -3.0, 0.88, 0],
    ['yacht', 430, 1.7, 0.55, 3],
  ];
  const LP = [];
  for (const [k, D, v, ph, ty] of shipDefs) {
    const h = hull(k),
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(h.P, 3));
    g.setAttribute('col', new THREE.Float32BufferAttribute(h.C, 3));
    g.setIndex(h.I);
    const u = {
      o: {value: V3(0, D, -10.5)},
      s: {value: v < 0 ? -1 : 1},
      sc: {value: k === 'fish' || k === 'yacht' ? 1.35 : k === 'squid' ? 1.5 : 1.15},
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
  // 海豚：遠遠一小群，安靜地露出背、再滑下去；沒有水花
  const COUNT = 3,
    LAST = 15; // 一次大約幾秒
  const dolU = {c: {value: V3(0, 240, -10.5)}, t: {value: -1}, s: {value: 1}};
  const body = () => {
    const P = [],
      K = [],
      I = [],
      M = 22;
    /* 身體側面的厚度：吻部細、背最高、往尾巴收 */
    const thick = u =>
      u < 0.12 ? 0.1 + 0.9 * Math.sqrt(u / 0.12) * 0.55 : u < 0.42 ? 0.595 + 0.405 * Math.sin((((u - 0.12) / 0.3) * Math.PI) / 2) : Math.pow(Math.max(0, Math.cos((((u - 0.42) / 0.58) * Math.PI) / 2)), 0.85) * 0.94 + 0.06;
    for (let d = 0; d < COUNT; d++) {
      let o = P.length / 3;
      for (let i = 0; i <= M; i++) {
        const u = i / M,
          h = thick(u) * 0.27;
        P.push(u, h, 0, u, -h * 0.85, 0);
        K.push(d, 0, d, 0);
        if (i < M) I.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
      }
      o = P.length / 3; // 背鰭
      for (const [u, h] of [
        [0.4, 0.22],
        [0.6, 0.2],
        [0.6, 0.62],
        [0.52, 0.5],
        [0.655, 0.6],
      ]) {
        P.push(u, h, 0);
        K.push(d, 1);
      }
      I.push(o, o + 1, o + 3, o + 3, o + 1, o + 2, o + 2, o + 1, o + 4);
      o = P.length / 3; // 水面上很淡的一圈
      for (const [u, h] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        P.push(u, h, 0);
        K.push(d, 2);
      }
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2));
    g.setIndex(I);
    return g;
  };
  const dolphins = add2(
    new THREE.Mesh(
      body(),
      stencil(
        new THREE.ShaderMaterial({
          uniforms: Object.assign(dolU, U),
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          vertexShader: `attribute vec2 k; uniform vec3 c; uniform float t,s,time; varying vec3 q; varying float vk,al;
  void main(){ float S=2.05, R=3.3, dl=k.x*1.15+step(1.5,k.x)*.5, tt=t-dl, rep=step(6.6,tt), l=tt-rep*6.6; float th=-1.28+l*.72;
  float bx=c.x+s*(2.1*S*(dl*.4+rep*3.1)-k.x*3.4*S), by=c.y+k.x*9.-step(1.5,k.x)*15.; vk=k.y; al=step(0.,l)*step(l,3.7); vec3 P;
  if(k.y>1.5){ float e=clamp(l/3.7,0.,1.); P=vec3(bx+s*S*(mix(-2.4,2.4,e))+position.x*S*2.1,by+position.y*S*1.0,-10.46); q=vec3(position.xy,0.); al*=smoothstep(.0,.35,e)*smoothstep(1.,.55,e); }
  else { float a=th+(.5-position.x)*2.7/R; float r=R+position.y; P=vec3(bx+s*S*r*sin(a),by,-10.5+S*(r*cos(a)-2.70)); q=vec3(position.x,position.y,P.z+10.5-.05*sin(time*1.3+P.x)); }
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); ${FARZ} }`,
          fragmentShader: `precision highp float; uniform vec3 w; varying vec3 q; varying float vk,al; void main(){ if(al<.01) discard;
  if(vk>1.5){ float r=length(q.xy); gl_FragColor=vec4(vec3(.90,.95,.94)*(w.x+w.y*.85+w.z*.30),al*.20*smoothstep(1.,.45,r)*smoothstep(.1,.5,r)); return; }
  if(q.z<0.) discard; float up=smoothstep(-.12,.24,q.y); vec3 a=mix(vec3(.46,.55,.58),vec3(.17,.24,.28),up); a+=vec3(.20,.22,.22)*smoothstep(.17,.25,q.y)*step(vk,.5)*.6;
  gl_FragColor=vec4(a*(w.x+w.y*vec3(.80,.62,.62)+w.z*vec3(.22,.27,.34)),smoothstep(0.,.10,q.z)*(w.x*.92+w.y*.92+w.z*.85)); }`,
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
    const far = 200 + Math.random() * 130;
    dolU.s.value = Math.random() < 0.5 ? -1 : 1;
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
  return {step, busy: () => age >= 0, appear};
}
