// 頁面地基的情境：登入、選檔、補送、更正與作廢、共用元件、三種寬度的版面。
import { device, SIZES } from './harness.mjs';
import { rawRow, makeFakeLife, EMAIL } from './fake-sheets.mjs';
import { LIFE_SHEET_ID } from '../../shared/config.js';
const FILE = 'https://www.googleapis.com/auth/drive.file', RO = 'https://www.googleapis.com/auth/spreadsheets.readonly', URL0 = 'https://site.test/life/';
const water = (t, ml) => t.run(ml => LIFE.store.add('water_logs', { amount_ml: ml }).id, ml), at = '2026-03-11T09:00:00+08:00';

export default ({ demo, google, row, browser, assert }) => {
  google('登入', '只要 drive.file、進到首頁、記住帳號、不載入假資料', async (t, D) => {
    const g = await t.run(() => __gis.asked); assert.deepEqual(g.map(x => [x.scope, x.all]), [[FILE, false]]);
    assert.equal(await t.run(() => localStorage.getItem('life-last-account')), EMAIL); assert.equal(await t.run(() => document.documentElement.dataset.at), 'home'); assert.equal(await t.count('#gate'), 0); assert.ok(!t.fake.calls.includes('設定'));
    assert.deepEqual(D.files.filter(f => /demo|kit/.test(f)), []);
  });
  row('登入', '還沒選過檔：白話說明，選一次就進去；只有選檔那次多要試算表唯讀', async () => {
    const D = await device(browser, { fake: makeFakeLife({ picked: false }) }), t = await D.tab();
    try {
      await t.page.goto(URL0); await t.until(() => window.google && document.getElementById('gate-signin'), '登入'); await t.click('#knock'); await t.click('#gate-signin'); await t.until(() => document.getElementById('gate').dataset.st === 'pick', '選檔說明'); await t.tick(200); if (!await t.count('#gate')) assert.fail('選檔說明沒有出來');
      assert.match(await t.text('#gate'), /選一次「生活數據」/); D.fake.pickOk = false; await t.click('#gate-pick'); await t.until(() => /還沒有選到/.test(document.getElementById('gate-msg').textContent), '取消的說明');
      D.fake.pickOk = true; await t.click('#gate-pick'); await t.inside(); assert.deepEqual(D.fake.picks[1], { ids: LIFE_SHEET_ID, key: 'fake-key', app: '123456', title: '選取「生活數據」' });
      const A = (await t.run(() => __gis.asked)).map(x => x.scope.split(' ').sort().join()); assert.equal(A[0], FILE); assert.ok(A.slice(1).every(x => x === [FILE, RO].sort().join())); assert.deepEqual(D.errors, []);
    } finally { await D.ctx.close(); }
  });
  google('登入', '再打開會自己繼續，不用再選帳號；被瀏覽器擋下就點一下畫面', async (t, D) => {
    const u = await D.tab(); await u.page.goto(URL0); await u.inside(); assert.deepEqual((await u.run(() => __gis.asked)).map(x => [x.prompt, x.hint]), [['', EMAIL]]);
    await D.ctx.addInitScript(() => { window.__gis = { asked: [], block: true, expires: 36000 }; }); const w = await D.tab(); await w.page.goto(URL0); await w.until(() => /點一下/.test(document.getElementById('gate-msg').textContent), '點一下畫面繼續'); await w.run(() => { __gis.block = false; }); assert.equal(await w.count('#gate'), 0); await w.click('#knock', '接著登入'); await w.inside();
  });
  google('登入', '過期時照樣能記，續期後接著送', async (t, D) => {
    await t.run(() => { __gis.block = true; }); await D.ctx.clock.fastForward(36001e3); await t.tick(21000); await water(t, 210); await t.tick(500); assert.deepEqual(await t.status(), { pending: 1, stuck: 0, state: 'auth' }); assert.match(await t.text('.renew-bar'), /1 筆還沒送出/);
    await t.run(() => { __gis.block = false; }); await t.click('.renew-bar'); await t.tick(500); assert.equal((await t.status()).pending, 0); assert.equal(t.fake.rows('water_logs').length, 1);
  });
  google('寫入', '照欄名寫進對的欄，數字是數字、是非是是非', async t => {
    await t.run(() => { LIFE.store.add('stretches', { action_name: '踮腳尖', duration_sec: 10, is_timed: true }); }); await t.tick(500); const r = t.fake.rows('stretches')[0];
    assert.match(r.id, /^stretch_20260311_100\d{3}_[a-z0-9]{8}$/); assert.deepEqual([r.op, r.corrects_id, r.local_date, r.source, r.duration_sec, r.is_timed, r.session_id === r.id, r.action_code, r.later_added], ['create', '', '2026-03-11', 'life_page', 10, true, true, '', '']);
  });
  google('補送', '斷線時記的，重新打開頁面再送，順序與內容不變', async (t, D) => {
    t.fake.mode = 'offline'; await water(t, 100); await water(t, 200); await t.tick(3000); assert.match(await t.text('#pill'), /2 筆還沒送出/); const ids = await t.run(() => LIFE.store.status().items.map(x => x.id)); await t.page.close();
    t.fake.mode = ''; const u = await D.tab(); await u.page.goto(URL0); await u.inside(); await u.tick(1000); assert.deepEqual(t.fake.rows('water_logs').map(r => [r.id, r.amount_ml]), [[ids[0], 100], [ids[1], 200]]); assert.equal((await u.status()).pending, 0); assert.ok(!/還沒送出/.test(await u.text('#pill')));
  });
  google('補送', '寫進去了但回應沒收到：自己再試，不會寫兩次', async t => {
    t.fake.mode = 'lost'; await water(t, 100); await t.tick(500); assert.equal((await t.status()).pending, 1); assert.equal(t.fake.rows('water_logs').length, 1); t.fake.mode = ''; await t.tick(11000); assert.equal((await t.status()).pending, 0); assert.equal(t.fake.rows('water_logs').length, 1);
  });
  google('補送', '兩個分頁同時補送：每一筆只寫一次', async (t, D) => {
    const u = await D.tab(); await u.page.goto(URL0); await u.inside(); t.fake.mode = 'offline'; await water(t, 100); await water(u, 200); await t.tick(500); assert.equal((await t.status()).pending, 2);
    t.fake.mode = ''; await Promise.all([t, u].map(x => x.run(() => { LIFE.store.flush(); }))); await t.tick(800); assert.deepEqual(t.fake.rows('water_logs').map(r => r.amount_ml).sort(), [100, 200]); assert.deepEqual([(await t.status()).pending, (await u.status()).pending], [0, 0]);
    assert.equal(await u.run(() => LIFE.store.read('water_logs').then(r => r.water_logs.length)), 2);
  });
  google('補送', '欄名不對被拒：改回來後按「現在送」就送出，不用清資料', async t => {
    const H = t.fake.heads.water_logs, i = H.indexOf('amount_ml'); H[i] = 'amount'; await water(t, 100); await t.tick(3000); assert.deepEqual(await t.status(), { pending: 1, stuck: 1, state: 'ok' }); await t.click('.pd'); assert.match(await t.text('dialog'), /修好/); assert.match(await t.text('dialog'), /少了欄位 amount_ml/);
    H[i] = 'amount_ml'; await t.btn('現在送', 'dialog'); await t.tick(500); assert.equal((await t.status()).pending, 0); assert.deepEqual(t.fake.rows('water_logs').map(r => r.amount_ml), [100]);
  });
  google('補送', '欄名不對被拒：改回來後重新開頁就送出', async (t, D) => {
    const H = t.fake.heads.water_logs, i = H.indexOf('amount_ml'); H[i] = 'amount'; await water(t, 100); await t.tick(3000); assert.equal((await t.status()).stuck, 1); await t.page.close(); H[i] = 'amount_ml';
    const u = await D.tab(); await u.page.goto(URL0); await u.inside(); await u.tick(1000); assert.equal((await u.status()).pending, 0); assert.equal(t.fake.rows('water_logs').length, 1);
  });
  google('補送', '別的分頁替我送過、回應遺失：不會寫兩次', async (t, D) => {
    const u = await D.tab(); await u.page.goto(URL0); await u.inside(); let go, lost = 0; const gate = new Promise(r => { go = r; }); t.fake.delay = (m, x) => (/append/.test(x) ? gate : null); t.fake.lose = L => L.some(r => r.amount_ml === 200) && !lost++;
    await water(u, 100); await u.until(() => LIFE.store.status().state === 'sending', '乙開始送'); await u.tick(100); const id = await water(t, 200); await t.tick(100); go(); await t.tick(800); await t.tick(11000);
    assert.equal(lost, 1); assert.equal(t.fake.rows('water_logs').filter(r => r.id === id).length, 1); assert.equal((await t.status()).pending, 0);
  });
  google('補送', '權限被收回：留在這台並說明', async t => { t.fake.mode = 'denied'; await water(t, 100); await t.tick(3000); assert.equal((await t.status()).state, 'access'); await t.click('.pd'); assert.match(await t.text('dialog'), /重新選/); });
  google('補送', '試算表以外的（照片）一起提醒，按現在送會叫到它', async t => {
    await t.run(() => { window.__n = 2; LIFE.outbox({ label: '張照片', count: () => window.__n, flush: () => { window.__n = 0; LIFE.pill(); } }); LIFE.pill(); }); assert.match(await t.text('#pill'), /2 張照片還沒送出/); await t.click('.pd'); await t.btn('現在送', 'dialog'); assert.equal(await t.run(() => window.__n), 0); assert.equal(await t.text('#pill'), '');
  });
  google('更正', '自己的能改能作廢；別的入口寫的不能', async t => {
    await t.run(() => LIFE.store.read('water_logs').then(() => 1)); const id = await water(t, 100); await t.tick(300); await t.run(id => { LIFE.store.correct('water_logs', id, { amount_ml: 130 }); LIFE.store.correct('water_logs', id, { void: true }); }, id); await t.tick(300);
    assert.deepEqual(t.fake.rows('water_logs').slice(1).map(r => [r.op, r.corrects_id, r.amount_ml]), [['create', '', 100], ['correct', id, 130], ['void', id, '']]);
    assert.match(await t.run(() => { try { LIFE.store.correct('water_logs', 'w_muse', { void: true }); return ''; } catch (e) { return e.message; } }), /別的入口/);
  }, { get fake() { return makeFakeLife({ seed: { water_logs: [rawRow('water_logs', 'w_muse', at, { amount_ml: 90 }, { source: 'muse' })] } }); } });
  google('設定', '從試算表讀；改設定是新增一列；沒有值就是 null', async t => {
    assert.deepEqual(await t.run(() => [LIFE.cfg('pace.chew_sec'), LIFE.cfg('pace.sound_enabled'), LIFE.cfg('meal.ref_day_energy_kcal_max')]), [12, true, null]); await t.run(() => LIFE.setCfg('pace.chew_sec', 15)); await t.tick(300);
    assert.equal(await t.run(() => LIFE.cfg('pace.chew_sec')), 15); assert.deepEqual(t.fake.rows('settings').slice(-1).map(r => [r.op, r.setting_key, r.setting_value, r.source, r.unit]), [['create', 'pace.chew_sec', '15', 'life_page', 's']]);
  }, { get fake() { const s = (id, k, v, y, u = '') => rawRow('settings', id, at, { setting_key: k, option_code: '', value_type: y, setting_value: v, unit: u, is_active: true, confirm_status: 'pending' }, { source: 'claude' }); return makeFakeLife({ seed: { settings: [s('1', 'pace.chew_sec', '12', 'integer', 's'), s('2', 'pace.sound_enabled', 'true', 'boolean'), s('3', 'meal.ref_day_energy_kcal_max', '', 'number')] } }); } });

  demo('試用', '不登入、不連 Google、不寫這台裝置的待送清單', async t => {
    await water(t, 100); await t.tick(300); assert.deepEqual(t.fake.calls, []); assert.equal(await t.run(() => typeof window.google), 'undefined'); assert.equal(await t.run(() => Object.keys(localStorage).filter(k => /queue/.test(k)).length), 0); assert.equal(await t.run(() => LIFE_DEMO.rows('water_logs').slice(-1)[0].amount_ml), 100);
  });
  demo('元件', '面板存一筆、復原就是作廢', async t => {
    await t.btn('開面板'); await t.btn('360 cc', 'dialog'); await t.btn('記下', 'dialog'); assert.equal(await t.count('dialog'), 0); assert.match(await t.text('#toast'), /喝水 360 cc/); await t.btn('復原', '#toast'); await t.tick(300);
    assert.deepEqual(await t.run(() => LIFE_DEMO.rows('water_logs').slice(-2).map(r => r.op)), ['create', 'void']); assert.equal(await t.count('.rows .rw'), 1);
  }, { at: 'kit' });
  demo('元件', '改時刻：還沒到的不能存，昨天的可以', async t => {
    await t.btn('開面板'); await t.btn('改時刻', 'dialog'); await t.fill('時刻', '18:00'); await t.btn('記下', 'dialog'); assert.match(await t.text('#toast'), /還沒到/); assert.equal(await t.count('dialog'), 1);
    await t.pick('日期', '昨天'); await t.btn('記下', 'dialog'); await t.tick(300); assert.equal(await t.run(() => LIFE_DEMO.rows('water_logs').slice(-1)[0].occurred_at), '2026-03-10T18:00:00+08:00');
  }, { at: 'kit' });
  demo('元件', '倒數、暫停、到點', async t => {
    await t.btn('開始'); await t.tick(4000); assert.match(await t.text('.dial'), /8/); await t.btn('暫停'); await t.tick(5000); assert.match(await t.text('.dial'), /8/); await t.btn('暫停'); await t.tick(8500); assert.match(await t.text('#toast'), /時間到/); assert.deepEqual(await t.run(() => LIFE.sound.log), ['done']);
    await t.btn('到點響'); await t.tick(5200); assert.equal(await t.run(() => LIFE.sound.log.filter(x => x === 'wake').length), 3); await t.btn('起來了'); await t.tick(5200); assert.equal(await t.run(() => LIFE.sound.log.length), 4);
  }, { at: 'kit' });
  demo('元件', '問一句：Esc 是不要，按下去才算', async t => { await t.btn('問一句'); await t.page.keyboard.press('Escape'); await t.tick(200); assert.match(await t.text('#toast'), /繼續/); await t.btn('問一句'); await t.btn('結束', 'dialog'); assert.match(await t.text('#toast'), /結束/); }, { at: 'kit' });
  demo('元件', '下拉的寬度照字，不撐滿', async t => { const w = await t.run(() => document.querySelector('select[aria-label="餐別"]').getBoundingClientRect().width); assert.ok(w < 110, String(w)); }, { at: 'kit' });
  for (const size of Object.keys(SIZES)) for (const scheme of ['light', 'dark']) demo('版面', `${size}、${scheme}：不超出左右、首頁一頁看完、按鈕夠大`, async t => {
    await t.noScroll(); await t.fits('首頁'); for (const n of ['記一筆', '更多']) { await t.btn(n, 'nav'); await t.fits(n); await t.click('dialog [aria-label="關閉"]'); }
    await t.btn('吃飯', 'nav'); await t.fits('吃飯'); await t.run(() => LIFE.go('kit')); await t.tick(200); await t.fits('元件'); assert.ok(!/object Object/.test(await t.text('#main'))); await t.btn('開面板'); await t.btn('改時刻', 'dialog'); await t.fits('面板');
    assert.deepEqual(await t.run(() => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height < 36; }).map(b => b.textContent)), []);
  }, { size, scheme });
};
