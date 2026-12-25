// 對跑：用固定亂數種子在行程頁上連續操作，每一步記下畫面、日曆寫入與開出去的連結。
// 拆檔前後各跑一次、兩份紀錄逐字相同，才算「只搬不改行為」。
// 用法：SITE_ROOT=<舊版資料夾> node walk.mjs old.txt；node walk.mjs new.txt；再 diff。
import fs from 'node:fs';
import crypto from 'node:crypto';
import { launch, openPage } from './browser.mjs';

const out = process.argv[2], SEEDS = +(process.env.SEEDS || 6), STEPS = +(process.env.STEPS || 70);
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

const INIT = `(() => {
  window.__opened = [];
  window.open = (u) => { window.__opened.push('open ' + u); return null; };
  document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[href]'); if (a) { window.__opened.push('link ' + a.getAttribute('href')); e.preventDefault(); } });
  try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__opened.push('copy ' + t); return Promise.resolve(); }, readText: () => Promise.resolve('') } }); } catch (e) {}
  Math.random = () => 0.5;
})()`;

const b = await launch(), log = [], seen = new Set();
async function walk(seed) {
  const R = rng(seed), mobile = seed % 3 === 2, p = await openPage(b, { mobile, init: INIT }), { page } = p;
  await p.signIn();
  const snap = async label => {
    const s = await page.evaluate(() => { const o = window.__opened.splice(0); const vals = [...document.querySelectorAll('input,select,textarea')].map(e => e.type === 'checkbox' ? e.checked : e.value).join('|'); return { html: document.body.innerHTML.replace(/v?\d+\.\d+\.\d+/g, 'VER').replace(/<footer>[\s\S]*?<\/footer>/, '').replace(/<script[^>]*><\/script>/g, '').trim(), vals, o, ls: JSON.stringify(Object.entries(localStorage).sort()) }; });
    log.push(`${seed}|${label}|${sha(s.html)}|${sha(s.vals)}|${sha(s.ls)}|w${p.fake.writes.length}:${sha(JSON.stringify(p.fake.writes))}|${s.o.map(x => x.length > 90 ? x.slice(0, 40) + sha(x) : x).join(';').replace(/\n/g, ' ')}`);
    if (process.env.DUMP) fs.appendFileSync(process.env.DUMP, `\n##### ${seed}|${label}\n` + s.html);
  };
  await snap('start');
  for (let i = 0; i < STEPS; i++) {
    const pick = R(), val = R();
    const what = await page.evaluate(([pick, val]) => {
      let els = [...document.querySelectorAll('button,summary,select,input,textarea,a[href],[role=button],[data-sr],[data-sb],[data-gb],[data-fx]')].filter(e => e.offsetParent && !e.disabled && !['btn-signout', 'btn-rescan', 'relogin-btn'].includes(e.id));
      if (val > 0.12) els = els.filter(e => e.tagName !== 'A'); // 連結按多了只是一直開分頁
      if (val > 0.3) els = els.filter(e => !e.dataset.day); // 換日期的鈕佔位太多，少按一點
      if (!els.length) return 'none';
      if (val > 0.93) { // 偶爾拖拉：把一張卡拖到另一格或另一天
        const cs = [...document.querySelectorAll('[draggable=true]')].filter(e => e.offsetParent), zs = [...document.querySelectorAll('[data-drop],.day[data-day]')].filter(e => e.offsetParent);
        if (cs.length && zs.length) { const c = cs[Math.floor(pick * cs.length)], z = zs[Math.floor(pick * 7919 % 1 * zs.length)], dt = new DataTransfer(), go = (t, n) => t.dispatchEvent(new DragEvent(n, { bubbles: true, cancelable: true, dataTransfer: dt })); go(c, 'dragstart'); go(z, 'dragover'); go(z, 'drop'); go(c, 'dragend'); return 'DRAG#' + c.dataset.id + '[' + (z.dataset.drop || z.dataset.day) + ']'; }
      }
      const e = els[Math.floor(pick * els.length)], d = Object.entries(e.dataset).filter(x => x[0] !== 'c2').map(x => x.join('=')).join(',').slice(0, 60);
      const n = e.tagName + '#' + e.id + '[' + d + ']' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 20);
      if (e.tagName === 'SELECT') { const o = [...e.options].filter(x => !x.disabled); if (o.length) e.value = o[Math.floor(val * o.length)].value; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return n + '→' + e.value; }
      if (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/checkbox|radio|button/.test(e.type))) { e.focus(); e.value = e.type === 'date' ? '2026-03-1' + (2 + Math.floor(val * 6)) : e.type === 'time' ? '1' + Math.floor(val * 9) + ':30' : e.type === 'number' ? String(Math.floor(val * 60)) : e.dataset.uzlf || e.inputMode === 'decimal' || e.inputMode === 'numeric' ? String(Math.floor(val * 60)) : '測試' + Math.floor(val * 9); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return n + '→' + e.value; }
      e.click(); return n;
    }, [pick, val]);
    seen.add(what.replace(/^(\w+#[^[]*\[[a-z0-9]*).*$/i, '$1'));
    await p.idle();
    await p.tick(R() < 0.12 ? 61000 : 700);
    await snap(i + ' ' + what.replace(/\n/g, ' '));
  }
  log.push(`${seed}|errors|${p.errors.length}|${p.errors.join(' ; ').slice(0, 300)}|unknown ${p.fake.unknown.join(',')}`);
  await p.ctx.close();
}
const todo = [...Array(SEEDS).keys()].map(i => i + 1), res = {};
await Promise.all([0, 1].map(async w => { for (const s of todo.filter(x => x % 2 === w)) await walk(s); }));
log.sort((x, y) => parseInt(x) - parseInt(y));
fs.writeFileSync(out, log.join('\n') + '\n');
console.log(`${SEEDS} 輪 × ${STEPS} 步，操作過 ${seen.size} 種控制項；紀錄 ${log.length} 行`);
console.log(log.filter(l => /\|errors\|/.test(l)).join('\n'));
await b.close();
