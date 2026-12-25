/* 待安排清單、現在與下一件、要處理 */
'use strict';
/* ---- 畫面 ---- */
/* v1.6：全天未排分「逾期」與「今天」兩組（只有今天會有逾期），組內依建議順序 */
/* v2.50 規格【三】第 2 條 (9)：待安排一件一列兩行；先列 8 件，其餘按「再顯示 N 件」 */
var stripAll={}, STRIP_LIM=8;
/* v2.59 規格【十四】第 11 條：現在區清單高度＝前 4 件實際高度（一件折成兩行也看得到 4 件），第 5 件起區塊內捲 */
function nowFit(){ try{ document.querySelectorAll('.nowl.nowall').forEach(function(u){ u.style.maxHeight=''; var l=u.children; if(l.length>4){ u.style.maxHeight=Math.ceil(l[4].getBoundingClientRect().top-u.getBoundingClientRect().top)+'px'; } }); }catch(x){} }
window.addEventListener('resize',function(){ nowFit(); });
function tailAc(e){ var a=evLinks(e).filter(function(l){ return !/data-low/.test(l)&&(/chatbtn|開任務文件/.test(l)||(/data-endp/.test(l)&&e.intr)); }), m=remMsg(e); if(m)a=[msgBtn(m)].concat(a.filter(function(l){ return !/開任務文件/.test(l); })); return a; } /* v3.10 規格【三】第 2 條 (9)、【十五】第 9 條：有訊息全文時列尾改「複製訊息」；提醒的開對話只在詳細面板 */ /* v2.58 規格【十四】第 13 條：列尾的補記結束只在可能已中斷時 */
function stripRow(e,day){ var s=view.sim[e.id]||null, rems=view.nest&&view.nest[e.id], col=e.stale?'stale':'all', sel=SSEL===e.id, drag=!!(e.movable&&!e.finished);
  var ac=tailAc(e);
  var tm=e.allday?(e.span>1?'跨 '+e.span+' 天':'全天'):hm(e.s)+'–'+e.endTime;
  var imp=(!e.finished&&!e.holiday&&e.movable)?'<span class="imp i'+IMPK[e.rule.imp]+'" title="'+esc(e.rule.why||'一般')+'">'+e.rule.imp+'</span>':'';
  var st=e.overdue?ovTxt(e):e.stale?'逾時 '+e.endTime:(s&&s.over)?'排不下':e.wkFrom?'原排 '+md(e.wkFrom)+' 週'+SM.wdName(e.wkFrom):'';
  var estT=e.allday&&!e.holiday&&e.span===1&&!e.isLeave?(e.est!=null?dur(e.est*60):'暫估 30 分'):(!e.allday?dur(e.dur):'');
  var nar=gridBucket()===0, tail='<span class="sl-c">'+esc(e.cal||'')+'</span>'+(ac.length?'<span class="sl-a">'+ac.join('')+'</span>':''); /* 規格【三】第 2 條 (9)：寬 620px 以下日曆標籤與開對話併到第二行列尾，第一行只放編號、時刻、重要度與標題 */
  var l2a=convLine(e), l2b=(rems?'<span class="st-n">＋同對話提醒 '+rems.length+'</span>':'')+(estT?'<span class="st-e">預計 '+estT+'</span>':'')+uzTagL(e), l2=l2a+(nar?'':l2b);
  var h='<div class="sl-row st2r'+(sel?' sel':'')+(saving[e.id]?' saving':'')+'" data-sr="'+esc(e.id)+'" data-id="'+esc(e.id)+'" data-col="'+col+'"'+(drag?' draggable="true"':'')+' tabindex="0" aria-pressed="'+(sel?'true':'false')+'"><div class="st-1">'+(s&&!e.finished?'<span class="no" title="建議第 '+s.n+' 件">#'+s.n+'</span>':'')+'<span class="gt">'+tm+'</span>'+imp+'<span class="gn">'+esc(dsum(e))+(st?' <small class="gs bad">'+esc(st)+'</small>':'')+(function(){ var q=peerSt(e,(e.allday||e.overdue||e.stale)&&day&&day.date?day.date:null); return q?' <small class="gs'+(q[1]?' bad':'')+'">'+esc(q[0])+'</small>':''; })()+'</span>'+(nar?'':tail)+'</div>'+((l2||nar)?'<div class="st-2">'+l2+(nar?'<span class="st-r">'+l2b+tail+'</span>':'')+'</div>':'')+'</div>';
  if(sel&&gridBucket()===0){ var keep=xp[e.id], c; xp[e.id]=true; try{ c=card(e,col,day); }finally{ xp[e.id]=keep; } h+='<div class="spanel st-open">'+c+'</div>'; } /* 620px 以下：該列下方展開 */ else if(sel&&gridBucket()===1)h+=slotPanel(day,{k:col,ev:e,strip:true}); /* v3.74 規格【十五】第 5 條：620–900px 也在該列正下方展開，帶面板標頭與 × */
  return h; }
function stripRows(list,day,early){ early=early||[]; /* v1.10：不再分上下多列，一列卡片＋篩選鈕；依建議順序（#），卡片上的「已過」「逾期」標記區分來源 */
  var st=list.filter(function(e){return e.stale}), od=list.filter(function(e){return e.overdue&&!e.openNow}), td=list.filter(function(e){return (!e.overdue&&!e.stale)||e.openNow});
  var F=[['all','全部',list],['stale','逾時',st],['over','逾期',od],['today','今天',td]], Fn=F.slice(1).filter(function(f){return f[2].length}); /* v2.03：篩選併一排，0 件不顯示；只有一種就不顯示該組 */
  if(Fn.length<2||!F.some(function(f){return f[0]===sf&&f[2].length}))sf='all';
  var shown=F.filter(function(f){return f[0]===sf})[0][2];
  var sfBtn=function(f){ return '<button type="button" class="sf'+(f[0]==='stale'||f[0]==='over'?' sfw':'')+'" data-sf="'+f[0]+'" aria-pressed="'+(sf===f[0])+'">'+f[1]+' <span class="n">'+f[2].length+'</span></button>'; };
  var g1=Fn.length>1?[F[0]].concat(Fn).map(sfBtn).join(''):'';
  var CO=SM.CALS.map(function(c){return c.name}), cats=[]; list.forEach(function(e){ if(cats.indexOf(e.cal)<0)cats.push(e.cal); }); cats.sort(function(a,b){ var i=CO.indexOf(a),j=CO.indexOf(b); return (i<0?99:i)-(j<0?99:j); });
  if(sc!=='all'&&cats.indexOf(sc)<0)sc='all'; if(cats.length<2)sc='all';
  var g2=cats.length>1?['all'].concat(cats).map(function(c){ var n=c==='all'?shown.length:shown.filter(function(e){return e.cal===c}).length; if(c!=='all'&&!n&&sc!==c)return ''; return '<button type="button" class="sf" data-sc="'+esc(c)+'" aria-pressed="'+(sc===c)+'">'+(c==='all'?'全部日曆':esc(c))+' <span class="n">'+n+'</span></button>'; }).join(''):'';
  /* v2.32 規格【三】第 2 條 (11)：鈕上寫明結果，件數與 applyPp 寫入的是同一份清單（不受日曆篩選影響） */
  var ppL=st.filter(function(e){return e.movable&&e.pp&&!pastSelf(e)}), ppY=ppL.filter(function(e){return e.pp.allday}).length, ppX=ppL.length-ppY, ppH=sc!=='all'?ppL.filter(function(e){return e.cal!==sc}).length:0;
  var ppB=(sf==='all'||sf==='stale')&&ppL.length?'<button type="button" class="mini" data-w data-ppall="1" title="寫入日曆；寫錯可按「復原上一步」">已過 '+ppL.length+' 件：'+(ppX?ppX+' 件順延到同時段空檔':'')+(ppX&&ppY?'、':'')+(ppY?ppY+' 件改今天全天':'')+(ppH?'（含其他日曆 '+ppH+' 件）':'')+'</button>':'';
  var chips=(g1||g2||ppB)?'<div class="sfil" role="group" aria-label="篩選待安排">'+g1+(g1&&g2?'<span class="sfsep" aria-hidden="true"></span>':'')+g2+ppB+'</div>':'';
  if(sc!=='all')shown=shown.filter(function(e){return e.cal===sc});
  view.stripShown=shown.map(function(e){return e.id}); /* v2.22 */
  var lim=stripAll[day.date]?1e9:STRIP_LIM, vis=shown.filter(function(e,i){return i<lim||e.id===SSEL}), more=shown.length-vis.length; view.stripShown=vis.map(function(e){return e.id});
  return chips+'<div class="slist st-list">'+vis.map(function(e){return stripRow(e,day)}).join('')+'</div>'+(more>0?'<button type="button" class="fd-more" data-stmore="1">再顯示 '+more+' 件 ›</button>':''); }
function ppOp(e){ return {type:'time',calId:e.calId,id:e.id,ev:e,to:e.pp.allday?{allday:true,date:e.date}:{allday:false,date:e.date,s:e.pp.s,e:e.pp.e}}; }
function applyPp(id,lbl){ var day=model.days[sel], list=day.events.filter(function(e){return e.stale&&e.pp&&e.movable&&(id?e.id===id:!pastSelf(e))}); /* v3.05 H5：批次不動自建的，單件「順延」照給 */
  var ny=list.filter(function(e){return e.pp.allday}).length, nx=list.length-ny; /* v2.32：批次訊息分開寫順延與改全天 */
  commit(list.map(ppOp),id?''+(list[0]&&list[0].pp.allday?(lbl||'移回待安排'):'順延'):[nx?'已順延 '+nx+' 件':'',ny?'改今天全天 '+ny+' 件':''].filter(Boolean).join('、')); }

/* v2.04：現在／下一件（規格【三】第 13 條）：只看今天；定時、未完成、會佔時間的事；沒有當下的事就寫空檔，不替 本人 挑事 */
/* v3.36 規格【三】第 13 條、【十四】第 11 條：進行中的對話落在今天時段欄的哪一段；不在時段欄（前幾天開始、全天或別天）回空字串 */
function liveSlotK(e,day){ if(!day||e.date!==day.date||e.allday||e.overdue||e.stale)return ''; var k=SM.column(e,day.work,day.church); return (day.slots||[]).some(function(c){return c.k===k})?k:''; }
function nowHtml(day){ if(day.date!==model.today)return ''; var n=nowMin(), left=function(m){return m>=60?dur(m):m+' 分'};
  /* v3.36 規格【三】第 13 條、【十四】第 11、12 條：現在區只列例外（可能已中斷、超過預計、時段欄看不到的進行中對話），其餘併成一行摘要，下接下一件 */
  var ev=day.events.filter(function(e){return !e.sameHost&&!e.allday&&!e.finished&&!e.stale&&!e.overdue&&!e.noCount&&!e.isLeave&&!e.isAlarm&&!e.isEarly&&!e.holiday}).sort(function(a,b){return a.s-b.s});
  var lives=ALL.filter(function(e){return e.live&&!e.finished}).sort(function(a,b){return a.liveAt<b.liveAt?-1:a.liveAt>b.liveAt?1:0});
  var ovr=function(c){ return (c.liveAge||0)-(c.liveN||60); }, lf=function(m){return m>=60?dur(m):m+' 分'}, endB=function(c){ return '<button type="button" class="mini" data-w data-endp="'+esc(c.id)+'" title="'+esc(ENDP_TIP)+'">結束</button>'; }; /* v3.89：補記結束升級為結束 */
  var xi=[], xo=[], xs=[], ks={};
  lives.forEach(function(c){ var k=liveSlotK(c,day), o=ovr(c);
    if(c.intr)xi.push({c:c,st:'可能已中斷，'+liveSince(c)+' 開始，已 '+dur(c.liveAge)+(c.intrBy?'；同任務的「進行中：'+c.intrBy.name+'」已於 '+(c.intrBy.at.slice(0,10)===model.today?'':md(c.intrBy.at.slice(0,10))+' ')+c.intrBy.at.slice(11)+' 結束':''),bad:true,a:endB(c),o:0});
    else if(o>0)xo.push({c:c,st:'已 '+lf(Math.max(0,c.liveAge||0))+'／預計 '+lf(c.liveN||60)+'，超過 '+lf(o),bad:true,a:endB(c),o:o});
    else if(!k)xs.push({c:c,st:liveSince(c)+' 開始，已 '+lf(Math.max(0,c.liveAge||0))+'／預計 '+lf(c.liveN||60)+'，時段欄看不到',bad:false,a:endB(c),o:0});
    else ks[k]=(ks[k]||0)+1; });
  xo.sort(function(x,y){return y.o-x.o});
  var xd=ALL.filter(schedLate).map(function(c){ var ch=(c.kind==='claude'&&((c.v2&&!c.v2rem)||c.fork))?chatBtn(c.project,wtOpener(c),c):''; return {c:c,st:'排程 '+schedTxt(c)+' 沒回來，已過 '+lf(schedPast(c)),bad:true,a:endB(c)+ch,o:0}; }); /* v3.37 規格 v3.81【十四】第 9、11 條：排程沒回來接在可能已中斷之後 */
  var rows=xi.concat(xd,xo,xs), nLive=lives.length-xi.length-xo.length-xs.length;
  var wts=ev.filter(function(e){return !e.live&&e.s<=n&&e.s+e.dur>n}); wts.forEach(function(e){ var k=SM.column(e,day.work,day.church); ks[k]=(ks[k]||0); });
  var nxt=ev.filter(function(e){return !e.live&&e.s>n})[0]||null;
  var parts=[]; if(nLive)parts.push('進行中 '+nLive+' 件'); if(wts.length)parts.push('排定還沒開 '+wts.length+' 件');
  var names=(day.slots||[]).filter(function(c){return ks[c.k]!=null}).map(function(c){return c.t});
  var nxT=nxt?'下一件 '+hm(nxt.s)+'　'+esc(dn(nxt))+'（'+dur(nxt.dur)+'）':''; /* v3.63：大字一律寫下一件（挑法照舊），原本的灰字下一件拿掉；parts、names 照算不顯示 */
  var main='';
  if(parts.length)main='<p class="nsum">'+(nxT||'今天沒有其他排定的事')+'</p>';
  else if(!rows.length){ main='<p class="t">'+(nxt?'現在是空檔，'+nxT:'今天沒有其他排定的事')+'</p>'; }
  else if(nxt)main='<p class="nsum">'+nxT+'</p>';
  if(rows.length){ main+='<p class="lb">要注意 '+rows.length+' 件</p><ul class="nowl nowall">'+rows.map(function(r){ return '<li><span class="nw-t">'+esc(dn(r.c))+'</span><small'+(r.bad?' class="bad"':'')+'>'+esc(r.st)+'</small>'+r.a+'</li>'; }).join('')+'</ul>'; setTimeout(nowFit,0); }
  main+=nowMore(day,ev,nxt,n);
  return '<section class="now" aria-label="現在與下一件"><div>'+main+'</div></section>'; } /* v3.63：13px 灰字下一件刪掉 */
/* v3.66 規格【三】第 13 條：寬 900px 以上，大字下列接下來 2 件（今天沒了接明天，標日期）與今天已完成件數；窄螢幕不顯示 */
function nowMore(day,ev,nxt,n){ var ok=function(e){return !e.sameHost&&!e.allday&&!e.finished&&!e.stale&&!e.overdue&&!e.noCount&&!e.isLeave&&!e.isAlarm&&!e.isEarly&&!e.holiday&&!e.live}, up=ev.filter(function(e){return !e.live&&e.s>n&&e!==nxt}).map(function(e){return {e:e,d:''}});
  var tm=(model.days||[]).filter(function(d){return d.date>day.date})[0];
  if(up.length<2&&tm)up=up.concat(tm.events.filter(ok).sort(function(a,b){return a.s-b.s}).map(function(e){return {e:e,d:tm.date}}));
  up=up.slice(0,2); var dn0=day.events.filter(function(e){return e.finished&&!e.sameHost&&!e.overdue&&!e.stale&&!e.isLeave&&!e.isAlarm&&!e.holiday}).length;
  var h=up.length?'<p class="lb">接下來</p><ul class="nwx-l">'+up.map(function(x){ return '<li><span class="nwx-tm">'+(x.d?md(x.d)+' ':'')+hm(x.e.s)+'</span><span class="nwx-t">'+esc(dn(x.e))+'</span><small>'+esc(dur(x.e.dur)+(x.e.cal?'・'+x.e.cal:''))+'</small></li>'; }).join('')+'</ul>':'';
  return '<div class="nwx">'+h+'<p class="nwx-d">今天已完成 '+dn0+' 件</p></div>'; }
/* 規格【三】第 18 條 (4)：待辦的要處理分頁（補提醒、人資系統 補建、規劃排程排到一半、等待區待確認、會後收尾） */
function inboxHtml(day){ if(!model||day.date!==model.today)return []; var it=[], rw=function(k,h){ return '<div class="mt-r hot"><small class="mt-k">'+k+'</small>'+h+'</div>'; };
  dtTodo(day).forEach(function(h){ it.push(rw('要處理',h)); });
  var pn=pendNote(day); if(pn)it.push(rw('規劃排程',pn));
  var W=(typeof WAITL!=='undefined'&&WAITL?WAITL:[]).filter(function(e){ return e.wt&&!e.finished; }), wa=W.filter(function(e){return wtRank(e)===0}).length, wb=W.filter(function(e){return wtRank(e)===1}).length;
  if(wa||wb)it.push(rw('等待',[wa?'併入待確認 '+wa+' 件':'',wb?'找不到 '+wb+' 件':''].filter(Boolean).join('、')+' <button type="button" class="mini" data-wtaopen="1">看</button>'));
  W.filter(function(e){ return e.wt.k==='hold'&&holdDue(e); }).sort(function(a,b){ return holdDays(b)-holdDays(a); }).forEach(function(e){ it.push(rw('等候','該追了：'+esc(dsum(e))+'（等 '+esc(e.hold.who||'（未寫對象）')+'，已 '+holdDays(e)+' 天） <button type="button" class="mini" data-wtaopen="'+esc(e.id)+'">看</button>')); }); /* v3.85 規格【十八】第 12 條：追蹤日到了 */
  var mt=mtgRows(day); mt.forEach(function(h){ it.push(h); });
  return it; }
