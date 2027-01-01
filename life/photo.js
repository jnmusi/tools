/* 照片（第 4 步）。全站只有這個檔可以直接碰 Drive 的檔案端點；試算表仍然只走 LIFE.store（tests/checks/static.mjs 會查）。
   順序：所屬那一筆先記 → 照片縮小、存這台（IndexedDB）→ 傳上 Drive → 檔案確定在了才 LIFE.store.add('photos') 記一列 → 從這台拿掉。
   不重複：檔案編號先向 Drive 要好、和照片存在一起，重傳用同一個編號，Drive 回 409 就是上次已經傳到。
   不帶走拍攝資訊：一律畫到畫布再重新編碼，原檔的 EXIF（地點、時間、機型）不會進到新檔；原檔不存、不傳。
   這裡不分析照片，只記「待分析」。拿掉照片或作廢那一筆，都不刪 Drive 裡的檔案。 */
'use strict';
(function (h) {
  var EDGE = 1600, QUALITY = .82, FOLDER = '生活節奏照片', MARK = { key: 'life', value: 'photos' }, KEEP = 'photo-folder';
  var STATUS = { pending_analysis: '待分析', analyzed: '已分析', skipped: '不用分析' };
  var P = LIFE.photo = {};

  /* ---------- 縮小、去掉附帶資訊 ---------- */
  var viaImg = function (file) {
    return new Promise(function (ok, no) { var u = URL.createObjectURL(file), i = new Image(); i.onload = function () { ok({ width: i.naturalWidth, height: i.naturalHeight, img: i, close: function () { URL.revokeObjectURL(u); } }); }; i.onerror = function () { URL.revokeObjectURL(u); no(new Error('decode')); }; i.src = u; });
  };
  /* 檔案 → { blob, w, h }。方向照拍的樣子轉正 */
  P.shrink = async function (file) {
    var b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { try { b = await viaImg(file); } catch (e2) { throw new Error('這張照片的格式這台讀不了，請改選 JPG 或 PNG'); } }
    var k = Math.min(1, EDGE / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
    var x = c.getContext('2d'); if (!x) throw new Error('這台裝置沒辦法縮小照片'); x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b.img || b, 0, 0, c.width, c.height); b.close();
    var out = await new Promise(function (r) { c.toBlob(r, 'image/jpeg', QUALITY); }), o = { blob: out, w: c.width, h: c.height }; c.width = c.height = 0;
    if (!out || !out.size) throw new Error('這張照片縮小失敗，請再試一次'); return o;
  };

  /* ---------- 這台裝置的待傳清單 ---------- */
  var mem = new Map(), n = 0, dbP = null;
  var open = function () {
    if (!dbP) dbP = new Promise(function (ok, no) { var r = indexedDB.open('life-photos', 1); r.onupgradeneeded = function () { r.result.createObjectStore('q', { keyPath: 'k' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r.onblocked = function () { no(new Error('blocked')); }; });
    dbP.catch(function () { dbP = null; }); return dbP;
  };
  var tx = async function (mode, fn) { var d = await open(); return new Promise(function (ok, no) { var t = d.transaction('q', mode), r = fn(t.objectStore('q')); t.oncomplete = function () { ok(r && r.result); }; t.onabort = t.onerror = function () { no(t.error || new Error('存不進去')); }; }); };
  /* 存不進裝置就先放記憶體，回 false，由畫面提醒不要關掉 */
  var put = async function (x) { if (LIFE.demo) { mem.set(x.k, x); return true; } try { await tx('readwrite', function (s) { return s.put(x); }); mem.delete(x.k); return true; } catch (e) { console.warn(e); mem.set(x.k, x); return false; } };
  var del = async function (k) { mem.delete(k); if (!LIFE.demo) await tx('readwrite', function (s) { return s.delete(k); }).catch(function (e) { console.warn(e); }); };
  var all = async function () { var L = LIFE.demo ? [] : await tx('readonly', function (s) { return s.getAll(); }).catch(function () { return []; }); return L.filter(function (x) { return !mem.has(x.k); }).concat(Array.from(mem.values())).sort(function (a, b) { return a.t - b.t || (a.k < b.k ? -1 : 1); }); };
  var local = []; /* 待傳的，畫面同步要用 */
  var chan = !LIFE.demo && window.BroadcastChannel ? new BroadcastChannel('life-photos') : null;
  var recount = async function () { local = await all(); n = local.length; if (LIFE.pill) LIFE.pill(); };
  var changed = async function () { await recount(); if (chan) chan.postMessage(1); redraw(); };
  /* 只重畫首頁（別的頁可能正在計時）。開著面板時先欠著，最後一個面板收起來再畫 */
  var due = false, redraw = P.redraw = function () { if (!document.querySelector('.pg-home, .pg-log')) { due = false; return; } due = !!document.querySelector('dialog[open]'); if (!due) LIFE.refresh(); };
  document.addEventListener('close', function () { if (due) redraw(); }, true);
  /* 拿掉還沒傳的一張：可能正傳到一半，記下來，傳完也不記那一列。別的分頁也要知道 */
  var gone = new Set(), remove = async function (k) { gone.add(k); if (chan) chan.postMessage(k); await del(k); };
  if (chan) chan.onmessage = function (e) { if (typeof e.data === 'string') { gone.add(e.data); return; } recount().then(redraw); };
  window.addEventListener('beforeunload', function (e) { if (!LIFE.demo && mem.size) e.preventDefault(); });
  P.count = function () { return n; };

  /* 記下以後把照片掛上去：shots 是 picker 給的 [{ blob, w, h }]。這裡只負責存進這台，傳是之後的事 */
  P.attach = async function (table, row, shots) {
    if (!shots.length) return; var safe = true, t = Date.now();
    for (var i = 0; i < shots.length; i++) { var s = shots[i]; if (!await put({ k: row.id + '-' + t + '-' + i, t: t + i, table: table, target: row.id, at: row.occurred_at, blob: s.blob, w: s.w, h: s.h, file: '', step: 'new' })) safe = false; }
    await changed(); if (!safe) LIFE.toast('這台裝置空間不夠，照片還沒存好。先別關掉頁面，等它傳完。', { bad: true });
    P.flush();
  };
  /* 那一筆作廢了：還沒傳的照片不用傳了 */
  P.drop = async function (table, id) { var L = (await all()).filter(function (x) { return x.table === table && x.target === id; }); for (var i = 0; i < L.length; i++) await remove(L[i].k); if (L.length) await changed(); };

  /* ---------- Drive ---------- */
  var API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', SCOPE = ['https://www.googleapis.com/auth/drive.file'], auth = null;
  var A = async function () { if (!auth) auth = await import('../shared/auth.js'); if (!auth.getState().signedIn) { var e = new Error('登入已過期'); e.name = 'AuthError'; throw e; } return auth; }; /* 背景補傳不跳登入視窗 */
  var call = async function (url, init) { var a = await A(), c = new AbortController(), t = setTimeout(function () { c.abort(); }, 60000); try { return await a.googleFetch(url, SCOPE, Object.assign({ signal: c.signal }, init)); } finally { clearTimeout(t); } };
  var json = function (o) { return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }; };
  var keep = function (v) { try { if (v === undefined) return localStorage.getItem('life-' + KEEP) || ''; if (v) localStorage.setItem('life-' + KEEP, v); else localStorage.removeItem('life-' + KEEP); } catch (e) { /* 存不了就每次用標記找 */ } return v || ''; };
  var newId = async function () { return (await call(API + '/generateIds?count=1&space=drive&type=files')).ids[0]; };
  var look = async function (id) { try { return await call(API + '/' + encodeURIComponent(id) + '?fields=id,trashed'); } catch (e) { if (e.status === 404) return null; throw e; } };
  /* 專用資料夾：這個頁面自己建，不設分享，所以只有本人看得到。先看這台記得的，再用標記找（換裝置、清過資料也找得到），都沒有才建。
     資料夾的編號也是先要好、先記住再建，所以重試不會建出第二個；同時只有一個分頁在做（見 flush 的鎖） */
  var folder = async function () {
    var id = keep(), f = id ? await look(id) : null; if (f && !f.trashed) return id; if (f) id = keep('');
    var q = "appProperties has { key='" + MARK.key + "' and value='" + MARK.value + "' } and mimeType='application/vnd.google-apps.folder' and trashed=false";
    var L = (await call(API + '?q=' + encodeURIComponent(q) + '&orderBy=createdTime&pageSize=1&fields=files(id)')).files || []; if (L.length) return keep(L[0].id);
    for (var i = 0; i < 2; i++) {
      if (!id) { var fresh = await newId(); id = keep() || keep(fresh) || fresh; }
      try { await call(API + '?fields=id', json({ id: id, name: FOLDER, mimeType: 'application/vnd.google-apps.folder', appProperties: { life: MARK.value } })); return id; }
      catch (e) { if (e.status !== 409) throw e; var g = await look(id); if (g && !g.trashed) return id; id = keep(''); } /* 編號用過了：是上次建好的就用，不是就換一個 */
    }
    throw new Error('建不出照片資料夾');
  };
  var real = { id: newId, folder: folder,
    send: function (x, parent) {
      var b = 'life' + Math.random().toString(36).slice(2), meta = { id: x.file, name: x.k + '.jpg', mimeType: 'image/jpeg', parents: [parent] };
      return call(UP + '?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: new Blob(['--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + b + '\r\nContent-Type: image/jpeg\r\n\r\n', x.blob, '\r\n--' + b + '--']) });
    },
    get: async function (id) { var a = await A(), r = await fetch(API + '/' + encodeURIComponent(id) + '?alt=media', { headers: { Authorization: 'Bearer ' + await a.getToken(SCOPE) } }); if (!r.ok) throw new Error(r.status === 404 ? 'Drive 裡找不到這張照片' : '照片讀不到（' + r.status + '）'); return r.blob(); },
    slice: async function (id, from, to) { var a = await A(), c = new AbortController(), t = setTimeout(function () { c.abort(); }, 30000); try { var r = await fetch(API + '/' + encodeURIComponent(id) + '?alt=media', { signal: c.signal, headers: { Authorization: 'Bearer ' + await a.getToken(SCOPE), Range: 'bytes=' + (from < 0 ? from : from + '-' + (to - 1)) } }); if (!r.ok) { var e = new Error('語音包讀不到（' + r.status + '）'); e.status = r.status; throw e; } var b = new Uint8Array(await r.arrayBuffer()); return r.status === 200 ? cut(b, from, to) : { bytes: b }; } finally { clearTimeout(t); } } };
  var cut = function (b, from, to) { return { bytes: from < 0 ? b.slice(from) : b.slice(from, to) }; }; /* 伺服器不理範圍、整個給的時候 */
  /* 假資料模式：不連線，照片只在這個分頁的記憶體 */
  var box = P.demoFiles = new Map(), net = function () { if (window.LIFE_DEMO.offline) throw new TypeError('沒有網路'); };
  var fake = { id: async function () { net(); return 'demo-file-' + (box.size + 1); }, folder: async function () { return 'demo'; }, send: async function (x) { net(); box.set(x.file, x.blob); }, get: async function (id) { if (!box.has(id)) throw new Error('試用資料沒有這張照片'); return box.get(id); },
    slice: async function (id, from, to) { net(); if (!box.has(id)) { var e = new Error('沒有這個檔'); e.status = 404; throw e; } return cut(new Uint8Array(await box.get(id).arrayBuffer()), from, to); } };
  var D = LIFE.demo ? fake : real;
  /* 讀檔案的一段：from 負數是倒數幾個位元組。回 { bytes }。伸展語音包用（rehab-pack.js） */
  P.slice = function (id, from, to) { return D.slice(id, from, to); };

  /* ---------- 傳 ---------- */
  var busy = null, again = false, timer = null, fails = 0;
  P.note = '';
  /* 不用記了：這張被拿掉，或所屬那一筆已經作廢。這裡找不到那一筆時重讀一次才算數，讀不到就等下次，不會誤丟 */
  var off = async function (x) {
    if (gone.has(x.k)) return true; var has = function (r) { return r[x.table].some(function (y) { return y.id === x.target; }); };
    if (has(await LIFE.store.read(x.table))) return gone.has(x.k); var r = await LIFE.store.read(x.table, { fresh: true }); if (r.stale) throw new TypeError('沒有連上'); return gone.has(x.k) || !has(r);
  };
  var one = async function (x, getFolder) {
    if (gone.has(x.k)) return;
    var seen = x.step === 'up'; /* 上次檔案已經傳到、可能連那一列都記了 */
    if (!x.file) { x.file = await D.id(); if (gone.has(x.k)) return; await put(x); }
    if (!seen) {
      try { await D.send(x, await getFolder()); } catch (e) { if (e.status !== 409) throw e; } /* 409：上次傳到了，只是回應沒收到 */
      x.step = 'up'; if (!gone.has(x.k)) await put(x);
    }
    var had = false;
    if (seen) { var r = await LIFE.store.read('photos', { fresh: true }); if (r.stale) throw new TypeError('沒有連上'); had = r.photos.some(function (p) { return p.drive_file_id === x.file; }); }
    if (!had && !await off(x)) LIFE.store.add('photos', { occurred_at: x.at, target_table: x.table, target_id: x.target, drive_file_id: x.file, status: 'pending_analysis', mime_type: 'image/jpeg', width_px: x.w, height_px: x.h, size_bytes: x.blob.size });
    await del(x.k);
  };
  var drain = async function () {
    var L = await all(), sent = 0, bad = false, f = null, getFolder = function () { if (!f) f = D.folder(); return f; }; P.note = '';
    for (var i = 0; i < L.length; i++) {
      try { await one(L[i], getFolder); sent++; }
      catch (e) {
        console.warn(e); bad = true; var out = e.name === 'AuthError' || e.status === 401;
        P.note = out ? '登入過期了，續期後會接著傳' : e.status === 403 && /quota|storage/i.test(e.message) ? 'Google 雲端硬碟滿了，清出空間後會接著傳' : e.status ? 'Drive 沒有收下照片（' + e.status + '）' : '沒有連上，等一下會自己再傳';
        if (!out) { clearTimeout(timer); timer = setTimeout(P.flush, [10000, 30000, 60000][Math.min(fails, 2)]); }
        if (e.status !== 400 && e.status !== 404) break; /* 只有這一張不行就先放著，其他的照傳；連不上、滿了、過期就全部先停 */
      }
    }
    fails = bad ? fails + 1 : 0; if (sent || L.length !== n) await changed();
  };
  /* 隨時可以叫，重複叫不會重複傳；兩個分頁靠 navigator.locks 輪流 */
  P.flush = function () {
    if (busy) { again = true; return busy; } clearTimeout(timer);
    busy = (async function () { do { again = false; if (navigator.locks && !LIFE.demo) await navigator.locks.request('life-photos', drain); else await drain(); } while (again); })().catch(function (e) { console.error(e); }).finally(function () { busy = null; if (LIFE.pill) LIFE.pill(); });
    return busy;
  };
  /* app.js 最後才載入，等它好了再登記到「還沒送出」；上次沒傳完的接著傳 */
  (function join() { if (!LIFE.outbox) { setTimeout(join, 30); return; } LIFE.outbox({ get label() { return '張照片' + (mem.size && !LIFE.demo ? '（這台存不下，先別關頁面）' : /滿了/.test(P.note) ? '（雲端硬碟滿了）' : ''); }, count: P.count, flush: P.flush }); recount().then(function () { if (n) P.flush(); }); })();

  /* ---------- 畫面 ---------- */
  /* 選照片：{ el, get() }。拍照只在有觸控的裝置出現 */
  P.picker = function () {
    var shots = [], work = 0, box = h('div', { class: 'log-ph' }), say = h('small', { class: 'm' });
    var draw = function () { LIFE.fill(box, shots.map(function (s) { return h('span', { class: 'log-th' }, h('img', { src: s.url, alt: '要附上的照片' }), h('button', { type: 'button', 'aria-label': '不要這張', onclick: function () { URL.revokeObjectURL(s.url); shots = shots.filter(function (x) { return x !== s; }); draw(); } }, LIFE.icon('x'))); })); box.hidden = !shots.length; say.textContent = work ? '照片縮小中…' : '會先縮小並去掉拍攝地點，再存到你的雲端硬碟。'; };
    var input = function (name, cam) { return h('input', { type: 'file', accept: 'image/*', capture: cam ? 'environment' : null, multiple: !cam, hidden: true, 'aria-label': name, onchange: async function (e) { var L = Array.from(e.target.files); e.target.value = ''; work += L.length; draw(); for (var i = 0; i < L.length; i++) { try { var s = await P.shrink(L[i]); s.url = URL.createObjectURL(s.blob); shots.push(s); } catch (x) { LIFE.toast(x.message, { bad: true }); } work--; draw(); } } }); };
    var cam = input('拍照', true), lib = input('從相簿選照片', false), touch = matchMedia('(any-pointer:coarse)').matches; draw();
    return { el: h('div', { class: 'log-pk' }, box, h('div', { class: 'log-pb' }, touch ? LIFE.btn('拍照', function () { cam.click(); }, 's') : null, LIFE.btn(touch ? '從相簿選' : '選照片', function () { lib.click(); }, 's')), cam, lib, say), get: function () { if (work) throw new Error('照片還在縮小，等一下再按'); return shots; } };
  };
  /* 這一筆有哪些照片：已傳的（同一個檔案好幾列算一張，狀態看最晚寫的那列）加上這台還沒傳的 */
  P.list = function (table, id, rows) {
    var m = new Map(); (rows || []).filter(function (r) { return r.target_table === table && r.target_id === id; }).forEach(function (r) { var x = m.get(r.drive_file_id) || { file: r.drive_file_id, mine: [], last: null }; if (r.source === 'life_page') x.mine.push(r); if (!x.last || Date.parse(r.written_at) >= Date.parse(x.last.written_at)) x.last = r; m.set(r.drive_file_id, x); });
    return Array.from(m.values()).concat(local.filter(function (x) { return x.table === table && x.target === id && !m.has(x.file); }).map(function (x) { return { blob: x.blob, k: x.k, mine: [], last: null }; }));
  };
  var seen = new Map(), src = function (p) { var k = p.k || p.file; if (!seen.has(k)) { var w = (p.blob ? Promise.resolve(p.blob) : D.get(p.file)).then(function (b) { return URL.createObjectURL(b); }); w.catch(function () { seen.delete(k); }); seen.set(k, w); } return seen.get(k); };
  var stat = function (p) { return p.last ? STATUS[p.last.status] || p.last.status : '還沒傳'; };
  /* 一排小圖，點了看大張 */
  P.strip = function (L, after) {
    return h('div', { class: 'log-ph' }, L.map(function (p) {
      var img = h('img', { alt: '照片，' + stat(p) }), b = h('button', { type: 'button', class: 'log-th', onclick: function () { big(p, after); } }, img, h('small', null, stat(p)));
      src(p).then(function (u) { img.src = u; }, function () { b.classList.add('no'); img.alt = '讀不到'; }); return b;
    }));
  };
  function big(p, after) {
    var body = h('div', { class: 'log-big' }, h('p', { class: 'm' }, '讀取中…')), own = p.k || p.mine.length;
    var s = LIFE.sheet({ title: '照片', sub: stat(p), wide: true, body: body, foot: own ? [LIFE.btn('拿掉這張', function () {
      LIFE.ask({ title: '拿掉這張照片？', text: p.k ? '還沒傳出去，拿掉就沒有了。' : '紀錄上不再出現。雲端硬碟裡的檔案不會刪。', ok: '拿掉', no: '留著', danger: true }).then(function (y) {
        if (!y) return; if (p.k) { remove(p.k).then(changed); s.close(); LIFE.toast('拿掉了'); if (after) after(); return; }
        LIFE.save(function () { p.mine.forEach(function (r) { LIFE.store.correct('photos', r.id, { void: true }); }); return true; }, { say: '拿掉了', sheet: s }); if (after) after();
      });
    }, 'd')] : null });
    src(p).then(function (u) { LIFE.fill(body, h('img', { src: u, alt: '照片' })); }, function (e) { LIFE.fill(body, h('p', null, e.message)); });
  }
})(LIFE.h);
