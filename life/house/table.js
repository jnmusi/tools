/* 桌邊：有事才說話的幾句、一顆主要按鈕，還有桌上跟著紀錄變的碗、水杯與藥盒。
   內容由 LIFE.today（../today.js）算好，用 house-today 事件送過來；還沒登入、讀不到時是 NOTHING：不說話、桌上是中性的樣子 */
const V = new URL(import.meta.url).search;

export const NOTHING = {known: false, main: {go: 'meal', title: '吃飯', sub: ''}, say: [], food: false, glass: null, pills: null, sleep: '', battery: '', tiles: {}, ring: 0};
const NEUTRAL_GLASS = 0.8; // 不知道喝了多少：八分滿
const AT = {meal: 'meal', cup: 'cup', pills: 'pills'}; // 每一句掛在桌上哪一樣東西

export function makeTable(H, root, go) {
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="h-says"><i class="h-halo"></i>${Object.keys(AT)
      .map(k => `<button type="button" class="h-say" data-say="${k}"><b></b><small></small></button>`)
      .join('')}</div>
    <div class="h-foot"><button type="button" class="h-main"><b></b><small></small></button><p class="h-ok" hidden></p><p class="h-hint">登入後會看到今天的紀錄</p></div>
    <div class="h-bat"></div>`,
  );
  const $ = s => root.querySelector(s),
    says = $('.h-says'),
    halo = $('.h-halo'),
    foot = $('.h-foot'),
    main = $('.h-main'),
    bat = $('.h-bat'),
    bubble = Object.fromEntries(Object.keys(AT).map(k => [k, $(`[data-say=${k}]`)]));
  let now = NOTHING,
    show = false,
    scene = null; // 3D 備好以後才有
  const write = (el, a) => {
    el.querySelector('b').textContent = a ? a.title : '';
    el.querySelector('small').textContent = a ? a.sub : '';
  };
  write(main, now.main);
  main.onclick = () => now.main && go(now.main.go);
  for (const k in bubble) bubble[k].onclick = () => go(k);

  function set(x) {
    now = x || NOTHING;
    main.hidden = !now.main;
    write(main, now.main);
    $('.h-ok').hidden = !now.known || !!now.main;
    $('.h-ok').textContent = now.rest || '';
    for (const k in bubble)
      write(
        bubble[k],
        now.say.find(s => s.go === k),
      );
    bat.textContent = now.battery;
    if (scene) scene.dress();
    H.dirty = 2;
    H.kick();
    place();
  }

  /* 一句話放哪裡：先試平常的位置，會蓋到別的字就換一邊 */
  const M = 10;
  const box = (x, y, w, h) => [x, y, x + w, y + h],
    over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  function place() {
    const here = show && (H.st.spot === 'seat' || H.st.spot === 'door');
    root.classList.toggle('homeui', here);
    bat.classList.toggle('on', show && H.st.spot === 'watch' && !!now.battery);
    document.documentElement.toggleAttribute('data-meal-said', here && !!now.main && !!now.main.on);
    const talk = here && H.st.spot === 'seat';
    says.classList.toggle('on', talk);
    says.classList.toggle('stack', !!H.frozen);
    halo.classList.remove('on');
    if (!talk) return;
    const W = root.clientWidth,
      T = root.clientHeight,
      taken = [...document.querySelectorAll('.h-foot, .h-top, .h-left, .h-radio, #pill > *, #live > *, #knock')]
        .map(e => e.getBoundingClientRect())
        .filter(r => r.width && r.height)
        .map(r => box(r.x, r.y, r.width, r.height)); // 房間滿版，畫面座標就是房間座標
    for (const k in bubble) {
      const e = bubble[k],
        said = now.say.some(s => s.go === k),
        p = said && scene && !H.frozen ? scene.at(k) : null;
      e.classList.toggle('on', !!(said && (H.frozen || p)));
      if (!p) {
        e.style.transform = '';
        continue;
      }
      const w = e.offsetWidth,
        h = e.offsetHeight,
        x = v => Math.max(M, Math.min(W - M - w, v)),
        up = [x(p[0] - w / 2), p[1] - h - 8, ''],
        down = [x(p[0] - w * 0.3), p[1] + T * 0.052, 'dn'],
        side = [x(p[0] + (k === 'pills' ? T * 0.16 + 8 : 34)), p[1] - h / 2, 'no'],
        left = [x(p[0] - 34 - w), p[1] - h / 2, 'no'];
      let best = null,
        least = Infinity;
      for (const c of k === 'pills' ? [down, side, up, left] : [up, side, left, down]) {
        const b = box(c[0], c[1], w, h),
          out = Math.max(0, M - b[1]) + Math.max(0, b[3] - (T - M)),
          bad = taken.reduce((a, t) => a + over([b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6], t), 0) + out * w;
        if (bad < least) {
          least = bad;
          best = c;
        }
        if (!bad) break;
      }
      taken.push(box(best[0], best[1], w, h));
      e.style.transform = `translate(${best[0].toFixed(1)}px,${best[1].toFixed(1)}px)`;
      e.style.setProperty('--ax', Math.max(14, Math.min(w - 14, p[0] - best[0])).toFixed(1) + 'px');
      e.dataset.side = best[2];
    }
    /* 主要按鈕說的那一樣東西，桌上有一圈很淡的光 */
    const p = now.known && now.main && scene && !H.frozen ? scene.at(now.main.go) : null;
    if (!p) return;
    const r = scene.size(now.main.go, T * 0.26);
    halo.classList.add('on');
    halo.style.width = halo.style.height = (r * 2).toFixed(0) + 'px';
    halo.style.transform = `translate(${(p[0] - r).toFixed(1)}px,${(p[1] - r * 0.85).toFixed(1)}px)`;
  }

  /* 接上 3D：桌上的水與藥 */
  async function dress3D() {
    const THREE = await import('../body3d/three.min.js' + V),
      {META, V3, U, cam, st, GM} = H,
      P = META.P,
      spot = {meal: [P.meal[0], P.meal[1], P.meal[2] + 0.06], cup: [P.cup[0], P.cup[1], P.cup[2] + 0.11], pills: [P.pills[0], P.pills[1], P.pills[2] + 0.05]},
      level = makeGlass(H, THREE),
      cells = Object.keys(GM).filter(g => /^pill\d+$/.test(g)).length,
      v = new THREE.Vector3();
    scene = {
      at(k) {
        v.set(...spot[k]).applyMatrix4(cam.matrixWorldInverse);
        if (v.z > -0.1) return null;
        v.applyMatrix4(cam.projectionMatrix);
        const x = (v.x * 0.5 + 0.5) * root.clientWidth,
          y = (-v.y * 0.5 + 0.5) * root.clientHeight;
        return x > 10 && x < root.clientWidth - 10 && y > 70 && y < root.clientHeight - 90 ? [x, y] : null;
      },
      size: (k, px) => px / Math.hypot(spot[k][0] - st.x, spot[k][1] - st.y),
      dress() {
        level.value = now.glass === null ? NEUTRAL_GLASS : now.glass;
        if (GM.rice) GM.rice.visible = !!now.food;
        const left = now.pills; // 每一樣還在不在；超過格數時照比例
        for (let i = 0; i < cells; i++) {
          const full = !left || (left.length <= cells ? !!left[i] : i < Math.ceil((left.filter(Boolean).length / left.length) * cells));
          GM['pill' + i].visible = full;
        }
      },
    };
    scene.dress();
  }
  return {
    set,
    place,
    dress3D,
    show(on) {
      if (show === on) return;
      show = on;
      place();
    },
    get now() {
      return {...now, level: scene ? (now.glass === null ? NEUTRAL_GLASS : now.glass) : null};
    },
  };
}

/* 桌上的玻璃杯是模型，水面在這裡畫：杯裡是還沒喝的。回傳水位那個變數（0 到 1） */
function makeGlass(H, THREE) {
  const {META, V3, U, scene} = H,
    [x, y, z, r0, r1, h] = META.tglass,
    level = {value: NEUTRAL_GLASS},
    add = (geometry, material, order) => {
      const o = new THREE.Mesh(geometry, material);
      o.frustumCulled = false;
      o.renderOrder = order;
      scene.add(o);
    },
    shape = (points, index) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      g.setIndex(index);
      return g;
    };
  {
    const N = 28,
      p = [],
      ix = [];
    for (let a = 0; a <= N; a++) {
      const t = (a / N) * Math.PI * 2,
        o = a * 2;
      p.push(Math.cos(t), Math.sin(t), 0, Math.cos(t), Math.sin(t), 1);
      if (a < N) ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
    const c = p.length / 3;
    p.push(0, 0, 1);
    for (let a = 0; a < N; a++) ix.push(c, a * 2 + 1, a * 2 + 3);
    add(
      shape(p, ix),
      new THREE.ShaderMaterial({
        uniforms: Object.assign({lv: level, c: {value: V3(x, y, z)}, r: {value: V3(r0 * 0.985, r1 * 0.985, h)}}, U),
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float lv; uniform vec3 c,r; varying float k; void main(){ float t=position.z*lv; float R=mix(r.x,r.y,t); k=position.z;
  gl_Position=projectionMatrix*viewMatrix*vec4(c.xy+position.xy*R,c.z+t*r.z,1.); }`,
        fragmentShader: `precision highp float; uniform vec3 w; varying float k; void main(){ vec3 a=mix(vec3(.60,.72,.70),vec3(.90,.95,.92),smoothstep(.9,1.,k));
  a*=w.x+w.y*vec3(.92,.78,.68)+w.z*vec3(.80,.72,.60); gl_FragColor=vec4(a,mix(.34+.10*w.z,.50+.22*w.z,smoothstep(.97,1.,k))); }`,
      }),
      7.5,
    );
  }
  {
    /* 杯口與杯底各一圈亮邊，夜裡才看得出杯子 */
    const N = 40,
      p = [],
      ix = [];
    for (const [a0, a1, zz] of [
      [r1, r1 * 1.13, z + h + 0.001],
      [r0 * 1.02, r0 * 1.2, z - 0.004],
    ])
      for (let a = 0; a <= N; a++) {
        const t = (a / N) * Math.PI * 2,
          o = p.length / 3;
        p.push(x + Math.cos(t) * a0, y + Math.sin(t) * a0, zz, x + Math.cos(t) * a1, y + Math.sin(t) * a1, zz);
        if (a < N) ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    add(
      shape(p, ix),
      new THREE.ShaderMaterial({
        uniforms: U,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
        fragmentShader: `precision highp float; uniform vec3 w; void main(){ gl_FragColor=vec4(vec3(1.,.96,.88),w.x*.30+w.y*.34+w.z*.55); }`,
      }),
      8.2,
    );
  }
  return level;
}
