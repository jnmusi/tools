/* 維修入口與最近錯誤 */
'use strict';
/* 規格【三】第 15 條：維修入口 */
var ERR_KEY='tools-schedule-errs-v1';
function errsGet(){ try{ var c=Date.now()-864e5; return (JSON.parse(localStorage.getItem(ERR_KEY)||'[]')||[]).filter(function(x){return x.t>c}); }catch(_){ return []; } }
function logErr(k,m){ try{ var a=errsGet(); a.push({t:Date.now(),at:SM.nowTaipei().slice(11,16),k:k,m:String(m).slice(0,200)}); localStorage.setItem(ERR_KEY,JSON.stringify(a.slice(-3))); }catch(_){} }
function fixScreen(){ var dd=view&&view.day; if(asking)return '規劃排程'; if(pre&&dd&&pre.date===dd.date)return pre.step==='pick'?'規劃排程：選情境':pre.step==='rv'?'規劃排程：查看已寫入排法':'規劃排程：問方向'; if(plan&&dd&&plan.date===dd.date&&plan.tday){ if(plan.written)return '規劃排程：查看已寫入排法'; var v=tdayView(); return '規劃排程：'+(v===2?'今日排程':v===3?'其餘改期':'寫入'); } if(FIND.open){ var fp=[]; if(FIND.q)fp.push('搜尋「'+FIND.q+'」'); if(FIND.fc)fp.push('日曆 '+FIND.fc); if(FIND.ft)fp.push('類型 '+FIND.ft); return '找事件'+(fp.length?'（'+fp.join('，')+'）':''); } return '一般'; }
/* 版號取自 version.js，不取頁尾 .ver：那是已停更的 Claude 版版號，會讓修的人以為在看舊版。原始碼那行是因為程式拆成多個檔，先指路才不必整包讀 */
function fixOpener(){ var now=SM.nowTaipei(), today=now.slice(0,10), mm=today.slice(5,7)+'/'+today.slice(8), dd=view&&view.day, seeing='尚未讀取日曆';
  if(dd){ var n=Math.round((Date.parse(dd.date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/864e5); seeing=dd.date+' 週'+SM.wdName(dd.date)+'（'+(n===0?'今天':'今天後 '+n+' 天')+'）'; }
  var er=errsGet().map(function(x){ var xd=new Date(x.t+288e5).toISOString().slice(0,10); return (xd!==today?xd.slice(5,7)+'/'+xd.slice(8)+' ':'')+x.at+' '+x.k+'：'+x.m; }) /* v2.40：不是今天的錯誤加 MM/DD（規格【三】第 15 條） */.join('；')||'無';
  var fxb='維修行程管理器 '+mm, fxre=new RegExp('^(?:✓\\s*)?(?:(?:進行中|開)[：:])?'+fxb.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')+'(?:-(\\d+))?$'), fxm=0; Object.keys(EVX).forEach(function(k){ var e=EVX[k], m=e&&e.summary?fxre.exec(String(e.summary).trim()):null; if(m)fxm=Math.max(fxm,m[1]?+m[1]:1); }); /* v2.34：同一天已有同名的「進行中：」或「開：」事件時加 -2、-3（規格【三】第 15 條） */
  return ['指定對話名稱：'+fxb+(fxm?'-'+(fxm+1):''),'上游：行程管理器｜回報到：無','要做的一件事：修行程管理器的這個問題：','（在這裡補：看到什麼、原本預期什麼；有截圖一併貼上）','現場（頁面自動帶入）：','頁面：行程管理器 GitHub 版 v'+window.SCHEDULE_VERSION+' '+location.origin+location.pathname,'規格：行程管理 規格（ID '+S.urls.specDoc+'；頁面對應 v'+window.SCHEDULE_SPEC+'）','原始碼：repo jnmusi/tools 的 schedule/，各檔第 1 行寫了它管什麼，先看 boot.js 的載入清單找對應的檔；版本號只改 version.js，改版說明寫 CHANGELOG.md；推送前跑 tests/ 裡的檢查。','正在看：'+seeing+'｜畫面：'+fixScreen(),'裝置：'+(IS_PHONE?'手機':'電腦')+'，寬 '+Math.round(window.innerWidth||0)+'px','最近錯誤：'+er].concat(['開頭只讀：行程管理 規格；其他文件與頁面原始碼要讀之前先說為什麼。','只做這件事，目標或標準不清楚先問；改頁面與規格依原則第六節，發布前先說明改動等我確認；做完結案。']).join('\n'); }
document.addEventListener('click',function(ev){ var mo=$('more'); if(!mo||!mo.open)return; var t=ev.target; if(!t||!t.closest)return; if(!t.closest('#more')){ mo.open=false; return; } if(t.closest('.more-m a')||(t.closest('#btn-fix')&&!IS_PHONE))setTimeout(function(){ mo.open=false; },0); }); /* v2.52 規格【三】第 9 條 */
var fixT=null; function fixClose(){ clearTimeout(fixT); fixT=null; var bx=$('fixbox'); if(bx){ bx.hidden=true; bx.innerHTML=''; } var fg=$('fixgo'); if(fg)fg.remove(); var fb=$('btn-fix'); if(fb)fb.hidden=false; } /* v2.12 規格【三】第 15 條：橫幅電腦版 15 秒、手機版 60 秒自動收起，附「×」，電腦版實際掃描時也收起 */
var FIXX='<button type="button" class="fxx" data-fixx="1" aria-label="關閉" title="關閉">×</button>';
function fixGo(){ clearTimeout(fixT); var P=PJ.fix, text=halfW(fixOpener()), box=$('fixbox'), url=IS_PHONE?'https://claude.ai/project/'+projId(P):chatUrl(P,text);
  function show(ok){ var b=$('btn-fix'), g=document.createElement('a'); g.id='fixgo'; g.className='chatbtn go'; g.target='_blank'; g.rel='noopener'; g.href=url; g.dataset.fixgo='1'; g.textContent='開「'+P+'」↗'; b.hidden=true; b.after(g); box.hidden=false; box.innerHTML='<span class="chatnote'+(ok?'':' bad')+'">'+(ok?'開場白已複製；按上方按鈕開專案，在輸入框貼上':'無法自動複製；請長按下方文字全選複製，再按上方按鈕開專案')+'</span>'+FIXX+(ok?'':'<textarea readonly>'+esc(text)+'</textarea>'); fixT=setTimeout(fixClose,60000); } /* v2.11 規格【三】第 15 條：手機上按鈕換成開專案，同【二】第 5 條 */
  var cp; try{ cp=navigator.clipboard.writeText(text); }catch(_){ cp=null; }
  if(IS_PHONE){ if(cp)cp.then(function(){show(true)},function(){show(false)}); else show(false); return; }
  var a=document.createElement('a'); a.href=url; a.target='_blank'; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove();
  function desk(ok){ box.hidden=false; box.innerHTML='<a target="_blank" rel="noopener" href="'+esc(url)+'" data-fixgo="1">開「'+esc(P)+'」↗</a><span'+(ok?'':' class="chatnote bad"')+'>'+(ok?'開場白已複製也已預填；新視窗沒有開啟時按這裡':'開場白已預填，沒有複製到；新視窗沒有開啟時按這裡')+'</span>'+FIXX+(ok?'':'<textarea readonly>'+esc(text)+'</textarea>'); fixT=setTimeout(fixClose,ok?15000:60000); } /* v3.11 規格【三】第 15 條：等複製結果再寫，失敗只寫已預填並附文字框 */
  if(cp&&cp.then)cp.then(function(){desk(true)},function(){desk(false)}); else desk(false); }
document.addEventListener('click',function(ev){ var g=ev.target.closest&&ev.target.closest('[data-fixgo]'); if(g){ var bx=$('fixbox'); setTimeout(fixClose,0); return; } var t=ev.target.closest&&ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.dataset.fixx){ fixClose(); return; }
  if(t.id==='btn-fix')return fixGo();
  if(t.dataset.note){ var e=EVX[t.dataset.note]; if(!e)return; NOTE_OPEN[e.id]=e.note?e.note.text:''; noteSwap(t,e); return; }
  if(t.dataset.notex){ var e2=EVX[t.dataset.notex]; delete NOTE_OPEN[t.dataset.notex]; if(e2)noteSwap(t,e2); return; }
  if(t.dataset.notego){ var w=t.closest('.notew'); noteSave(t.dataset.notego,noteCompose(w)); return; } });
document.addEventListener('change',function(ev){ var t=ev.target; if(!t||!t.dataset||!t.dataset.notei||t.tagName!=='SELECT')return; var w=t.closest('.notew'), dt=w&&w.querySelector('input[data-noted]'); if(dt)dt.hidden=t.value!=='after'; NOTE_OPEN[t.dataset.notei]=t.value==='after'?noteCompose(w)||'不早於':t.value; }); /* v3.86：選「不早於…」才出日期 */
