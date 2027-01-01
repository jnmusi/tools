/* 沙灘與近岸的海：沙面的起伏與踩痕、濕沙、浪花、海草、陽傘、小船。接在 sky.js 的著色器裡用
   每一層紋路都看「一個畫素蓋住多大一塊地」（foot）：比紋路還大就淡掉，遠處才不會出現規律的條紋 */
export const BEACH = `
 const mat2 RT=mat2(.80,.60,-.60,.80);
 float ln(vec2 p,float f,float foot){ float k=1.-smoothstep(.22,.75,f*foot); return k>0.?(vn(p*f)-.5)*k:0.; }
 float web(vec2 p,float foot){ float k=1.-smoothstep(.2,.7,foot*1.6); float a=1.-abs(2.*vn(p*1.5)-1.),b=1.-abs(2.*vn(RT*p*3.3+7.)-1.); return mix(.34,smoothstep(.62,.98,a*.62+b*.42),k); }
 /* 沙面高低：大的緩坡、踩過的坑、風吹的細紋 */
 float sandH(vec2 p,float tr,float foot){ vec2 a=RT*p,b=RT*a; vec2 wob=vec2(vn(p*.31),vn(p*.31+9.))*.8;
   float h=.50*ln(b+wob,.30,foot)+tr*(.20*ln(a+wob,.95,foot)+.11*ln(b+3.,1.9,foot));
   /* 踩過的坑：一格一個淺淺的圓窩，大小深淺不一 */
   for(int k=0;k<2;k++){ float cs=k==0?1.05:.58; vec2 g=(k==0?a:b)/cs,id=floor(g); vec2 f=fract(g)-.5-(vec2(hash(id+1.7),hash(id+5.3))-.5)*.5; float q=dot(f,f)*(9.+9.*hash(id+8.1)); h-=tr*cs*.15*hash(id+3.9)*max(0.,1.-q)*max(0.,1.-q)*(1.-smoothstep(.25,.7,foot/cs)); }
   return h; }
 /* 一串腳印：沿著彎彎的路左右交錯，朝太陽那邊的邊暗、另一邊亮 */
 float steps(vec2 p,vec4 k,vec2 sd,float foot){ float yy=k.x+k.y*sin(p.x*k.z+k.w)+1.1*sin(p.x*k.z*2.7+k.w*3.); float g=p.x/.72; float i=floor(g); float side=mod(i,2.)*2.-1.;
   vec2 f=vec2((g-i-.5)*.72+(hash(vec2(i,k.x))-.5)*.16,p.y-yy-side*.15-(hash(vec2(i,k.w))-.5)*.10); vec2 e=f/vec2(.20,.105); float r=length(e); float m=smoothstep(1.25,.7,r)*(1.-smoothstep(.08,.3,foot));
   return -m*(.5+.9*dot(normalize(e+1e-4),sd)*smoothstep(.1,.9,r)); }
 vec3 sandCol(vec2 wp,float off,vec3 d,float foot,vec2 sd,out float wet){
   vec3 amb=mix(vec3(dot(sand,vec3(.4))),sand*1.2,.55); float lo=vn(wp.xx*.13)+.5*vn(wp.xx*.41+4.);
   float line=off+5.2+2.6*lo;                                                                      // 上一次漲潮到的地方，彎彎的
   wet=smoothstep(-.9,1.2,off+3.4+1.6*lo); float damp=smoothstep(-.35,.25,line);
   float dune=clamp(smoothstep(-16.,-40.,off)*smoothstep(4.,30.,wp.x)+smoothstep(30.,14.,wp.y)*.7,0.,1.);
   float tr=smoothstep(.4,-3.5,line)*(.55+.75*smoothstep(.3,.7,vn(wp*.09+2.)));
   float e=max(.10,foot*.7); float h0=sandH(wp,tr,foot); float sl=(h0-sandH(wp+sd*e,tr,foot))/e;
   float big=fbm(wp*.045)-fbm(wp*.045+sd*.16);
   float rp=dot(wp,vec2(.35,.94))*19.+7.*vn(RT*wp*.55)+4.*vn(wp*1.3); float rk=(1.-smoothstep(.05,.14,foot))*smoothstep(.45,.7,vn(wp*.12+20.))*(1.-damp);   // 風紋只在幾塊地方
   float lit=1.+clamp(sl*.34,-.30,.20)+big*(1.1+1.3*dune)+.05*sin(rp)*rk;
   float gr=ln(wp,17.,foot)*.13+ln(RT*wp,37.,foot)*.16+ln(wp+3.,6.,foot)*.06+(hash(floor(wp*26.))-.5)*.07*(1.-smoothstep(.02,.09,foot));
   vec3 dry=mix(vec3(dot(sand,vec3(.3,.59,.11))),sand,.96); dry*=vec3(1.,.985,.95)*.95+.20*(fbm(RT*wp*.07+3.)-.47)+gr; dry=mix(dry,dry*vec3(.93,.90,.86),smoothstep(.45,.75,vn(RT*wp*.33)));
   vec3 s=dry*lit;
   if(wp.y>26.&&wp.y<46.) s*=1.+.20*(steps(wp,vec4(37.5,2.6,.071,.4),sd,foot)+steps(wp,vec4(40.5,1.9,.093,2.1),sd,foot)+steps(wp,vec4(31.,3.4,.052,4.),sd,foot))*(1.-damp*.5);
   s*=mix(vec3(1.),vec3(.80,.77,.74),damp*(.85+.3*(vn(wp*vec2(.5,1.4))-.5))); s*=mix(vec3(1.),vec3(.86,.83,.80),wet);
   if(abs(line+1.)<4.){ float wl=exp(-pow(line/.34,2.))+.45*exp(-pow((line+2.1+1.2*vn(wp.xx*.3))/.3,2.)); float cl=smoothstep(.55,.72,vn(wp*vec2(1.5,2.7)))*smoothstep(.35,.62,vn(RT*wp*6.3))*smoothstep(.35,.6,vn(wp.xx*.19+6.));
     s=mix(s,vec3(.25,.22,.15)*amb*1.5,clamp(wl*cl,0.,1.)*.72); }                                   // 漲潮線上的海草
   { vec2 g=wp*1.15,id=floor(g),f=fract(g)-.5-(vec2(hash(id+2.3),hash(id+6.1))-.5)*.7; float r=(.03+.07*hash(id+8.))*1.15; float on=step(.90,hash(id+4.7));
     float m=smoothstep(r+foot,r*.5,length(f*vec2(1.,1.3)))*on*min(1.,r/max(foot,.001)); s=mix(s,amb*mix(vec3(.52,.47,.42),vec3(1.10,1.06,1.),step(.6,hash(id+1.9))),m*.7); }   // 小石頭、貝殼
   if(dune>0.||wp.y<34.){ for(int k=0;k<2;k++){ float cs=k==0?2.3:1.35; vec2 g=(k==0?wp:RT*wp+40.)/cs,id=floor(g); vec2 f=(fract(g)-.5-(vec2(hash(id+2.3),hash(id+6.1))-.5)*.5)*cs;
       float z=clamp(smoothstep(27.,13.,wp.y+6.*vn(wp.xx*.07))+dune*.8,0.,1.)*smoothstep(.48,.72,vn(id*cs*.16+3.)); float on=step(1.-.62*z,hash(id+4.)); if(on>0.){
       float R=cs*(.20+.13*hash(id+9.)),r=length(f),a=atan(f.y,f.x); float bl=vn(vec2(a*4.2+id.x*7.,id.y))*.6+vn(vec2(a*11.+id.y*5.,2.+id.x))*.55; float edge=R*(.35+.85*bl);
       vec2 fs=f+sd*.20; float sh=smoothstep(R*.95,R*.2,length(fs)); s*=1.-.30*sh;
       float in1=smoothstep(edge+foot*.6,edge*.55,r); vec3 gc=mix(vec3(.30,.34,.19),vec3(.78,.74,.50),clamp(vn(vec2(a*16.+id.x,r*3.))*1.1-.12+.35*r/R,0.,1.)); s=mix(s,amb*gc*(.72+.45*dot(f/R,sd)),in1*.9); } } }   // 一叢一叢的濱海草
   return s; }
 /* 近岸的浪：一道道往岸上推，前緣碎成白沫，後面拖著網一樣的泡沫 */
 float surf(vec2 wp,float off,float foot,out float face){ float u=(off+2.2*vn(wp*vec2(.07,.05)))/10.5+time*.040; float id=floor(u),v=u-id; face=0.; float near=smoothstep(31.,7.,off)*smoothstep(.2,2.,off);
   float brk=smoothstep(.34,.62,vn(vec2(wp.x*.085+id*7.3,id*3.1+time*.03))+.35*(near-.5)); float wd=(.045+.07*vn(vec2(wp.x*.35,id)))*(.4+.9*near);
   float roll=smoothstep(0.,.018,v)*smoothstep(wd*1.7,wd*.5,v)*(.62+.5*vn(wp*vec2(1.3,3.1)+time*.35)); float tail=smoothstep(.55,.06,v)*web(wp+vec2(0.,time*.12),foot)*.55;
   face=smoothstep(.86,1.,v)*near*.9; return clamp((roll+tail)*brk*near,0.,1.); }
 float swash(vec2 wp,float off,float foot){ float w=.55+1.2*vn(vec2(wp.x*.21,time*.06)); float edge=smoothstep(w,.0,abs(off-.28*w))*(.55+.55*vn(wp*vec2(1.7,3.)+time*.25));
   float net=web(wp*vec2(1.,1.25)-vec2(0.,time*.10),foot)*smoothstep(8.5,.8,off)*smoothstep(-.2,.6,off)*.62; return clamp(max(edge,net),0.,1.); }
 /* 有高度的東西：陽傘是一片圓頂加一根桿子，小船是半個蛋殼；影子落在背著太陽的那邊 */
 vec2 drop2(float z){ vec2 o=sunDir.xy/max(sunDir.z,.18); return -o*min(1.,2.6/max(length(o),.01))*z; }
 void shade(inout vec3 c,vec2 wp,vec2 at,float foot,float k){ vec2 p=wp-at; c*=1.-k*smoothstep(1.55+foot,1.05,length(p-drop2(1.9))); c*=1.-k*.6*smoothstep(.07+foot,.02,abs(dot(p,normalize(vec2(-sunDir.y,sunDir.x)+1e-4))))*step(0.,dot(p,drop2(1.)))*step(length(p),length(drop2(1.9))); }
 void towel(inout vec3 c,vec2 wp,vec2 at,float a,vec3 col,float foot){ vec2 p=wp-at; p=vec2(p.x*cos(a)+p.y*sin(a),-p.x*sin(a)+p.y*cos(a)); vec2 q=abs(p)-vec2(.92,.44); float m=smoothstep(foot,-foot,max(q.x,q.y)); c=mix(c,mix(vec3(dot(sand,vec3(.4))),sand*1.2,.55)*mix(col,vec3(1.08,1.05,.98),step(.5,fract(p.x*2.2))*.75)*(.95+.1*vn(wp*6.)),m*.94); }
 void parasol(inout vec3 c,vec3 o,vec3 d,vec2 at,vec3 ca,float ph,float fa){ vec2 q=at-o.xy; float s=dot(q,d.xy)/dot(d.xy,d.xy); vec3 P=o+d*s; vec3 amb=mix(vec3(dot(sand,vec3(.4))),sand*1.2,.55); float px=fa*s; if(length(P.xy-at)>2.5) return;
   if(P.z>0.&&P.z<1.9) c=mix(c,amb*vec3(.80,.74,.64),clamp((.045+px*.5-length(P.xy-at))/px,0.,1.)*min(1.,.09/px));
   vec3 m=o-vec3(at,.60); float b=dot(m,d),q2=dot(m,m)-3.06,D=b*b-q2; if(D<=0.) return; float t=-b-sqrt(D); vec3 h=m+d*t; float cov=smoothstep(0.,px*2.,h.z-.98)*clamp(sqrt(D)/(px*3.),0.,1.); if(cov<=0.) return;
   float a=atan(h.y,h.x)+ph; float sg=step(.5,fract(a*1.2732)); vec3 n=h/1.75; float li=.70+.42*max(dot(n,sunDir),0.)-.10*smoothstep(.06,.0,abs(fract(a*2.5465)-.5)-.44); c=mix(c,amb*mix(ca,vec3(1.12,1.09,1.02),sg)*li,cov); }
 void boat(inout vec3 c,vec3 o,vec3 d,vec2 at,float fa){ const mat2 B=mat2(.88,-.47,.47,.88); vec3 m=vec3(B*(o.xy-at),o.z),r=vec3(B*d.xy,d.z); vec3 amb=mix(vec3(dot(sand,vec3(.4))),sand*1.2,.55); float s=(.60-m.z)/r.z; vec2 e=(m.xy+r.xy*s)/vec2(2.35,.78); e.y*=1.+.35*e.x*e.x*step(0.,e.x); float u=length(e),px=fa*s;
   vec3 k=vec3(2.45,.86,.62),mm=(m-vec3(0.,0.,.58))/k,rr=r/k; float a=dot(rr,rr),b=dot(mm,rr),D=b*b-a*(dot(mm,mm)-1.);
   if(D>0.){ float t=(-b-sqrt(D))/a; float z=m.z+r.z*t; if(z<.60&&z>-.02){ vec3 n=normalize((mm+rr*t)/k); vec2 sl=B*sunDir.xy; c=mix(c,amb*mix(vec3(.44,.55,.58),vec3(1.04,1.02,.96),step(.40,z))*(.58+.5*max(dot(n,vec3(sl,sunDir.z)),0.)),clamp(sqrt(D)/(px*.9),0.,1.)); } }
   if(u<1.06){ vec3 in1=amb*vec3(.58,.47,.36)*(.55+.5*smoothstep(-.7,.9,e.y)); in1=mix(in1,amb*vec3(.86,.72,.55),max(smoothstep(.09,.05,abs(e.x+.25)),smoothstep(.09,.05,abs(e.x-.35)))); c=mix(c,mix(in1,amb*vec3(1.08,1.05,.98),smoothstep(.84,.90,u)),smoothstep(1.03,.97,u)); } }
`;
