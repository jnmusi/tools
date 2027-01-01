/* 房間上面的一層字：選單、左下三個圖示、右上的時間與天氣與昨晚睡眠、角落的小選單、電台名稱、一句話。只畫與收按鍵，要做什麼由 index.js 決定。桌邊那幾句在 table.js */
const svg = (d, w = 1.4) =>
  `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  home: '<path d="M4 11.2 12 4.500l8 6.700V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M9.800 20v-5.200h4.400V20"/>',
  tiles:
    '<rect x="4" y="4.500" width="6.500" height="6.500" rx="1.600"/><rect x="13.500" y="4.500" width="6.500" height="6.500" rx="1.600"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.600"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.600"/>',
  close: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
  sound:
    '<path d="M4 10v4h3.200L11.500 17.500v-11L7.200 10z"/><path class="on" d="M14.800 9.200a4 4 0 0 1 0 5.600M17.300 6.900a7.300 7.300 0 0 1 0 10.200"/><path class="off" d="m15 9.800 4.400 4.400M19.400 9.800 15 14.200"/>',
};
const SUN = '<circle cx="12" cy="12" r="4.200"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  MOON = '<path d="M19 14.500A7.800 7.800 0 0 1 9.500 5a7.800 7.800 0 1 0 9.500 9.500z"/>',
  CLOUD = '<path d="M7.200 17.500h9.600a3.700 3.700 0 0 0 .4-7.400 5.500 5.500 0 0 0-10.600-.7 4.100 4.100 0 0 0 .6 8.100z"/>',
  LOW = '<path d="M7.200 14.500h9.600a3.700 3.700 0 0 0 .4-7.400A5.500 5.500 0 0 0 6.600 6.400a4.100 4.100 0 0 0 .6 8.100z"/>';
const SKY = {
  clear: night => (night ? MOON : SUN),
  cloudy: () => CLOUD,
  overcast: () => CLOUD,
  fog: () => LOW + '<path d="M5 18h14M7.500 21h9"/>',
  rain: () => LOW + '<path d="M8.500 17.500l-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3"/>',
  storm: () => LOW + '<path d="M12.800 15.500l-2.600 3.200h3.200l-2 3"/>',
};
/* 選單是一面瓷磚：[走去哪, 名稱, 朗讀的完整名稱, 格子, 浮雕的畫框, 浮雕]。名稱下面那行小字與哪一塊是綠色，由今天的紀錄決定（today.js 的 tiles） */
const WAVE = (y, n) => `M0 ${y}${'c14-9 26 8 40 0s26-8 40 0'.repeat(n)}`;
const TILES = [
  ['meal', '吃飯', '', 'a', '180 180', '<path d="M14 92h132a66 66 0 0 1-42 62H56a66 66 0 0 1-42-62z"/><path d="M14 92c0-9 30-16 66-16s66 7 66 16"/><path d="m96 70 62-44M112 72l56-30"/>'],
  ['water', '喝水', '喝水與保健品', 'b', '200 100', `<path d="${WAVE(22, 3)}"/><path d="${WAVE(38, 3)}"/>`],
  ['nap', '午休', '', 'c', '108 108', '<path d="M66 20a34 34 0 1 0 22 50 28 28 0 0 1-22-50z"/>'],
  ['money', '記帳', '', 'd', '108 108', '<path d="M28 18h52v64H28zM40 18v64M52 36h18M52 50h18"/>'],
  ['body', '身體', '身體感覺', 'e', '108 108', '<circle cx="54" cy="30" r="13"/><path d="M26 92V72c0-16 12-22 28-22s28 6 28 22v20"/>'],
  ['gym', '運動', '', 'f', '108 108', '<path d="M34 54h40M26 34v40M82 34v40M15 43v22M93 43v22"/>'],
  ['watch', '手錶', '', 'g', '200 100', '<circle cx="150" cy="46" r="31"/><path d="M150 30v16l10 7"/><path class="ring" pathLength="100" d="M150 15a31 31 0 1 1-.01 0"/>'],
  ['vinyl', '唱片', '唱片機，爵士電台', 'h', '200 100', '<circle cx="140" cy="50" r="62"/><circle cx="140" cy="50" r="50"/><circle cx="140" cy="50" r="38"/><circle cx="140" cy="50" r="17"/><circle cx="140" cy="50" r="3.500"/>'],
  ['room', '看房間', '收起所有的字，只看房間', 'i', '108 108', '<path d="M14 52s14-22 40-22 40 22 40 22-14 22-40 22-40-22-40-22z"/><circle cx="54" cy="52" r="10"/>'],
  ['more', '更多', '更多：設定、紀錄清單、登出', 'j', '108 108', '<circle cx="36" cy="54" r="3.500"/><circle cx="54" cy="54" r="3.500"/><circle cx="72" cy="54" r="3.500"/>'],
];

export function makeUI(root, on) {
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="h-room" aria-live="polite"></div>
    <div class="h-menu away" role="navigation" aria-label="選單">${TILES.map(([go, name, full, area, box, art]) => `<button type="button" data-go="${go}" data-name="${full || name}" aria-label="${full || name}" style="grid-area:${area}"><svg viewBox="0 0 ${box}" preserveAspectRatio="${go === 'watch' ? 'xMaxYMid meet' : 'xMaxYMin slice'}" aria-hidden="true">${art}</svg><b>${name}</b><small></small></button>`).join('')}</div>
    <div class="h-left"><button type="button" class="h-home" aria-label="回到開場的位置">${svg(ICON.home)}</button><button type="button" class="h-eye" aria-label="所有入口" aria-expanded="false">${svg(ICON.tiles)}${svg(ICON.close)}</button><button type="button" class="h-sound" aria-label="聲音">${svg(ICON.sound)}</button></div>
    <div class="h-sub"></div><div class="h-note" aria-live="polite"></div><div class="h-star" aria-live="polite"></div>
    <a class="h-radio" target="_blank" rel="noopener noreferrer"></a>
    <div class="h-top"><button type="button" class="h-now" aria-label="現在時間，按一下看窗外的天氣"><span class="t">--:--</span><span class="d"><span class="dd"></span><span class="wi"></span><span class="tp"></span></span></button><div class="h-sleep"></div></div>`,
  );
  const $ = c => root.querySelector('.h-' + c),
    menu = $('menu'),
    room = $('room'),
    note = $('note'),
    sub = $('sub'),
    sound = $('sound'),
    eye = $('eye');
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (b) on.go(b.dataset.go);
  });
  $('home').onclick = on.home;
  eye.onclick = on.eye;
  sound.onclick = on.sound;
  $('now').onclick = on.weather;
  let roomT = 0,
    noteT = 0,
    clock = '',
    sky = '',
    what = '';
  return {
    /* 一句地名；有說明時留久一點 */
    say(name, more) {
      room.textContent = name;
      if (more) room.append(Object.assign(document.createElement('small'), {textContent: more}));
      room.classList.toggle('must', !!more);
      room.classList.add('on');
      clearTimeout(roomT);
      roomT = setTimeout(() => room.classList.remove('on'), more ? 4200 : 2000);
    },
    note(text, ms) {
      note.textContent = text;
      note.classList.add('on');
      clearTimeout(noteT);
      noteT = setTimeout(() => note.classList.remove('on'), ms);
    },
    glow(x, y) {
      const g = document.createElement('i');
      g.className = 'h-glow';
      g.style.left = x + 'px';
      g.style.top = y + 'px';
      root.insertBefore(g, room);
      setTimeout(() => g.remove(), 1200);
    },
    /* 角落的小選單：[[代號, 字, 還沒開放]]；沒有就收起來 */
    choices(list) {
      const k = JSON.stringify(list || []);
      if (k === what) return;
      what = k;
      sub.classList.toggle('on', !!list);
      sub.replaceChildren(
        ...(list || []).map(([id, name, soon]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.do = id;
          b.append(name);
          if (soon) b.append(Object.assign(document.createElement('small'), {textContent: '還沒開放'}));
          b.onclick = () => on.choose(id);
          return b;
        }),
      );
    },
    menu(show, mode) {
      menu.classList.toggle('away', !show);
      root.classList.toggle('night', mode === 2);
      root.classList.toggle('menuing', !!show);
      eye.setAttribute('aria-expanded', String(show));
    },
    /* 瓷磚上的小字；hot 那一塊是綠色；ring 是手錶那圈（0 到 1） */
    tiles(text, hot, ring) {
      for (const b of menu.children) {
        const go = b.dataset.go,
          line = text[go] || '';
        b.querySelector('small').textContent = line;
        b.setAttribute('aria-label', b.dataset.name + (line ? '，' + line : ''));
        b.classList.toggle('hot', go === hot);
      }
      const arc = menu.querySelector('.ring');
      arc.style.display = ring ? '' : 'none'; // 沒有資料就不畫，圓頭的線長度是零也會留一點
      arc.style.strokeDasharray = `${ring * 100} 100`;
    },
    /* 只看房間：字都收起來，左下角的圖示留著 */
    quiet(on) {
      root.classList.toggle('quiet', on);
      eye.setAttribute('aria-label', on ? '把字叫回來' : '所有入口');
    },
    /* 昨晚睡眠：有資料才有這一行 */
    sleep(text) {
      root.querySelector('.h-sleep').textContent = text;
    },
    /* 電台：接通中只有字；播放中是電台名稱，連到官網 */
    radio(text, href) {
      const a = root.querySelector('.h-radio');
      a.textContent = text;
      href ? (a.href = href) : a.removeAttribute('href');
    },
    sound(playing) {
      sound.setAttribute('aria-pressed', String(playing));
      sound.classList.toggle('mute', !playing);
    },
    clock(d) {
      const t = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      if (t === clock) return;
      clock = t;
      root.querySelector('.h-now .t').textContent = t;
      root.querySelector('.h-now .dd').textContent = `${d.getMonth() + 1}月${d.getDate()}日 週${'日一二三四五六'[d.getDay()]}`;
    },
    /* 天氣：沒有真的資料就只留時間與日期 */
    sky(w, night) {
      const k = w ? w.kind + w.temp + night : '';
      if (k === sky) return;
      sky = k;
      root.querySelector('.h-now .wi').innerHTML = w ? svg(SKY[w.kind](night), 1.5) : '';
      root.querySelector('.h-now .tp').textContent = w && w.temp !== null ? Math.round(w.temp) + '°' : '';
    },
  };
}
