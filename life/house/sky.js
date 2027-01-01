/* 窗外：天空、雲、海、沙灘。最後才畫，只畫窗外露出來的地方。ov＝陰的程度（0 晴、1 全陰），天氣由 weather.js 查、light.js 換算 */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {NOISE, ST, stencil} = await import('./shaders.js' + V),
  {BEACH} = await import('./beach.js' + V);

export function makeSky(H) {
  const {scene, U} = H,
    addMir = H.addMirror;
  const skyMat = mir =>
    new THREE.ShaderMaterial({
      uniforms: U,
      defines: mir ? {MIR: 1} : {},
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }`,
      fragmentShader: `precision highp float; uniform float ov,rain; uniform vec3 mSun,gN,gC; uniform vec3 sunDir,hor,sunCol,seaCol,seaNear,sand,land,glow;
  uniform float time,star,discSize,glit,mirY; varying vec3 vD; ${NOISE}
 uniform sampler2D sk0,sk1,sk2,cl0,cl1,cl2; uniform vec3 w;
 vec3 lin(vec3 c){ return c*c*(c*.305+.682)+c*.0125; }
 vec3 sky(vec3 d,float cl){ float h=max(d.z,0.); float sd=max(dot(d,sunDir),0.); float az=atan(d.x,d.y);
   vec2 uv=vec2(az/6.2831853+.5,clamp(asin(min(h,1.))/1.11701,0.,1.));
   vec3 c=lin(texture2D(sk0,uv).rgb)*w.x; if(w.y>0.) c+=lin(texture2D(sk1,uv).rgb)*w.y; if(w.z>0.) c+=lin(texture2D(sk2,vec2(.93,uv.y)).rgb)*w.z;
   vec3 add=glow*(exp(-(1.-sd)*420.)*.55+exp(-(1.-sd)*50.)*.22);
   if(star>0.&&cl>0.){ float gb=dot(d,gN); float mw=(.62*exp(-pow(gb/.13,2.))+.38*exp(-pow(gb/.30,2.)))*(.45+.75*smoothstep(-.4,1.,dot(d,gC)));
   mw*=1.-.45*smoothstep(.5,.75,fbm(d.xy*7.+d.z*5.+3.))*exp(-pow(gb/.06,2.)); add+=star*vec3(.085,.098,.125)*mw*(.35+.75*fbm(d.xy*5.+d.z*3.))*smoothstep(.02,.35,d.z);
   }
   { float dk=smoothstep(discSize-(1.-discSize)*.6,discSize+(1.-discSize)*.3,dot(d,sunDir)); if(w.z>.5){ vec3 mu=(d-sunDir*dot(d,sunDir))/sqrt(1.-discSize*discSize);
   vec3 mn=normalize(mu-sunDir*sqrt(clamp(1.-dot(mu,mu),0.,1.))); dk*=.035+.965*smoothstep(-.05,.16,dot(mn,mSun))*(.72+.36*smoothstep(.3,.62,vn(mn.xz*2.6+mn.y*1.7+9.)));
   } add+=sunCol*dk; }
   vec2 cu=vec2(uv.x+time*.000035,uv.y); vec4 t0=texture2D(cl0,cu); vec4 k=vec4(lin(t0.rgb)*t0.a,t0.a)*w.x;
   if(w.y>0.){ vec4 t=texture2D(cl1,cu); k+=vec4(lin(t.rgb)*t.a,t.a)*w.y; } if(w.z>0.){ vec4 t=texture2D(cl2,cu); t.a*=smoothstep(.03,.16,t.a);
   k+=vec4(lin(t.rgb)*t.a,t.a)*w.z; }
   k*=smoothstep(1.,.9,uv.y)*(cl<0.?.25:1.); k.rgb=mix(c*k.a,k.rgb,.5+.5*smoothstep(.0,.11,h));                 // 靠海平線的雲淡進天色
   add*=1.-ov;
       if(ov>0.&&cl>-.5){ vec2 g=d.xy/(d.z+.16);                                                // 陰天：一整片雲蓋上來
         float n=.6*fbm(g*.9+vec2(time*.012,0.))+.4*fbm(g*2.7+vec2(time*.02,4.)); float lm=dot(c,vec3(.3,.59,.11));
         vec3 gr=vec3(.95,1.,1.03)*(lm*.45+.30*w.x+.13*w.y+.008*w.z)*(.62+.62*n)*(1.-.28*rain); gr*=mix(1.12,1.,smoothstep(0.,.3,h));
         c=mix(c,gr,ov*.94); k*=1.-ov*.85; }
       else if(ov>0.){ c=mix(c,vec3(dot(c,vec3(.33)))*.8,ov*.8); k*=1.-ov*.8; }
       c=(c+add)*(1.-k.a)+k.rgb+add*k.a*.2;
   if(cl>0.){ float hh=(.026+.018*vn(vec2(az*9.,1.))+.006*vn(vec2(az*40.,2.)))*smoothstep(.42,.75,az)*smoothstep(1.55,1.05,az);
   hh=max(hh,.016*exp(-pow((az+.92)/.075,2.))*(.75+.5*vn(vec2(az*70.,3.))));     // 遠方的海岬與小島
     vec3 hz=texture2D(sk0,vec2(uv.x,.02)).rgb; hz=lin(hz)*w.x+(w.y>0.?lin(texture2D(sk1,vec2(uv.x,.02)).rgb)*w.y:vec3(0.))+(w.z>0.?lin(texture2D(sk2,vec2(uv.x,.02)).rgb)*w.z:vec3(0.));
     c=mix(c,mix(land,hz,.62),smoothstep(hh,hh-.003,d.z)*step(.0001,hh));
     float dm=smoothstep(1.38,1.7,abs(az)); if(dm>0.){ float hd=(.010+.026*vn(vec2(az*3.3,5.))+.007*vn(vec2(az*70.,9.)))*dm;
     c=mix(c,mix(land,hz,.45)*(.92+.12*vn(vec2(az*90.,d.z*60.))),smoothstep(hd,hd-.003,d.z)); } }
   return c; }
 ${BEACH}
 void main(){ vec3 d=normalize(vD); vec3 cp=cameraPosition;
#ifdef MIR
   d.y=-d.y; cp.y=2.*mirY-cp.y;
#endif
   vec3 c;
   if(d.z>0.) c=sky(d,1.);
   else { float ch=cp.z+10.5; float t=ch/max(-d.z,.0004); vec2 wp=cp.xy+d.xy*t; float far=smoothstep(900.,60.,t);   // 從四樓往外看：眼睛離沙灘約 12 公尺
     float bend=smoothstep(10.,150.,wp.x);                                                      // 海岸線往東南彎過去
     float shore=52.+2.5*sin(wp.x*.035+1.)+1.2*vn(wp.xx*.11)-74.*bend; float sw=.55*sin(time*.45+wp.x*.09)+.35*sin(time*.31+wp.x*.21+2.);
     float off=(wp.y-shore)*mix(1.,.82,bend)-sw;
     float fa=length(fwidth(d)); float foot=t*fa*mix(1.,1./max(-d.z,.02),.38);                      // 一個畫素蓋住的地有多大
     vec2 sd2=normalize(sunDir.xy+1e-4); float ff=t*fa/max(-d.z,.02)*.20;
     c=vec3(0.); vec3 fc=vec3(dot(hor,vec3(.34)))+.25*hor;
     if(off>-.3){ vec2 dr=vec2(time*.10,time*.28);                                                // 沙子蓋住的地方不算海
     float a1=ln(RT*wp*vec2(.55,1.)+dr*.5,.55,ff),a2=ln(wp*vec2(.5,1.)+dr,1.3,ff),a3=ln(RT*wp+dr*1.4,2.7,ff),a4=ln(wp.yx-dr*1.7,5.3,ff);
     float sw1=ln(RT*wp*vec2(.30,1.)+dr*.4,.16,ff*.8),sw2=ln(wp*vec2(.22,1.)+dr*.5,.30,ff*.8); float n1=a1+.7*a2+.5*a3+.35*a4+.7*sw1+.7*sw2,n2=ln(wp*vec2(.6,1.)-dr*.4,.6,ff)+.7*ln(RT*wp*vec2(.6,1.)+dr,1.5,ff)+.6*ln(wp-dr,3.1,ff);
     vec3 n=normalize(vec3(n2*.085,n1*.13,1.)); vec3 r=reflect(d,n); r.z=abs(r.z)+.02; r=normalize(r);
     float F=.03+.97*pow(1.-max(dot(-d,n),0.),5.); vec3 rs=sky(r,-1.);
     float dep=off+9.*(vn(wp*vec2(.028,.06))-.5)*smoothstep(4.,22.,off); float gust=fbm(wp*vec2(.011,.034)+vec2(time*.006,0.))-.47;   // 深淺不齊、風吹過的暗塊
     vec3 body=mix(seaNear*vec3(.90,.97,1.),seaCol,smoothstep(6.,58.,dep)); body=mix(body,seaCol*vec3(.80,.89,1.06),smoothstep(60.,420.,off));
     body=mix(mix(sand*.80,seaNear,.45),body,smoothstep(0.,13.,dep)); float shal=smoothstep(15.,1.,off);
     body*=1.+shal*.5*ln(RT*wp+n1*.6+time*.08,1.7,ff)+gust*.42*smoothstep(12.,50.,off)+n1*.22;
     c=mix(body,rs,clamp(F,0.,1.)*mix(.46,.26,shal));
     float sdr=max(dot(r,sunDir),0.); c+=sunCol*glit*(pow(sdr,90.)*(.45+.9*smoothstep(.1,.5,n1+n2))+pow(sdr,34.)*1.3*smoothstep(.36,.46,ln(wp*vec2(.6,1.)+time*.16,4.4,ff)));   // 陽光閃爍
     c=mix(c,sky(normalize(vec3(d.xy,.03)),0.),smoothstep(.030,.0,-d.z)*.55);
     if(off<36.){ float face; float fo=surf(wp,off,foot,face); c*=1.-face*.20; c=mix(c,fc*(.90+.14*vn(wp*2.7)),max(fo*.90,off<9.?swash(wp,off,foot)*.85:0.)); } }
     if(off<1.2){ float wet; vec3 s=sandCol(wp,off,d,foot,sd2,wet);
       s=mix(s,sky(normalize(vec3(d.xy,-d.z+.02)),-1.),wet*(.04+.34*pow(1.+d.z,4.))*(.6+.6*vn(wp*vec2(.4,1.2))));                // 濕沙映著天
       float k=.34*(w.x+w.y*.6+w.z*.35)*(1.-ov*.8);
       towel(s,wp,vec2(-15.4,41.6),.5,vec3(.60,.74,.78),foot); towel(s,wp,vec2(-18.6,41.9),1.1,vec3(.90,.66,.55),foot); towel(s,wp,vec2(26.7,38.5),-.3,vec3(.88,.80,.58),foot);
       shade(s,wp,vec2(-17.,43.),foot,k); shade(s,wp,vec2(25.,40.),foot,k);
       { vec2 p=wp-vec2(6.,46.)-drop2(.35); p=vec2(p.x*.88+p.y*.47,-p.x*.47+p.y*.88); s*=1.-k*smoothstep(1.15,.8,length(p/vec2(2.45,.95))); }
       s=mix(s,mix(sand,hor,.5),smoothstep(.07,.0,-d.z)*.6); c=mix(s,c,smoothstep(-.15,1.1,off)); }
     { vec3 o=vec3(cp.xy,ch); if(wp.y<66.&&wp.y>34.){ boat(c,o,d,vec2(6.,46.),fa); parasol(c,o,d,vec2(-17.,43.),vec3(.96,.62,.50),0.,fa); parasol(c,o,d,vec2(25.,40.),vec3(.52,.74,.76),.4,fa); } }
     if(off<0.){
       if(d.x>.05&&cp.y<2.){ for(int k=3;k>=0;k--){ float fk=float(k); float tt=(36.+fk*fk*9.+fk*13.-cp.x)/d.x;
       vec2 hp=cp.xy+d.xy*tt; float zh=ch+d.z*tt;      // 東邊一排一排的矮樹，看得到樹頂
           float ld=smoothstep(-12.,-28.,(hp.y-52.+74.*smoothstep(10.,150.,hp.x))*.82); float cl=smoothstep(.36,.58,vn(vec2(hp.y*.05+fk*3.1,7.)));
           float hg=(2.0+4.4*vn(vec2(hp.y*.21+fk*11.,2.))+.7*abs(sin(hp.y*.85+fk*2.+2.*vn(vec2(hp.y*.3,fk)))))*cl*ld;
           if(zh<hg&&hg>.4){ float u=clamp(zh/hg,0.,1.); vec3 tc=land*(.50+.46*u+.2*vn(vec2(hp.y*1.4,zh*1.4)+fk*5.))+sunCol*.05*u*u;
           c=mix(tc,hor,.05+.08*fk); } } } }
     }
   gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))+(hash(gl_FragCoord.xy+fract(time))-.5)/255.,1.); }`,
    });
  {
    const g = new THREE.BufferGeometry();
    {
      const p = [];
      for (let i = 0; i < 8; i++) p.push(i & 1 ? 30 : -30, i & 2 ? 30 : -30, i & 4 ? 30 : -30);
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex([0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3]);
    }
    const o = new THREE.Mesh(g, stencil(skyMat(false), ST.NotEqual));
    o.frustumCulled = false;
    o.renderOrder = 5;
    scene.add(o);
    addMir(new THREE.Mesh(g, stencil(skyMat(true), ST.Equal)), 4);
  }

  // 雨絲：窗外（和陽台上）斜斜落下的細線，三層遠近
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const px = {value: new THREE.Vector3(1, 1, 1)};
  const drops = new THREE.Mesh(
    g,
    stencil(
      new THREE.ShaderMaterial({
        uniforms: Object.assign({px}, U),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,.99985,1.); }`,
        fragmentShader: `precision highp float; uniform vec3 px,w; uniform float time,rain; varying vec2 v; ${NOISE}
   void main(){ vec2 p=v*px.xy*.5/px.z; p.x+=p.y*.10; float a=0.;
     for(int i=0;i<3;i++){ float f=float(i), s=1.+f*.55; vec2 q=vec2(p.x*s/9.+f*17.,p.y*s/150.+time*(3.6-f*.7));
       q.y+=hash(vec2(floor(q.x),f))*9.; float r=hash(floor(q)+f*3.), x=abs(fract(q.x)-.5-(r-.5)*.5), y=fract(q.y);
       a+=step(.62,r)*smoothstep(.085*s,.0,x)*smoothstep(0.,.12,y)*smoothstep(.42,.16,y)*(.34-.07*f); }
     gl_FragColor=vec4(vec3(.86,.89,.90)*(w.x+w.y*.85+w.z*.42),a*rain); }`,
      }),
      ST.NotEqual,
    ),
  );
  drops.frustumCulled = false;
  drops.renderOrder = 5.7;
  scene.add(drops);
  return () => {
    const k = H.renderer.getPixelRatio();
    px.value.set(H.stage.clientWidth * k, H.stage.clientHeight * k, k);
    drops.visible = U.rain.value > 0.02;
  };
}
