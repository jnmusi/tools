/* 對話連結、開對話、寫開始行、訊息複製、事件連結 */
'use strict';
/* v1.84：對話連結只取事件說明：v2 回訪取「② 對話網址：」那一行（寫「待開」就沒有，不拿開場白裡的舊對話網址）；行動提醒與舊錨點事件取說明裡第一個 claude.ai 網址 */
function convLinks(e){ if(e.v2)return e.convUrl?[e.convUrl]:null;
  var m=String(e.dsc||'').match(/https:\/\/claude\.ai\/[^\s｜|）)／、，。<"\u4e00-\u9fff]+/); return m?[m[0]]:null; }
/* v1.85：Claude 專案 ID（取自 claude.ai 專案清單，2026-10-21）；專案改名時同步改這裡、資料夾與日曆對照與各專案指令 */
var PROJ_ID=S.projects.ids, PJ=S.projects.use; /* 專案名對 Claude 專案 id 與各用途的專案，來自設定試算表 projects 分頁 */
function projId(n){ return PROJ_ID[String(n||'').replace(/\s+/g,' ').trim()]||''; }
SM.projOK=function(n){ return !!projId(n); }; /* v1.87：SM.parseEvent 以此判定「① 已知專案名｜」 */
function halfW(s){ return String(s==null?'':s).replace(/[ \t]*｜[ \t]*/g,' | ').replace(/[\uFF01-\uFF5E]/g,function(c){ return String.fromCharCode(c.charCodeAt(0)-0xFEE0); }); } /* v3.61 規格【二】第 5 條（v4.04）：預填與複製前先轉半形，「｜」轉「 | 」；「」『』、。不轉 */
function chatUrl(proj,text){ var q=[], id=projId(proj); if(id)q.push('project='+id); if(text)q.push('q='+encodeURIComponent(halfW(text))); return 'https://claude.ai/new'+(q.length?'?'+q.join('&'):''); }
var PREFILL_MAX=16000; /* v2.14 規格【二】第 5 條：實測（2026-11-05）網址約 16,170 字元可開新分頁、約 17,030 字元按了沒反應 */
function chatBtn(proj,text,e){ var dg=e?uzDgApply(text):null, note=''; if(dg){ text=dg.text; note='<span class="uzdg" title="'+esc('用量推估超過照理點，預填的建議模型由 '+dg.from+' 改成 '+dg.to+'；要用原本的，在輸入框把第一行改回（規格【三】第 16 條 (12)）')+'">'+esc('原建議 '+dg.from+'，可改回')+'</span>'; } /* v3.55 規格【二】第 5 條、【三】第 16 條 (12)：降階只改預填，事件不改 */ var h=chatBtn0(proj,text); if(e&&e.id&&e.calId)h=h.replace('class="chatbtn"','class="chatbtn" data-ev="'+esc(e.calId+'|'+e.id)+'"'+(e.opFixed?' data-opfix="1"':'')); var g=e?chatGate(e):null; if(!g)return h+note; var k='g'+(GATEN++); GATES[k]={html:h,msg:g.msg,label:g.label}; return gateBtn(k)+note; }
/* v3.05 交M22 規格【二】第 5 條：按「開對話」先 get_event 讀這筆一次，最後一行開始或結束紀錄是「對話開始」就先確認；讀取失敗或 3 秒沒回不擋 */
var EVOK={};
function evStarted(desc){ var t=String(desc||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,''), re=/(?:^|\n)[ \t]*(\d{4}-\d{2}-\d{2})[ \t]+(\d{1,2}:\d{2})[ \t]*對話(開始|結束)/g, m, last=null; while((m=re.exec(t)))last={k:m[3],at:m[2]}; return last&&last.k==='開始'?last.at:''; }
window.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('.chatbtn[data-ev]'); if(!b)return; var k=b.dataset.ev; if(EVOK[k]&&Date.now()-EVOK[k]<15000){ delete EVOK[k]; if(b.dataset.opfix)setTimeout(function(){ hint('開場白的回訪事件 id 已改成本筆'); },300); if(IS_PHONE&&b.tagName==='A')liveStart(b); /* v3.89：手機一步開（沒有開場白）按下就寫 */ return; }
  ev.preventDefault(); ev.stopPropagation(); if(b.dataset.chk)return; b.dataset.chk='1'; var p=k.split('|'), done=false;
  function go(){ if(done)return; done=true; delete b.dataset.chk; EVOK[k]=Date.now(); b.click(); }
  var to=setTimeout(go,3000);
  api.get(p[0],p[1]).then(function(g){ if(done)return; clearTimeout(to); var at=evStarted(g&&g.description); if(!at)return go(); done=true; delete b.dataset.chk;
    var sp=document.createElement('span'); sp.className='gatec'; var ms=document.createElement('span'); ms.className='gmsg'; ms.textContent='這件 '+at+' 已開過對話（可能還開著），確定再開一條？'; var y=document.createElement('button'); y.type='button'; y.className='mini'; y.textContent='仍要開'; var n=document.createElement('button'); n.type='button'; n.className='mini'; n.textContent='取消';
    sp.appendChild(ms); sp.appendChild(y); sp.appendChild(n); b.style.display='none'; b.after(sp);
    y.addEventListener('click',function(e2){ e2.preventDefault(); e2.stopPropagation(); sp.remove(); b.style.display=''; EVOK[k]=Date.now(); AGAIN[k]=Date.now(); b.click(); }); /* v3.89：記下已按「仍要開」，寫開始行前先補上一條的結束行 */
    n.addEventListener('click',function(e2){ e2.preventDefault(); e2.stopPropagation(); sp.remove(); b.style.display=''; }); },function(){ clearTimeout(to); go(); }); },true);
var GATES={}, GATEN=0; /* v2.73 規格【二】第 5 條、【十七】第 7 條：凍結日期未到或有依賴標註時，開對話先在原地確認 */
function gateBtn(k){ var g=GATES[k]; return '<button type="button" class="chatbtn" data-gate="'+k+'" title="'+esc(g.msg)+'">'+esc(g.label)+'</button>'; }
function chatGate(e){ var w=wtOf(e); if(!w||w.k==='open'||w.k==='hold')return null; /* v3.85：等候不擋開對話 */ /* v3.06 規格【二】第 5 條：未解除、併入待確認、找不到時先確認；可開的不跳 */
  return {label:'開對話',msg:'這件在等「'+wtName(w)+'」（'+w.txt+'）。開了對話會先再查一次，還沒解除會停下；要先做而保留等待，在對話裡回「先做，不解除」。確定要開？'}; }
document.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-gate],[data-gatex]'); if(!b)return; ev.preventDefault(); ev.stopPropagation();
  if(b.dataset.gatex){ var w=b.closest('.gatec'); if(w&&GATES[b.dataset.gatex])w.outerHTML=gateBtn(b.dataset.gatex); return; }
  var g=GATES[b.dataset.gate]; if(!g)return; var sp=document.createElement('span'); sp.className='gatec'; sp.innerHTML='<span class="gmsg">'+esc(g.msg)+'</span>'+g.html.replace(/>開對話</,'>仍要開<')+'<button type="button" class="mini" data-gatex="'+b.dataset.gate+'">取消</button>'; b.replaceWith(sp); },true);
function chatBtn0(proj,text){ var id=projId(proj); if(text)text=halfW(text); /* v3.61：手機兩步與超長複製也用半形 */
  if(IS_PHONE&&text){ var k='c'+(CHATN++); CHATS[k]={text:text,url:id?'https://claude.ai/project/'+id:'https://claude.ai/new',proj:id?proj:''}; return '<button type="button" class="chatbtn" data-chatcopy="'+k+'" title="先複製開場白，再開'+esc(id?'「'+proj+'」':'Claude')+'">開對話</button>'; } /* v1.85：手機 App 不吃 project 參數，改兩步：先複製開場白、再開專案頁貼上 */
  if(IS_PHONE&&id)return '<a class="chatbtn" target="_blank" rel="noopener" href="https://claude.ai/project/'+id+'" title="開「'+esc(proj)+'」（開場白未記錄）">開對話</a>';
  if(text&&chatUrl(proj,text).length>PREFILL_MAX){ var lk='c'+(CHATN++); CHATS[lk]={text:text,url:chatUrl(proj,''),proj:id?proj:'',long:true}; return '<button type="button" class="chatbtn" data-chatcopy="'+lk+'" title="開場白太長，無法預填：按下會複製開場白，並開'+esc(id?'「'+proj+'」的':'')+'新對話，在輸入框貼上">開對話</button>'; }
  return '<a class="chatbtn" target="_blank" rel="noopener" href="'+esc(chatUrl(proj,text))+'" title="'+esc((id?'在「'+proj+'」':'在 Claude（找不到對應專案，請自行選擇）')+'開新對話'+(text?'，開場白已貼好，按送出即可':'（開場白未記錄）'))+'">開對話</a>'; }
var IS_PHONE=(function(){ try{ return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(window.matchMedia&&matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches); }catch(_){ return false; } })(), CHATS={}, CHATN=0;
function chatOpen(btn,c,ok){ var a=document.createElement('a'); a.className='chatbtn go'; a.target='_blank'; a.rel='noopener'; a.href=c.url; a.textContent=c.proj?'開「'+c.proj+'」↗':'開 Claude ↗'; btn.replaceWith(a);
  var n=document.createElement('span'); n.className='chatnote'+(ok?'':' bad'); n.textContent=c.long?(ok?'開場白已複製，在新對話的輸入框貼上；新分頁沒有開啟時按這裡':'無法自動複製；請全選下方文字複製，再按這裡開新對話貼上'):(ok?'開場白已複製；開了之後在輸入框貼上':'無法自動複製；請長按下方文字全選複製，再開啟專案'); a.after(n);
  if(!ok){ var ta=document.createElement('textarea'); ta.className='chatta'; ta.readOnly=true; ta.value=c.text; n.after(ta); try{ ta.focus(); ta.select(); }catch(_){} } }
document.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-chatcopy]'); if(!b)return; ev.preventDefault(); ev.stopPropagation(); var c=CHATS[b.dataset.chatcopy]; if(!c)return;
  function opened(){ if(!c.long)return; var a=document.createElement('a'); a.href=c.url; a.target='_blank'; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove(); } /* v2.14：電腦上超長開場白，複製成功才開新分頁（先開會失去焦點、複製失敗）；複製失敗就留文字框，由 本人 複製後自己按連結 */
  try{ navigator.clipboard.writeText(c.text).then(function(){ chatOpen(b,c,true); opened(); },function(){ chatOpen(b,c,false); }); }catch(_){ chatOpen(b,c,false); } if(IS_PHONE)liveStart(b); /* v3.89：手機兩步在第一步複製時寫開始行（電腦超長開場白在選「開到」時寫） */ },true);
/* v3.66 規格【二】第 5 條：電腦上按「開對話」先在原地選「桌面版｜瀏覽器」；瀏覽器照舊。GitHub v1.2.2 規格 v4.42：桌面版的 new 頁吃預填、不吃 project，專案頁吃專案、不吃 q（2026-12-16 實測），改為先複製開場白，複製成功才開該專案頁，由本人貼上 */
function dkUrl(id){ return id?'claude://claude.ai/project/'+id:'claude://claude.ai/new'; }
function dkGo(url){ var a=document.createElement('a'); a.href=url; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove(); }
function dkSrc(b){ if(b.dataset.chatcopy){ var c=CHATS[b.dataset.chatcopy]; if(!c||!c.long)return null; var m=/project=([^&]+)/.exec(c.url||''); return {id:m?m[1]:'',text:c.text,proj:c.proj}; }
  var h=b.getAttribute('href')||''; if(h.indexOf('https://claude.ai/new')!==0)return null; var u; try{ u=new URL(h); }catch(_){ return null; } var id=u.searchParams.get('project')||'', pj=''; Object.keys(PROJ_ID).forEach(function(k){ if(PROJ_ID[k]===id)pj=k; }); return {id:id,text:u.searchParams.get('q')||'',proj:pj}; }
function dkDone(sp,s,ok){ var pg=dkUrl(s.id), nm=s.proj?'「'+s.proj+'」':(s.id?'專案':'新對話');
  sp.innerHTML='<span class="gmsg'+(ok?'':' bad')+'">'+esc(ok?(s.text?'開場白已複製，桌面版開到'+nm+'；在輸入框貼上後送出，沒開時按右邊':'已叫出桌面版'+nm):'無法自動複製；請全選下方文字複製，再按右邊開桌面版貼上')+'</span><a class="mini" href="'+esc(pg)+'">開桌面版'+esc(s.proj?'「'+s.proj+'」':'')+'</a>'+(ok?'':'<textarea class="chatta" readonly>'+esc(s.text)+'</textarea>'); }
window.addEventListener('click',function(ev){ if(IS_PHONE||ev.defaultPrevented)return; /* 先讓「已開過對話」查核跑完，再出選擇 */ var t=ev.target; if(!t||!t.closest)return;
  var dk=t.closest('[data-dkpick]'); if(dk){ ev.preventDefault(); ev.stopPropagation(); var sp=dk.closest('.dkc'), b=sp&&sp._b; if(!b)return; var how=dk.dataset.dkpick;
    if(how==='x'){ sp.replaceWith(b); return; }
    if(how==='web'){ sp.replaceWith(b); b.dataset.dkok='1'; if(b.dataset.ev)EVOK[b.dataset.ev]=Date.now(); b.click(); liveStart(b); return; } /* v3.89：先開、後寫開始行 */
    var s=dkSrc(b); if(!s)return; var url=dkUrl(s.id);
    function fin(ok){ dkDone(sp,s,ok); if(ok||!s.text)dkGo(url); liveStart(b); } /* v3.89：叫出桌面版後寫開始行；v1.2.2：複製失敗不開，由本人複製後按連結 */
    if(!s.text)return fin(true); try{ navigator.clipboard.writeText(s.text).then(function(){ fin(true); },function(){ fin(false); }); }catch(_){ fin(false); } return; }
  var b=t.closest('a.chatbtn,button.chatbtn[data-chatcopy]'); if(!b||b.classList.contains('go'))return; if(b.dataset.dkok){ delete b.dataset.dkok; return; } if(!dkSrc(b))return;
  ev.preventDefault(); ev.stopPropagation(); var sp=document.createElement('span'); sp.className='dkc'; sp._b=b;
  sp.innerHTML='<span class="gmsg">開到：</span><button type="button" class="mini" data-dkpick="dk">桌面版</button><button type="button" class="mini" data-dkpick="web">瀏覽器</button><button type="button" class="mini" data-dkpick="x">取消</button>'; b.replaceWith(sp); },true);
/* v3.89 方案 A：開對話最後一步寫開始行——只寫回訪與「開：」（按鈕帶 data-ev；行動提醒、「辦：」沒有），「開：請假」「開：加班申請」不寫；先開對話、後寫日曆，寫入失敗不擋開啟；頁面正在讀寫時等最多 30 秒 */
var AGAIN={}, PENDR=false;
function liveStart(b){ var k=b&&b.dataset&&b.dataset.ev; if(!k)return; var p=k.split('|'), e=EVX[p[1]]||FX[p[1]]||null, ag=!!(AGAIN[k]&&Date.now()-AGAIN[k]<600000); delete AGAIN[k];
  if(e&&(e.lvFork||e.liveEv||SM.LVFORK_RE.test(e.title||'')||!(e.fork||(e.v2&&!e.v2rem))))return;
  liveRun([{type:'livestart',calId:p[0],id:p[1],again:ag}],'開對話，寫開始行'+(e?'：'+e.title:''),0); }
function liveRun(ops,what,n){ if(busy||writing){ if(n<60)return void setTimeout(function(){ liveRun(ops,what,n+1); },500); status('<span class="err">對話已開；頁面忙著讀寫日曆，開始行沒寫，請到對話裡照規則補</span>'); return; } if(!ops.every(allowed)){ hint('這本日曆本頁不能寫，開始行沒寫'); return; } commit(ops,what,false,false,'',{keepUi:true}); }
function liveRe(){ if(PENDR&&document.visibilityState!=='hidden'&&!busy&&!writing)render(); }
window.addEventListener('focus',liveRe); document.addEventListener('visibilitychange',liveRe);
function slotName(k,x){ var d=(x&&x.slots)?x:view.day, s=d.slots.filter(function(z){return z.k===k})[0]; return s?s.t:k; }
/* v1.8：卡片寫出所屬對話名稱；打勾後待覆核的寫「待回…覆核」 */
function convLine(e){ var h=convLine0(e)+depLine(e)+peerLine(e)+frzLine(e)+endLine(e), n=SM.delayN(e); if(n){ var t='<span class="dly">已延期 '+n+' 次</span>'; h=h?h.replace(/<\/div>$/,t.replace('class="dly">','class="dly dly2">｜')+'</div>'):'<div class="conv">'+t+'</div>'; } return depAfter(e,h); }
/* v3.57 規格【十八】第 6 條 (3)：小面板在延期字樣接好之後才插到「等：」那行正下方，延期字樣不會跑進小面板 */
function depAfter(e,h){ if(DEPV!==e.id)return h; var w=wtOf(e); if(!w)return h; var v=depView(e,w), k=h.indexOf('<div class="conv dep">'); if(k<0)return h+v; var j=h.indexOf('</div>',k); return j<0?h+v:h.slice(0,j+6)+v+h.slice(j+6); } /* v2.07；v2.51：前面有所屬文字時加間隔 */
/* v2.25 規格【十四】第 9 條：回訪與「開：」最後一行是收工、結案、重做完成或頁面補記的結束行時，卡片不變、加一行灰字「已結束 …」；交棒、退回待重做不標；下一行開始行出現即不顯示 */
var END_SHOW_RE=/^(?!交棒|退回待重做)/; /* v3.05 L5 規格【十四】第 9 條：交棒（含「交棒，續」）、退回待重做以外的結束行都顯示，原因不限字樣 */
function endLine(e){ var m=e.liveMark; if(e.sched){ var lt=schedLate(e); return '<div class="conv endl">'+(lt?'<span class="bad">':'')+esc('等排程 '+schedTxt(e)+(lt?'，已過 '+schedPast(e)+' 分沒回來':''))+(lt?'</span>':'')+'</div>'; } /* v3.37 規格 v3.81【十四】第 9 條 */ if(!m||m.kind!=='end'||e.liveEv||!e.v2||e.kind!=='claude'||e.v2rem&&!e.fork||!END_SHOW_RE.test(m.why||''))return '';
  var ed=m.at.slice(5,10).replace('-','/'), et=m.at.slice(11), t;
  if(m.patch)t='已結束 '+ed+' '+et+'（補記）';
  else { var sp=m.from?(m.from.slice(0,10)===m.at.slice(0,10)?ed+' '+m.from.slice(11)+'–'+et:m.from.slice(5,10).replace('-','/')+' '+m.from.slice(11)+'–'+ed+' '+et):ed+' '+et; t='已結束 '+sp+'，實際 '+(m.actual!=null?m.actual+' 分':'未記開始')+'（'+m.why+'）'; }
  return '<div class="conv endl">'+esc(t)+'</div>'; }
function convLine0(e){ if(e.fmtBad)return '<div class="conv"><span class="flag">格式異常</span>｜'+(e.fmtProj?'專案「'+esc(e.fmtProj)+'」不在頁面的專案對照表；專案改過名時，照原則第四節同步改頁面':'缺「① 專案｜」，類型未判定，請修正事件說明')+'</div>'; var nm=e.kind==='claude'?e.body:e.oldRev?String((e.raw.attachments||[]).filter(function(a){return /\.md$/i.test(a.title||'')})[0].title||'').replace(/^\d{4}[-\/]\d{2}[-\/]\d{2}\s*-\s*/,'').replace(/\.md$/i,''):'';
  if(!nm)return ''; var pend=isPending(e); if(e.oldRev&&nm===e.title)return ''; /* 舊對話名稱與標題相同就不重複 */
  if(pend)return '<div class="conv pend">✓ 已標完成，待回「'+esc(nm)+'」覆核</div>';
  /* v2.02：所屬列依類型標示（規格【三】第 3 條 (7)）：回訪「對話：」、行動提醒「歸屬：」加對到的回訪、「開：」「上游：」（無則不顯示）、舊格式「舊對話：」 */
  if(e.v2&&e.fork&&/^無$/.test(nm))return '';
  var lb=e.oldRev?'舊對話：':!e.v2?'對話：':e.fork?'上游：':e.liveEv?'對話：':e.v2rem?'歸屬：':'對話：';
  if(lb==='對話：'&&nm===dn(e)&&e.project)return '<div class="conv">'+esc(e.project)+'</div>';
  return '<div class="conv">'+lb+esc(nm)+(e.project&&!e.oldRev?'<small>｜'+esc(e.project)+'</small>':'')+(e.v2&&e.v2rem&&!e.fork&&!e.liveEv?remVisit(e):'')+'</div>'; }
/* v2.02：行動提醒對到同歸屬、未打勾未結案的回訪事件，取日期最早一筆；只比對已讀到的事件（掃描到今天後 10 天，找事件開過則到 60 天） */
function remVisit(e){ var pool=(typeof ALL!=='undefined'&&ALL?ALL:[]); try{ if(FIND&&FIND.far)pool=pool.concat(farEvents()); }catch(x){}
  var seen={}, rs=pool.filter(function(r){ if(!r||!r.v2||r.v2rem||r.done||r.check||r.owner!==e.owner||seen[r.id])return false; seen[r.id]=1; return true; }).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0});
  if(!rs.length)return !xp[e.id]?'':'<small class="na">｜'+((FIND&&FIND.far)?'60':'10')+' 天內無回訪事件</small>';
  var r=rs[0], t='→ 回訪 '+md(r.date);
  return '<small>｜'+(r.url?'<a target="_blank" rel="noopener" href="'+esc(r.url)+'" title="'+esc(r.summary||r.title||'')+'">'+t+'</a>':t)+'</small>'; }
function pendN(a){ var n=a.filter(isPending).length; return n?'（待覆核 '+n+'）':''; } /* v2.00 */
function isPending(e){ return e.kind==='claude'&&e.check&&!!e.markDate&&e.markBy!=='行程管理器'&&!e.reviewed; }
/* v2.39 規格【三】第 3 條 (10)：行動提醒與自建事件展開後顯示事件說明內文（去掉第一行 ①、「② 」前綴與機器行；超過 300 字截斷） */
function remText(e){ if(!((e.v2rem&&!e.fork&&!e.liveEv)||e.kind==='sched'))return ''; if(e.ro||e.holiday||e.isLeave||e.fmtBad)return '';
  var mach=/^\s*(?:\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?\s|預計工時[：:]|日期固定|等候[：:]|重要度[：:][ \t]*(?:高|低)[ \t]*$)/; /* v3.85 加等候行 */ /* v2.39：MACH_RE 在別的範圍讀不到，這裡放同款規則 */
  var raw=plainDsc(e).split('\n'), inMsg=false, ls=[]; /* v3.10：「送到：」行與「訊息全文：」段另外顯示，不算進內容 */
  raw.forEach(function(l){ if(/^\s*訊息全文[：:]/.test(l)&&e.kind==='claude'){ inMsg=true; return; } if(inMsg){ if(mach.test(l))inMsg=false; else return; } if(e.kind==='claude'&&/^\s*送到[：:]/.test(l))return; l=l.replace(/\s+$/,''); if(l.trim()&&!mach.test(l))ls.push(l); });
  if(e.kind==='claude'&&ls.length&&/^\s*①/.test(ls[0]))ls.shift();
  return ls.map(function(l){return l.replace(/^\s*②\s*/,'')}).join('\n').trim(); }
function remBody(e){ var s=remText(e), m=remMsg(e), h='';
  if(s){ var cut=s.length>300; if(cut)s=s.slice(0,300);
    h=esc(s).replace(/https?:\/\/[^\s<]+/g,function(u){ return '<a target="_blank" rel="noopener" href="'+u+'">'+u+'</a>'; });
    h='<div class="rbody">'+h+(cut?'…<small class="na">（全文請按查閱日曆）</small>':'')+'</div>'; }
  if(m)h+='<div class="msgbox"><div class="mh"><span>'+(m.to?'送到：'+esc(m.to):'訊息全文')+'</span>'+msgBtn(m)+'</div><div class="mt">'+esc(m.text)+'</div></div>'; /* v3.10 規格【三】第 3 條 (10)：訊息完整顯示，不截 300 字 */
  return h; }
/* v3.10 規格【二】第 5 條、【三】第 3 條 (10)：行動提醒說明的「送到：」「訊息全文：」段（寫法見收工本體第四節） */
function plainDsc(e){ return String(e.dsc||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&'); }
function remMsg(e){ if(!e||e.kind!=='claude'||!(e.v2rem&&!e.fork&&!e.liveEv)||e.ro)return null;
  var mach=/^\s*(?:\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?\s|預計工時[：:]|日期固定|等候[：:]|重要度[：:][ \t]*(?:高|低)[ \t]*$)/, ls=plainDsc(e).split('\n'), to='', st=-1, i, m;
  for(i=0;i<ls.length;i++){ if(/^\s*訊息全文[：:]/.test(ls[i])){ st=i; break; } m=ls[i].match(/^\s*送到[：:]\s*(.*)$/); if(m)to=m[1].trim(); }
  if(st<0)return null; var out=[], f=ls[st].replace(/^\s*訊息全文[：:]\s*/,''); if(f)out.push(f);
  for(i=st+1;i<ls.length;i++){ if(mach.test(ls[i]))break; out.push(ls[i].replace(/\s+$/,'')); }
  var t=out.join('\n').replace(/^\n+|\n+$/g,''); return t?{to:to,text:t}:null; }
var MSGS={}, MSGN=0;
function msgBtn(m){ var k='m'+(MSGN++); MSGS[k]=m; return '<button type="button" class="mini" data-msgcopy="'+k+'" title="把訊息全文複製到剪貼簿'+(m.to?'，送到：'+esc(m.to):'')+'">複製訊息</button>'; }
document.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-msgcopy]'); if(!b)return; ev.preventDefault(); ev.stopPropagation(); var m=MSGS[b.dataset.msgcopy]; if(!m)return;
  function bad(){ if(b.nextElementSibling&&b.nextElementSibling.classList.contains('msgta'))return; var ta=document.createElement('textarea'); ta.className='msgta'; ta.readOnly=true; ta.value=m.text; b.after(ta); try{ ta.focus(); ta.select(); }catch(_){} note('無法自動複製；請在下方文字框全選複製'); }
  try{ navigator.clipboard.writeText(m.text).then(function(){ note('訊息已複製'+(m.to?'，送到：'+esc(m.to):'')); },bad); }catch(_){ bad(); } },true);
var ENDP_TIP='在說明加一行「對話結束（頁面）實際 N 分」（N＝現在減最後一行開始時刻）；「進行中：」事件同時打勾並把結束時刻改成現在，回訪與「開：」不動時刻；可復原'; /* v3.89 */
/* v3.10 規格【二】第 5 條：沒有訊息全文的行動提醒，詳細面板給「開對話」，開場白當場組、不寫日曆、不建「開：」事件 */
function lowOpener(e){ var t=dsum(e).replace(/^✓\s*/,'').trim(), b=remText(e);
  return ['建議模型：Opus/低','命名：第一則回覆的結尾，用程式碼區塊給本對話名稱「辦：'+t+'」','上游：行程管理器｜回報到：無','要做的一件事：幫我完成這筆行動提醒「'+t+'」。','提醒內容：'+(b?'\n'+b:'（說明沒有內容）'),'歸屬：'+(e.owner||'無')+'｜專案：'+(e.project||'未記'),'行動提醒：'+e.id+'｜日曆 '+e.calId,
    '開頭不讀文件；要讀任務文件或其他文件之前先說為什麼。缺什麼先問我；要擬訊息就擬成可直接貼上的段落，放在程式碼區塊。我說做完了，就照收工第四節把這筆提醒標 ✓，即收尾：不寫對話開始與結束標記、不結案、不寫定案報告（原則第八節「辦：」例外）。只做這件事。'].join('\n'); }
function lowChat(e){ return chatBtn0(e.project,lowOpener(e)).replace('class="chatbtn"','class="chatbtn" data-low="1"'); }
/* v1.90：事件、工作檔、舊對話、開對話、開任務文件連結（卡片與找事件面板共用） */
function evLinks(e){
  var links=e.url?['<a target="_blank" rel="noopener" href="'+esc(e.url)+'">查閱日曆</a>']:[]; if(e.docUrl)links.push('<a target="_blank" rel="noopener" href="'+esc(e.docUrl)+'">工作檔</a>'); if(e.oldMd){ var oc=oldConv(e); if(oc)links.unshift('<a target="_blank" rel="noopener" href="'+esc(oc[1])+'" title="舊格式事件：連結取自舊摘要對應表（'+esc(oc[0])+'）">舊對話</a>'); links.push('<a target="_blank" rel="noopener" href="'+esc(e.oldMd)+'">舊摘要</a>'); if(!oc)links.push('<span class="na">對話連結未記錄</span>'); }
  /* v1.85→v1.87：回訪與「開：」事件給「開對話」鈕；行動提醒給「開任務文件」；舊錨點格式的對話連結改名「舊對話」，留到打包退場 */
  if(e.kind==='claude'){ /* v1.87：不再用對話網址；行動提醒給「開任務文件」（所屬回訪的 ⑤） */
    if(e.v2&&!e.v2rem){ if(!e.done&&!e.check){ /* v3.05 甲6：已打勾的回訪不給開對話 */ if(e.sched&&!schedLate(e))links.unshift('<span class="na">等排程 '+esc(schedTxt(e))+'</span>'); else if(e.live&&!e.intr)links.unshift('<span class="na">對話進行中（'+liveSince(e)+' 起）</span>'); else { links.unshift(chatBtn(e.project,wtOpener(e),e)); if(!e.opener)links.push('<span class="na">開場白未記錄</span>'); } } } /* v2.23：進行中不給開對話，可能已中斷後恢復 */
    else if(e.fork){ if(!e.done&&!e.check){ if(e.sched&&!schedLate(e))links.unshift('<span class="na">等排程 '+esc(schedTxt(e))+'</span>'); else if(e.live&&!e.intr)links.unshift('<span class="na">對話進行中（'+liveSince(e)+' 起）</span>'); else { links.unshift(chatBtn(e.project,wtOpener(e),e)); if(!e.opener)links.push('<span class="na">開場白未記錄</span>'); } } }
    else if(e.v2rem){ if(e.taskDoc)links.unshift('<a target="_blank" rel="noopener" href="'+esc(e.taskDoc)+'" title="所屬任務的任務文件">開任務文件</a>'); if(!e.done&&!e.check&&!e.liveEv&&!remMsg(e))links.push(lowChat(e)); } /* v3.10 規格【二】第 5 條 */
    else { var cl=convLinks(e); if(cl)cl.forEach(function(u,i){links.unshift('<a target="_blank" rel="noopener" href="'+esc(u)+'">舊對話'+(cl.length>1?['一','二','三'][i]||'':'')+'</a>')}); else links.push('<span class="na">對話連結未記錄</span>'); } }
  if(e.live&&!e.finished)links.unshift('<button type="button" class="mini" data-w data-endp="'+esc(e.id)+'" title="'+esc(ENDP_TIP)+'">結束</button>'); /* v3.89：補記結束升級為結束 */ /* v2.23 規格【十四】第 13 條；v2.58：進行中展開後一律有，列尾仍只在可能已中斷時（tailAc） */
  sameCands(e).forEach(function(p){ links.push('<button type="button" class="mini" data-w data-same="'+esc(e.id)+'|'+esc(p.id)+'" title="這筆和公司行程是同一件：在'+esc(LBL.family)+'日曆這筆的說明末尾加一行標記，兩筆合成一張卡片；可復原">視為同一件：'+esc(p.title)+' '+hm(p.s)+'–'+hm(p.e)+'</button>'); }); /* v3.09 規格【三】第 3 條 (13) */
  var sf=e.calId===FAM_ID&&e.sameId?e:e.sameFam; if(sf&&!e.sameHost)links.push('<button type="button" class="mini" data-w data-sameoff="'+esc(sf.id)+'" title="刪掉'+esc(LBL.family)+'日曆那筆說明裡的同一件標記行，兩筆恢復分開顯示；可復原">取消同一件</button>');
  if(canLv(e))links.push('<button type="button" class="mini lvb" data-w data-lv="'+esc(e.id)+'" title="在'+esc(LBL.family)+'日曆標記請假，可選要不要建「開：請假」到 Claude 擬請假訊息">請假…</button>'); /* v1.97 */
  return links; }
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){ if(pkW.fs)return; pkW.c=null; [].forEach.call(document.querySelectorAll('select.pk'),function(s){ var o=s.options[0]; if(o)s.style.width=pkW(o.text)+'px'; }); }); /* v3.77：字型載入後重量一次 */
function pkW(t){ if(pkW.fs==null)pkW.fs=!!(window.CSS&&CSS.supports&&CSS.supports('field-sizing','content')); if(pkW.fs)return 0; /* v3.77：瀏覽器支援 field-sizing 時由 CSS 依提示字定寬，不量 */ var w=0; try{ var c=pkW.c||(pkW.c=document.createElement('canvas').getContext('2d')), el=document.getElementById('app')||document.body; c.font='400 13px '+getComputedStyle(el).fontFamily; w=c.measureText(t).width; }catch(_){ w=String(t).length*13; } return Math.ceil(w)+40; } /* v3.75：動作選單寬＝提示字寬＋左右內距 10/26＋框線＋2px 餘裕 */
