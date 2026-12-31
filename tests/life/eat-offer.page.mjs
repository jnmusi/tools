// 直接在對話裡叫 AI 改清單上的一道：每一種組合各走一次。組合與預期都從 cases() 來，同一張表也印成結果檔裡的表。數字全部是編的。
import { rawRow, makeFakeLife } from './fake-sheets.mjs';
import { device } from './harness.mjs';
import { mint } from '../../life/store.js';
const at = '2026-03-10T09:00:00+08:00', T0 = Date.parse('2026-03-10T09:30:00+08:00'), URL0 = 'https://site.test/life/#eat';
const OLD = { serving_desc: '一碗', energy_kcal: 300, protein_g: 10, fat_g: 5, carb_g: 53, fiber_g: 2, sodium_mg: 300, est_bite_count: 20, chew_level: 'soft', est_chew_sec: 9, note: '少鹽', place: '轉角麵舖', confidence: 'medium' };
const EST = { nutrition_basis: 'estimate', estimated_by: 'Claude' }, BLANK = { energy_kcal: null, protein_g: null, fat_g: null, carb_g: null, fiber_g: null, sodium_mg: null };
/* 原本是誰寫的：[來源, 編號怎麼來, 誰給的]。asked：從頁面問過、AI 寫回來了、還沒按「好」；清單上看到的（see）是頁面接回備註與名稱、被擋的數字算沒填的樣子 */
export const FROM = { 頁面: ['life_page', 'own', {}], 同家AI: ['claude', 'mint', EST], '同家AI（沒經過頁面）': ['claude', 'raw', EST], 別家AI: ['muse', 'mint', { ...EST, estimated_by: 'Muse' }], 包裝標示: ['life_page', 'own', { nutrition_basis: 'label' }], '問過、還沒按好': ['life_page', 'asked', EST, { ai: {}, see: { note: '少鹽；AI 說：油量沒把握' } }], '問過、數字被擋著': ['life_page', 'asked', EST, { ai: { energy_kcal: 9000 }, see: { ...BLANK, note: '少鹽；AI 說：油量沒把握' } }] };
/* Claude 直接附加了什麼。may：可不可以按「用新的」；got：採用以後會變的格子，其他都照舊；shown：提問要列的（沒寫就是 got） */
const ALL = { serving_desc: '一大碗', energy_kcal: 330, protein_g: 11, fat_g: 6, carb_g: 58, fiber_g: 3, sodium_mg: 320, est_bite_count: 24, chew_level: 'medium', est_chew_sec: 11, confidence: 'high' };
export const GIVE = {
  給全部: { row: ALL, may: true, got: ALL }, 只給部分: { row: { energy_kcal: 320 }, may: true, got: { energy_kcal: 320 } },
  有格子寫錯: { row: { energy_kcal: 320, protein_g: '12克', sodium_mg: -5, est_bite_count: '二十' }, may: true, got: { energy_kcal: 320 }, says: /寫錯的格子不換：[\s\S]*蛋白質：寫成「12克」/ },
  數字不合理: { row: { energy_kcal: 9000, protein_g: 11 }, may: false, got: { energy_kcal: 310, protein_g: 11 }, shown: { energy_kcal: 9000, protein_g: 11 }, says: /數字看起來不對[\s\S]*9000 大卡，多得不太對/ },
};
const LABEL = { serving_desc: ['份量', ''], energy_kcal: ['熱量', ' 大卡'], protein_g: ['蛋白質', ' 克'], fat_g: ['脂肪', ' 克'], carb_g: ['碳水', ' 克'], fiber_g: ['纖維', ' 克'], sodium_mg: ['鈉', ' 毫克'], est_bite_count: ['口數', ''], chew_level: ['難嚼', ''], est_chew_sec: ['每口嚼', ''], confidence: ['把握', ''] }, WORD = { soft: '軟', medium: '普通', high: '高' };
const say = (k, v) => v === null ? '沒填' : k === 'confidence' && v === 'medium' ? '中' : WORD[v] || (typeof v === 'number' ? v.toLocaleString('en-US') : v) + LABEL[k][1];
const lines = (base, to) => Object.keys(to).filter(k => base[k] !== to[k]).map(k => `${LABEL[k][0]} ${say(k, base[k])} → ${say(k, to[k])}`).sort();
export const ACT = ['用新的', '不要', '不理'], AGAIN = ['又改一次', '換一台'];
const SECOND = { energy_kcal: 350, protein_g: 12, fat_g: 6, carb_g: 62, fiber_g: 3, sodium_mg: 330 };
export const cases = () => Object.keys(FROM).flatMap(from => Object.keys(GIVE).flatMap(give => ACT.flatMap(act => AGAIN.map(again => {
  const G = GIVE[give], used = act === '用新的', kept = !used;
  return { from, give, act, again, press: used ? (G.may ? '用新的' : '沒有「用新的」，改按「我自己改」') : act === '不要' ? '不要' : '什麼都不按', value: kept ? '全部維持原本，不多寫一列' : G.may ? '換 ' + Object.keys(G.got).length + ' 格，其他照舊' : '存他改過的數字', then: again === '又改一次' ? '再問一次（只問最後一次的），沒按以前不變' : used ? '不再問，數字一樣' : '還是問，數字不變' };
}))));
const NUM = Object.keys(OLD).concat('food_name');

export default ({ row, browser, assert }) => {
  const eq = assert.deepEqual, has = assert.match, hasNot = assert.doesNotMatch, all = cases();
  for (const from of Object.keys(FROM)) for (const give of Object.keys(GIVE)) row('提問', `原本是${from}寫的、AI ${give}：用、不要、不理，又改一次、換一台都對`, async () => {
    const [source, kind, basis, asked] = FROM[from], G = GIVE[give], C = all.filter(c => c.from === from && c.give === give); eq(C.length, 6);
    const id = i => kind === 'mint' ? mint('foods', 'c' + i, T0 + i * 1000) : 'food_20260310_09300' + i + '_' + (kind === 'raw' ? 'rawrow0' : 'ownrow0') + i, name = i => '第' + i + '道 35元', seed = C.flatMap((c, i) => { const r = { food_code: 'c' + i, food_name: name(i), sort_order: i, is_active: true, confirm_status: 'confirmed', ...OLD, ...(asked ? {} : basis) }; return [rawRow('foods', id(i), at, r, { source })].concat(asked ? rawRow('foods', mint('foods', 'c' + i, T0 + i * 1000), at, { ...r, ...EST, food_name: '第' + i + '道', note: 'AI 說：油量沒把握', ...asked.ai }, { source: 'claude' }) : []); });
    const fake = makeFakeLife({ seed: { foods: seed } }), D = await device(browser, { fake }), t = await D.tab(); let n = 0, D2 = null; const direct = (i, o) => fake.put('foods', { id: `food_20260311_1100${String(++n).padStart(2, '0')}_direct${String(n).padStart(2, '0')}`, op: 'create', occurred_at: '2026-03-11T10:01:00+08:00', local_date: '2026-03-11', source: 'claude', written_at: '2026-03-11T10:01:00+08:00', food_code: 'c' + i, food_name: '第' + i + '道', is_active: true, confirm_status: 'pending', ...o });
    const now = (u, i) => u.run(async i => { const f = LIFE.eat.whole((await LIFE.store.read('foods', { fresh: true })).foods.find(x => x.food_code === 'c' + i)); return JSON.parse(JSON.stringify(f)); }, i), back = async u => { await u.tick(4000); await u.run(() => { window.dispatchEvent(new Event('focus')); }); await u.tick(500); }, pickOf = f => Object.fromEntries(NUM.map(k => [k, f[k]])), see = i => pickOf({ ...OLD, food_name: name(i), ...(asked || {}).see }), mineRows = () => fake.rows('foods').filter(r => r.source === 'life_page').length, asks = u => u.count('.eat-offer');
    try {
      await t.login('eat');
      for (const [i, c] of C.entries()) {
        const what = `${c.act}、${c.again}`, base = see(i), n0 = mineRows(); direct(i, G.row); await back(t); const q = await t.text('.eat-offer'); has(q, new RegExp(`第${i}道 35元：Claude 改了這道`), what); if (G.says) has(q, G.says, what);
        eq((await t.run(() => [...document.querySelectorAll('.eat-chg li')].map(e => e.textContent))).filter(x => !/^(數字來源|誰給的|估的日期)/.test(x)).sort(), lines(base, G.shown || G.got), what + '：會變的每一格都列、沒變的不列'); eq(pickOf(await now(t, i)), base, what + '：沒按以前不變'); eq(await t.count('.eat-offer button'), 2); eq(/用新的\n|用新的$/.test(q.replace('要用新的嗎', '')), G.may, '不合理就不給用新的');
        let want = base; if (c.act === '用新的') { if (G.may) await t.btn('用新的', '.eat-offer'); else { await t.btn('我自己改'); await t.btn('改好了'); await t.tick(300); has(await t.text('#toast'), /沒有改/); eq(pickOf(await now(t, i)), base, '沒改就按存，不採用'); await t.btn('我自己改'); await t.fill('熱量', 310); await t.btn('改好了'); } await t.tick(500); want = { ...base, ...G.got }; } else if (c.act === '不要') { await t.btn('不要', '.eat-offer'); await t.tick(500); }
        if (c.act !== '用新的') eq(mineRows(), n0, '不多寫一列'); let f = await now(t, i); eq(pickOf(f), want, what); if (c.act !== '不理') eq(await asks(t), 0, what + '：決定了就不再問'); if (c.act === '用新的' && G.may) eq([f.source, f.estimated_by, f.nutrition_basis], ['life_page', 'Claude', 'estimate']); if (c.act !== '用新的') eq([f.estimated_by, f.nutrition_basis], [basis.estimated_by || null, basis.nutrition_basis || null], '誰給的也照舊');
        if (c.again === '又改一次') { direct(i, SECOND); await back(t); eq(await asks(t), 1); has(await t.text('.eat-offer'), new RegExp(`熱量 ${say('energy_kcal', want.energy_kcal)} → 350 大卡`)); eq(pickOf(await now(t, i)), want, what); }
        else { D2 = D2 || await device(browser, { fake }); const u = await D2.tab(); await u.login('eat'); eq(await u.run(i => LIFE.eat.offers().some(o => o.old.food_code === 'c' + i), i), c.act !== '用新的', what); eq(pickOf(await now(u, i)), want, what); await u.page.close(); }
        if (await asks(t)) { await t.btn('不要', '.eat-offer'); await t.tick(500); await back(t); eq(await asks(t), 0); eq(pickOf(await now(t, i)), want); }
      }
      eq(fake.unknown, []); eq(D.errors, []);
    } finally { await D.ctx.close(); if (D2) await D2.ctx.close(); }
  });
};
