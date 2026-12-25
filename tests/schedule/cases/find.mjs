// 找事件面板的「按週／按專案」切換
import { allDay } from '../fixtures.mjs';
export default (row, { assert, CAL }) => {
  const P = '[data-fby="p"]', W = '[data-fby="w"]', PROJ = '[data-fpj="p:測試專案"]';
  // 第 7 到第 60 天再加幾件：另一個專案、已有任務的下一件、自建、舊對話、格式異常
  const open = async u => {
    u.fake.db[CAL.ctx].push(allDay('x1', 12, '甲案｜3 執行｜驗收', '① 公司專案｜甲案\n② 驗收'), allDay('x2', 20, '年度盤點', '自己記的'), allDay('x3', 15, '以前談的事', '來源對話：某一串'), allDay('x4', 30, '乙案簡報', '① 測試專案｜乙案\n② 做簡報'));
    u.fake.db[CAL.personal].push(allDay('x5', 25, '寫錯專案名', '① 沒有這個專案｜庚案\n② 看看'));
    await u.click('#btn-rescan'); await u.click('#btn-find');
  };
  const rows = u => u.page.evaluate(() => [...document.querySelectorAll('#find [data-fpj]')].map(b => b.innerText.replace(/[▸▾]/g, '').replace(/\s+/g, ' ').trim()));
  const res = u => u.page.evaluate(() => document.getElementById('find-res').innerHTML);
  const pressed = (u, s) => u.page.getAttribute(s, 'aria-pressed');
  const wide = u => u.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  row('找事件', '預設按週：依週列第 7–60 天，另寫 7 天內有幾件', async u => {
    await open(u); assert.equal(await pressed(u, W), 'true'); assert.equal(await pressed(u, P), 'false');
    const t = await u.text('#find-res'); assert.match(t, /7 天內另有 \d+ 件、逾期 2 件/); assert.match(t, /03\/23–03\/29/); assert.match(t, /年度盤點/); assert.doesNotMatch(t, /品牌簡報/); assert.equal(await u.count('[data-fpj]'), 0);
  });
  row('找事件', '按專案：一個專案一行，件數多的在前，寫出逾期幾件', async u => {
    await open(u); await u.click(P); assert.equal(await pressed(u, P), 'true'); assert.equal(await pressed(u, W), 'false');
    const r = await rows(u), n = r.map(x => +x.match(/(\d+) 件/)[1]);
    assert.equal(r[0], '測試專案 11 件，逾期 1 件'); assert.ok(r.includes('公司專案 1 件'), r.join('／'));
    assert.deepEqual(n, [...n].sort((a, b) => b - a)); assert.equal(await u.text('#find-cs'), n.reduce((a, b) => a + b, 0) + ' 件');
    const one = await u.page.evaluate(() => { const L = [...document.querySelectorAll('#find [data-fpj]')].filter(b => / 1 件|^1 件/.test(b.lastElementChild.textContent) && !/逾期/.test(b.textContent)).map(b => b.children[1].textContent); return [L, [...L].sort((a, b) => a.localeCompare(b))]; });
    assert.ok(one[0].length > 2); assert.deepEqual(one[0], one[1], '同件數沒有照名稱排');
    assert.equal(await u.count('#find .fd-r'), 0, '預設要收合'); assert.doesNotMatch(await u.text('#find-res'), /7 天內另有|再顯示/);
  });
  row('找事件', '按專案：自建事件與格式異常依日曆成組，舊對話事件合成一組', async u => {
    await open(u); await u.click(P); const r = await rows(u);
    assert.ok(r.includes('自建｜個人 4 件，逾期 1 件'), r.join('／')); assert.ok(r.includes('舊對話事件 1 件'), r.join('／')); assert.ok(!r.some(x => /沒有這個專案/.test(x)));
    await u.click('[data-fpj="c:個人"]'); assert.match(await u.text('#find-res'), /寫錯專案名/); assert.match(await u.text('#find-res'), /繳電話費/);
  });
  row('找事件', '按專案：展開後依任務分組、列出全部，可改日期，再點收合', async u => {
    await open(u); await u.click(P); await u.page.focus(PROJ); await u.page.keyboard.press('Enter'); await u.after();
    assert.equal(await u.page.getAttribute(PROJ, 'aria-expanded'), 'true'); assert.equal(await u.count('#find .fd-r'), 11);
    const g = await u.page.evaluate(() => [...document.querySelectorAll('#find .fd-gh')].map(x => x.textContent)); assert.deepEqual(g, ['乙案｜5 件（03/09–04/10）', '甲案｜2 件（03/11）']); assert.equal(await u.count('#find .fd-in'), 7);
    await u.page.click('.fd-r[data-fx="x4"] .fd-ttl'); await u.after(); assert.equal(await u.count('#find .fd-ex'), 1); assert.match(await u.text('#find .fd-ex'), /歸屬：乙案/);
    await u.page.focus(PROJ); await u.page.keyboard.press('Enter'); await u.after(); assert.equal(await u.page.getAttribute(PROJ, 'aria-expanded'), 'false'); assert.equal(await u.count('#find .fd-r'), 0);
    assert.equal(await u.page.evaluate(() => document.activeElement.dataset.fpj), 'p:測試專案', '收合後焦點要留在同一行');
    await u.click(PROJ); await u.set('[data-fmove="x4"]', '2026-03-13'); assert.equal(u.ev('x4').start.date, '2026-03-13');
  });
  row('找事件', '按專案：日曆與類型篩選照常套用', async u => {
    await open(u); await u.click(P); await u.set('[data-ff="c"]', '個人'); assert.deepEqual(await rows(u), ['自建｜個人 4 件，逾期 1 件', '測試專案 2 件']);
    await u.set('[data-ff="t"]', '格式異常'); assert.deepEqual(await rows(u), ['自建｜個人 1 件']);
    await u.set('[data-ff="c"]', ''); await u.set('[data-ff="t"]', '舊對話事件'); assert.deepEqual(await rows(u), ['舊對話事件 1 件']);
  });
  row('找事件', '打字時：選按專案和選按週的結果相同，清空後回到原本的排法', async u => {
    await open(u); await u.type('#find-q', '案'); const a = await res(u); assert.match(a, /fd-gh/);
    await u.click(P); assert.equal(await res(u), a); assert.equal(await u.count('[data-fpj]'), 0);
    await u.type('#find-q', ''); assert.ok(await u.count('[data-fpj]') > 0);
  });
  row('找事件', '關掉面板後回到按週、專案回到收合', async u => {
    await open(u); await u.click(P); await u.click(PROJ); await u.click('#btn-find'); await u.click('#btn-find');
    assert.equal(await pressed(u, W), 'true'); assert.equal(await u.count('[data-fpj]'), 0); await u.click(P); assert.equal(await u.count('#find .fd-r'), 0);
    // 另一個關閉路徑（data-fclose）現在的畫面沒有鈕，補一顆來點
    await u.click(PROJ); await u.page.evaluate(() => { const b = document.createElement('button'); b.dataset.fclose = '1'; document.getElementById('find').append(b); }); await u.click('[data-fclose]');
    assert.equal(await u.page.evaluate(() => document.getElementById('find').hidden), true); await u.click('#btn-find'); assert.equal(await pressed(u, W), 'true'); await u.click(P); assert.equal(await u.count('#find .fd-r'), 0);
  });
  row('找事件', '按專案：遠期讀取失敗沿用原本的失敗畫面', async u => {
    const h = u.fake.handle; u.fake.handle = (m, url, b) => url.includes(encodeURIComponent(CAL.ctx)) && m === 'GET' ? { status: 403, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"error":{"message":"no"}}' } : h(m, url, b);
    await u.click('#btn-find'); await u.click(P); assert.match(await u.text('#find-res'), /讀取失敗/); assert.equal(await u.count('[data-fpj]'), 0);
    u.fake.handle = h; await u.click('[data-freload]'); assert.ok(await u.count('[data-fpj]') > 0, '再讀一次後要停在按專案');
  });
  row('找事件', '按專案：手機寬不會左右捲動', async u => {
    u.fake.db[CAL.ctx].push(allDay('x6', 10, '很長的標題'.repeat(12), '① 測試專案｜' + '很長的任務名'.repeat(10) + '\n② 看看')); await open(u);
    assert.ok(await wide(u)); await u.click(P); assert.ok(await wide(u)); await u.click(PROJ); assert.ok(await wide(u));
  }, { mobile: true });
};
