// 早晚復健的情境：假資料模式，動作與台詞全部是編的。2026-03-11 是週三（有徒手治療），早上 10:05。
export default ({ demo, assert }) => {
  const start = async t => { await t.click('#main [data-entry=stretch]'); await t.tick(400); }, D = 'dialog', rows = t => t.run(() => LIFE_DEMO.rows('stretches').filter(r => r.flow_code)), eff = t => t.run(async () => (await LIFE.store.read('stretches', { from: LIFE.date(), fresh: true })).stretches.filter(r => r.flow_code).map(r => ({ code: r.action_code, side: r.side, sec: r.duration_sec, feel: r.feel, pain: r.pain_after, sid: r.session_id, lv: r.readiness_level })));
  const said = t => t.run(() => LIFE.rehab.voice.log.join(' ')), begin = async t => { await t.btn('準備器材', D); await t.tick(200); await t.btn('齊了，開始', D); await t.tick(300); }, go = async t => { await t.btn('會了，開始', D); await t.btn('直接開始', D); await t.tick(200); };

  demo('早晚復健', '照常做完一套：每段一列、同一次同編號，收尾的分數記在最後一段', async t => {
    await start(t); assert.match(await t.text('.log-rh-sum'), /早上甲套[\s\S]*照常・4 段・約 4 分/); await begin(t); assert.match(await t.text(D), /抬手甲[\s\S]*0:30/);
    for (const [i, s] of [30, 30, 90, 60].entries()) { await go(t); await t.tick(s * 1000 + 600); assert.match(await t.text(D), /這一段做完了/); await t.btn(i < 3 ? '下一段' : '收尾', D); await t.tick(300); }
    assert.match(await t.text(D), /4 段都記下了/); await t.click(D + ' [aria-label="現在痛幾分"] button', '2'); await t.btn('存好，結束', D); await t.tick(500);
    const R = await eff(t); assert.deepEqual(R.map(r => [r.code, r.side, r.sec, r.lv]), [['m1', 'R', 30, 'normal'], ['m1', 'L', 30, 'normal'], ['m2', 'both', 90, 'normal'], ['m3', 'both', 60, 'normal']]); assert.equal(new Set(R.map(r => r.sid)).size, 1); assert.deepEqual(R.map(r => r.pain), [null, null, null, 2]);
  });
  demo('早晚復健', '級別：緊痛 4 分只做恢復、有症狀先休息不開始；治療有去最多只做恢復；換一套', async t => {
    await start(t); await t.click(D + ' [aria-label="肩頸緊痛 0 到 10"] button', '4'); assert.match(await t.text('.log-rh-sum'), /只做恢復・2 段[\s\S]*緊痛/); await t.click(D + ' [aria-label="肩頸緊痛 0 到 10"] button', '2'); await t.tick(50);
    await t.click(D + ' [aria-label="今天的徒手治療"] button', '有去'); assert.match(await t.text('.log-rh-sum'), /只做恢復[\s\S]*外部復健/); await t.click(D + ' [aria-label="今天的徒手治療"] button', '沒有'); await t.pick('做哪一套', '晚上乙套'); assert.match(await t.text('.log-rh-sum'), /晚上乙套[\s\S]*照常/);
    await t.btn('頭暈', D); assert.match(await t.text('.log-rh-sum'), /休息/); await t.btn('先休息，晚點再說', D); await t.tick(200); assert.equal(await t.count(D), 0); assert.equal((await rows(t)).length, 0);
  });
  demo('早晚復健', '徒手治療次數用完：存進設定、不再問有沒有去，下次打開還記得；按錯可以關回來', async t => {
    await start(t); assert.match(await t.text(D), /今天的徒手治療/); assert.doesNotMatch(await t.text(D), /頸部治療已經結束/); await t.click(D + ' .tg', '徒手治療次數已用完'); await t.tick(300); assert.doesNotMatch(await t.text(D), /今天的徒手治療/); assert.deepEqual(await t.run(() => LIFE_DEMO.rows('settings').filter(r => r.setting_key === 'rehab.manual_done').map(r => String(r.setting_value)).pop()), 'true');
    await t.click(D + ' button[aria-label="關閉"]'); await t.tick(300); await start(t); assert.doesNotMatch(await t.text(D), /今天的徒手治療/); await t.click(D + ' .tg', '徒手治療次數已用完'); await t.tick(300); assert.match(await t.text(D), /今天的徒手治療/); await t.fits('外部治療');
  });
  demo('早晚復健', '感受會改下一段的秒數，再下一段沒有調整就回到原本的；太難改做替代動作', async t => {
    await start(t); await begin(t); await go(t); await t.tick(31000); await t.click(D + ' [aria-label="這一段的感覺"] button', '會痛'); assert.match(await t.text('.log-rh-next'), /30 秒改成 15 秒/); await t.btn('下一段', D); await t.tick(200); assert.match(await t.text(D), /調整好了/); await t.btn('看下一個動作', D); await t.tick(200); assert.match(await t.text(D), /左邊[\s\S]*0:15/);
    await go(t); await t.tick(16000); await t.btn('下一段', D); await t.tick(200); assert.match(await t.text(D), /轉肩乙[\s\S]*1:30/); const R = await eff(t); assert.deepEqual(R.map(r => [r.sec, r.feel]), [[30, 'pain'], [15, null]]);
  });
  demo('早晚復健', '計時中的口令照秒數念；戴耳機用友善版；休息時不念、時間停住', async t => {
    await start(t); await t.click(D + ' .tg', '戴著耳機'); await begin(t); await t.tick(300); assert.match(await said(t), /sideRight2/); await go(t); await t.tick(12000); assert.match(await said(t), /cyA cyB cyA/);
    await t.btn('休息一下', D); const a = await t.text(D + ' .dial b'); await t.tick(8000); assert.equal(await t.text(D + ' .dial b'), a); await t.btn('繼續', D); await t.tick(20000); assert.match(await t.text(D), /這一段做完了/); assert.match(await said(t), /final10 segmentDone/);
  });
  demo('早晚復健', '中途離開：做完的都在，沒做完的不記；沒網路時先存這台，連上補送', async t => {
    await start(t); await t.run(() => { LIFE_DEMO.offline = false; }); await begin(t); await t.run(() => { LIFE_DEMO.offline = true; }); await go(t); await t.tick(31000); await t.btn('下一段', D); await t.tick(200); await go(t); await t.tick(5000); await t.click(D + ' button[aria-label="關閉"]'); await t.tick(500);
    assert.equal((await rows(t)).length, 0); assert.ok((await t.status()).pending >= 1); await t.run(() => { LIFE_DEMO.offline = false; window.dispatchEvent(new Event('online')); }); await t.tick(70000); assert.equal((await t.status()).pending, 0); assert.deepEqual((await eff(t)).map(r => r.code + r.side), ['m1R']);
  });
  demo('早晚復健', '影片：按了才連出去，只放要看的那一段；看的時候計時停住', async t => {
    await start(t); await begin(t); assert.equal(await t.count('iframe'), 0); await go(t); await t.tick(3000); const a = await t.text(D + ' .dial b'); await t.btn('看影片', D); await t.tick(3000); const u = await t.run(() => document.querySelector('iframe').src); assert.match(u, /^https:\/\/www\.youtube-nocookie\.com\/embed\/demo-video\?.*start=12&end=34$/);
    await t.page.keyboard.press('Escape'); await t.tick(100); assert.equal(await t.text(D + ' .dial b'), a);
  });
  for (const size of ['phone', 'tablet', 'desktop']) demo('版面', `早晚復健 ${size}：每一頁左右不超出，做的時候不用捲`, async t => {
    const flat = async w => { await t.fits(w); const x = await t.run(() => { const b = document.querySelector('dialog .sb'); return b.scrollHeight - b.clientHeight; }); assert.ok(x <= 1, w + '要捲 ' + x); };
    await start(t); await t.fits('今天的狀況'); await t.btn('準備器材', D); await t.tick(200); await flat('器材'); await t.btn('齊了，開始', D); await t.tick(300); await flat('學動作'); await t.btn('會了，開始', D); await t.tick(200); await flat('倒數'); await t.btn('直接開始', D); await t.tick(500); await flat('計時'); await t.tick(31000); await flat('感受'); await t.btn('先到這裡', D); await t.tick(200); await t.fits('收尾');
  }, { size });
  const pull = (t, sel) => t.run(sel => { const L = document.querySelectorAll(sel), e = L[L.length - 1], r = e.getBoundingClientRect(), go = (k, dy) => { const o = new Touch({ identifier: 1, target: e, clientX: r.x + 20, clientY: r.y + 6 + dy }); e.dispatchEvent(new TouchEvent(k, { bubbles: true, cancelable: true, touches: k === 'touchend' ? [] : [o], changedTouches: [o] })); }; go('touchstart', 0); for (let i = 1; i <= 6; i++) go('touchmove', 40 * i); go('touchend', 240); }, sel);
  demo('早晚復健', '紙頁：每一步都是同一張紙，中間不會閃出房間；收起來回到房間，房間接著畫', async t => {
    const at = () => t.run(() => [document.documentElement.dataset.at, document.documentElement.hasAttribute('data-held'), document.querySelectorAll('dialog.pap').length]);
    const open = async () => { await t.run(() => LIFE.open('stretch')); await t.tick(400); };
    await t.run(() => { window.__at = []; new MutationObserver(() => window.__at.push(document.documentElement.dataset.at)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-at'] }); });
    await open(); assert.deepEqual(await at(), ['page', true, 1]); await begin(t); await go(t); assert.deepEqual(await at(), ['page', true, 1]); await t.tick(31000); await t.btn('先到這裡', D); await t.tick(200); await t.btn('回報問題', D); await t.tick(200); await t.page.keyboard.press('Escape'); await t.tick(200); assert.deepEqual(await at(), ['page', true, 1], '關掉回報還在收尾'); assert.ok(!(await t.run(() => window.__at)).includes('home'), '做到一半閃出房間');
    await t.btn('存好，結束', D); await t.tick(500); assert.deepEqual(await at(), ['home', false, 0]); assert.equal(await t.run(() => document.documentElement.hasAttribute('data-paper')), false);
  });
  demo('早晚復健', '紙頁：還沒計時的往下拉就收起來，計時中拉不掉；從今天的紀錄打開，收起來還在那一頁', async t => {
    await t.run(() => LIFE.open('stretch')); await t.tick(400); await pull(t, 'dialog header h2'); await t.tick(300); assert.equal(await t.count(D), 0); assert.equal(await t.run(() => document.documentElement.dataset.at), 'home');
    await t.run(() => LIFE.go('log')); await t.tick(300); await t.run(() => LIFE.open('stretch')); await t.tick(400); await begin(t); await go(t); await pull(t, 'dialog header h2'); await t.tick(300); assert.equal(await t.count('.log-rh'), 1); await t.click(D + ' button[aria-label="關閉"]'); await t.tick(400); assert.deepEqual(await t.run(() => [document.documentElement.dataset.at, document.documentElement.hasAttribute('data-paper'), location.hash]), ['page', false, '#log']); assert.equal(await t.count('#main .pg-log'), 1);
  });
  demo('早晚復健', '手機橫放：學動作和計時的示範圖都看得到', async t => {
    await t.page.setViewportSize({ width: 780, height: 360 }); await t.run(() => { LIFE.rehab.image = () => Promise.resolve('data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300"/></svg>')); LIFE_DEMO.rows('rehab_moves').forEach(r => { r.image_file_id = 'x'; }); return LIFE.store.read('rehab_moves', { fresh: true }).then(() => 1); });
    const tall = () => t.run(() => document.querySelector('.log-rh-pic img').getBoundingClientRect().height); await start(t); await begin(t); await t.until(() => document.querySelector('.log-rh-pic img')?.complete, '圖'); assert.ok(await tall() > 80, '學動作的圖高 ' + await tall()); await go(t); await t.until(() => document.querySelector('.log-rh-pic img')?.complete, '圖'); assert.ok(await tall() > 60, '計時的圖高 ' + await tall());
  }, { size: 'tablet' });
  demo('早晚復健', '清單還沒填：直接開原本的起身伸展', async t => { await t.run(() => { LIFE_DEMO.rows('rehab_flows').length = 0; return LIFE.store.read('rehab_flows', { fresh: true }).then(() => 1); }); await start(t); assert.match(await t.text(D), /起身伸展/); });
};
