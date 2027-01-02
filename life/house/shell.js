/* 房間的殼：牆、地板、天花板、桌面、地毯，加上薄紗與玻璃。光是 Blender 先算好的光照圖，紋路在著色器裡畫 */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {NOISE, TONE, CAMP, rgb: C} = await import('./shaders.js' + V);

/** a 是解開的 shell.bin。回傳 geo 與 material(鏡子裡的版本)，鏡子要再畫一次 */
export function makeShell(H, a) {
  const {scene, U, META} = H,
    PS = META.pal.shell,
    WIN = META.win;
  const SNIP = {
    wall: `vec2 p=n.x>.5?vP.yz:vP.xz; a=${C(PS.wall)}*(.982+.018*fbm(p*3.7)+.012*fbm(p*17.)+.010*vn(p*130.));`,
    floor: `a=wood(vP.xy,${C(PS.floorA)},${C(PS.floorB)},.18); gloss=.5;`,
    ceil: `a=${C(PS.ceil)};`,
    deck: `a=wood(vP.xy,${C(PS.deckA)},${C(PS.deckB)},.14)*.96;`,
    ttop: `vec2 q=vP.xy*vec2(2.2,46.); float g=vn(q)*.55+vn(q*vec2(2.,3.1)+7.)*.45; float ring=vn(vec2(vP.x*1.4+g*.6,vP.y*9.));
  a=mix(${C(PS.ttopB)},${C(PS.ttopA)},g*.7+ring*.3); vec2 fw=fwidth(vP.xy); float kk=clamp(.004/max(fw.x,fw.y),0.,1.);
  a*=1.-.07*kk*smoothstep(.55,.9,vn(vP.xy*vec2(14.,620.))); gloss=.8;`,
    rug: `vec2 fw=fwidth(vP.xy); float kk=clamp(.0035/max(fw.x,fw.y),0.,1.); float wv=.5+kk*(.25*sin(vP.x*900.)*sin(vP.y*900.)+.25*(vn(vP.xy*420.)-.5));
  a=${C(PS.rug)}*(.90+.12*wv)*(.96+.08*fbm(vP.xy*5.));`,
    pmat: `vec2 fw=fwidth(vP.xy); float kk=clamp(.0011/max(fw.x,fw.y),0.,1.); float wv=sin(vP.x*2900.)*sin(vP.y*2900.)*kk;
  a=${C(PS.pmat)}*(.95+.06*wv+.05*vn(vP.xy*vec2(700.,90.))+.04*vn(vP.xy*vec2(80.,800.)))*(.97+.05*fbm(vP.xy*9.));
  `,
    ctop: `a=${C(PS.ctop)}*(.96+.06*fbm(vP.xy*6.)); a*=1.-.10*smoothstep(.72,.82,vn(vP.xy*260.)); a+=.035*smoothstep(.8,.9,vn(vP.xy*190.+40.)); gloss=.55;`,
    dtop: `vec2 q=vec2(vP.y*2.4,vP.x*52.); float g=vn(q)*.6+vn(q*vec2(2.1,3.)+3.)*.4; a=mix(${C(PS.dtopB)},${C(PS.dtopA)},g);
  vec2 fw=fwidth(vP.xy); a*=1.-.06*clamp(.004/max(fw.x,fw.y),0.,1.)*smoothstep(.55,.9,vn(vec2(vP.y*13.,vP.x*600.)));
  gloss=.45;`,
    tile: `vec2 q=vec2(vP.y,vP.z)/.105; vec2 id=floor(q), f=fract(q); float h=hash(id); a=mix(${C(PS.tileA)},${C(PS.tileB)},h)*(.95+.07*vn(q*2.7+h*9.));
  float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); float tl=smoothstep(.02,.055,e); a=mix(${C(PS.grout)},a,tl);
  tsh=tl*(.6+.8*hash(id+3.)); tnr=vec2(h-.5,hash(id+7.)-.5);`,
    rug2: `vec2 fw=fwidth(vP.xy); float kk=clamp(.006/max(fw.x,fw.y),0.,1.); float row=sin(vP.y*250.)*.5+.5, br=sin(vP.x*170.+sin(vP.y*250.)*1.6)*.5+.5;
  a=${C(PS.rug2)}*(.86+.2*mix(.5,row*.6+br*.4,kk))*(.93+.12*fbm(vP.xy*4.));`,
    run: `vec2 fw=fwidth(vP.xy); float kk=clamp(.0035/max(fw.x,fw.y),0.,1.); float s=abs(fract(vP.y*3.1+.25)-.5);
  float sf=clamp(fw.y*3.1,.0,.2); float st=smoothstep(.07+sf,.05-sf*.5,s); float st2=smoothstep(.006+sf,.003,abs(s-.11))*clamp(.006/(sf+.003),0.,1.);
  a=mix(${C(PS.runA)},${C(PS.runB)},max(st*.85,st2*.7))*(.93+kk*.08*sin(vP.x*800.)*sin(vP.y*800.)+.05*vn(vP.xy*60.));
  `,
    gymf: `a=${C(PS.gymf)}*(.93+.09*vn(vP.xy*80.)); a+=.06*smoothstep(.84,.9,vn(vP.xy*240.)); vec2 t=abs(fract(vP.xy/.6)-.5);
  a*=1.-.22*smoothstep(.490,.497,max(t.x,t.y));`,
    etile: `vec2 q=vP.xy/.42; vec2 id=floor(q), f=fract(q); float h=hash(id); a=${C(PS.etile)}*(.93+.08*h)*(.96+.07*fbm(vP.xy*9.));
  float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); a*=mix(.78,1.,smoothstep(.005,.014,e)); gloss=.35;
  `,
  };
  const chain = META.smat.map((n, i) => `${i ? 'else ' : ''}if(vM<${i}.5){ ${SNIP[n]} }`).join('\n     ');
  const shellMat = mir =>
    new THREE.ShaderMaterial({
      uniforms: U,
      defines: mir ? {MIR: 1} : {},
      side: mir ? THREE.BackSide : THREE.FrontSide,
      vertexShader: `attribute float mid; uniform float mirY; varying vec2 vUv; varying vec3 vP; varying vec3 vN;
  varying float vM; void main(){vUv=uv;vP=position;vN=normal;vM=mid; vec3 q=position;\n#ifdef MIR\n q.y=2.*mirY-q.y;
  \n#endif\n gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
      fragmentShader: `precision highp float; uniform sampler2D lm0,lm1,lm2,lc0,lc1,lc2; uniform vec3 w,lmax,winL; uniform float expo,mirY;
  varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying float vM; ${NOISE} ${TONE}
 vec3 wood(vec2 p,vec3 a,vec3 b,float pw){ float row=floor(p.y/pw); float off=hash(vec2(row,3.))*7.;
 float plank=floor((p.x+off)/1.9); float h=hash(vec2(row,plank)); vec2 q=vec2((p.x+off)*1.3,p.y*38.)+h*31.;
 float g=vn(q)*.6+vn(q*vec2(3.,2.))*.4; vec3 c=mix(b,a,g*.75+h*.35);
   float gy=(.5-abs(fract(p.y/pw)-.5))*pw, gx=(.5-abs(fract((p.x+off)/1.9)-.5))*1.9; vec2 fw=fwidth(p)+1e-5;
   float ky=clamp(.0028/fw.y,0.,1.), kx=clamp(.0028/fw.x,0.,1.);
   float gap=max((1.-smoothstep(.0008,.0022+fw.y,gy))*ky,(1.-smoothstep(.0008,.0022+fw.x,gx))*kx); return c*(1.-.34*gap); }
 /* 光照圖拆成兩張：lm 是亮度，lc 是顏色偏多少（小張、不失真）。合在一張壓縮時，暗牆會變成一塊塊不同顏色的格子 */
 vec3 lit(sampler2D L,sampler2D C,vec2 u){ float y=texture2D(L,u).g; vec2 c=texture2D(C,u).rg; vec3 o; o.r=c.x+.75; o.b=c.y+.25; o.g=(1.-.299*o.r-.114*o.b)/.587; o*=y; return o*o; }
 void main(){ ${CAMP} vec3 a; vec3 n=abs(vN); float gloss=0., tsh=0.; vec2 tnr=vec2(0.);
   ${chain}
   a=a*a*(a*.305+.682)+a*.0125;
   vec2 lu=vUv+(vec2(hash(gl_FragCoord.xy*.37+.5),hash(gl_FragCoord.yx*.41+9.5))-.5)*.0004; /* 每一點隨機偏一點點取，亮度的階梯化成細顆粒 */
   vec3 l=vec3(0.); if(w.x>0.) l+=lit(lm0,lc0,lu)*lmax.x*w.x; if(w.y>0.) l+=lit(lm1,lc1,lu)*lmax.y*w.y; if(w.z>0.) l+=lit(lm2,lc2,lu)*lmax.z*w.z;
   l=lcol(l); vec3 col=a*l; vec3 V=normalize(vP-camP);
   if(gloss>0.&&vN.z>.5){ vec3 r=reflect(V,vec3(0.,0.,1.)); if(r.y>.02){ float t=(${WIN.y.toFixed(2)}-vP.y)/r.y;
   vec3 h=vP+r*t; float sft=.10+.05*t; float in1=smoothstep(${WIN.l[0].toFixed(2)}-sft,${WIN.l[0].toFixed(2)}+sft,h.x)*smoothstep(${WIN.l[1].toFixed(2)}+sft,${WIN.l[1].toFixed(2)}-sft,h.x)*step(-2.9,vP.x), in2=smoothstep(${WIN.g[0].toFixed(2)}-sft,${WIN.g[0].toFixed(2)}+sft,h.x)*smoothstep(${WIN.g[1].toFixed(2)}+sft,${WIN.g[1].toFixed(2)}-sft,h.x)*step(vP.x,-2.9);
   float m=max(in1,in2)*smoothstep(2.86+sft*2.,2.86-sft*2.,h.z); float F=.03+.97*pow(1.-max(-V.z,0.),5.);
   col+=winL*m*F*gloss; } }
   if(tsh>0.){ vec3 Nn=normalize(vec3(-1.,tnr*.10)); vec3 r=reflect(V,Nn); float s=pow(max(dot(r,normalize(vec3(-.55,.78,.22))),0.),10.);
   col+=winL*s*.30*tsh+dot(l,vec3(.33))*.05*tsh*pow(1.-max(dot(-V,Nn),0.),3.); }
   gl_FragColor=vec4(tone(col)+(hash(gl_FragCoord.xy*.37+.5)-.5)/220.,1.); }`, // 撒一點點細雜訊，暗牆的漸層才不會一階一階
    });
  const sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(a.s_pos, 3));
  sgeo.setAttribute('uv', new THREE.BufferAttribute(a.s_uv, 2));
  {
    const q = sgeo.attributes.position.array,
      t = sgeo.attributes.uv.array,
      md = a.s_mat,
      ri = META.smat.indexOf('run'),
      I = [];
    for (let i = 0; i < md.length; i++) if (md[i] === ri) I.push(i);
    const xs = I.map(i => q[i * 3]),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      f = (1.76 - x0) / (x1 - x0),
      L = I.filter(i => q[i * 3] < x0 + 0.01),
      R = I.filter(i => q[i * 3] > x1 - 0.01);
    if (L.length + R.length === I.length)
      for (const i of L) {
        const j = R.reduce((m, k) => (Math.abs(q[k * 3 + 1] - q[i * 3 + 1]) < Math.abs(q[m * 3 + 1] - q[i * 3 + 1]) ? k : m), R[0]);
        t[i * 2] += (t[j * 2] - t[i * 2]) * f;
        t[i * 2 + 1] += (t[j * 2 + 1] - t[i * 2 + 1]) * f;
      }
    else console.error('地毯頂點不是四角', I.length);
    for (const i of I) q[i * 3 + 2] += 0.007;
  }
  sgeo.setAttribute('normal', new THREE.BufferAttribute(a.s_nrm, 3));
  sgeo.setAttribute('mid', new THREE.BufferAttribute(new Float32Array(a.s_mat), 1));
  sgeo.setIndex(new THREE.BufferAttribute(a.s_idx, 1));
  {
    const o = new THREE.Mesh(sgeo, shellMat(false));
    o.frustumCulled = false;
    scene.add(o);
  }
  const addSoft = (key, mat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a[key + '_pos'], 3));
    g.setAttribute('normal', new THREE.BufferAttribute(a[key + '_nrm'], 3, true));
    g.setIndex(new THREE.BufferAttribute(a[key + '_idx'], 1));
    const o = new THREE.Mesh(g, mat);
    o.frustumCulled = false;
    scene.add(o);
    return o;
  };
  addSoft(
    'c',
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `uniform float time; varying vec3 vP; varying vec3 vN; void main(){ vec3 p=position; float k=clamp((2.9-p.z)/2.9,0.,1.);
  k*=k; p.y+=k*(.045*sin(time*.55+p.x*2.2)+.02*sin(time*.9+p.x*6.+p.z*1.5)); p.x+=k*.02*sin(time*.4+p.z*2.);
  vP=p; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `precision highp float; uniform vec3 hor,glow; uniform vec3 w; varying vec3 vP; varying vec3 vN;
  ${NOISE} void main(){ float weave=.9+.1*vn(vP.xz*vec2(260.,180.)); float fold=.72+.28*abs(vN.y);
  vec3 day=vec3(.99,.985,.955), c=mix(hor,day,.55)*(w.x*1.02+w.y*.95+w.z*.22)+glow*.16*(w.x+w.y);
  c*=weave*(.8+.25*fold); gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),.60-.22*fold); }`,
    }),
  ).renderOrder = 7;
  addSoft(
    'g',
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal);
  vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `precision highp float; uniform vec3 hor; uniform vec3 w; varying vec3 vN; varying vec3 vV;
  void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.5); vec3 c=mix(vec3(.93,.95,.9),hor,.4)*(w.x+w.y*.9+w.z*.35);
  gl_FragColor=vec4(pow(c,vec3(1./2.2)),(.10+.5*f)*(w.x+w.y+w.z*.45)); }`,
    }),
  ).renderOrder = 8;
  return {geo: sgeo, material: shellMat};
}
