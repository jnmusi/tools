// 續登：三頁（會議筆記、行程網頁版、星星管理室）共用的續期提示（會議網頁版第 3 步，決策「會中權杖到期」與「續登」）。
// - 權杖剩 10 分鐘內：頁首出現黃色「續期」小鈕，不跳視窗、不擋畫面；點了用同一組權限重拿（prompt:''，不用重選帳號）。
// - 已過期：頁首整條黃底，點一下就續期；會議頁另外寫出還沒寫進試算表的筆數（離線模式，寫入照舊排在這台裝置）。
// - 背景自動續期（shared/auth.js 到期前 5 分鐘）照留，但不倚賴：沒有使用者點擊時瀏覽器常會擋彈出視窗。
// 只碰畫面與 signIn，不碰權杖本身；權杖仍只在 auth.js 的記憶體裡。
import { getState, onChange, signIn } from './auth.js';

const WARN_MIN = 10;
const CSS = '.renew-pill{font:inherit;font-size:13px;line-height:1;height:32px;box-sizing:border-box;padding:0 12px;border:1px solid #c99a00;border-radius:6px;'
  + 'background:#ffd54a;color:#3a2c00;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;letter-spacing:.06em}'
  + '.renew-pill[hidden],.renew-bar[hidden]{display:none}'
  + '.renew-bar{display:block;width:100%;box-sizing:border-box;margin:6px 0 0;padding:10px 14px;border:0;border-radius:6px;background:#ffd54a;color:#3a2c00;'
  + 'font:inherit;font-size:15px;line-height:1.4;text-align:left;cursor:pointer}'
  + '.renew-bar.flash{outline:3px solid #c99a00}.renew-bar small{display:block;font-size:12px;opacity:.85;margin-top:2px}';

/**
 * @param {object} o
 * @param {string[]} o.scopes       本頁的權限（與登入時相同）
 * @param {object}  [o.opts]        signIn 的選項（三頁都是 { includeGrantedScopes:false }）
 * @param {Element} o.pillHost      小鈕放這個元素的最前面（頁首右側）
 * @param {Element} o.barHost       過期整條放這個元素的最後面（頁首本身）
 * @param {() => number} [o.pending] 還沒寫進去的筆數（會議頁用；其他頁不給）
 * @param {(n:number) => string} [o.pendingText] 過期整條的文字（星星管理室：「有 N 筆還沒同步」）；不給時照會議頁的寫法
 * @param {() => void} [o.onRenewed] 續期成功後要做的事（會議頁：先補寫）
 * @returns {{ refresh: () => void, flash: () => void, renew: () => Promise<boolean> }}
 */
export function mountRenew(o) {
  if (!document.getElementById('renew-css')) {
    const st = document.createElement('style'); st.id = 'renew-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  const pill = document.createElement('button');
  pill.type = 'button'; pill.className = 'renew-pill'; pill.hidden = true; pill.textContent = '續期';
  const bar = document.createElement('button');
  bar.type = 'button'; bar.className = 'renew-bar'; bar.hidden = true; bar.setAttribute('role', 'status');
  if (o.pillHost) o.pillHost.insertBefore(pill, o.pillHost.firstChild);
  if (o.barHost) o.barHost.appendChild(bar);
  let busy = false, err = '';

  function refresh() {
    const st = getState();
    const n = o.pending ? o.pending() : 0;
    if (st.expired) {
      pill.hidden = true;
      bar.hidden = false;
      const head = o.pendingText ? o.pendingText(n) : o.pending ? '離線中・' + (n ? n + ' 筆還沒寫進試算表・' : '') + '點這裡續期' : '登入已過期・點這裡續期';
      bar.innerHTML = '';
      bar.append(busy ? '續期中…' : head);
      if (err) { const s = document.createElement('small'); s.textContent = err; bar.append(s); }
    } else {
      bar.hidden = true;
      const soon = st.signedIn && st.minutesLeft < WARN_MIN;
      pill.hidden = !soon;
      pill.textContent = busy ? '續期中…' : '續期';
      pill.title = soon ? '登入剩 ' + st.minutesLeft + ' 分鐘，點一下續期（不用重新登入）' : '';
      if (soon && err) pill.title += '；上次沒有完成：' + err;
    }
  }

  async function renew() {
    if (busy) return false;
    busy = true; err = ''; refresh();
    try {
      await signIn(o.scopes, o.opts);
      busy = false; refresh();
      if (o.onRenewed) o.onRenewed();
      return true;
    } catch (e) {
      busy = false;
      err = '續期沒有完成（' + (e && e.type ? e.type : '再點一次') + '）';
      refresh();
      return false;
    }
  }

  function flash() {
    refresh();
    if (bar.hidden) return;
    bar.classList.add('flash');
    setTimeout(() => bar.classList.remove('flash'), 1200);
  }

  pill.addEventListener('click', renew);
  bar.addEventListener('click', renew);
  onChange(refresh);
  setInterval(refresh, 20_000);
  refresh();
  return { refresh, flash, renew };
}
