// 開一個無頭瀏覽器跑生活節奏頁：本站檔案從資料夾讀，Google 全部轉到假的，其他對外連線擋掉。時鐘停住，只在 tick() 時往前走。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { launch, ROOT, BASE } from '../schedule/browser.mjs';
import { makeFakeLife } from './fake-sheets.mjs';
import { WATCH_SHEET_ID } from '../../shared/config.js';
export { launch, assert };
export const NOW = '2026-03-11T10:05:00+08:00', TODAY = '2026-03-11';
export const SIZES = { phone: { width: 390, height: 844, touch: true }, tablet: { width: 1280, height: 800, touch: true }, desktop: { width: 1440, height: 900 } };
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
const nap = ms => new Promise(r => setTimeout(r, ms));

function siteFile(u) {
  let f = path.join(ROOT, decodeURIComponent(new URL(u).pathname)); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) return { status: 404, body: '' };
  return { status: 200, contentType: (TYPE[path.extname(f)] || 'text/plain') + '; charset=utf-8', body: fs.readFileSync(f) };
}
/** 一個瀏覽器環境（同一台裝置）；裡面可以開好幾個分頁 */
export async function device(browser, { size = 'phone', fake = makeFakeLife(), init, now = NOW, scheme = 'light', gl = false } = {}) {
  const s = SIZES[size], ctx = await browser.newContext({ timezoneId: 'Asia/Taipei', locale: 'zh-TW', serviceWorkers: 'block', viewport: { width: s.width, height: s.height }, isMobile: !!s.touch, hasTouch: !!s.touch, colorScheme: scheme });
  const D = { ctx, fake, errors: [], files: [], last: Date.now() };
  await ctx.clock.install({ time: Date.parse(now) - 1000 }); await ctx.clock.pauseAt(Date.parse(now));
  if (init) await ctx.addInitScript(init);
  /* 明暗跟著窗外、不看裝置：要看深色的情境就等於在「更多」選了深色 */
  if (scheme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('life-theme', 'dark'); } catch { /* 沒有網址時存不了 */ } });
  /* 平常當作沒有 WebGL（房間用靜態圖、人物用平面圖，快）；要測 3D 的情境加 gl: true */
  if (!gl) await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; });
  await ctx.exposeFunction('__pick', o => { const q = JSON.parse(o); fake.picks.push(q); if (fake.pickOk) (q.ids === WATCH_SHEET_ID ? fake.old : fake).picked = true; return fake.pickOk; });
  await ctx.route('**/*', async route => {
    const q = route.request(), u = q.url(); D.last = Date.now();
    if (u.startsWith(BASE + '/')) { D.files.push(new URL(u).pathname); return route.fulfill(siteFile(u)); }
    if (!/^https:\/\/(accounts|apis|fonts|sheets|www)\.google(apis)?\.com\//.test(u)) return route.abort();
    let b = null; try { b = q.postDataJSON(); } catch { /* 沒有內容 */ }
    const r = fake.handle(q.method(), u, b, q.postDataBuffer()); if (fake.delay) await fake.delay(q.method(), u);
    return (r && !r.abort ? route.fulfill(r) : route.abort('internetdisconnected')).catch(() => {});
  });
  D.tab = async () => {
    const page = await ctx.newPage(), t = { page, D, fake };
    page.on('pageerror', e => D.errors.push('pageerror ' + (e.stack || e.message))); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text())) D.errors.push('console ' + m.text()); });
    t.idle = async (quiet = 80) => { const t0 = Date.now(); D.last = t0; while (Date.now() - D.last < quiet && Date.now() - t0 < 15000) await nap(10); await page.evaluate(() => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); })); };
    t.tick = async ms => { await ctx.clock.runFor(ms); await t.idle(60); };
    t.until = async (fn, what, arg) => { const t0 = Date.now(); while (!(await page.evaluate(fn, arg))) { if (Date.now() - t0 > 10000) throw new Error('等不到：' + what); await ctx.clock.runFor(20); await nap(15); } };
    t.text = async s => { if (/^(\[data-tile|\.log-list|\.log-watch|#sub)/.test(s)) await t.list(); return page.evaluate(s => { const L = [...document.querySelectorAll(s)]; return L.length ? L[L.length - 1].innerText : ''; }, s); };
    t.count = async s => { if (/^\.log-list \.rw/.test(s)) await t.side(s); return page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).length, s); };
    /** 真的點下去（看不到、被蓋住就會失敗）；has 是按鈕上的字 */
    /** 今天每一項的卡和紀錄清單都在「今天的紀錄」那一頁：還在房間裡就先過去（真的從磚選單走的路，另外在 house.page.mjs 測） */
    t.list = async () => { if (await page.evaluate(() => !!document.querySelector('#main .pg-home') && !document.querySelector('dialog[open]') && (LIFE.go('log'), true))) { await t.until(() => document.querySelector('#main .pg-log'), '今天的紀錄'); await t.tick(200); } };
    /** 手機上「今天」和「一筆一筆」一次看一種：要看哪一種就先切過去 */
    t.side = async s => { await t.list(); const all = /^\.log-(list|day)|前一天|後一天/.test(s), b = page.locator('.day-v button:visible').filter({ hasText: all ? '一筆一筆' : '今天' }); if (!await page.locator('dialog[open]').count() && await b.count() && await b.getAttribute('aria-pressed') !== 'true') await b.click(); };
    /** 房間裡沒有下面那排選單：先按小方格打開，再從磚進去 */
    t.tile = async id => { if (!await page.locator('.h-menu:not(.away)').count()) await t.click('.h-eye'); await page.locator(`[data-go=${id}]:visible`).click({ timeout: 30000 }); await t.tick(300); };
    t.click = async (s, has) => { if (/^nav /.test(s) && has === '房間' && await page.evaluate(() => document.documentElement.hasAttribute('data-paper'))) { s = '.pa-x'; has = undefined; } /* 紙頁沒有選單，叉叉就是回房間 */ if (/^nav /.test(s) && await page.evaluate(() => document.documentElement.hasAttribute('data-paper') && !document.querySelector('dialog[open]'))) { await page.locator('.pa-x:visible').last().click(); await t.tick(400); } /* 要去別頁：先回房間再走 */ if (/^nav /.test(s) && await page.evaluate(() => !!document.querySelector('#main .pg-home'))) { if (has === '房間') return; await t.tile(has === '吃飯' ? 'meal' : 'more'); if (has === '記一筆') await t.click('dialog button', '記一筆'); return; } if (/^\.log-(list|day)\b|前一天|後一天|^#main \[data-entry|^\[data-tile/.test(s)) await t.side(s); let l = page.locator(s + ':visible'); if (has) l = l.filter({ hasText: has }); await l.last().click({ timeout: 30000 }); await t.tick(120); };
    t.btn = (has, within = '') => t.click((within ? within + ' ' : '') + 'button', has);
    t.fill = async (label, v) => { await page.locator(`[aria-label="${label}"]:visible`).last().fill(String(v)); await t.tick(20); };
    t.pick = async (label, text) => { await page.locator(`select[aria-label="${label}"]:visible`).last().selectOption({ label: text }); await t.tick(20); };
    /** 吃飯：大概吃多久的面板；用餐中右上角的「其他」；沒吃完先停；關掉面板 */
    t.time = () => t.click('.eat-long'); t.shut = () => t.click('dialog [aria-label="關閉"]'); t.other = async name => { await t.click('.pa-side .ic'); if (name) await t.click('dialog .pa-row', name); }; t.early = () => t.other('先吃到這裡'); t.hush = async () => { await t.other(); await t.click('dialog .tg', '提示音'); await t.shut(); };
    /** 「記好了」→ 回房間 → 再開吃飯（下一餐） */
    t.next = async () => { await t.click('.pa-go', '回房間'); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await page.evaluate(() => LIFE.go('eat')); await t.tick(300); };
    t.tidy = async name => { await t.click('.eat-tidy'); await t.click('dialog .pa-row', name); };
    /** 伸展先開「今天的狀況」；要測起身伸展的從「起身動一動」進去。清單沒填的環境本來就直接開起身伸展 */
    t.small = async () => { await t.tick(300); if (await t.count('.log-rh-sum')) { await t.btn('起身動一動', 'dialog'); await t.tick(200); } };
    /** 在頁面裡跑：t.run(() => LIFE.store.add(...)) */
    t.run = (fn, a) => page.evaluate(fn, a);
    t.status = () => page.evaluate(() => { const s = LIFE.store.status(); return { pending: s.pending, stuck: s.stuck, state: s.state }; });
    t.shot = async f => { await page.screenshot({ path: f }); };
    /** 版面：不會左右捲、沒有元素超出畫面右邊 */
    t.fits = async what => { const r = await page.evaluate(() => { const w = innerWidth, scr = e => { for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1) return true; return false; }; const root = document.querySelector('dialog[open]') || document.body; return [...root.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.width && !e.closest('.h-glow, #paper-bg, #cover') /* 背景那張模糊的圖故意放大一點，外框有裁 */ && !e.ownerSVGElement /* 圖裡面被裁掉的部分不算，整張圖還是要在邊界內 */ && (b.right > w + 1 || b.left < -1) && !scr(e); }).slice(0, 3).map(e => e.tagName + '.' + e.className); }); assert.deepEqual(r, [], (what || '畫面') + '超出左右邊界'); };
    /** 一頁看完：主要區塊不用捲 */
/* 一頁看完。紙頁捲的是裡面那一層（.pa-in）；清單頁（選這一餐、看報告）清單本來就要捲，list＝true 時只要求整頁不捲、主要按鈕看得到 */
    t.noScroll = async list => { await page.evaluate(() => document.getElementById('main').getAnimations().forEach(a => a.finish())); const r = await page.evaluate(list => Math.max(0, ...[...document.querySelectorAll('#main .pg' + (list ? '' : ', #main .pa-in'))].map(e => e.scrollHeight - e.clientHeight)), !!list); assert.ok(r <= 1, '要捲 ' + r + 'px 才看得完'); if (list) assert.ok(await page.evaluate(() => [...document.querySelectorAll('.pa-go')].every(b => b.getBoundingClientRect().bottom <= innerHeight)), '主要按鈕看不到'); };
    /** 假資料模式 */
    t.demo = async (hash = '') => { await page.goto(BASE + '/life/?demo=1' + (hash ? '#' + hash : '')); await t.until(() => !document.getElementById('wrap').classList.contains('pre-auth') && !!document.querySelector('#main .pg, #main .emp'), '試用畫面'); await t.tick(500); return t; };
    /** 正式模式：開頁、按登入、進到首頁 */
    t.login = async (hash = '') => { await page.goto(BASE + '/life/' + (hash ? '#' + hash : '')); await t.until(() => window.google && document.getElementById('gate-signin'), '登入畫面'); if (await page.evaluate(() => document.getElementById('gate').hidden && document.getElementById('gate').dataset.st === 'first')) await t.click('#knock'); if (await page.evaluate(() => document.getElementById('gate').dataset.st) === 'first') await t.click('#gate-signin'); await t.inside(); return t; };
    t.inside = async () => { await t.until(() => !document.getElementById('wrap').classList.contains('pre-auth') && !!document.querySelector('#main .pg'), '登入後的畫面'); await t.tick(500); };
    return t;
  };
  return D;
}
/** 情境登記：每個檔 export default ({ demo, google, row }) => {...}；demo 給假資料模式的一頁，google 給走登入的一頁 */
export function suite(b) {
  const T = [], row = (area, name, fn) => T.push({ area, name, fn });
  const wrap = (enter, area, name, fn, o = {}) => row(area, name, async () => {
    const D = await device(b, o);
    try { const t = await D.tab(); await t[enter](o.at || (o.gl && !/^房間/.test(area) ? 'log' : '')); /* 測 3D 人物的不必連房間一起畫 */ await fn(t, D); assert.deepEqual(D.fake.unknown, [], '有假 Google 不認得的請求'); assert.deepEqual(D.errors, [], '畫面程式有錯'); }
    finally { await D.ctx.close(); }
  });
  return { T, api: { row, demo: (...a) => wrap('demo', ...a), google: (...a) => wrap('login', ...a), browser: b, assert } };
}
