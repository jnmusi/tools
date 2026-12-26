/* 找（整頁）、這天的設定、家人請假、維修。搜尋、設定與寫入都用 schedule/ 那一份 */
'use strict';
NV.findPg=function(){ var w=NV.wide(); return '<main class="'+(w?'fpg'+(NV.sid?' on':''):'inb')+'"><div><div class="ph"><h1>找</h1><button type="button" class="ic mm" data-nv="pop" data-x="more" aria-label="更多">'+NV.ic('more')+'</button></div><div id="nv-find"></div></div>'+(w&&NV.sid?'<aside class="br"><div class="dd">'+NV.det()+'</div></aside>':'')+'</main>'; };
/* 每一週（或每個任務）包成一塊，電腦上才能並排；電腦放得下，一次多列一些 */
(function(){ var f0=findBody; findBody=function(){ if(NV.wide()&&FIND.lim===10)FIND.lim=80; f0(); var box=$('find-res'); if(!box||FIND.by==='p'&&!FIND.q.trim())return; var sec=null; [].slice.call(box.children).forEach(function(x){ if(x.matches('.fd-wk')){ sec=document.createElement('section'); sec.className='fd-sec'; x.before(sec); } if(sec&&x.matches('.fd-wk,.fd-r,.fd-ex'))sec.appendChild(x); }); }; })();
/* 搜尋框要留在畫面上不重畫，打字才不會斷；整頁重畫時把它搬進搬出 */
NV.findIn=function(){ var f=$('find'), h=$('nv-find'), a=NV.findA; if(!h){ if(FIND.open){ FIND.open=false; f.hidden=true; } return; } FIND.open=true; h.appendChild(f); renderFind(); if(a){ var q=$('find-q'); if(q)q.focus({preventScroll:true}); } if(!FIND.far&&!FIND.loading&&!FIND.err)loadFar(); };
NV.findOut=function(){ var f=$('find'); NV.findA=document.activeElement&&document.activeElement.id==='find-q'; if(f&&f.closest('#app'))$('nv-park').appendChild(f); };
/* 找到的事在七天內就打開詳情；更遠的在原地展開 */
window.addEventListener('click',function(ev){ var r=ev.target.closest&&ev.target.closest('#nv-find .fd-r[data-fx]'); if(!r||ev.target.closest('select,a,button,input'))return; var id=r.dataset.fx; if(!EVX[id]||NV.where(id)<0)return; ev.stopImmediatePropagation(); NV.sid=id; NV.ed=''; NV.cust=false; HOLDF=null; render(); },true);
/* ---- 這天的設定：接在「這天還空多少」下面 ---- */
NV.dayUse=function(){ sel=NV.d; view=NV.mkView(sel); NV.vj=sel; };
NV.setBody=function(day){ var o={panel:true,cap:''}, c=cpHtml(); if(CP&&c&&cpDay()&&cpDay().date!==day.date)c=''; o.cps=[{at:cpGroup(day),h:c}]; var b=dayTools(day,o); o.cps.forEach(function(q){ if(q.h&&!q.done)b+=q.h; }); return '<div class="dtp nset" id="dtp">'+b+'</div>'; };
/* 別處叫出來的確認面板（補建請假、家人請假）單獨一張 */
NV.ask=function(){ if(NV.ov)return ''; var l=lvHtml(), c=CP&&NV.pop!=='day'?cpHtml():''; return l||c?'<div class="dtp nset">'+(l||c)+'</div>':''; };
NV.askX=function(){ LVP=null; CP=null; };
/* 日期格與說明的框都不自己寫，借維修那一套 */
NV.fixPop=function(){ return '<p class="m">會開一條維修對話，開場白自動帶上你現在看的畫面和最近的錯誤；你再補一句看到什麼。</p><div class="acts"><button type="button" class="b p" id="btn-fix">開維修對話</button><div id="fixbox" hidden></div></div>'; };
(function(){ var f0=fixOpener, s0=fixScreen; fixScreen=function(){ return NV.ov==='plan'?'規劃：'+({ask:'先問過期的',pick:'挑幾件',see:'看排法',rest:'剩下的'}[NV.P.s]||''):NV.ov==='shut'?'收尾':NV.v==='find'?s0():NV.v==='inbox'?'待排':NV.sid?'點開一件事':'今天'; };
  fixOpener=function(){ return f0().replace(/維修行程管理器/g,'維修每日行程').replace('上游：行程管理器','上游：每日行程').replace('修行程管理器的','修每日行程的').replace(/頁面：行程管理器 GitHub 版 v[\d.]+/,'頁面：每日行程 v'+window.DAY_VERSION+'（共用程式 v'+window.SCHEDULE_VERSION+'）').replace('repo jnmusi/tools 的 schedule/，','repo jnmusi/tools 的 day/（畫面）與 schedule/（讀寫日曆），'); }; })();
