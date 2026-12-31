/* 落地窗中間兩扇會滑開的玻璃門、陽台欄杆，以及站到陽台才看得到的外牆 */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {NOISE} = await import('./shaders.js' + V);

export function makeDoor(H) {
  const {scene, U, st, ease} = H,
    DOOR = (H.door = {t: 0, to: 0, L: null, R: null});
  {
    const mk = side => {
      const P = [],
        N = [],
        K = [],
        I = [];
      const bx = (x0, x1, y0, y1, z0, z1, k) => {
        const F = [
          [
            [x0, y0, z0],
            [x1, y0, z0],
            [x1, y0, z1],
            [x0, y0, z1],
            [0, -1, 0],
          ],
          [
            [x1, y1, z0],
            [x0, y1, z0],
            [x0, y1, z1],
            [x1, y1, z1],
            [0, 1, 0],
          ],
          [
            [x0, y1, z0],
            [x0, y0, z0],
            [x0, y0, z1],
            [x0, y1, z1],
            [-1, 0, 0],
          ],
          [
            [x1, y0, z0],
            [x1, y1, z0],
            [x1, y1, z1],
            [x1, y0, z1],
            [1, 0, 0],
          ],
          [
            [x0, y0, z1],
            [x1, y0, z1],
            [x1, y1, z1],
            [x0, y1, z1],
            [0, 0, 1],
          ],
        ];
        for (const f of F) {
          const o = P.length / 3;
          for (let i = 0; i < 4; i++) {
            P.push(...f[i]);
            N.push(...f[4]);
            K.push(k);
          }
          I.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
      };
      const a = side < 0 ? -1.2 : -0.2,
        b = a + 1,
        s = 0.021;
      bx(a, a + s, 2.04, 2.074, 0.035, 2.83, 0);
      bx(b - s, b, 2.04, 2.074, 0.035, 2.83, 0);
      bx(a + s, b - s, 2.044, 2.07, 0.035, 0.075, 0);
      bx(a + s, b - s, 2.044, 2.07, 2.79, 2.83, 0);
      const h = side < 0 ? b - s : a + s - 0.012;
      bx(h + 0.001, h + 0.011, 2.026, 2.04, 0.92, 1.24, 1);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1));
      g.setIndex(I);
      const m = new THREE.ShaderMaterial({
        uniforms: Object.assign({sx: {value: 0}}, U),
        side: THREE.DoubleSide,
        vertexShader: `uniform float sx; attribute float k; varying float vK; varying vec3 vN,vP; void main(){ vK=k;
  vN=normal; vP=position+vec3(sx,0.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`,
        fragmentShader: `precision highp float; uniform vec3 w; varying float vK; varying vec3 vN,vP; void main(){ vec3 c=vec3(.80,.755,.655)*w.x+vec3(.70,.575,.475)*w.y+vec3(.505,.455,.385)*w.z;
  c*=abs(vN.y)>.5?1.:(abs(vN.x)>.5?.86:.95); c*=.93+.07*smoothstep(0.,1.4,vP.z); if(vK>.5) c=vec3(.13,.12,.11);
  gl_FragColor=vec4(c,1.); }`,
      });
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      scene.add(o);
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute([a + s, 2.056, 0.07, b - s, 2.056, 0.07, b - s, 2.056, 2.8, a + s, 2.056, 2.8], 3));
      q.setIndex([0, 1, 2, 0, 2, 3]);
      const gm = new THREE.ShaderMaterial({
        uniforms: Object.assign({sx: m.uniforms.sx}, U),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `uniform float sx; varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(sx,0.,0.),1.); }`,
        fragmentShader: `precision highp float; uniform vec3 w; varying vec3 vP; void main(){ gl_FragColor=vec4(vec3(1.,.99,.95),.035*(w.x+w.y*.8+w.z*.35)); }`,
      });
      const go_ = new THREE.Mesh(q, gm);
      go_.frustumCulled = false;
      go_.renderOrder = 8;
      scene.add(go_);
      return m.uniforms.sx;
    };
    {
      const g = new THREE.BufferGeometry(),
        P = [],
        N = [],
        I = [];
      const y0 = 3.345,
        y1 = 3.415,
        z0 = 1.1,
        z1 = 1.135,
        x0 = -6.46,
        x1 = 3.16;
      for (const f of [
        [
          [x0, y0, z0],
          [x1, y0, z0],
          [x1, y0, z1],
          [x0, y0, z1],
          [0, -1, 0],
        ],
        [
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
          [0, 0, 1],
        ],
      ]) {
        const o = P.length / 3;
        for (let i = 0; i < 4; i++) {
          P.push(...f[i]);
          N.push(...f[4]);
        }
        I.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setIndex(I);
      const m = new THREE.ShaderMaterial({
        uniforms: Object.assign({op: {value: 0}}, U),
        transparent: true,
        side: THREE.DoubleSide,
        vertexShader: `varying vec3 vN,vP; void main(){ vN=normal; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
        fragmentShader: `precision highp float; uniform vec3 w; uniform float op; varying vec3 vN,vP; ${NOISE} void main(){ float g=vn(vec2(vP.x*2.6,(vP.y+vP.z)*60.));
  vec3 c=mix(vec3(.62,.45,.29),vec3(.78,.60,.41),g)*(vN.z>.5?1.12:.78); c*=w.x*vec3(1.)+w.y*vec3(.98,.80,.72)+w.z*vec3(.34,.36,.42);
  gl_FragColor=vec4(c,op); }`,
      });
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.renderOrder = 9;
      scene.add(o);
      H.door.rail = o;
    }
    H.door.L = mk(-1);
    H.door.R = mk(1);
    H.door.rail.visible = false;
    {
      const P = [],
        I = [],
        Y = 2.212,
        q = (x0, x1, z0, z1) => {
          const o = P.length / 3;
          P.push(x0, Y, z0, x1, Y, z0, x1, Y, z1, x0, Y, z1);
          I.push(o, o + 1, o + 2, o, o + 2, o + 3);
        };
      q(-22, -5.9, -13, 9);
      q(1.8, 20, -13, 9);
      q(-3.7, -2.2, -13, 9);
      q(-5.9, -3.7, 2.86, 9);
      q(-5.9, -3.7, -13, 0);
      q(-2.2, 1.8, 2.86, 9);
      q(-2.2, 1.8, -13, 0);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      const m = new THREE.ShaderMaterial({
        uniforms: U,
        side: THREE.DoubleSide,
        vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
        fragmentShader: `precision highp float; uniform vec3 w; varying vec3 vP; ${NOISE}
   float box(vec2 p,vec2 a,vec2 b){ vec2 d=max(max(a-p,p-b),0.); return length(d); }
   void main(){ vec2 p=vP.xz; float n=fbm(p*1.7)*.6+fbm(p*vec2(5.,9.))*.4; float g=.90+.16*n; float d=min(box(p,vec2(-2.2,0.),vec2(1.8,2.86)),box(p,vec2(-5.9,0.),vec2(-3.7,2.86)));
     float fl=min(abs(p.y+.14),abs(p.y-3.12)); g*=1.-.16*smoothstep(.022,.008,fl); g*=.90+.10*smoothstep(0.,.10,d);
     g*=1.-.20*smoothstep(.5,0.,p.y)*step(0.,p.y);
     vec3 c=vec3(.905,.875,.815)*w.x+vec3(.82,.655,.57)*w.y+vec3(.215,.215,.235)*w.z; c*=g; c+=vec3(.50,.34,.18)*exp(-d*1.9)*(w.z*.55+w.y*.10);
     gl_FragColor=vec4(c,1.); }`,
      });
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
      H.door.wall = o;
    }
  }
  const doorStep = dt => {
    H.door.wall.visible = st.y > 2.0;
    H.door.to = (H.walk && H.walk.spot === 'sea') || st.y > 1.7 ? 1 : 0;
    if (H.door.t === H.door.to) return;
    const d = dt / (H.still ? 0.01 : 1.5);
    H.door.t = H.door.to > H.door.t ? Math.min(1, H.door.t + d) : Math.max(0, H.door.t - d);
    const e = ease(H.door.t) * 0.955;
    H.door.L.value = -e;
    H.door.R.value = e;
    H.door.rail.material.uniforms.op.value = Math.min(1, H.door.t * 1.4);
    H.door.rail.visible = H.door.t > 0;
  };
  return doorStep;
}
