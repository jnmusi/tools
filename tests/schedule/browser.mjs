// 開一個無頭瀏覽器跑行程頁：本站檔案由這裡從資料夾讀，Google 的請求全部轉到假的 Google，其他對外連線一律擋掉。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { makeFake } from './fake-google.mjs';
import { NOW } from './fixtures.mjs';

export const ROOT = path.resolve(process.env.SITE_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.png': 'image/png' };

// 網址固定用 https://site.test，本站檔案直接從資料夾供應，不開埠號（埠號會讓每次紀錄不同）
export const BASE = 'https://site.test';
function siteFile(u) {
  let f = path.join(ROOT, decodeURIComponent(new URL(u).pathname)); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) return { status: 404, body: '' };
  return { status: 200, contentType: (TYPE[path.extname(f)] || 'text/plain') + '; charset=utf-8', body: fs.readFileSync(f) };
}
export const launch = () => chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });

export async function openPage(browser, { mobile = false, fake = makeFake(), init, at = '/schedule/', size, touch } = {}) {
  const ctx = await browser.newContext({ timezoneId: 'Asia/Taipei', locale: 'zh-TW', serviceWorkers: 'block', viewport: size || (mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 }), isMobile: mobile || !!touch, hasTouch: mobile || !!touch });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push('pageerror ' + (e.stack || e.message)));
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console ' + m.text()); });
  let last = Date.now();
  // 時鐘停住，只在 tick() 時往前走：計時器（提示 4 秒後收起、再按一次確認）每次都在同一步觸發，結果可重現
  await page.clock.install({ time: Date.parse(NOW) - 1000 }); await page.clock.pauseAt(Date.parse(NOW));
  if (init) await page.addInitScript(init);
  await page.route('**/*', async route => {
    const q = route.request(), u = q.url(); last = Date.now();
    if (u.startsWith(BASE + '/')) return route.fulfill(siteFile(u));
    if (/^https:\/\/(accounts\.google\.com|fonts\.googleapis\.com|sheets\.googleapis\.com|www\.googleapis\.com)\//.test(u)) { let b = null; try { b = q.postDataJSON(); } catch { /* 沒有內容 */ } if (fake.hold) await fake.hold(u); return route.fulfill(fake.handle(q.method(), u, b)); }
    return route.abort();
  });
  const nap = ms => new Promise(r => setTimeout(r, ms));
  // 靜下來：假 Google 連續一小段時間沒有新請求（規劃排程時「重新讀取」會一直停用，不能拿它當依據）
  const idle = async (quiet = 120) => { const t0 = Date.now(); last = t0; while (Date.now() - last < quiet && Date.now() - t0 < 15000) await nap(10); await page.evaluate(() => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); })); };
  const tick = async ms => { await page.clock.runFor(ms); await idle(70); };
  const until = async (fn, what, ms = 15000) => { const t0 = Date.now(); while (!(await page.evaluate(fn))) { if (Date.now() - t0 > ms) throw new Error('等不到：' + what); await nap(20); } };
  const signIn = async () => { await page.goto(BASE + at); await page.evaluate(() => document.getElementById('gate-signin').click()); await until(() => !document.getElementById('wrap').classList.contains('pre-auth'), '登入後的畫面'); await until(() => /已更新|讀取失敗/.test(document.getElementById('scan').textContent), '讀完日曆'); await tick(200); for (let i = 0; i < 12 && await page.evaluate(() => { const g = document.getElementById('gate'); return !!g && !g.hidden; }); i++) await tick(200); /* 載入畫面走滿、淡出 */ };
  return { ctx, page, errors, fake, tick, idle, until, signIn };
}
