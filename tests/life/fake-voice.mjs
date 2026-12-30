// 假的喇叭與假的語音：跟著測試時鐘走，才測得到「鎖屏十分鐘」「來電打斷」。放進情境的 init。
/** window.Audio 換成假的。__audio.mode：ok 正常、blocked 要先點一下、dead 頁面被停住（聲音不走）；__audio.cut() 系統把聲音停掉；__audio.log 記播放與跳到哪 */
export const fakeAudio = () => {
  const A = window.__audio = { mode: 'ok', all: [], log: [], cards: [] }; const make = URL.createObjectURL.bind(URL); A.blobs = new Map(); URL.createObjectURL = b => { const u = make(b); A.blobs.set(u, b); return u; };
  window.Audio = class extends EventTarget {
    constructor(src) { super(); this.paused = true; this.ended = false; this.seeking = false; this._t = 0; this._src = src || ''; A.all.push(this); setInterval(() => { if (this.paused || A.mode === 'dead') return; const n = Date.now(); this._t += (n - this._n) / 1000; this._n = n; this.dispatchEvent(new Event('timeupdate')); }, 250); }
    get src() { return this._src; } set src(v) { this._src = v; this._t = 0; this.paused = true; } removeAttribute() { this._src = ''; } load() {}
    get currentTime() { return this._t; } set currentTime(v) { A.log.push('跳到 ' + Math.round(v)); this._t = v; }
    play() { if (A.mode === 'blocked') return Promise.reject(new DOMException('x', 'NotAllowedError')); if (this.paused) { this.paused = false; this._n = Date.now(); A.log.push('播'); } return Promise.resolve(); }
    pause() { if (this.paused) return; this.paused = true; A.log.push('停'); setTimeout(() => this.dispatchEvent(new Event('pause')), 0); }
  };
  A.on = () => A.all.filter(a => !a.paused && a._src).length; A.cut = () => A.all.forEach(a => a.pause());
};
/** speechSynthesis 換成假的：一個字 0.2 秒。__tts.said 念過的、__tts.cut 被切斷幾次；__tts.none 沒有中文語音 */
export const fakeVoice = () => {
  const T = window.__tts = { said: [], cut: 0, voices: [{ name: 'B', lang: 'en-US', localService: true }, { name: 'zh-HK', lang: 'zh_HK', localService: true }, { name: 'C', lang: 'zh-CN', localService: true }, { name: 'TW', lang: 'zh_TW', localService: true }] };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; let cur = null, id = 0;
  const S = new EventTarget(); Object.assign(S, { getVoices: () => T.voices, speak(u) { if (T.mode === 'dead') return; if (T.mode === 'deny') { setTimeout(() => u.onerror({ error: 'not-allowed' }), 10); return; } cur = u; S.speaking = true; T.said.push({ t: Date.now(), text: u.text, rate: u.rate, lang: u.lang, voice: u.voice && u.voice.name }); u.onstart && u.onstart(); id = setTimeout(() => { S.speaking = false; cur = null; u.onend && u.onend(); }, u.text.length * 200 / u.rate); }, cancel() { if (!cur) return; const u = cur; clearTimeout(id); cur = null; S.speaking = false; T.cut++; setTimeout(() => u.onerror && u.onerror({ error: 'interrupted' }), 0); }, speaking: false, pending: false });
  Object.defineProperty(window, 'speechSynthesis', { value: S, configurable: true });
};
