// 載入畫面：一把「一天的時刻尺」，讀到哪、刻度就亮到哪。每日行程（day/）開頁與會議（day/meeting/）第一次進去共用。
// 進度照實際讀完的項目走；項目之間只慢慢往前挪、不超過下一站（cap），不會假裝讀完。
// 只碰畫面，不讀寫任何資料。
const N = 49; // 24 小時，半小時一格
const CSS = `.ldr{width:100%}.ldr .ldr-k{display:flex;align-items:flex-end;justify-content:space-between;height:34px;margin:0 0 14px}
.ldr .ldr-k i{width:2px;height:13px;border-radius:2px;background:var(--line);transform-origin:50% 100%;transition:background-color .25s,scale .45s cubic-bezier(.2,.9,.25,1)}
.ldr .ldr-k i[data-h]{height:20px}.ldr .ldr-k i[data-on]{background:var(--acc)}.ldr .ldr-k i[data-w="1"]{scale:1 1.6}.ldr .ldr-k i[data-w="2"]{scale:1 1.3}
.ldr .ldr-l{display:flex;justify-content:space-between;gap:12px;margin:0;font-size:14.5px;line-height:1.5;color:var(--mute);letter-spacing:0}.ldr .ldr-l b{font-weight:500;color:var(--ink);font-variant-numeric:tabular-nums}
.ldr .ldr-s{margin:18px 0 0;font-size:14px;line-height:1.5;color:var(--mute)}.ldr .ldr-s button{font:inherit;font-size:15px;font-weight:500;color:var(--acc);background:none;border:0;padding:10px 0;min-height:44px;cursor:pointer;text-decoration:underline;text-underline-offset:4px}
@media(prefers-reduced-motion:reduce){.ldr .ldr-k i{transition:none}.ldr .ldr-k i.a,.ldr .ldr-k i[data-w="2"]{scale:none}}`;

/** @param {Element} host 放進度的元素；回傳 { to, done, reset, slow } */
export function mountLoading(host) {
  if (!document.getElementById('ldr-css')) { const s = document.createElement('style'); s.id = 'ldr-css'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'ldr'; el.setAttribute('role', 'progressbar'); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '100');
  el.innerHTML = '<div class="ldr-k" aria-hidden="true">' + Array.from({ length: N }, (_, i) => '<i' + (i % 12 ? '' : ' data-h') + '></i>').join('') + '</div><p class="ldr-l"><span></span><b></b></p><div class="ldr-s" hidden></div>';
  host.appendChild(el);
  const T = [...el.querySelectorAll('.ldr-k i')], lab = el.querySelector('.ldr-l span'), num = el.querySelector('.ldr-l b'), sl = el.querySelector('.ldr-s');
  let cur = 0, goal = 0, cap = 0, raf = 0, last = 0, drawn = -1, end = null;
  const draw = () => {
    const p = Math.floor(cur); if (p === drawn) return; drawn = p;
    const k = Math.round(p / 100 * (N - 1)), run = p > 0 && p < 100;
    T.forEach((t, i) => { t.toggleAttribute('data-on', p > 0 && i <= k); const w = run && Math.abs(i - k) < 2 ? (i === k ? '1' : '2') : ''; if (w) t.dataset.w = w; else delete t.dataset.w; });
    num.textContent = p + '%'; el.setAttribute('aria-valuenow', String(p));
  };
  const step = t => {
    const dt = Math.min(64, t - (last || t)); last = t;
    if (cur < goal) cur = Math.min(goal, cur + Math.max((goal - cur) * dt / 160, dt * .02)); else if (cur < cap) cur += (cap - cur) * dt / 6000;
    draw();
    if (end && cur >= 100) { const f = end; end = null; raf = 0; f(); return; }
    raf = requestAnimationFrame(step);
  };
  const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(step); } };
  draw();
  return {
    /** 走到 p%；next＝下一站大約在幾 %，等的時候最多挪到那裡之前 */
    to(p, text, next) { goal = Math.max(goal, p); cap = Math.max(goal, (next || p) - 1); if (text) { lab.textContent = text; el.setAttribute('aria-valuetext', text); } go(); },
    /** 全部讀完：把尺走滿再回報。畫面在背景時瀏覽器不跑動畫，所以最多等 0.7 秒 */
    done() { return new Promise(res => { let ok = false; const f = () => { if (!ok) { ok = true; res(); } }; goal = cap = 100; end = f; go(); setTimeout(f, 700); }); },
    reset() { cancelAnimationFrame(raf); raf = 0; end = null; cur = goal = cap = 0; drawn = -1; lab.textContent = ''; sl.hidden = true; sl.textContent = ''; draw(); },
    /** 等太久時多給一行說明；有 act 時附一顆按鈕 */
    slow(text, btn, act) { sl.textContent = text; if (btn) { const b = document.createElement('button'); b.type = 'button'; b.textContent = btn; b.addEventListener('click', e => { e.stopPropagation(); act(); }); sl.append(document.createElement('br'), b); } sl.hidden = false; },
  };
}
