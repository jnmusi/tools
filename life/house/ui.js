/* 房間上面的一層字：選單、左下三個圖示、右上的時間與天氣與昨晚睡眠、角落的小選單、電台名稱、一句話。只畫與收按鍵，要做什麼由 index.js 決定。桌邊那幾句在 table.js */
const svg = (d, w = 1.4) =>
  `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  home: '<path d="M4 11.2 12 4.500l8 6.700V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M9.800 20v-5.200h4.400V20"/>',
  tiles:
    '<rect x="4" y="4.500" width="6.500" height="6.500" rx="1.600"/><rect x="13.500" y="4.500" width="6.500" height="6.500" rx="1.600"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.600"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.600"/>',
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
/* 選單的線圖，和左下角同一種線 */
const LINE = {
  meal: '<path d="M4 11.500h16a8 8 0 0 1-5.300 7.500H9.300A8 8 0 0 1 4 11.500z"/><path d="m8 8.500 9.500-4.500M10.500 8.500l8.500-2.500"/>',
  water: '<path d="M6.500 4.500h11l-1.300 15H7.800z"/><path d="M7.200 11.500c1.800-1.100 3.200 1 4.900 0s3-.9 4.700 0"/>',
  money: '<path d="M6 4.500h11a1.500 1.500 0 0 1 1.500 1.500v12a1.500 1.500 0 0 1-1.500 1.500H6z"/><path d="M9 4.500v15M12 9h3.500M12 12.500h3.500"/>',
  nap: '<path d="M5.500 11V8.500a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2V11"/><path d="M4 12.500a1.500 1.500 0 0 1 3 0V14h10v-1.500a1.500 1.500 0 0 1 3 0V17H4zM6 17v1.800M18 17v1.800"/>',
  coffee:
    '<path d="M6.500 5h11l-3.600 6.200h-3.800z"/><path d="M8.800 13.200h6.400l1.300 4.600a1.300 1.300 0 0 1-1.200 1.700H8.700a1.300 1.300 0 0 1-1.200-1.700z"/><path d="M12 11.200v2"/>',
  body: '<circle cx="12" cy="6.200" r="2.500"/><path d="M6.500 19.500v-4.200c0-2.800 2-4.300 5.500-4.300s5.500 1.500 5.500 4.300v4.200M9.300 15v4.500M14.700 15v4.500"/>',
  gym: '<path d="M8.500 12h7M6.500 7.500v9M17.500 7.500v9M4 9.700v4.600M20 9.700v4.600"/>',
  watch: '<circle cx="12" cy="12" r="5"/><path d="M9.200 7.700 9.800 4h4.400l.6 3.700M9.200 16.300l.6 3.700h4.400l.6-3.700M12 9.800V12l1.500 1"/>',
  desk: '<rect x="4" y="5" width="16" height="10.500" rx="1.300"/><path d="M12 15.500V19M8.500 19h7M7.500 8.700h4M7.500 11.700h7"/>',
  sea: '<path d="M8.300 10.500a3.700 3.700 0 0 1 7.400 0"/><path d="M3.500 13.500c1.700-1.200 2.800 1.100 4.300 0s2.700-1.100 4.200 0 2.700 1.100 4.200 0 2.600-1.200 4.300 0M5.500 17.500c1.500-1.100 2.500 1 4 0s2.500-1 4 0 2.500 1 5 0"/>',
  bath: '<path d="M12 4.500c3 3.600 4.700 6 4.700 8.500a4.700 4.700 0 0 1-9.400 0c0-2.500 1.700-4.900 4.700-8.500z"/><path d="M9.800 13.200a2.300 2.300 0 0 0 2 2.300"/>',
  room: '<path d="M3.500 12S6.500 6.500 12 6.500 20.500 12 20.500 12 17.500 17.500 12 17.500 3.500 12 3.500 12z"/><circle cx="12" cy="12" r="2.500"/>',
};
/* 選單：[走去哪, 小標, 朗讀的完整名稱, 樣式]。小標兩個字，最後一格三個字 */
const TILES = [
  ['meal', '吃飯'],
  ['water', '喝水'],
  ['money', '記帳'],
  ['nap', '午休'],
  ['coffee', '咖啡', '咖啡，還沒開放'],
  ['body', '身體', '身體感覺'],
  ['gym', '運動'],
  ['watch', '手錶'],
  ['desk', '行程', '行程，還沒開放'],
  ['sea', '看海'],
  ['bath', '盥洗', '盥洗，還沒開放', 'soon'],
  ['room', '看房間', '收起所有的字，只看房間'],
];

export function makeUI(root, on) {
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="h-room" aria-live="polite"></div>
    <div class="h-menu away" role="navigation" aria-label="選單">${TILES.map(([go, name, full, cls]) => `<button type="button" data-go="${go}" class="${cls || ''}" aria-label="${full || name}"><i>${svg(LINE[go], 1.35)}</i><b>${name}</b></button>`).join('')}<button type="button" class="h-more" data-go="more" aria-label="更多：設定、紀錄清單、登出">更多</button></div>
    <div class="h-left"><button type="button" class="h-home" aria-label="回到桌邊">${svg(ICON.home)}</button><button type="button" class="h-eye" aria-label="所有入口" aria-expanded="false">${svg(ICON.tiles)}</button><button type="button" class="h-sound" aria-label="聲音">${svg(ICON.sound)}</button></div>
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
      menu.classList.toggle('night', mode === 2);
      eye.setAttribute('aria-expanded', String(show));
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
