/* 伸展語音包：自己雲端硬碟裡一個不壓縮的 zip，一句一個 mp3。整包很大，所以只讀目錄和要播的那幾句，讀過的留在這台裝置。
   檔案編號在設定 rehab.pack_file_id，好幾包用逗號分開，同名的以後面那包為準。頁面只碰得到選過的檔，第一次要選一次（這個帳號選過，換裝置也不用再選） */
'use strict';
(function () {
  var K = LIFE.rehab.pack = { state: 'idle' }, V = LIFE.rehab.voice, dir = null, id = '', got = {}, now8 = null, TAIL = 65536;
  var u16 = function (b, i) { return b[i] | b[i + 1] << 8; }, u32 = function (b, i) { return (u16(b, i) | u16(b, i + 2) << 16) >>> 0; };
  var box = function () { return LIFE.demo || !window.caches ? Promise.resolve(null) : caches.open('life-voice').catch(function () { return null; }); }, name = function (f, n) { return './voice/' + f + '/' + encodeURIComponent(n); };
  /* zip 的目錄在最後面。回 { 檔名: [本文開頭, 長度] }，只收沒壓縮的 */
  K.index = function (b) {
    var i = b.length - 22; while (i >= 0 && u32(b, i) !== 0x06054b50) i--; if (i < 0) throw new Error('語音包的格式不對');
    var n = u16(b, i + 10), p = i - u32(b, i + 12), o = {}; if (p < 0) return null;
    for (var k = 0; k < n; k++) { if (u32(b, p) !== 0x02014b50) throw new Error('語音包的目錄壞了'); var f = u16(b, p + 28), x = u16(b, p + 30), c = u16(b, p + 32); if (u16(b, p + 10) === 0) o[new TextDecoder().decode(b.subarray(p + 46, p + 46 + f))] = [u32(b, p + 42), u32(b, p + 24), f]; p += 46 + f + x + c; }
    return o;
  };
  var one = async function (id) {
    var c = await box(), at = name(id, '_目錄'), old = c && await c.match(at); if (old) return old.json();
    var t = await LIFE.photo.slice(id, -TAIL), o = K.index(t.bytes); if (!o) { t = await LIFE.photo.slice(id, -TAIL * 8); o = K.index(t.bytes); } if (!o) throw new Error('語音包的目錄太大');
    if (c) await c.put(at, new Response(JSON.stringify(o))).catch(function () {}); return o;
  };
  /* 每一包的目錄併成一份：{ 檔名: [本文開頭, 長度, 檔名長度, 哪一包] } */
  var load = async function () { var o = {}, I = id.split(',').map(function (x) { return x.trim(); }).filter(Boolean), L = await Promise.all(I.map(one)); L.forEach(function (d, i) { Object.keys(d).forEach(function (n) { o[n] = d[n].slice(0, 3).concat(I[i]); }); }); now8 = o; return o; };
  /* 一句 → 播得出來的網址；沒有這句就 null */
  var fetchOne = async function (n) {
    var d = await dir, e = d[n]; if (!e) return null; var c = await box(), old = c && await c.match(name(e[3], n)); if (old) return URL.createObjectURL(await old.blob());
    var r = await LIFE.photo.slice(e[3], e[0], e[0] + 30 + e[2] + 64 + e[1]), b = r.bytes; if (u32(b, 0) !== 0x04034b50) throw new Error('語音包讀到的位置不對'); var s = 30 + u16(b, 26) + u16(b, 28), blob = new Blob([b.subarray(s, s + e[1])], { type: 'audio/mpeg' });
    if (blob.size !== e[1]) throw new Error('語音沒有讀完整'); if (c) await c.put(name(e[3], n), new Response(blob)).catch(function () { /* 裝置滿了就每次讀 */ }); return URL.createObjectURL(blob);
  };
  /* 這句有多長（秒）：錄音都是 256 kbps 的 mp3，長度除得出來。沒有這句回 0 */
  K.sec = function (n) { var e = K.state === 'ready' && now8 && now8[n]; return e ? e[1] / 32000 : 0; };
  K.url = function (n) { return got[n] || (got[n] = fetchOne(n).catch(function (e) { delete got[n]; throw e; })); };
  /* 接上。state：none 還沒設定、pick 要選一次、ready 可以播、off 現在讀不到（沒網路） */
  K.open = async function () {
    var now = LIFE.cfg('rehab.pack_file_id') || ''; if (!now) { K.state = 'none'; return K.state; } if (K.state === 'ready' && now === id) return K.state; if (now !== id) { id = now; got = {}; }
    dir = load(); try { await dir; K.state = 'ready'; V.use(K.url); } catch (e) { console.warn(e); K.state = e.status === 404 || e.status === 403 ? 'pick' : 'off'; V.use(null); } return K.state;
  };
  K.pick = async function () { if (!await LIFE.env.pickPack(LIFE.cfg('rehab.pack_file_id'))) return false; return await K.open() === 'ready'; };
  /* 先把這一套會念的讀好，開始以後才不用等。一次三句，讀不到就算了，播的時候會再試 */
  K.warm = function (files) { if (K.state !== 'ready') return Promise.resolve(); var L = files.filter(function (f, i, A) { return f && A.indexOf(f) === i; }), i = 0, go = function () { return i < L.length ? K.url(L[i++]).catch(function () {}).then(go) : null; }; return Promise.all([go(), go(), go()]); };
})();
