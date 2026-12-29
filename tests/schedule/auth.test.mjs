// 各頁共用的登入（shared/auth.js）：到期後自動換新，不能誤報「沒有勾選全部需要的權限」。
// 假的登入元件照 Google 的寫法：沒告訴它要核對哪些權限時，一律回 false。
import test from 'node:test';
import assert from 'node:assert/strict';

const A = 'https://x.test/a', B = 'https://x.test/b';
let give = null, asked = [], n = 0;
globalThis.window = { google: { accounts: { oauth2: {
  initTokenClient: c => ({ requestAccessToken: () => { asked.push(c.scope); queueMicrotask(() => c.callback({ access_token: 't' + (++n), expires_in: 3600, scope: give || c.scope })); } }),
  hasGrantedAllScopes: (r, ...s) => { const g = String(r.scope || '').split(' '); return s.length > 0 && s.every(x => g.includes(x)); },
  revoke: (t, cb) => cb(),
} } } };
const auth = await import('../../shared/auth.js');

test('登入到期後自動換新，拿得到新的權杖', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1e12 });
  await auth.signIn([A, B], { includeGrantedScopes: false }); assert.equal(await auth.getToken([A]), 't1');
  t.mock.timers.setTime(1e12 + 3601e3); give = null; const k = await auth.getToken([A]);
  assert.match(k, /^t[2-9]/); assert.equal(asked.at(-1), A + ' ' + B); assert.equal(auth.getState().signedIn, true);
  await auth.signOut();
});
test('到期前的背景換新也不誤報', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 2e12 });
  await auth.signIn([A, B]); const before = await auth.getToken([A]);
  t.mock.timers.tick(3301e3); await new Promise(r => setImmediate(r)); assert.notEqual(await auth.getToken([A]), before);
  await auth.signOut();
});
test('真的少勾一項：登入時、換新時都照樣擋', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 3e12 });
  give = A; await assert.rejects(auth.signIn([A, B]), e => e.type === 'scope_missing');
  give = null; await auth.signIn([A, B]); t.mock.timers.setTime(3e12 + 3601e3); give = A;
  await assert.rejects(auth.getToken([A]), e => e.type === 'scope_missing');
  give = null; await auth.signOut();
});
