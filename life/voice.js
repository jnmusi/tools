/* 語音引導：把口白稿排進一個動作的秒數裡，用瀏覽器內建的語音念（或放錄音檔）。口白稿在 voice-lines.js。
   var g = LIFE.voice.guide({ code, name, motion, sec, side, tip }, { first, last }); g.tick(第幾秒) g.breath('吸') g.half() g.pause() g.resume() g.stop()
   原則：一次只念一句，句子之間留空；念不完的不硬塞；倒數不等口白 */
'use strict';
LIFE.voice = (function () {
  var L = LIFE.VOICE, KEY = 'stretch-voice', RATES = { slow: .78, mid: .9, fast: 1.05 }, S = window.speechSynthesis, voice = null, dead = '', slow = 1, now = null, seq = 0, ear = null;
  var set = function () { return Object.assign({ on: true, rate: 'mid' }, LIFE.keep(KEY)); }, rate = function () { return RATES[set().rate] || RATES.mid; };
  /* 挑聲音：台灣中文 → 其他國語；同語言裡先挑裝在這台的、名字看得出是高品質的。粵語不用 */
  var score = function (v) { var l = String(v.lang).replace('_', '-').toLowerCase(), n = String(v.name).toLowerCase(), p = /^(zh-tw|cmn-tw|zh-hant-tw|zh-hant$|cmn-hant-tw)/.test(l) ? 100 : /^(zh-cn|cmn|zh-hans|zh$)/.test(l) ? 40 : 0; if (!p || /hk|yue|cantonese|粵/.test(l + n)) return 0; return p + (v.localService ? 20 : 0) + (/natural|enhanced|premium|neural|network|google/.test(n) ? 8 : 0) + (v.default ? 1 : 0); };
  var pick = function (list) { return Array.from(list || []).map(function (v) { return [score(v), v]; }).filter(function (x) { return x[0]; }).sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; })[0] || null; };
  /* 有沒有這一句的錄音（在自己雲端硬碟的語音包裡）；recs：這一串是不是每句都有 */
  var rec = function (x) { var V = LIFE.rehab && LIFE.rehab.voice; return tape && V && V.desk ? V.desk(x[0], x[1]) : null; }, recs = function (L) { var R = L.map(rec); return R.length && R.every(Boolean) ? R : null; }, tape = false, pace = function () { return rate() / RATES.mid; };
  /* 先接錄音，最多等四秒；沒有錄音才靠內建語音 */
  var ready = function () {
    var R = LIFE.rehab && LIFE.rehab.deskReady, t = R ? Promise.race([R().catch(function () { return false; }), new Promise(function (r) { setTimeout(r, 4000, false); })]) : Promise.resolve(false); if (R) R().then(function (x) { if (x && !tape) { tape = true; changed(); } }, function () {});
    return Promise.all([t, tts()]).then(function (x) { tape = tape || !!x[0]; return tape || x[1]; });
  };
  /* 聲音清單常常晚一點才到，最多等一秒半 */
  var tts = function () {
    if (!S || !window.SpeechSynthesisUtterance) { dead = '這個瀏覽器不會念字'; return Promise.resolve(false); } if ((voice = pick(S.getVoices()))) return Promise.resolve(true);
    return new Promise(function (res) { var end = function () { clearTimeout(id); S.removeEventListener('voiceschanged', look); voice = pick(S.getVoices()); res(!!voice); }, look = function () { if (pick(S.getVoices())) end(); }, id = setTimeout(end, 1500); S.addEventListener('voiceschanged', look); });
  };
  var why = function () { return tape ? '' : dead || (voice ? '' : '這台沒有中文語音'); }, able = function () { return tape || !dead && !!voice; };
  /* 念這句大約幾秒。slow 是這台實際念的快慢，念過幾句就會準 */
  var guess = function (t) { var n = t.replace(/[，。；、！？\s]/g, '').length, p = (t.match(/[，；、]/g) || []).length, d = (t.match(/[。！？]/g) || []).length; return (.35 + n * .235 + p * .2 + d * .35) / rate() * slow; };
  /* 一串口白幾秒：錄音用實際長度，不然用估的 */
  var cost = function (it) { var R = recs(it); return R ? R.reduce(function (n, r) { return n + r.sec / pace(); }, 0) + .1 * (it.length - 1) : guess(it.map(function (x) { return x[1]; }).join('，')); };
  var hush = function () { seq++; now = null; if (ear) { ear.pause(); ear = null; } if (S && (S.speaking || S.pending)) S.cancel(); };
  /* 念一串 [[鍵, 字]…]。有錄音檔的放檔，其他合成一句念 */
  var say = function (items, end) {
    var had = S && (S.speaking || S.pending) || ear; hush(); var my = seq, text = items.map(function (x) { return x[1]; }).join('，').replace(/([。！？])，/g, '$1'), t0 = Date.now(); now = { text: text, items: items, at: t0 };
    var fin = function () { if (my !== seq) return; now = null; if (end) end(); };
    if (items.every(function (x) { return L.files[x[0]]; })) { var i = 0, go = function () { if (my !== seq) return; if (i >= items.length) { ear = null; fin(); return; } ear = new Audio('./' + L.files[items[i++][0]]); ear.onended = go; ear.onerror = go; Promise.resolve(ear.play()).catch(go); }; go(); return; }
    var R = recs(items); if (R) { /* 錄音：先把整串備好再放，句子之間才不會斷；拿不到就改用內建語音 */
      Promise.all(R.map(function (r) { return LIFE.rehab.pack.url(r.file); })).then(function (U) { var i = 0, go = function () { if (my !== seq) return; if (i >= U.length) { ear = null; fin(); return; } ear = new Audio(U[i++]); ear.playbackRate = pace(); ear.onended = go; ear.onerror = go; Promise.resolve(ear.play()).catch(go); }; go(); }, function () { if (my === seq) speak(); }); return; }
    speak(); function speak() {
    if (dead || !voice) { now = null; return; }
    var u = new SpeechSynthesisUtterance(text), began = 0; u.voice = voice; u.lang = voice.lang.replace('_', '-'); u.rate = rate(); LIFE.voice.kept = u; /* 留著參照，不然有的版本念到一半會被回收 */
    u.onstart = function () { began = Date.now(); }; u.onend = function () { if (my === seq && began && text.length > 7) { var r = (Date.now() - began) / 1000 / (guess(text) / slow); if (r > .5 && r < 2.2) slow = slow * .6 + r * .4; } fin(); };
    u.onerror = function (e) { if (my !== seq || /interrupted|canceled/.test(e.error)) return; if (/not-allowed|unavailable|language|voice/.test(e.error)) { dead = e.error === 'not-allowed' ? '瀏覽器擋住了語音' : '這台的語音用不了'; changed(); } fin(); };
    setTimeout(function () { if (my !== seq) return; S.speak(u); setTimeout(function () { if (my === seq && !began && !dead && now) { dead = '語音沒有回應'; hush(); changed(); } }, 4000); }, had ? 80 : 0); /* 剛取消就馬上念，有的版本會吃掉 */
    }
  };
  var changed = function () { document.dispatchEvent(new Event('life-voice')); };

  /* 排口白：回 [{ at 第幾秒, k 種類, items, wait 可以等上一句多久 }]。保證必念的幾句彼此不撞；放不下的做法改念短的，再不行就只念名稱 */
  var plan = function (a, o) {
    o = o || {}; var M = L.moves[a.motion] || null, c = L.common, m = M || (a.known && a.tip ? { how: a.tip, mid: c.mid, other: c.other, end: c.end } : c), id = M ? a.motion : 'common', out = [], half = a.side ? a.sec / 2 : 0, end = a.sec, cut = half || a.sec;
    var head = [[o.first ? 'first' : o.last ? 'last' : 'next', o.first ? L.first : o.last ? L.last : L.next], ['name.' + a.code, a.name + '。']], fits = function (it, from, to) { return from + cost(it) <= to; };
    if (a.sec >= 9) out.push({ at: end - Math.min(a.sec * .3, cost([[id + '.end', m.end]]) + .5), k: 'end', items: [[id + '.end', m.end]], wait: .8 }); var stop = out.length ? out[0].at : end;
    var n = a.sec >= 24 ? 10 : a.sec >= 14 ? 5 : 0; if (n && end - n + cost([['left' + n, L['left' + n]]]) + .35 <= stop) { out.push({ at: end - n, k: 'left', items: [['left' + n, L['left' + n]]], wait: 1.2 }); stop = end - n; } if (!half) cut = Math.min(cut, stop);
    if (half) { var b = [['half', L.half]], w = b.concat([[id + '.other', m.other || c.other]]); out.push({ at: half, k: 'half', items: fits(w, half, stop - .6) ? w : b, wait: 1 }); }
    var how = [[id + '.how', m.how]], brief = [[id + '.how1', m.how.split(/[。；]/)[0] + '。']], room = cut - .8, open = fits(head.concat(how), .4, room) ? head.concat(how) : !recs(head) && fits(head.concat(brief), .4, room) ? head.concat(brief) : head;
    out.push({ at: .4, k: 'open', items: open, wait: 0 }); var after = .4 + cost(open);
    if (!a.paced && !half) { var at = Math.max(after + 2, (after + cut) / 2 - 1); if (fits([[id + '.mid', m.mid]], at, cut - 1)) out.push({ at: at, k: 'mid', items: [[id + '.mid', m.mid]], wait: 1 }); }
    return out.sort(function (x, y) { return x.at - y.at; });
  };
  /* 一個動作的引導。時間由外面給，所以暫停就停、跳過就換 */
  var guide = function (a, o) {
    var P = plan(a, o), t = 0, i = 0, off = false, held = null, spoke = {}, free = 0, word = '', G;
    var due = function () { return i < P.length ? P[i].at : a.sec; }, talk = function (c) { G.said.push([Math.round(t * 10) / 10, c.k, c.items.map(function (x) { return x[1]; }).join('，')]); say(c.items, function () { free = t + .7; }); };
    G = { plan: P, said: [], tick: function (s) {
      if (off || held) return; t = s; while (i < P.length && t >= P[i].at) { var c = P[i], late = t - c.at; if (late > c.wait + 2) { i++; continue; } if (now && late < c.wait) return; if (now && c.k === 'end') { i++; continue; } i++; talk(c); return; }
    }, breath: function (w) { /* 跟著畫面的吸吐念：上一句念完、離下一句還夠遠才念 */
      if (off || held || !w || w === word) return; word = w; var k = w === '吸' ? 'in' : 'out', one = spoke[k] ? k : k + '1'; if (now || i === 0 || t < free || t + cost([[one, L[one]]]) + .7 > due()) return; spoke[k] = 1; talk({ k: 'breath', items: [[one, L[one]]] });
    }, pause: function () { held = now && now.items.length ? now : { items: [] }; hush(); }, resume: function () { /* 被切斷的那句，時間還夠就從頭再念 */
      if (!held) return; var x = held.items, r = [['resume', L.resume]], w = r.concat(x); held = null; var ok = x.length && t + cost(w) + .5 < due(); if (t + 1.5 < due()) talk({ k: 'resume', items: ok ? w : r });
    }, stop: function () { off = true; hush(); } };
    return G;
  };
  return { KEY: KEY, set: set, keep: function (v) { LIFE.keep(KEY, Object.assign(set(), v)); }, on: function () { return set().on && able(); }, ready: ready, pick: pick, why: why, able: able, near: function () { return !tape && voice && score(voice) < 100; }, guess: guess, plan: plan, guide: guide, hush: hush, say: say, sample: function () { dead = ''; say(tape ? [['neck_side.how', L.moves.neck_side.how]] : [['sample', L.sample]]); } };
})();
