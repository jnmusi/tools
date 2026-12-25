/* 把事件整理成每天的時段、容量、可提前的事 */
'use strict';
/* ---- 建模 ---- */
function nowMin(){ return SM.toMin(SM.nowTaipei().slice(11)); }
/* v2.23：會佔時間的定時事件（並行判定、疊在…用）；進行中事件的已開始分鐘 */
/* v3.09 規格【三】第 3 條 (13)：同一件——家庭日曆事件說明有標記行、指向同一天時間重疊的公司帳號日曆事件時，兩筆合成一張卡片；時間長的當主體，一樣長用家庭那筆 */
function sameLink(d){ d.events.forEach(function(e){ if(e.calId!==FAM_ID||e.allday||!e.sameId)return; var p=d.events.filter(function(x){return x.id===e.sameId&&x.crole==='company'&&!x.allday&&!x.isLeave&&x.date===d.date})[0];
    if(!p||!(p.s<e.e&&e.s<p.e)||p.sameHost||p.sameGuest){ e.sameBad=true; return; } var h=(e.e-e.s)>=(p.e-p.s)?e:p, g=h===e?p:e; g.sameHost=h.id; h.sameGuest=g; e.samePeer=p; p.sameFam=e; }); }
function sameCands(e){ if(!e||e.calId!==FAM_ID||e.allday||e.sameId||e.lvDone||e.finished||!model)return []; var d=model.days.filter(function(x){return x.date===e.date})[0]; if(!d)return [];
  return d.events.filter(function(x){ return x.crole==='company'&&!x.allday&&!x.isLeave&&!x.finished&&!x.sameHost&&!x.sameGuest&&x.date===e.date&&x.s<e.e&&e.s<x.e; }); }
function cntList(d,excl){ return d.events.filter(function(x){ return x!==excl&&!x.sameHost&&!x.allday&&!x.overdue&&!x.stale&&!x.holiday&&!x.isLeave&&x.date===d.date&&((!x.finished&&!x.noCount)||x.keepCount); }).map(function(x){ return {s:x.s,e:x.e,cls:x.cls,id:x.id}; }); }
function liveAge(e){ var t=Date.parse(String(e.liveAt||'').replace(' ','T')+':00+08:00'); return isNaN(t)?0:Math.max(0,Math.round((Date.now()-t)/60000)); }
function liveSince(e){ return (e.liveAt.slice(0,10)===model.today?'':md(e.liveAt.slice(0,10))+' ')+e.liveAt.slice(11); }
/* v3.37 規格 v3.81【十四】第 9 條、【十】第 9 條：等排程的顯示字樣與排程沒回來（排程時刻過 30 分仍沒有新的開始行） */
var SCHED_LATE=30;
function schedTxt(e){ var a=e.sched&&e.sched.at; return a?(a.slice(0,10)===model.today?'':md(a.slice(0,10))+' ')+a.slice(11):String(e.sched&&e.sched.raw||'').replace(/^等排程\s*/,''); }
function schedPast(e){ var a=e.sched&&e.sched.at; if(!a)return 0; var t=Date.parse(a.replace(' ','T')+':00+08:00'); return isNaN(t)?0:Math.round((Date.now()-t)/60000); }
function schedLate(e){ return !!(e.sched&&!e.done&&!e.check&&schedPast(e)>=SCHED_LATE); }
function build(){
  EVX={}; DUPN={}; NULV=[]; var today=state.today, days=[], offDays={}, ov={}, ovEv={}, nm=nowMin(), all=[];
  state.holidays.forEach(function(h){ if(/國定假日/.test(h.description||''))offDays[SM.eventDate(h).date]=h.summary||''; });
  SM.CALS.forEach(function(c){ (state.events[c.role]||[]).forEach(function(ev){ var e=SM.parseEvent(ev,c,false); if(e.isStarDup)DUPN[e.date]=(DUPN[e.date]||0)+1; if(e.nuLv)NULV.push(e); if(e.skip)return; if(canIgn(e)&&ign[e.id]){ e.finished=true; e.ignored=true; e.keepCount=!e.allday&&ign[e.id].c===1; } else if(canLocal(e)&&ldone[e.id]){ e.finished=true; e.localDone=true; } all.push(e); }); });
  state.holidays.forEach(function(ev){ var e=SM.parseEvent(ev,{id:SM.HOLIDAY_CAL,name:LBL.holiday,role:'holiday',g:'gh'},true); if(!e.skip)all.push(e); });
  var byOwn={}; all.forEach(function(e){ if(e.v2&&!e.v2rem){ (byOwn[e.owner]=byOwn[e.owner]||[]).push(e); } }); all.forEach(function(e){ if(e.v2rem&&!e.fork&&!e.liveEv){ var rs=byOwn[e.owner]||[], d=rs.filter(function(r){return r.taskDoc})[0]; e.taskDoc=d?d.taskDoc:''; } });  /* v1.87：行動提醒以 ① 歸屬對到 ② 歸屬相同的回訪事件，取 ⑤ 任務文件連結；同歸屬多筆取任一筆 */
  ALL=all; OFFD=offDays; OVD=ov; WCL=((state&&state.closed)||[]).map(function(ev){ try{ return SM.parseEvent(ev,{id:ARC_CAL,name:LBL.archive,role:'archive',g:'gh'},false); }catch(_){ return null; } }).filter(Boolean); WAITL=[]; all.forEach(function(e){ e.wt=undefined; }); all.forEach(function(e){ var w=wtOf(e); if(!w)return; if(w.k==='open'){ if(!e.live&&!e.finished&&e.date<=today)e.openNow=true; } /* v3.18：日期在今天以後的可開事件留在原日期（規格【十八】第 5 條，維修行程管理器 11/30-5） */ else { e.waiting=true; if(w.k==='hold')e.holdW=true; WAITL.push(e); } }); try{ mtCalc(all); }catch(x){ MTG={past:[],unread:[],wrap:[],self:0}; } /* v3.06 規格【十八】第 3、5 條：等待中的收進等待區，可開的放今天待安排 */ var wsm={}; all.forEach(function(e){ if(e.isWs)wsm[e.date]=RT.wsAlt; }); SM.setWs(wsm); /* v2.33 */
  all.forEach(function(e){ if(e.allday&&(e.isMakeup||e.isLeave)&&e.crole==='ctx'){ /* v3.56 規格【三】第 2 條 (3)：整天請假與補班只認 公司日曆 */ for(var k=0;k<(e.span||1);k++){ var d=SM.addDays(e.date,k); ov[d]=e.isMakeup?'makeup':'leave'; ovEv[d]=e; } } });
  for(var i=0;i<7;i++){ var d=SM.addDays(today,i); days.push({date:d,events:[],work:SM.isWorkday(d,offDays,ov),off:offDays[d]||'',ov:ov[d]||'',ovEv:ovEv[d]||null}); }
  /* 逾期：可寫日曆上日期早於今天、沒完成沒結案、可移動或屬於 Claude 對話的事件，放進今天的全天未排 */
  all.forEach(function(e){ var c=SM.CALS.filter(function(x){return x.id===e.calId})[0];
    var last=e.allday?SM.addDays(e.date,(e.span||1)-1):e.date;
    if(last<today&&c&&!c.ro&&!e.finished&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.isAlarm&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&(e.span||1)===1&&!e.recur&&!e.fixDate&&(e.movable||e.kind==='claude')&&!e.live&&!e.liveEv&&!e.waiting&&!e.sched){ e.overdue=true; } if(e.openNow)e.overdue=true; /* v3.06：可開的不論日期放今天待安排（借逾期的位置，標「可開」、不判逾期） */ /* v2.23：進行中不算逾期 */ /* v1.80：重複性與日期固定的事過了就過了，不列逾期 */ });
  all.forEach(function(e){ e.rule=SM.ruleInfo(e,today); EVX[e.id]=e; if(e.waiting)return; /* v3.06 規格【十八】第 3 條：等待中的不進待安排、時段欄、現在區、件數與容量 */ if(!e.overdue&&e.crole==='ctx'&&e.allday&&(e.span||1)===1&&!e.finished&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.isNoOp&&!e.isWs&&!e.isAlarm&&!e.fixDate&&!e.live&&(e.movable||e.kind==='claude')){ var dd0=days.filter(function(d){return d.date===e.date})[0], wk0=dd0&&!dd0.work?days.filter(function(d){return d.date>e.date&&d.work})[0]:null; if(wk0){ e.wkFrom=e.date; wk0.events.push(e); return; } } /* v3.84 規格【三】第 2 條 (9)：日期落在非工作日的 公司 全天事件，改顯示在它之後第一個工作日的待安排，日曆日期不動 */ if(e.overdue){ var tg=days[0]; if(!tg.work&&e.crole==='ctx'){ var wd=days.filter(function(d){return d.work})[0]; if(wd){ tg=wd; e.ovWk=wd.date; } } tg.events.push(e); return; } /* v3.83 規格【三】第 2 條 (9)：今天是非工作日時，逾期與可開的 公司 事放到下一個工作日的待安排 */ days.forEach(function(d){ var last=e.allday?SM.addDays(e.date,(e.span||1)-1):e.date; if(d.date>=e.date&&d.date<=last)d.events.push(e); }); });
  days.forEach(function(d){ var nx=SM.addDays(d.date,1); d.noChurchEv=all.filter(function(e){return e.isNoChurch&&e.date===d.date})[0]||null; d.church=SM.weekday(d.date)===0&&!d.work&&!d.noChurchEv;
    d.noOpEv=all.filter(function(e){return e.isNoOp&&e.date===d.date})[0]||null; d.op=SM.weekday(d.date)===1&&d.work&&!d.noOpEv; /* v1.6：週一 OP 到 HH:MM */
    d.opt={wake:wakeFor(d.date),sleep:sleepAt(d.date,all.filter(function(e){return e.date===nx})),sleepRule:SM.sleepFor(d.date,all.filter(function(e){return e.date===nx})),church:d.church,op:d.op,ws:SM.wsOf(d.date),buf:bufFor(d.date)}; d.slots=SM.slots(d.work,d.opt); });
  /* v1.7：逾時、沒打勾的定時事件併入今天的「待安排」，附順延建議 */
  if(days[0].date===today)SM.postpone(days[0].events,days[0].slots,days[0].work,days[0].church,nm).forEach(function(x){ x.e.stale=true; x.e.pp=x.to; });
  if(days[0].date===today)days[0].events.forEach(function(e){ if(!e.allday&&!e.overdue&&!e.finished&&!e.stale&&!e.isLeave&&e.e<=nm&&!e.live&&!e.sched&&(!e.movable||(e.noCount&&!e.freeRem))){ e.finished=true; e.pastFixed=true; } }); /* v1.24：今天已結束的固定行程（會議、家庭日曆等）收進該時段的「已完成」，不再一直佔著時段欄 */
  days.forEach(function(d){ d.events.sort(function(a,b){ return (a.allday?-1:a.s)-(b.allday?-1:b.s)||a.title.localeCompare(b.title); }); d.open=d.events.filter(function(e){return !e.finished&&!e.holiday&&!e.isMakeup&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.lvRec&&!(e.allday&&e.isLeave)&&e.crole!=='family'&&e.crole!=='kid'}).length; /* v3.05 甲4 規格【二】第 1 條、【三】第 1 條：日期頁籤件數不算家庭與小孩日曆 */ d.h=SM.hours(d.events,d.date,today,nm,d.opt); d.left=d.h.left; });
  all.forEach(function(e){ if(e.live){ e.liveAge=liveAge(e); e.intr=e.liveAge>=Math.max(120,(e.liveN||60)*2); } }); /* v2.23 規格【十四】第 12 條：中斷門檻 max(2 小時, 預計 × 2) */
  /* v2.38 規格【十四】第 12 條「同任務已結束」：同任務的「進行中：」事件在本事件最後一行開始行之後已結束，就不等門檻、直接標可能已中斷（只提示，不寫日曆） */
  var lvDone=all.filter(function(x){return x.liveEv&&x.finished&&x.liveEnd&&x.liveEnd.at;});
  if(lvDone.length)all.forEach(function(e){ if(!e.live||e.intr||e.liveEv||!e.v2)return;
    var nb=(e.fork?e.title.replace(/^開[：:]\s*/,''):String(e.body||'')).replace(/（凍：[^）]*）\s*$/,'').replace(/\s+$/,'').replace(/（等：[^）]*）\s*$/,'').trim(), ow=e.fork?'':String(e.owner||'').trim(), hit=null;
    lvDone.forEach(function(x){ var xn=String(x.owner||'').trim(), x1=xn.split(/[｜|]/)[0].trim(); if(x.liveEnd.at>e.liveAt&&((nb&&xn===nb)||(ow&&x1===ow))&&(!hit||x.liveEnd.at>hit.liveEnd.at))hit=x; });
    if(hit){ e.intr=true; e.intrBy={name:String(hit.owner||'').trim(),at:hit.liveEnd.at}; } });
  days.forEach(sameLink); /* v3.09 規格【十四】第 6 條：同一件合成一張卡片 */
  days.forEach(function(d){ d.cc=SM.concur(cntList(d,null)); d.events.forEach(function(e){ if(!e.allday&&e.date===d.date&&d.cc.grp[e.id])e.grp=d.cc.grp[e.id]; }); }); /* v2.23 規格【十四】第 4、6 條 */
  return {today:today,days:days};
}
/* v1.13：當天還有空檔時，從之後幾天挑可提前做的事（全天、可移動、非回訪、非等人回覆、非小孩日曆、放得進剩餘空檔） */
function offMin(day){ return day.slots.reduce(function(n,x){ return (x.fixed||x.k==='am'||x.k==='pm')?n:n+Math.max(0,SM.slotCap(day.events,x,day.date,model.today,nowMin()).left); },0); } /* v1.16：工作日的晨間＋晚上剩餘 */
function freeMin(day){ if(day.work)return Math.max(0,day.left*60)+offMin(day); /* 待安排超出工時的部分不扣晚上：工作的積壓該改到其他工作日，不是塞進晚上 */ /* v1.14：非工作日＝各時段（週日固定行程除外）剩餘空檔合計，扣掉待安排 */
  var f=day.slots.reduce(function(n,x){ return x.fixed?n:n+Math.max(0,SM.slotCap(day.events,x,day.date,model.today,nowMin()).left); },0); return f-day.h.unsched*60; }
function earlyCands(day,all){ var free=freeMin(day); if(!(free>=15))return []; var out=[], IR={'高':0,'中':1,'低':2};
  model.days.forEach(function(d){ if(d.date<=day.date)return; d.events.forEach(function(e){
    if(!e.allday||e.overdue||e.finished||!e.movable||e.holiday||(e.span||1)>1||e.isLeave||e.isMakeup||e.isNoChurch||e.isNoOp||e.isWs||e.isAlarm||e.check||noEarly(e))return; /* v1.14：回訪也可提前；v2.73 凍結中與有依賴標註的不列 */
    if(e.rule.wait||(day.work&&e.crole==='kid'&&offMin(day)<15)||(!day.work&&e.crole==='ctx'))return; /* v3.83 規格【十三】第 5 條：非工作日不提前 公司 的事 */ var m=Math.round((e.est!=null?e.est:SM.EST_GUESS)*60); if(m>free)return; if(out.some(function(x){return x.e===e}))return; out.push({e:e,m:m}); }); });
  var L=out.map(function(x){return x.e}).sort(earlyCmp(day)); return all?L:L.slice(0,3); }
function earlyCmp(day){ var IR={'高':0,'中':1,'低':2}, offOnly=!day.work||day.left*60<15; /* 只剩工時外（晚上、晨間、週末）時，非工作的事優先 */ function im(e){ var v=IR[e.rule&&e.rule.imp]; return v==null?1:v; } function mm(e){ return Math.round((e.est!=null?e.est:SM.EST_GUESS)*60); } function sc(a,b){ return a<b?-1:a>b?1:0; }
  return function(a,b){ return (offOnly?((a.crole==='ctx')-(b.crole==='ctx')):0)||(im(a)-im(b))||sc(a.date,b.date)||(mm(a)-mm(b))||sc(String(a.summary||''),String(b.summary||''))||sc(a.id,b.id); }; } /* v3.86 規格 v4.28【十三】第 18 條 (4)：同分再比標題與 id，每次排出一樣 */
/* v1.15 提醒與改時間 */
function remTxt(r){ if(!r||!r.known)return ''; return r.mode==='min'?(r.min===0?'準時提醒':'提醒 '+r.min+' 分前'):r.mode==='default'?'預設提醒':r.mode==='none'?'無提醒':'有提醒'; }
function noRem(day){ var nm=day.date===model.today?nowMin():-1; return day.events.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&e.movable&&!e.finished&&!e.live&&e.s>nm&&e.rem&&e.rem.known&&e.rem.mode==='none'}); }
function rtRow(e,day){ var id=esc(e.id), nm=day.date===model.today?SM.ceil5(nowMin()):SM.wsOf(day.date), s0=e.allday||e.overdue?Math.min(Math.max(nm,360),1380):e.s, d0=e.allday?Math.round((e.est!=null?e.est:SM.EST_GUESS)*60):e.dur;
  var durs=[15,30,45,60,90,120,180,240]; if(e.allday)SM.EST_OPTS.forEach(function(h){ var m=Math.round(h*60); if(durs.indexOf(m)<0)durs.push(m); }); /* v3.78：全天事件的長度即預計工時，選項含全部預計工時值 */ if(durs.indexOf(d0)<0){durs.push(d0);} durs.sort(function(a,b){return a-b});
  var cur=remTxt(e.rem)||'未知', ro=(e.allday?[]:[['','維持'+(cur==='未知'?'':'（'+cur.replace(/^提醒\s*|提醒$/g,'')+'）')]] /* v3.77：「維持（提醒 10 分前）」縮成「維持（10 分前）」，只改顯示字 */).concat([['none','不提醒'],['0','準時'],['5','5 分前'],['10','10 分前'],['15','15 分前'],['30','30 分前']]);
  var opts=[]; for(var t=360;t<=1380;t+=15)opts.push(t); if(opts.indexOf(s0)<0){opts.push(s0);opts.sort(function(a,b){return a-b});} /* v1.21：改用 24 小時制選單，手機的時間輸入會顯示成 1:30 看不出上下午 */
  return '<div class="rt"><label>開始 <select class="mini" data-w data-tt="'+id+'">'+opts.map(function(t){return '<option value="'+hm(t)+'"'+(t===s0?' selected':'')+'>'+hm(t)+'</option>'}).join('')+'</select></label><label>長度 <select class="mini" data-w data-tdur="'+id+'">'+durs.map(function(m){return '<option value="'+m+'"'+(m===d0?' selected':'')+'>'+dur(m)+'</option>'+(m===d0&&e.allday&&e.est==null&&e.movable&&!e.finished?'<option value="'+m+'!">'+dur(m)+'（確認）</option>':''); /* v3.78：預計工時未設時，另給「30 分（確認）」把暫估定下來 */}).join('')+'</select></label>'
    +'<label>提醒 <select class="mini" data-w data-trem="'+id+'">'+ro.map(function(o){return '<option value="'+o[0]+'"'+((e.allday&&o[0]==='5')?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></label><button type="button" class="mini primary" data-w data-tgo="'+id+'">'+(e.allday?'排在這個時間':'改時間')+'</button></div>'; }
function setTime(id){ var e=EVX[id], day=model.days[sel]; if(!e)return; var box=document.querySelector('.card[data-id="'+id+'"]'); if(!box)return;
  var tv=(box.querySelector('[data-tt]')||{}).value, dm=parseInt((box.querySelector('[data-tdur]')||{}).value,10), rv=(box.querySelector('[data-trem]')||{}).value;
  if(!tv||!dm){ note('<span class="err">請填開始時間與長度</span>'); return; }
  var s=SM.toMin(tv), en=s+dm, rem=rv===''?undefined:rv==='none'?'none':+rv;
  if(en>1440){ note('<span class="err">結束時間超過午夜，請縮短或改到隔天</span>'); return; }
  var same=!e.allday&&!e.overdue&&e.date===day.date&&e.s===s&&e.e===en, ops;
  if(same){ if(rem===undefined){ note('<span class="st">時間和提醒都沒變</span>'); return; } ops=[{type:'rem',calId:e.calId,id:e.id,ev:e,rem:rem}]; }
  else ops=[{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:s,e:en},rem:rem}];
  var clash=day.events.filter(function(x){return x!==e&&!x.allday&&!x.overdue&&!x.stale&&((!x.finished&&!x.noCount)||x.keepCount)&&!x.holiday&&!x.isLeave&&x.s<en&&x.e>s}).map(function(x){return x.summary});
  commit(ops,(same?'改提醒':'改時間到 '+hm(s)+'–'+hm(en))+(rem!==undefined?'（'+(rem==='none'?'不提醒':rem===0?'準時提醒':'提醒 '+rem+' 分前')+'）':''),false,false,clash.length?'和「'+clash.slice(0,2).join('」「')+'」'+(clash.length>2?'等 '+clash.length+' 件':'')+'時間重疊':''); }
/* ---- v2.07 排程補漏：規格【十三】第 14 條非工作日上限 ---- */
var NW_KEY='tools-schedule-nwcap-v1', NW_DEF=2, NW_OPTS=[0,1,2,3,4,6];
function nwAll(){ try{ return JSON.parse(localStorage.getItem(NW_KEY)||'{}')||{}; }catch(x){ return {}; } }
function nwCap(date){ var v=nwAll()[date]; return v==null?NW_DEF:+v; }
/* v2.58 規格【三】第 4 條：睡前緩衝（0／30／60 分，預設 60），依日期存在這台瀏覽器 */
var BUF_KEY='tools-schedule-bedbuf-v1', BUF_DEF=60, BUF_OPTS=[0,30,60];
/* v3.27 規格【三】第 2 條 (5)：睡覺時間逐日可改（HH:MM–24:00），只存這台裝置；改回規則值就刪掉紀錄 */
var SLP_KEY='tools-schedule-sleep-v1'; function slpAll(){ try{ return JSON.parse(localStorage.getItem(SLP_KEY)||'{}')||{}; }catch(x){ return {}; } }
function sleepAt(date,nx){ var v=slpAll()[date]; return (v!=null&&+v>=1290&&+v<=1440)?+v:SM.sleepFor(date,nx); }
function slpSet(date,v,rule){ try{ var o=slpAll(), keep={}, td=(typeof model!=='undefined'&&model&&model.today)||SM.nowTaipei().slice(0,10); Object.keys(o).forEach(function(k){ if(k>=td)keep[k]=o[k]; }); if(v===rule)delete keep[date]; else keep[date]=v; localStorage.setItem(SLP_KEY,JSON.stringify(keep)); }catch(x){} }
function bufAll(){ try{ return JSON.parse(localStorage.getItem(BUF_KEY)||'{}')||{}; }catch(x){ return {}; } }
function bufFor(date){ var v=bufAll()[date]; return v==null||BUF_OPTS.indexOf(+v)<0?BUF_DEF:+v; }
function bufSet(date,m){ try{ var o=bufAll(), keep={}; Object.keys(o).forEach(function(k){ if(k>=model.today)keep[k]=o[k]; }); if(m===BUF_DEF)delete keep[date]; else keep[date]=m; localStorage.setItem(BUF_KEY,JSON.stringify(keep)); }catch(x){} }
function bufTxt(m){ return m?'睡前 '+m+' 分不碰 3C':'不留睡前緩衝'; }
function nwSet(date,h){ try{ var o=nwAll(), keep={}; Object.keys(o).forEach(function(k){ if(k>=model.today)keep[k]=o[k]; }); keep[date]=h; localStorage.setItem(NW_KEY,JSON.stringify(keep)); }catch(x){} }
function estMin(e){ return Math.round((e.allday?(e.est!=null?e.est:SM.EST_GUESS):e.dur/60)*60); }
function dayMovMin(d){ return d.events.reduce(function(n,e){ if(e.finished||!e.movable||e.holiday||e.isLeave||e.noCount||(e.allday&&(e.span||1)>1))return n; return n+estMin(e); },0); }
function nwLeft(d){ return Math.min(nwCap(d.date)*60-dayMovMin(d),Math.round(freeMin(d))); }
function dayRemain(d){ return d.work?Math.round(d.left*60):nwLeft(d); } /* 分鐘；工作日為上班時段剩餘，非工作日依第 14 條，負數＝超量 */
/* ---- v2.57 規格【十三】第 16 條：之後幾天的容量（v3.07 起只剩時間尺）；只給其餘改期、「調整…」選單與傳給 Claude 用 ---- */
/* ---- GitHub v1.2.5 規格 v4.45【十三】第 16 條：之後幾天的容量分兩份——工作日的「上班」（上午＋下午）與「晨間晚上」，非工作日一份；對話類全天事件照同時件數打折（÷ 該段選的件數，【十】第 7 條）；當天日期固定的事先扣 ---- */
function capConv(e){ return uzScope(e); } /* 對話類＝回訪與「開：」事件；行動提醒、「進行中：」與非 Claude 事件照全額 */
function capPar(){ var p=parLast2(); return {w:Math.max(1,+p[0]||1),o:Math.max(1,+p[1]||1)}; } /* 沿用上一次選的同時件數（【十三】第 3 條 (7)） */
function capWk(e){ return e.crole==='ctx'||e.crole==='ndess'||e.crole==='company'; }
function capPool(e,d){ return (d&&d.work&&!capWk(e))?'o':'w'; } /* 'w'＝上班（非工作日整天也記在這份），'o'＝工作日的晨間晚上 */
function capF(e,d){ if(!capConv(e))return 1; var P=capPar(); return 1/((d&&d.work&&capPool(e,d)==='w')?P.w:P.o); }
function capAllMin(e,d){ return (e.est!=null?e.est:SM.EST_GUESS)*60*capF(e,d); }
function capUnion(iv){ iv=iv.slice().sort(function(a,b){return a[0]-b[0]}); var n=0,s=0,t=-1; iv.forEach(function(x){ if(t<0||x[0]>t){ if(t>s)n+=t-s; s=x[0]; t=x[1]; } else if(x[1]>t)t=x[1]; }); if(t>s)n+=t-s; return n; }
function capAllSum(d){ var o={w:0,o:0}; d.events.forEach(function(e){ if(!e.allday||(e.finished&&!e.keepCount)||e.holiday||e.isLeave||e.isMakeup||(e.noCount&&!e.keepCount)||e.isNoChurch||e.isNoOp||e.isWs||e.overdue||e.stale||(e.span||1)>1||!e.movable)return; o[capPool(e,d)]+=capAllMin(e,d); }); /* 篩選同 SM.hours 的待安排 */
  fixList(d.date).forEach(function(e){ if(e.allday&&e.date===d.date)o[capPool(e,d)]+=capAllMin(e,d); }); return o; } /* 當天的日期固定事件也扣（第 16 條 (1)） */
function capOffSlots(d){ return d.slots.filter(function(x){ return !x.fixed&&x.k!=='am'&&x.k!=='pm'&&x.k!=='morn'; }); } /* GitHub v1.2.6 規格 v4.46：晨間不算容量，工作日這份只剩晚上 */
function capOf(d){ var all=capAllSum(d), tot, left, r; /* (1) 時間尺：分鐘，無條件捨去到整分 */
  if(d.work){ tot=d.h.avail*60; left=tot-d.h.booked*60-all.w; /* 上班：總量＝上班時段；定時照時間聯集（只算上班時段內，週一 OP 照扣） */
    var S=capOffSlots(d), totO=S.reduce(function(n,x){ return n+Math.max(0,x.w[1]-x.w[0]); },0), leftO=S.reduce(function(n,x){ return n+Math.max(0,SM.slotCap(d.events,x,d.date,model.today,nowMin()).left); },0)-all.o; /* 晨間晚上：總量＝兩段長度，扣已排定時事件與個人、家庭、兒子的全天事件 */
    r={tot:Math.round(tot),left:Math.floor(left+1e-6),totO:Math.round(totO),leftO:Math.floor(leftO+1e-6)}; }
  else { var A=all.w+all.o; tot=nwCap(d.date)*60; var iv=d.events.filter(function(e){ return !e.allday&&!e.finished&&e.movable&&!e.holiday&&!e.isLeave&&!e.noCount&&e.date===d.date; }).map(function(e){return [e.s,e.e]}); var free=d.slots.reduce(function(n,x){ return (x.fixed||x.k==='morn')?n:n+Math.max(0,SM.slotCap(d.events,x,d.date,model.today,nowMin()).left); },0)-A; /* v1.2.6：晨間不算 */ left=Math.min(tot-capUnion(iv)-A,free); r={tot:Math.round(tot),left:Math.floor(left+1e-6)}; } /* 非工作日：上限只扣可移動的事，固定行程只限制實際空檔（2026-11-16 並行容量 2 執行 1A） */
  return r; }
function capToAll(e){ if(e.allday)return true; var k=SM.column(e,true); return k==='am'||k==='pm'; } /* 改天寫入時會轉全天的（同 restOps） */
function capNeed(e,d){ var o={w:0,o:0}; if(!d)return o; if(capToAll(e)){ o[capPool(e,d)]+=e.allday?capAllMin(e,d):e.dur*capF(e,d); } else if(d.work)o.o+=e.dur; else o.w+=e.dur; return o; } /* 這件改到 d 要扣的分鐘：轉全天的照日曆分份並打折；工時外的定時事件改到工作日保留原時刻，扣晨間晚上 */
function capSrc(e,d){ var o={w:0,o:0}; if(!d)return o; if(e.allday){ o[capPool(e,d)]+=capAllMin(e,d); return o; } if(!d.work||restCounted(e,d))o.w+=e.dur; else o.o+=e.dur; return o; } /* 從原日移走要還的分鐘 */
function capItemMin(e,d){ var n=capNeed(e,d||{work:true}); return n.w+n.o; }
function capTgtMin(e,d){ var n=capNeed(e,d); return n.w+n.o; }
function capFmt(m){ m=Math.floor(m); var a=Math.abs(m); return (m<0?'超 ':'')+Math.floor(a/60)+':'+('0'+a%60).slice(-2); }
function capPair(m,b){ m=Math.floor(m); return capFmt(m).replace('超 ','超'); } /* 「調整…」選單只寫時間：4:37／超1:30（v2.90 停用棒數，v3.07 刪除，v3.08 註解更正） */
function pastSelf(e){ return !!e&&!e.allday&&(e.stale||e.overdue)&&e.kind!=='claude'&&!e.oldRev&&!e.legacy&&!e.fmtBad; } /* v3.05 H5 規格【三】第 2 條 (10)(11)、【十三】第 1、2、9 條：本人 自建、已過結束時間的定時事件——不自動順延、不批次順延、不交規劃排程，留在待安排由他打勾或單件順延 */
function stripItems(day){ return day.events.filter(function(e){return (e.allday||e.overdue||e.stale)&&!e.live&&!e.holiday&&!e.isMakeup&&!e.isLeave&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.lvRec&&e.crole!=='family'&&e.crole!=='kid'}); } /* v2.65 規格 v2.94【二】第 1 條：家庭與小孩日曆的事不進待安排 */
