// 吃飯的紙頁：關掉與手勢、明暗跟著窗外、自己記口數、隔天才收尾的一餐、記好了之後補營養。品項與數字全部是編的。
import { rawRow, makeFakeLife } from './fake-sheets.mjs';
const S = 1000, M = 60 * S, at = '2026-03-10T09:00:00+08:00', URL0 = 'https://site.test/life/#eat';
const CFG = { 'pace.chew_sec': ['12', 'integer', 's'], 'pace.rest_sec': ['6', 'integer', 's'], 'pace.default_min': ['20', 'integer', 'min'] };
const world = (o = {}) => ({ at: 'eat', ...o, get fake() { return makeFakeLife({ seed: { settings: Object.entries(CFG).map(([k, v], i) => rawRow('settings', 's' + i, at, { setting_key: k, value_type: v[1], setting_value: v[0], unit: v[2], is_active: true, confirm_status: 'pending' })), foods: [rawRow('foods', 'f1', at, { food_code: 'f1', food_name: '芋頭粥', serving_desc: '一碗', energy_kcal: 300, protein_g: 10, is_active: true, confirm_status: 'confirmed' })], ...o.seed } }); } });
const reopen = async D => { const u = await D.tab(); await u.page.goto(URL0); await u.inside(); return u; }, theme = t => t.run(() => document.documentElement.dataset.theme);
const pull = (t, sel, dy) => t.run(([sel, dy]) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + 6, go = (k, dy) => { const o = new Touch({ identifier: 1, target: e, clientX: x, clientY: y + dy }); e.dispatchEvent(new TouchEvent(k, { bubbles: true, cancelable: true, touches: k === 'touchend' ? [] : [o], changedTouches: [o] })); }; go('touchstart', 0); for (let i = 1; i <= 6; i++) go('touchmove', dy * i / 6); go('touchend', dy); }, [sel, dy]);

export default ({ google, assert }) => {
  const eq = assert.deepEqual, has = assert.match, hasNot = assert.doesNotMatch, home = t => t.run(() => document.documentElement.dataset.at === 'home');

  google('紙頁', '叉叉、返回鍵、Esc、往下拉都回房間；拉一點點會彈回去；沒有選單列', async t => {
    await t.page.goto('https://site.test/life/'); await t.inside(); const open = async () => { await t.run(() => LIFE.go('eat')); await t.tick(300); eq(await home(t), false); }, back = async what => { await t.until(() => document.documentElement.dataset.at === 'home', what); await t.tick(200); };
    await open(); eq(await t.count('#nav'), 0); await t.click('.pa-x'); await back('叉叉'); await open(); await t.page.goBack(); await back('返回鍵'); await open(); await t.page.keyboard.press('Escape'); await back('Esc'); await open(); await pull(t, '.pa-ttl', 30); await t.tick(300); eq(await home(t), false, '拉一點點'); await pull(t, '.pa-ttl', 240); await back('往下拉');
    await open(); await t.time(); await t.page.keyboard.press('Escape'); await t.tick(200); eq([await home(t), await t.count('dialog')], [false, 0], '面板開著時 Esc 只關面板');
  }, world());
  google('紙頁', '在盤子上往下拖是選吃了多少，不會關掉這一頁', async t => { await t.btn('吃第一口'); await t.tick(M); await t.btn('吃完了'); await pull(t, '.pa-dish', 240); await t.tick(300); eq(await t.count('.eat-end'), 1); }, world());

  google('明暗', '跟著窗外，不看手機的深色模式；自己選了就照選的；天黑了會跟著暗', async (t, D) => {
    await t.page.emulateMedia({ colorScheme: 'dark' }); eq(await theme(t), 'light', '早上十點、手機是深色'); await t.run(() => LIFE.setTheme('dark')); eq(await theme(t), 'dark'); await t.run(() => LIFE.setTheme('')); eq(await theme(t), 'light');
    await D.ctx.clock.fastForward(7 * 60 * M); await t.tick(31 * S); eq(await theme(t), 'light', '傍晚五點還是淺的'); await D.ctx.clock.fastForward(3 * 60 * M); await t.tick(31 * S); eq(await theme(t), 'dark', '晚上八點'); eq(await t.run(() => [0, 5, 6, 15, 16, 18, 19, 23].map(h => LIFE.outside(LIFE.at('2026-03-11', h + ':00')))), [2, 2, 0, 0, 1, 1, 2, 2], '和房間的時段一樣');
  }, world());

  google('記一口', '沒按過就照節奏估；按了以後只算按的，停著等下一口；退一口、改回自動都可以', async t => {
    await t.btn('吃第一口'); await t.tick(2 * 21 * S + 5 * S); has(await t.text('.eat-nth'), /大約吃了 2 口/); await t.click('.eat-tap'); has(await t.text('.eat-nth'), /^3 口$/, '正在吃的這一口算進去'); has(await t.text('.eat-what'), /吃一口/); await t.tick(3 * M); has(await t.text('.eat-nth'), /^3 口$/, '不按就不加'); has(await t.text('.eat-what'), /慢慢來/);
    await t.click('.eat-tap'); await t.run(() => document.querySelector('.eat-tap').click()); has(await t.text('.eat-nth'), /^4 口$/, '手指彈兩下只算一口'); await t.tick(S); await t.click('.eat-tap'); await t.other('退一口'); has(await t.text('.eat-nth'), /^4 口$/); await t.page.reload(); await t.inside(); has(await t.text('.eat-nth'), /^4 口$/, '重載還在');
    await t.tick(600); await t.btn('暫停'); await t.tick(600); await t.click('.eat-tap'); eq(await t.count('.eat-run.stop'), 0, '暫停時點盤子是繼續'); has(await t.text('.eat-nth'), /^4 口$/); await t.tick(600); await t.btn('吃完了'); await t.btn('記下'); await t.tick(400); eq(t.fake.rows('meal_pace')[0].bite_count, 4); await t.next(); await t.btn('吃第一口'); await t.tick(M); await t.click('.eat-tap'); await t.other('改回自動數口數'); has(await t.text('.eat-nth'), /大約吃了/);
  }, world());
  google('記一口', '照順序吃時自己按：這一樣的口數滿了，下一口算下一樣；跳去別樣也對', async t => {
    await t.run(() => { const s = { mealId: LIFE.store.add('meals', { title: '編的一餐', meal_type: 'lunch', eaten_pct: 100 }).id, own: true, title: '編的一餐', type: 'lunch', items: [], start: Date.now(), plan: 20, until: null, chew: 12, rest: 6, pauses: [], was: null, quiet: true, seen: Date.now(), calm: 1, end: null, pct: null, late: [], jumps: [], cut: null, spent: null, segs: [{ name: '青菜', bites: 2, chew: 12, lvl: null }, { name: '豆腐', bites: 2, chew: 12, lvl: null }, { name: '飯', bites: 3, chew: 12, lvl: null }] }; LIFE.eat.set(s); LIFE.eat.wakeUp(); LIFE.refresh(); }); await t.tick(600);
    const bite = async n => { for (let i = 0; i < n; i++) { await t.click('.eat-tap'); await t.tick(4 * S); } }; await bite(2); has(await t.text('.eat-now'), /^青菜/); await bite(1); has(await t.text('.eat-now'), /^豆腐/); has(await t.text('.eat-nth'), /^3 口$/); await t.btn('換下一樣'); has(await t.text('.eat-now'), /^飯/); await bite(3); await t.tick(20 * S); has(await t.text('.eat-now'), /排好的都輪過一遍了/); await bite(1); await t.btn('吃完了'); await t.btn('記下'); await t.tick(400); eq(t.fake.rows('meal_pace')[0].bite_count, 7);
  }, world());

  google('隔天', '昨天的午餐今天才收尾：標題與日期寫清楚，房間的提醒也是；記下的日期是吃的那天，不問還沒吃完', async (t, D) => {
    await t.btn('吃第一口'); await t.tick(13 * M); await t.btn('吃完了'); await t.btn('房間', 'nav'); await t.tick(300); has(await t.text('.h-main'), /接著記這一餐[\s\S]*午餐/); eq(await t.text('#live'), '', '桌邊的按鈕說了，上面不重複'); await t.run(() => LIFE.go('log')); await t.tick(300); has(await t.text('#live'), /^午餐還沒記下/, '別的頁還看得到'); await t.page.close(); await D.ctx.clock.fastForward(23 * 60 * M); const u = await D.tab(); await u.page.goto('https://site.test/life/#log'); await u.inside(); await u.tick(300); has(await u.text('#live'), /昨天的午餐還沒記下/); await u.run(() => LIFE.go('home')); await u.tick(400); eq(await u.text('#live'), ''); has(await u.text('.h-main'), /接著記這一餐[\s\S]*昨天的午餐，12:20 開始/);
    await u.click('.h-main'); await u.until(() => location.hash === '#eat' && document.querySelector('.eat-end'), '收尾'); await u.tick(300); eq(await u.text('.pa-ttl'), '昨天的午餐'); has(await u.text('#sub'), /3\/10 週二 12:20 到 12:33，13 分鐘/); hasNot(await u.text('.pa-foot'), /還沒吃完/); eq(await u.count('.pa-alt .b'), 1);
    await u.click('.eat-ate'); await u.click('dialog .eat-name', '芋頭粥'); await u.btn('就這些'); await u.btn('一半'); await u.btn('記下'); await u.tick(500); has(await u.text('#main'), /記好了[\s\S]*昨天的午餐/); for (const k of ['meals', 'meal_items', 'meal_pace']) eq([...new Set(u.fake.rows(k).map(r => r.local_date))], ['2026-03-10'], k + ' 的日期'); const c = u.fake.rows('meals').pop(); eq([c.op, c.occurred_at.slice(0, 16), c.title, c.energy_kcal], ['correct', '2026-03-10T12:20', '芋頭粥', 150]); await u.next(); has(await u.text('.eat-today'), /今天還沒有記任何一餐/);
  }, world({ now: '2026-03-10T12:20:00+08:00' }));
  google('隔天', '隔兩天寫月日；沒按結束的也一樣；十二小時以內還能繼續', async (t, D) => {
    await t.btn('吃第一口'); await t.tick(M); await t.page.close(); await D.ctx.clock.fastForward(3 * 60 * M); let u = await reopen(D); eq(await u.text('.pa-ttl'), '午餐'); has(await u.text('.pa-foot'), /還沒吃完，繼續/); await u.page.close(); await D.ctx.clock.fastForward(45 * 60 * M); u = await reopen(D); eq(await u.text('.pa-ttl'), '3/10 的午餐'); hasNot(await u.text('.pa-foot'), /還沒吃完/); await u.btn('全部'); await u.btn('記下'); await u.tick(400); eq(u.fake.rows('meal_pace').map(r => r.local_date), ['2026-03-10']);
  }, world({ now: '2026-03-10T12:20:00+08:00' }));

  google('記好了', '沒有熱量的一餐：接著請 AI 算，寫進同一餐；已經吃完的不再叫他開始吃', async t => {
    await t.btn('吃第一口'); await t.tick(5 * M); await t.btn('吃完了'); await t.btn('記下'); await t.tick(400); await t.btn('請 AI 算這一餐的營養'); has(await t.text('#main'), /補上營養/); await t.fill('這餐點了什麼', '乾拌麵一碗'); await t.btn('請 AI 算'); await t.tick(300); eq(t.fake.rows('meals').length, 1, '不會多記一餐'); hasNot(await t.text('.pa-foot'), /先吃|第一口/); await t.btn('先這樣'); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(300); await t.run(() => LIFE.go('eat')); await t.tick(300); eq(await t.count('.eat-go'), 1);
  }, world());
  google('記好了', '今天已記的裡可以補記以前吃的一餐', async t => { await t.click('.eat-today'); await t.btn('補記以前吃的一餐'); await t.tick(300); await t.fill('這餐點了什麼', '編的早餐'); await t.click('.eat-at'); await t.pick('哪一天', '昨天'); await t.fill('幾點開始吃', '08:00'); await t.btn('好', 'dialog'); await t.tick(200); await t.btn('記下'); await t.tick(400); eq(t.fake.rows('meals').map(r => [r.title, r.local_date]), [['編的早餐', '2026-03-10']]); }, world());
};
