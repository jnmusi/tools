// 成長管理室 manage/app.js v14.11.2：「現在」頁看今晚時，平板還留著早上的總結，就要按得到「結束回顧」（工單 SK-031）
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../../manage/' + f, import.meta.url), 'utf8'), app = read('app.js'), pc = read('pc.js');
const line = app.match(/^function recapCard\(.*$/m); assert.ok(line);
const D = '2030-01-07', fkParts = k => { const p = k.replace(/^try\|/, '').split('|'); return { date: p[0], slot: p[1], isTry: /^try\|/.test(k) }; };
function card(lk, { sent = [], open = '', draft = '', writing = null } = {}) { const g = { UI: { writing }, resultCard: k => 'R:' + k, MG: { fkParts, M: { byKey: Object.fromEntries(sent.map(k => [k, {}])) }, fdGet: k => (k === draft ? {} : null), sumOpen: (d, s) => d + '|' + s === open } };
  vm.runInNewContext(line[0], g); return g.recapCard(lk); }

test('早上送出、總結還開著：看今晚時也有早上那張卡', () => assert.equal(card(D + '|N', { sent: [D + '|M'], open: D + '|M' }), 'R:' + D + '|M'));
test('按過結束、或那一格又有修改沒更新、正在寫入、試跑中：不放', () => { const o = { sent: [D + '|M'], open: D + '|M' };
  assert.equal(card(D + '|N', { ...o, open: '' }), ''); assert.equal(card(D + '|N', { ...o, draft: D + '|M' }), ''); assert.equal(card(D + '|N', { ...o, writing: D + '|M' }), ''); assert.equal(card('try|' + D + '|N', o), ''); });
test('晚上送出：照舊只用今晚自己的卡，不重複', () => assert.equal(card(D + '|N', { sent: [D + '|N'], open: D + '|N' }), ''));
test('手機與電腦兩種排法都有放', () => { assert.match(app, /rc=recapCard\(lk\)/); assert.match(pc, /rc=C\.recapCard\(lk\)/); });
