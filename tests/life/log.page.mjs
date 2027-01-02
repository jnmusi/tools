// 日常紀錄的情境：每一種紀錄寫進試算表的格式、更正與作廢、補記、午休到點響、伸展倒數、過午夜、讀不到清單。
import { SIZES } from './harness.mjs';
import { fresh, last, rawRow } from './log-seed.mjs';
const COMMON = ['op', 'corrects_id', 'occurred_at', 'local_date', 'source'], NOW = ['create', '', '2026-03-11T10:05', '2026-03-11', 'life_page'];
const enter = async (t, id) => { await t.click(`#main [data-entry=${id}]`); await t.tick(200); if (id === 'stretch' && await t.count('.log-rh-sum')) { await t.btn('起身動一動', 'dialog'); await t.tick(200); } };
const save = async (t, b = '記下') => { await t.btn(b, 'dialog'); await t.tick(500); };
const row = async (t, has) => { await t.tick(4000); await t.click('.log-list .rw', has); await t.tick(200); };

export default ({ demo, google, assert }) => {
  /* 共同欄位：編號前綴、新增、時間含時區（秒數不比）、日期、來源、寫入時間 */
  const common = (t, table, prefix, want = NOW) => { const r = t.fake.rows(table).slice(-1)[0], c = COMMON.map(k => r[k]); c[2] = c[2].slice(0, 16); assert.deepEqual(c, want); assert.match(r.occurred_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00$/); assert.match(r.written_at, /\+08:00$/); assert.match(r.id, new RegExp(`^${prefix}_\\d{8}_\\d{6}_[a-z0-9]{8}$`)); return r; };

  google('格式', '餐點：全部欄位；沒填的留空不是 0，數字沒填齊寫 FALSE', async t => {
    await enter(t, 'meal'); await save(t); assert.match(await t.text('#toast'), /標題還沒填/); assert.equal(t.fake.rows('meals').length, 0);
    await t.fill('標題', '番茄麵'); await t.pick('餐別', '午餐'); await t.btn('一半', 'dialog'); await t.fill('熱量', '270.5'); await t.fill('蛋白質', '9'); await t.fill('店家', '巷口小館'); await t.fill('備註', '湯沒喝'); await save(t);
    common(t, 'meals', 'meal'); assert.deepEqual(last(t, 'meals', ['title', 'meal_type', 'eaten_pct', 'energy_kcal', 'protein_g', 'is_nutrition_complete', 'place', 'note']), ['番茄麵', 'lunch', 50, 270.5, 9, true, '巷口小館', '湯沒喝']);
    await enter(t, 'meal'); await t.fill('標題', '水果'); await t.btn('全部', 'dialog'); await t.fill('熱量', '80'); await save(t); assert.deepEqual(last(t, 'meals', ['eaten_pct', 'energy_kcal', 'protein_g', 'is_nutrition_complete', 'place', 'note']), ['', 80, '', false, '', '']);
    await enter(t, 'meal'); await t.fill('標題', '茶'); await save(t); assert.deepEqual(last(t, 'meals', ['eaten_pct', 'energy_kcal', 'protein_g', 'is_nutrition_complete']), [100, '', '', '']);
    assert.match(await t.text('[data-tile=food]'), /3 餐[\s\S]*350\.5[\s\S]*以上[\s\S]*至少 9 g/);
  }, fresh());
  google('格式', '喝水：選設定裡的量或自己填；要整數', async t => {
    await enter(t, 'water'); await t.btn('330 cc', 'dialog'); await save(t); common(t, 'water_logs', 'water'); assert.deepEqual(last(t, 'water_logs', ['amount_ml', 'note']), [330, '']);
    await enter(t, 'water'); assert.match(await t.text('dialog'), /已經喝 330 cc/); await t.fill('自己填水量', '12.5'); await save(t); assert.match(await t.text('#toast'), /整數/); await t.fill('自己填水量', '275'); await t.fill('備註', '溫的'); await save(t); assert.deepEqual(last(t, 'water_logs', ['amount_ml', 'note']), [275, '溫的']);
  }, fresh());
  google('格式', '身體感覺：兩種感覺寫兩列，自己寫的沒有代號', async t => {
    await enter(t, 'body'); await save(t); assert.match(await t.text('#toast'), /還沒選部位/); await t.click('dialog [data-spot=l_calf]'); await save(t); assert.match(await t.text('#toast'), /還沒選感覺/); await t.btn('緊緊的', 'dialog'); await save(t); assert.match(await t.text('#toast'), /還沒選多強/);
    await t.click('dialog [data-code=own]'); await save(t); assert.match(await t.text('#toast'), /感覺還沒填/); await t.fill('自己寫感覺', '麻麻的'); await t.fill('強度', 7); await t.click('dialog summary'); await t.fill('備註', '爬完樓梯'); await save(t); common(t, 'body_feelings', 'feel');
    assert.deepEqual(last(t, 'body_feelings', ['body_part_code', 'body_part', 'feeling_code', 'feeling', 'intensity', 'note'], 2), [['p2', '小腿', 'f1', '緊緊的', 7, '爬完樓梯'], ['p2', '小腿', '', '麻麻的', 7, '爬完樓梯']]);
    await t.btn('復原', '#toast'); await t.tick(400); assert.deepEqual(t.fake.rows('body_feelings').map(r => r.op), ['create', 'create', 'void', 'void']);
  }, fresh());
  google('格式', '伸展：跟著倒數做，一個動作一列、同一次同編號；提早結束只記做完的', async t => {
    await enter(t, 'stretch'); assert.match(await t.text('dialog'), /2 個動作，一共 0:10/); await t.btn('跟著做', 'dialog'); await t.tick(2000); assert.match(await t.text('.dial'), /2/); await t.btn('暫停', 'dialog'); await t.tick(9000); assert.equal(t.fake.rows('stretches').length, 0); await t.btn('繼續', 'dialog'); await t.tick(2500); assert.match(await t.text('.log-act'), /轉手腕/); await t.tick(6500); assert.match(await t.text('dialog'), /做完了[\s\S]*2 個動作，0:10/); await t.btn('好', 'dialog'); assert.equal(await t.count('dialog'), 0); await t.tick(400);
    const L = t.fake.rows('stretches'); common(t, 'stretches', 'stretch', [...NOW.slice(0, 2), '2026-03-11T10:05', ...NOW.slice(3)]); assert.deepEqual(L.map(r => [r.action_code, r.action_name, r.duration_sec, r.is_timed, r.session_id === L[0].id]), [['a1', '踮腳尖', 4, true, true], ['a2', '轉手腕', 6, true, true]]); assert.deepEqual(await t.run(() => LIFE.sound.log), ['go', 'go', 'done']);
    assert.match(await t.text('.log-list'), /起身伸展[\s\S]*2 個動作/); await enter(t, 'stretch'); await t.btn('跟著做', 'dialog'); await t.tick(4600); await t.btn('結束', 'dialog'); await t.tick(400); assert.equal(t.fake.rows('stretches').length, 3); assert.match(await t.text('#toast'), /記下了 1 個動作/);
  }, fresh());
  google('格式', '伸展：只登記一次', async t => { await enter(t, 'stretch'); await t.btn('只登記一次', 'dialog'); await save(t); const r = common(t, 'stretches', 'stretch'); assert.deepEqual([r.session_id === r.id, r.action_code, r.action_name, r.duration_sec, r.is_timed], [true, '', '', '', false]); }, fresh());
  google('格式', '保健品：點一列就記一筆，帶應吃時刻', async t => {
    assert.match(await t.text('[data-tile=supp]'), /0\/3 次[\s\S]*1 次過了時刻還沒吃/); await enter(t, 'supp'); assert.match(await t.text('[data-dose=s1_t1]'), /逾期/); await t.click('[data-dose=s1_t1] .log-tk'); await t.tick(400); common(t, 'supplement_logs', 'dose');
    assert.deepEqual(last(t, 'supplement_logs', ['supplement_code', 'supplement_name', 'schedule_code', 'scheduled_at', 'dose_count', 'note']), ['s1', '保健品甲', 's1_t1', '2026-03-11T08:10:00+08:00', 1, '']); assert.match(await t.text('[data-dose=s1_t1]'), /10:05 吃了/); assert.match(await t.text('.log-n'), /1\/3/);
    await t.click('[data-dose=s1_t1] button', '復原'); await t.tick(400); assert.match(await t.text('.log-n'), /0\/3/); assert.equal(last(t, 'supplement_logs', ['op'])[0], 'void');
  }, fresh());
  google('保健品', '同一列連點兩下：只記一筆，也不會跳出別的面板', async t => {
    await enter(t, 'supp'); await t.run(() => { const b = document.querySelector('[data-dose=s1_t1] .log-tk'); b.click(); b.click(); }); await t.tick(200); await t.run(() => document.querySelector('[data-dose=s1_t1] .log-tk').click()); await t.tick(400); assert.equal(t.fake.rows('supplement_logs').length, 1); assert.equal(await t.count('dialog'), 1); await t.tick(1000); await t.click('[data-dose=s1_t1] .log-tk'); assert.equal(await t.count('dialog'), 2);
  }, fresh());
  google('保健品', '記完關掉面板：首頁那一列不再寫還沒送出；斷線時照寫', async t => {
    await enter(t, 'supp'); await t.click('[data-dose=s1_t1] .log-tk'); await t.tick(500); assert.equal((await t.status()).pending, 0); await t.page.keyboard.press('Escape'); await t.tick(400); assert.match(await t.text('.log-list'), /保健品甲/); assert.doesNotMatch(await t.text('.log-list'), /還沒送出/);
    t.fake.mode = 'offline'; await enter(t, 'supp'); await t.click('[data-dose=s2_t1] .log-tk'); await t.tick(500); await t.page.keyboard.press('Escape'); await t.tick(400); assert.match(await t.text('.log-list'), /還沒送出/);
    await enter(t, 'water'); t.fake.mode = ''; await t.tick(11000); assert.equal((await t.status()).pending, 0); await t.page.keyboard.press('Escape'); await t.tick(400); assert.doesNotMatch(await t.text('.log-list'), /還沒送出/);
    t.fake.mode = 'offline'; await enter(t, 'supp'); await t.btn('剩量', 'dialog'); await t.click('.log-supp .rw', '保健品甲'); await t.fill('現在有幾顆', '6'); await t.btn('存盤點', 'dialog'); await t.tick(400); assert.match(await t.text('.log-supp'), /還沒送出/); t.fake.mode = ''; await t.tick(11000); assert.doesNotMatch(await t.text('.log-supp'), /還沒送出/);
  }, fresh());
  google('保健品', '改時刻與顆數；還沒到的時刻不能存', async t => {
    await enter(t, 'supp'); await t.click('[data-dose=s1_t1] button', '改時刻'); await t.fill('時刻', '23:00'); await save(t); assert.match(await t.text('#toast'), /還沒到/); await t.fill('時刻', '08:35'); await t.click('[aria-label="增加顆數"]'); await save(t); assert.deepEqual(last(t, 'supplement_logs', ['occurred_at', 'scheduled_at', 'dose_count']), ['2026-03-11T08:35:00+08:00', '2026-03-11T08:10:00+08:00', 1.5]);
  }, fresh());
  google('保健品', '補記近 31 天：照應吃的時刻記；最早到 31 天前', async t => {
    await enter(t, 'supp'); const n = await t.run(() => document.querySelector('select[aria-label="哪一天"]').options.length); assert.equal(n, 32); await t.run(() => { const s = document.querySelector('select[aria-label="哪一天"]'); s.value = '31'; s.dispatchEvent(new Event('change')); }); await t.tick(200);
    assert.match(await t.text('[data-dose=s2_t1]'), /沒記到/); await t.click('[data-dose=s2_t1] .log-tk'); await t.tick(400); assert.deepEqual(last(t, 'supplement_logs', ['occurred_at', 'local_date', 'scheduled_at', 'dose_count']), ['2026-02-08T12:40:00+08:00', '2026-02-08', '2026-02-08T12:40:00+08:00', 2]);
  }, fresh());
  google('保健品', '剩量：沒盤點過不顯示數字；盤點是同代號整列再新增；之後吃的才扣', async t => {
    await enter(t, 'supp'); await t.btn('剩量', 'dialog'); assert.match(await t.text('.log-supp .rw:nth-child(1)'), /還沒盤點過[\s\S]*去盤點/); assert.doesNotMatch(await t.text('.log-supp .rw:nth-child(1)'), /剩 \d/); assert.match(await t.text('.log-supp .rw:nth-child(2)'), /剩 20 顆/);
    await t.click('.log-supp .rw', '保健品甲'); await t.btn('存盤點', 'dialog'); assert.match(await t.text('#toast'), /還沒填/); await t.fill('現在有幾顆', '6'); await t.btn('存盤點', 'dialog'); await t.tick(500);
    assert.deepEqual(last(t, 'supplements', ['op', 'supplement_code', 'supplement_name', 'category', 'units_per_box', 'stock_count', 'low_stock_count', 'sort_order', 'is_active', 'confirm_status', 'note', 'source']), ['create', 's1', '保健品甲', 'supplement', 60, 6, 5, 1, true, 'pending', '原本的備註', 'life_page']); assert.match(last(t, 'supplements', ['stock_counted_at'])[0], /^2026-03-11T10:05:\d\d\+08:00$/);
    assert.match(await t.text('.log-supp .rw:nth-child(1)'), /剩 6 顆/); await t.tick(2000); await t.btn('服用', 'dialog'); await t.click('[data-dose=s1_t1] .log-tk'); await t.btn('剩量', 'dialog'); assert.match(await t.text('.log-supp .rw:nth-child(1)'), /該補貨了[\s\S]*剩 5 顆/);
    await t.click('.log-supp .rw', '保健品乙'); await t.btn('記下', 'dialog'); await t.tick(400); assert.deepEqual(last(t, 'supplement_logs', ['supplement_code', 'schedule_code', 'scheduled_at', 'dose_count']), ['s2', '', '', 1]); assert.match(await t.text('.log-supp .rw:nth-child(2)'), /剩 19 顆/);
  }, fresh());
  google('保健品', '兩個入口都記了同一次：只算一次，剩量也只扣一次', async t => { assert.match(await t.text('[data-tile=supp]'), /1\/3 次/); await enter(t, 'supp'); await t.btn('剩量', 'dialog'); assert.match(await t.text('.log-supp .rw:nth-child(2)'), /剩 18 顆/); },
    fresh(() => ({ supplement_logs: ['muse', 'life_page'].map((s, i) => rawRow('supplement_logs', 'd' + i, `2026-03-11T09:0${i}:00+08:00`, { supplement_code: 's2', supplement_name: '保健品乙', schedule_code: 's2_t1', scheduled_at: '2026-03-11T12:40:00+08:00', dose_count: 2 }, { source: s })) })));
  google('保健品', '清單是空的、讀不到，說的話不一樣', async t => { await enter(t, 'supp'); assert.match(await t.text('dialog'), /清單是空的/); await t.page.keyboard.press('Escape'); assert.match(await t.text('[data-tile=supp]'), /清單是空的/); }, fresh({ supplements: [], supplement_schedule: [] }));

  demo('過午夜', '昨晚沒吃的，隔天凌晨才吃：算昨天的，清單列在今天', async (t, D) => {
    await D.ctx.clock.fastForward(14 * 3600e3 + 10 * 60e3); await t.tick(31000); assert.match(await t.text('#sub'), /12 日/); assert.match(await t.text('[data-tile=supp]'), /0\/4 次/); await enter(t, 'supp'); await t.btn('昨天還有', 'dialog'); await t.click('[data-dose=s01_t2] .log-tk'); await t.tick(300);
    const r = await t.run(() => LIFE_DEMO.rows('supplement_logs').slice(-1)[0]); assert.deepEqual([r.local_date, r.occurred_at.slice(0, 16), r.scheduled_at], ['2026-03-12', '2026-03-12T00:15', '2026-03-11T21:15:00+08:00']); assert.match(await t.text('[data-dose=s01_t2]'), /吃了/);
    await t.page.keyboard.press('Escape'); await t.tick(200); assert.match(await t.text('.log-list'), /應吃 昨天 21:15/); assert.match(await t.text('[data-tile=supp]'), /0\/4 次/);
  });
  demo('過午夜', '前一天的手錶資料標明是哪一天；今日飲食歸零', async (t, D) => { await D.ctx.clock.fastForward(15 * 3600e3); await t.tick(31000); assert.match(await t.text('[data-tile=sleep]'), /昨天[\s\S]*今天的還沒進來/); assert.match(await t.text('[data-tile=battery]'), /昨天 07:40 的資料/); assert.match((await t.text('[data-tile=food]')).trim(), /^餐點\s*還沒記$/); assert.match(await t.run(() => document.querySelector('#main [data-entry=meal]').getAttribute('aria-label')), /今天還沒記/); });

  google('午休', '選長度開始，到點一直響，按起來了才停並補上結束', async t => {
    await enter(t, 'nap'); await t.btn('25 分', 'dialog'); assert.match(await t.text('.log-say'), /10:30 叫你\s*睡 25 分/); await save(t, '開始午休'); const r = common(t, 'naps', 'nap'); assert.deepEqual([r.planned_min, r.planned_wake_at.slice(0, 16), r.ended_at, r.duration_min], [25, '2026-03-11T10:30', '', '']);
    assert.match(await t.text('.log-night .log-left'), /還可以睡\s*2[45]:\d\d\s*10:30 叫你/); await t.click('[aria-label="回到頁面"]'); assert.match(await t.text('#live'), /10:30 叫你/); await t.click('.lv'); assert.match(await t.text('.log-left'), /2[45]:\d\d/); await t.page.keyboard.press('Escape'); await t.tick(24 * 60e3); assert.equal(await t.count('.alarm'), 0); await t.tick(65e3); assert.equal(await t.count('.alarm'), 1); const n = await t.run(() => LIFE.sound.log.length); await t.tick(5200); assert.ok(await t.run(() => LIFE.sound.log.length) >= n + 2);
    await t.btn('起來了', '.alarm'); await t.tick(600); const m = await t.run(() => LIFE.sound.log.length); await t.tick(6000); assert.equal(await t.run(() => LIFE.sound.log.length), m); assert.equal(await t.text('#live'), '');
    const c = t.fake.rows('naps').slice(-1)[0]; assert.deepEqual([c.op, c.corrects_id, c.occurred_at, c.planned_min, c.duration_min, c.ended_at.slice(0, 16)], ['correct', r.id, r.occurred_at, 25, 25, '2026-03-11T10:30']);
  }, fresh());
  google('午休', '選叫醒時刻，重新整理後接得回來，提早起來', async t => {
    await enter(t, 'nap'); await t.btn('幾點叫醒', 'dialog'); await save(t, '開始午休'); assert.match(await t.text('#toast'), /叫醒時刻還沒填/); await t.fill('叫醒時刻', '09:00'); assert.match(await t.text('.log-say'), /明天 09:00/); await t.fill('叫醒時刻', '10:45'); await save(t, '開始午休'); assert.deepEqual(last(t, 'naps', ['planned_min', 'planned_wake_at']), [40, '2026-03-11T10:45:00+08:00']);
    await t.page.reload(); await t.until(() => window.google, '重新登入'); await t.inside(); assert.match(await t.text('#live'), /10:45 叫你/); await t.tick(600e3); await t.click('.lv'); await t.btn('起來了', 'dialog'); await t.tick(600); assert.deepEqual(last(t, 'naps', ['op', 'duration_min']), ['correct', 10]);
  }, fresh());
  google('午休', '到點時頁面關著：太久就不響，改問幾點醒的', async (t, D) => {
    await enter(t, 'nap'); await save(t, '開始午休'); await t.page.close(); await D.ctx.clock.fastForward(3600e3); const u = await D.tab(); await u.page.goto('https://site.test/life/'); await u.inside(); assert.equal(await u.count('.alarm'), 0); assert.match(await u.text('#live'), /還沒記幾點醒/);
    await u.click('.lv'); assert.match(await u.text('dialog'), /10:15 要叫你/); await u.fill('醒來的時刻', '10:20'); await save(u); assert.deepEqual(last(t, 'naps', ['op', 'ended_at', 'duration_min']), ['correct', '2026-03-11T10:20:00+08:00', 15]);
  }, fresh());
  google('午休', '補記與取消', async t => {
    await enter(t, 'nap'); await t.btn('補記', 'dialog'); await t.fill('睡了幾分鐘', '90'); await save(t); assert.match(await t.text('#toast'), /還沒睡醒/); await t.pick('日期', '昨天'); await t.fill('開始的時刻', '13:10'); await t.fill('睡了幾分鐘', '35'); await save(t); assert.deepEqual(last(t, 'naps', ['occurred_at', 'local_date', 'planned_min', 'planned_wake_at', 'ended_at', 'duration_min']), ['2026-03-10T13:10:00+08:00', '2026-03-10', '', '', '2026-03-10T13:45:00+08:00', 35]);
    await enter(t, 'nap'); await save(t, '開始午休'); await t.btn('取消這次', 'dialog'); await t.btn('取消午休', '.ask'); await t.tick(500); assert.equal(last(t, 'naps', ['op'])[0], 'void'); assert.equal(await t.text('#live'), ''); await t.tick(11 * 60e3); assert.equal(await t.count('.alarm'), 0);
  }, fresh());
  google('午休', '到點時斷線：結束時刻先留在這台，連上後補上', async (t, D) => {
    await enter(t, 'nap'); await save(t, '開始午休'); t.fake.mode = 'offline'; await t.tick(10 * 60e3 + 3000); await t.btn('起來了', '.alarm'); await t.tick(500); assert.equal(t.fake.rows('naps').length, 1); t.fake.mode = ''; await t.tick(31000); assert.deepEqual(last(t, 'naps', ['op', 'duration_min']), ['correct', 10]);
  }, fresh());
  google('午休', '跨過午夜的叫醒時刻', async (t, D) => { await D.ctx.clock.fastForward(13 * 3600e3 + 45 * 60e3); await t.tick(500); await enter(t, 'nap'); await t.btn('幾點叫醒', 'dialog'); await t.fill('叫醒時刻', '00:20'); assert.match(await t.text('.log-say'), /明天 00:20 叫你\s*睡 30 分/); await save(t, '開始午休'); await t.tick(31 * 60e3); await t.btn('起來了', '.alarm'); await t.tick(500); assert.deepEqual([last(t, 'naps', ['local_date', 'duration_min'])[0], last(t, 'naps', ['ended_at'])[0].slice(0, 10)], ['2026-03-11', '2026-03-12']); }, { ...fresh(), now: '2026-03-11T10:05:00+08:00' });

  google('更正', '餐點改吃了多少：熱量照品項重算，時間沒動就不變', async t => {
    await row(t, '番茄麵'); await t.btn('更正', 'dialog'); await t.btn('一半', 'dialog'); await save(t, '存更正');
    assert.deepEqual(last(t, 'meals', ['op', 'corrects_id', 'occurred_at', 'title', 'eaten_pct', 'energy_kcal', 'protein_g', 'is_nutrition_complete', 'place']), ['correct', 'm1', '2026-03-11T08:00:07+08:00', '番茄麵、湯', 50, 300, 10, false, '巷口小館']); assert.match(await t.text('.log-list'), /吃了 50%/);
  }, fresh(() => ({ meals: [rawRow('meals', 'm1', '2026-03-11T08:00:07+08:00', { title: '番茄麵、湯', meal_type: 'breakfast', eaten_pct: 100, energy_kcal: 600, protein_g: 20, is_nutrition_complete: false, place: '巷口小館' })], meal_items: [[540, 20], [60, '']].map((x, i) => rawRow('meal_items', 'i' + i, '2026-03-11T08:00:07+08:00', { meal_id: 'm1', item_name: '品項' + i, servings: 1, energy_kcal: x[0], protein_g: x[1] })) })));
  google('更正', '別處記的：看得到內容，沒有更正和作廢', async t => { await row(t, '喝水'); assert.match(await t.text('dialog'), /Muse 記的，在這裡只能看/); assert.match(await t.text('dialog'), /90 cc/); assert.equal(await t.run(() => document.querySelectorAll('dialog .sf button').length), 0); }, fresh(() => ({ water_logs: [rawRow('water_logs', 'w1', '2026-03-11T09:00:00+08:00', { amount_ml: 90 }, { source: 'muse' })] })));
  google('更正', '喝水、身體、保健品、午休、伸展都改得到；前一天的也找得到', async t => {
    await t.click('[aria-label="前一天"]'); await t.tick(300); assert.match(await t.text('.log-day h2'), /昨天/);
    await row(t, '喝水'); await t.btn('更正', 'dialog'); await t.btn('330 cc', 'dialog'); await t.fill('時刻', '09:20'); await save(t, '存更正'); assert.deepEqual(last(t, 'water_logs', ['op', 'corrects_id', 'occurred_at', 'amount_ml', 'note']), ['correct', 'w', '2026-03-10T09:20:00+08:00', 330, '原備註']);
    await row(t, '手腕'); await t.btn('更正', 'dialog'); await t.btn('悶悶的', 'dialog'); await t.fill('強度', 2); await save(t, '存更正'); assert.deepEqual(last(t, 'body_feelings', ['op', 'corrects_id', 'body_part_code', 'feeling_code', 'feeling', 'intensity']), ['correct', 'b', 'p1', 'f2', '悶悶的', 2]);
    await row(t, '保健品甲'); await t.btn('更正', 'dialog'); await t.click('[aria-label="增加顆數"]'); await save(t, '存更正'); assert.deepEqual(last(t, 'supplement_logs', ['op', 'corrects_id', 'schedule_code', 'dose_count']), ['correct', 'd', 's1_t1', 1.5]);
    await row(t, '午休'); await t.btn('更正', 'dialog'); await t.fill('睡了幾分鐘', '20'); await save(t, '存更正'); assert.deepEqual(last(t, 'naps', ['op', 'corrects_id', 'occurred_at', 'ended_at', 'duration_min']), ['correct', 'n', '2026-03-10T13:00:00+08:00', '2026-03-10T13:20:00+08:00', 20]);
    await row(t, '起身伸展'); await t.btn('更正', 'dialog'); await t.fill('時刻', '15:30'); await save(t, '存更正'); assert.deepEqual(last(t, 'stretches', ['op', 'corrects_id', 'occurred_at'], 2), [['correct', 'x1', '2026-03-10T15:30:00+08:00'], ['correct', 'x2', '2026-03-10T15:31:00+08:00']]);
    await row(t, '起身伸展'); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(400); assert.deepEqual(last(t, 'stretches', ['op', 'corrects_id'], 2), [['void', 'x1'], ['void', 'x2']]); assert.doesNotMatch(await t.text('.log-list'), /起身伸展/);
  }, fresh(() => { const d = h => `2026-03-10T${h}:00+08:00`; return { water_logs: [rawRow('water_logs', 'w', d('09:00'), { amount_ml: 150, note: '原備註' })], body_feelings: [rawRow('body_feelings', 'b', d('09:10'), { body_part_code: 'p1', body_part: '手腕', feeling_code: 'f1', feeling: '緊緊的', intensity: 5 })], supplement_logs: [rawRow('supplement_logs', 'd', d('08:20'), { supplement_code: 's1', supplement_name: '保健品甲', schedule_code: 's1_t1', scheduled_at: d('08:10'), dose_count: 1 })], naps: [rawRow('naps', 'n', d('13:00'), { ended_at: d('13:30'), duration_min: 30 })], stretches: [['x1', '15:00'], ['x2', '15:01']].map(x => rawRow('stretches', x[0], d(x[1]), { session_id: 'x1', action_code: 'a1', action_name: '踮腳尖', duration_sec: 4, is_timed: true })) }; }));

  google('設定', '清單沒有填：說明去哪裡補，不自己補數字', async t => { for (const [id, w] of [['water', '喝水量'], ['body', '強度範圍'], ['stretch', '伸展動作']]) { await enter(t, id); assert.match(await t.text('dialog'), new RegExp('還沒有' + w)); await t.page.keyboard.press('Escape'); await t.tick(200); } await enter(t, 'nap'); assert.match(await t.text('dialog'), /先選叫醒時刻/); }, { get fake() { const f = fresh({ settings: [rawRow('settings', 's', '2026-02-01T09:00:00+08:00', { setting_key: 'pace.chew_sec', value_type: 'integer', setting_value: '9', is_active: true })] }); return f.fake; } });
  demo('版面', '矮的手機 384x700，午休進行中：首頁還是一頁看完', async t => { await t.page.setViewportSize({ width: 384, height: 700 }); await t.tick(200); await t.noScroll(); await enter(t, 'nap'); await t.btn('開始午休', 'dialog'); await t.tick(300); await t.fits('矮的手機午休中'); await t.page.keyboard.press('Escape'); await t.tick(200); await t.run(() => LIFE.go('home')); await t.tick(300); assert.equal(await t.count('.lv'), 1); await t.noScroll(); await t.fits('矮的手機'); });
  for (const size of Object.keys(SIZES)) for (const scheme of ['light', 'dark']) demo('版面', `日常紀錄，${size}、${scheme}：每個入口按下去都不超出左右`, async t => {
    for (const id of ['meal', 'supp', 'water', 'body', 'stretch', 'nap']) { await enter(t, id); await t.fits(id); if (id === 'body') { await t.click('dialog summary'); await t.tick(300); } if (/改時刻/.test(await t.text('dialog'))) { await t.btn('改時刻', 'dialog'); await t.fits(id + ' 改時刻'); } if (id === 'supp') { await t.page.keyboard.press('Escape'); await t.tick(200); await t.btn('剩量', 'dialog'); await t.fits('剩量'); } while (await t.count('dialog')) { await t.page.keyboard.press('Escape'); await t.tick(200); } }
    await enter(t, 'stretch'); await t.btn('跟著做', 'dialog'); await t.tick(500); await t.fits('跟著做'); await t.btn('結束', 'dialog'); await enter(t, 'nap'); await t.btn('開始午休', 'dialog'); await t.tick(300); await t.fits('午休中'); await t.page.keyboard.press('Escape'); await t.tick(200); await t.fits('午休中的紀錄頁'); await t.run(() => LIFE.go('home')); await t.tick(300); await t.fits('午休中的首頁'); await t.noScroll();
  }, { size, scheme });
};
