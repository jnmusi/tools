/* 早晚復健的語音：台詞在試算表（rehab_cues），聲音是登入後才拿得到的原檔。這裡只管挑哪一句、排隊播、把字放到畫面上。
   LIFE.rehab.voice.load(列) 收台詞；use(fn) 接聲音來源：fn(檔名) 回 Promise<網址或 null>。沒有聲音的句子只顯示字，照字數等一下再往下 */
'use strict';
LIFE.rehab.voice = (function () {
  var by = {}, turn = {}, src = null, urls = {}, friend = false, seq = 0, ear = null, held = null, V = { log: [], show: null, busy: false };
  V.load = function (rows) { by = {}; (rows || []).forEach(function (r) { (by[r.cue_group] = by[r.cue_group] || []).push(r); }); };
  V.real = false; V.use = function (fn) { src = fn; urls = {}; V.real = !!fn; }; V.friend = function (x) { if (x !== undefined) friend = !!x; return friend; }; V.has = function (g) { return !!by[g]; };
  /* 同一個情境有好幾句就輪流；戴耳機才用友善版，沒有友善版就用平常的 */
  V.pick = function (g) { var L = by[g] || [], F = friend ? L.filter(function (r) { return r.tone === 'friend'; }) : [], P = F.length ? F : L.filter(function (r) { return r.tone === 'plain'; }); if (!P.length) return null; var k = g + (F.length ? '+' : ''), i = turn[k] = ((turn[k] === undefined ? -1 : turn[k]) + 1) % P.length; return P[i]; };
  var url = function (r) { if (!src || !r.file_name) return Promise.resolve(null); return urls[r.file_name] || (urls[r.file_name] = Promise.resolve(src(r.file_name)).catch(function () { delete urls[r.file_name]; return null; })); };
  V.hush = function () { seq++; V.busy = false; held = null; if (ear) { ear.pause(); ear = null; } };
  /* 依序念幾句，全部念完叫 end。念新的會蓋掉舊的 */
  V.say = function (groups, end) {
    V.hush(); var my = seq, L = [].concat(groups).map(V.pick).filter(Boolean), i = 0; V.busy = true;
    var go = function () {
      if (my !== seq) return; if (i >= L.length) { V.busy = false; if (end) end(); return; } var r = L[i++], once = false, on = function () { if (once || my !== seq) return; once = true; ear = null; go(); }; V.log.push(r.cue_code); if (V.log.length > 300) V.log.shift(); if (V.show) V.show(r.cue_text);
      url(r).then(function (u) { if (my !== seq) return; var wait = function () { setTimeout(on, 1000 * (.5 + String(r.cue_text).length * .2)); }; if (!u) { wait(); return; } ear = new Audio(u); ear.onended = on; ear.onerror = wait; Promise.resolve(ear.play()).catch(wait); });
    }; go();
  };
  /* 起身伸展的錄音：台詞表裡情境寫「desk.鍵」。字要和現在要念的一樣才算（動作改過名字就不拿舊錄音念） */
  var bare = function (t) { return String(t || '').replace(/[\s，。；、！？]/g, ''); };
  V.desk = function (key, text) { var r = (by['desk.' + key] || []).find(function (x) { return x.file_name && bare(x.cue_text) === bare(text); }), s = r && LIFE.rehab.pack.sec(r.file_name); return s ? { file: r.file_name, sec: s } : null; };
  V.deskFiles = function () { return Object.keys(by).filter(function (k) { return k.indexOf('desk.') === 0; }).map(function (k) { return by[k][0].file_name; }); };
  /* 這些情境可能念到的檔（輪流的每一句都算），先讀好用 */
  V.files = function (groups) { return [].concat.apply([], groups.map(function (g) { var L = by[g] || [], F = friend ? L.filter(function (r) { return r.tone === 'friend'; }) : []; return (F.length ? F : L.filter(function (r) { return r.tone === 'plain'; })).map(function (r) { return r.file_name; }); })); };
  V.pause = function () { if (ear) { held = ear; ear.pause(); } }; V.resume = function () { if (held && held === ear) Promise.resolve(ear.play()).catch(function () {}); held = null; };
  return V;
})();
