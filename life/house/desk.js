/* 電腦桌：每日行程（../../day/）開在這台電腦裡。
   走過去的路上先在背景打開它；走到了，螢幕上是載入畫面；讀好以後鏡頭拉近，螢幕填滿整個畫面就是每日行程。
   每日行程是它自己的頁面、自己的登入，這裡不碰它的資料，只看它的載入畫面收起來了沒有。返回鍵、左上角「回房間」退回電腦桌前 */
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
  SIZE = [1056, 600], // 螢幕上那一面畫多大
  LONG = 25000; // 這麼久還沒好就說一聲
const SRC = new URL('../../day/', import.meta.url).href;
const ICON =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11.200 12 4.500l8 6.700V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M9.800 20v-5.200h4.400V20"/></svg>';

/** 把 w×h 的長方形貼到四個點上（左上、右上、右下、左下）的 matrix3d */
export function pin(w, h, [a, b, c, d]) {
  const dx1 = b[0] - c[0],
    dx2 = d[0] - c[0],
    dx3 = a[0] - b[0] + c[0] - d[0],
    dy1 = b[1] - c[1],
    dy2 = d[1] - c[1],
    dy3 = a[1] - b[1] + c[1] - d[1],
    den = dx1 * dy2 - dx2 * dy1 || 1e-9,
    g = (dx3 * dy2 - dx2 * dy3) / den,
    k = (dx1 * dy3 - dx3 * dy1) / den;
  const m = [b[0] - a[0] + g * b[0], d[0] - a[0] + k * d[0], a[0], b[1] - a[1] + g * b[1], d[1] - a[1] + k * d[1], a[1]];
  return `matrix3d(${[m[0] / w, m[3] / w, 0, g / w, m[1] / h, m[4] / h, 0, k / h, 0, 0, 1, 0, m[2], m[5], 0, 1].map(v => +v.toFixed(9)).join(',')})`;
}

export function makeDesk(H, root, {still, back}) {
  root.insertAdjacentHTML('beforeend', `<div class="h-scr" role="status" hidden><p></p><b>每日行程</b><i><u></u></i><small></small></div>`);
  const face = root.querySelector('.h-scr'),
    line = face.querySelector('u'),
    told = face.querySelector('small');
  let box = null, // 整頁：上面一條「回房間」，下面是每日行程
    frame = null,
    at = '', // ''、load（螢幕上在載入）、in（拉近中）、on（整頁）、out（退回來）
    ready = null,
    from = null;
  const day = () => {
    try {
      return frame.contentWindow.DAYLOAD ? frame.contentDocument : null;
    } catch {
      return null; // 打不開時是瀏覽器自己的錯誤頁
    }
  };
  /* 先在背景打開。按下去的那一刻就做，登入視窗才不會被當成廣告擋掉 */
  function prepare() {
    if (frame || navigator.onLine === false) return;
    box = document.createElement('section');
    box.id = 'desk-day';
    box.setAttribute('aria-label', '每日行程');
    box.inert = true;
    box.innerHTML = `<div class="dd-bar"><button type="button">${ICON}回房間</button></div>`;
    box.querySelector('button').onclick = () => back();
    frame = document.createElement('iframe');
    frame.title = '每日行程';
    frame.src = SRC;
    box.append(frame);
    document.body.append(box);
    let quietSince = 0;
    ready = new Promise((ok, no) => {
      const t0 = performance.now(),
        look = setInterval(() => {
          if (!frame) return clearInterval(look);
          const d = day(),
            gate = d && d.getElementById('gate'),
            busy = !gate || (!gate.hidden && gate.dataset.st === 'load' && !gate.classList.contains('out')),
            now = performance.now();
          if (d) {
            const bar = d.querySelector('#gate-load [role=progressbar]');
            if (bar && at === 'load') step(Math.max(0.12, +bar.getAttribute('aria-valuenow') / 100), bar.getAttribute('aria-valuetext') || '');
          }
          if (busy) quietSince = 0;
          else quietSince = quietSince || now;
          // 讀好了，或停在它自己的登入畫面：都算好了。停穩半秒才算，開頭一瞬間還沒決定要不要自己登入
          if (quietSince && now - quietSince > 500) {
            clearInterval(look);
            ok();
          } else if (now - t0 > LONG && !d) {
            clearInterval(look);
            no(new Error('打不開'));
          }
        }, 120);
    });
    ready.catch(() => at || drop()); // 沒人在等的那次失敗也清掉，下次重新打開
  }
  function drop() {
    if (box) box.remove();
    box = frame = ready = null;
  }
  function step(p, text) {
    line.style.scale = `${Math.min(1, p)} 1`;
    if (text !== undefined) told.textContent = text;
  }

  /* 走到了 */
  async function start() {
    if (at) return;
    if (!frame && navigator.onLine === false) return H.say('每日行程', '現在沒有網路，連上以後再點一次');
    prepare();
    at = 'load';
    face.querySelector('p').textContent = new Intl.DateTimeFormat('zh-TW', {month: 'long', day: 'numeric', weekday: 'long'}).format(new Date()).replace(/ ?星期/, ' 週');
    step(0.06, '正在打開');
    face.hidden = false;
    face.classList.toggle('flat', !!still());
    place();
    const t0 = performance.now(),
      slow = setTimeout(() => at === 'load' && (told.textContent = '比平常久，再等一下'), 12000),
      mine = ready;
    try {
      await mine;
    } catch {
      if (at === 'load') {
        rest();
        H.say('每日行程', '現在打不開，看一下網路再試一次');
      }
      drop();
      return;
    } finally {
      clearTimeout(slow);
    }
    await new Promise(ok => setTimeout(ok, Math.max(0, 700 - (performance.now() - t0)))); // 太快也留一眼，知道自己走進了哪裡
    if (at !== 'load') return; // 等的時候走開了
    step(1, '好了');
    at = 'in';
    if (!still()) await dive(1);
    if (at !== 'in') return;
    enter();
  }
  function enter() {
    at = 'on';
    if (!(history.state && history.state.day)) history.pushState({house: 1, day: 1}, ''); // 從瀏覽器的「往前」過來的，這一格已經在了
    box.style.transform = '';
    box.inert = false;
    box.classList.add('on');
    setTimeout(() => {
      if (at !== 'on') return;
      face.hidden = true;
      window.HOUSE.show(false); // 房間停下來，不和每日行程搶
      box.querySelector('button').focus({preventScroll: true}); // 還沒點進去之前，Esc 也能退
    }, 320);
  }
  /* 退回電腦桌前。頁面留著，再走進來就是剛才的樣子 */
  async function leave() {
    if (at !== 'on') return false;
    at = 'out';
    window.HOUSE.show(true);
    face.hidden = false;
    place();
    box.inert = true;
    box.classList.remove('on');
    if (!still()) await dive(0);
    rest();
    return true;
  }
  function rest() {
    at = '';
    face.hidden = true;
  }

  /* 鏡頭：從站的地方直直推到螢幕正前方，近到螢幕的邊都在畫面外 */
  const S = () => H.META.screen.corners.slice().reverse(); // 左上、右上、右下、左下
  function goal() {
    const s = S(),
      mid = [0, 1, 2].map(i => (s[0][i] + s[1][i] + s[2][i] + s[3][i]) / 4),
      w = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1], s[1][2] - s[0][2]),
      h = Math.hypot(s[3][0] - s[0][0], s[3][1] - s[0][1], s[3][2] - s[0][2]),
      a = [0, 1, 2].map(i => s[1][i] - s[0][i]),
      b = [0, 1, 2].map(i => s[0][i] - s[3][i]),
      n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      l = Math.hypot(...n),
      t = Math.tan((H.st.fov * Math.PI) / 360),
      d = Math.max(0.075, Math.min(h / 2 / t, w / 2 / (t * H.cam.aspect)) * 0.96),
      p = mid.map((v, i) => v + (n[i] / l) * d);
    return {p, yaw: Math.atan2(mid[0] - p[0], mid[1] - p[1]), pitch: Math.atan2(mid[2] - p[2], Math.hypot(mid[0] - p[0], mid[1] - p[1]))};
  }
  function dive(into) {
    return new Promise(done => {
      const st = H.st;
      if (into) from = {p: [st.x, st.y, st.z], yaw: st.yaw, pitch: st.pitch};
      const a = {p: [st.x, st.y, st.z], yaw: st.yaw, pitch: st.pitch},
        g = into ? goal() : from,
        turn = H.wrap(g.yaw - a.yaw);
      let t = 0;
      st.vy = st.vp = 0;
      H.walk = {
        spot: 'desk',
        dive(dt) {
          t = Math.min(1, t + dt / (calm ? 0.01 : into ? 1.25 : 0.9));
          const e = H.ease(t),
            r = H.ease(Math.min(1, t * 1.4));
          [st.x, st.y, st.z] = a.p.map((v, i) => v + (g.p[i] - v) * e);
          st.yaw = a.yaw + turn * r;
          st.pitch = a.pitch + (g.pitch - a.pitch) * r;
          if (t < 1) return;
          H.walk = null;
          st.spot = 'desk';
          done();
        },
        stop: done,
      };
      H.dirty = 2;
      H.kick();
    });
  }

  /* 每畫一格把載入畫面貼回螢幕的四個角 */
  function place() {
    if (face.hidden) return;
    if (still()) {
      face.style.transform = '';
      return;
    }
    const W = root.clientWidth,
      T = root.clientHeight,
      q = S().map(c => {
        const v = H.V3(...c).project(H.cam);
        return v.z > 1 ? null : [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * T];
      });
    face.style.visibility = q.every(Boolean) ? '' : 'hidden';
    if (q.every(Boolean)) face.style.transform = pin(...SIZE, q);
  }
  addEventListener('keydown', e => e.key === 'Escape' && at === 'on' && back());
  return {
    prepare,
    start,
    leave,
    place,
    get open() {
      return at === 'on';
    },
    /* 走開了：還在載入就收掉那一面，頁面在背景繼續讀 */
    away() {
      if (!at || at === 'on') return;
      if (H.walk && H.walk.dive) {
        H.walk = null; // 拉近到一半：人回到桌前，不要貼在螢幕上
        Object.assign(H.st, {x: from.p[0], y: from.p[1], z: from.p[2], yaw: from.yaw, pitch: from.pitch});
      }
      rest();
    },
    get at() {
      return at;
    },
  };
}
