/* 窗外的天氣。使用者按過「讓窗外跟著天氣」才問位置；經緯度先四捨五入到小數一位（大約十公里），只存在這台裝置，查天氣時只送這兩個數字給 Open-Meteo。
   查到的留 30 分鐘；拒絕、斷線、超過三小時就當作不知道：右上角只留時間，窗外照晴天 */
const API = 'https://api.open-meteo.com/v1/forecast',
  HOLD = 30 * 60e3,
  OLD = 3 * 3600e3;
export const NAME = {clear: '晴', cloudy: '多雲', overcast: '陰', rain: '雨', storm: '雷雨', fog: '霧'};
const keep = (k, v) => {
  try {
    if (v === undefined) return JSON.parse(localStorage.getItem('life-' + k));
    if (v === null) localStorage.removeItem('life-' + k);
    else localStorage.setItem('life-' + k, JSON.stringify(v));
  } catch {
    /* 存不了就每次重查 */
  }
  return null;
};
/* WMO 天氣代碼 → 窗外認得的六種；下雪先當陰天 */
export const kind = c => {
  if (typeof c !== 'number' || !isFinite(c) || c < 0) return null;
  if (c <= 1) return 'clear';
  if (c === 2) return 'cloudy';
  if (c === 3 || (c >= 71 && c <= 77) || c === 85 || c === 86) return 'overcast';
  if (c === 45 || c === 48) return 'fog';
  if (c >= 95) return 'storm';
  return c >= 51 && c <= 82 ? 'rain' : null;
};
export const round = n => Math.round(n * 10) / 10 + 0;

export function makeWeather(changed) {
  let busy = null,
    halt = null,
    turn = 0; // 每按一次找位置或關掉就加一，過期的回來一律丟掉
  const place = () => {
    const p = keep('sky-place');
    return p && isFinite(p.lat) && isFinite(p.lon) ? p : null;
  };
  const now = () => {
    const g = keep('sky');
    if (!g || !NAME[g.kind] || !place()) return null;
    const age = Date.now() - g.at;
    return age >= 0 && age < OLD ? {kind: g.kind, at: g.at, temp: typeof g.temp === 'number' ? g.temp : null} : null;
  };
  function load(force) {
    const p = place(),
      g = keep('sky');
    if (!p) return Promise.resolve(null);
    if (!force && now() && Date.now() - g.at < HOLD) return Promise.resolve(g);
    if (busy) return busy;
    const my = turn,
      stop = (halt = new AbortController()),
      t = setTimeout(() => stop.abort(), 12000);
    const mine = (busy = fetch(API + '?latitude=' + round(p.lat) + '&longitude=' + round(p.lon) + '&current=weather_code,temperature_2m&timezone=auto', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: stop.signal,
    })
      .then(r => {
        if (!r.ok) throw new Error('天氣 ' + r.status);
        return r.json();
      })
      .then(j => {
        const c = j && j.current,
          k = kind(c && c.weather_code);
        if (!k) throw new Error('天氣的內容看不懂');
        if (my !== turn || !place()) return null;
        const o = {kind: k, temp: typeof c.temperature_2m === 'number' && isFinite(c.temperature_2m) ? c.temperature_2m : null, at: Date.now()};
        keep('sky', o);
        changed();
        return o;
      })
      .catch(e => {
        console.info('窗外的天氣沒查到：' + e.message);
        if (my === turn) changed();
        return null;
      })
      .finally(() => {
        clearTimeout(t);
        if (busy === mine) busy = null;
      }));
    return mine;
  }
  const drop = () => {
    if (halt) halt.abort();
    halt = busy = null;
    return ++turn;
  };
  /* 只有按下按鈕才走到這裡 */
  function ask() {
    const my = drop(),
      old = Object.assign(new Error(''), {stale: true});
    return new Promise((ok, no) => {
      if (!navigator.geolocation) return no(new Error('這個瀏覽器不能提供位置，窗外先照晴天。'));
      navigator.geolocation.getCurrentPosition(
        g => {
          if (my !== turn) return no(old);
          keep('sky-place', {lat: round(g.coords.latitude), lon: round(g.coords.longitude)});
          keep('sky', null);
          ok();
        },
        e =>
          no(
            my !== turn
              ? old
              : new Error(e && e.code === 1 ? '沒有拿到位置，窗外先照晴天。想再試，到瀏覽器的網站設定裡允許「位置」。' : '現在找不到位置，窗外先照晴天。等一下可以再按一次。'),
          ),
        {enableHighAccuracy: false, timeout: 15000, maximumAge: 3600e3},
      );
    }).then(() => load(true));
  }
  function off() {
    drop();
    keep('sky-place', null);
    keep('sky', null);
    changed();
  }

  /* 面板 */
  const el = (tag, props, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids.filter(k => k !== null));
    return e;
  };
  function open() {
    let note = '',
      wait = false;
    const body = el('div', {}),
      box = el('dialog', {className: 'h-sky'}, body);
    const button = (text, fn, cls) => el('button', {type: 'button', className: cls || '', textContent: text, disabled: wait, onclick: fn});
    const find = () => {
      wait = true;
      note = '';
      draw();
      ask()
        .then(
          r => (note = r ? '' : '位置記下了，天氣還沒查到，等一下會自己再查。'),
          e => (note = e.message),
        )
        .finally(() => {
          wait = false;
          draw();
        });
    };
    const draw = () => {
      const w = now(),
        hm = t => new Date(t).toTimeString().slice(0, 5);
      body.replaceChildren(
        el('h2', {textContent: '窗外的天氣'}),
        ...(place()
          ? [
              el('p', {textContent: w ? `${NAME[w.kind]}${w.temp === null ? '' : ' ' + Math.round(w.temp) + '°'}，${hm(w.at)} 查的` : '天氣還沒查到，窗外先照晴天。'}),
              el(
                'div',
                {className: 'do'},
                button(wait ? '正在找位置…' : '重新找位置', find),
                button('不跟天氣了', () => {
                  off();
                  note = '位置和天氣都從這台裝置刪掉了。';
                  draw();
                }),
              ),
            ]
          : [
              el('p', {textContent: '外面陰天，窗外的海和天空就變灰；下雨就看得到雨絲。'}),
              el('p', {className: 's', textContent: '會先問你能不能用位置。只留到大約十公里的範圍，存在這台裝置；查天氣時只送出這個大概的位置。'}),
              el('div', {className: 'do'}, button(wait ? '正在找位置…' : '讓窗外跟著天氣', find, 'p')),
            ]),
        note ? el('p', {role: 'status', textContent: note}) : '',
        el(
          'p',
          {className: 's'},
          '天氣資料：',
          el('a', {href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener noreferrer', textContent: 'Open-Meteo.com'}),
          '（CC BY 4.0）',
        ),
        el(
          'div',
          {className: 'do end'},
          button('關上', () => box.close()),
        ),
      );
    };
    box.addEventListener('close', () => box.remove());
    box.addEventListener('click', e => e.target === box && box.close());
    draw();
    document.body.append(box);
    box.showModal();
  }
  document.addEventListener('visibilitychange', () => document.hidden || load());
  setInterval(() => {
    if (!document.hidden) load();
    if (!now()) changed();
  }, 5 * 60e3);
  return {now, load, open};
}
