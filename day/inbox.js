/* 待排這一頁：要處理、待排、等待中、已完成。內容與按鈕沿用舊版那一份（inboxHtml、wtaHtml），只換樣子 */
'use strict';
/* 過了時間還沒做的，一次順延（同舊版待安排上方那顆） */
NV.ppRow=function(){ var L=model.days[0].events.filter(function(e){return e.stale&&e.movable&&!e.finished&&e.pp&&!pastSelf(e)}), y=L.filter(function(e){return e.pp.allday}).length, x=L.length-y;
  return {n:L.length?1:0,h:L.length?'<div class="mt-r hot"><small class="mt-k">過了時間</small><span class="x">'+L.length+' 件過了時間還沒做</span><button type="button" class="mini" data-w data-ppall="1" title="寫入日曆；寫錯可以復原">'+[x?x+' 件順延到同時段空檔':'',y?y+' 件放回待排':''].filter(Boolean).join('、')+'</button></div>':''}; };
NV.inbox=function(){ var day=model.days[0], ib=inboxHtml(day)||[], pp=NV.ppRow(), n=ib.filter(function(h){ return h.indexOf('mt-st')<0; }).length+pp.n, L=NV.strip(0), wt=wtaHtml(day)||{n:0,html:''}, D=NV.doneList();
  var T=[['ib','要處理',n],['st','待排',L.length],['wt','等待中',wt.n],['dn','已完成',D.length]], k=HUB_TAB||(n?'ib':'st');
  var body=k==='ib'?(pp.h+ib.join('')||'<p class="m">都處理完了。</p>'):k==='wt'?(wt.html||'<p class="m">沒有在等的事。</p>'):k==='dn'?(D.map(NV.doneRow).join('')||'<p class="m">還沒有。</p>'):NV.bk(L);
  return '<main class="inb"><div><div class="ph"><h1>待排</h1><button type="button" class="ic mm" data-nv="pop" data-x="more" aria-label="更多">'+NV.ic('more')+'</button></div><div class="tabs" role="tablist">'+T.map(function(t){ return '<button type="button" role="tab" data-hub="'+t[0]+'" aria-selected="'+(t[0]===k)+'">'+t[1]+' <span>'+t[2]+'</span></button>'; }).join('')+'</div><div class="tb tb-'+k+'">'+body+'</div></div></main>'; };
NV.bk=function(L){ var cs=[]; L.forEach(function(e){ if(cs.indexOf(e.cal)<0)cs.push(e.cal); }); if(sc!=='all'&&cs.indexOf(sc)<0)sc='all'; var V=L.filter(function(e){return sc==='all'||e.cal===sc}), od=V.filter(function(e){return (e.overdue||e.stale)&&!e.openNow}), td=V.filter(function(e){return od.indexOf(e)<0});
  var g=function(t,l){ return l.length?'<div class="sh"><h2>'+t+'</h2><span class="m">'+l.length+'</span></div>'+l.map(function(e){return NV.row(e)}).join(''):''; };
  return (cs.length>1?'<div class="chs">'+['all'].concat(cs).map(function(c){ return '<button type="button" class="chp" data-sc="'+esc(c)+'" aria-pressed="'+(sc===c)+'">'+(c==='all'?'全部':esc(c))+'</button>'; }).join('')+'</div>':'')+'<p class="m un">今天還空 '+NV.du(NV.free(0))+'。按加號排進下一個空檔。</p>'+(g('過期的',od)+g('還沒排',td)||'<p class="m">沒有待排的事。</p>'); };
/* 七天內標完成的，今天的在前 */
NV.doneList=function(){ var out=[], seen={}; model.days.forEach(function(d,i){ d.events.forEach(function(e){ if(!e.finished||seen[e.id]||e.sameHost||e.holiday||e.isLeave||e.isMakeup||e.isAlarm||e.isNoChurch||e.isNoOp||e.isWs)return; seen[e.id]=1; out.push(e); }); }); return out; };
NV.doneTxt=function(e){ return (e.liveEv&&e.liveEnd)?'已結束'+(e.liveEnd.actual!=null?'，實際 '+e.liveEnd.actual+' 分':''):isPending(e)?'待覆核，回「'+(e.body||e.title)+'」確認':e.ignored?'已忽略'+(e.allday?'':e.keepCount?'，時間照算':'，時間不算'):e.localDone?(e.allday?'只在這台標完成':'提前結束，只記在這台'):e.pastFixed?'已結束':e.lvDone?'已請假':(e.lvFork&&e.lvSent)?'已送出':'已完成'; };
NV.doneRow=function(e){ return '<button type="button" class="it" data-row="'+esc(e.id)+'" data-nv="sel" data-x="'+esc(e.id)+'"><span class="good">'+NV.ic('ok')+'</span><span class="x"><b>'+esc(dsum(e).replace(/^✓\s*/,''))+'</b><span class="m">'+(e.date===model.today?'今天':md(e.date))+(e.allday?'':' '+hm(e.s))+'・'+esc(e.cal)+'・<span class="'+(isPending(e)?'crit':'')+'">'+esc(NV.doneTxt(e))+'</span></span></span></button>'; };
/* 舊版這些按鈕會叫出新版還沒做的面板（規劃、請假），換成開舊版的連結 */
NV.STEP3='[data-resume],[data-nufill],[data-fullfill],[data-lv],[data-lvx],[data-lvrec],[data-fullleave],[data-lvopen],[data-lvdel]';
NV.toOld=function(root){ root.querySelectorAll(NV.STEP3).forEach(function(b){ b.outerHTML=NV.old(esc(b.textContent),b.classList.contains('b')?'b':'mini'); }); };
