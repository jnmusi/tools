// 星星駕駛艙 star/tablet.js v12.29.3：他連按同一個按鈕只唸一次；換按另一個只唸新的；別的語音不會被停掉
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const src = fs.readFileSync(new URL('../../star/tablet.js', import.meta.url), 'utf8'), a = src.indexOf('var TAP_MIN='), b = src.indexOf('/* iOS／Android 要使用者手勢才放行語音', a);
assert.ok(a > 0 && b > a);
/** 假的語音：queue[0] 正在唸，end() 唸完一句 */
function open() { let now = 1e6; const queue = [], heard = [], y = { get speaking() { return queue.length > 0; }, get pending() { return queue.length > 1; }, cancel() { queue.length = 0; } };
  const g = { S: { sayN: 0, wearSaid: {} }, window: { speechSynthesis: y }, Date: { now: () => now }, Object }; vm.runInNewContext(src.slice(a, b), g);
  const say = t => { g.S.sayN++; queue.push(t); heard.push(t); };
  return { g, queue, heard, say, tap: (k, extra) => g.tapSay(k, () => { say(k); if (extra) extra(); }), wait: ms => { now += ms; }, end: () => queue.shift() }; }

test('連按同一個十下只唸一次', () => { const p = open(); for (let i = 0; i < 10; i++) { p.tap('甲'); p.wait(200); } assert.deepEqual(p.heard, ['甲']); });
test('句子很長、還在唸就不重唸；唸完再按會唸', () => { const p = open(); p.tap('甲'); p.wait(6000); p.tap('甲'); assert.equal(p.heard.length, 1); p.end(); p.tap('甲'); assert.equal(p.heard.length, 2); });
test('平板一直回報「還在唸」時，15 秒後照樣可以再唸', () => { const p = open(); p.tap('甲'); p.wait(15001); p.tap('甲'); assert.equal(p.heard.length, 2); assert.deepEqual(p.queue, ['甲']); });
test('輪流按不同的：不排隊，只留最後一個', () => { const p = open(); for (let i = 0; i < 10; i++) { p.tap(i % 2 ? '乙' : '甲'); p.wait(200); } assert.deepEqual(p.queue, ['乙']); });
test('前面正在唸別的（例如完成幾顆星）：不停掉，接著也不亂停', () => { const p = open(); p.say('完成'); p.tap('甲'); p.wait(200); p.tap('乙'); assert.deepEqual(p.queue, ['完成', '甲', '乙']); });
test('按完之後又排進別的語音：換按時不停掉那一句', () => { const p = open(); p.tap('甲'); p.say('倒數'); p.wait(200); p.tap('乙'); assert.deepEqual(p.queue, ['甲', '倒數', '乙']); });
test('衣服那句被停掉就當作還沒唸', () => { const p = open(); p.tap('甲', () => { p.g.S.wearSaid['甲'] = 1; }); p.wait(200); p.tap('乙'); assert.equal(p.g.S.wearSaid['甲'], undefined); });
