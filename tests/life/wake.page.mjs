// 螢幕保持亮：用餐、午休、伸展可能同時要，一個結束不能把另一個的關掉；用完不留鎖
export default ({ demo, assert }) => {
  const init = () => {
    window.__held = 0;
    Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get() { return { request: async () => { window.__held++; const l = { released: false, release: async () => { if (!l.released) { l.released = true; window.__held--; } } }; return l; } }; } });
  };
  const held = t => t.run(() => window.__held), eq = assert.equal;
  const start = async t => { await t.btn('選好了'); await t.btn('吃第一口'); await t.tick(900); eq(await held(t), 1); };
  const opt = { at: 'eat', init };
  demo('螢幕', '用餐中做伸展：伸展結束，螢幕還是亮著', async t => {
    await start(t); await t.run(() => LIFE.open('stretch')); await t.tick(400); await t.btn('跟著做', 'dialog'); await t.tick(600); eq(await held(t), 1);
    await t.btn('結束', 'dialog'); await t.tick(400); eq(await held(t), 1); eq(await t.run(() => [...LIFE.wake.who].join()), 'eat');
  }, opt);
  demo('螢幕', '用餐中開始午休再起來：螢幕還是亮著', async t => {
    await start(t); await t.run(() => LIFE.open('nap')); await t.tick(400); await t.btn('開始午休', 'dialog'); await t.tick(800);
    eq(await t.run(() => [...LIFE.wake.who].sort().join()), 'eat,nap'); await t.btn('起來了', 'dialog'); await t.tick(800);
    eq(await held(t), 1); eq(await t.run(() => [...LIFE.wake.who].join()), 'eat');
  }, opt);
  demo('螢幕', '用餐暫停再繼續、切出去再回來：只要一個鎖，記下後全部放掉', async t => {
    await start(t); await t.btn('暫停'); await t.tick(300); await t.btn('繼續'); await t.tick(600); eq(await held(t), 1);
    await t.run(() => document.dispatchEvent(new Event('visibilitychange'))); await t.tick(300); eq(await held(t), 1);
    await t.btn('吃完了'); await t.tick(300); await t.btn('記下'); await t.tick(400); eq(await held(t), 0);
  }, opt);
};
