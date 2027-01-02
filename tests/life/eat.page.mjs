// 吃飯節奏的情境：開吃前、選餐、多久、用餐中、暫停、提早結束、斷線補送、接著吃、設定。品項與數字全部是編的。
import { SIZES } from './harness.mjs';
import { rawRow, makeFakeLife } from './fake-sheets.mjs';
const URL0 = 'https://site.test/life/#eat', at = '2026-03-11T09:00:00+08:00', T0 = '2026-03-11T10:05';
const CFG = { 'pace.chew_sec': ['12', 'integer', 's'], 'pace.rest_sec': ['6', 'integer', 's'], 'pace.default_min': ['20', 'integer', 'min'], 'pace.sound_enabled': ['true', 'boolean', ''], 'pace.vibration_enabled': ['true', 'boolean', ''], 'meal.ref_meal_energy_kcal_max': ['', 'number', 'kcal'], 'meal.ref_day_energy_kcal_max': ['', 'number', 'kcal'], 'meal.ref_meal_protein_g_max': ['', 'number', 'g'], 'meal.ref_day_protein_g_max': ['', 'number', 'g'] };
const food = (c, n, kcal, g, i) => rawRow('foods', 'food_' + c, at, { food_code: c, food_name: n, serving_desc: '一碗', energy_kcal: kcal, protein_g: g, sort_order: i, is_active: true, confirm_status: 'confirmed' }, { source: 'manual' });
const FOODS = [food('f1', '芋頭粥', 300, 10, 1), food('f2', '蒸南瓜', 90, 2, 2), food('f3', '隨手水果', '', '', 3)];
/** 一套測試用的試算表；cfg 蓋掉設定的值（null＝沒有這個設定） */
const world = ({ cfg = {}, foods = FOODS, ...seed } = {}) => ({ get fake() { return makeFakeLife({ seed: { settings: Object.entries(CFG).filter(([k]) => cfg[k] !== null).map(([k, v], i) => rawRow('settings', 's' + i, at, { setting_key: k, option_code: '', value_type: v[1], setting_value: cfg[k] ?? v[0], unit: v[2], is_active: true, confirm_status: 'pending' }, { source: 'claude' })), foods, ...seed } }); }, at: 'eat' });
const meal = (id, f, o) => rawRow('meals', id, at, { title: '某一餐', ...f }, o);
const go = async t => { await t.btn('吃第一口'); await t.tick(480); await t.tick(400); }; // 開始後剛好過 1 秒
const S = 1000, M = 60 * S, CYC = 21 * S; // 一口＝吃一口 3 秒＋嚼 12＋停 6
const long = async (D, t, ms) => { await D.ctx.clock.fastForward(ms); await t.tick(300); };
const reopen = async D => { const u = await D.tab(); await u.page.goto(URL0); await u.inside(); return u; };
const BUZZ = () => { window.__buzz = []; Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value(p) { window.__buzz.push(p); return true; } }); };

export default ({ demo, google, assert }) => {
  const eq = assert.deepEqual, has = assert.match, hasNot = assert.doesNotMatch;

  // ---- 開吃前 ----
  google('吃飯', '開吃前看得到今天幾餐、熱量與蛋白質合計；沒填齊的寫「至少」，昨天的不算', async t => {
    const s = await t.text('.eat-today'); has(s, /今天記了 2 餐，420 大卡/); await t.click('.eat-today'); has(await t.text('dialog'), /合計 .*420 大卡，蛋白質 至少 12 克/);
  }, world({ meals: [meal('m1', { energy_kcal: 320, protein_g: 12 }), meal('m2', { energy_kcal: 100 }, { source: 'muse' }), meal('m0', { energy_kcal: 999 }, { occurred_at: '2026-03-10T12:10:00+08:00', local_date: '2026-03-10' })] }));
  google('吃飯', '選兩樣、調份量、加一道（熱量空著），開始就寫進餐點與品項', async t => {
    await t.click('.eat-name', '芋頭粥'); await t.click('.eat-name', '蒸南瓜'); await t.click('[aria-label="增加芋頭粥的份量"]'); await t.btn('加一道'); await t.fill('名稱', '涼拌豆干'); await t.btn('加入這一餐');
    has(await t.text('.eat-sum'), /選了 3 樣，至少 540 大卡，蛋白質 至少 17 克/); await t.pick('餐別', '午餐'); await go(t);
    const [m] = t.fake.rows('meals'), I = t.fake.rows('meal_items'); eq([m.title, m.meal_type, m.eaten_pct, m.energy_kcal, m.protein_g, m.is_nutrition_complete, m.source, m.occurred_at.slice(0, 16)], ['涼拌豆干、芋頭粥、蒸南瓜', 'lunch', 100, 540, 17, false, 'life_page', T0]);
    eq(I.map(r => [r.meal_id === m.id, r.food_code, r.item_name, r.servings, r.energy_kcal, r.protein_g]), [[true, '', '涼拌豆干', 1, '', ''], [true, 'f1', '芋頭粥', 1.5, 450, 15], [true, 'f2', '蒸南瓜', 1, 90, 2]]); eq(t.fake.rows('foods').length, 3); eq(t.fake.rows('meal_pace').length, 0);
  }, world());
  google('吃飯', '再點一次就取消；手填少了名稱、或清單已經有的，說清楚不收', async t => {
    await t.click('.eat-name', '芋頭粥'); await t.click('.eat-name', '芋頭粥'); eq(await t.count('.eat-sum'), 0); await t.btn('加一道'); await t.btn('加入這一餐'); has(await t.text('#toast'), /名稱還沒填/); await t.fill('名稱', '蒸南瓜'); await t.btn('加入這一餐'); has(await t.text('#toast'), /已經有/); eq(await t.count('dialog'), 1);
  }, world());
  google('吃飯', '清單是空的：說明怎麼辦；手填時選了才加進清單，下次就點得到', async t => {
    has(await t.text('.eat-list'), /還是空的/); await t.btn('加一道'); await t.fill('名稱', '只吃一次的麵'); await t.btn('加入這一餐'); await t.tick(300); eq(t.fake.rows('foods').length, 0, '沒選就不進清單'); await t.click('.eat-name', '只吃一次的麵'); await t.btn('加一道'); await t.fill('名稱', '芋頭粥'); await t.fill('熱量', 300); await t.click('dialog .tg', '也加進常吃清單'); await t.btn('加入這一餐'); await t.tick(300); const f = t.fake.rows('foods')[0]; eq([f.food_name, f.energy_kcal, f.protein_g, f.food_code === f.id, f.is_active], ['芋頭粥', 300, '', true, true]);
    await go(t); eq(t.fake.rows('meal_items').map(r => [r.food_code, r.energy_kcal]), [[f.id, 300]]);
  }, world({ foods: [] }));
  google('吃飯', '沒選直接開始：寫一列只有餐別的餐點，節奏連到它；收尾時可以補吃了什麼', async t => {
    await go(t); const m = t.fake.rows('meals')[0]; eq([m.title, m.meal_type, m.energy_kcal, m.is_nutrition_complete], ['早餐', 'breakfast', '', '']); await t.tick(M); await t.btn('吃完了'); await t.click('.eat-ate'); await t.click('dialog .eat-name', '芋頭粥'); await t.btn('就這些'); has(await t.text('.eat-ate'), /芋頭粥/); await t.btn('一半'); await t.btn('記下'); await t.tick(400);
    const L = t.fake.rows('meals'); eq(L.length, 2); eq([L[1].op, L[1].corrects_id, L[1].title, L[1].eaten_pct, L[1].energy_kcal, L[1].protein_g], ['correct', m.id, '芋頭粥', 50, 150, 5]); eq(t.fake.rows('meal_items').map(r => [r.meal_id, r.energy_kcal]), [[m.id, 300]]); eq(t.fake.rows('meal_pace')[0].meal_id, m.id);
  }, world());
  google('吃飯', '參考值：設定裡有的才比，超過才提醒', async t => {
    await t.click('.eat-name', '蒸南瓜'); eq(await t.count('.eat-warn'), 0); await t.click('.eat-name', '芋頭粥'); has(await t.text('.eat-warn'), /這一餐 390 大卡，比參考值 350 多 40/); has(await t.text('.eat-warn'), /加上今天已記的 蛋白質 62 克，比參考值 60 多 2/); eq(await t.count('.eat-warn p'), 2);
  }, world({ cfg: { 'meal.ref_meal_energy_kcal_max': '350', 'meal.ref_day_protein_g_max': '60' }, meals: [meal('m1', { energy_kcal: 700, protein_g: 50 })] }));
  google('吃飯', '參考值沒設定：再多也不提醒', async t => { await t.click('.eat-name', '芋頭粥'); for (let i = 0; i < 8; i++) await t.click('[aria-label="增加芋頭粥的份量"]'); has(await t.text('.eat-sum'), /1,500 大卡/); eq(await t.count('.eat-warn'), 0); }, world());
  google('吃飯', '別的入口已經記過這一餐：拿來計時，不再記一次；沒吃完也不改它', async t => {
    await t.click('.eat-today'); await t.click('dialog .rw', '便當'); has(await t.text('.eat-food'), /不會再記一次/); await go(t); await t.tick(M); await t.early(); await t.btn('一半'); await t.btn('記下'); await t.tick(400);
    eq(t.fake.rows('meals').length, 1); const p = t.fake.rows('meal_pace')[0]; eq([p.meal_id, p.finished_pct, p.is_ended_early], ['m_muse', 50, true]); await t.next(); await t.click('.eat-today'); has(await t.text('dialog'), /計時過了/);
  }, world({ meals: [meal('m_muse', { title: '便當', energy_kcal: 600 }, { source: 'muse' })] }));
  google('吃飯', '自己記過、只有總數的一餐：沒吃完就照比例更正', async t => {
    await t.click('.eat-today'); await t.click('dialog .rw', '便當'); await go(t); await t.tick(M); await t.early(); await t.btn('四分之三'); await t.btn('記下'); await t.tick(400); const r = t.fake.rows('meals')[1]; eq([r.op, r.corrects_id, r.eaten_pct, r.energy_kcal, r.protein_g, r.title], ['correct', 'm1', 75, 450, 15, '便當']);
  }, world({ meals: [meal('m1', { title: '便當', energy_kcal: 600, protein_g: 20 })] }));

  google('吃飯', '自己記過吃了六成的一餐：按「吃完了」預選六成，直接記下不會把熱量改大', async t => {
    await t.click('.eat-today'); await t.click('dialog .rw', '便當'); await go(t); await t.tick(M); await t.btn('吃完了'); has(await t.text('.eat-pct'), /62%/); await t.btn('記下'); await t.tick(400); eq(t.fake.rows('meals').length, 1); const p = t.fake.rows('meal_pace')[0]; eq([p.finished_pct, p.is_ended_early], [62, false]);
  }, world({ meals: [meal('m1', { title: '便當', energy_kcal: 372, eaten_pct: 62 })] }));
  google('吃飯', '提早結束只看按哪顆：吃完了再選四分之三是否，先結束再選全部是「是」', async t => {
    for (const [early, q] of [[false, '四分之三'], [true, '全部']]) { await go(t); await t.tick(M); if (early) await t.early(); else await t.btn('吃完了'); await t.btn(q, '.eat-pct'); await t.btn('記下'); await t.tick(4 * S); await t.next(); } eq(t.fake.rows('meal_pace').map(p => [p.is_ended_early, p.finished_pct]), [[false, 75], [true, 100]]);
  }, world());

  // ---- 多久 ----
  google('吃飯', '約好幾點的：只寫「預計吃到幾點」，不說還剩多少；過了的時刻不收；記下時兩個欄都有', async t => {
    await t.time(); await t.btn('到幾點'); await t.fill('大概到幾點', '10:02'); await t.shut(); await t.btn('吃第一口'); has(await t.text('#toast'), /10:02 已經過了/); eq(t.fake.rows('meals').length, 0); await t.time(); await t.fill('大概到幾點', '10:40'); has(await t.text('.eat-hint'), /離現在大約 35 分/); has(await t.text('.eat-hint'), /超過也沒關係/); await t.shut(); has(await t.text('.eat-long'), /到 10:40/); await go(t); has(await t.text('.eat-big'), /^0:0\d$/); has(await t.text('.eat-due'), /預計吃到 10:40/);
    await t.btn('暫停'); const a = await t.text('.eat-big'); await t.tick(30 * S); eq(await t.text('.eat-big'), a, '碼表停著'); await t.btn('吃完了'); await t.btn('記下'); await t.tick(400);
    const p = t.fake.rows('meal_pace')[0]; eq([p.planned_end_at, p.planned_min > 34 && p.planned_min <= 35], ['2026-03-11T10:40:00+08:00', true]);
  }, world());
  google('吃飯', '跨午夜的時刻算隔天', async t => { eq(await t.run(() => { const n = LIFE.at('2026-03-11', '23:50').getTime(); return [LIFE.eat.untilAt('00:15', n) - n, (() => { try { return LIFE.eat.untilAt('22:00', n); } catch (e) { return e.message; } })()]; }), [25 * M, '22:00 已經過了，換一個時刻']); }, world());
  google('吃飯', '還沒設定秒數與分鐘：不自己補數字，帶去設定；設好就能開始', async t => {
    has(await t.text('.eat-long'), /還沒設定[\s\S]*還沒選/); await t.btn('吃第一口'); eq(t.fake.rows('meals').length, 0); eq(await t.count('dialog'), 1); await t.btn('存起來'); has(await t.text('#toast'), /還沒填/); eq(t.fake.rows('settings').length, 6);
    await t.fill('每一口嚼幾秒', 9); await t.fill('放下餐具停幾秒', 4); await t.fill('一餐預設幾分鐘', 15); await t.btn('存起來'); await t.tick(400); has(await t.text('.eat-long'), /15 分鐘/); await go(t); has(await t.text('.eat-due'), /預計 15 分鐘/);
    eq(t.fake.rows('settings').slice(6).map(r => [r.setting_key, r.setting_value, r.value_type, r.unit]), [['pace.chew_sec', '9', 'integer', 's'], ['pace.rest_sec', '4', 'integer', 's'], ['pace.default_min', '15', 'integer', 'min']]);
  }, world({ cfg: { 'pace.chew_sec': null, 'pace.rest_sec': null, 'pace.default_min': null } }));
  google('吃飯', '改設定：只寫有改的，下一餐就照新的', async t => {
    await t.time(); await t.btn('節奏設定'); await t.fill('每一口嚼幾秒', 15); await t.click('dialog .tg', '提示音'); await t.btn('存起來'); await t.tick(400); eq(t.fake.rows('settings').slice(9).map(r => [r.setting_key, r.setting_value, r.source]), [['pace.chew_sec', '15', 'life_page'], ['pace.sound_enabled', 'false', 'life_page']]);
    await go(t); await t.tick(3 * S); has(await t.text('.eat-what'), /慢慢嚼/); await t.tick(12 * S); has(await t.text('.eat-what'), /慢慢嚼/, '嚼 15 秒，還沒換'); await t.tick(48 * S); eq(await t.run(() => LIFE.sound.log), []); await t.btn('吃完了'); await t.btn('記下'); await t.tick(400); eq(t.fake.rows('meal_pace')[0].chew_sec, 15);
  }, world());

  google('吃飯', '「存起來」連按三下：只寫一次，第二下不會點到面板底下；填錯時還能再按', async t => {
    await t.time(); await t.btn('節奏設定'); await t.fill('每一口嚼幾秒', ''); await t.btn('存起來'); has(await t.text('#toast'), /還沒填/); await t.fill('每一口嚼幾秒', 15);
    const under = await t.run(() => { const b = [...document.querySelectorAll('dialog button')].find(x => x.textContent === '存起來'), r = b.getBoundingClientRect(); b.click(); b.click(); b.click(); return [b.disabled, b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))]; }); eq(under, [true, true]);
    await t.tick(600); eq(await t.count('dialog'), 0); eq(t.fake.rows('settings').slice(9).map(r => [r.setting_key, r.setting_value]), [['pace.chew_sec', '15']]);
  }, world());

  // ---- 用餐中 ----
  google('吃飯', '正常吃完：吃一口、咀嚼、歇一下照秒數循環，自己開了才有聲音與震動；記下一列節奏，餐點不用更正', async t => {
    await t.click('.eat-name', '芋頭粥'); await go(t); has(await t.text('.eat-big'), /^0:0\d$/); has(await t.text('.eat-what'), /吃一口/); await t.tick(3 * S); has(await t.text('.eat-what'), /慢慢嚼/); await t.tick(12 * S); has(await t.text('.eat-what'), /放下餐具，歇一下/); has(await t.text('.eat-nth'), /大約吃了 1 口/);
    await t.tick(6 * S); has(await t.text('.eat-what'), /吃一口/); has(await t.text('.eat-nth'), /大約吃了 1 口/); eq(await t.run(() => LIFE.sound.log), ['rest', 'go']); eq((await t.run(() => window.__buzz)).length, 2);
    await t.tick(18 * CYC); await t.btn('吃完了'); eq(t.fake.rows('meal_pace').length, 0, '還沒按記下就不寫'); has(await t.text('.eat-pct'), /19 口/); await t.btn('記下'); await t.tick(400);
    const p = t.fake.rows('meal_pace'), m = t.fake.rows('meals'); eq([p.length, m.length], [1, 1]); eq([p[0].meal_id, p[0].occurred_at === m[0].occurred_at, p[0].total_min, p[0].paused_min, p[0].planned_min, p[0].planned_end_at, p[0].bite_count, p[0].pause_count, p[0].is_ended_early, p[0].finished_pct, p[0].chew_sec, p[0].rest_sec], [m[0].id, true, 6.7, 0, 20, '', 19, 0, false, 100, 12, 6]);
    eq(Math.round((Date.parse(p[0].ended_at) - Date.parse(p[0].occurred_at)) / S / 6) / 10, 6.7); has(await t.text('#main'), /記好了[\s\S]*早餐，7 分鐘，19 口[\s\S]*回房間/); eq(await t.count('.pa-alt .b'), 0, '有熱量的不用再問'); await t.next(); has(await t.text('.eat-today'), /今天記了 1 餐，300 大卡/);
  }, { ...world(), get fake() { return world().fake; }, init: BUZZ });
  google('吃飯', '中途暫停兩次：時間與口數停住、不出聲；暫停次數與分鐘寫對', async t => {
    await go(t); await t.tick(60 * S); await t.btn('暫停'); const left = await t.text('.eat-big'), n = await t.run(() => LIFE.sound.log.length); has(await t.text('.eat-tap'), /暫停中/); await t.tick(3 * M); eq(await t.text('.eat-big'), left); has(await t.text('.eat-what'), /時間停著/); eq(await t.run(() => LIFE.sound.log.length), n);
    await t.tick(500); await t.btn('繼續吃'); await t.tick(60 * S); await t.btn('暫停'); await t.tick(60 * S); await t.btn('吃完了'); has(await t.text('#sub'), /暫停 2 次/); await t.btn('記下'); await t.tick(400);
    const p = t.fake.rows('meal_pace')[0]; eq([p.pause_count, p.paused_min, p.total_min, p.bite_count], [2, 4, 6, 6]);
  }, world());
  google('吃飯', '提早結束：一定要選吃了多少；餐點照比例更正，品項不動', async t => {
    await t.click('.eat-name', '芋頭粥'); await t.click('.eat-name', '蒸南瓜'); await go(t); await t.tick(2 * M); await t.early(); await t.btn('記下'); has(await t.text('#toast'), /先選吃了多少/); eq(t.fake.rows('meal_pace').length, 0); await t.btn('一半'); await t.page.locator('.pa-dish').press('ArrowUp'); await t.btn('記下'); await t.tick(400);
    const p = t.fake.rows('meal_pace')[0], m = t.fake.rows('meals'); eq([p.is_ended_early, p.finished_pct, p.meal_id], [true, 55, m[0].id]); eq(m.slice(1).map(r => [r.op, r.corrects_id, r.eaten_pct, r.energy_kcal, r.protein_g, r.title]), [['correct', m[0].id, 55, 214.5, 6.6, '芋頭粥、蒸南瓜']]); eq(t.fake.rows('meal_items').length, 2); eq(t.fake.calls.filter(c => /^寫/.test(c)), ['寫 meals', '寫 meal_items', '寫 meals', '寫 meal_pace']);
  }, world());
  google('吃飯', '按錯了：「還沒吃完，繼續」回去接著算；不要記就把餐點作廢', async t => {
    await go(t); await t.tick(30 * S); await t.btn('吃完了'); await t.tick(20 * S); await t.btn('還沒吃完，繼續'); await t.tick(600); has(await t.text('.eat-nth'), /大約吃了 2 口/); await t.btn('吃完了'); await t.btn('這一餐不記'); await t.btn('不要記', 'dialog'); await t.tick(400); eq(t.fake.rows('meals').map(r => r.op), ['create', 'void']); eq(t.fake.rows('meal_pace').length, 0); eq(await t.count('.eat-go'), 1);
  }, world());
  google('吃飯', '連點「吃第一口」：只有一餐，第二下不會按到用餐中的按鈕', async t => { await t.run(() => { const b = document.querySelector('.eat-go .b.p'); b.click(); b.click(); }); await t.tick(200); await t.run(() => { [...document.querySelectorAll('.eat-btns .b, .eat-tap')].forEach(b => b.click()); }); await t.tick(400); eq(t.fake.rows('meals').length, 1); eq(await t.count('.eat-run'), 1); eq(await t.count('.eat-run.stop'), 0); eq(await t.run(() => !!LIFE.eat.now.tap), false); }, world());

  // ---- 碼表 ----
  google('吃飯', '碼表：從 0:00 往上走；超過預計只用小字說多幾分鐘，不響、不震動、不變色、不自己結束', async t => {
    await t.time(); for (let i = 0; i < 3; i++) await t.click('[aria-label="少 5 分鐘"]'); await t.shut(); await go(t); const look = () => t.run(() => { const c = s => getComputedStyle(document.querySelector(s)); return [document.querySelector('.eat-run').className, c('.eat-big').color, c('.eat-due').color, c('.eat-what').color, c('.eat-run').animationName, c('.eat-big').animationName]; });
    has(await t.text('.eat-due'), /^預計 5 分鐘$/); const was = await look(); await t.tick(4 * M); has(await t.text('.eat-big'), /^4:0\d$/); await t.tick(90 * S); has(await t.text('.eat-due'), /^預計 5 分鐘$/, '不到一分鐘不說'); await t.tick(4 * M); has(await t.text('.eat-big'), /^9:3\d$/); has(await t.text('.eat-due'), /^比預計多 4 分鐘$/); eq(await look(), was);
    eq(await t.run(() => [LIFE.sound.log, window.__buzz]), [[], []]); eq(await t.count('.eat-run'), 1); await t.tick(40 * M); eq(await t.count('.eat-run'), 1, '開著就不會自己結束'); await t.btn('吃完了'); await t.btn('改時刻'); has(await t.text('dialog'), /比預計多 45 分鐘/);
  }, { ...world({ cfg: { 'pace.sound_enabled': null, 'pace.vibration_enabled': null } }), get fake() { return world({ cfg: { 'pace.sound_enabled': null, 'pace.vibration_enabled': null } }).fake; }, init: BUZZ });
  google('吃飯', '整個流程沒有催人的字：剩、還有幾、夠不夠、來得及、超過預計、快', async t => {
    const no = async n => hasNot(await t.run(() => document.getElementById('main').innerText + document.getElementById('live').innerText), /還剩|還有 ?\d|不夠|夠不夠|來得及|超過預計|時間到|照目前|照這樣|趕快|倒數|晚 ?\d/, n);
    await no('選餐'); await t.click('.eat-name', '芋頭粥'); await t.time(); await no('多久'); await t.shut(); await go(t); await no('用餐中'); await t.btn('房間', 'nav'); await t.tick(300); await no('桌邊'); await t.run(() => LIFE.go('log')); await t.tick(300); has(await t.text('#live'), /剛開始/); await t.tick(25 * M); has(await t.text('#live'), /吃了 25 分鐘/); hasNot(await t.text('#live'), /剩|到了/); await t.click('.lv'); await t.tick(600); await no('超過以後'); await t.btn('暫停'); await no('暫停'); await t.tick(600); await t.btn('吃完了'); await no('收尾');
  }, world());
  google('吃飯', '嚼和歇不顯示秒數：圓慢慢變大變小，一段多久走多久；暫停就停住', async t => {
    await go(t); await t.tick(3 * S); const o = () => t.run(() => { const s = document.querySelector('.eat-orb').style; return [s.scale, parseInt((s.transition.match(/[\d.]+(?=m?s)/) || [0])[0] * (/ms/.test(s.transition) ? 1 : 1000))]; }); let [k, ms] = await o(); eq(k, '1'); assert.ok(ms > 11000 && ms <= 12000, String(ms)); hasNot(await t.text('.eat-bite'), /秒|\d/); await t.tick(12 * S); [k, ms] = await o(); eq(k, '0.72'); assert.ok(ms > 5000 && ms <= 6000, String(ms)); await t.btn('暫停'); eq((await o())[1], 0); eq(await t.count('.dial'), 0);
  }, world());
  google('吃飯', '選到一半：還沒按「吃第一口」就不計時、不寫；重載還在，選的都留著、還能改', async (t, D) => {
    await t.click('.eat-name', '芋頭粥'); has(await t.text('.pg-eat'), /芋頭粥[\s\S]*大概吃多久[\s\S]*按了才開始計時/); await t.time(); await t.click('[aria-label="多 5 分鐘"]'); await t.shut(); await t.tick(5 * M); eq([t.fake.rows('meals').length, await t.count('#live .lv')], [0, 0]); await t.page.close(); const u = await reopen(D); has(await u.text('.eat-long'), /25 分鐘/);
    eq(await u.count('.eat-name[aria-pressed=true]'), 1); await u.click('.eat-name', '蒸南瓜'); await go(u); has(await u.text('.eat-big'), /^0:0\d$/); eq(u.fake.rows('meals').map(r => r.title), ['芋頭粥、蒸南瓜']); has(await u.text('.eat-due'), /預計 25 分鐘/); eq(await u.run(() => LIFE.keep('eat-pick')), null);
  }, world());
  const paces = n => ({ meal_pace: Array.from({ length: n }, (_, i) => rawRow('meal_pace', 'p' + i, `2026-03-0${i + 1}T12:10:00+08:00`, { meal_id: 'x' + i, ended_at: `2026-03-0${i + 1}T12:40:00+08:00`, total_min: 30, bite_count: 38 + i * 2, pause_count: 0, is_ended_early: false, finished_pct: 100 })) });
  google('吃飯', '吃過三餐以上，附一句平常幾口', async t => { await t.time(); has(await t.text('.eat-hint'), /最近 3 餐平均 40 口/); }, world(paces(3)));

  // ---- 聲音、螢幕 ----
  google('吃飯', '這一餐不出聲：震動照舊；螢幕不能保持亮著時說明', async t => {
    await go(t); has(await t.text('.eat-note'), /不能讓螢幕保持亮著/); await t.hush(); await t.tick(40 * S); eq(await t.run(() => LIFE.sound.log), []); assert.ok((await t.run(() => window.__buzz)).length >= 3); await t.hush(); await t.tick(21 * S); assert.ok(await t.run(() => LIFE.sound.log.length)); eq(t.fake.rows('settings').length, 9);
  }, { ...world(), get fake() { return world().fake; }, init: `(${BUZZ})();delete Navigator.prototype.wakeLock;` });
  google('吃飯', '螢幕保持亮著：開始時要、暫停時留著、記下後放掉', async t => {
    await go(t); eq(await t.run(() => window.__lock), 1); eq(await t.count('.eat-note'), 0); await t.btn('吃完了'); eq(await t.run(() => window.__lock), 0); await t.btn('還沒吃完，繼續'); await t.tick(600); eq(await t.run(() => window.__lock), 1); await t.btn('吃完了'); await t.btn('記下'); await t.tick(300); eq(await t.run(() => window.__lock), 0);
  }, { ...world(), get fake() { return world().fake; }, init: () => { window.__lock = 0; Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get() { return { request: async () => { window.__lock = 1; return { release: async () => { window.__lock = 0; } }; } }; } }); } });

  // ---- 離開、回來、斷線 ----
  google('吃飯', '鎖屏或放到背景五分鐘：時間與口數都準，回來不補響', async (t, D) => { await go(t); await long(D, t, 5 * M); has(await t.text('.eat-big'), /^5:0\d$/); has(await t.text('.eat-nth'), /大約吃了 14 口/); assert.ok(await t.run(() => LIFE.sound.log.length) <= 1); }, world());
  google('吃飯', '吃到一半關掉分頁再開：接著吃，暫停還在；在別頁有一條可以點回來', async (t, D) => {
    await t.click('.eat-name', '芋頭粥'); await go(t); await t.tick(2 * M); await t.btn('暫停'); await t.tick(M); await t.page.close(); await D.ctx.clock.fastForward(M);
    const u = await reopen(D); has(await u.text('#main .pa-top'), /芋頭粥/); has(await u.text('.eat-tap'), /暫停中/); has(await u.text('.eat-big'), /^2:0\d$/); await u.tick(500); await u.btn('繼續吃'); await u.btn('房間', 'nav'); await u.tick(300); eq(await u.text('#live'), '', '桌邊的按鈕說了，上面不重複'); await u.run(() => LIFE.go('log')); await u.tick(300); has(await u.text('#live'), /正在吃飯，吃了 2 分鐘/); await u.page.reload(); await u.inside(); has(await u.text('#live'), /正在吃飯/);
    await u.click('.lv'); await u.tick(600); await u.btn('吃完了'); await u.page.reload(); await u.inside(); eq(await u.count('.eat-end'), 1); await u.btn('記下'); await u.tick(400); eq(u.fake.rows('meals').length, 1); eq(u.fake.rows('meal_pace').map(p => [p.pause_count, p.finished_pct]), [[1, 100]]);
  }, world());
  google('吃飯', '忘了按結束、三小時後才回來：先停在收尾，用預計的時刻，不把三小時算進去；時刻可以改', async (t, D) => {
    await go(t); await t.tick(M); await t.page.close(); await D.ctx.clock.fastForward(180 * M); const u = await reopen(D); has(await u.text('.eat-end'), /那時候沒有按結束，先記到 10:25/); has(await u.text('.eat-span'), /10:05 到 10:25/); await u.btn('改時刻'); await u.fill('幾點吃完', '23:55'); await u.btn('改好了'); has(await u.text('#toast'), /還沒到/); await u.fill('幾點吃完', '10:20'); await u.btn('改好了'); has(await u.text('.eat-span'), /10:05 到 10:20/);
    await u.btn('記下'); has(await u.text('#toast'), /先選吃了多少/); await u.btn('全部'); await u.btn('記下'); await u.tick(400); const p = u.fake.rows('meal_pace')[0]; eq([p.ended_at, Math.round(p.total_min), p.bite_count], ['2026-03-11T10:20:00+08:00', 15, 43]);
  }, world());
  google('吃飯', '沒網路時吃完：先存這台、說還沒送出，恢復後補送，餐點和節奏都只有一列', async (t, D) => {
    await t.click('.eat-name', '芋頭粥'); t.fake.mode = 'offline'; await go(t); await t.tick(2 * M); await t.early(); await t.btn('一半'); await t.btn('記下'); await t.tick(3 * S); eq(t.fake.rows('meals').length, 0); has(await t.text('#pill'), /4 筆還沒送出/); await t.page.close();
    t.fake.mode = 'lost'; const u = await reopen(D); t.fake.mode = ''; await u.tick(70 * S); eq((await u.status()).pending, 0); const m = u.fake.rows('meals'), p = u.fake.rows('meal_pace'), i = u.fake.rows('meal_items'); eq([m.map(r => r.op), i.length, p.length], [['create', 'correct'], 1, 1]); eq([p[0].meal_id, i[0].meal_id, m[1].corrects_id, m[1].energy_kcal], [m[0].id, m[0].id, m[0].id, 150]); await u.run(() => LIFE.go('eat')); await u.tick(300); has(await u.text('.eat-today'), /150 大卡/);
  }, world());
  google('吃飯', '兩個分頁都開著：一邊記下，另一邊跟著結束，不會記兩次', async (t, D) => { await go(t); const u = await reopen(D); eq(await u.count('.eat-run'), 1); await t.btn('吃完了'); await u.tick(200); eq(await u.count('.eat-end'), 1); await t.btn('記下'); await t.tick(300); await u.tick(300); eq([await t.count('.eat-done'), await u.count('.eat-go')], [1, 1]); eq(t.fake.rows('meal_pace').length, 1); }, world());
  google('吃飯', '兩個分頁同一瞬間都按「記下」：只寫一列，兩邊都結束', async (t, D) => {
    await t.click('.eat-name', '芋頭粥'); await go(t); const u = await reopen(D); await t.early(); await t.btn('一半'); await u.tick(300); eq(await u.count('.eat-end'), 1); await Promise.all([t, u].map(x => x.run(() => { LIFE.eat.finish(); }))); await t.tick(600); await u.tick(600);
    eq(t.fake.rows('meal_pace').length, 1); eq(t.fake.rows('meals').map(r => r.op), ['create', 'correct']); eq([await t.count('.eat-run, .eat-end'), await u.count('.eat-run, .eat-end')], [0, 0]);
  }, world());
  google('吃飯', '吃到一半，餐點那一列被作廢了：記下時補寫一列，節奏連到新的', async t => { await t.click('.eat-name', '芋頭粥'); await go(t); await t.run(() => { LIFE.store.correct('meals', LIFE.eat.now.mealId, { void: true }); }); await t.tick(M); await t.btn('吃完了'); await t.btn('記下'); await t.tick(400); const m = t.fake.rows('meals'); eq(m.map(r => r.op), ['create', 'void', 'create']); eq(t.fake.rows('meal_pace')[0].meal_id, m[2].id); eq(m[2].energy_kcal, 300); }, world());

  // ---- 版面 ----
  for (const size of Object.keys(SIZES)) demo('版面', `吃飯節奏 ${size}：用餐中的訊息不蓋住任何按鈕`, async t => {
    const clear = async () => eq(await t.run(() => { const a = document.getElementById('toast').getBoundingClientRect(); return [a.height > 0, [...document.querySelectorAll('#main button')].filter(b => { const r = b.getBoundingClientRect(); return r.left < a.right && a.left < r.right && r.top < a.bottom && a.top < r.bottom; }).map(b => b.textContent || b.title)]; }), [true, []]);
    if (size === 'phone') await t.page.setViewportSize({ width: 384, height: 690 }); await go(t); await t.hush(); await clear(); if (process.env.SHOT) await t.shot(`/home/claude/run/shots/step3/${size}-light-23靜音的訊息.png`); await t.early(); await t.btn('記下'); await clear();
  }, { size, at: 'eat' });
  for (const size of Object.keys(SIZES)) for (const scheme of ['light', 'dark']) demo('版面', `吃飯節奏 ${size}、${scheme}：每個畫面不超出、一頁看完`, async t => {
    const see = async (n, list) => { await t.run(() => document.getElementById('main').getAnimations().forEach(a => a.finish())); /* 紙升上來的那一下先走完 */ await t.fits(n); await t.noScroll(list); eq(await t.run(() => [...document.querySelectorAll('.pa-go, .eat-btns .b')].filter(b => b.getBoundingClientRect().bottom > innerHeight).length), 0, n + '：按鈕不用捲就看得到'); }, shut = () => t.click('dialog [aria-label="關閉"]'), small = async () => eq(await t.run(() => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 36 || r.width < 36); }).map(b => b.textContent)), []);
    await see('開吃前', true); await small(); await t.click('.eat-today'); await t.fits('今天已記的'); await shut(); await t.click('.eat-name', '番茄麵'); await t.click('.eat-name', '雞胸沙拉'); await t.click('[aria-label="增加番茄麵的份量"]'); eq(await t.count('.eat-warn'), 1); await see('提醒', true); await t.btn('加一道'); await t.fits('手填'); await shut(); await t.click('.eat-tidy'); await t.fits('整理清單'); await shut(); await t.time(); await t.fits('多久'); await small(); await t.btn('到幾點'); await t.fits('到幾點'); await t.btn('幾分鐘', '.eat-time'); await t.btn('節奏設定'); await t.fits('設定'); await shut();
    await go(t); await see('用餐中'); await small(); await t.other(); await t.fits('其他'); await shut(); await t.btn('暫停'); await see('暫停'); await t.tick(600); await t.early(); await see('收尾'); await small(); await t.btn('改時刻'); await t.fits('改時刻'); await shut(); await t.btn('全部'); await t.btn('記下'); await t.tick(500); await see('記好了'); await small();
  }, { size, scheme, at: 'eat' });
  demo('版面', '吃飯節奏：矮一點的手機（瀏覽器有網址列）用餐中還是一頁看完', async t => { await t.page.setViewportSize({ width: 384, height: 690 }); await t.tick(200); await t.noScroll(true); await go(t); await t.noScroll(); await t.fits('用餐中'); await t.btn('吃完了'); await t.noScroll(); }, { at: 'eat' });
};
