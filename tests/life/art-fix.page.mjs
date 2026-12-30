// 圖示互動審查後補的兩處：吃光了的盤子有字、人形圖看不見的那一面不停 Tab
export default ({ demo, assert }) => {
  demo('圖示', '盤子：全部吃完時盤中央寫「吃光了」，剩一半就不寫', async t => {
    await t.run(() => LIFE.open('meal')); await t.tick(500);
    const on = () => t.run(() => document.querySelector('dialog .art-plate svg').classList.contains('art-full'));
    assert.equal(await on(), true); await t.btn('一半', 'dialog'); await t.tick(500); assert.equal(await on(), false);
  });
  demo('圖示', '人形圖：只有看得見的那一面可以用 Tab 停', async t => {
    await t.run(() => LIFE.open('body')); await t.tick(500);
    const n = () => t.run(() => [...document.querySelectorAll('dialog [data-spot][tabindex="0"]')].map(g => getComputedStyle(g.closest('[aria-hidden]')).opacity + g.closest('[aria-hidden]').getAttribute('aria-hidden')));
    let L = await n(); assert.ok(L.length); assert.ok(L.every(x => x.endsWith('false')), L.join());
    await t.click('dialog button', '看'); await t.tick(600); L = await n(); assert.ok(L.every(x => x.endsWith('false')), L.join());
  });
};
