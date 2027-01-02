// 人形圖與伸展示範的情境：點圖記身體感覺、強度滑桿、最近七天、人偶每個動作、換邊、暫停、完成畫面、鍵盤、減少動態。
import { SIZES } from './harness.mjs';
import { fresh, last, rawRow, settings } from './log-seed.mjs';
const T0 = '2026-02-01T09:00:00+08:00', enter = async (t, id) => { await t.click(`#main [data-entry=${id}]`); await t.tick(300); if (id === 'stretch' && await t.count('.log-rh-sum')) { await t.btn('起身動一動', 'dialog'); await t.tick(200); } };
const add = (key, vals, type = 'text') => vals.map((v, i) => rawRow('settings', `fig_${key}_${i}`, T0, { setting_key: key, option_code: v[0], value_type: type, setting_value: String(v[1]), unit: '', sort_order: i, is_active: true, confirm_status: 'pending' }, { source: 'claude' }));
const without = re => settings().filter(r => !re.test(JSON.stringify(r)));
/** 只有一個動作、sec 秒、示範用 motion */
const one = (motion, sec) => ({ settings: [...without(/stretch\.action/), ...add('stretch.action', [['m1', '動作甲']]), ...add('stretch.action_sec', [['m1', sec]], 'integer'), ...add('stretch.action_motion', [['m1', motion]])] });
const feel = (id, at, code, name, n, more = {}) => rawRow('body_feelings', id, at, { body_part_code: code, body_part: name, feeling_code: 'f1', feeling: '緊緊的', intensity: n, ...more });
const pressed = t => t.run(() => [...document.querySelectorAll('dialog [data-spot][aria-pressed=true]')].map(e => e.dataset.spot).filter((x, i, L) => L.indexOf(x) === i).sort());
const glow = t => t.run(() => Math.max(0, ...[...document.querySelectorAll('.fig-hot circle')].map(e => +e.getAttribute('r'))));
const shape = t => t.run(() => [...document.querySelectorAll('.fig-stage>.fig3-box>.fig-svg path')].map(e => e.getAttribute('d')).join());

export default ({ demo, google, assert }) => {
  for (const height of [844, 700]) google('人形圖', `最快路徑：點部位、點感覺、拖強度、記下，手機高 ${height} 不用捲`, async t => {
    await t.page.setViewportSize({ width: 384, height }); await enter(t, 'body'); await t.tick(600); await new Promise(r => setTimeout(r, 600)); /* 面板升起的動畫走真實時間 */
    const seen = await t.run(() => { const b = document.querySelector('dialog .sb').getBoundingClientRect(); return ['.fig-map', '.fig-at', '.fig-fes', '.fig-lv'].map(s => { const r = document.querySelector('dialog ' + s).getBoundingClientRect(); return r.height > 30 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }); }); assert.deepEqual(seen, [true, true, true, true]);
    const small = await t.run(() => [...document.querySelectorAll('dialog .fig-rail button, dialog .fig-fe, dialog .fig-rg input')].filter(e => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length); assert.equal(small, 0);
    await t.click('dialog [data-spot=r_calf]'); await t.tick(600); assert.deepEqual(await pressed(t), ['l_calf', 'r_calf']); assert.match(await t.text('.fig-at b'), /小腿/); await t.btn('悶悶的', 'dialog'); const weak = await glow(t);
    const box = await t.page.locator('dialog input[type=range]').boundingBox(), y = box.y + box.height / 2; await t.page.mouse.move(box.x + 18, y); await t.page.mouse.down(); await t.page.mouse.move(box.x + box.width * .5, y, { steps: 4 }); await t.tick(50); const mid = await glow(t); await t.page.mouse.move(box.x + box.width - 4, y, { steps: 4 }); await t.tick(50); await t.page.mouse.up();
    assert.ok(await glow(t) > mid && mid !== weak, '光圈要跟著強度變大'); assert.match(await t.text('.fig-lv output'), /10[\s\S]*非常強烈/); await t.btn('記下', 'dialog'); await t.tick(500);
    assert.deepEqual(last(t, 'body_feelings', ['body_part_code', 'body_part', 'feeling_code', 'feeling', 'intensity', 'note']), ['p2', '小腿', 'f2', '悶悶的', 10, '']);
  }, fresh());
  google('人形圖', '翻面、換近看範圍；設定裡沒有的地方也點得到，記名稱不記代號', async t => {
    await enter(t, 'body'); assert.equal(await t.run(() => document.querySelector('.fig-map').dataset.view), 'b'); await t.click('dialog .fig-turn'); await t.tick(700); assert.equal(await t.run(() => document.querySelector('.fig-map').dataset.view), 'f'); await t.click('dialog [data-area=leg]'); await t.tick(600);
    await t.click('dialog .fig-face:not([inert]) [data-spot=l_knee]'); assert.deepEqual(await pressed(t), ['l_knee']); assert.match(await t.text('.fig-at b'), /左膝蓋/); await t.btn('緊緊的', 'dialog'); await t.fill('強度', 3); await t.btn('記下', 'dialog'); await t.tick(500);
    assert.deepEqual(last(t, 'body_feelings', ['body_part_code', 'body_part', 'intensity']), ['', '左膝蓋', 3]);
  }, fresh());
  google('人形圖', '全身圖點一下：選最近的點，順便拉近', async t => {
    await enter(t, 'body'); await t.click('dialog [data-area=all]'); await t.tick(600); const p = await t.run(() => { const r = document.querySelector('.fig-face:not([inert]) [data-spot=r_calf] .fig-hit').getBoundingClientRect(); return [r.x + r.width / 2 + 7, r.y + r.height / 2 + 5]; }); await t.page.mouse.click(...p); await t.tick(600);
    assert.match(await t.text('.fig-at b'), /小腿/); assert.equal(await t.run(() => document.querySelector('.fig-map').dataset.area), 'leg');
  }, fresh());
  google('人形圖', '最近七天記過的淡淡顯示，點開看得到是哪幾筆；作廢的、更早的不算', async t => {
    await enter(t, 'body'); await t.tick(300); const past = await t.run(() => Object.fromEntries([...document.querySelectorAll('[data-past]')].map(e => [e.dataset.past, [+e.getAttribute('r'), +e.getAttribute('opacity')]]))); assert.deepEqual(Object.keys(past).sort(), ['l_calf', 'l_wrist', 'r_calf', 'r_shoulder_top', 'r_wrist']);
    assert.ok(past.l_calf[1] > past.l_wrist[1], '強的比較深'); assert.match(await t.text('.fig-hist'), /7 天 4 筆/); await t.click('dialog [data-spot=l_calf]'); assert.match(await t.text('.fig-hist'), /7 天 2 筆/); await t.click('.fig-hist'); assert.match(await t.text('dialog'), /小腿，最近 7 天[\s\S]*一共 2 筆[\s\S]*強度 9[\s\S]*強度 8/); await t.click('dialog .rw', '強度 9'); await t.tick(200); assert.equal(await t.count('dialog'), 1); assert.match(await t.text('dialog'), /Muse 記的/);
  }, fresh(() => ({ body_feelings: [feel('a', '2026-03-05T09:00:00+08:00', 'p2', '小腿', 8), feel('b', '2026-03-10T09:00:00+08:00', 'p2', '小腿', 9, {}), feel('c', '2026-03-09T09:00:00+08:00', 'p1', '手腕', 2), feel('d', '2026-03-08T09:00:00+08:00', '', '右肩膀上方', 5), feel('old', '2026-03-04T09:00:00+08:00', 'p1', '手腕', 9), feel('x', '2026-03-11T09:00:00+08:00', 'p1', '手腕', 9), { ...feel('y', '2026-03-11T09:00:00+08:00', '', '', ''), op: 'void', corrects_id: 'x' }].map(r => (r.id === 'b' ? { ...r, source: 'muse' } : r)) })));
  google('人形圖', '更正：同一張圖，原本的部位、感覺、強度都亮著；自己寫的部位用文字改', async t => {
    await t.click('.log-list .rw', '小腿'); await t.btn('更正', 'dialog'); await t.tick(400); assert.deepEqual(await pressed(t), ['l_calf', 'r_calf']); assert.equal(await t.run(() => document.querySelector('.fig-fe[aria-pressed=true]').innerText), '緊緊的'); assert.match(await t.text('.fig-lv output'), /6/); assert.ok(await glow(t) > 10);
    await t.click('dialog [data-area=up]'); await t.tick(500); await t.click('dialog .fig-face:not([inert]) [data-spot=l_wrist]'); await t.btn('存更正', 'dialog'); await t.tick(500); assert.deepEqual(last(t, 'body_feelings', ['op', 'corrects_id', 'occurred_at', 'body_part_code', 'body_part', 'feeling', 'intensity', 'note']), ['correct', 'k', '2026-03-11T09:00:00+08:00', 'p1', '手腕', '緊緊的', 6, '原備註']);
    await t.tick(4000); await t.click('.log-list .rw', '大拇指'); await t.btn('更正', 'dialog'); await t.tick(300); assert.equal(await t.count('.fig-map'), 0); await t.fill('自己寫部位', '小指'); await t.btn('存更正', 'dialog'); await t.tick(500); assert.deepEqual(last(t, 'body_feelings', ['corrects_id', 'body_part_code', 'body_part', 'intensity']), ['w', '', '小指', 4]);
  }, fresh(() => ({ body_feelings: [feel('k', '2026-03-11T09:00:00+08:00', 'p2', '小腿', 6, { note: '原備註' }), feel('w', '2026-03-11T09:30:00+08:00', '', '大拇指', 4)] })));
  google('人形圖', '設定還沒有位置：直接給文字選單，照樣記得到代號', async t => { await enter(t, 'body'); assert.equal(await t.count('.fig-map'), 0); await t.btn('手腕', 'dialog .fig-words'); await t.btn('緊緊的', 'dialog'); await t.fill('強度', 0); await t.btn('記下', 'dialog'); await t.tick(500); assert.deepEqual(last(t, 'body_feelings', ['body_part_code', 'body_part', 'intensity']), ['p1', '手腕', 0]); }, fresh({ settings: without(/part_spot/) }));
  google('人形圖', '用文字選與圖同步；只用鍵盤也記得完', async t => {
    await enter(t, 'body'); await t.btn('用文字選', 'dialog'); await t.btn('手腕', 'dialog .fig-words'); await t.btn('看圖選', 'dialog'); assert.deepEqual(await pressed(t), ['l_wrist', 'r_wrist']);
    const f = s => t.page.locator(s).first().focus(), key = k => t.page.keyboard.press(k); await f('dialog .fig-face:not([inert]) [data-spot=l_calf]'); await key('Enter'); assert.deepEqual(await pressed(t), ['l_calf', 'r_calf']); await f('dialog .fig-fe'); await key('Space'); await f('dialog input[type=range]'); await key('ArrowRight'); await key('ArrowRight'); assert.equal(await t.run(() => document.querySelector('input[type=range]').getAttribute('aria-valuetext')), '2，一點點'); await f('dialog .sf button'); await key('Enter'); await t.tick(500);
    assert.deepEqual(last(t, 'body_feelings', ['body_part_code', 'feeling_code', 'intensity']), ['p2', 'f1', 2]);
  }, fresh());
  google('人形圖', '記完可以復原，也可以接著伸展', async t => {
    const put = async () => { await enter(t, 'body'); await t.click('dialog [data-spot=l_calf]'); await t.btn('緊緊的', 'dialog'); await t.fill('強度', 5); await t.btn('記下', 'dialog'); await t.tick(300); };
    await put(); assert.equal(await t.count('#toast .fig-tiny'), 1); await t.btn('復原', '#toast'); await t.tick(400); assert.equal(last(t, 'body_feelings', ['op'])[0], 'void'); assert.equal(await t.count('#toast .fig-go'), 0); await put(); await t.btn('跟著放鬆一下', '#toast'); await t.tick(200); assert.equal(await t.count('#toast'), 0); assert.equal(await t.count('.fig-pc'), 2);
  }, fresh());
  demo('人形圖', '感覺的圖示：常見說法都認得，認不得用中性的', async t => { assert.deepEqual(await t.run(() => ['隱隱作痛', '緊', '卡', '酸', '麻', '刺', '抽痛', '痠', '悶悶的', '怪怪的'].map(LIFE.fig.feelKey)), ['dull', 'tight', 'stuck', 'sour', 'numb', 'prick', 'throb', 'ache', 'heavy', 'plain']); });
  demo('人形圖', '位置名：每個都在圖上；不寫左右就是兩邊；認不得就是沒有', async t => {
    const r = await t.run(() => { const F = LIFE.fig, B = F.AREAS; return { all: Object.keys(F.SPOTS).filter(k => F.spots(k).join() !== k), out: Object.entries(F.SPOTS).filter(([k, S]) => { const b = B[F.areaOf(k)]; return S.x < b[0] || S.x > b[0] + b[2] || S.y < b[1] || S.y > b[1] + b[3]; }).map(x => x[0]), two: F.spots('wrist'), none: [F.spots('nowhere'), F.spots(null), F.spots('l_')], left: Object.entries(F.SPOTS).filter(([k, S]) => (/^l_/.test(k) && S.x >= 120) || (/^r_/.test(k) && S.x <= 120)).length }; });
    assert.deepEqual(r, { all: [], out: [], two: ['l_wrist', 'r_wrist'], none: [[], [], []], left: 0 });
  });

  demo('示範', '圖庫每個動作：畫得出來、真的在動、頭尾接得起來、有做法；對不到的用站著呼吸', async t => {
    const bad = await t.run(() => { const F = LIFE.fig, out = []; Object.keys(F.MOVES).forEach(k => { const M = F.MOVES[k], v = F.show(k), snap = () => [...v.el.querySelectorAll('path')].map(e => (e.getAttribute('d') || '') + (e.parentNode.getAttribute('transform') || '')).join(); const S = [0, .2, .4, .6, .8, .9999].map(x => { v.draw(x * M.sec); return snap(); }); if (/NaN|undefined|Infinity/.test(S.join())) out.push(k + ' 有壞掉的座標'); if (new Set(S).size < 3) out.push(k + ' 沒有在動'); const a = M.P[0][1], b = M.P[M.P.length - 1][1]; if (Object.keys(a).some(x => Math.abs(a[x] - b[x]) > .01)) out.push(k + ' 頭尾接不起來'); if (k !== 'cheer' && !M.tip) out.push(k + ' 沒有做法'); if (M.P[M.P.length - 1][0] !== 1) out.push(k + ' 沒有走完一輪'); }); if (F.move('nope') !== F.MOVES.breathe) out.push('對不到的沒有換成站著呼吸'); return out; }); assert.deepEqual(bad, []);
  });
  google('示範', '要換邊的：做到一半左右對調、說換邊、出一聲', async t => {
    await enter(t, 'stretch'); await t.btn('跟著做', 'dialog'); await t.tick(2000); const f = () => t.run(() => document.querySelector('.fig-stage>.fig3-box>.fig-svg>g').getAttribute('transform')); assert.match(await t.text('.fig-tell'), /做到一半換邊[\s\S]*會痛就停/); assert.ok(!await f()); assert.match(await t.text('.fig-br'), /吐氣|吸氣/); await t.tick(6500); assert.match(await f(), /scale\(-1 1\)/); assert.match(await t.text('.fig-flip'), /換邊/); assert.match(await t.text('.fig-tell'), /換另一邊/); await t.tick(1800); assert.equal(await t.text('.fig-flip'), ''); assert.deepEqual(await t.run(() => LIFE.sound.log), ['go', 'soft']);
    await t.tick(7000); assert.match(await t.text('dialog'), /做完了/); assert.equal(t.fake.rows('stretches').length, 1);
  }, fresh(() => one('neck_side', 16)));
  google('示範', '暫停時人偶停住，繼續才動；關掉以後不再重畫', async t => {
    await enter(t, 'stretch'); await t.btn('跟著做', 'dialog'); await t.tick(1500); const a = await shape(t); await t.tick(700); assert.notEqual(await shape(t), a); await t.btn('暫停', 'dialog'); await t.tick(200); const b = await shape(t); await t.tick(3000); assert.equal(await shape(t), b); await t.btn('繼續', 'dialog'); await t.tick(900); assert.notEqual(await shape(t), b);
    await t.btn('結束', 'dialog'); await t.tick(3000); await t.run(() => { const o = window.requestAnimationFrame; window.__n = 0; window.requestAnimationFrame = f => { window.__n++; return o.call(window, f); }; }); await t.tick(1000); assert.equal(await t.run(() => window.__n), 0); assert.equal(t.fake.rows('stretches').length, 0);
  }, fresh(() => one('reach_up', 20)));
  google('示範', '選動作的小人圖卡：不選就不做；下一個有預覽；全部跳過就不記', async t => {
    await enter(t, 'stretch'); assert.equal(await t.count('.fig-pc .fig-svg'), 2); await t.click('.fig-pc', '踮腳尖'); assert.match(await t.text('.fig-sum'), /1 個動作，一共 0:06/); await t.click('.fig-pc', '轉手腕'); await t.btn('跟著做', 'dialog'); assert.match(await t.text('#toast'), /還沒選動作/); await t.click('.fig-pc', '踮腳尖'); await t.click('.fig-pc', '轉手腕'); await t.btn('跟著做', 'dialog'); await t.tick(300);
    assert.match(await t.text('.fig-next'), /下一個[\s\S]*轉手腕/); assert.equal(await t.count('.fig-next .fig-svg'), 1); await t.btn('跳過', 'dialog'); await t.tick(200); assert.match(await t.text('.fig-next'), /最後一個/); assert.doesNotMatch(await t.text('.fig-tell'), /會痛/); await t.btn('跳過', 'dialog'); await t.tick(400); assert.equal(await t.count('dialog'), 0); assert.match(await t.text('#toast'), /沒有記/); assert.equal(t.fake.rows('stretches').length, 0);
  }, fresh());
  google('示範', '連點「跟著做」：第二下不會跳過第一個動作', async t => {
    await enter(t, 'stretch'); await t.btn('跟著做', 'dialog'); await t.run(() => [...document.querySelectorAll('dialog .sf button')].find(b => b.textContent === '跳過').click()); await t.tick(400); assert.equal(await t.count('.fig-skip'), 0); await t.btn('跳過', 'dialog'); await t.tick(200); assert.equal(await t.count('.fig-skip'), 1);
  }, fresh());
  google('示範', '減少動態：人偶只換姿勢、不連續動', async t => {
    await t.page.emulateMedia({ reducedMotion: 'reduce' }); await enter(t, 'stretch'); await t.btn('跟著做', 'dialog'); const S = new Set(); for (let i = 0; i < 20; i++) { await t.tick(400); S.add(await shape(t)); } assert.ok(S.size >= 2 && S.size <= 4, '看到 ' + S.size + ' 種姿勢');
  }, fresh(() => one('reach_up', 16)));
  for (const size of Object.keys(SIZES)) for (const scheme of ['light', 'dark']) demo('版面', `人形圖與示範，${size}、${scheme}：不超出、示範中與完成不用捲`, async t => {
    const flat = what => t.run(() => { const e = document.querySelector('dialog .sb'); return e.scrollHeight - e.clientHeight; }).then(n => assert.ok(n <= 1, `${what}要捲 ${n}px`));
    await enter(t, 'body'); await t.tick(400); await flat('身體感覺'); for (const a of ['all', 'neck', 'up', 'leg']) { await t.click(`dialog [data-area=${a}]`); await t.fits('近看 ' + a); } await t.click('dialog .fig-turn'); await t.fits('翻面'); await t.btn('用文字選', 'dialog'); await t.fits('文字'); await t.page.keyboard.press('Escape'); await t.tick(200);
    await enter(t, 'stretch'); await flat('選動作'); await t.btn('跟著做', 'dialog'); await t.tick(600); await t.fits('示範'); await flat('示範'); await t.tick(36e3); assert.match(await t.text('dialog'), /做完了/); await t.fits('完成'); await flat('完成');
  }, { size, scheme });
};
