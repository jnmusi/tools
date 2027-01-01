/* 開場：站在門外，門往裡推開，走過玄關，停在開場的位置。點一下就跳過。
   載入畫面就是這扇關著的門（door-*.jpg，和這裡的第一格對得上），所以看起來是同一扇門 */
const V = new URL(import.meta.url).search,
  THREE = await import('../body3d/three.min.js' + V);

const LONG = 2.9, // 全程幾秒
  PUSH = 0.95; // 門推到底要多久

const REST = 400; // 手指離開多久以後才算新的一下
/* 手指按下就跳過，按鈕會立刻出現在手指底下；瀏覽器等手指放開才送出 click，會落在按鈕上。
   所以這一下到放開為止、以及緊接著的連點，都吃掉 */
function hush() {
  const KINDS = ['pointerdown', 'pointerup', 'pointercancel', 'click'];
  let off = 0;
  const eat = e => {
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
    clearTimeout(off);
    if (e.type !== 'pointerdown') off = setTimeout(() => KINDS.forEach(k => removeEventListener(k, eat, true)), REST);
  };
  KINDS.forEach(k => addEventListener(k, eat, true));
}

export function makeEnter(H, stage) {
  const {GM, META, st, ease, wrap} = H,
    F = META.front,
    spin = [new THREE.Matrix4(), new THREE.Matrix4()];
  GM.front.visible = true; // 門一直在，只有進門時才畫門外
  GM.porch.visible = false;
  function swing(a) {
    const [p, q] = spin,
      [x, y] = F.hinge;
    p.makeTranslation(x, y, 0);
    p.multiply(q.makeRotationZ(a));
    p.multiply(q.makeTranslation(-x, -y, 0));
    GM.front.uniforms.xf.value.copy(p);
  }
  /* 站到門外。to 是開場的位置；走完叫 done */
  return function enter(to, tall, done) {
    const a = tall ? F.stand : F.standWide,
      look = tall ? 0 : Math.atan2(F.lookWide[2] - a[2], F.lookWide[1] - a[1]),
      {pos: b, yaw, pitch} = to, // 記下出發時的；途中轉方向，走完由 walk.js 再換位置
      turn = wrap(yaw),
      // 一條彎：直直穿過門和玄關，進了客廳才轉向開場的位置
      way = [0, 1].map(i => [a[i], [-0.05, -4.7][i], [-0.1, -3.4][i], b[i]]),
      at = (p, u) => (1 - u) ** 3 * p[0] + 3 * (1 - u) ** 2 * u * p[1] + 3 * (1 - u) * u * u * p[2] + u ** 3 * p[3];
    let t = 0,
      over = false;
    GM.porch.visible = true;
    stage.classList.add('entering');
    document.documentElement.toggleAttribute('data-entering', true);
    const pose = () => {
      const u = ease(Math.max(0, Math.min(1, (t - 0.4) / (LONG - 0.4)))),
        r = ease(Math.max(0, Math.min(1, (u - 0.45) / 0.55)));
      st.x = at(way[0], u);
      st.y = at(way[1], u);
      st.z = a[2] + (b[2] - a[2]) * u;
      st.yaw = turn * r;
      st.pitch = look + (pitch - look) * r;
      swing(F.open * ease(Math.max(0, Math.min(1, (t - 0.1) / PUSH))));
    };
    /* 收尾：門在身後關好，門外不用再畫 */
    const end = () => {
      if (over) return;
      over = true;
      swing(0);
      GM.porch.visible = false;
      stage.classList.remove('entering');
      document.documentElement.toggleAttribute('data-entering', false);
      removeEventListener('pointerdown', skip, true);
      removeEventListener('keydown', skip, true);
      if (H.walk === w) H.walk = null;
      Object.assign(st, {x: b[0], y: b[1], z: b[2], yaw, pitch});
      done();
    };
    /* 點一下或按任何鍵：直接到開場位置。這一下只用來跳過，不會順便點到房間裡的東西 */
    const skip = e => {
      if (document.documentElement.dataset.at !== 'home') return;
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      end();
      if (e.type === 'pointerdown') hush();
    };
    const w = (H.walk = {
      spot: 'seat',
      tall,
      dive(dt) {
        t += dt;
        pose();
        if (t >= LONG) end();
      },
      skip: end,
      stop: end,
    });
    st.vy = st.vp = 0;
    pose();
    return () => {
      addEventListener('pointerdown', skip, true);
      addEventListener('keydown', skip, true);
    };
  };
}
