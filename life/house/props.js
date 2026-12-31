/* 家具與小東西。幾何是一整包，照 groups 分段；每個頂點帶著先算好的光（一個時段一份） */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {NOISE, ST, stencil, TONE, CAMP} = await import('./shaders.js' + V);

export function makeProps(H, a, light, m0) {
  const {scene, U, META, V3, hex} = H,
    PAL = META.pal,
    PM = META.props,
    P = META.P,
    addMir = H.addMirror;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(a.pos, 3, true));
  pg.setAttribute('normal', new THREE.BufferAttribute(a.nrm, 3, true));
  pg.setIndex(new THREE.BufferAttribute(a.idx, 1));
  // 材質種類：1 木 2 布 3 陶 4 皮 5 葉 6 燈罩 7 自己發亮 8 金屬 9 食物 10 編織 11 霧面漆、石 12 亮黑 13 條紋布 14 琺瑯
  const KIND = n =>
    /^(table|oak|frame|deck|crust|mirf|cork)$/.test(n)
      ? 1
      : /^(linen|sage|terra|rug|moss|clayf|charf|towel|canvas|coat|ball)$/.test(n)
        ? 2
        : /^(bowl|bowlg|bowlt|gzp|wht|pb|clay|charc|sagec|shell)$/.test(n)
          ? 3
          : /^leather$/.test(n)
            ? 4
            : /^(leaf|gr|g2|stem)$/.test(n)
              ? 5
              : /^(lampo|lampm|pendm)$/.test(n)
                ? 6
                : /^(arc|em_.)$/.test(n)
                  ? 7
                  : /^(brass|iron|steel|char)$/.test(n)
                    ? 8
                    : /^(yolk|tom|broth|soup|cof|ber|apl|org|per|gp|mt|pa|pt|pc|nd)$/.test(n)
                      ? 9
                      : /^(rattan|jute|straw)$/.test(n)
                        ? 10
                        : /^(cabd|stone|wax|art.|bk.|paper|rubber|ymat|star.)$/.test(n)
                          ? 11
                          : /^cab$/.test(n)
                            ? 15
                            : /^(blackg|vinyl)$/.test(n)
                              ? 12
                              : /^stripe$/.test(n)
                                ? 13
                                : /^(persim|seagl)$/.test(n)
                                  ? 14
                                  : 0;
  {
    const ids = a.mat,
      n = ids.length,
      alb = new Uint8Array(n * 4);
    const pal = PM.mats.map(m => {
      let c = m[1];
      if (PAL.mats[m[0]]) {
        const q = hex(PAL.mats[m[0]]);
        c = [q.r, q.g, q.b];
      }
      const q = c => Math.round(255 * Math.pow(Math.max(0, Math.min(1, c)), 1 / 2.2));
      return [q(c[0]), q(c[1]), q(c[2]), KIND(m[0])];
    });
    for (let i = 0; i < n; i++) {
      const q = pal[ids[i]];
      alb[i * 4] = q[0];
      alb[i * 4 + 1] = q[1];
      alb[i * 4 + 2] = q[2];
      alb[i * 4 + 3] = q[3];
    }
    pg.setAttribute('alb', new THREE.BufferAttribute(alb, 4, true));
  }
  ['c0', 'c1', 'c2'].forEach(k => pg.setAttribute(k, new THREE.BufferAttribute(light, 3, true)));
  const lo = PM.lo,
    hi = PM.hi,
    GN = Object.keys(PM.groups),
    GM = (H.GM = {});
  const propMat = mir =>
    new THREE.ShaderMaterial({
      uniforms: Object.assign({lo: {value: V3(...lo)}, sz: {value: V3(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])}, xf: {value: new THREE.Matrix4()}}, U),
      defines: mir ? {MIR: 1} : {},
      side: mir ? THREE.BackSide : THREE.FrontSide,
      vertexShader: `attribute vec4 alb; attribute vec3 c0,c1,c2; uniform vec3 lo,sz,w,lmax; uniform mat4 xf; uniform float mirY;
  varying vec3 vL; varying vec3 vA; varying vec3 vP; varying vec3 vN; varying float vK; void main(){ vec4 p=xf*vec4(position*sz+lo,1.);
  vL=c0*c0*lmax.x*w.x+c1*c1*lmax.y*w.y+c2*c2*lmax.z*w.z; vA=pow(alb.rgb,vec3(2.2)); vK=floor(alb.a*255.+.5);
  vP=p.xyz; vN=mat3(xf)*normal;\n#ifdef MIR\n p.y=2.*mirY-p.y;\n#endif\n gl_Position=projectionMatrix*viewMatrix*p;
  }`,
      fragmentShader: `precision highp float; uniform float expo,lamp,mirY; uniform vec3 sunDir,winL,lampPos,w; varying vec3 vL;
  varying vec3 vA; varying vec3 vP; varying vec3 vN; varying float vK; ${NOISE} ${TONE}
  void main(){ if(abs(vP.x+.2)<.03&&vP.y>2.07&&vP.y<2.165&&vP.z>.041&&vP.z<2.819) discard; ${CAMP} vec3 N=normalize(vN), V=normalize(camP-vP), p=vP;
  float t=1., ks=0., sh=24., rim=.04; bool fl=abs(N.z)>.6; vec3 A=vA;
  if(vK<.5){ t=.96+.08*vn(p.xy*60.+p.z*40.); }
  else if(vK<1.5){ vec2 q=fl?vec2(p.x*2.6,p.y*46.):(abs(N.x)>.6?vec2(p.z*2.6,p.y*46.):vec2(p.z*2.6,p.x*46.));
  float g=vn(q)*.6+vn(q*vec2(2.1,3.))*.4; t=.86+.26*g; ks=.10; sh=18.; rim=.07; }
  else if(vK<2.5){ vec2 q=fl?p.xy:vec2(p.x+p.y,p.z*1.41); float wv=sin(q.x*1500.)*sin(q.y*1500.);
  t=.93+.05*wv+.09*vn(q*vec2(300.,40.))*vn(q*vec2(30.,260.))+.05*vn(q*24.); rim=.10; }
  else if(vK<3.5){ float sp=smoothstep(.70,.80,vn(p.xy*310.+p.zz*vec2(170.,-130.))); t=1.-.16*sp+.04*vn(p.xy*40.+p.z*31.); ks=.38; sh=70.; rim=.12; }
  else if(vK<4.5){ t=.88+.22*vn(p.xy*240.+p.z*190.); ks=.16; sh=20.; rim=.06; }
  else if(vK<5.5){ t=.82+.34*vn(p.xy*34.+p.z*19.); ks=.22; sh=30.; rim=.10; }
  else if(vK<6.5){ t=.97+.05*sin(p.z*260.); }
  else if(vK<7.5){ }
  else if(vK<8.5){ ks=.55; sh=36.; rim=.16; }
  else if(vK<9.5){ ks=.25; sh=50.; rim=.08; }
  else if(vK<10.5){ vec2 q=fl?p.xy:vec2(atan(p.y,p.x)*.22+p.x+p.y,p.z); float wv=sin(q.y*330.)*.5+.5;
  float br=sin(q.x*210.+3.14*floor(q.y*330./3.1416))*.5+.5; t=.80+.26*(wv*.55+br*.45)+.06*vn(q*30.);
  rim=.08; }
  else if(vK<11.5){ t=.965+.05*vn(p.xy*38.+p.z*29.); rim=.05; }
  else if(vK<12.5){ ks=.9; sh=90.; rim=.35; }
  else if(vK<13.5){ float s=smoothstep(.40,.46,abs(fract(p.y*15.)-.5)); A=mix(vA,vec3(.045,.048,.052),s*.85);
  vec2 q=fl?p.xy:vec2(p.x+p.y,p.z*1.41); t=.93+.05*sin(q.x*1500.)*sin(q.y*1500.)+.06*vn(q*40.);
  rim=.10; }
  else if(vK<14.5){ ks=.5; sh=60.; rim=.14; t=.98+.03*vn(p.xy*30.); }
  else { float g=(.5-abs(fract((p.y-(${META.cab[0].toFixed(3)}))/${META.cab[1].toFixed(4)})-.5))*${META.cab[1].toFixed(4)};
  t=(.97+.04*vn(p.yz*38.))*(1.-.7*smoothstep(.0045,.002,g)*step(.6,abs(N.x))); rim=.05; }
  vec3 Lc=lcol(vL); vec3 c=A*t*Lc; float lum=dot(vL,vec3(.33));
  vec3 Ld=normalize(mix(sunDir,lampPos-p,step(.5,lamp))); vec3 Hh=normalize(Ld+V); float sp=pow(max(dot(N,Hh),0.),sh)*ks*max(dot(N,Ld),0.);
  vec3 sc=(vK>7.5&&vK<8.5)?A*3.:vec3(1.); c+=sc*sp*lum*1.6; float fr=pow(1.-max(dot(N,V),0.),4.);
  c+=winL*fr*rim*(.4+.6*max(N.y,0.))*min(lum*3.,1.)*sc;
  vec3 o=tone(c); if(vK>5.5&&vK<6.5){ vec3 e=vec3(1.,.87,.66)*lamp*(.70+.30*pow(max(dot(N,V),0.),.7))*(.96+.04*sin(p.z*260.));
  o=mix(o,max(o,e),step(.01,lamp)); } if(vK>6.5&&vK<7.5) o=max(o,pow(vA,vec3(1./2.2))*(.62+.16*max(w.y,w.z)+.16*w.x));
  gl_FragColor=vec4(o,1.); }`,
    });
  const pmats = GN.map((g, i) => {
    const m = propMat(false);
    GM[g] = m;
    pg.addGroup(PM.groups[g][0], PM.groups[g][1], i);
    m.visible = !g.startsWith('meal-');
    return m;
  });
  const pmesh = new THREE.Mesh(pg, pmats);
  pmesh.frustumCulled = false;
  scene.add(pmesh);
  {
    const mm_ = stencil(propMat(true), ST.Equal),
      hid = new THREE.ShaderMaterial({vertexShader: 'void main(){gl_Position=vec4(0.);}', fragmentShader: 'void main(){gl_FragColor=vec4(0.);}'});
    hid.visible = false;
    addMir(
      new THREE.Mesh(
        pg,
        GN.map(g => (g === 'main' ? mm_ : hid)),
      ),
      3,
    );
  }
  H.dirty = 2;
  H.kick();
  const WAT = {lv: 0.5, to: 0.5};
  {
    const g = new THREE.BufferGeometry(),
      n = 28,
      ps = [],
      ix = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        x = Math.cos(a),
        y = Math.sin(a);
      ps.push(x, y, 0, x, y, 1);
      const j = (i + 1) % n;
      ix.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1);
    }
    ps.push(0, 0, 1);
    for (let i = 0; i < n; i++) ix.push(n * 2, i * 2 + 1, ((i + 1) % n) * 2 + 1);
    g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
    g.setIndex(ix);
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign({lv: {value: 0.5}, sc: {value: META.water.sc}, c: {value: V3(P.water[0], P.water[1], META.water.z)}}, U),
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform vec3 c; uniform float lv,sc; varying float vZ; void main(){ float h=.012+.205*lv; float r=.071+.016*position.z*h/.25;
  vec3 p=c+vec3(position.xy*r,position.z*h)*sc; vZ=position.z; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
      fragmentShader: `precision highp float; uniform vec3 winL,w; uniform float lv; varying float vZ; void main(){ vec3 c=mix(vec3(.80,.86,.82),vec3(.95,.97,.94),smoothstep(.9,1.,vZ))*(w.x+w.y*.85+w.z*.4);
  gl_FragColor=vec4(pow(c,vec3(1./2.2)),lv<.02?0.:.42+.2*smoothstep(.93,1.,vZ)); }`,
    });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 7.5;
    scene.add(o);
    WAT.u = m.uniforms.lv;
  }
  H.water = WAT;
  /* 補上另一個時段的光 */
  return (m, colors) => pg.setAttribute('c' + m, new THREE.BufferAttribute(colors, 3, true));
}
