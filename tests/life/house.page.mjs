// 首頁（3D 房間）的情境：每個入口都走得到、返回留在原地、沒登入／離線／沒有 WebGL／沒有天氣都照常進門、五種尺寸滿版。
import { device } from './harness.mjs';
import { makeFakeLife } from './fake-sheets.mjs';
import { fresh } from './log-seed.mjs';
const URL0 = 'https://site.test/life/', API = 'https://api.open-meteo.com/**', real = ms => new Promise(r => setTimeout(r, ms));
const state = t => t.run(() => window.HOUSE.state), ready = async t => { const t0 = Date.now(); while (!await t.run(() => !!(window.HOUSE && window.HOUSE.state.loaded))) { if (Date.now() - t0 > 90000) throw new Error('房間沒有備好'); await t.D.ctx.clock.runFor(50); await real(60); } };
const walked = async t => { const t0 = Date.now(); do { await t.D.ctx.clock.runFor(200); await real(20); if (Date.now() - t0 > 90000) throw new Error('走不到'); } while ((await state(t)).walking); await t.tick(200); };
const sub = (t, id) => t.click(`.h-sub.on [data-do=${id}]`), title = t => t.text('dialog h2'), esc = async t => { await t.page.keyboard.press('Escape'); await t.tick(200); };

export default ({ demo, google, row, browser, assert }) => {
  const eq = assert.deepEqual, has = assert.match, no = assert.doesNotMatch;
  const open = async (o, fn) => { const D = await device(browser, { fake: makeFakeLife(), ...o }); try { const t = await D.tab(); await fn(t, D); eq(D.errors, []); } finally { await D.ctx.close(); } };

  demo('房間', '沒有 WebGL：靜態圖加同一套磚，每個入口都到得了，也沒有任何示範的紀錄', async t => {
    await ready(t); eq([(await state(t)).still, await t.run(() => !!document.querySelector('#house img').naturalWidth)], ['none', true]);
    eq(await t.run(() => [...document.querySelectorAll('.h-menu [data-go]')].map(b => b.dataset.go)), ['meal', 'water', 'money', 'nap', 'coffee', 'body', 'gym', 'watch', 'desk', 'sea', 'bath', 'more']); no(await t.text('#house'), /番茄麵|雞肉飯|示範/);
    for (const [go, pick, want] of [['water', 'water', /喝水/], ['water', 'supp', /保健品/], ['money', '', /花費|記/], ['nap', '', /午休/], ['body', '', /身體/], ['gym', 'stretch', /伸展/]]) {
      await t.tile(go); if (pick) await sub(t, pick); has(await title(t), want, go); await esc(t); assert.equal(await t.count('dialog'), 0); eq((await state(t)).spot, go, '關掉後還在原地'); await t.click('.h-home'); eq((await state(t)).spot, 'door');
    }
    await t.tile('watch'); assert.equal(await t.count('dialog'), 1); await esc(t); await t.click('.h-home');
    for (const go of ['coffee', 'desk', 'bath']) { await t.tile(go); has(await t.text('.h-room'), /還沒開放/); assert.equal(await t.count('dialog'), 0); await t.click('.h-home'); }
    await t.tile('gym'); await sub(t, 'fitness'); has(await t.text('.h-room'), /健身[\s\S]*還沒開放/); await sub(t, 'office'); has(await t.text('.h-room'), /辦公室伸展[\s\S]*還沒開放/); await t.click('.h-home');
    await t.tile('meal'); await t.until(() => location.hash === '#eat' && document.querySelector('#main .pg-eat'), '吃飯流程');
  });
  demo('房間', '更多：以前首頁上的東西都還找得到', async t => {
    await ready(t); await t.tile('more'); for (const n of ['今天的紀錄', '記一筆', '手錶數據', '花費', '窗外的天氣', '重新讀取', '還沒送出']) has(await t.text('dialog'), new RegExp(n)); assert.equal(await t.count('dialog .vs'), 1, '明暗');
    await t.click('dialog button', '記一筆'); eq(await t.run(() => [...document.querySelectorAll('dialog [data-entry]')].map(b => b.dataset.entry).sort()), ['body', 'meal', 'money', 'nap', 'stretch', 'supp', 'water']); await t.click('dialog [data-entry=meal]'); has(await title(t), /餐/); await esc(t);
    await t.tile('more'); await t.click('dialog button', '今天的紀錄'); await t.until(() => document.querySelector('#main .pg-log'), '紀錄頁'); assert.ok(await t.count('.log-list .rw') > 0);
    await t.btn('房間', 'nav'); await t.tick(300); await t.tile('more'); await t.click('dialog button', '花費'); await t.until(() => document.querySelector('#main .pg-money'), '花費頁');
  });
  demo('房間', '從功能頁返回：留在房間原來的地方，再按一次回門口，紀錄不會越疊越多', async t => {
    await ready(t); const n0 = await t.run(() => history.length); await t.tile('meal'); await t.until(() => document.querySelector('#main .pg-eat'), '吃飯'); eq(await t.run(() => getComputedStyle(document.getElementById('house')).visibility), 'hidden');
    await t.page.goBack(); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(200); eq((await state(t)).spot, 'meal'); await t.page.goBack(); await t.tick(300); eq((await state(t)).spot, 'door');
    await t.tile('meal'); await t.until(() => document.querySelector('#main .pg-eat'), '吃飯'); await t.btn('房間', 'nav'); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(200); eq((await state(t)).spot, 'meal'); await t.click('.h-home'); await t.tick(200); eq((await state(t)).spot, 'door'); assert.ok(await t.run(() => history.length) - n0 <= 2);
  });
  demo('房間', '收起選單只看房間，記得住；再按一次回來', async t => { await ready(t); await t.click('.h-eye'); assert.equal(await t.count('.h-menu'), 1); eq(await t.run(() => document.querySelector('.h-menu').classList.contains('away')), true); await t.page.reload(); await t.until(() => window.LIFE && document.querySelector('#main .pg'), '重新開'); await ready(t); eq((await state(t)).quiet, true); await t.click('.h-eye'); eq((await state(t)).quiet, false); });
  for (const [now, mode, cover] of [['10:05', 0, 'd0'], ['17:10', 1, 'd1'], ['21:40', 2, 'd2']]) demo('房間', `${now} 的光；載入畫面同一個時段，只掀開一次`, async t => { await ready(t); eq((await state(t)).mode, mode); has(await t.run(() => document.querySelector('#house img').src), new RegExp(`still-p-${mode}`)); if (await t.count('#cover')) eq(await t.run(() => [...document.getElementById('cover').classList]), [cover, 'gone']); has(await t.text('.h-now'), new RegExp(now)); }, { now: `2026-03-11T${now}:00+08:00` });

  row('進門', '沒登入：房間照常，點喝水才請登入，登入完直接打開喝水', () => open({}, async t => {
    await t.page.goto(URL0); await t.until(() => window.google && !document.getElementById('knock').hidden, '開好'); await ready(t); assert.equal(await t.count('#gate'), 0); has(await t.text('#knock'), /登入/);
    await t.tile('water'); await sub(t, 'supp'); assert.equal(await t.count('#gate'), 1); await t.click('#gate-home'); assert.equal(await t.count('#gate'), 0); await sub(t, 'water'); await t.click('#gate-signin'); await t.inside(); has(await title(t), /喝水/); assert.equal(await t.count('#knock'), 0);
  }));
  google('進門', '這台登入過、現在沒有網路：照常進門，能記，連上登入後送出', async (t, D) => {
    D.fake.mode = 'offline'; const h = D.fake.handle; let cut = true; D.fake.handle = (m, u, ...a) => (cut && /accounts\.google/.test(u) ? null : h(m, u, ...a));
    const u = await D.tab(); await u.page.goto(URL0); await u.inside(); await ready(u); assert.equal(await u.count('#gate'), 0); has(await u.text('#knock'), /離線/);
    await u.tile('gym'); await sub(u, 'stretch'); await u.btn('只登記一次', 'dialog'); await u.btn('記下', 'dialog'); await u.tick(500); assert.equal((await u.status()).pending, 1); assert.equal(D.fake.rows('stretches').length, 0);
    cut = false; D.fake.mode = ''; await u.click('#knock'); await u.tick(12000); await u.until(() => LIFE.store.status().pending === 0, '送出'); assert.equal(D.fake.rows('stretches').length, 1); assert.equal(await u.count('#knock'), 0);
  }, fresh());

  const spot = { latitude: 12.3456, longitude: 78.9876 }, sky = async (D, reply) => { const L = []; await D.ctx.grantPermissions(['geolocation'], { origin: 'https://site.test' }); await D.ctx.setGeolocation(spot); await D.ctx.route(API, r => { L.push(r.request()); const j = reply(); return j ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(j) }) : r.abort(); }); return L; };
  demo('天氣', '預設不查、只有時間日期；同意後只送大概的位置；關掉就刪掉', async (t, D) => {
    const L = await sky(D, () => ({ current: { weather_code: 61, temperature_2m: 17.6 } })); await ready(t); eq([L.length, await t.text('.h-now .tp'), await t.count('.h-now svg')], [0, '', 0]);
    await t.click('.h-now'); await t.btn('讓窗外跟著天氣', 'dialog'); await t.until(() => HOUSE.state.weather, '天氣'); eq(L.map(q => { const u = new URL(q.url()); return [u.searchParams.get('latitude'), u.searchParams.get('longitude'), u.searchParams.get('current')]; }), [['12.3', '79', 'weather_code,temperature_2m']]); assert.ok(!L[0].headers().referer && !L[0].headers().cookie);
    has(await t.text('.h-now'), /18°/); has(await t.text('dialog'), /雨 18°/); await t.btn('不跟天氣了', 'dialog'); eq([await t.text('.h-now .tp'), await t.run(() => [localStorage.getItem('life-sky-place'), localStorage.getItem('life-sky')])], ['', [null, null]]);
  });
  demo('天氣', '查不到、太舊：不顯示數字，照晴天', async (t, D) => {
    await sky(D, () => null); await ready(t); await t.click('.h-now'); await t.btn('讓窗外跟著天氣', 'dialog'); await t.until(() => /還沒查到/.test(document.querySelector('dialog').innerText), '說明'); eq([await t.text('.h-now .tp'), (await state(t)).weather], ['', null]); await t.btn('關上', 'dialog');
    await t.run(() => localStorage.setItem('life-sky', JSON.stringify({ kind: 'rain', temp: 20, at: Date.now() - 4 * 3600e3 }))); await t.tick(6000); eq([await t.text('.h-now .tp'), (await state(t)).weather], ['', null]);
  });

  /* 滿版：五種尺寸 */
  for (const [name, width, height] of [['手機直', 412, 915], ['手機橫', 915, 412], ['平板直', 800, 1280], ['平板橫', 1280, 800], ['電腦', 1920, 1080]]) demo('滿版', `${name} ${width}x${height}：房間到邊，磚都在畫面裡、按得到`, async t => {
    await t.page.setViewportSize({ width, height }); await t.tick(200); await ready(t);
    eq(await t.run(() => { const r = document.querySelector('#house').getBoundingClientRect(), i = document.querySelector('#house img').getBoundingClientRect(); return [r.x, r.y, r.width, r.height, i.width, i.height]; }), [0, 0, width, height, width, height]);
    eq(await t.run(() => [...document.querySelectorAll('.h-menu button, .h-left button, .h-now')].filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight || r.height < 43 || b.scrollWidth > b.clientWidth + 1; }).map(b => b.innerText)), []); await t.fits(name);
    for (const w of ['door', 'x']) { if (w === 'x') await t.tile('gym'); eq(await t.run(() => { const m = [...document.querySelectorAll('.h-sub.on button, .h-menu:not(.away) button')]; return m.filter(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !b.contains(e); }).map(b => b.innerText); }), []); }
  });

  demo('聲音', '碰過畫面才開始；鬧鐘出來時讓路；離開首頁就停；可以關', async t => {
    await ready(t); eq((await state(t)).sound.running, false); await t.page.mouse.click(200, 300); await real(300); await t.tick(600); eq((({ running, hush }) => [running, hush])((await state(t)).sound), [true, false]);
    await t.run(() => { window.__a = LIFE.alarm('時間到', '', '知道了'); }); await t.tick(600); eq((await state(t)).sound.hush, true); await t.run(() => __a.press('ok')); await t.tick(600); eq((await state(t)).sound.hush, false);
    await t.run(() => LIFE.go('log')); await t.tick(3000); await real(200); eq((await state(t)).sound.running, false); await t.page.goBack(); await t.tick(300); await real(200); eq((await state(t)).sound.running, true); await t.click('.h-sound'); eq(await t.run(() => [document.querySelector('.h-sound').getAttribute('aria-pressed'), localStorage.getItem('life-house-sound')]), ['false', '0']);
  });
  demo('房間', '直接開功能頁：不載 3D，回房間才載', async (t, D) => { await t.tick(500); assert.ok(!D.files.some(f => /props|still-/.test(f))); await t.btn('房間', 'nav'); await ready(t); eq((await state(t)).spot, 'door'); }, { at: 'log' });

  for (const [width, height] of [[360, 640], [412, 915], [800, 1280], [1280, 800]]) demo('滿版', `系統字放大 1.3 倍，${width}x${height}：小標和小選單不折行、不疊在一起、不超出`, async t => {
    await t.page.setViewportSize({ width, height }); await t.tick(200); await ready(t); eq(await t.run(() => [document.querySelector('[data-go=body]').innerText.trim(), document.querySelector('[data-go=body]').getAttribute('aria-label')]), ['身體', '身體感覺']);
    const big = sel => t.run(sel => { const L = [...document.querySelectorAll(sel)], S = L.map(e => parseFloat(getComputedStyle(e).fontSize)); L.forEach((e, i) => { e.style.fontSize = S[i] * 1.3 + 'px'; }); return L.filter(e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(), p = e.closest('button').getBoundingClientRect(); return b.left < Math.max(0, p.left - .5) || b.right > Math.min(innerWidth, p.right + .5) || b.bottom > innerHeight || (e.tagName !== 'BUTTON' && b.height > S[i = L.indexOf(e)] * 1.3 * 1.8); var i; }).map(e => e.innerText); }, sel);
    eq(await big('.h-menu b'), []); await t.tile('gym'); eq(await big('.h-sub button, .h-sub small'), []); eq(await t.run(() => { const r = document.querySelector('.h-sub').getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth]; }), [true, true]);
  });

  /* 真的 3D：慢，所以集中在一個情境 */
  demo('房間 3D', '畫得出來、走過去才打開、離開就停、回來接著畫、直橫都滿版', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); let s = await state(t); eq([s.still, s.loaded], ['', true]); await walked(t); assert.equal((await state(t)).running, true);
    await t.tile('money'); assert.equal((await state(t)).walking, true); assert.equal(await t.count('dialog'), 0); await walked(t); eq((await state(t)).spot, 'money'); assert.equal(await t.count('dialog'), 1); await esc(t);
    await t.run(() => LIFE.go('log')); await t.tick(400); assert.equal((await state(t)).running, false, '離開首頁還在畫'); const n = await t.run(() => HOUSE.inside.renderer.info.render.frame); await t.tick(1000); eq(await t.run(() => HOUSE.inside.renderer.info.render.frame), n);
    await t.page.goBack(); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(200); s = await state(t); eq([s.spot, s.running], ['money', true]); assert.ok(await t.run(() => HOUSE.inside.renderer.info.render.frame) > n);
    await t.page.setViewportSize({ width: 700, height: 390 }); await real(300); await t.tick(300); eq(await t.run(() => { const c = document.querySelector('#house canvas').getBoundingClientRect(); return [c.x, c.y, c.width, c.height]; }), [0, 0, 700, 390]);
    await t.click('.h-home'); await walked(t); eq((await state(t)).spot, 'door');
  }, { gl: true });
};

