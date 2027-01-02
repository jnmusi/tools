/* 每個材質共用的著色器片段：亂數紋路、調色、鏡子裡的鏡頭位置；以及鏡子用的遮罩設定 */
export const TONE = `uniform float sat,lsat,ov; uniform vec3 wb; vec3 lcol(vec3 l){ l=mix(l,l*1.3/(1.+l*.7),ov); return mix(vec3(dot(l,vec3(.3,.59,.11))),l,lsat);
  } vec3 tone(vec3 c){ c*=expo*wb; c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,sat); c=c*(1.0+c*0.10)/(1.0+c);
  c=c*1.06; c=pow(clamp(c,0.,1.),vec3(1./2.2)); return mix(c,c*c*(3.-2.*c),.22); }`;
/* vn 的四個角一定用整數算：手機的晶片會把「(格子+1)×常數」拆開算，捨入差一點點，隔壁兩格在邊上就對不起來，陰天的雲會出現一道道直線 */
export const NOISE = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float hi(ivec2 q){highp uvec2 u=uvec2(q);highp uint n=u.x*1597334677u^u.y*3812015801u;n=(n^(n>>15))*2246822519u;n^=n>>13;n*=3266489917u;n^=n>>16;return float(n&0xffffffu)/16777216.;}
  float vn(vec2 p){vec2 k=floor(p),f=p-k;ivec2 i=ivec2(k);f=f*f*(3.-2.*f);return mix(mix(hi(i),hi(i+ivec2(1,0)),f.x),mix(hi(i+ivec2(0,1)),hi(i+ivec2(1,1)),f.x),f.y);
  }
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}`;
export const CAMP = `\n#ifdef MIR\n vec3 camP=vec3(cameraPosition.x,2.*mirY-cameraPosition.y,cameraPosition.z);
  if(vP.y<mirY+.002) discard;\n#else\n vec3 camP=cameraPosition;\n#endif\n`;
/* 色碼 → 著色器裡的 vec3 */
export const rgb = h => {
  const n = parseInt(h.slice(1), 16);
  return `vec3(${((n >> 16) / 255).toFixed(4)},${(((n >> 8) & 255) / 255).toFixed(4)},${((n & 255) / 255).toFixed(4)})`;
};
export const ST = {Always: 519, Equal: 514, NotEqual: 517, Replace: 7681};
export const stencil = (m, fn) => {
  m.stencilWrite = true;
  m.stencilFunc = fn;
  m.stencilRef = 1;
  return m;
};
