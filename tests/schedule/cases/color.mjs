// 顏色：頁面是暖米色，不要藍色。狀態列、啟動畫面與主要變數都從這裡看守，免得舊的藍灰值又跑回來。
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../browser.mjs';

const VARS = ['--bg', '--surface', '--fg', '--muted', '--line', '--line-soft', '--fixed', '--free', '--ink-mid', '--ink-low', '--wash', '--accent', '--accent-soft'];
const rgb = c => { const h = String(c).trim().match(/^#([0-9a-f]{6})$/i), n = h ? h[1].match(/../g).map(x => parseInt(x, 16)) : (String(c).match(/^rgba?\((\d+), (\d+), (\d+)/) || []).slice(1).map(Number); if (n.length !== 3) throw new Error('看不懂的顏色：' + c); return n; };
// 藍色分量比紅色多就算偏藍（藍灰也抓得到）；暖色一定是紅 ≥ 藍
const bluish = c => { const [r, , b] = rgb(c); return b > r; };

export default (row, { assert }) => {
  // 讀出目前配色下：生效的 theme-color、頁面實際底色、各變數的實際值
  const look = u => u.page.evaluate(vars => {
    const s = getComputedStyle(document.documentElement);
    return { theme: [...document.querySelectorAll('meta[name="theme-color"]')].filter(m => !m.media || matchMedia(m.media).matches).map(m => m.content), bg: getComputedStyle(document.body).backgroundColor, vars: vars.map(v => [v, s.getPropertyValue(v).trim()]) };
  }, VARS);

  for (const [name, scheme] of [['淺色', 'light'], ['深色', 'dark']]) {
    row('顏色', `${name}：狀態列顏色等於頁面底色，主要顏色不偏藍`, async u => {
      await u.page.emulateMedia({ colorScheme: scheme });
      const x = await look(u);
      assert.equal(x.theme.length, 1, '同時生效的 theme-color 應該只有一個：' + x.theme);
      assert.deepEqual(rgb(x.theme[0]), rgb(x.bg), `theme-color ${x.theme[0]}，頁面底色 ${x.bg}`);
      assert.deepEqual(x.vars.filter(([, c]) => bluish(c)), [], '偏藍的變數');
      // 確定真的切到那個配色，不是兩次都在看同一套
      assert.equal(rgb(x.bg)[0] > 128, scheme === 'light', '底色明暗不對：' + x.bg);
    });
  }
  row('顏色', '安裝後的啟動畫面與標題列不是藍色，等於淺色底色', async u => {
    await u.page.emulateMedia({ colorScheme: 'light' });
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'schedule/manifest.webmanifest'), 'utf8')), { bg } = await look(u);
    for (const k of ['theme_color', 'background_color']) { assert.ok(!bluish(m[k]), `${k} 偏藍：${m[k]}`); assert.deepEqual(rgb(m[k]), rgb(bg), `${k} ${m[k]}，頁面底色 ${bg}`); }
  });
};
