// 首頁（3D 房間）的情境：坐在桌邊開始、有事才說話、每個入口都走得到、返回留在原地、沒登入／離線／沒有 WebGL／沒有天氣都照常進門、五種尺寸滿版。
import { device } from './harness.mjs';
import { makeFakeLife } from './fake-sheets.mjs';
import { fresh, rawRow } from './log-seed.mjs';
const URL0 = 'https://site.test/life/', API = 'https://api.open-meteo.com/**', real = ms => new Promise(r => setTimeout(r, ms));
/* 看得見幾個（房間上的字是用 visibility 收起來的） */
const seen = (t, s) => t.page.locator(s + ':visible').count();
const state = t => t.run(() => window.HOUSE.state), ready = async t => { const t0 = Date.now(); while (!await t.run(() => !!(window.HOUSE && window.HOUSE.state.loaded))) { if (Date.now() - t0 > 90000) throw new Error('房間沒有備好'); await t.D.ctx.clock.runFor(50); await real(60); } };
const there = async (t, id) => { await t.run(id => HOUSE.inside.visit(id), id); await t.tick(300); }; /* 選單上沒有的地方：房間裡點得到 */
/* 等多久用頁面自己的時鐘算（走路最多 30 秒），不看真的時間：GitHub 的機器畫 3D 慢好幾倍，看真的時間會把慢當成壞 */
const walked = async t => { let n = 0; do { await t.D.ctx.clock.runFor(200); await real(20); if (++n > 150) throw new Error('走不到'); } while ((await state(t)).walking); await t.tick(200); };
const sub = (t, id) => t.click(`.h-sub.on [data-do=${id}]`), title = t => t.text('dialog h2'), esc = async t => { await t.page.keyboard.press('Escape'); await t.tick(200); };

export default ({ demo, google, row, browser, assert }) => {
  const eq = assert.deepEqual, has = assert.match, no = assert.doesNotMatch;
  const open = async (o, fn) => { const D = await device(browser, { fake: makeFakeLife(), ...o }); try { const t = await D.tab(); await fn(t, D); eq(D.errors, []); } finally { await D.ctx.close(); } };

  demo('房間', '沒有 WebGL：靜態圖加同一套選單，每個入口都到得了，也沒有任何示範的紀錄', async t => {
    await ready(t); eq([(await state(t)).still, (await state(t)).spot, await t.run(() => !!document.querySelector('#house img').naturalWidth)], ['none', 'seat', true]); assert.equal(await seen(t, '.h-menu'), 0, '選單平常收著');
    eq(await t.run(() => [...document.querySelectorAll('.h-menu [data-go]')].map(b => b.dataset.go)), ['meal', 'water', 'nap', 'money', 'body', 'gym', 'watch', 'vinyl', 'room', 'more']); no(await t.run(() => document.querySelector('#house').textContent), /番茄麵|雞肉飯|示範|換一種/);
    for (const [go, pick, want] of [['water', 'water', /喝水/], ['water', 'supp', /保健品/], ['money', '', /花費|記/], ['nap', '', /午休/], ['body', '', /身體/], ['gym', 'stretch', /伸展/]]) {
      await t.tile(go); if (pick) await sub(t, pick); has(await title(t), want, go); await esc(t); assert.equal(await t.count('dialog'), 0); eq((await state(t)).spot, go, '關掉後還在原地'); await t.click('.h-home'); eq((await state(t)).spot, 'seat');
    }
    await t.tile('watch'); assert.equal(await t.count('dialog'), 1); await esc(t); await t.click('.h-home');
    for (const go of ['coffee', 'camera', 'cook', 'bath']) { await there(t, go); has(await t.text('.h-room'), /還沒開放/); assert.equal(await t.count('dialog'), 0); await t.click('.h-home'); }
    await t.tile('gym'); await sub(t, 'fitness'); has(await t.text('.h-room'), /健身[\s\S]*還沒開放/); await sub(t, 'office'); has(await t.text('.h-room'), /辦公室伸展[\s\S]*還沒開放/); await t.click('.h-home');
    await t.tile('meal'); await t.until(() => location.hash === '#eat' && document.querySelector('#main .pg-eat'), '吃飯流程');
  });
  demo('電腦桌', '點電腦桌：先在背景打開每日行程，好了才整頁蓋上；返回鍵、回房間都回到電腦桌前，再進去是同一頁', async t => {
    const at = () => t.run(() => { const b = document.querySelector('#desk-day'), f = b && b.querySelector('iframe'); return [HOUSE.inside.desk.at, HOUSE.spot, !!b && b.classList.contains('on'), !!b && b.inert, f ? new URL(f.src).pathname : '']; });
    const inside = async () => { await t.until(() => HOUSE.inside.desk.at === 'on', '每日行程'); await t.tick(600); };
    await ready(t); await there(t, 'desk'); assert.equal(await seen(t, '.h-scr'), 1, '載入畫面'); has(await t.text('.h-scr'), /每日行程/); eq((await at()).slice(2, 4), [false, true], '還沒好之前點不到');
    await inside(); eq(await at(), ['on', 'desk', true, false, '/day/']); assert.equal(await seen(t, '.h-scr'), 0);
    has(await t.run(() => document.querySelector('#desk-day iframe').contentDocument.querySelector('#gate').innerText), /每日行程/, '沒登入停在它自己的登入畫面');
    await t.run(() => { document.querySelector('#desk-day iframe').contentWindow.__same = 1; }); await t.page.goBack(); await t.tick(600); eq(await at(), ['', 'desk', false, true, '/day/']);
    await there(t, 'desk'); await inside(); assert.equal(await t.run(() => document.querySelector('#desk-day iframe').contentWindow.__same), 1, '沒有重新載入');
    await t.click('.dd-bar button'); await t.tick(600); eq((await at()).slice(0, 3), ['', 'desk', false]); await t.page.goBack(); await t.tick(600); eq((await state(t)).spot, 'seat', '再按一次才回桌邊');
  });
  demo('電腦桌', '還在載入就走開：不會過一會兒突然蓋上每日行程', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.visit('desk'); }); await t.click('.h-home'); await t.tick(4000); eq(await t.run(() => [HOUSE.inside.desk.at, HOUSE.spot, document.querySelector('#desk-day').classList.contains('on')]), ['', 'seat', false]); assert.equal(await seen(t, '.h-scr'), 0);
  });
  demo('電腦桌', '載入到一半打開「更多」或換到別頁：不會蓋上來；回房間也不會自己衝進去', async t => {
    const on = () => t.run(() => [HOUSE.inside.desk.at, document.querySelector('#desk-day').classList.contains('on')]);
    await ready(t); await t.run(() => { HOUSE.inside.visit('desk'); }); await t.tile('more'); await t.tick(4000); eq(await on(), ['', false]); assert.equal(await t.count('dialog'), 1);
    await t.click('dialog button', '今天的紀錄'); await t.until(() => document.querySelector('#main .pg-log'), '紀錄頁'); await t.page.goBack(); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(600);
    await t.run(() => { HOUSE.inside.visit('desk'); LIFE.go('log'); }); await t.tick(4000); await t.page.goBack(); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(3000); eq(await on(), ['', false]);
  });
  demo('電腦桌', '用每日行程時切出去再回來：房間不在背後動起來；瀏覽器「往前」再進去，一次就退得回來', async t => {
    const on = async () => { await t.until(() => HOUSE.inside.desk.at === 'on', '每日行程'); await t.tick(600); };
    await ready(t); await there(t, 'desk'); await on(); await t.run(() => LIFE.refresh(true)); await t.tick(600); eq(await t.run(() => [HOUSE.inside.desk.at, HOUSE.inside.shown]), ['on', false]);
    await t.click('.dd-bar button'); await t.tick(600); assert.equal(await t.run(() => HOUSE.inside.shown), true); await t.page.goForward(); await t.tick(400); await there(t, 'desk'); await on(); await t.page.keyboard.press('Escape'); await t.tick(600); eq(await t.run(() => [HOUSE.inside.desk.at, HOUSE.spot]), ['', 'desk'], '一次就退');
  });
  demo('電腦桌', '沒有網路：馬上說，不讓人等；連上後再點就進得去', async (t, D) => {
    await ready(t); await D.ctx.setOffline(true); await there(t, 'desk'); has(await t.text('.h-room'), /沒有網路/); assert.equal(await seen(t, '.h-scr'), 0); await D.ctx.setOffline(false); await there(t, 'desk'); await t.until(() => HOUSE.inside.desk.at === 'on', '每日行程');
  });
  demo('房間 3D', '電腦桌：手點螢幕進去，退回來站在桌前再點一次，還是進得去', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t);
    const tap = async () => { const [x, y] = await t.run(() => { const { cam, META, V3 } = HOUSE.inside, p = V3(...META.screen.c).project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }); await t.page.mouse.click(x, y); let n = 0; while (await t.run(() => HOUSE.inside.desk.at) !== 'on') { if (++n > 300) throw new Error('進不去'); await t.D.ctx.clock.runFor(100); await real(20); } await t.tick(600); };
    const out = async () => { await t.click('.dd-bar button'); await t.tick(300); await walked(t); eq(await t.run(() => [HOUSE.inside.desk.at, HOUSE.spot, HOUSE.inside.shown]), ['', 'desk', true]); };
    await tap(); await out(); await tap(); await out();
  }, { gl: true, size: 'tablet' });
  /* 開場：從門外走進來 */
  demo('房間 3D', '進門：門開著走進來：途中沒有字，到了才有；門在身後關好，門外不再畫；切到別頁再回來不重播', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); const now = () => t.run(() => { const H = HOUSE.inside; return [!!(H.walk && H.walk.skip), H.GM.porch.visible, Math.round(H.GM.front.uniforms.xf.value.elements[1] * 10) / 10]; });
    const a = await now(); eq(a.slice(0, 2), [true, true]); assert.equal(await seen(t, '.h-main'), 0); await walked(t); eq(await now(), [false, false, 0]); eq((await state(t)).spot, 'seat'); await real(700); assert.equal(await seen(t, '.h-main'), 1); eq(await t.run(() => !!(history.state && history.state.house)), false);
    await t.run(() => LIFE.go('log')); await t.tick(300); await t.page.goBack(); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(200); assert.equal((await state(t)).walking, false, '回來不重播');
  }, { gl: true });
  demo('房間 3D', '繪圖中斷後轉方向，再按房子：選單和按鈕照樣能用；運動室的牆不會點到隔壁的畫', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); await there(t, 'gym'); await walked(t);
    eq(await t.run(() => { const H = HOUSE.inside, { st, V3 } = H, o = [st.x, st.y, st.z], m = H.META.P.frame, yaw = Math.atan2(m[0] - o[0], m[1] - o[1]); H.cam.lookAt(o[0] + Math.sin(yaw), o[1] + Math.cos(yaw), o[2]); H.cam.updateMatrixWorld(); const p = V3(...m).project(H.cam); return H.objAt((p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight, innerWidth, innerHeight) === 'camera'; }), false);
    await t.click('.h-home'); await walked(t); await t.run(() => { document.querySelector('#house canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); }); await t.until(() => HOUSE.state.still, '靜態圖'); await t.page.setViewportSize({ width: 844, height: 390 }); await real(300); await t.tick(400);
    await t.click('.h-home'); await t.tick(600); eq([(await state(t)).walking, await seen(t, '.h-main')], [false, 1]); await t.tile('money'); assert.equal(await t.count('dialog'), 1);
  }, { gl: true });
  demo('房間 3D', '走到別處、轉方向、再往後退：回到現在這個方向的開場位置', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); await there(t, 'sea'); await walked(t); await t.page.setViewportSize({ width: 844, height: 390 }); await real(300); await t.tick(200); await t.run(() => document.getElementById('house').focus()); await t.page.keyboard.press('ArrowDown'); await walked(t); eq([(await state(t)).spot, await t.run(() => Math.round(HOUSE.inside.st.x * 10) / 10)], ['seat', -1.6]);
  }, { gl: true });
  demo('房間 3D', '進門：點一下跳過：直接到開場位置，那一下不會點到房間裡的東西；轉方向也不會卡在門口', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await t.page.mouse.click(195, 560); await t.tick(200); eq([(await state(t)).walking, (await state(t)).spot, await t.count('dialog')], [false, 'seat', 0]); eq(await t.run(() => Math.round(HOUSE.inside.st.x * 10) / 10), .2);
    await t.page.mouse.click(195, 560); await t.tick(100); await t.page.reload(); await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await t.page.setViewportSize({ width: 844, height: 390 }); await real(300); await walked(t); eq([(await state(t)).spot, await t.run(() => [HOUSE.inside.GM.porch.visible, Math.round(HOUSE.inside.st.x * 10) / 10])], ['seat', [false, -1.6]]);
  }, { gl: true });
  demo('房間 3D', '進門：用手指點一下跳過，點在按鈕會出現的地方也不會順便按到；急著連點也一樣；停一下再點就照常', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); await real(700); const P = await t.run(() => ['.h-main', '.h-eye', '.h-home'].map(k => { const r = document.querySelector(k).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })), now = async () => [await t.run(() => [location.hash, document.documentElement.dataset.at, HOUSE.state.menu]), (await state(t)).walking, (await state(t)).spot, await t.count('dialog')];
    for (const [x, y] of [...P, [195, 560]]) { await t.page.reload(); await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); eq(await t.run(() => document.documentElement.hasAttribute('data-entering')), true); for (let i = 0; i < 3; i++) await t.page.touchscreen.tap(x, y); await t.tick(200); eq(await now(), [['', 'home', false], false, 'seat', 0], `點在 ${Math.round(x)},${Math.round(y)}`); }
    await t.tick(600); await t.page.touchscreen.tap(...P[0]); await t.until(() => HOUSE.state.walking, '停一下再點，按鈕照常');
  }, { gl: true });
  demo('房間 3D', '進門：載入快好時轉方向，走進來以後換到新方向的位置', async t => {
    await t.page.addInitScript(() => { const iv = setInterval(() => { const H = window.HOUSE && HOUSE.inside; if (!H || H.hook) return; H.hook = 1; clearInterval(iv); let R = H.renderer; const hold = r => { const o = r.compileAsync.bind(r); r.compileAsync = async (...a) => { const x = await o(...a); window.READY = 1; await new Promise(k => { window.GO = k; }); return x; }; }; if (R) hold(R); Object.defineProperty(H, 'renderer', { get: () => R, set(r) { R = r; hold(r); } }); }, 1); });
    await t.page.setViewportSize({ width: 844, height: 390 }); await t.page.reload(); const t0 = Date.now(); while (!await t.run(() => !!window.READY)) { if (Date.now() - t0 > 90000) throw new Error('沒有停在快好的時候'); await t.D.ctx.clock.runFor(50); await real(60); }
    await t.page.setViewportSize({ width: 390, height: 844 }); await real(300); await t.run(() => window.GO()); await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); await walked(t); eq([(await state(t)).spot, await t.run(() => Math.round(HOUSE.inside.st.x * 10) / 10)], ['seat', .2]);
  }, { gl: true });
  demo('房間', '直接開別的頁：先不拿門的圖，第一次回房間才拿', async t => {
    await t.page.goto('about:blank'); await t.page.route('**/house/index.js*', () => {}); await t.page.goto('https://site.test/life/?demo=1#log'); await t.until(() => document.documentElement.dataset.at === 'page', '別的頁'); const src = () => t.run(() => { const i = document.querySelector('#cover img'); return i ? i.getAttribute('src') : '拿掉了'; }); eq(await src(), null); await t.run(() => { document.documentElement.dataset.at = 'home'; }); await real(50); assert.match(await src(), /door-p-\d\.jpg/);
  });
  demo('房間 3D', '進門：途中繪圖中斷：換成靜態圖，按鈕照樣能用', async t => {
    await ready(t); await t.run(() => { const c = document.querySelector('#house canvas'); c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); }); await t.until(() => HOUSE.state.still, '靜態圖'); await t.tick(600); eq([(await state(t)).walking, await t.run(() => document.documentElement.hasAttribute('data-entering'))], [false, false]); await t.tile('money'); assert.equal(await t.count('dialog'), 1);
  }, { gl: true });
  /* 桌上每樣東西：點正中央、點偏一點，都要是它自己 */
  for (const [name, width, height] of [['橫', 1280, 800], ['手機橫', 844, 390], ['手機直', 390, 844], ['平板直', 800, 1280]]) demo('房間 3D', `${name} ${width}x${height}：桌上的東西和電腦、玻璃門，點到誰就是誰`, async t => {
    await t.page.setViewportSize({ width, height }); await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t);
    const at = (p, dx = 0, dy = 0) => t.run(([p, dx, dy]) => { const { cam, V3 } = HOUSE.inside, q = V3(...p).project(cam); return HOUSE.inside.objAt((q.x + 1) / 2 * innerWidth + dx, (1 - q.y) / 2 * innerHeight + dy, innerWidth, innerHeight); }, [p, dx, dy]), P = await t.run(() => HOUSE.inside.META.P);
    for (const [id, p, r] of [['cup', [P.cup[0], P.cup[1], .66], 3], ['pills', [P.pills[0], P.pills[1], .6], 5], ['meal', [P.meal[0], P.meal[1], .66], 8], ['money', [P.money[0] + .02, P.money[1], .61], 5], ['watch', P.watch, 3]]) for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) assert.equal(await at(p, dx, dy), id, `${id} 偏 ${dx},${dy}`);
    if (width > height) assert.equal(await at(await t.run(() => HOUSE.inside.META.screen.c)), 'desk'); assert.equal(await at([-.3, 2.05, 1.7]), 'sea');
    const [x, y] = await t.run(p => { const q = HOUSE.inside.V3(...p).project(HOUSE.inside.cam); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; }, [P.cup[0], P.cup[1], .66]); await t.page.mouse.click(x, y); await walked(t); eq([(await state(t)).spot, await title(t)], ['cup', '喝水'], '真的點杯子');
  }, { gl: true });
  demo('房間 3D', '轉方向：在開場位置跟著換；在別頁轉，回房間才換；走向別處的途中轉，不會被拉回來', async t => {
    const size = (width, height) => t.page.setViewportSize({ width, height }), x = () => t.run(() => Math.round(HOUSE.inside.st.x * 10) / 10);
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); assert.equal(await x(), .2); await size(844, 390); await real(300); await walked(t); assert.equal(await x(), -1.6);
    await t.run(() => LIFE.go('log')); await t.tick(300); await size(390, 844); await real(300); await t.page.goBack(); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await walked(t); assert.equal(await x(), .2, '回房間就換好');
    await t.run(() => { HOUSE.inside.visit('sea'); }); await t.D.ctx.clock.runFor(200); await size(844, 390); await real(300); await walked(t); eq((await state(t)).spot, 'sea'); await t.click('.h-home'); await walked(t); assert.equal(await x(), -1.6);
  }, { gl: true });
  demo('電腦桌', '載入到一半看天氣、按小方格：不會蓋上來', async t => {
    await ready(t); for (const s of ['.h-now', '.h-eye']) { await t.run(() => { HOUSE.inside.visit('desk'); }); await t.click(s); await t.tick(4000); eq(await t.run(() => [HOUSE.inside.desk.at, document.querySelector('#desk-day').classList.contains('on')]), ['', false], s); if (s === '.h-now') await esc(t); }
  });
  demo('房間', '更多：以前首頁上的東西都還找得到', async t => {
    await ready(t); await t.tile('more'); for (const n of ['今天的紀錄', '記一筆', '手錶數據', '花費', '窗外的天氣', '重新讀取', '還沒送出']) has(await t.text('dialog'), new RegExp(n)); assert.equal(await t.count('dialog .vs'), 1, '明暗');
    await t.click('dialog button', '記一筆'); eq(await t.run(() => [...document.querySelectorAll('dialog [data-entry]')].map(b => b.dataset.entry).sort()), ['body', 'meal', 'money', 'nap', 'stretch', 'supp', 'water']); await t.click('dialog [data-entry=meal]'); has(await title(t), /餐/); await esc(t);
    await t.tile('more'); await t.click('dialog button', '今天的紀錄'); await t.until(() => document.querySelector('#main .pg-log'), '紀錄頁'); assert.ok(await t.count('.log-list .rw') > 0);
    await t.btn('房間', 'nav'); await t.tick(300); await t.tile('more'); await t.click('dialog button', '花費'); await t.until(() => document.querySelector('#main .pg-money'), '花費頁');
  });
  demo('房間', '從功能頁返回：留在房間原來的地方，再按一次回桌邊，紀錄不會越疊越多', async t => {
    await ready(t); const n0 = await t.run(() => history.length); await t.tile('meal'); await t.until(() => document.querySelector('#main .pg-eat'), '吃飯'); eq(await t.run(() => getComputedStyle(document.getElementById('house')).visibility), 'hidden');
    await t.page.goBack(); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(200); eq((await state(t)).spot, 'meal'); await t.page.goBack(); await t.tick(300); eq((await state(t)).spot, 'seat');
    await t.tile('meal'); await t.until(() => document.querySelector('#main .pg-eat'), '吃飯'); await t.btn('房間', 'nav'); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(200); eq((await state(t)).spot, 'meal'); await t.click('.h-home'); await t.tick(200); eq((await state(t)).spot, 'seat'); assert.ok(await t.run(() => history.length) - n0 <= 2);
  });
  demo('房間', '看房間：字都收起來，記得住；按小方格叫回來', async t => { await ready(t); assert.equal(await seen(t, '.h-main'), 1); await t.tile('room'); await real(700); eq([await seen(t, '.h-main'), await seen(t, '.h-menu'), await seen(t, '.h-says.on'), (await state(t)).quiet], [0, 0, 0, true]); await t.page.reload(); await t.until(() => window.LIFE && document.querySelector('#main .pg'), '重新開'); await ready(t); eq([(await state(t)).quiet, await seen(t, '.h-main')], [true, 0]); await t.click('.h-eye'); await real(700); eq([(await state(t)).quiet, await seen(t, '.h-main'), await seen(t, '.h-menu')], [false, 1, 0]); await t.click('.h-eye'); assert.equal(await seen(t, '.h-menu'), 1); });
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

  /* 滿版：五種尺寸。桌邊、打開選單、走到有小選單的地方：字和按鈕都在畫面裡、按得到、彼此不重疊 */
  const clash = t => t.run(() => { const L = [...document.querySelectorAll('.h-main, .h-ok, .h-hint, .h-say.on, .h-left button, .h-now, .h-sleep, .h-radio, .h-menu [data-go], .h-sub.on button, #pill > *, #knock')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && e.innerText + (e.closest('.h-left') ? 'x' : '')).map(e => [e.innerText.trim() || e.className, e.getBoundingClientRect(), e]), out = [];
    L.forEach(([n, a, e], i) => { if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight || e.scrollWidth > e.clientWidth + 1) out.push(n + ' 超出'); if (e.matches('button, a') && !e.contains(document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2))) out.push(n + ' 按不到'); L.slice(i + 1).forEach(([m, b]) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(n + ' 和 ' + m + ' 重疊'); }); }); return out; });
  const busyDay = { now: '2026-03-11T14:20:00+08:00' };
  for (const [name, width, height] of [['手機直', 412, 915], ['手機橫', 915, 412], ['平板直', 800, 1280], ['平板橫', 1280, 800], ['電腦', 1920, 1080]]) demo('滿版', `${name} ${width}x${height}：房間到邊，字和按鈕都在畫面裡、按得到、不重疊`, async t => {
    await t.page.setViewportSize({ width, height }); await t.tick(200); await ready(t);
    eq(await t.run(() => { const r = document.querySelector('#house').getBoundingClientRect(), i = document.querySelector('#house img').getBoundingClientRect(); return [r.x, r.y, r.width, r.height, i.width, i.height]; }), [0, 0, width, height, width, height]);
    await t.run(() => { const a = document.querySelector('.h-radio'); a.textContent = 'Radio Swiss Jazz'; a.href = '#'; }); await real(600); assert.equal(await seen(t, '.h-say.on'), 2); eq(await clash(t), [], '桌邊'); await t.fits(name);
    await t.click('.h-eye'); await real(600); assert.equal(await seen(t, '.h-menu [data-go]'), 10); eq(await clash(t), [], '選單'); await t.tile('gym'); await real(600); eq(await clash(t), [], '小選單');
  }, busyDay);

  demo('聲音', '碰過畫面才開始；鬧鐘出來時讓路；離開首頁就停；可以關', async t => {
    await ready(t); eq((await state(t)).sound.running, false); await t.page.mouse.click(60, 300); await real(300); await t.tick(600); eq((({ running, hush }) => [running, hush])((await state(t)).sound), [true, false]);
    await t.run(() => { window.__a = LIFE.alarm('時間到', '', '知道了'); }); await t.tick(600); eq((await state(t)).sound.hush, true); await t.run(() => __a.press('ok')); await t.tick(600); eq((await state(t)).sound.hush, false);
    await t.run(() => LIFE.go('log')); await t.tick(3000); await real(200); eq((await state(t)).sound.running, false); await t.page.goBack(); await t.tick(300); await real(200); eq((await state(t)).sound.running, true); await t.click('.h-sound'); eq(await t.run(() => [document.querySelector('.h-sound').getAttribute('aria-pressed'), localStorage.getItem('life-house-sound')]), ['false', '0']);
  });
  demo('房間', '直接開功能頁：不載 3D，回房間才載', async (t, D) => { await t.tick(500); assert.ok(!D.files.some(f => /props/.test(f)), '功能頁只墊一張房間的圖，不載 3D 的東西'); await t.btn('房間', 'nav'); await ready(t); eq((await state(t)).spot, 'seat'); }, { at: 'log' });

  /* ---- 桌邊說的話 ---- */
  const at = hm => `2026-03-11T${hm}:00+08:00`, meal = (hm, type) => rawRow('meals', 'meal_' + type, at(hm), { meal_type: type, title: '編的一餐', eaten_pct: 100 }), drink = (hm, ml) => rawRow('water_logs', 'water_' + hm.slice(0, 2), at(hm), { amount_ml: ml }), dose = (k, s, hm) => rawRow('supplement_logs', 'dose_' + k, at(hm), { supplement_code: s, supplement_name: '編的', schedule_code: k, scheduled_at: at(hm), dose_count: 1 }), took = () => [dose('s1_t1', 's1', '08:10'), dose('s2_t1', 's2', '12:40')];
  const watch = (day = '2026-03-11') => rawRow('watch_daily', 'watch_1', day + 'T07:10:00+08:00', { sleep_min: 437, body_battery_latest: 71 }, { source: 'claude' });
  const desk = t => t.run(() => { const s = e => { const x = document.querySelector(e); return x && x.getClientRects().length && getComputedStyle(x).visibility === 'visible' ? x.innerText.replace(/\s+/g, ' ').trim() : ''; }; return { main: s('.h-main'), ok: s('.h-ok'), hint: s('.h-hint'), sleep: s('.h-sleep'), say: [...document.querySelectorAll('.h-says.on .h-say.on')].map(e => e.dataset.say + '：' + e.innerText.replace(/\s+/g, ' ').trim()) }; });
  const told = async t => { await ready(t); await t.tick(400); await real(600); return desk(t); }, day = more => fresh(more, { now: at('14:20') });
  google('桌邊', '三件都有事：最該做的放主要按鈕，其他兩句在東西旁邊；藥盒和水杯跟文字一致', async t => {
    eq(await told(t), { main: '吃午餐 這一餐還沒記', ok: '', hint: '', sleep: '昨晚睡 7 小時 17 分', say: ['cup：今天還沒記喝水', 'pills：還有 3 樣沒吃 都過了時間'].map(x => x.replace('都過了時間', '2 樣過了時間')) });
    const x = (await state(t)).table; eq([x.pills, x.glass, x.food], [[true, true, true], .95, true], '這一餐還沒記：碗裡有飯菜'); await t.click('[data-say=pills]'); eq([(await state(t)).spot, await title(t)], ['pills', '保健品']); await esc(t); await t.click('.h-home'); await t.click('[data-say=cup]'); eq([(await state(t)).spot, await title(t)], ['cup', '喝水']); await esc(t);
    await t.click('.h-home'); await t.click('.h-main'); await t.until(() => location.hash === '#eat', '吃飯'); eq((await state(t)).spot, 'meal');
  }, day(() => ({ watch_daily: [watch()] })));
  google('桌邊', '只剩一件：吃了就輪到下一件；按主要按鈕記完，那句話就不見', async t => {
    eq(await told(t), { main: '喝杯水 水喝了 300 毫升，上一次是 09:10', ok: '', hint: '', sleep: '', say: [] }); eq([(await state(t)).table.glass, (await state(t)).table.food], [.8, false], '吃過了是空碗'); await t.click('.h-main'); eq([(await state(t)).spot, await title(t)], ['cup', '喝水']); await t.btn('記下', 'dialog'); await t.tick(1500); assert.equal(await t.count('dialog'), 0); await t.click('.h-home'); await t.tick(600); await real(600); const d = await desk(t); eq([d.main, d.ok, d.say], ['', '目前沒有要做的事', []]);
  }, day(() => ({ meals: [meal('08:05', 'breakfast'), meal('12:15', 'lunch')], supplement_logs: took(), water_logs: [drink('09:10', 300)], watch_daily: [watch('2026-03-10')] })));
  google('桌邊', '保健品過了時間：優先於喝水；沒設定清單時不說話、藥盒是滿的', async t => { const d = await told(t); eq([d.main, d.say], ['吃保健品 還有 2 樣沒吃，1 樣過了時間', ['cup：今天還沒記喝水']]); eq((await state(t)).table.pills, [false, true, true]); await t.click('.h-main'); eq([(await state(t)).spot, await title(t)], ['pills', '保健品']); }, day(() => ({ meals: [meal('12:15', 'lunch')], supplement_logs: [took()[0]] })));
  google('桌邊', '沒設定保健品清單：不提保健品，藥盒是中性的樣子', async t => { const d = await told(t); eq([d.main, d.ok, d.say], ['', '今天都照顧到了', []]); eq((await state(t)).table.pills, null); }, day(() => ({ supplements: [], supplement_schedule: [], meals: [meal('08:05', 'breakfast'), meal('12:15', 'lunch')], water_logs: [drink('13:30', 200)] })));
  google('桌邊', '錯過的一餐、整天還沒有紀錄：不說都照顧到了', async t => { let d = await told(t); eq([d.main, d.ok], ['', '目前沒有要做的事']); }, fresh(() => ({ supplements: [], supplement_schedule: [], meals: [meal('08:15', 'breakfast')], water_logs: [drink('14:30', 200)] }), { now: at('15:40') }));
  google('桌邊', '還有保健品時刻沒到、整天沒有喝水紀錄：也不說都照顧到了', async t => { const d = await told(t); eq([d.main, d.ok], ['', '目前沒有要做的事']); }, fresh(() => ({ meals: [meal('08:05', 'breakfast')], supplement_logs: [took()[0]], water_logs: [drink('09:50', 200)] }), { now: at('10:00') }));
  google('桌邊', '整天沒有喝水紀錄：晚上不提，也不說都照顧到了', async t => { const d = await told(t); eq([d.main, d.ok], ['', '目前沒有要做的事']); }, fresh(() => ({ supplements: [], supplement_schedule: [], meals: [meal('08:05', 'breakfast'), meal('12:15', 'lunch'), meal('18:20', 'dinner')] }), { now: at('22:30') }));
  google('桌邊', '沒寫餐別的一餐：照吃的時刻算，不會再說還沒記', async t => { const d = await told(t); eq([d.main, d.ok], ['', '今天都照顧到了']); }, fresh(() => ({ supplements: [], supplement_schedule: [], meals: [meal('08:05', 'breakfast'), { ...meal('12:15', 'lunch'), meal_type: '' }], water_logs: [drink('13:30', 200)] }), { now: at('14:20') }));
  google('桌邊', '沒有手錶資料：手錶那圈不畫，也沒有小字', async t => { await told(t); await t.click('.h-eye'); await real(300); eq(await t.run(() => [getComputedStyle(document.querySelector('.h-menu .ring')).display, document.querySelector('.h-menu [data-go=watch] small').textContent]), ['none', '']); }, fresh(() => ({ meals: [] }), { now: at('12:20') }));
  google('桌邊', '選單瓷磚的小字與綠色那一塊照今天的紀錄；手錶那圈是身體電量', async t => { await told(t); await t.click('.h-eye'); await real(400); eq(await t.run(() => Object.fromEntries([...document.querySelectorAll('.h-menu button')].map(b => [b.dataset.go, b.querySelector('small').textContent]).filter(x => x[1]))), { meal: '午餐還沒記', water: '今天 200 毫升', watch: '電量 71，07:10' }); eq(await t.run(() => [...document.querySelectorAll('.h-menu .hot')].map(b => b.dataset.go)), ['meal']); eq(await t.run(() => document.querySelector('.h-menu .ring').style.strokeDasharray.replace(',', '')), '71 100'); }, fresh(() => ({ supplements: [], supplement_schedule: [], meals: [meal('08:05', 'breakfast')], water_logs: [drink('11:30', 200)], watch_daily: [watch()] }), { now: at('12:20') }));
  google('桌邊', '正在吃的一餐最優先；結束還沒記下的也接得回去', async t => {
    await t.run(() => LIFE.go('eat')); await t.run(() => { LIFE.eat.set({ mealId: 'x', title: '編的一餐', type: 'lunch', items: [], start: Date.now() - 6e5, plan: 25, until: null, chew: 12, rest: 6, pauses: [], quiet: true, calm: 1, seen: Date.now() }); LIFE.go('home'); }); let d = await told(t); eq(d.main, '回到這一餐 午餐，14:10 開始'.replace('14:10', await t.run(() => LIFE.hm(LIFE.eat.now.start)))); assert.equal(d.say.length, 2);
    await t.run(() => { LIFE.eat.patch({ end: { at: Date.now(), early: false } }); return LIFE.today.update(); }); d = await told(t); has(d.main, /^接著記這一餐/); await t.click('.h-main'); await t.until(() => location.hash === '#eat', '吃飯');
  }, day());
  row('桌邊', '沒登入：不說話、沒有「都照顧到了」、沒有睡眠，只有「吃飯」和一行細字；按了請登入再進去', () => open({ now: at('16:05') }, async t => {
    await t.page.goto(URL0); await t.until(() => window.google && !document.getElementById('knock').hidden, '開好'); eq(await told(t), { main: '吃飯', ok: '', hint: '登入後會看到今天的紀錄', sleep: '', say: [] }); const x = (await state(t)).table; eq([x.known, x.glass, x.pills], [false, null, null]); await t.click('.h-main'); assert.equal(await t.count('#gate'), 1); await t.click('#gate-signin'); await t.inside(); await t.until(() => location.hash === '#eat', '吃飯');
  }));
  google('桌邊', '讀不到：同樣不說話，「吃飯」照樣進得去；讀到了才開始說', async (t, D) => {
    D.fake.mode = 'offline'; const u = await D.tab(); await u.page.goto(URL0); await u.inside(); eq(await told(u), { main: '吃飯', ok: '', hint: '', sleep: '', say: [] }); await u.click('.h-main'); await u.until(() => location.hash === '#eat', '吃飯'); D.errors.length = 0;
    D.fake.mode = ''; await u.page.goBack(); await u.click('.h-home'); await u.until(() => HOUSE.state.table.known, '讀到'); has((await told(u)).main, /吃午餐/);
  }, day(() => ({ watch_daily: [watch()] })));
  google('桌邊', '資料放太久：當作不知道，不拿舊的說話', async (t, D) => { assert.equal((await state(t)).table.known, true); D.fake.mode = 'offline'; await D.ctx.clock.fastForward(70 * 60000); await t.tick(25000); const d = await told(t); eq([d.main, d.say, d.sleep], ['吃飯', [], '']); D.errors.length = 0; }, day(() => ({ watch_daily: [watch()] })));
  google('桌邊', '身體電量走到手錶那裡才看得到；不是今天的就不顯示', async t => { await ready(t); assert.equal(await t.count('.h-bat.on'), 0); await t.tile('watch'); await esc(t); await real(100); eq(await t.text('.h-bat.on'), '身體電量 71／100，07:10 的資料'); await t.click('.h-home'); assert.equal(await t.count('.h-bat.on'), 0); }, day(() => ({ watch_daily: [watch()] })));

  /* ---- 唱片機的電台：用假的音源替身 ---- */
  const player = () => { window.__radio = []; window.Audio = class extends EventTarget { constructor() { super(); this.volume = 1; this.src = ''; this.log = []; this.currentTime = 0; window.__radio.push(this); } play() { this.log.push('play'); return Promise.resolve(); } pause() { this.log.push('pause'); } load() { this.log.push('load'); } removeAttribute(k) { this.log.push('remove ' + k); if (k === 'src') this.src = ''; } say(e) { this.dispatchEvent(new Event(e)); } }; }, radio = t => t.run(() => { const s = HOUSE.state.sound, a = window.__radio[window.__radio.length - 1]; return { state: s.radio, volume: Math.round(s.volume * 100) / 100, count: window.__radio.length, src: a ? a.src : '', cross: a ? a.crossOrigin : undefined, text: document.querySelector('.h-radio').textContent, href: document.querySelector('.h-radio').getAttribute('href') }; });
  const spin = async t => { await t.click('.h-eye'); await t.click('.h-menu [data-go=more]'); await t.click('dialog button', '唱片機'); await t.tick(300); };
  demo('電台', '點了才連；接通中、播放中、停下真的斷線；不跨站讀取', async (t, D) => {
    await ready(t); eq((await radio(t)).count, 0); await t.run(() => HOUSE.inside.visit('vinyl')); await t.tick(300); let r = await radio(t); eq([r.state, r.src, r.cross, r.text, r.href], ['joining', 'https://stream.srg-ssr.ch/srgssr/rsj/mp3/128', undefined, '接通中', null]);
    await t.run(() => __radio[0].say('playing')); await t.tick(9000); r = await radio(t); eq([r.state, r.text, r.href], ['on', 'Radio Swiss Jazz', 'https://www.radioswissjazz.ch/en']); assert.match(await t.text('.h-sub.on'), /停下電台/);
    await t.click('.h-sub.on [data-do=record]'); r = await radio(t); eq([r.state, r.src, r.text], ['off', '', '']); eq(await t.run(() => __radio[0].log), ['play', 'pause', 'remove src', 'load']); await t.run(() => __radio[0].say('error')); await t.tick(9000); eq([(await radio(t)).count, await t.count('.h-note.on')], [1, 0]); assert.ok(!D.files.some(f => /srg/.test(f)));
  }, { init: player });
  demo('電台', '接不上：8 秒沒聲音、出錯、播到一半斷掉，都說清楚並停下，不自動重試；離線不連', async t => {
    await ready(t); await spin(t); await t.tick(7000); eq((await radio(t)).state, 'joining'); await t.tick(1500); eq([(await radio(t)).state, await t.text('.h-note.on')], ['off', '電台現在接不上']); await t.tick(30000); eq((await radio(t)).count, 1);
    await spin(t); await t.run(() => __radio[1].say('error')); await t.tick(100); eq([(await radio(t)).state, await t.text('.h-note.on')], ['off', '電台現在接不上']); await spin(t); await t.run(() => { __radio[2].say('playing'); __radio[2].say('waiting'); }); await t.tick(8500); eq((await radio(t)).state, 'off');
    await t.run(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })); await spin(t); eq([(await radio(t)).count, await t.text('.h-note.on')], [3, '現在沒有網路，電台放不了']);
  }, { init: player });
  demo('電台', '放著時走開再點唱片機：不會被關掉，小選單是「停下電台」，按一次就停', async t => {
    await ready(t); await spin(t); await t.run(() => __radio[0].say('playing')); await t.tick(600); await t.run(() => HOUSE.inside.visit('sea')); await t.tick(600); await t.run(() => HOUSE.inside.visit('vinyl')); await t.tick(600); eq([(await radio(t)).state, (await t.text('.h-sub')).trim()], ['on', '停下電台']); await t.click('.h-sub button'); await t.tick(600); eq([(await radio(t)).state, (await t.text('.h-sub')).trim()], ['off', '放爵士電台']);
  }, { init: player });
  demo('電台', '開始午休就斷線，不在背後用流量', async t => {
    await ready(t); await spin(t); await t.run(() => __radio[0].say('playing')); await t.tick(1500); eq((await radio(t)).state, 'on'); await t.run(() => { LIFE.track.live = () => true; }); await t.tick(1000); const r = await radio(t); eq([r.state, r.src], ['off', '']);
  }, { init: player });
  demo('電台', '進功能頁、切到別的分頁照常播；鬧鐘出來時讓路、結束恢復；關聲一起停', async t => {
    await ready(t); await spin(t); await t.run(() => __radio[0].say('playing')); await t.tick(1500); const loud = (await radio(t)).volume; assert.ok(loud > .2 && loud < .6); await t.run(() => LIFE.go('log')); await t.tick(3000); eq([(await radio(t)).state, (await radio(t)).volume], ['on', loud]);
    await t.run(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await t.tick(3000); eq((await radio(t)).state, 'on'); await t.run(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await t.run(() => { window.__a = LIFE.alarm('時間到', '', '知道了'); }); await t.tick(2500); eq([(await radio(t)).volume, (await radio(t)).state], [0, 'on']); await t.run(() => __a.press('ok')); await t.tick(2500); eq((await radio(t)).volume, loud);
    await t.page.goBack(); await t.tick(300); await t.click('.h-sound'); eq([(await radio(t)).state, (await radio(t)).src], ['off', '']); await t.click('.h-sound'); await t.tick(500); eq((await radio(t)).count, 1);
  }, { init: player });

  for (const [width, height] of [[360, 640], [412, 915], [800, 1280], [1280, 800]]) demo('滿版', `系統字放大 1.3 倍，${width}x${height}：小標和小選單不折行、不疊在一起、不超出`, async t => {
    await t.page.setViewportSize({ width, height }); await t.tick(200); await ready(t); await t.click('.h-eye'); await real(100); eq(await t.run(() => [document.querySelector('[data-go=body]').innerText.trim(), document.querySelector('[data-go=body]').getAttribute('aria-label')]), ['身體', '身體感覺']);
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
    await t.click('.h-home'); await walked(t); eq((await state(t)).spot, 'seat');
  }, { gl: true });
  const swipe = async (t, dy) => { await t.page.mouse.move(195, 330); await t.page.mouse.down(); for (let i = 1; i <= 4; i++) { await t.page.mouse.move(196, 330 + dy * i / 4); await t.D.ctx.clock.runFor(16); } await t.page.mouse.up(); await walked(t); };
  demo('房間 3D', '從桌邊開始；往下滑看整間、往上滑坐回去；桌上的東西直接點；話不出畫面', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); eq((await state(t)).spot, 'seat'); await real(600); assert.equal(await seen(t, '.h-say.on'), 2); eq(await clash(t), []); const lit = () => t.run(() => Object.keys(HOUSE.inside.GM).filter(k => /^pill/.test(k)).map(k => HOUSE.inside.GM[k].visible ? 1 : 0).join('')); assert.equal(await lit(), '011100000000');
    await swipe(t, 220); eq((await state(t)).spot, 'door'); assert.equal(await seen(t, '.h-main'), 1); assert.equal(await seen(t, '.h-says.on'), 0); await swipe(t, -220); eq((await state(t)).spot, 'seat'); eq(await t.run(() => !!(history.state && history.state.house)), false, '坐回來就不用多按一次返回');
    { const [x, y] = await t.run(() => { const { cam, V3 } = HOUSE.inside, p = V3(.35, 2.05, 1.75).project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }); await t.page.mouse.click(x, y); await walked(t); eq((await state(t)).spot, 'sea', '點玻璃門就去看海'); await t.click('.h-home'); await walked(t); }
    for (const [k, want] of [['pills', '保健品'], ['cup', '喝水']]) { const [x, y] = await t.run(k => { const { cam, META, V3 } = HOUSE.inside, p = V3(...META.P[k]).project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }, k); await t.page.mouse.click(x, y); await walked(t); eq([(await state(t)).spot, await title(t)], [k, want]); await esc(t); await t.click('.h-home'); await walked(t); }
  }, { gl: true, ...busyDay });
  demo('房間 3D', '陽台：抬頭看得到頭頂；點星出介紹，五種收法；返回鍵先收介紹再離開', async t => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); await there(t, 'sea'); await walked(t); eq((await state(t)).spot, 'sea');
    const deg = () => t.run(() => HOUSE.inside.st.pitch * 180 / Math.PI), card = () => t.count('.h-star.on'), up = async () => { for (let i = 0; i < 6; i++) { await t.page.mouse.move(195, 200); await t.page.mouse.down(); for (let j = 1; j <= 4; j++) { await t.page.mouse.move(195, 200 + j * 90); await t.D.ctx.clock.runFor(120); } await t.D.ctx.clock.runFor(200); await t.page.mouse.up(); await t.tick(100); } };
    await up(); assert.ok(Math.abs(await deg() - 86) < .5, '仰角 ' + await deg());
    const star = async () => { for (const y of [260, 420, 160, 340]) for (const x of [195, 90, 300, 140, 250]) { await t.page.mouse.click(x, y); await t.tick(300); if (await card()) return [x, y]; } throw new Error('沒點到星'); };
    await star(); await real(700); assert.ok((await t.text('.h-star .n')).length); await t.tick(4000); await t.click('.h-star button', '收起'); assert.equal(await card(), 0); eq((await state(t)).spot, 'sea');
    await star(); await t.tick(4000); await t.page.goBack(); await t.tick(300); eq([await card(), (await state(t)).spot], [0, 'sea']); await star(); await t.tick(26000); assert.equal(await card(), 0, '25 秒自己收');
    { const p = await star(); await t.tick(4000); await t.page.mouse.click(...p); await t.tick(300); assert.equal(await card(), 0, '再點一下天空就收'); eq((await state(t)).spot, 'sea'); }
    await star(); await t.page.keyboard.press('Escape'); await t.tick(200); eq([await card(), (await state(t)).spot], [0, 'sea']); await t.page.goBack(); await walked(t); eq((await state(t)).spot, 'seat');
  }, { gl: true, now: '2026-03-11T21:40:00+08:00' });
  demo('房間 3D', '走到一半：按返回鍵是回桌邊，不會離開；繪圖中斷時換成靜態圖，按鈕照樣能用', async (t, D) => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); await there(t, 'sea'); await D.ctx.clock.runFor(300); assert.equal((await state(t)).walking, true); await t.page.goBack(); await walked(t); eq((await state(t)).spot, 'seat'); assert.match(t.page.url(), /\/life\//);
    await there(t, 'sea'); await D.ctx.clock.runFor(300); assert.equal((await state(t)).walking, true); await t.run(() => HOUSE.inside.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()); await t.until(() => HOUSE.state.still === 'none', '靜態圖'); await t.tick(500); await real(500); const s = await state(t); eq([s.walking, s.spot], [false, 'sea']);
    await t.click('.h-eye'); await real(500); assert.equal(await t.count('.h-menu.away'), 0); await t.click('.h-eye'); await t.click('.h-home'); await t.tick(500); await real(500); eq((await state(t)).spot, 'seat'); assert.equal(await seen(t, '.h-main'), 1); D.errors.length = 0;
  }, { gl: true, ...busyDay });
  demo('房間 3D', '載入途中繪圖中斷：換成靜態圖，選單打得開', async (t, D) => {
    await ready(t); for (let i = 0; i < 30; i++) { await D.ctx.clock.runFor(200); await real(40); } const s = await state(t); eq([await t.run(() => window.__lost), s.still, s.walking], [1, 'none', false]); await t.click('.h-eye'); await real(500); assert.equal(await t.count('.h-menu.away'), 0); assert.equal(await t.run(() => [...document.querySelectorAll('.h-menu [data-go]')].filter(e => e.offsetWidth).length), 10); D.errors.length = 0;
  }, { gl: true, ...busyDay, init: "(()=>{const d=WebGL2RenderingContext.prototype.linkProgram;let n=0;WebGL2RenderingContext.prototype.linkProgram=function(p){d.call(this,p);if(++n===3){window.__lost=1;this.getExtension('WEBGL_lose_context').loseContext();}};})()" });
  demo('房間 3D', '走到一半去了別頁才中斷：不會在別頁跳出面板', async (t, D) => {
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); await t.tile('money'); await D.ctx.clock.runFor(200); await t.run(() => LIFE.go('log')); await t.tick(400); await t.run(() => HOUSE.inside.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()); await real(700); await t.tick(700); eq([await t.run(() => location.hash), await t.count('dialog')], ['#log', 0]); D.errors.length = 0;
  }, { gl: true, ...busyDay });
  row('更新', '瀏覽器還留著舊頁面：自己重新整理一次就對上，不會一直重來', () => open({ now: at('10:05') }, async (t, D) => {
    let n = 0, old = 1; await D.ctx.route(u => u.origin === 'https://site.test' && /\/life\/$/.test(u.pathname), async r => { n++; if (n > old) return r.fallback(); await r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><html><body><section id="gate"></section><script src="./version.js"></script></body></html>' }); });
    await t.page.goto(URL0); await t.until(() => window.HOUSE && HOUSE.state.loaded, '新頁面'); eq(n, 2); await t.run(() => sessionStorage.clear()); n = 0; old = 9; await t.page.goto(URL0); await real(2500); eq(n, 2); D.errors.length = 0;
  }));
  demo('房間 3D', 'App 放到背景、繪圖被系統收走又還回來：自動接著畫，還能走動；走到一半的、還在換時段的也是', async t => {
    const lose = () => t.run(() => { window.__x = HOUSE.inside.renderer.getContext().getExtension('WEBGL_lose_context'); window.__x.loseContext(); }), back = async () => { await t.run(() => window.__x.restoreContext()); await t.until(() => !HOUSE.state.still, '接著畫'); await t.tick(300); }, view = () => t.run(() => [document.querySelector('#house canvas').hidden, document.querySelector('#house>img').hidden, document.documentElement.dataset.house]);
    await ready(t); await t.run(() => { HOUSE.inside.keep = true; }); await walked(t); await lose(); await t.until(() => HOUSE.state.still === 'none', '靜態圖'); await real(300); eq(await view(), [true, false, 'still']); await back(); eq(await view(), [false, true, 'live']); const n = await t.run(() => HOUSE.inside.renderer.info.render.frame); await t.tick(600); assert.ok(await t.run(() => HOUSE.inside.renderer.info.render.frame) > n, '有在畫');
    await there(t, 'sea'); await t.D.ctx.clock.runFor(300); await lose(); await t.until(() => HOUSE.state.still === 'none', '又中斷'); await real(300); await back(); const s = await state(t); eq([s.walking, s.spot], [false, 'sea']); await t.click('.h-home'); await walked(t); eq((await state(t)).spot, 'seat');
    const off = () => t.run(() => { const s = HOUSE.inside.st, P = HOUSE.inside.spots()[s.spot].pos; return Math.hypot(s.x - P[0], s.y - P[1], s.z - P[2]) < .03; });
    await there(t, 'sea'); await t.D.ctx.clock.runFor(300); await lose(); await real(300); await back(); eq([(await state(t)).spot, await off()], ['sea', true], '走到一半：人要真的站到那裡'); await lose(); await real(300); await t.click('.h-home'); await t.tick(200); await back(); eq([(await state(t)).spot, await off()], ['seat', true], '中斷時按回桌邊'); await lose(); await real(300); await t.tile('nap'); await esc(t); await back(); eq([(await state(t)).spot, await off()], ['nap', true], '中斷時去了別處'); await t.click('.h-home'); await walked(t);
    await t.run(() => LIFE.go('log')); await t.tick(300); await lose(); await real(300); await back(); eq((await state(t)).running, false, '在別的頁不畫'); await t.page.goBack(); await t.until(() => document.documentElement.dataset.at === 'home', '回房間'); await t.tick(400); eq([(await state(t)).running, await view()], [true, [false, true, 'live']]);
  }, { gl: true });
  demo('房間 3D', '載入途中繪圖中斷又還回來：接著載好、能走動，過了逾時也不會換回靜態圖', async (t, D) => {
    await t.until(() => window.__x, '中斷'); await real(800); await t.tick(300); await t.run(() => window.__x.restoreContext()); await real(1200); await t.until(() => HOUSE.state.loaded && !HOUSE.state.still, '接著畫'); await D.ctx.clock.fastForward(60000); await real(300); await t.tick(600); eq([(await state(t)).still, await t.run(() => document.querySelector('#house canvas').hidden)], ['', false]); await t.tile('money'); await walked(t); eq((await state(t)).spot, 'money');
  }, { gl: true, init: "(()=>{const d=WebGL2RenderingContext.prototype.linkProgram;let n=0;WebGL2RenderingContext.prototype.linkProgram=function(p){d.call(this,p);if(++n===5&&!window.__x){window.__x=this.getExtension('WEBGL_lose_context');window.__x.loseContext();}};})()" });
};

