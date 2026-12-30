// 照片的情境：縮小並去掉拍攝資訊、傳進專用資料夾、記一列、斷線與回應遺失後補傳不重複、裝置存不下、作廢。
import { fresh, last, rawRow, world } from './log-seed.mjs';
const URL0 = 'https://site.test/life/', cors = { 'access-control-allow-origin': '*' }, json = (status, body) => ({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });

/** 假的 Drive：預產編號、資料夾、上傳、同編號回 409。mode：lost 收了但回應沒到；full 空間滿了 */
function drive(f) {
  const d = f.d = { files: new Map(), n: 0, log: [], mode: '', bodies: [] };
  f.drive = (method, u, bytes, p) => {
    const up = p.startsWith('/upload/'), id = p.split('/files')[1].slice(1); d.log.push(method + ' ' + p + (u.search ? ' ' + u.search.slice(0, 12) : ''));
    if (id === 'generateIds') return json(200, { ids: ['gid' + (++d.n)] });
    if (method === 'GET' && !id) { const q = u.searchParams.get('q'); if (!/appProperties has/.test(q) || !/trashed=false/.test(q)) return null; return json(200, { files: [...d.files.values()].filter(x => x.meta.mimeType.includes('folder') && x.meta.appProperties?.life === 'photos' && !x.trashed).map(x => ({ id: x.meta.id })) }); }
    if (method === 'GET') { const x = d.files.get(id); if (!x) return json(404, { error: { message: 'File not found' } }); return u.searchParams.get('alt') === 'media' ? { status: 200, contentType: 'image/jpeg', headers: cors, body: x.bytes } : json(200, { id, trashed: !!x.trashed }); }
    if (method !== 'POST') return null;
    let meta, blob = null;
    if (up) { const s = bytes.toString('latin1'), a = s.indexOf('{'), b = s.indexOf('\r\n--', a), c = s.indexOf('\r\n\r\n', b) + 4; meta = JSON.parse(bytes.subarray(a, b).toString('utf8')); blob = bytes.subarray(c, s.lastIndexOf('\r\n--')); } else meta = JSON.parse(bytes.toString('utf8'));
    if (d.mode === 'full') return json(403, { error: { message: "The user's Drive storage quota has been exceeded." } }); if (d.files.has(meta.id)) return json(409, { error: { message: 'A file already exists with the provided ID.' } });
    if (up && !(d.files.get(meta.parents[0]) && !d.files.get(meta.parents[0]).trashed)) return json(404, { error: { message: 'File not found: parent' } });
    d.files.set(meta.id, { meta, bytes: blob }); return d.mode === 'lost' ? { abort: true } : json(200, { id: meta.id });
  };
  d.photos = () => [...d.files.values()].filter(x => x.bytes); d.folders = () => [...d.files.values()].filter(x => !x.bytes); return f;
}
const cloud = (more, o) => ({ ...o, get fake() { return drive(world(typeof more === 'function' ? more() : more)); } });

/** 一張有拍攝資訊的 JPEG：左紅右綠、2400x1200、方向 6（要順時針轉 90 度看），含 GPS 與機型 */
async function sample(t) {
  const b = Buffer.from(await t.run(async () => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#C03020'; x.fillRect(0, 0, 1200, 1200); x.fillStyle = '#208040'; x.fillRect(1200, 0, 1200, 1200); return c.toDataURL('image/jpeg', .9).split(',')[1]; }), 'base64');
  const e = Buffer.alloc(200); e.write('MM\0*', 0, 'latin1'); e.writeUInt32BE(8, 4); let o = 8; const ent = (tag, type, n, v) => { e.writeUInt16BE(tag, o); e.writeUInt16BE(type, o + 2); e.writeUInt32BE(n, o + 4); if (type === 3) e.writeUInt16BE(v, o + 8); else if (typeof v === 'string') e.write(v, o + 8, 'latin1'); else e.writeUInt32BE(v, o + 8); o += 12; };
  e.writeUInt16BE(3, o); o += 2; ent(0x0110, 2, 10, 100); ent(0x0112, 3, 1, 6); ent(0x8825, 4, 1, 60); o = 60; e.writeUInt16BE(2, o); o += 2; ent(1, 2, 2, 'N\0'); ent(2, 5, 3, 120); e.write('SecretCam\0', 100, 'latin1'); [25, 1, 2, 1, 3, 1].forEach((v, i) => e.writeUInt32BE(v, 120 + i * 4));
  const app = Buffer.concat([Buffer.from([0xFF, 0xE1, 0, 0]), Buffer.from('Exif\0\0', 'latin1'), e]); app.writeUInt16BE(app.length - 2, 2); return Buffer.concat([b.subarray(0, 2), app, b.subarray(2)]);
}
/** 檔頭裡的區塊代號（到影像資料為止） */
const marks = b => { const L = []; let i = 2; while (b[i] === 0xFF && b[i + 1] !== 0xDA) { L.push(b[i + 1]); i += 2 + b.readUInt16BE(i + 2); } return L; };
const add = async (t, n = 1) => { const buf = await sample(t); await t.page.locator('input[aria-label="從相簿選照片"]').last().setInputFiles(Array.from({ length: n }, (_, i) => ({ name: `IMG_${i}.jpg`, mimeType: 'image/jpeg', buffer: buf }))); await t.until(n => document.querySelectorAll('dialog .log-th img').length === n, '小圖', n); };
const meal = async (t, name = '番茄麵', n = 1) => { await t.click('#main [data-entry=meal]'); await t.fill('標題', name); if (n) await add(t, n); await t.btn('記下', 'dialog'); await t.until(n => LIFE.photo.count() >= n || LIFE.store.status().pending === 0, '存好', n); await t.tick(300); };
const sent = async (t, n) => { for (let i = 0; i < 40 && t.fake.rows('photos').length < n; i++) await t.tick(100); await t.tick(300); };

export default ({ google, demo, assert }) => {
  google('照片', '上傳成功：先記餐點、檔案進專用資料夾、最後記一列待分析', async (t, D) => {
    await meal(t); await sent(t, 1); const d = t.fake.d, m = t.fake.rows('meals')[0], p = t.fake.rows('photos')[0], f = d.photos()[0];
    assert.equal(d.folders().length, 1); assert.equal(d.folders()[0].meta.name, '生活節奏照片'); assert.deepEqual(f.meta.parents, [d.folders()[0].meta.id]); assert.match(p.id, /^photo_20260311_1005\d\d_[a-z0-9]{8}$/);
    assert.deepEqual([p.op, p.corrects_id, p.occurred_at, p.local_date, p.source, p.target_table, p.target_id, p.drive_file_id, p.status, p.mime_type, p.width_px, p.height_px, p.size_bytes, p.note], ['create', '', m.occurred_at, '2026-03-11', 'life_page', 'meals', m.id, f.meta.id, 'pending_analysis', 'image/jpeg', 800, 1600, f.bytes.length, '']);
    assert.ok(t.fake.appends.findIndex(a => a.table === 'meals') < t.fake.appends.findIndex(a => a.table === 'photos')); assert.ok(!d.log.some(x => /permissions/.test(x))); assert.deepEqual([...new Set((await t.run(() => __gis.asked)).map(x => x.scope))], ['https://www.googleapis.com/auth/drive.file']); assert.equal(await t.run(() => LIFE.photo.count()), 0);
    assert.match(await t.text('.log-list'), /1 張照片/); await t.click('.log-list .rw', '番茄麵'); await t.tick(400); assert.match(await t.text('dialog'), /待分析/); await t.until(() => { const i = document.querySelector('dialog .log-th img'); return i && i.naturalWidth === 800; }, '從 Drive 取回的小圖');
  }, cloud());
  google('照片', '去掉拍攝資訊：樣本有 GPS 與機型，傳出去的沒有；方向轉正、長邊 1600', async t => {
    const raw = await sample(t); assert.ok(marks(raw).includes(0xE1)); assert.ok(raw.includes('SecretCam')); await meal(t); await sent(t, 1); const out = t.fake.d.photos()[0].bytes;
    assert.equal(out.readUInt16BE(0), 0xFFD8); assert.ok(!marks(out).some(m => m === 0xE1 || m === 0xED || m === 0xFE), marks(out).map(x => x.toString(16)).join()); for (const s of ['Exif', 'SecretCam', 'GPS', 'IMG_0']) assert.ok(!out.includes(s), s); assert.ok(!JSON.stringify([...t.fake.d.files.values()].map(x => x.meta)).includes('IMG_0'));
    const px = await t.run(async b64 => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [c.width, c.height, [...x.getImageData(400, 200, 1, 1).data], [...x.getImageData(400, 1400, 1, 1).data]]; }, out.toString('base64'));
    assert.deepEqual(px.slice(0, 2), [800, 1600]); assert.ok(px[2][0] > 150 && px[2][1] < 90, '上面要是紅的'); assert.ok(px[3][1] > 90 && px[3][0] < 80, '下面要是綠的');
  }, cloud());
  google('照片', '身體感覺也能附；兩種感覺時掛在第一列', async t => { await t.click('#main [data-entry=body]'); await t.click('dialog [data-spot=l_wrist]'); await t.btn('緊緊的', 'dialog'); await t.btn('悶悶的', 'dialog'); await t.fill('強度', 3); await t.click('dialog summary'); await add(t, 2); await t.btn('記下', 'dialog'); await sent(t, 2); const b = t.fake.rows('body_feelings'); assert.equal(b.length, 2); assert.deepEqual(last(t, 'photos', ['target_table', 'target_id'], 2), [['body_feelings', b[0].id], ['body_feelings', b[0].id]]); assert.equal(t.fake.d.folders().length, 1); }, cloud());
  google('照片', '沒網路時記的：留在這台、關掉再開還在，連上後補傳一次', async (t, D) => {
    t.fake.mode = 'offline'; await meal(t); await t.tick(2000); assert.match(await t.text('#pill'), /1 筆、1 張照片還沒送出/); await t.click('.log-list .rw', '番茄麵'); await t.tick(200); assert.match(await t.text('dialog'), /還沒傳/); await t.page.close();
    t.fake.mode = ''; const u = await D.tab(); await u.page.goto(URL0); await u.inside(); await sent(u, 1); assert.deepEqual([t.fake.d.photos().length, t.fake.d.folders().length, t.fake.rows('photos').length, t.fake.rows('meals').length], [1, 1, 1, 1]); assert.equal(t.fake.rows('photos')[0].target_id, t.fake.rows('meals')[0].id); assert.equal(await u.text('#pill'), '');
  }, cloud());
  google('照片', '檔案傳到了但回應沒收到：再試用同一個編號，資料夾和檔案都只有一個', async t => {
    t.fake.d.mode = 'lost'; await meal(t); await t.tick(1000); assert.equal(t.fake.d.folders().length, 1); assert.equal(t.fake.d.photos().length, 0); await t.tick(11000); await t.tick(1000); assert.equal(t.fake.d.photos().length, 1); assert.equal(t.fake.rows('photos').length, 0); t.fake.d.mode = ''; await t.tick(31000); await sent(t, 1); assert.deepEqual([t.fake.d.folders().length, t.fake.d.photos().length, t.fake.rows('photos').length], [1, 1, 1]); assert.equal(t.fake.rows('photos')[0].drive_file_id, t.fake.d.photos()[0].meta.id);
  }, cloud());
  google('照片', '那一列已經記了、只差從這台拿掉就關掉：重開不會再記一列', async (t, D) => {
    await t.run(async () => { const blob = await new Promise(r => { const c = document.createElement('canvas'); c.width = c.height = 8; c.toBlob(r, 'image/jpeg'); }); const db = await new Promise(r => { const q = indexedDB.open('life-photos', 1); q.onsuccess = () => r(q.result); }); await new Promise(r => { const x = db.transaction('q', 'readwrite'); x.objectStore('q').put({ k: 'k1', t: 1, table: 'meals', target: 'm1', at: '2026-03-11T08:00:00+08:00', blob, w: 8, h: 8, file: 'gidX', step: 'up' }); x.oncomplete = r; }); db.close(); });
    await t.page.close(); const u = await D.tab(); await u.page.goto(URL0); await u.inside(); await u.tick(1500); assert.equal(await u.run(() => LIFE.photo.count()), 0); assert.equal(t.fake.rows('photos').length, 1); assert.equal(t.fake.d.photos().length, 0);
  }, cloud(() => ({ meals: [rawRow('meals', 'm1', '2026-03-11T08:00:00+08:00', { title: '餐' })], photos: [rawRow('photos', 'p1', '2026-03-11T08:00:00+08:00', { target_table: 'meals', target_id: 'm1', drive_file_id: 'gidX', status: 'pending_analysis' })] })));
  google('照片', '兩個分頁同時補傳：一張只傳一次、資料夾只有一個', async (t, D) => {
    const u = await D.tab(); await u.page.goto(URL0); await u.inside(); t.fake.mode = 'offline'; await meal(t, '甲', 2); await meal(u, '乙', 1); await t.tick(500); t.fake.mode = ''; await Promise.all([t, u].map(x => x.run(() => { LIFE.store.flush({ retry: true }); LIFE.photo.flush(); }))); await sent(t, 3); await t.tick(1000); assert.deepEqual([t.fake.d.folders().length, t.fake.d.photos().length, t.fake.rows('photos').length, new Set(t.fake.rows('photos').map(r => r.drive_file_id)).size], [1, 3, 3, 3]);
    assert.deepEqual([await t.run(() => LIFE.photo.count()), await u.run(() => LIFE.photo.count())], [0, 0]);
  }, cloud());
  google('照片', '換裝置用標記找回資料夾；丟進垃圾桶的不再用', async t => {
    await meal(t); await sent(t, 1); const old = t.fake.d.folders()[0]; await t.run(() => localStorage.removeItem('life-photo-folder')); await meal(t, '第二餐'); await sent(t, 2); assert.equal(t.fake.d.folders().length, 1); old.trashed = true; await meal(t, '第三餐'); await sent(t, 3); assert.equal(t.fake.d.folders().length, 2); assert.equal(t.fake.d.photos()[2].meta.parents[0], t.fake.d.folders()[1].meta.id);
  }, cloud());
  google('照片', '雲端硬碟滿了：照片留著，清出空間後按現在送就傳', async t => { t.fake.d.mode = 'full'; await meal(t); await t.tick(1000); assert.match(await t.run(() => LIFE.photo.note), /滿了/); assert.match(await t.text('#pill'), /1 張照片（雲端硬碟滿了）還沒送出/); t.fake.d.mode = ''; await t.click('.pd'); await t.btn('現在送', 'dialog'); await sent(t, 1); assert.equal(t.fake.rows('photos').length, 1); }, cloud());
  google('照片', '這台空間不夠：明講別關頁面，網路通了照樣傳得出去', async t => {
    t.fake.mode = 'offline'; await t.run(() => { IDBObjectStore.prototype.put = function () { throw new DOMException('full', 'QuotaExceededError'); }; }); await meal(t); assert.match(await t.text('#toast'), /空間不夠[\s\S]*先別關掉/); assert.match(await t.text('#pill'), /這台存不下，先別關頁面/); t.fake.mode = ''; await t.tick(11000); await sent(t, 1); assert.deepEqual([t.fake.d.photos().length, t.fake.rows('photos').length], [1, 1]);
  }, cloud());
  google('照片', '讀不了的檔案：說明白，其他照記', async t => { await t.click('#main [data-entry=meal]'); await t.fill('標題', '湯'); await t.page.locator('input[aria-label="從相簿選照片"]').setInputFiles({ name: 'x.heic', mimeType: 'image/heic', buffer: Buffer.from('not an image') }); await t.until(() => /讀不了/.test(document.getElementById('toast').textContent), '說明'); await t.btn('記下', 'dialog'); await t.tick(500); assert.equal(t.fake.rows('meals').length, 1); assert.equal(t.fake.d.log.length, 0); }, cloud());
  google('照片', '更正照片跟著；拿掉一張寫作廢；都不刪雲端的檔', async t => {
    await meal(t, '番茄麵', 2); await sent(t, 2); const m = t.fake.rows('meals')[0]; await t.click('.log-list .rw', '番茄麵'); await t.btn('更正', 'dialog'); await t.fill('標題', '番茄湯麵'); await add(t, 1); await t.btn('存更正', 'dialog'); await sent(t, 3); assert.ok(t.fake.rows('photos').every(r => r.target_id === m.id)); assert.match(await t.text('.log-list'), /番茄湯麵[\s\S]*3 張照片/);
    await t.click('.log-list .rw', '番茄湯麵'); await t.tick(300); await t.click('dialog .log-th'); await t.btn('拿掉這張', 'dialog'); await t.btn('拿掉', '.ask'); await t.tick(500); assert.deepEqual(last(t, 'photos', ['op', 'corrects_id']), ['void', t.fake.rows('photos')[2].id]); assert.match(await t.text('.log-list'), /2 張照片/); assert.ok(!t.fake.d.log.some(x => /^(DELETE|PATCH)/.test(x))); assert.equal(t.fake.d.photos().length, 3);
  }, cloud());
  google('照片', '作廢還沒送出的那一筆：還沒傳的照片一起拿掉', async t => { t.fake.mode = 'offline'; await meal(t); await t.click('.log-list .rw', '番茄麵'); await t.tick(200); await t.btn('作廢', 'dialog'); assert.match(await t.text('.ask'), /還沒傳的照片會一起拿掉/); await t.btn('作廢', '.ask'); await t.tick(500); assert.equal(await t.run(() => LIFE.photo.count()), 0); t.fake.mode = ''; await t.tick(31000); assert.equal(t.fake.d.photos().length, 0); assert.deepEqual(t.fake.rows('meals').map(r => r.op), ['create', 'void']); }, cloud());
  for (const [name, act] of [['作廢那一筆', async t => { await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); }], ['拿掉那一張', async t => { await t.click('dialog .log-th'); await t.btn('拿掉這張', 'dialog'); await t.btn('拿掉', '.ask'); }]]) google('照片', '正在上傳時' + name + '：傳完也不多記一列', async t => {
    let go; const gate = new Promise(r => { go = r; }); t.fake.delay = (m, u) => (/\/upload\//.test(u) ? gate : null); await meal(t); await t.until(() => LIFE.store.status().pending === 0, '餐點送出'); assert.equal(t.fake.d.photos().length, 1); await t.click('.log-list .rw', '番茄麵'); await t.tick(200); await act(t); await t.tick(300); go(); await t.tick(1500); await t.tick(11000);
    assert.equal(t.fake.rows('photos').length, 0); assert.equal(await t.run(() => LIFE.photo.count()), 0); t.fake.delay = null; await meal(t, '下一餐'); await sent(t, 1); assert.equal(t.fake.rows('photos').length, 1);
  }, cloud());
  google('照片', '別的分頁作廢了那一筆：這邊傳完也不多記一列', async (t, D) => {
    const u = await D.tab(); await u.page.goto(URL0); await u.inside(); let go; const gate = new Promise(r => { go = r; }); t.fake.delay = (m, x) => (/\/upload\//.test(x) ? gate : null); await meal(t); await t.until(() => LIFE.store.status().pending === 0, '餐點送出'); const id = t.fake.rows('meals')[0].id;
    await u.run(async id => { await LIFE.store.read('meals', { fresh: true }); LIFE.store.correct('meals', id, { void: true }); }, id); await u.tick(500); assert.equal(t.fake.rows('meals').length, 2); go(); await t.tick(1500); assert.equal(t.fake.rows('photos').length, 0); assert.equal(await t.run(() => LIFE.photo.count()), 0);
  }, cloud());
  google('照片', '別的工具分析完附加的一列：同一張照片，狀態顯示已分析', async t => { await t.click('.log-list .rw', '餐'); await t.tick(300); assert.equal(await t.count('dialog .log-th'), 1); assert.match(await t.text('dialog .log-th'), /已分析/); },
    cloud(() => ({ meals: [rawRow('meals', 'm1', '2026-03-11T08:00:00+08:00', { title: '餐' })], photos: [['p1', 'life_page', 'pending_analysis', '08'], ['p2', 'claude', 'analyzed', '09']].map(x => rawRow('photos', x[0], '2026-03-11T08:00:00+08:00', { target_table: 'meals', target_id: 'm1', drive_file_id: 'gidX', status: x[2] }, { source: x[1], written_at: `2026-03-11T${x[3]}:30:00+08:00` })) })));
  demo('照片', '試用資料：不連線也走同一套', async t => { await t.run(() => { LIFE_DEMO.offline = true; }); await meal(t, '試吃'); assert.match(await t.text('#pill'), /1 張照片/); await t.run(() => { LIFE_DEMO.offline = false; }); await t.tick(11000); assert.equal(await t.run(() => LIFE_DEMO.rows('photos').length), 1); assert.deepEqual(t.fake.calls, []); });
};
