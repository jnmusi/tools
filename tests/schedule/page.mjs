// 情境測試＝功能對照表：開一個無頭瀏覽器，用假日曆照著操作行程頁，每一列檢查一個功能還在不在、寫回日曆的內容對不對。
// 用法：node schedule/page.mjs（可加關鍵字只跑一部分）。REPORT=<檔名> 會另外輸出一張 Markdown 對照表。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { launch, openPage } from './browser.mjs';
import { makeFake } from './fake-google.mjs';
import { CAL, TODAY, day } from './fixtures.mjs';

const T = []; const row = (area, name, fn, opt = {}) => T.push({ area, name, fn, opt });
const stamp = /2026-03-11 10:0\d /;

// ---- 開頁與讀取 ----
row('開頁', '登入後讀設定與日曆，畫面出現七天與更新時間', async u => { assert.equal(await u.count('.days [data-day]'), 7); assert.match(await u.text('#stamp'), /10:05/); });
row('開頁', '頁尾版號等於 version.js 的版號', async u => { const v = await u.page.evaluate(() => window.SCHEDULE_VERSION); assert.match(v, /^\d+\.\d+\.\d+$/); assert.match(await u.text('footer'), new RegExp('GitHub 版 v' + v.replace(/\./g, '\\.'))); });
row('開頁', '下次打開記得帳號，5 分鐘內重開不重新讀取', async u => { await u.page.reload(); await u.p.until(() => /已更新/.test(document.getElementById('scan').textContent), '自動繼續'); assert.match(await u.text('#scan'), /分鐘內重開不重新讀取/); });
row('開頁', '重新讀取會抓到日曆上新增的事', async u => { u.fake.db[CAL.ctx].push({ ...structuredClone(u.ev('c2')), id: 'zz', summary: '剛加的事', start: { dateTime: TODAY + 'T16:00:00+08:00' }, end: { dateTime: TODAY + 'T16:30:00+08:00' } }); await u.click('#btn-rescan'); await u.openAll(); assert.equal(await u.count('[data-sr="zz"]'), 1); });
row('開頁', '某本唯讀日曆讀不到：略過並寫出是哪一本', async u => { const h = u.fake.handle; u.fake.handle = (m, url, b) => url.includes(encodeURIComponent(CAL.company)) ? { status: 403, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"error":{"message":"no"}}' } : h(m, url, b); await u.click('#btn-rescan'); assert.match(await u.text('#scan'), /公司帳號.*讀不到/); });
row('開頁', '換到明天，看到明天的事', async u => { await u.day(1); await u.openAll(); assert.match(await u.app(), /丙案｜3 執行｜改版/); assert.match(await u.app(), /牙醫/); });
row('開頁', '手機寬度不會左右捲動', async u => assert.ok(await u.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)), { mobile: true });

// ---- 現在與待辦 ----
row('現在', '下一件與接下來', async u => { assert.match(await u.app(), /下一件 11:00.*回覆廠商報價/); assert.match(await u.app(), /部門會議/); });
row('現在', '進行中的對話顯示已幾分鐘', async u => assert.match(await u.app(), /進行中 09:30 起，已 35 分/));
row('待辦', '要處理、待安排、等待中三個分頁各有內容', async u => { await u.openAll(); await u.click('[data-hub="ib"]'); await u.click('[data-hub="wt"]'); assert.match(await u.app(), /窗口甲/); await u.click('[data-hub="st"]'); assert.match(await u.app(), /採購清單/); });
row('待辦', '待安排照日曆與逾期篩選', async u => { await u.openAll(); await u.click('[data-hub="st"]'); await u.click('[data-sf="over"]'); const t = await u.app(); assert.match(t, /逾期的報表/); assert.doesNotMatch(t, /網站文案/); });
row('待辦', '一鍵補提醒（要按兩下）', async u => { await u.openAll(); await u.twice('[data-remfill]'); const w = u.w(); assert.equal(w.length, 2); assert.deepEqual(w[0].body.reminders, { useDefault: false, overrides: [{ method: 'popup', minutes: 5 }] }); });

// ---- 卡片操作 ----
row('卡片', '打勾完成，可復原', async u => { await u.pick('c2'); await u.click('[data-tick="c2"]'); assert.equal(u.last().body.summary, '✓ 回覆廠商報價'); await u.click('#undo'); assert.equal(u.ev('c2').summary, '回覆廠商報價'); assert.match(u.ev('c2').description, /儀表板調整復原/); });
row('卡片', '改時間', async u => { await u.pick('c2'); await u.set('[data-tt="c2"]', '15:00'); await u.set('[data-tdur="c2"]', '60'); await u.click('[data-tgo="c2"]'); assert.equal(u.ev('c2').start.dateTime, TODAY + 'T15:00:00+08:00'); assert.equal(u.ev('c2').end.dateTime, TODAY + 'T16:00:00+08:00'); assert.match(u.ev('c2').description, /儀表板調整：由 03\/11 11:00–11:30 移至 03\/11 15:00–16:00/); });
row('卡片', '移回待安排：變全天、原時長寫成預計工時', async u => { await u.pick('c2'); await u.click('[data-to="all"][data-id="c2"]'); assert.equal(u.ev('c2').start.date, TODAY); assert.match(u.ev('c2').description, /預計工時：0\.5 小時/); });
row('卡片', '改重要度', async u => { await u.pick('c2'); await u.set('[data-impset="c2"]', '低'); assert.match(u.ev('c2').description, /重要度：低/); });
row('卡片', '標為等候，寫對象與追蹤日', async u => { await u.pick('c2'); await u.twice('[data-hold1="c2"]'); await u.type('input[data-holdf="who"]', '窗口乙'); await u.click('[data-holdgo="c2"]'); assert.match(u.ev('c2').description, /等候：窗口乙/); });
row('卡片', '等到了：拿掉等候行', async u => { await u.openAll(); await u.click('[data-hub="wt"]'); await u.click('[data-holdok="c11"]'); assert.doesNotMatch(u.ev('c11').description, /等候：/); });
row('卡片', '改提醒時間', async u => { await u.pick('c2'); await u.set('[data-trem="c2"]', '15'); await u.click('[data-tgo="c2"]'); assert.equal(u.ev('c2').reminders.overrides[0].minutes, 15); });
row('卡片', '寫入前日曆已被別處改過：不覆蓋，畫面同步', async u => { await u.pick('c2'); u.ev('c2').start.dateTime = TODAY + 'T17:00:00+08:00'; u.ev('c2').end.dateTime = TODAY + 'T17:45:00+08:00'; const n = u.fake.writes.length; await u.click('[data-tick="c2"]'); assert.equal(u.fake.writes.length, n); assert.match(await u.text('#scan'), /已是|同步/); });
row('卡片', '日曆拒絕寫入：講出原因', async u => { await u.pick('c2'); u.fake.failWrites = true; await u.click('[data-tick="c2"]'); assert.match(await u.text('#scan'), /權限|not_granted|403/); });
row('卡片', '拖到明天', async u => { await u.drag('c2', '.day[data-day="1"]'); assert.match(JSON.stringify(u.ev('c2').start), new RegExp(day(1))); });

// ---- 開對話 ----
row('對話', '結束進行中的對話：寫實際分鐘', async u => { await u.pick('c1'); await u.click('[data-endp="c1"]'); assert.match(u.ev('c1').description, /對話結束（頁面）實際 35 分/); });
row('對話', '開對話：帶開場白並寫開始行', async u => { await u.openAll(); await u.click('[data-hub="st"]'); await u.click('.chatbtn[data-ev$="|p1"]'); await u.click('[data-dkpick="web"]'); assert.match(await u.page.evaluate(() => window.__opened.join()), /claude\.ai\/new\?.*project=/); assert.match(u.ev('p1').description, /對話開始（預計 60 分）/); assert.equal(u.ev('p1').start.dateTime.slice(0, 16), TODAY + 'T10:05'); });

// ---- 當天設定 ----
row('當天設定', '改起床時間：建立鬧鐘提醒', async u => { await u.day(1); await u.click('#btn-dt'); await u.set('#wake', '360'); await u.confirm(); assert.ok(u.w().some(x => x.op === 'create' && /設鬧鐘 06:00/.test(x.body.summary)), JSON.stringify(u.w().map(x => x.body?.summary))); });
row('當天設定', '10 點上班：建立當天紀錄', async u => { await u.click('#btn-dt'); await u.set('[data-wssel]', '600'); await u.confirm(); assert.ok(u.w().some(x => /上班 10:00/.test(x.body?.summary || '')), JSON.stringify(u.w().map(x => x.body?.summary))); });
row('當天設定', '請假面板開得起來、可取消', async u => { await u.click('#btn-dt'); await u.click('[data-lvopen]'); assert.match(await u.app(), /請假/); await u.click('[data-cpx]'); assert.equal(u.w().length, 0); });
row('當天設定', '提前下班：先給確認面板再寫入', async u => { await u.click('#btn-dt'); await u.click('[data-eaopen]'); assert.equal(u.w().length, 0); await u.click('[data-cpgo]'); assert.ok(u.w().some(x => /提前下班/.test(x.body?.summary || '')), JSON.stringify(u.w())); });

// ---- 用量 ----
row('用量', '記錄本週用量', async u => { await u.openAll(); await u.type('[data-uzlf="u"]', '35'); await u.click('[data-uzl="rec"]'); assert.ok(u.w().some(x => /週用量｜/.test(x.body?.summary || '') || /35/.test(x.body?.description || '')), JSON.stringify(u.w())); });

// ---- 規劃排程 ----
const startPlan = async u => { await u.click('#btn-ask'); await u.type('[data-uz="u"]', '30'); await u.type('[data-uz="s"]', '10'); await u.click('[data-dgo="1"]'); await u.p.tick(500); };
row('規劃排程', '題目頁：方向、優先專案、同時件數都在', async u => { await u.click('#btn-ask'); const t = await u.app(); for (const x of ['接下來想怎麼做', '想優先推進', '同時最多幾件', '改規劃明天']) assert.match(t, new RegExp(x)); });
row('規劃排程', '排出今天的格子，只預覽不寫入', async u => { await startPlan(u); assert.ok(await u.count('.gb') > 0); assert.equal(u.w().filter(x => !/週用量/.test(x.body?.summary || '')).length, 0); });
row('規劃排程', '寫入今天的排法', async u => { await startPlan(u); await u.click('[data-step="4"]'); await u.click('[data-restgo]'); const n = u.w().filter(x => x.op === 'update' && /儀表板調整/.test(x.body.description || '')); assert.ok(n.length >= 3, '只寫了 ' + n.length + ' 件'); });
row('規劃排程', '規劃明天', async u => { await u.click('#btn-ask'); await u.click('[data-dpick="tmr"]'); assert.match(await u.app(), /規劃明天|03\/12/); });

// ---- 找事件 ----
row('找事件', '搜尋未結的事', async u => { await u.click('#btn-find'); await u.type('#find-q', '簡報'); assert.match(await u.text('#find'), /品牌簡報/); assert.doesNotMatch(await u.text('#find'), /採購清單/); });

// ---- 其他 ----
row('其他', '維修：開得起來', async u => { await u.click('#btn-fix'); assert.match(await u.page.evaluate(() => document.body.innerText + (window.__opened || []).join()), /維修行程管理器/); });
row('其他', '登出後回到登入頁', async u => { await u.click('#btn-signout'); await u.p.until(() => !document.getElementById('gate').hidden, '登入頁'); });

// 其他情境放在 cases/ 底下，一個功能一個檔，互不相撞：export default (row, tools) => { row('區塊', '名稱', async u => { … }); }
for (const f of fs.readdirSync(new URL('./cases/', import.meta.url)).filter(f => f.endsWith('.mjs')).sort()) (await import('./cases/' + f)).default(row, { assert, CAL, TODAY, day });

const INIT = `window.__opened=[]; window.open=function(u){ window.__opened.push('open '+u); return null; };
document.addEventListener('click', function(e){ var a=e.target&&e.target.closest&&e.target.closest('a[href]'); if(a){ window.__opened.push('link '+a.getAttribute('href')); e.preventDefault(); } });
try{ Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){ window.__opened.push('copy '+t); return Promise.resolve(); }}}); }catch(e){}`;

function helper(p) {
  const { page, fake } = p, base = fake.writes.length;
  const u = {
    p, page, fake,
    text: s => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText || e.textContent : ''; }, s), app: () => u.text('#app'),
    count: s => page.evaluate(s => document.querySelectorAll(s).length, s),
    after: async () => { await p.idle(); await p.tick(700); },
    click: async s => { const ok = await page.evaluate(s => { const L = [...document.querySelectorAll(s)], e = L.find(x => x.offsetParent && !x.disabled) || L.find(x => !x.disabled); if (!e) return L.length ? '停用中' : '找不到'; e.click(); return ''; }, s); if (ok) throw new Error(ok + '：' + s); await u.after(); },
    twice: async s => { await u.click(s); await u.click(s); },
    set: async (s, v) => { const ok = await page.evaluate(([s, v]) => { const e = document.querySelector(s); if (!e) return '找不到'; e.value = v; if (e.value !== v) return '沒有這個選項 ' + v + '，有：' + [...(e.options || [])].map(o => o.value).join(); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return ''; }, [s, v]); if (ok) throw new Error(ok + '：' + s); await u.after(); },
    type: (s, v) => u.set(s, v),
    openAll: async () => { await page.evaluate(() => document.querySelectorAll('#app details').forEach(d => { d.open = true; })); await p.tick(100); },
    pick: async id => { await u.openAll(); await u.click(`[data-sr="${id}"]`); },
    day: async n => u.click(`.days [data-day="${n}"]`),
    confirm: async () => { for (const s of ['[data-psok]', '[data-cpgo]']) if (await u.count(s)) return u.click(s); },
    drag: async (id, to) => { await page.evaluate(([id, to]) => { const c = document.querySelector(`[draggable=true][data-id="${id}"]`), z = document.querySelector(to), dt = new DataTransfer(), go = (t, n) => t.dispatchEvent(new DragEvent(n, { bubbles: true, cancelable: true, dataTransfer: dt })); go(c, 'dragstart'); go(z, 'dragover'); go(z, 'drop'); go(c, 'dragend'); }, [id, to]); await u.after(); },
    ev: id => Object.values(fake.db).flat().find(e => e.id === id),
    w: () => fake.writes.slice(base), last: () => fake.writes[fake.writes.length - 1],
  };
  return u;
}

const only = process.argv[2], list = T.filter(t => !only || (t.area + t.name).includes(only)), b = await launch(); let bad = 0; const res = [];
for (const t of list) {
  const p = await openPage(b, { fake: makeFake(), init: INIT, ...t.opt }); let err = '';
  try { await p.signIn(); const u = helper(p); await t.fn(u); assert.deepEqual(p.fake.unknown, [], '有假 Google 不認得的請求'); const E = p.errors.filter(x => !/Failed to load resource|403|404/.test(x)); assert.deepEqual(E, [], '畫面程式有錯'); }
  catch (e) { err = String(e.message || e).split('\n').slice(0, 6).join(' ').slice(0, 500); bad++; }
  console.log((err ? '✗ ' : '✓ ') + t.area + '｜' + t.name + (err ? '\n    ' + err : '')); res.push({ ...t, err });
  await p.ctx.close();
}
await b.close();
console.log(`\n情境 ${list.length} 個，通過 ${list.length - bad}，沒過 ${bad}`);
if (process.env.REPORT) fs.writeFileSync(process.env.REPORT, '| 區塊 | 功能 | 結果 |\n|---|---|---|\n' + res.map(r => `| ${r.area} | ${r.name} | ${r.err ? '✗ ' + r.err.replace(/\|/g, '｜') : '✓'} |`).join('\n') + '\n');
process.exit(bad ? 1 : 0);
