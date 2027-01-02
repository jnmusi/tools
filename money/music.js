// 投資模擬 小孩頁的背景音樂：歌由大人在成長管理室「設定 → 背景音樂」上傳（六首以內），這裡只播放，沒有上傳就安靜。
// 每首歌可以指定放在哪裡：all 到處、room 房間和存錢筒、market 市集、dep／stock／fund 三家店。店有指定自己的歌就只放那首，沒有就放市集的。換地方時慢慢換過去；同一首還適用就不中斷。
// 歌下載過就留在這台平板（keepBox，瀏覽器的 Cache），下次一打開、還沒登入就能放，示範也能放；大人換歌、刪歌，登入後會跟著換。只有第一次要等下載。
// 一打開就先試著放；瀏覽器規定要先碰過畫面才能出聲時，等第一次碰到畫面就開始。頁面藏起來就停、回來接著放。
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

/** 留在這台平板的歌。read() 回 {cfg, tracks, blobs}；存不進去、讀不到都不要緊，就跟沒存過一樣 */
export function keepBox(name) {
  const at = p => new URL('./kept-music/' + p, location.href.split(/[?#]/)[0]).href, open = () => caches.open(name || 'money-music');
  return {
    async read() {
      const c = await open(), r = await c.match(at('list')); if (!r) return null; const l = await r.json(), blobs = {}, tracks = [];
      for (const t of l.tracks || []) { const x = await c.match(at(t.id)); if (x && x.headers.get('x-at') === encodeURIComponent(t.modifiedTime)) { blobs[t.id] = await x.blob(); tracks.push(t); } }
      return { cfg: l.cfg || {}, tracks, blobs };
    },
    async song(t, blob) { await (await open()).put(at(t.id), new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/mpeg', 'x-at': encodeURIComponent(t.modifiedTime) } })); },
    /** 歌單寫最後；不在歌單裡的歌一起清掉 */
    async list(cfg, tracks) { const c = await open(), ok = tracks.map(t => at(t.id)).concat(at('list')); await c.put(at('list'), new Response(JSON.stringify({ cfg, tracks }))); for (const q of await c.keys()) if (!ok.includes(q.url)) await c.delete(q); }
  };
}

/** @param {{keep:object, canLoad:Function, onStep:Function}} o keep＝keepBox()；canLoad()＝現在能不能下載；onStep(好了幾首, 全部幾首)。登入後用 from(musicBox) 接上大人的歌 */
export function makePlayer(o) {
  let cfg = {}, rev = null, tracks = [], place = 'room', cur = null, touched = true, loading = false, file = null, told = false, ended = false; // touched：可以出聲（先當作可以，瀏覽器不准才等他碰畫面）
  const url = {}, stamp = {}, pos = {};
  const vol = () => (cfg.off ? 0 : cfg.quiet ? VOL_QUIET : VOL);
  function fade(a, to, done) { // a＝{el, id}；同一首只留最後一次的漸變
    clearInterval(a.t); const from = a.el.volume, t0 = Date.now();
    a.t = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / FADE); a.el.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k >= 1) { clearInterval(a.t); if (done) done(); } }, 60);
  }
  function drop() { const a = cur; cur = null; if (!a) return; a.gone = true; pos[a.id] = a.el.currentTime || 0; fade(a, 0, () => { a.el.pause(); a.el.removeAttribute('src'); a.el.load(); }); }
  const refused = (a, e) => { if (cur === a && e && e.name === 'NotAllowedError') { cur = null; touched = false; } }; // 其他的（剛好切走、檔案壞掉）不算不准
  function play(t) {
    drop(); if (!t) return; const el = new Audio(url[t.id]), a = cur = { id: t.id, el };
    el.volume = 0; if (pos[t.id]) { try { el.currentTime = pos[t.id]; } catch (e) { /* 從頭放 */ } }
    el.addEventListener('ended', () => { if (cur !== a) return; pos[a.id] = 0; a.gone = true; cur = null; play(nextSong(ready(), a.id)); });
    el.addEventListener('error', () => { if (cur !== a || a.gone) return; console.warn('這首放不出來', t.orig); a.gone = true; cur = null; delete url[t.id]; stamp[t.id] = 'bad' + t.modifiedTime; play(ready()[0] || null); });
    el.play().then(() => { if (cur === a) fade(a, vol()); }, e => refused(a, e)); // 不准放：等下一次碰畫面
  }
  const ready = () => songsFor(tracks, cfg.where, place).filter(t => url[t.id]);
  /** 照現在的地方、開關、下載好的歌，決定要不要換 */
  function sync() {
    if (cfg.off || ended || document.hidden || !touched) { if (cur && !cur.el.paused) { if (document.hidden) { clearInterval(cur.t); cur.el.pause(); } else drop(); } return; }
    const list = ready();
    if (cur && list.some(t => t.id === cur.id)) { const a = cur; if (a.el.paused) a.el.play().catch(e => refused(a, e)); fade(a, vol()); return; }
    if (list.length) play(list[0]); else drop();
  }
  const save = () => o.keep.list(cfg, tracks.filter(t => url[t.id])).catch(e => console.warn('歌單沒有留在這台', e));
  /** 這台留著的歌先放起來；登入後讀到大人的歌單，再換成最新的 */
  const kept = o.keep.read().then(k => {
    if (!k) return; if (!told) cfg = k.cfg;
    k.tracks.forEach(t => { url[t.id] = URL.createObjectURL(k.blobs[t.id]); stamp[t.id] = t.modifiedTime; }); tracks = k.tracks; if (!told) sync();
  }).catch(e => console.warn('讀不到這台留著的歌', e));
  async function load() {
    if (loading || !file || !o.canLoad()) return; loading = true; const want = cfg.rev || '';
    try {
      await kept; const got = await file.tracks(), keep = got.map(t => t.id);
      Object.keys(url).forEach(id => { const t = got.find(x => x.id === id); if (!t || stamp[id] !== t.modifiedTime) { if (cur && cur.id === id) drop(); const u = url[id]; delete url[id]; delete pos[id]; setTimeout(() => URL.revokeObjectURL(u), FADE + 500); } });
      tracks = got; sync(); await save(); let bad = false;
      const now = songsFor(got, cfg.where, place), todo = now.concat(got.filter(t => !now.includes(t))).filter(t => !url[t.id] && stamp[t.id] !== 'bad' + t.modifiedTime), step = () => { if (o.onStep) o.onStep(got.length - todo.filter(t => !url[t.id]).length, got.length); };
      if (todo.length) step();
      for (const t of todo) { // 現在用得到的先抓；一次抓一首，抓好一首就能放
        try { const b = await file.trackBlob(t.id); url[t.id] = URL.createObjectURL(b); stamp[t.id] = t.modifiedTime; sync(); step(); await o.keep.song(t, b).then(save, e => console.warn('這首沒有留在這台', e)); } catch (e) { bad = true; console.warn('背景音樂抓不到，稍後再試', e); }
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
  document.addEventListener('money:end', () => { ended = true; sync(); }); document.addEventListener('money:awake', () => { ended = false; sync(); }); // 結束的畫面：只放那一小段，背景音樂停
  document.addEventListener('money:market', go('market'));
  document.addEventListener('money:shop', e => go(SHOPS.includes(e.detail) ? e.detail : 'market')());
  return {
    /** 登入後接上大人的歌 */
    from(f) { file = f; },
    /** 每次讀到大人的檔就叫一次；歌單沒變只套開關與大小聲 */
    set(m) {
      const was = JSON.stringify(cfg), first = !told; told = true; cfg = m || {};
      kept.then(() => { if (first || was !== JSON.stringify(cfg)) { sync(); if (!loading) save(); } if (!(cfg.n > 0)) { if (tracks.length) { tracks = []; sync(); save(); } } else if (!cfg.off && (cfg.rev || '') !== rev) load(); });
    },
    now: () => ({ place, id: cur && cur.id, vol: cur ? cur.el.volume : 0, paused: cur ? cur.el.paused : true, ready: Object.keys(url).length })
  };
}
