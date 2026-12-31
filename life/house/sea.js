/* 海上的東西：照時間走的大小船與船燈、水裡一群魚的影子、偶爾跳出來的一尾 */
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
  // 魚：淺水裡一群影子游過、偶爾一尾跳出來
  const NF = 30,
    fishU = {c: {value: V3(0, 62, -10.5)}, p: {value: 0}, s: {value: 1}};
  const fishO = add2(
    new THREE.Mesh(
      (() => {
        const P = [],
          K = [],
          I = [];
        for (let i = 0; i < NF; i++) {
          const a = i * 2.399,
            r = Math.sqrt(i / NF),
            x = Math.cos(a) * r * 6.5,
            y = Math.sin(a) * r * 2.6;
          for (let j = 0; j < 6; j++) {
            P.push(x, y, 0);
            K.push(j, i * 0.37);
          }
          const o = i * 6;
          I.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 3, o + 4, o + 5);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2));
        g.setIndex(I);
        return g;
      })(),
      stencil(
        new THREE.ShaderMaterial({
          uniforms: Object.assign(fishU, U),
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          vertexShader: `attribute vec2 k; uniform vec3 c; uniform float s,time,p; void main(){ vec2 b=k.x<.5?vec2(.85,0.):k.x<1.5?vec2(.1,.26):k.x<2.5?vec2(-.62,0.):k.x<3.5?vec2(-.55,0.):k.x<4.5?vec2(-1.02,.26):vec2(-1.02,-.26);
  if(k.x>.5&&k.x<1.5) b.y=.26; float wg=sin(time*5.+k.y*7.)*.16; b.y+=wg*(-b.x+.3)*.6; vec2 q=position.xy+vec2(sin(time*.5+k.y*3.)*.7,sin(time*.7+k.y*5.)*.5);
  vec3 P=c+vec3((q.x+b.x*.95)*s,q.y+b.y*.95,.05); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  ${FARZ} }`,
          fragmentShader: `precision highp float; uniform float p; uniform vec3 w; void main(){ float a=smoothstep(0.,.16,p)*smoothstep(1.,.84,p);
  gl_FragColor=vec4(vec3(.03,.17,.20)*(w.x+w.y*.7+w.z*.1),a*(.46*w.x+.36*w.y+.22*w.z)); }`,
        }),
        ST.NotEqual,
      ),
    ),
    5.45,
  );
  fishO.visible = false;
  let fT = 9 + Math.random() * 16,
    fA = 0,
    fX = 0,
    fV = 1;
  const FD = 24;
  const jU = {c: {value: V3(0, 64, -10.5)}, p: {value: 0}, s: {value: 1}};
  const jO = add2(
    new THREE.Mesh(
      (() => {
        const P = [],
          K = [],
          I = [];
        const q = k => {
          const o = P.length / 3;
          P.push(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0);
          for (let i = 0; i < 4; i++) K.push(k);
          I.push(o, o + 1, o + 2, o, o + 2, o + 3);
        };
        q(1);
        q(2);
        q(3);
        const f = P.length / 3;
        for (const v of [
          [0.9, 0],
          [0.15, 0.24],
          [-0.7, 0.03],
          [0.1, -0.2],
          [-1.1, 0.3],
          [-1.1, -0.26],
        ]) {
          P.push(v[0], v[1], 0);
          K.push(0);
        }
        I.push(f, f + 1, f + 2, f, f + 2, f + 3, f + 2, f + 4, f + 5);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1));
        g.setIndex(I);
        return g;
      })(),
      stencil(
        new THREE.ShaderMaterial({
          uniforms: Object.assign(jU, U),
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          vertexShader: `attribute float k; uniform vec3 c; uniform float p,s; varying vec2 v; varying float vk; varying float al;
  void main(){ v=position.xy; vk=k; vec3 P; float t=clamp(p*2.6,0.,1.); if(k<.5){ float a=(.5-t)*2.2;
  vec2 b=vec2(position.x*cos(a)-position.y*sin(a),position.x*sin(a)+position.y*cos(a))*1.05; P=c+vec3(s*(b.x-2.+4.*t),0.,b.y-.3+4.*2.1*t*(1.-t));
  al=step(p,.385); } else { float t0=k<1.5?0.:(k<2.5?.36:.42); float e=clamp((p-t0)/(1.-t0)*(k<2.5?1.4:1.2),0.,1.);
  float r=.25+(k<1.5?2.2:3.4)*sqrt(e); P=c+vec3(s*(k<1.5?-2.:2.)+position.x*r,position.y*r,.06);
  al=step(t0,p)*(1.-e)*.85; } gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); ${FARZ} }`,
          fragmentShader: `precision highp float; uniform vec3 w; varying vec2 v; varying float vk,al; void main(){ if(vk<.5){ gl_FragColor=vec4(mix(vec3(.34,.42,.44),vec3(.93,.95,.93),smoothstep(.12,-.14,v.y))*(w.x+w.y*.8+w.z*.42),al);
  return; } float r=length(v); float a=smoothstep(.62,.9,r)*smoothstep(1.,.92,r)+.5*smoothstep(.35,.0,r);
  gl_FragColor=vec4(vec3(.97,.98,.96)*(w.x+w.y*.85+w.z*.5),a*al); }`,
        }),
        ST.NotEqual,
      ),
    ),
    5.46,
  );
  jO.visible = false;
  let jT = 7 + Math.random() * 14,
    jA = 0;

  function step(dt) {
    ships();
    fT -= dt;
    if (fT <= 0 && !fA) {
      fA = 1e-3;
      fV = Math.random() < 0.5 ? -1 : 1;
      fX = (Math.random() - 0.5) * 26;
      fishU.s.value = fV;
      fishO.visible = true;
      fT = 38 + Math.random() * 40;
    }
    if (fA) {
      fA += dt / FD;
      fishU.p.value = fA;
      fishU.c.value.set(fX + fV * (fA - 0.5) * 26, 59.5 + 1.8 * Math.sin(fA * 7), -10.5);
      if (fA >= 1) {
        fA = 0;
        fishO.visible = false;
      }
    }
    jT -= dt;
    if (jT <= 0 && !jA) {
      jA = 1e-3;
      jU.c.value.set((Math.random() - 0.5) * 46, 64 + Math.random() * 13, -10.5);
      jU.s.value = Math.random() < 0.5 ? -1 : 1;
      jO.visible = true;
      jT = 14 + Math.random() * 26;
    }
    if (jA) {
      jA += dt / 2.6;
      jU.p.value = jA;
      if (jA >= 1) {
        jA = 0;
        jO.visible = false;
      }
    }
  }
  return {step, busy: () => jA};
}
