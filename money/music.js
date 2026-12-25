// 投資模擬 小孩頁的背景音樂：歌由大人在星星管理室「錢」分頁上傳（六首以內），這裡只播放，沒有上傳就安靜。
// 每首歌可以指定放在哪裡：all 到處、room 房間和存錢筒、market 市集、dep／stock／fund 三家店。店有指定自己的歌就只放那首，沒有就放市集的。換地方時慢慢換過去；同一首還適用就不中斷。
// 瀏覽器規定要先碰過畫面才能出聲，所以第一次碰到畫面才開始；頁面藏起來就停、回來接著放。
// 大人那邊的開關寫在大人那張資料表的 music：{off, quiet, n:幾首, rev:歌單改過就換, where:{m1～m6: 地方}}。
export const VOL = 0.32, VOL_QUIET = 0.14;
const FADE = 1800, SHOPS = ['dep', 'stock', 'fund'];

/** 這個地方可以放哪幾首（照歌單順序） */
export function songsFor(tracks, where, place) {
  const w = t => (where && where[t.id]) || 'all', shop = SHOPS.includes(place);
  if (shop) { const own = tracks.filter(t => w(t) === place); if (own.length) return own; }
  return tracks.filter(t => w(t) === 'all' || w(t) === (shop ? 'market' : place));
}
/** 下一首：同一個地方輪流放；只有一首就重播 */
export function nextSong(list, id) { if (!list.length) return null; const i = list.findIndex(t => t.id === id); return list[(i + 1) % list.length]; }

/** @param {{file:object, canLoad:Function}} o file＝store.js 的 musicBox；canLoad()＝現在能不能下載 */
export function makePlayer(o) {
  let cfg = {}, rev = null, tracks = [], place = 'room', cur = null, touched = false, loading = false;
  const url = {}, stamp = {}, pos = {};
  const vol = () => (cfg.off ? 0 : cfg.quiet ? VOL_QUIET : VOL);
  function fade(a, to, done) { // a＝{el, id}；同一首只留最後一次的漸變
    clearInterval(a.t); const from = a.el.volume, t0 = Date.now();
    a.t = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / FADE); a.el.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k >= 1) { clearInterval(a.t); if (done) done(); } }, 60);
  }
  function drop() { const a = cur; cur = null; if (!a) return; a.gone = true; pos[a.id] = a.el.currentTime || 0; fade(a, 0, () => { a.el.pause(); a.el.removeAttribute('src'); a.el.load(); }); }
  function play(t) {
    drop(); if (!t) return; const el = new Audio(url[t.id]), a = cur = { id: t.id, el };
    el.volume = 0; if (pos[t.id]) { try { el.currentTime = pos[t.id]; } catch (e) { /* 從頭放 */ } }
    el.addEventListener('ended', () => { if (cur !== a) return; pos[a.id] = 0; a.gone = true; cur = null; play(nextSong(ready(), a.id)); });
    el.addEventListener('error', () => { if (cur !== a || a.gone) return; console.warn('這首放不出來', t.orig); a.gone = true; cur = null; delete url[t.id]; stamp[t.id] = 'bad' + t.modifiedTime; play(ready()[0] || null); });
    el.play().then(() => { if (cur === a) fade(a, vol()); }, () => { if (cur === a) { cur = null; touched = false; } }); // 不准放：等下一次碰畫面
  }
  const ready = () => songsFor(tracks, cfg.where, place).filter(t => url[t.id]);
  /** 照現在的地方、開關、下載好的歌，決定要不要換 */
  function sync() {
    if (cfg.off || document.hidden || !touched) { if (cur && !cur.el.paused) { if (document.hidden) { clearInterval(cur.t); cur.el.pause(); } else drop(); } return; }
    const list = ready();
    if (cur && list.some(t => t.id === cur.id)) { const a = cur; if (a.el.paused) a.el.play().catch(() => { if (cur === a) { cur = null; touched = false; } }); fade(a, vol()); return; }
    if (list.length) play(list[0]); else drop();
  }
  async function load() {
    if (loading || !o.canLoad()) return; loading = true; const want = cfg.rev || '';
    try {
      const got = await o.file.tracks(), keep = got.map(t => t.id);
      Object.keys(url).forEach(id => { const t = got.find(x => x.id === id); if (!t || stamp[id] !== t.modifiedTime) { if (cur && cur.id === id) drop(); const u = url[id]; delete url[id]; delete pos[id]; setTimeout(() => URL.revokeObjectURL(u), FADE + 500); } });
      tracks = got; sync(); let bad = false;
      for (const t of got) { // 一次抓一首，抓好一首就能放
        if (url[t.id] || stamp[t.id] === 'bad' + t.modifiedTime) continue;
        try { url[t.id] = await o.file.trackUrl(t.id); stamp[t.id] = t.modifiedTime; sync(); } catch (e) { bad = true; console.warn('背景音樂抓不到，稍後再試', e); }
      }
      if (keep.length || !(cfg.n > 0)) rev = bad ? null : want;
    } catch (e) { console.warn('背景音樂讀不到，稍後再試', e); }
    finally { loading = false; }
  }
  const touch = () => { if (!touched) { touched = true; sync(); } };
  ['pointerup', 'click', 'keydown'].forEach(n => document.addEventListener(n, touch, true));
  document.addEventListener('visibilitychange', sync);
  const go = p => () => { if (place !== p) { place = p; sync(); } };
  ['enter', 'jar', 'leave', 'home'].forEach(n => document.addEventListener('money:' + n, go('room')));
  document.addEventListener('money:market', go('market'));
  document.addEventListener('money:shop', e => go(SHOPS.includes(e.detail) ? e.detail : 'market')());
  return {
    /** 每次讀到大人的檔就叫一次；歌單沒變只套開關與大小聲 */
    set(m) { const was = JSON.stringify(cfg); cfg = m || {}; if (was !== JSON.stringify(cfg)) sync(); if (!cfg.off && cfg.n > 0 && (cfg.rev || '') !== rev) load(); else if (!(cfg.n > 0) && tracks.length) { tracks = []; sync(); } },
    now: () => ({ place, id: cur && cur.id, vol: cur ? cur.el.volume : 0, paused: cur ? cur.el.paused : true, ready: Object.keys(url).length })
  };
}
