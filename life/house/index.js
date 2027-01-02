/* 首頁：海邊的 3D 房間。這個檔負責開場、每一格的節奏、東西連到哪個功能；怎麼畫分在同資料夾的其他檔。
   和 App 的約定：要打開功能時在 document 發 house-open（detail 是代號），App 決定怎麼開。App 用 window.HOUSE 叫它停或回來 */
const V = new URL(import.meta.url).search;
const load = await import('./load.js' + V),
  {makeUI} = await import('./ui.js' + V),
  {makeWeather} = await import('./weather.js' + V),
  {makeTable} = await import('./table.js' + V),
  {makeDesk} = await import('./desk.js' + V);

const stage = document.getElementById('house'),
  canvas = stage.querySelector('canvas'),
  still = stage.querySelector('img');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
  modeNow = () => modeOf(new Date().getHours());
const modeOf = h => (h >= 6 && h < 16 ? 0 : h >= 16 && h < 19 ? 1 : 2);
const first = modeNow();

/* 每個地方有什麼：[代號, 名稱, 還沒開放]。一樣就直接打開，兩樣以上先出小選單 */
const HERE = {
  meal: [['eat']],
  water: [
    ['water', '喝水'],
    ['supp', '保健品'],
  ],
  cup: [['water']],
  pills: [['supp']],
  money: [['money']],
  nap: [['nap']],
  body: [['body']],
  watch: [['watch']],
  gym: [
    ['fitness', '健身', 1],
    ['stretch', '在家伸展'],
    ['office', '辦公室伸展', 1],
  ],
};
const LATER = {
  coffee: ['咖啡', '還沒開放。之後有手沖計時、水溫和繞圈的語音引導'],
  camera: ['家中攝影', '還沒開放。之後這張畫會換成家裡攝影機的畫面'],
  cook: ['烹飪', '還沒開放。之後接食譜和計時'],
  bath: ['盥洗', '還沒開放。之後記盥洗和保養'],
  fitness: ['健身', '還沒開放。之後接訓練紀錄'],
  office: ['辦公室伸展', '還沒開放。之後帶你站起來動一動'],
};

/* H 是各個檔共用的狀態 */
const H = {
  stage,
  still: calm,
  frozen: '',
  loaded: false,
  dirty: 2,
  walk: null,
  held: false,
  mode: first,
  ready: [false, false, false],
  st: {x: -0.1, y: -4.75, z: 1.5, yaw: 0, pitch: -0.1, vy: 0, vp: 0, fov: 0, spot: 'seat', room: 'living'},
  shown: document.documentElement.dataset.at !== 'page',
  kick() {},
};
let W = null,
  sound = null,
  light = null,
  menu = false,
  quiet = false,
  armed = false,
  addLight = null;
try {
  quiet = localStorage.getItem('life-house-quiet') === '1';
} catch {
  /* 照預設 */
}

const open = id => {
  desk.away(); // 打開別的東西：電腦桌那邊就不要再蓋上來
  document.dispatchEvent(new CustomEvent('house-open', {detail: id}));
};
const sky = () => {
  desk.away();
  weather.open();
};
const later = id => ui.say(...LATER[id]);
const ui = makeUI(stage, {
  go(id) {
    menu = false;
    if (id === 'more') open('more');
    else if (id === 'room') setQuiet(true);
    else if (id === 'vinyl' && !sound) return;
    else visit(id);
    sync();
  },
  choose(id) {
    if (id === 'record') {
      sound.record();
    } else if (LATER[id]) later(id);
    else open(id);
  },
  home: () => goHome(),
  eye() {
    if (H.walk) return;
    desk.away();
    if (quiet) setQuiet(false);
    else menu = !menu;
    sync();
  },
  sound() {
    if (sound) sound.toggle();
    sync();
  },
  weather: () => sky(),
});
H.say = ui.say;
H.note = ui.note;
H.glow = ui.glow;
const table = makeTable(H, stage, id => visit(id));
const desk = (H.desk = makeDesk(H, stage, {still: () => !!H.frozen, back: () => history.back()}));
H.closeMenu = () => {
  const was = menu;
  menu = false;
  if (was) sync();
  return was;
};
const weather = makeWeather(() => tick());

function setQuiet(q) {
  quiet = q;
  menu = false;
  try {
    localStorage.setItem('life-house-quiet', q ? '1' : '');
  } catch {
    /* 這次有效就好 */
  }
}
/* 走到那裡，再打開那裡的功能 */
function visit(id) {
  document.dispatchEvent(new CustomEvent('house-want', {detail: id}));
  if (id === 'vinyl' && sound && (H.st.spot === 'vinyl' || !sound.playing)) sound.record(); // 點唱片：放；已經在放，走過去不會被關掉，站在旁邊再點才停
  if (id === 'desk') {
    if (desk.at) return; // 已經在載入或拉近
    desk.prepare();
    if (H.st.spot === 'desk' && !H.walk) return H.arrived('desk', true);
  } else desk.away();
  if (W && !H.frozen) return W.go(W.SPOTS[id], {act: true});
  H.st.spot = id;
  H.arrived(id, true);
}
H.visit = visit;
H.arrived = (id, act) => {
  if (id !== 'seat') arm();
  else disarm(); // 自己走回桌邊的
  if (act && id === 'desk') desk.start();
  else if (act && LATER[id]) later(id);
  else if (act && HERE[id] && HERE[id].length === 1) open(HERE[id][0][0]);
  sync();
};

/* 出發時就放好，走到一半按返回鍵也是回桌邊 */
H.depart = () => arm();

/* 回桌邊：左下角的房子、Esc、手機返回鍵同一件事。離開桌邊時多放一格瀏覽紀錄，返回鍵才不會直接離開 */
const arm = () => {
  if (armed || !H.shown) return;
  history.pushState({house: 1}, '');
  armed = true;
};
const disarm = () => {
  if (!armed) return;
  armed = false;
  if (history.state && history.state.house) history.back();
};
function toSeat() {
  menu = false;
  desk.away();
  if (W && !H.frozen) W.home();
  else {
    H.st.spot = 'seat';
  }
  sync();
}
function goHome() {
  toSeat();
  disarm();
}
H.goHome = goHome;
addEventListener('popstate', () => {
  if (location.hash && location.hash !== '#home') return;
  const inside = !!(history.state && history.state.house);
  if (desk.open && !(history.state && history.state.day)) {
    armed = inside;
    return desk.leave().then(sync);
  }
  if (armed && !inside) {
    armed = false;
    if (H.stars && H.stars.hideStar()) arm(); // 先收起星星的介紹，再按才離開
    else toSeat();
  } else armed = inside;
});
armed = !!(history.state && history.state.house); // 在房間裡重新整理過

/* 瓷磚上的小字與綠色那一塊：只用今天真的有的紀錄；讀不到就只剩名稱 */
const HOT = {meal: 'meal', cup: 'water', pills: 'water'};
function tiles() {
  const x = table.now,
    on = sound && sound.state.radio;
  ui.tiles({...x.tiles, vinyl: on === 'on' ? '爵士電台播放中' : on === 'joining' ? '接通中' : ''}, x.known && x.main ? HOT[x.main.go] : '', x.ring);
}
/* 字跟著狀態走 */
function sync() {
  const {spot} = H.st,
    list = !H.walk && !menu && (spot === 'vinyl' && sound ? [['record', sound.playing ? '停下電台' : '放爵士電台']] : HERE[spot] && HERE[spot].length > 1 ? HERE[spot] : null);
  ui.choices(list || null);
  ui.menu(H.ok && !H.walk && menu, H.mode);
  tiles();
  ui.quiet(quiet);
  table.show(!!H.ok && !H.walk && !quiet && !menu);
  table.place();
  ui.sound(sound ? sound.on : true);
}
/* 時鐘、時段、天氣 */
function tick() {
  const m = modeNow(),
    w = weather.now();
  ui.clock(new Date());
  ui.sky(w, m === 2);
  if (light && w !== tick.was) light.weather(w ? w.kind : 'clear', !H.loaded);
  tick.was = w;
  if (m === H.mode || !H.ok) return;
  if (H.frozen) {
    H.frozen = 'none'; // 太慢而停在某一格的，換時段時改用備好的圖
    canvas.hidden = true;
    showStill(m).then(() => sync());
  } else if (light && H.ready[m]) {
    light.mode(m);
    sync();
  } else if (addLight) addLight(m).then(tick, () => {});
}
setInterval(tick, 5000);

/* 掀開載入畫面：只有這一次 */
function uncover() {
  H.ok = true;
  const c = document.getElementById('cover');
  if (c) {
    c.classList.add('gone');
    setTimeout(() => c.remove(), 1500);
  }
  document.documentElement.dataset.house = H.frozen ? 'still' : 'live';
  sync();
}
/* 靜態圖：沒有 WebGL、載不下來、太慢時用。直的橫的各一張，轉方向就換 */
let pic = '';
async function showStill(m) {
  const n = `still-${innerWidth < innerHeight ? 'p' : 'l'}-${m}.jpg`;
  H.mode = m;
  if (n === pic) return;
  pic = n;
  const i = await load.image(n).catch(() => null);
  if (pic !== n) return; // 圖還沒到就轉了方向，或 3D 已經回來了
  if (i) still.src = i.src;
  still.hidden = !i;
}
async function fail(why) {
  if (H.frozen) return;
  H.frozen = 'none';
  const {walk} = H; // 走到一半中斷：直接當作走到了，不然所有按鈕都在等它走完
  H.walk = null;
  if (walk && walk.stop) walk.stop();
  if (walk) H.st.spot = walk.spot || 'seat';
  console.info('首頁用靜態圖：' + why);
  canvas.hidden = true;
  await showStill(modeNow());
  uncover();
  if (walk) H.arrived(H.st.spot, walk.act && H.shown); // 人已經在別頁就不要跳出面板
}
addEventListener('resize', () => H.frozen === 'none' && showStill(H.mode));

window.HOUSE = {
  get spot() {
    return H.st.spot;
  },
  get state() {
    return {
      spot: H.st.spot,
      walking: !!H.walk,
      still: H.frozen,
      loaded: !!H.ok,
      mode: H.mode,
      menu,
      quiet,
      running: H.running ? H.running() : false,
      sound: sound && sound.state,
      table: table.now,
      weather: weather.now(),
    };
  },
  /* App 切到別頁就停止繪圖與聲音；回來從原來的地方接著 */
  show(on) {
    if (on && desk.open) return; // 每日行程開著，房間在底下休息
    if (!on) desk.away(); // 換到別頁：還在載入的電腦桌收掉
    if (H.shown === on) return;
    if (!on && H.snap && !H.frozen) H.pic = H.snap();
    H.shown = on;
    if (on && H.onshow) H.onshow();
    if (on && W) W.settle(); // 在別頁轉過方向
    if (on) armed = !!(history.state && history.state.house) || armed;
    if (sound) sound.rest();
    if (on) tick();
    H.dirty = 2;
    H.kick();
  },
  /* 離開房間那一刻的樣子（很小的一張），紙頁拿去當背景；沒有就空的 */
  get picture() {
    return H.frozen ? (still.hidden ? '' : still.src) : H.pic || '';
  },
  /* 唱片機的電台：「更多」裡也能開關 */
  radio: () => sound && sound.record(),
  radioOn: () => !!sound && sound.playing,
  weather: () => sky(),
  weatherText: () => weather.now(),
  inside: H,
};
tick();
weather.load();
const busy = () => !!(window.LIFE && window.LIFE.noisy && window.LIFE.noisy());
const {STATION} = await import('./radio.js' + V),
  WHY = {offline: '現在沒有網路，電台放不了', lost: '電台現在接不上'};
sound = (await import('./sound.js' + V)).makeSound(H, busy, (state, why) => {
  ui.radio(state === 'on' ? STATION.name : state === 'joining' ? '接通中' : '', state === 'on' ? STATION.page : '');
  if (why && !H.shown && window.LIFE) window.LIFE.toast(WHY[why], {bad: true}); // 在功能頁裡
  else if (why) ui.note(WHY[why], 5000);
  H.dirty = 2;
  H.kick();
  sync();
});
/* 桌邊的內容：由 today.js 算好送來 */
const today = x => {
  table.set(x);
  ui.sleep(x.sleep);
  tiles();
  sync();
};
document.addEventListener('house-today', e => today(e.detail));
if (window.LIFE && window.LIFE.today) today(window.LIFE.today.last);

if (!H.shown) await new Promise(ok => (H.onshow = ok)); // 直接開功能頁的：等真的回到房間才載
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('沒有 WebGL');
  if (typeof DecompressionStream === 'undefined') throw new Error('瀏覽器太舊');
  let late = 0;
  const slow = new Promise((_, no) => (late = setTimeout(() => no(new Error('太久沒載完')), 45000)));
  await Promise.race([start(), slow]);
  clearTimeout(late);
} catch (e) {
  if (!/沒有 WebGL|太舊/.test(e.message)) console.warn(e);
  if (!H.loaded) await fail(e.message); // 載入途中中斷、後來接回來的就不管逾時
}

async function start() {
  /* 先同時去拿目前時段要的資料，再載程式 */
  const small = Math.max(screen.width, screen.height) * (devicePixelRatio || 1) < 2000,
    cloud = m => `cloud-${m}${small ? '-s' : ''}.webp`;
  const files = Promise.all([
    load.json('meta.json'),
    load.bytes('shell.bin'),
    load.bytes('props.bin'),
    load.bytes(`light-${first}.bin`),
    load.image(`lm-${first}.webp`),
    load.image(`lc-${first}.webp`),
    load.image(`sky-${first}.jpg`),
    load.image(cloud(first)),
    load.json('stars.json'),
  ]);
  files.catch(() => {});
  const THREE = await import('../body3d/three.min.js' + V);
  const [walk, lights, shells, doors, mirrors, skies, props, stars, sea, touch, enters] = await Promise.all(
    ['walk', 'light', 'shell', 'door', 'mirror', 'sky', 'props', 'stars', 'sea', 'touch', 'enter'].map(f => import('./' + f + '.js' + V)),
  );
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, stencil: true, powerPreference: 'high-performance'});
  const [META, shellRaw, propsRaw, light0, lm, lc, skyPic, cloudPic, SD] = await files;
  if (H.frozen) return;
  META.P.counter = META.P.coffee || [2.76, -2.8, 1.02];
  META.P.vinyl = META.P.vinyl || [-1.95, -3.15, 0.78];

  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(70, 1, 0.06, 60),
    V3 = (x, y, z) => new THREE.Vector3(x, y, z),
    color = () => ({value: new THREE.Color()}),
    num = value => ({value});
  cam.up.set(0, 0, 1);
  /* 圖 → 材質。wrap：天空左右接得起來 */
  const Texture = Object.getPrototypeOf(THREE.DepthTexture);
  const tex = (img, wrap) =>
    Object.assign(new Texture(img), {
      colorSpace: '',
      flipY: true,
      generateMipmaps: false,
      minFilter: 1006,
      magFilter: 1006,
      premultiplyAlpha: false,
      needsUpdate: true,
      ...(wrap ? {wrapS: 1000, wrapT: 1001} : {}),
    });
  const texs = {lm: tex(lm), lc: tex(lc), sk: tex(skyPic, true), cl: tex(cloudPic, true)};
  /* 所有材質共用的一組變數：w 三個時段的比重、lm 光照圖、sk 天色、cl 雲、ov 陰、rain 雨 */
  const U = {
    w: num(V3(1, 0, 0)),
    lmax: num(V3(...META.lmax)),
    expo: num(1.42),
    sat: num(1),
    lsat: num(0.8),
    wb: num(V3(1, 1, 1)),
    winL: color(),
    lampPos: num(V3(0.2, -0.05, 1.95)),
    lamp: num(0),
    time: num(0),
    mirY: num(META.mirror.y),
    ov: num(0),
    rain: num(0),
    sunDir: num(V3(0, 1, 0)),
    hor: color(),
    sunCol: color(),
    seaCol: color(),
    seaNear: color(),
    sand: color(),
    land: color(),
    glow: color(),
    glit: num(1),
    star: num(0),
    discSize: num(0.9994),
    mSun: num(V3(0, 1, 0)),
    gN: num(V3(1, 0, 0)),
    gC: num(V3(0, 1, 0)),
  };
  for (const k in texs) for (let m = 0; m < 3; m++) U[k + m] = num(texs[k]); // 還沒載到的時段先指同一張，比重是 0，看不到
  Object.assign(H, {scene, cam, renderer, META, U, V3, hex: lights.hex, ease: walk.ease, wrap: walk.wrap, pick: new THREE.Raycaster()});
  const veil = stage.querySelector('.h-veil');
  W = walk.makeWalk(H, veil);
  H.spots = () => W.SPOTS;
  const lit = lights.makeLight(H, first),
    shell = shells.makeShell(H, load.unpack(shellRaw, META.shell)),
    stepDoor = doors.makeDoor(H),
    stepMirror = mirrors.makeMirror(H, shell),
    stepSky = skies.makeSky(H);
  const paint = props.makeProps(H, load.unpack(propsRaw, META.props.arrays), load.unpack(light0, META.props.light).light),
    night = (H.stars = stars.makeStars(H, SD)),
    ocean = (H.ocean = sea.makeSea(H, night.uniforms));
  H.objAt = touch.makeTouch(H, W).objAt;
  await table.dress3D();
  H.ready[first] = true;
  const w0 = weather.now();
  lit.weather(w0 ? w0.kind : 'clear', true);

  /* 補另一個時段的光；只載一次，載不到下次再試 */
  const asked = {};
  const add = m =>
    (asked[m] =
      asked[m] ||
      (async () => {
        const [raw, a, k, b, c] = await Promise.all([load.bytes(`light-${m}.bin`), load.image(`lm-${m}.webp`), load.image(`lc-${m}.webp`), load.image(`sky-${m}.jpg`), load.image(cloud(m))]);
        paint(m, load.unpack(raw, META.props.light).light);
        U['lm' + m].value = tex(a);
        U['lc' + m].value = tex(k);
        U['sk' + m].value = tex(b, true);
        U['cl' + m].value = tex(c, true);
        H.ready[m] = true;
      })().catch(e => {
        asked[m] = null;
        throw e;
      }));

  /* 畫面大小：手機直的看寬一點 */
  let ratio = Math.min(devicePixelRatio || 1, 2),
    wide = 70;
  /* 坐在桌邊時鏡頭靠近一點 */
  const lens = () => {
    const at = H.walk ? H.walk.spot : H.st.spot;
    /* 電腦桌在寬螢幕上用窄一點的鏡頭，旁邊的花瓶、杯子才不會被拉歪 */
    return at === 'seat' ? wide - (cam.aspect < 1 ? 4 : 2) : at === 'desk' && cam.aspect > 1 ? Math.min(wide, 42) : wide;
  };
  function fit() {
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    W.fitTo(cam.aspect < 1);
    wide = cam.aspect < 1 ? 82 : Math.min(74, (2 * Math.atan(1.19 / Math.sqrt(1 + cam.aspect * cam.aspect)) * 180) / Math.PI);
    if (!H.st.fov) H.st.fov = wide;
    H.dirty = 2;
    H.kick();
  }

  /* 迴圈：動的時候每一格都畫，靜止時每秒 10 格（只為了雲、海、紗、星星）；不在首頁、分頁藏起來就停 */
  const st = H.st,
    spin = [new THREE.Matrix4(), new THREE.Matrix4()];
  let last = performance.now(),
    rest = 0,
    raf = 0,
    slow = 0,
    times = [],
    was = '';
  /* 繞著一根直的軸轉（星星吊飾、唱片） */
  const turn = (mat, c, a) => {
    const [p, q] = spin;
    p.makeTranslation(c[0], c[1], 0);
    p.multiply(q.makeRotationZ(a));
    p.multiply(q.makeTranslation(-c[0], -c[1], 0));
    mat.uniforms.xf.value.copy(p);
  };
  function draw(dt, now) {
    stepDoor(dt);
    stepSky();
    lit.step(dt);
    night.step(dt);
    ocean.step(dt);
    sound.step();
    if (H.walk) W.step(dt);
    else if (!H.held) {
      st.yaw = H.wrap(st.yaw + st.vy * dt);
      st.pitch = touch.clampPitch(st.y, st.pitch + st.vp * dt);
      const f = Math.exp(-dt * 4.2);
      st.vy *= f;
      st.vp *= f;
    }
    st.fov += (lens() - st.fov) * Math.min(1, dt * 3.2);
    if (cam.fov !== st.fov) {
      cam.fov = st.fov;
      cam.updateProjectionMatrix();
    }
    const k = Math.cos(st.pitch);
    cam.position.set(st.x, st.y, st.z);
    cam.lookAt(st.x + Math.sin(st.yaw) * k, st.y + Math.cos(st.yaw) * k, st.z + Math.sin(st.pitch));
    cam.updateMatrixWorld();
    if (!calm) {
      const t = (U.time.value = now / 1000);
      if (H.GM.stars) turn(H.GM.stars, META.star, t * 0.11 + 0.3 * Math.sin(t * 0.37));
      if (H.GM.disc && META.disc && sound.playing) turn(H.GM.disc, META.disc, -t * 3.49);
    }
    stepMirror();
    table.place();
    desk.place();
    renderer.render(scene, cam);
  }
  const live = () => H.shown && !document.hidden && !H.frozen;
  function frame(now) {
    raf = 0;
    if (!live()) return;
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const active =
      H.walk ||
      H.held ||
      H.dirty > 0 ||
      lit.busy() ||
      night.busy() ||
      ocean.busy() ||
      H.door.t !== H.door.to ||
      Math.abs(st.vy) > 0.002 ||
      Math.abs(st.vp) > 0.002 ||
      Math.abs(st.fov - lens()) > 0.05 ||
      (sound.playing && st.spot === 'vinyl');
    if (!active) {
      rest += dt;
      if (rest < (calm ? 1e9 : 0.1)) {
        raf = requestAnimationFrame(frame);
        return;
      }
      dt = rest;
    }
    rest = 0;
    if (H.dirty > 0) H.dirty--;
    draw(dt, now);
    const s = st.spot + !!H.walk + H.mode;
    if (s !== was) {
      was = s;
      sync();
    }
    if (active) pace(dt * 1000);
    raf = requestAnimationFrame(frame);
  }
  /* 畫不動就先降解析度；一直太慢才換成靜態圖 */
  function pace(ms) {
    times.push(ms);
    if (times.length <= 90) return;
    const avg = times.reduce((a, b) => a + b) / times.length;
    times = [];
    if (avg <= 24) return;
    if (ratio > 1) {
      ratio = Math.max(1, ratio - 0.5);
      fit();
    } else if (avg >= 49 && ++slow > 3 && !H.walk && !H.keep) freeze('太慢');
  }
  /* 停在現在這一格，選單照樣能用 */
  function freeze(why) {
    renderer.render(scene, cam);
    still.src = canvas.toDataURL('image/jpeg', 0.85);
    still.hidden = false;
    H.frozen = why;
    console.info('首頁用靜態圖：' + why);
    document.documentElement.dataset.house = 'still';
    sync();
  }
  /* 別頁的背景：縮小再模糊。大小跟著螢幕，電腦上才不會放大成一格一格；畫完馬上抄，不必留住整個畫面 */
  H.snap = () => {
    try {
      const c = document.createElement('canvas');
      c.width = Math.round(Math.min(960, Math.max(320, stage.clientWidth / 2)));
      c.height = Math.round((c.width * canvas.height) / canvas.width);
      renderer.render(scene, cam);
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(canvas, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.8);
    } catch {
      return '';
    }
  };
  H.kick = () => {
    if (raf || !live()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  H.running = () => !!raf;
  document.addEventListener('visibilitychange', () => {
    H.dirty = 2;
    H.kick();
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    if (!H.frozen) broke = {mode: H.mode, walk: !!H.walk};
    fail('繪圖中斷');
  });
  /* 手機把 App 放到背景時，系統會把繪圖收回去；還回來以後材質和程式 three.js 會自己重送，這裡把房間接著畫 */
  let broke = null;
  canvas.addEventListener('webglcontextrestored', async () => {
    if (!broke || H.frozen !== 'none') return;
    await renderer.compileAsync(scene, cam).catch(() => {});
    if (!broke || renderer.getContext().isContextLost()) return;
    const {walk} = broke,
      mode = broke.mode;
    broke = null;
    pic = '';
    H.frozen = '';
    H.mode = mode;
    if (!H.loaded) {
      light = lit; // 載入途中就中斷的，從這裡接手，不再走進門
      addLight = add;
      H.loaded = true;
    }
    /* 走到一半中斷的、中斷時用選單換過地方的：人直接站到那裡 */
    const P = W.SPOTS[st.spot];
    if (P && (walk || Math.hypot(st.x - P.pos[0], st.y - P.pos[1], st.z - P.pos[2]) > 0.02)) {
      Object.assign(st, {x: P.pos[0], y: P.pos[1], z: P.pos[2], yaw: P.yaw, pitch: P.pitch, vy: 0, vp: 0});
      W.here(P);
    }
    times = [];
    fit();
    draw(0, performance.now());
    canvas.hidden = false;
    still.hidden = true;
    document.documentElement.dataset.house = 'live';
    tick();
    sync();
    H.kick();
  });
  new ResizeObserver(fit).observe(stage);

  /* 全部備好，畫好第一格，才掀開 */
  fit();
  const D = W.SPOTS.seat,
    upright = cam.aspect < 1,
    come = enters.makeEnter(H, stage);
  /* 平常從門外走進來；要求少一點動態的、或人已經在別頁的，直接在房間裡 */
  const ready = !calm && H.shown ? come(D, upright, () => W.here(D, upright)) : null;
  if (!ready) Object.assign(st, {x: D.pos[0], y: D.pos[1], z: D.pos[2], yaw: D.yaw, pitch: D.pitch});
  st.fov = lens();
  await renderer.compileAsync(scene, cam).catch(() => {});
  if (H.frozen || H.loaded) return;
  draw(0, performance.now());
  await new Promise(ok => (document.hidden ? ok() : requestAnimationFrame(() => requestAnimationFrame(ok))));
  if (H.frozen || H.loaded) return; // 載入途中繪圖中斷或逾時，已經換成靜態圖；或已經從中斷接回來
  light = lit;
  addLight = add;
  H.loaded = true;
  tick();
  uncover();
  if (ready) ready();
  else W.here(D, upright);
  H.kick();

  /* 閒下來再拿其他時段的，先拿下一個；省流量模式等真的到了那個時段才拿 */
  if (navigator.connection && navigator.connection.saveData) return;
  setTimeout(async () => {
    for (const m of [(first + 1) % 3, (first + 2) % 3]) await add(m).catch(() => {});
  }, 4000);
}
