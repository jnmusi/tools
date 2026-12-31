/* 運動室的鏡牆（假反射）：先標出鏡子露出來的地方，再把場景對著鏡面翻過去畫一次。H.addMirror 給別的東西也畫進鏡子裡 */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V),
  {ST, stencil} = await import('./shaders.js' + V);

export function makeMirror(H, shell) {
  const {scene, cam, st, U, META} = H,
    MIR = META.mirror,
    v = new THREE.Vector3(),
    sgeo = shell.geo,
    shellMat = shell.material;
  const mirObjs = [];
  const addMir = (o, ro) => {
    o.frustumCulled = false;
    o.renderOrder = ro;
    scene.add(o);
    mirObjs.push(o);
    return o;
  };
  const mirQuad = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([MIR.x0, MIR.y, MIR.z0, MIR.x1, MIR.y, MIR.z0, MIR.x1, MIR.y, MIR.z1, MIR.x0, MIR.y, MIR.z1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  };
  {
    const m = new THREE.ShaderMaterial({
      vertexShader: `void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `void main(){gl_FragColor=vec4(0.);}`,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    m.colorWrite = false;
    stencil(m, ST.Always);
    m.stencilZPass = ST.Replace;
    addMir(new THREE.Mesh(mirQuad(), m), 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m2 = new THREE.ShaderMaterial({
      vertexShader: `void main(){gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: `void main(){gl_FragColor=vec4(.5,.55,.55,1.);}`,
      side: THREE.DoubleSide,
    });
    m2.depthFunc = 1;
    stencil(m2, ST.Equal);
    addMir(new THREE.Mesh(g, m2), 2);
    addMir(new THREE.Mesh(sgeo, stencil(shellMat(true), ST.Equal)), 3);
    const m3 = new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `precision highp float; uniform vec3 w; varying vec3 vP; void main(){ vec3 V=normalize(vP-cameraPosition);
  float f=pow(1.-abs(V.y),3.); float k=w.x+w.y*.8+w.z*.25; gl_FragColor=vec4(vec3(.78,.84,.82)*k,.07+.22*f);
  }`,
    });
    addMir(new THREE.Mesh(mirQuad(), m3), 6);
  }

  const corners = [
    [MIR.x0, MIR.z0],
    [MIR.x1, MIR.z0],
    [MIR.x0, MIR.z1],
    [MIR.x1, MIR.z1],
    [(MIR.x0 + MIR.x1) / 2, (MIR.z0 + MIR.z1) / 2],
  ];
  function mirrorSeen() {
    if (st.y < MIR.y + 0.05 || st.room === 'entry') return false;
    let l = 0,
      r = 0,
      u = 0,
      d = 0,
      bh = 0;
    for (const c of corners) {
      v.set(c[0], MIR.y, c[1]).applyMatrix4(cam.matrixWorldInverse);
      if (v.z > -0.05) {
        bh++;
        continue;
      }
      v.applyMatrix4(cam.projectionMatrix);
      if (v.x < -1) l++;
      if (v.x > 1) r++;
      if (v.y < -1) d++;
      if (v.y > 1) u++;
    }
    if (bh === 5) return false;
    if (bh) return true;
    return !(l === 5 || r === 5 || u === 5 || d === 5);
  }
  H.addMirror = addMir;
  /* 每一格先看鏡子在不在畫面裡，不在就整組不畫 */
  return () => {
    const on = mirrorSeen();
    for (const o of mirObjs) o.visible = on;
  };
}
