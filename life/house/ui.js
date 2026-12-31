/* 房間上面的一層字：磚選單、左上三個圖示、右上的時間與天氣、角落的小選單、一句話。只畫與收按鍵，要做什麼由 index.js 決定 */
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
/* 磚：go 要走去哪；顏色取自那樣東西 */
const TILES = [
  ['meal', '吃飯', '158,106,72', 'big'],
  ['water', '喝水', '108,136,124'],
  ['money', '記帳', '112,74,60'],
  ['nap', '午休', '92,110,84'],
  ['coffee', '咖啡', '104,82,62', 'soon'],
  ['body', '身體感覺', '150,132,110'],
  ['gym', '運動', '96,92,82'],
  ['watch', '手錶', '84,80,72'],
  ['desk', '行程', '146,116,80', 'soon'],
  ['sea', '看海', '78,128,122'],
  ['more', '更多', '122,116,106'],
];

export function makeUI(root, on) {
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="h-room" aria-live="polite"></div>
    <div class="h-menu away" role="navigation" aria-label="選單">${TILES.map(([go, name, c, cls]) => `<button type="button" data-go="${go}" class="${cls || ''}" style="--c:${c}"><b>${name}</b>${cls === 'soon' ? '<small>還沒開放</small>' : ''}</button>`).join('')}</div>
    <div class="h-left"><button type="button" class="h-home" aria-label="回到門口">${svg(ICON.home)}</button><button type="button" class="h-eye" aria-label="選單">${svg(ICON.tiles)}</button><button type="button" class="h-sound" aria-label="海浪聲">${svg(ICON.sound)}</button></div>
    <div class="h-sub"></div><div class="h-note" aria-live="polite"></div><div class="h-star" aria-live="polite"></div>
    <button type="button" class="h-now" aria-label="現在時間，按一下看窗外的天氣"><span class="t">--:--</span><span class="d"><span class="dd"></span><span class="ic"></span><span class="tp"></span></span></button>`,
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
    /* 角落的小選單：[[代號, 字, 顏色, 還沒開放]]；沒有就收起來 */
    choices(list) {
      const k = JSON.stringify(list || []);
      if (k === what) return;
      what = k;
      sub.classList.toggle('on', !!list);
      sub.replaceChildren(
        ...(list || []).map(([id, name, c, soon]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.do = id;
          b.style.setProperty('--c', c);
          b.append(name);
          if (soon) b.append(Object.assign(document.createElement('small'), {textContent: '還沒開放'}));
          b.onclick = () => on.choose(id);
          return b;
        }),
      );
    },
    menu(show, mode) {
      menu.classList.toggle('away', !show);
      menu.classList.toggle('dusk', mode === 1);
      menu.classList.toggle('night', mode === 2);
      eye.setAttribute('aria-pressed', String(show));
      eye.setAttribute('aria-label', show ? '收起選單，只看房間' : '打開選單');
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
      root.querySelector('.h-now .ic').innerHTML = w ? svg(SKY[w.kind](night), 1.5) : '';
      root.querySelector('.h-now .tp').textContent = w && w.temp !== null ? Math.round(w.temp) + '°' : '';
    },
  };
}
