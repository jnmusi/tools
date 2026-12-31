/* 窗外：天空、雲、海、沙灘。最後才畫，只畫窗外露出來的地方。ov＝陰的程度（0 晴、1 全陰），天氣由 weather.js 查、light.js 換算 */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {NOISE, ST, stencil} = await import('./shaders.js' + V);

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
     vec2 q=wp*vec2(.95,2.5)+vec2(time*.06,time*.2); float n1=vn(q)+.5*vn(q*2.3-time*.07); float n2=vn(q.yx*1.7+5.)+.5*vn(q.yx*3.9+time*.09);
     vec3 n=normalize(vec3((n1-.75)*.045*far,(n2-.75)*.065*far,1.)); vec3 r=reflect(d,n); r.z=abs(r.z)+.02; r=normalize(r);
     float F=.03+.97*pow(1.-max(dot(-d,n),0.),5.); vec3 rs=sky(r,-1.);
     vec3 body=mix(seaNear,seaCol,smoothstep(4.,75.,off)); body=mix(body,seaCol*vec3(.82,.90,1.06),smoothstep(60.,420.,off));
     body=mix(mix(sand,seaNear,.42),body,smoothstep(0.,10.,off));
     float shal=smoothstep(16.,1.,off); body*=1.+shal*.22*(smoothstep(.42,.8,vn(wp*vec2(1.5,3.1)+n1*.5+time*.08))-.4);                // 淺水看得到沙底的紋
     c=mix(body*(.95+.07*n1*far),rs,clamp(F,0.,1.)*mix(.46,.30,shal));
     float sdr=max(dot(r,sunDir),0.); c+=sunCol*glit*(pow(sdr,90.)*(.35+.65*smoothstep(1.0,1.5,n1+n2*.6)*far)+pow(sdr,34.)*1.1*step(.962,vn(wp*vec2(4.,7.)+time*.7))*far);
     // 陽光閃爍
     c=mix(c,sky(normalize(vec3(d.xy,.03)),0.),smoothstep(.022,.0,-d.z)*.6);
     vec3 fc=vec3(dot(hor,vec3(.34)))+.25*hor;                                                  // 浪：岸邊一條白，外面兩三道細的
     float wv=fract((off+1.5*vn(wp*.15))/11.-time*.035); float crest=smoothstep(.0,.05,wv)*smoothstep(.17,.05,wv)*smoothstep(36.,6.,off)*smoothstep(1.,3.,off)*(.4+.6*vn(wp*vec2(.9,2.)+time*.2));
     float fw=.7+1.3*vn(vec2(wp.x*.23,time*.05)); float foam=smoothstep(fw,.0,abs(off-.5*fw))*(.5+.5*vn(wp*vec2(1.2,3.)+time*.3));       // 浪花線有厚有薄
     float lace=smoothstep(.52,.74,vn(wp*vec2(1.3,2.4)+vec2(0.,time*.1))+.25*vn(wp*5.))*smoothstep(9.,1.,off)*smoothstep(-.3,.8,off);
     float f2=smoothstep(.9,.0,abs(off-3.2-1.5*vn(vec2(wp.x*.3,time*.07))))*(.3+.7*vn(wp*vec2(1.6,4.)-time*.2));
     c=mix(c,fc,max(max(foam*.82,crest*.5),max(lace*.42,f2*.4)));
     { float e=-d.z/length(d.xy); for(int b=0;b<0;b++){ float a0=b==0?.31:-.52; float e0=b==0?.0105:.0062;
     float sz=b==0?1.9:1.1; float da=atan(d.x,d.y)-a0; float tt=(e0-e)/(.0085*sz);       // 遠遠的帆船
         float sail=step(0.,tt)*step(tt,1.)*step(0.,da)*step(da,.0042*sz*(1.-tt))+step(0.,tt)*step(tt,.8)*step(da,-.0005*sz)*step(-.0026*sz*(1.-tt/.8),da);
         float hull=step(-.12,tt)*step(tt,.0)*step(abs(da-.0006*sz),.0046*sz);
         c=mix(c,fc*1.08,sail*.92); c=mix(c,fc*.35,hull*.8); } }
     if(off<0.){ vec2 sd2=normalize(sunDir.xy+1e-4); float amb=dot(sand,vec3(.4));
       float dz=clamp(smoothstep(-16.,-40.,off)*smoothstep(4.,30.,wp.x)+smoothstep(34.,14.,wp.y)*.6,0.,1.);              // 沙丘：東邊整片、房子腳下一點
       float dh=fbm(wp*.05)-fbm(wp*.05+sd2*.12); vec3 s=sand*(.94+.09*fbm(wp*.12+3.)+.03*vn(wp*5.))*(1.+dh*1.5*(.45+.55*dz))*(.97+.05*sin(wp.y*2.2+3.*vn(wp*.3)));
       { float wl=off+7.+2.2*vn(wp.xx*.17); float wr=smoothstep(.62,.85,vn(wp*vec2(1.1,3.6)))*smoothstep(1.5,.0,abs(wl));
       s=mix(s,vec3(.30,.33,.22)*amb*1.3,wr*.55); s+=amb*.5*step(.988,hash(floor(wp*5.)))*smoothstep(-22.,-3.,off);
       }   // 潮線上的海草、細碎的貝殼
       s=mix(s,s*.66+rs*.24,smoothstep(-7.,-.3,off)*(.75+.25*vn(wp*vec2(.5,1.3))));                                           // 濕沙
       float ty=38.+3.*sin(wp.x*.07)+1.5*sin(wp.x*.19); float sdn=step(.5,fract(wp.x*.65))*2.-1.; float fp=smoothstep(.17,.07,length(vec2((fract(wp.x*1.3)-.5)/1.3,(wp.y-ty-sdn*.18)*1.5)));
       s*=1.-.07*fp*step(-45.,wp.x)*step(wp.x,30.);   // 很淡的腳印
       { vec2 g=wp/2.6; vec2 id=floor(g); vec2 f=fract(g)-.5-(vec2(hash(id+2.3),hash(id+6.1))-.5)*.6;
       float gz=clamp(smoothstep(27.,15.,wp.y+5.*vn(wp.xx*.05))+dz,0.,1.)*smoothstep(.3,.6,vn(id*.21+3.));
       float ex=step(.72,hash(id+4.))*gz; float rr=length(f)/(.16+.16*hash(id+9.));   // 一叢一叢的草
         rr+=.5*(vn(wp*3.1)-.5); s*=1.-.12*smoothstep(1.5,.8,length(f+sd2*.07)/(.16+.16*hash(id+9.)))*ex;
         s=mix(s,mix(land,sand,.35)*vec3(1.08,1.12,.9)*(.9+.35*vn(wp*vec2(14.,5.))),smoothstep(1.,.6,rr)*ex*.8);
         }
       { vec2 p=wp-vec2(-17.,43.); float sh=smoothstep(1.35,1.1,length(p+sd2*1.3)); s*=1.-.3*sh; float u=length(p);
       float sg=step(.5,fract(atan(p.y,p.x)*1.2732)); s=mix(s,amb*mix(vec3(1.02,.74,.64),vec3(1.1,1.06,.98),sg)*(.9+.1*(1.-u)),smoothstep(1.25,1.18,u));
       }   // 兩把陽傘
       { vec2 p=wp-vec2(25.,40.); float sh=smoothstep(1.2,1.,length(p+sd2*1.2)); s*=1.-.3*sh; float u=length(p);
       float sg=step(.5,fract(atan(p.y,p.x)*1.2732+.5)); s=mix(s,amb*mix(vec3(.80,.92,.84),vec3(1.1,1.06,.98),sg),smoothstep(1.1,1.03,u));
       }
       { vec2 p=wp-vec2(6.,47.5); p=vec2(p.x*.88+p.y*.47,-p.x*.47+p.y*.88); float sh=smoothstep(1.1,.9,length((p+sd2*.5)/vec2(2.3,.85)));
       s*=1.-.25*sh; float hb=length(p/vec2(2.2,.72)); s=mix(s,amb*mix(vec3(.62,.66,.62),vec3(1.08,1.04,.96),smoothstep(.68,.78,hb)),smoothstep(1.,.94,hb));
       }   // 拉上岸的小船
       c=mix(s,mix(sand,hor,.5),smoothstep(.07,.0,-d.z)*.6);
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
