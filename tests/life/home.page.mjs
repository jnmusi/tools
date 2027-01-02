// 今天的紀錄頁（#log）的情境：今日摘要、沒資料和讀不到分清楚、手錶資料不是今天的、紀錄清單與篩選。
import { fresh, rawRow, world } from './log-seed.mjs';
const at = (h, d = 11) => `2026-03-${String(d).padStart(2, '0')}T${h}:00+08:00`, watch = (id, d, h, f) => rawRow('watch_daily', id, at(h, d), { sleep_min: 405, sleep_score: 81, body_battery_latest: 64, ...f }, { source: 'claude' });
const meal = (id, h, f, s = 'life_page') => rawRow('meals', id, at(h), { title: '餐' + id, ...f }, { source: s });

export default ({ google, demo, assert }) => {
  google('紀錄頁', '摘要：睡眠、身體電量附資料時間、飲食合計寫至少、保健品進度', async t => {
    assert.match(await t.text('[data-tile=sleep]'), /昨晚睡眠[\s\S]*6 小時 45 分[\s\S]*81\/100/); assert.match(await t.text('[data-tile=battery]'), /64\/100[\s\S]*今天 09:21 的資料/); assert.match(await t.text('[data-tile=food]'), /2 餐\s*500 大卡\s*蛋白質 至少 12 g/); assert.match(await t.text('[data-tile=supp]'), /0\/3/);
    await t.click('[data-tile=battery]'); assert.match(await t.text('dialog'), /今天 09:21/); assert.match(await t.text('dialog'), /Claude 記的，在這裡只能看/);
  }, fresh(() => ({ watch_daily: [watch('a', 10, '21:00'), watch('b', 11, '09:21')], meals: [meal('1', '08:00', { energy_kcal: 300, protein_g: 12, is_nutrition_complete: true }), meal('2', '09:30', { energy_kcal: 200 }, 'muse')] }), { at: 'log' }));
  google('紀錄頁', '手錶資料不是今天的：寫明是哪一天', async t => { assert.match(await t.text('[data-tile=sleep]'), /3\/9 週一[\s\S]*今天的還沒進來/); assert.match(await t.text('[data-tile=battery]'), /3\/9 週一 21:00 的資料/); }, fresh(() => ({ watch_daily: [watch('a', 9, '21:00')] }), { at: 'log' }));
  for (const height of [780, 700]) google('紀錄頁', `手機高 ${height}，手錶還沒進來的提醒條加午休中：還是一頁看完`, async t => {
    await t.page.setViewportSize({ width: 384, height }); await t.run(() => LIFE.refresh()); await t.tick(600); assert.ok(await t.count('.log-watch')); await t.noScroll();
    await t.run(() => { LIFE.keep('nap', { start: Date.now(), until: Date.now() + 6e5 }); LIFE.refresh(); }); await t.tick(600); await t.noScroll(); assert.match(await t.text('[data-tile=nap]'), /午休中/);
  }, fresh({}, { size: 'phone', at: 'log' }));
  for (const height of [780, 700]) demo('紀錄頁', `手機高 ${height}，吃飯和午休兩條同時在上面、沒有提醒條：還是一頁看完`, async t => {
    await t.page.setViewportSize({ width: 384, height }); await t.run(() => LIFE.go('eat')); await t.tick(400); await t.btn('吃第一口'); await t.tick(2000); await t.run(() => LIFE.go('log')); await t.tick(600); await t.click('#main [data-entry=nap]'); await t.btn('開始午休', 'dialog'); await t.tick(400); await t.page.keyboard.press('Escape'); await t.tick(900);
    assert.equal(await t.count('.lv'), 2); await t.noScroll(); assert.match(await t.text('[data-tile=food]'), /正在吃飯/); assert.match(await t.text('[data-tile=nap]'), /午休中/);
  }, { size: 'phone', at: 'log' });
  for (const height of [915, 844, 780, 700]) demo('紀錄頁', `紙頁，手機高 ${height}：今天的數字一頁看完；切到一筆一筆，重畫後還在那一種；叉叉回房間`, async t => {
    await t.page.setViewportSize({ width: 384, height }); await t.tick(400); await t.noScroll(); await t.fits('今天'); assert.equal(await t.count('#main [data-tile]'), 9); assert.equal(await t.run(() => document.querySelector('.log-list').getClientRects().length), 0);
    await t.btn('一筆一筆', '.day-v'); await t.run(() => LIFE.refresh()); await t.tick(300); assert.equal(await t.count('#main [data-tile]'), 0); assert.ok(await t.run(() => document.querySelector('.log-list').clientHeight) > 200); await t.fits('一筆一筆'); await t.click('.pa-x'); await t.tick(400); assert.equal(await t.run(() => document.documentElement.dataset.at), 'home');
  }, { size: 'phone', at: 'log' });
  google('紀錄頁', '什麼都還沒有：說沒有資料，不是讀不到', async t => { const s = await t.text('#main'); assert.match(s, /還沒有手錶資料/); assert.match(await t.run(() => document.querySelector('#main [data-entry=meal]').getAttribute('aria-label')), /今天還沒記/); assert.match(await t.text('.log-list'), /今天還沒有紀錄/); assert.doesNotMatch(s, /讀不到/); }, fresh({}, { at: 'log' }));
  google('紀錄頁', '有一張分頁壞了：只有那一塊寫讀不到，其他照看照記；修好後再讀一次就好', async t => {
    assert.match(await t.text('[data-tile=sleep]'), /讀不到/); assert.match(await t.text('[data-tile=food]'), /1 餐/); assert.match(await t.text('.log-list'), /讀不到：手錶每日數據/); assert.match(await t.text('.log-bad'), /有些資料讀不到/);
    await t.click('#main [data-entry=water]'); await t.btn('330 cc', 'dialog'); await t.btn('記下', 'dialog'); await t.tick(400); assert.equal(t.fake.rows('water_logs').length, 1); t.fake.broken = ''; await t.run(() => [...document.querySelectorAll('#main button')].find(b => b.textContent === '再讀一次').click()); await t.tick(600); assert.match(await t.text('[data-tile=sleep]'), /6 小時 45 分/); assert.equal(await t.count('.log-bad'), 0);
  }, { at: 'log', get fake() { const f = world({ meals: [meal('1', '08:00', { energy_kcal: 300 })], watch_daily: [watch('b', 11, '09:21')] }), h = f.handle; f.broken = 'watch_daily'; f.handle = (m, u, b, x) => (f.broken && new URL(u).searchParams.getAll('ranges').includes(`'${f.broken}'`) ? { status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":{"message":"Unable to parse range"}}' } : h(m, u, b, x)); return f; } });
  google('紀錄頁', '整份讀不到：說讀不到，入口還是可以記，連上後送出', async (t, D) => {
    const u = await D.tab(); let shut = false; const h = t.fake.handle; t.fake.handle = (m, x, b, y) => (shut && /batchGet/.test(x) ? null : h(m, x, b, y)); shut = true; await u.page.goto('https://site.test/life/#log'); await u.inside(); assert.match(await u.text('.log-bad'), /讀不到「生活數據」/); assert.doesNotMatch(await u.text('#main'), /還沒有手錶資料|今天還沒記|今天還沒有紀錄/); assert.match(await u.text('[data-tile=water]'), /讀不到/);
    await u.click('#main [data-entry=stretch]'); await u.small(); assert.match(await u.text('dialog'), /讀不到設定/); await u.btn('只登記一次', 'dialog'); await u.btn('記下', 'dialog'); await u.tick(500); assert.equal(t.fake.rows('stretches').length, 0); shut = false; await u.tick(11000); assert.equal(t.fake.rows('stretches').length, 1);
  }, fresh({}, { at: 'log' }));
  google('紀錄頁', '清單合併各表、新的在上，篩選後只剩那一類；作廢後回到全部', async t => {
    const s = await t.text('.log-list'), order = ['喝水', '餐1', '吃飯節奏', '手腕 緊緊的', '體重 50 kg', '睡眠'].map(x => s.indexOf(x)); assert.ok(order.every((x, i) => x >= 0 && (!i || x > order[i - 1])), order.join()); assert.doesNotMatch(s, /昨天那一杯/);
    await t.click('.log-day .chp', '飲食'); assert.equal(await t.count('.log-list .rw'), 2); await t.click('.log-day .chp', '身體'); assert.equal(await t.count('.log-list .rw'), 2); await t.click('.log-day .chp', '喝水'); assert.equal(await t.count('.log-list .rw'), 1);
    await t.click('.log-list .rw'); await t.btn('作廢', 'dialog'); await t.btn('留著', '.ask'); assert.equal(t.fake.rows('water_logs').length, 2); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(400); assert.deepEqual(t.fake.rows('water_logs').slice(-1).map(r => [r.op, r.corrects_id]), [['void', 'w1']]); assert.equal(await t.count('.log-list .rw'), 5);
    await t.click('.log-list .rw', '吃飯節奏'); assert.match(await t.text('dialog'), /12 分鐘[\s\S]*20 口/);
  }, fresh(() => ({ water_logs: [rawRow('water_logs', 'w0', at('09:00', 10), { amount_ml: 90, note: '昨天那一杯' }), rawRow('water_logs', 'w1', at('09:50'), { amount_ml: 90 })], meals: [meal('1', '09:40', { energy_kcal: 1 })], meal_pace: [rawRow('meal_pace', 'p1', at('09:35'), { meal_id: '1', ended_at: at('09:47'), total_min: 12, bite_count: 20, pause_count: 0, is_ended_early: false, finished_pct: 100 })],
    body_feelings: [rawRow('body_feelings', 'b1', at('09:30'), { body_part: '手腕', feeling: '緊緊的', intensity: 2 })], body_measurements: [rawRow('body_measurements', 'k1', at('09:25'), { session_id: 'k1', metric_code: 'weight', metric_value: 50, unit: 'kg' }, { source: 'muse' })], watch_daily: [watch('b', 11, '09:21')] }), { at: 'log' }));
  demo('紀錄頁', '吃飯入口、七個入口都在；吃飯那顆會換頁', async t => { assert.deepEqual(await t.run(() => [...document.querySelectorAll('#main [data-entry]')].map(b => b.dataset.entry)), ['meal', 'money', 'supp', 'water', 'body', 'stretch', 'nap', 'eat']); await t.click('#main [data-entry=eat]'); assert.equal(await t.run(() => location.hash), '#eat'); }, { at: 'log' });
  demo('紀錄頁', '開著很久會自己重讀；斷線就寫明是幾點的資料', async (t, D) => {
    const reads = () => t.run(() => LIFE_DEMO.calls.filter(c => c[0] === 'read').length), n = await reads(); await D.ctx.clock.fastForward(1200e3); await t.run(() => { LIFE.refresh(); }); await t.tick(500); assert.ok(await reads() > n); assert.equal(await t.count('.log-bad'), 0);
    await t.run(() => { LIFE_DEMO.offline = true; }); await D.ctx.clock.fastForward(1200e3); await t.run(() => { LIFE.refresh(); }); await t.tick(500); assert.match(await t.text('.log-bad'), /這是 10:2\d 讀到的資料/);
  }, { at: 'log' });
  google('紀錄頁', '斷線時記一筆：數字先變，上面寫還沒送出', async t => { t.fake.mode = 'offline'; await t.click('#main [data-entry=water]'); await t.btn('150 cc', 'dialog'); await t.btn('記下', 'dialog'); await t.tick(4000); assert.match(await t.text('[data-tile=water]'), /150 cc/); assert.match(await t.text('#pill'), /1 筆還沒送出/); }, fresh({}, { at: 'log' }));
  demo('紀錄頁', '用餐中、午休中：看得出來，按了回得去', async t => {
    await t.click('#main [data-entry=eat]'); await t.btn('吃第一口'); await t.tick(2000); await t.run(() => LIFE.go('log')); await t.tick(600); assert.match(await t.text('[data-tile=food]'), /正在吃飯\s*剛開始/); await t.tick(186e3); assert.match(await t.text('[data-tile=food]'), /吃了 3 分鐘/); assert.match(await t.text('.day-eat'), /回到用餐\s*吃了 3 分鐘/); await t.click('#main [data-entry=meal]'); assert.equal(await t.run(() => location.hash), '#eat');
    await t.run(() => { LIFE.eat.drop(); LIFE.go('log'); }); await t.tick(600); await t.click('#main [data-entry=nap]'); await t.btn('開始午休', 'dialog'); await t.tick(400); await t.page.keyboard.press('Escape'); await t.tick(900); assert.match(await t.text('[data-tile=nap]'), /午休中\s*\d\d:\d\d 叫你/);
  }, { at: 'log' });
};
