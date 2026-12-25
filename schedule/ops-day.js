/* 起床、睡覺、加班、提前下班、請假的動作與面板 */
'use strict';
/* 起床時間：只排今天以後。早於 HH:MM 就在前一晚建「設鬧鐘」行動提醒（個人日曆，睡前一小時之前 15 分鐘，跳通知）；改回 HH:MM 以後就刪掉 */
/* v3.27 規格【三】第 2 條 (5)：改睡覺時間；隔天有設鬧鐘提醒時刪舊建新 */
function sleepWhat(d,v){ var al=alarmFor(SM.addDays(d,1))[0]; if(!al)return '只存這台裝置'; var st=v-75; if(d===model.today)st=Math.max(st,SM.ceil5(nowMin())+5); return '刪個人日曆「'+(al.summary||al.title||'設鬧鐘')+'」、前晚改建 '+hm(st)+' 的設鬧鐘提醒'; }
function slpGet(d){ var o=slpAll(); return Object.prototype.hasOwnProperty.call(o,d)?+o[d]:null; }
function setSleep(d,v){ var dy=(model.days||[]).filter(function(x){return x.date===d})[0], rule=dy?dy.opt.sleepRule:SM.sleepFor(d,ALL.filter(function(e){return e.date===SM.addDays(d,1)})); var nx=SM.addDays(d,1), al=alarmFor(nx)[0];
  if(al&&al.alarmFor){ var ops=wakeOps(nx,al.alarmFor.time,v); if(ops.length){ var pv=slpGet(d); return commit(ops,'睡覺 '+md(d)+' '+hm(v)).then(function(r){ if(!r||r.err)return; slpSet(d,v,rule); if(undo)undo.loc={k:'sleep',date:d,prev:pv,rule:rule}; render(); }); } } /* v3.28 規格【三】第 2 條 (5)：設鬧鐘提醒寫成功才存這台裝置；記下舊值，復原時一起還原 */
  slpSet(d,v,rule); render(); }
function dropWake(d){ delete wakes[d]; try{ localStorage.setItem(WAKE_KEY,JSON.stringify(wakes)); }catch(e){} }
function setWake(d,v){ var pw=wakes[d]!=null?+wakes[d]:null, prev=SM.addDays(d,-1), ops=[];
  alarmFor(d).forEach(function(a){ ops.push({type:'delete',calId:a.calId,id:a.id,ev:a}); });
  if(v<RT.wake){ var nx=ALL.filter(function(e){return e.date===d}), sl=sleepAt(prev,nx), st=sl-75; if(prev===model.today)st=Math.max(st,SM.ceil5(nowMin())+5);
    ops.push({type:'create',calId:ME_ID,spec:{calId:ME_ID,summary:'設鬧鐘 '+hm(v)+'（'+md(d)+' 早起）',description:stampNote(md(d)+' 晨間要 '+hm(v)+' 起床，睡前設好鬧鐘'),allday:false,date:prev,s:st,e:st+15,popup0:true}}); }
  if(ops.length)return commit(ops,'起床 '+md(d)+' '+hm(v)).then(function(r){ if(!r||r.err)return; keepWake(d,v); if(undo)undo.loc={k:'wake',date:d,prev:pw}; render(); }); /* v3.28 規格【三】第 2 條 (4)：設鬧鐘提醒寫成功才存這台裝置；復原時一起還原 */
  keepWake(d,v); render(); }
function addNoOp(){ var day=model.days[sel]; commit([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:SM.NOOP_T,description:stampNote('這'+'週'+'日一二三四五六'[RT.op.wd]+SM.NOOP_T+' Meeting，下午從 '+hm(SM.PM[0])+' 起算'),allday:true,date:day.date,free:true}}],'這'+'週'+'日一二三四五六'[RT.op.wd]+SM.NOOP_T+' '+md(day.date)); }
function addNoChurch(){ var day=model.days[sel]; commit([{type:'create',calId:ME_ID,spec:{calId:ME_ID,summary:SM.NOCHURCH_T,description:stampNote('這週'+'日一二三四五六'[RT.churchWd]+SM.NOCHURCH_T+'，'+hm(RT.church[0])+'–'+hm(RT.church[1])+' 可排事'),allday:true,date:day.date,free:true}}],'這週'+'日一二三四五六'[RT.churchWd]+SM.NOCHURCH_T+' '+md(day.date)); }
/* v1.41 午休加班換提前下班：同一週（週一到週日）累計，午休加班 N 分＝公司日曆 HH:MM 起的定時紀錄；提前下班＝下午結尾往前 N 分，比照請假扣下午 */
var OFFD={}, OVD={};
function weekOp(date){ var mon=weekOf(date)[0]; if(!SM.isWorkday(mon,OFFD,OVD))return 0; return ALL.some(function(e){return e.isNoOp&&e.date===mon})?0:30; } /* v1.57：當週週一是工作日且沒標「不開 OP」＝OP 佔掉 30 分午休，本週可換提前下班 30 分 */
function weekOf(date){ var w=SM.weekday(date), mon=SM.addDays(date,-((w+6)%7)); return [mon,SM.addDays(mon,6)]; }
function weekBal(date){ var wk=weekOf(date), earned=0, eve=0, nu=0, used=0; (state.events.ctx||[]).forEach(function(ev){ var d=(ev.start&&ev.start.dateTime||'').slice(0,10); if(!d||d<wk[0]||d>wk[1])return; var t=(ev.summary||''), m=t.match(SM.LUNCHOT_RE); if(m){ if(/申請加班）/.test(t))nu+=+m[1]; else earned+=+m[1]; return; } /* v3.46：「（已申請加班）」也不算額度 */ var m2=t.match(SM.EVEOT_RE); if(m2){ eve+=+m2[1]; return; } if(SM.EARLY_RE.test(t)){ used+=Math.round((Date.parse(ev.end.dateTime)-Date.parse(ev.start.dateTime))/60000); } }); var op=weekOp(date); return {op:op,lunch:earned,eve:eve,nu:nu,earned:earned+op,used:used,left:Math.max(0,earned+op-used),raw:earned+op-used}; } /* v3.27 規格【八】第 1 條 (7)：只算只記錄的午休加班與週一 OP；申請 人資系統 的午休加班與晚上加班不算 */
function balTxt(b){ var a=[]; if(b.op)a.push('OP '+b.op+' 分'); if(b.lunch)a.push('午休加班 '+b.lunch+' 分'); return a.join('＋'); }
function balSrc(b){ var a=[]; if(b.op)a.push('OP'); if(b.lunch)a.push('午休加班'); return ' '+(a.join('與')||'加班')+' '; }
/* v3.27 規格【八】第 1 條 (6)：午休與晚上加班以日期算（補記用得到本週以前的日子） */
function otEvs(d,k){ return (ALL||[]).filter(function(e){ return e.date===d&&!e.allday&&(k==='lo'?e.isLunchOT:e.isEveOT); }); }
function otUsed(d,k){ return otEvs(d,k).reduce(function(n,e){return n+(e.e-e.s)},0); }
function otEnd(d,k){ return otEvs(d,k).reduce(function(n,e){return Math.max(n,e.e)},0); }
function otS0(d,k){ if(k==='lo')return SM.lunchWin(d)[0]+otUsed(d,'lo'); return Math.max(SM.wsOf(d)+RT.dayLen,otEnd(d,'eo')); }
function otOpts(d,k){ var s0=otS0(d,k), mx=k==='lo'?SM.lunchWin(d)[1]:1435, o=[], m; if(k==='eo'&&d===model.today)mx=Math.min(mx,Math.floor(nowMin()/5)*5); for(m=5;s0+m<=mx;m+=5)o.push(m); return o; }
function otPastDays(){ if(!model)return []; var t0=model.today, w=weekOf(t0), o=[], d=w[0]; while(d<t0){ if(SM.isWorkday(d,OFFD,OVD))o.push(d); d=SM.addDays(d,1); } return o; }
var OTB=null; /* 補記選到的日子與種類（只存這次開頁） */
function otbHtml(){ var ds=otPastDays(); if(!ds.length)return ''; if(OTB&&ds.indexOf(OTB.date)<0)OTB=null; var h='<span class="dtseg"><span class="dt-note">補記</span>'+ds.map(function(d){ var on=!!(OTB&&OTB.date===d); return '<button type="button" class="mini'+(on?' primary':'')+'" data-otb="'+d+'" aria-pressed="'+on+'">'+md(d)+' 週'+SM.wdName(d)+'</button>'; }).join('')+'</span>';
  if(OTB){ h+='<span class="dtseg">'+[['lo','午休'],['eo','晚上']].map(function(k){ var on=OTB.k===k[0]; return '<button type="button" class="mini'+(on?' primary':'')+'" data-otk="'+k[0]+'" aria-pressed="'+on+'">'+k[1]+'</button>'; }).join('')+'</span>';
    if(OTB.k){ var s0=otS0(OTB.date,OTB.k), op=otOpts(OTB.date,OTB.k); if(op.length)h+='<label class="dt">'+(OTB.k==='lo'?'午休':'晚上')+'加班到 <select class="mini" id="ob-m" data-w aria-label="補記加班到幾點">'+op.map(function(m,i){return '<option value="'+m+'"'+(i===op.length-1&&OTB.k==='lo'?' selected':'')+'>'+hm(s0+m)+'</option>'}).join('')+'</select><button type="button" class="mini" data-w data-obopen="1" title="先看會寫入的時段再確認">記錄…</button></label>'; else h+='<span class="dt-note">'+md(OTB.date)+' 的'+(OTB.k==='lo'?'午休已記滿':'晚上加班已記到 23:55')+'</span>'; } }
  return h; }
/* v3.27 規格【八】第 1 條 (6)：「開：加班申請 人資系統 MM/DD」——一天一筆，還沒送出就改寫開場白，已送出的另建 -2、-3 只帶新時段 */
function otForkBase(d){ return '開：加班申請 NUEIP '+md(d); }
function otForkRe(d){ return new RegExp('^\\s*開[：:]加班申請\\s+NUEIP\\s+'+md(d).replace('/','\\/')+'(?:-(\\d+))?\\s*$'); }
function otForks(d){ var re=otForkRe(d); return (ALL||[]).filter(function(x){ return x.lvFork&&!x.done&&re.test(frzStrip(x.title)); }); }
function otForkTitle(d){ var re=otForkRe(d), mx=0; (ALL||[]).forEach(function(x){ if(!x.lvFork)return; var m=frzStrip(String(x.title||'')).match(re); if(m)mx=Math.max(mx,m[1]?+m[1]:1); }); return otForkBase(d)+(mx?'-'+(mx+1):''); }
function otRanges(txt){ var o=[], m, re=/加班申請\s+\d{1,2}\/\d{1,2}\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g; while((m=re.exec(String(txt||''))))o.push([SM.toMin(m[1]),SM.toMin(m[2])]); return o; }
function otMerge(iv){ iv=iv.slice().sort(function(a,b){return a[0]-b[0]}); var o=[]; iv.forEach(function(x){ var l=o[o.length-1]; if(l&&x[0]<=l[1])l[1]=Math.max(l[1],x[1]); else o.push([x[0],x[1]]); }); return o; }
function otSub(segs,cut){ var out=[]; segs.forEach(function(s){ var parts=[[s[0],s[1]]]; cut.forEach(function(c){ var nx=[]; parts.forEach(function(p){ if(c[1]<=p[0]||c[0]>=p[1]){ nx.push(p); return; } if(c[0]>p[0])nx.push([p[0],c[0]]); if(c[1]<p[1])nx.push([c[1],p[1]]); }); parts=nx; }); parts.forEach(function(p){ if(p[1]>p[0])out.push(p); }); }); return out; }
function otOpener(ft,d,segs){ var nm=ft.replace(/^開[：:]\s*/,''); return ['建議模型：Opus/中','命名：第一則回覆的結尾，用程式碼區塊給本對話名稱「'+nm+'」','上游：行程管理器｜回報到：本筆「'+ft+'」事件'].concat(segs.map(function(g){ return '加班申請 '+md(d)+' '+hm(g[0])+'-'+hm(g[1]); })).concat(segs.length>1?['以上 '+segs.length+' 段照 nueip-overtime 逐段處理：一段送完再開下一張']:[]).concat(['加班原因照 nueip-overtime 第三節給候選','NUEIP 填好停在「確定」之前，由我自己按','我按確定後告訴你，本對話回 NUEIP 列表確認單號與狀態，在本筆說明最後加一行「YYYY-MM-DD HH:MM 對話標記已送出（單號）」並讀回；日曆只寫這一行（nueip-overtime 第六節送出後標記）','不寫對話開始與結束標記，不結案、不寫定案報告，對話可刪']).join('\n'); }
function otForkOps(d,add,flip){ flip=flip||{}; var lo=otEvs(d,'lo').filter(function(x){ return !x.otPre&&(flip[x.id]!=null?flip[x.id]:x.otNu); }).map(function(x){return [x.s,x.e]}), eo=otEvs(d,'eo').filter(function(x){ return !x.otPre; }).map(function(x){return [x.s,x.e]}); /* v3.46 規格【八】第 1 條 (6)：已申請 人資系統 的時段不放進加班申請 */ if(add&&add.nu)(add.k==='lo'?lo:eo).push([add.s,add.e]); var all=otMerge(lo).concat(otMerge(eo)), fs=otForks(d), sent=[], open=null;
  fs.forEach(function(f){ if(f.lvSent||f.check)sent=sent.concat(otRanges(f.opener||((f.raw&&f.raw.description)||''))); else if(!open)open=f; });
  var segs=otSub(all,sent), ln=function(g){return '加班申請 '+md(d)+' '+hm(g[0])+'-'+hm(g[1])};
  if(!segs.length){ if(open)return {ops:[{type:'delete',calId:open.calId,id:open.id,ev:open,nuFork:true}],lines:['刪掉還沒送出的「<b>'+esc(frzStrip(open.title))+'</b>」（已沒有要申請的時段）']}; return {ops:[],lines:add&&add.nu?['這段已在送出過的加班申請裡，不另建']:[]}; }
  if(open){ var ft=frzStrip(open.title); return {ops:[{type:'otdesc',calId:open.calId,id:open.id,ev:open,desc:'① '+PJ.ot_nueip+'｜無\n② 開場白：\n'+otOpener(ft,d,segs)}],lines:['改寫還沒送出的「<b>'+esc(ft)+'</b>」開場白：'+segs.map(ln).join('、')]}; }
  var nt=otForkTitle(d); return {ops:[{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:nt,description:'① '+PJ.ot_nueip+'｜無\n② 開場白：\n'+otOpener(nt,d,segs),allday:true,date:model.today}}],lines:[LBL.ctx+' 建今天全天的「<b>'+esc(nt)+'</b>」，開場白帶 '+segs.map(ln).join('、')]}; }
/* v3.27 規格【八】第 1 條 (6)：已記的午休加班切換路線——改成申請 人資系統 時從額度扣掉（會變負不給切）；改成只記錄時，這天的加班申請已送出就不給切 */
function otSwitch(d,toNu){ var evs=otEvs(d,'lo').filter(function(x){ return !x.otPre&&!!x.otNu!==toNu; }); /* v3.46：已申請 人資系統 的不切換 */ if(!evs.length)return {err:'沒有可以切換的午休加班'}; var min=evs.reduce(function(n,x){return n+(x.e-x.s)},0), b=weekBal(d);
  if(toNu&&b.raw-min<0)return {err:'本週已提前下班 '+b.used+' 分，這段改成申請 NUEIP 後額度會不夠（差 '+(min-b.raw)+' 分），不能改'};
  if(!toNu){ var sentR=[]; otForks(d).forEach(function(f){ if(f.lvSent||f.check)sentR=sentR.concat(otRanges(f.opener||'')); }); if(evs.some(function(x){ return sentR.some(function(r){ return r[0]<x.e&&r[1]>x.s; }); }))return {err:'這段的加班申請已送出 NUEIP，不能改回只記錄'}; }
  var flip={}, ops=[], lines=[]; evs.forEach(function(x){ flip[x.id]=toNu; ops.push({type:'otmark',calId:x.calId,id:x.id,ev:x,nu:toNu}); lines.push(LBL.ctx+'「'+esc(x.title)+'」'+hm(x.s)+'–'+hm(x.e)+(toNu?' 標題加「（申請加班）」，不再算提前下班額度':' 拿掉「（申請加班）」，改算提前下班額度')); });
  var fk=otForkOps(d,null,flip); return {ops:ops.concat(fk.ops),lines:lines.concat(fk.lines),label:(toNu?'午休加班改成申請 NUEIP ':'午休加班改成只記錄 ')+md(d)}; }
function otPlan(c){ var d=c.date, k=c.kind, out={ops:[],lines:[],err:'',label:''}; if(!SM.isWorkday(d,OFFD,OVD))return {err:md(d)+' 不是工作日'}; var s0=otS0(d,k), op=otOpts(d,k); if(!c.n||op.indexOf(c.n)<0)return {err:k==='lo'?'午休只有 '+hm(SM.lunchWin(d)[0])+'–'+hm(SM.lunchWin(d)[1])+'，這天已記 '+otUsed(d,'lo')+' 分':'晚上加班從 '+hm(s0)+' 起算，請重選結束時刻'};
  var nm=k==='lo'?'午休加班':'晚上加班', s=s0, e=s0+c.n, td=d===model.today, pre=c.route==='pre', nu=pre||(k==='eo'?true:c.route==='nu'), ttl=nm+' '+c.n+' 分'+(pre?'（已申請加班）':k==='lo'&&nu?'（申請加班）':''), b=weekBal(d); /* v3.46 規格【八】第 1 條 (6)：已申請 人資系統 只寫 公司，不建加班申請 */
  out.ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:ttl,description:stampNote(nm+' '+c.n+' 分，仍需另以訊息回報；'+(pre?'已在 NUEIP 申請加班換補休，只記在行程管理器，不建加班申請、不換提前下班':nu?'申請 NUEIP 加班換補休，不換提前下班':'本週可抵換提前下班')),allday:false,date:d,s:s,e:e}});
  out.lines.push(LBL.ctx+' 建'+(td?'':' '+md(d)+' ')+'「<b>'+esc(ttl)+'</b>」'+hm(s)+'–'+hm(e)+(pre?'，已申請 NUEIP，不建加班申請、不算提前下班額度':nu?'，不算提前下班額度':'，本週可提前 '+b.left+' → '+(b.left+c.n)+' 分'));
  if(nu&&!pre){ var fk=otForkOps(d,{k:k,s:s,e:e,nu:true}); out.ops=out.ops.concat(fk.ops); out.lines=out.lines.concat(fk.lines); }
  out.label=(td?'記錄':'補記')+nm+' '+md(d)+' '+c.n+' 分'+(pre?'（已申請）':''); return out; }
function lunchUsed(day){ return day.events.filter(function(e){return e.isLunchOT}).reduce(function(n,e){return n+(e.e-e.s)},0); }
function lunchEnd(day){ return day.events.filter(function(e){return e.isLunchOT}).reduce(function(n,e){return Math.max(n,e.e)},0); } /* v3.14：當天午休加班最晚的結束時刻 */
function addLunchOT(n0){ var day=model.days[sel], n=n0||+(($('lo-m')||{}).value||0), w=SM.lunchWin(day.date), s=w[0]+lunchUsed(day); if(!n||s+n>w[1]){ hint('午休只有 '+hm(w[0])+'–'+hm(w[1])+'，這天已記 '+lunchUsed(day)+' 分'); return; }
  commit([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'午休加班 '+n+' 分',description:stampNote('午休加班 '+n+' 分，仍需另以訊息回報；本週可抵換提前下班'),allday:false,date:day.date,s:s,e:s+n}}],'記錄午休加班 '+md(day.date)+' '+n+' 分'); }
function addEarly(n0){ var day=model.days[sel], n=n0||+(($('ea-m')||{}).value||0), b=weekBal(day.date), end=SM.slotOf('pm',day.work,day.opt).w[1]; if(!n||n>b.left){ hint('本週可提前的只剩 '+b.left+' 分'); return; }
  commit([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'提前下班 '+n+' 分',description:stampNote('提前下班 '+n+' 分（用本週'+balSrc(b)+'換）'),allday:false,date:day.date,s:end-n,e:end}}],'提前下班 '+md(day.date)+' '+hm(end-n)); }
function addFullLeave(){ preKeep(); var day=view.day||model.days[sel]; commit(lvSegs(day).map(function(x){return {type:'delete',calId:x.calId,id:x.id,ev:x}}).concat([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'請假',description:stampNote('整天請假，這天不算工作日'),allday:true,date:day.date}}]),'整天請假 '+md(day.date)); }
function markById(id){ var f=null; (model&&model.days||[]).forEach(function(d){ [d.ovEv,d.noOpEv,d.noChurchEv].concat(d.events||[]).forEach(function(x){ if(!f&&x&&x.id===id)f=x; }); }); return f; } /* v2.71 */
function delMark(id){ var e=EVX[id]||markById(id); if(!e||!e.canDelete)return; commit([{type:'delete',calId:e.calId,id:e.id,ev:e}],'取消'+(e.isLunchOT?'午休加班':e.isEveOT?'晚上加班':e.isEarly?'提前下班':e.isMakeup?'補班':e.isNoOp?SM.NOOP_T:e.isWs?hm(RT.wsAlt)+' 上班':e.isNoChurch?SM.NOCHURCH_T:e.isAlarm?'設鬧鐘':'請假')); }
function doUndo(){ if(!undo)return; if(plan&&(plan.wIds||plan.wTgt)){ delete plan.wIds; delete plan.wTgt; delete plan.wRs; pcSave(plan); } /* v2.87：復原後重新寫入時不排除已退回的 */ var ops=undo.slice().reverse().map(function(u){
    if(u.created)return {type:'delete',calId:u.calId,id:u.id,ev:{raw:u.after},undo:true};
    if(u.deleted)return {type:'create',calId:u.calId,spec:SM.specFromEvent(u.before,u.calId)};
    return {type:'undo',calId:u.calId,id:u.id,before:u.before,after:u.after}; });
  var loc=undo.loc; commit(ops,'復原上一步',false,true).then(function(r){ if(!loc||!r||r.err)return; if(loc.k==='sleep')slpSet(loc.date,loc.prev==null?loc.rule:loc.prev,loc.rule); else if(loc.prev==null)dropWake(loc.date); else keepWake(loc.date,loc.prev); render(); }); } /* v3.28：改睡覺或起床時間的復原，本機值一起還原 */
function allowed(o){ var c=SM.CALS.filter(function(c){return c.id===o.calId})[0]; if(!c)return false;
  if(c.ro){ if(c.id!==FAM_ID)return false; /* v1.97：家庭日曆只開放請假標註 */
    if(o.type==='lvmark'||o.type==='lvunmark'||o.type==='samemark'||o.type==='sameunmark')return true;
    if(o.type==='create')return SM.LVREC_RE.test(o.spec.summary)||(SM.NEXT_RE.test(o.spec.summary)&&SM.NEXT_DESC_RE.test(o.spec.description||''));
    if(o.type==='nxmove')return true;
    if(o.type==='delete')return SM.LVREC_RE.test((o.ev.raw||{}).summary||'')||(!!o.undo&&SM.NEXT_RE.test((o.ev.raw||{}).summary||''));
    if(o.type==='undo')return SM.NEXT_DESC_RE.test((o.before||{}).description||'')||SM.LVMARK_RE.test((o.before||{}).summary||'')||SM.LVMARK_RE.test((o.after||{}).summary||'')||!!SM.sameOf((o.before||{}).description)||!!SM.sameOf((o.after||{}).description);
    return false; }
  if(o.type==='lvmark'||o.type==='lvunmark'||o.type==='samemark'||o.type==='sameunmark')return false;
  if(o.type==='create')return (o.calId===CTX_ID&&(SM.LUNCHOT_RE.test(o.spec.summary)||SM.EVEOT_RE.test(o.spec.summary)||SM.EARLY_RE.test(o.spec.summary)||SM.LEAVE_RE.test(o.spec.summary)||SM.MAKEUP_RE.test(o.spec.summary)||SM.NOOP_RE.test(o.spec.summary)||SM.WS_RE.test(o.spec.summary)))||(o.calId===ME_ID&&(SM.ALARM_RE.test(o.spec.summary)||SM.NOCHURCH_RE.test(o.spec.summary)))||((o.calId===ME_ID||o.calId===LVKID)&&SM.LVFORK_RE.test(o.spec.summary))||(o.calId===CTX_ID&&SM.LVFORK_RE.test(o.spec.summary)&&/NUEIP/.test(o.spec.summary))||(SM.NEXT_RE.test(o.spec.summary)&&SM.NEXT_DESC_RE.test(o.spec.description||'')); /* v2.71「開：請假 人資系統」｜v3.27 下次約定事件 */
  if(o.type==='delete'){ var sm=(o.ev.raw||{}).summary||''; return SM.LUNCHOT_RE.test(sm)||SM.EVEOT_RE.test(sm)||SM.EARLY_RE.test(sm)||SM.LEAVE_RE.test(sm)||SM.MAKEUP_RE.test(sm)||SM.ALARM_RE.test(sm)||SM.NOCHURCH_RE.test(sm)||SM.NOOP_RE.test(sm)||SM.WS_RE.test(sm)||((!!o.undo||!!o.nuFork)&&SM.LVFORK_RE.test(sm))||(!!o.undo&&SM.NEXT_RE.test(sm)); }
  return true; }



/* ---- v2.71 當天設定確認面板（任務「當天設定改版」第 3 步草稿）：請假（新請、補建、補建整天）、取消請假、午休加班、提前下班；確認後一批寫入、可整批復原 ---- */
var CP=null, PSEL=null, LV_TYPES=['Annual Leave','病假','事假','公假','員工旅遊','陪產檢及陪產假','喪假','婚假','補休/調休']; /* 假別照 加班申請 Skill 第八節第 1 條 */
function cpDay(){ if(!CP||!model)return null; return model.days.filter(function(d){return d.date===CP.date})[0]||null; }
function nuForkBase(d){ return '開：請假 NUEIP '+md(d); }
function nuForkRe(d){ return new RegExp('^\\s*開[：:]請假\\s+NUEIP\\s+'+md(d).replace('/','\\/')+'(?:-(\\d+))?\\s*$'); }
function nuForks(d){ var re=nuForkRe(d); return ALL.filter(function(x){ return x.lvFork&&!x.done&&re.test(frzStrip(x.title)); }); } /* v3.05 L13：標題帶舊凍結標註的也認得 */
function nuForkHit(f,e){ if(!e||e.allday)return true; var m, re=/請假申請\s+\d{1,2}\/\d{1,2}\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g, t=String(f.opener||''), hit=false, any=false; while((m=re.exec(t))){ any=true; var a=SM.toMin(m[1]), b=SM.toMin(m[2]); if(a<e.e&&b>e.s)hit=true; } return any&&hit; } /* v3.05 H6：「開：請假 人資系統」開場白的請假申請時段和要取消的那段重疊才算對應 */
function nuForkTitle(d){ var re=nuForkRe(d), mx=0; ALL.forEach(function(x){ if(!x.lvFork)return; var m=String(x.title||'').match(re); if(m)mx=Math.max(mx,m[1]?+m[1]:1); }); return nuForkBase(d)+(mx?'-'+(mx+1):''); }
function lvPreset(day,k){ var W=lvWins(day), ws=SM.wsOf(day.date); return k==='am'?[W[0][0],W[0][1]]:k==='pm'?[W[1][0],W[1][1]]:k==='all'?[ws,ws+RT.dayLen]:null; }
function lvGaps(day){ /* v3.00 第 4 步重做：整天時只帶這天還沒請的時段——上班時段扣掉已請分段，隔著午休相接的兩段併成一段 */ var segs=lvSegs(day), out=[]; lvWins(day).forEach(function(w){ var cur=w[0]; segs.forEach(function(x){ var a=Math.max(x.s,w[0]), b=Math.min(x.e,w[1]); if(b<=a)return; if(a>cur)out.push([cur,a]); cur=Math.max(cur,b); }); if(cur<w[1])out.push([cur,w[1]]); }); var W=lvWins(day), m=[]; out.forEach(function(g){ var l=m[m.length-1]; if(l&&l[1]===W[0][1]&&g[0]===W[1][0])l[1]=g[1]; else m.push([g[0],g[1]]); }); return m; }
function lvKou(day){ var ws=SM.wsOf(day.date), pe=ws+RT.dayLen, h=function(n){ return String(Math.round(n/6)/10); }; return hm(ws)+' 上班日：上午半天 '+hm(ws)+'–'+hm(RT.am[1])+'（'+h(RT.am[1]-ws)+' 小時）、下午半天 '+hm(RT.pm[0])+'–'+hm(pe)+'（'+h(pe-RT.pm[0])+' 小時）；整天 '+h(RT.workMin)+' 小時'; } /* 由設定的上班時段算出，原寫死兩種起點的說明 */
function lvResTxt(r,day){ if(r.full)return '全天「請假」'; var segs=lvSegs(day).filter(function(x){ return !r.dels.some(function(d){return d.id===x.id}); }).map(function(x){return [x.s,x.e]}).concat(r.adds); segs.sort(function(a,b){return a[0]-b[0]}); return segs.map(function(m){ return '「請假（'+lvHr(lvMin(m[0],m[1],day))+' 小時）」'+hm(m[0])+'–'+hm(m[1]); }).join('、'); }
function nuOpener(day,ft,rg,type,why,r){ var nm=ft.replace(/^開[：:]\s*/,'');
  return '建議模型：Opus/中\n命名：第一則回覆的結尾，用程式碼區塊給本對話名稱「'+nm+'」\n上游：行程管理器｜回報到：本筆「'+ft+'」事件\n'
    +rg.map(function(g){ return '請假申請 '+md(day.date)+' '+hm(g[0])+'-'+hm(g[1])+' '+type+'\n'; }).join('')
    +(rg.length>1?'以上 '+rg.length+' 段照 nueip-overtime 逐段處理：一段送完再開下一張，每張各自要我同意\n':'')
    +'這天 '+hm(SM.wsOf(day.date))+' 上班（'+hm(SM.wsOf(day.date))+'–'+hm(SM.wsOf(day.date)+RT.dayLen)+'）\n'
    +'原因：'+(why||'未填，開頭先問我')+'\n'
    +LBL.ctx+' 日曆已由行程管理器建好，這天的請假事件現為'+lvResTxt(r,day)+(r.dels.length?'（已刪原本 '+r.dels.map(function(x){return hm(x.s)+'–'+hm(x.e)}).join('、')+'，合併）':'')+'；NUEIP 送出後照 nueip-overtime 第十二節以 NUEIP 為準校正\n'
    +'NUEIP 填好一律停在「確定」之前，等我確認\n'
    +'我確認送出後，在本筆「'+ft+'」事件（'+LBL.ctx+' 日曆）說明末尾加一行「YYYY-MM-DD HH:MM 對話標記已送出」，讀回確認；這筆寫入照本開場白做，不必先載入收工；不寫對話開始與結束標記，不改標題、顏色與其他內容，不結案、不寫定案報告，對話可刪。'; }
/* 依面板目前的值算出要寫的每一筆 */
function cpPlan(){ if(CP&&(CP.kind==='lo'||CP.kind==='eo'))return otPlan(CP); if(CP&&CP.kind==='ots'){ var sw=otSwitch(CP.date,CP.nu); if(sw.err)return {err:sw.err,ops:[],lines:[]}; return sw; } var day=cpDay(); if(!day)return {err:'這天已不在畫面上，請按「重新讀取」'}; var c=CP, out={ops:[],lines:[],err:'',label:'',nu:false};
  if(c.kind==='lv'){ if(!day.work&&day.ov!=='leave')return {err:'這天不是工作日'}; if(day.ov==='leave')return {err:'這天已經整天請假'};
    var r=c.pre==='all'?lvFullOps(day):lvOps(day,c.s,c.e); if(r.err)return {err:r.err};
    out.ops=r.ops.slice(); out.label=(c.mode==='new'?(c.rec?'已申請，只記':''):'補建')+r.label;
    r.dels.forEach(function(x){ out.lines.push(LBL.ctx+' 刪「'+esc(x.summary||x.title)+'」'+hm(x.s)+'–'+hm(x.e)+'（併入新的一段）'); });
    if(r.full)out.lines.push(LBL.ctx+' 建全天「<b>請假</b>」（合計滿 '+(Math.round(RT.workMin/6)/10)+' 小時，這天不算工作日）'); else r.adds.forEach(function(m){ out.lines.push(LBL.ctx+' 建「<b>請假（'+lvHr(lvMin(m[0],m[1],day))+' 小時）</b>」'+hm(m[0])+'–'+hm(m[1])+(r.dels.length?'（合併後）':'')); });
    out.hrs=r.add; out.full=r.full;
    if(c.mode==='new'&&!c.rec){ if(!c.type)out.err='請選假別'; /* v3.46 規格【八】第 1 條 (2)：已申請 人資系統 只寫 公司，同補建 */ var ft=nuForkTitle(day.date), rg=c.pre==='all'?(lvSegs(day).length?lvGaps(day):[lvPreset(day,'all')]):[[c.s,c.e]]; if(!rg.length)return {err:'這天上班時段都已請假'};
      out.ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:ft,description:'① '+PJ.ot_nueip+'｜無\n② 開場白：\n'+nuOpener(day,ft,rg,c.type||'〈假別〉',String(c.why||'').trim(),r),allday:true,date:model.today}});
      if(c.pre==='all'&&lvSegs(day).length)out.lines.push('開場白的請假申請只帶這天還沒請的 '+rg.map(function(g){return hm(g[0])+'-'+hm(g[1])}).join('、')+(rg.length>1?'（'+rg.length+' 段，逐段送）':''));
      out.lines.push(LBL.ctx+' 建今天全天的「<b>'+esc(ft)+'</b>」');
      out.nu=true; out.label+='，已建「'+ft+'」'; }
    return out; }
  if(c.kind==='lvx'){ var e=EVX[c.id]; if(!e||!e.canDelete)return {err:'這筆已無法取消，請按「重新讀取」'}; out.ops.push({type:'delete',calId:e.calId,id:e.id,ev:e}); out.lines.push(LBL.ctx+' 刪「<b>'+esc(e.summary||e.title)+'</b>」'+(e.allday?'（全天）':hm(e.s)+'–'+hm(e.e)));
    nuForks(c.date).forEach(function(f){ if(f.lvSent){ out.lines.push('「'+esc(f.title)+'」已送出，不刪；請到 NUEIP 撤單（銷假）'); return; } if(f.check){ out.lines.push('「'+esc(f.title)+'」已打勾、沒有已送出紀錄，不刪；請自行確認 NUEIP 有沒有送出'); return; } /* v3.05 L13：已打勾不等於已送出 */ if(c.keep&&c.keep[f.id])return; out.ops.push({type:'delete',calId:f.calId,id:f.id,ev:f,nuFork:true}); out.lines.push(LBL.ctx+' 刪未送出的「<b>'+esc(f.title)+'</b>」'); });
    out.label='取消'+(e.allday?'整天請假 ':'請假 ')+md(c.date); out.nu=true; return out; }
  if(c.kind==='ea'){ var b=weekBal(day.date), end=SM.slotOf('pm',day.work,day.opt).w[1]; if(!c.n||c.n>b.left)return {err:'本週可提前的只剩 '+b.left+' 分'};
    out.ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'提前下班 '+c.n+' 分',description:stampNote('提前下班 '+c.n+' 分（用本週'+balSrc(b)+'換）'),allday:false,date:day.date,s:end-c.n,e:end}});
    out.lines.push(LBL.ctx+' 建「<b>提前下班 '+c.n+' 分</b>」'+hm(end-c.n)+'–'+hm(end)+'，本週可提前 '+b.left+' → '+(b.left-c.n)+' 分'); out.label='提前下班 '+md(day.date)+' '+hm(end-c.n); return out; }
  if(c.kind==='mk'){ if(day.work)return {err:'這天已是工作日'}; if(day.ov==='makeup')return {err:'這天已經補班'}; out.ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'補班',description:stampNote('補班，這天算工作日'),allday:true,date:day.date,free:true}}); out.lines.push(LBL.ctx+' 建全天「<b>補班</b>」，'+md(day.date)+'（週'+SM.wdName(day.date)+'）算工作日'); out.label='補班 '+md(day.date); return out; } /* v3.47 */
  return {err:'未知的面板'}; }
function cpHtml(){ if(!CP)return ''; var day=cpDay(), c=CP, p=cpPlan(), ttl='', body='';
  var dTxt=day?md(day.date)+'（週'+SM.wdName(day.date)+'）':md(c.date);
  if(c.kind==='lv'&&day){ ttl=(c.mode==='new'?'請假 ':'補建請假 ')+dTxt+'｜'+hm(SM.wsOf(day.date))+' 上班日'; var tm=lvTimes(day);
    body+='<p class="cpk">'+lvKou(day)+'</p>';
    if(c.mode!=='fillall')body+='<div class="cpr" role="radiogroup" aria-label="時段"><b>時段</b>'+[['am','上午半天'],['pm','下午半天'],['all','整天'],['cu','自訂']].map(function(o){ return '<label class="chip"><input type="radio" name="cp-pre" data-cppre="'+o[0]+'"'+(c.pre===o[0]?' checked':'')+'>'+o[1]+'</label>'; }).join('')+'</div>';
    if(c.pre!=='all')body+='<div class="cpr"><b>起訖</b><select data-cps="1" aria-label="請假開始">'+tm.slice(0,-1).map(function(t){ return '<option value="'+t+'"'+(t===c.s?' selected':'')+'>'+hm(t)+'</option>'; }).join('')+'</select>到<select data-cpe="1" aria-label="請假結束">'+tm.slice(1).map(function(t){ return '<option value="'+t+'"'+(t===c.e?' selected':'')+'>'+hm(t)+'</option>'; }).join('')+'</select><span>'+(p.err&&p.err!=='請選假別'?'<span class="cpw">'+esc(p.err)+'</span>':'共 <b>'+lvHr(p.hrs||0)+'</b> 小時（只算上班時段，跨午休已扣）')+'</span></div>';
    else body+='<div class="cpr"><b>起訖</b><span>'+hm(SM.wsOf(day.date))+'–'+hm(SM.wsOf(day.date)+RT.dayLen)+'，共 <b>'+(Math.round(RT.workMin/6)/10)+'</b> 小時</span></div>';
    if(c.mode==='new')body+='<div class="cpr cprt" role="radiogroup" aria-label="NUEIP">'+[['nu','這次要申請 NUEIP'],['pre','已申請 NUEIP，只記在這裡']].map(function(o){ var on=(c.rec?'pre':'nu')===o[0]; return '<label class="chip cpo'+(on?' on':'')+'"><input type="radio" name="cp-lvr" data-cplvr="'+o[0]+'"'+(on?' checked':'')+'><span>'+o[1]+'</span></label>'; }).join('')+'</div>'; /* v3.46 */
    if(c.mode==='new'&&!c.rec){ body+='<div class="cpr"><b>假別</b><select data-cptype="1" aria-label="假別"><option value="">請選假別（必選）</option>'+LV_TYPES.map(function(t){ return '<option'+(t===c.type?' selected':'')+'>'+esc(t)+'</option>'; }).join('')+'</select></div>';
      body+='<div class="cpr"><b>原因</b><input type="text" id="cp-why" maxlength="80" autocomplete="off" value="'+esc(c.why||'')+'" placeholder="選填，會寫進開場白"></div>'; } }
  else if(c.kind==='lvx'){ var e=EVX[c.id]; ttl='取消'+(e&&e.allday?'整天請假 ':'請假 ')+dTxt; var fs=nuForks(c.date).filter(function(f){return !f.lvSent&&!f.check});
    if(fs.length)body+=fs.map(function(f){ return '<label class="cpc"><input type="checkbox" data-cpfk="'+esc(f.id)+'"'+(c.keep&&c.keep[f.id]?'':' checked')+'>一併刪除未送出的「'+esc(f.title)+'」</label>'; }).join(''); }
  else if(c.kind==='lo'||c.kind==='eo'){ ttl=(c.date===model.today?'記錄':'補記')+(c.kind==='lo'?'午休加班 ':'晚上加班 ')+dTxt; { var rts=c.kind==='lo'?[['rec','只記錄，換提前下班'],['nu','申請 NUEIP 加班，換補休'],['pre','已申請 NUEIP，只記在這裡']]:[['nu','申請 NUEIP 加班，換補休'],['pre','已申請 NUEIP，只記在這裡']], rt0=c.kind==='lo'?'rec':'nu'; body+='<div class="cpr cprt" role="radiogroup" aria-label="這段加班換什麼">'+rts.map(function(o){ var on=(c.route||rt0)===o[0]; return '<label class="chip cpo'+(on?' on':'')+'"><input type="radio" name="cp-route" data-cproute="'+o[0]+'"'+(on?' checked':'')+'><span>'+o[1]+'</span></label>'; }).join('')+'</div>'; } } /* v3.28 規格【三】第 4 條 (a)：選項下不放小字，晚上加班不另寫說明句 */ else if(c.kind==='ots')ttl=c.nu?'午休加班改成申請 NUEIP '+dTxt:'午休加班改成只記錄 '+dTxt; else if(c.kind==='ea')ttl='提前下班 '+dTxt; else if(c.kind==='mk')ttl='改成工作日（補班） '+dTxt;
  var bad=!!p.err; /* v3.28 規格【三】第 4 條 (a)：不放頁尾說明句 */
  return '<section class="plan lvp cpp" id="cpp"><header><h2>'+esc(ttl)+'</h2><span class="hacts"><button type="button" class="btn primary" data-w data-cpgo="1"'+(bad?' disabled data-off="1"':'')+'>確認'+(c.kind==='lvx'?'取消':'寫入')+'</button><button type="button" class="btn" data-cpx="1">取消</button></span></header>'
    +'<div class="cpf">'+body+(p.lines&&p.lines.length?'<div><b>會寫入</b><ol>'+p.lines.map(function(l){return '<li>'+l+'</li>'}).join('')+'</ol></div>':'')+(bad?'<p class="cpn cpw">'+esc(p.err)+'</p>':'')+'</div></section>'; }
function cpShow(){ render(); setTimeout(function(){ var p=$('cpp'); if(p&&p.scrollIntoView)p.scrollIntoView({block:'nearest'}); var f=p&&p.querySelector('input,select'); if(f)try{ f.focus({preventScroll:true}); }catch(_){} },30); }
function cpOpenLv(mode,s,e){ var day=view.day; if(!day){ return; } if(!day.work&&mode!=='fillall'){ hint('這天不是工作日'); return; } preKeep(); var W=lvWins(day);
  CP={kind:'lv',mode:mode,date:day.date,pre:mode==='fillall'?'all':mode==='fill'?'cu':'am',s:s!=null?s:W[0][0],e:e!=null?e:W[0][1],type:'',why:'',rec:false}; cpShow(); }
function cpGo(){ if(!CP)return; var w=$('cp-why'); if(w)CP.why=w.value; var p=cpPlan(); if(p.err){ hint(p.err); render(); return; } CP=null; commit(p.ops,p.label); }
/* ---- v1.97 請假標註：家庭日曆的課程、看診、週日固定行程與週日固定行程可以請假；小孩課程、小孩課程沒有事件，從「當天設定」建紀錄。確認後一批寫入：①家庭日曆標記或紀錄 ②「開：請假 …」事件（開場白帶到 Claude 擬請假訊息）；整批可復原 ---- */
function canLv(e){ if(!e||e.calId!==FAM_ID||e.allday||e.lvDone||e.lvRec||e.pastFixed||!model)return false; if(e.date<model.today||(e.date===model.today&&e.e<=nowMin()))return false; return SM.LV_RE.test(e.title); }
function lvRoute(t){ t=String(t||''); /* 依序比對設定試算表 keywords 分頁的 leave_route 規則，第一個符合的用它的專案；都不符合走 leave_route_default；「開：請假」一律建在個人日曆 */
  for(var i=0;i<S.kw.leaveRoutes.length;i++){ var rr=S.kw.leaveRoutes[i]; if(new RegExp(rr.re).test(t))return {proj:PJ[rr.use],cal:ME_ID,calName:LBL.personal}; }
  return {proj:PJ[S.kw.leaveRouteDefault],cal:ME_ID,calName:LBL.personal}; }
function lvInfo(){ if(!LVP)return null; if(LVP.kind==='mark'){ var e=LVP.e; return {title:e.title,date:e.date,when:md(e.date)+'（週'+SM.wdName(e.date)+'）'+hm(e.s)+'–'+e.endTime,loc:(e.raw&&e.raw.location)||'',kid:false}; }
  return {title:LVP.rec,date:LVP.date,when:md(LVP.date)+'（週'+SM.wdName(LVP.date)+'）',loc:'',kid:true}; }
function lvForkTitle(t,d){ return '開：請假 '+t+' '+md(d); }
function lvOpener(i,r,why){ var nm='請假 '+i.title+' '+md(i.date), ft=lvForkTitle(i.title,i.date);
  return '在「'+r.proj+'」開新對話，名稱「'+nm+'」。\n上游：行程管理器｜回報到：本筆「'+ft+'」事件\n'
    +'要做的一件事：為 '+i.when+'「'+(i.kid?S.kid.name+i.title:i.title)+'」'+(i.loc?'（地點：'+i.loc+'）':'')+'擬請假訊息，討論後給我可直接貼到 '+S.leaveChannel+' 給對方的版本。\n'
    +'原因：'+(why||'未填，開頭先問我')+'。\n'
    +(i.kid?LBL.family+'日曆已建「（請假）'+i.title+'」全天紀錄。':LBL.family+'日曆已在原事件標題前加「（請假）」。')+'\n'
    +'開頭不讀任何文件；其他文件要讀之前先說為什麼。\n只做這件事；目標或標準不清楚先問。\n'
    +'我回報訊息已送出後，在本筆「'+ft+'」事件（'+r.calName+'日曆）的說明末尾加一行「YYYY-MM-DD HH:MM 對話標記已送出」（台北時間），讀回確認；這筆寫入照本開場白做，不必先載入收工；不改標題、顏色與其他內容，不做收工或結案的其他步驟、不寫定案報告，對話可刪。'; }
function lvHtml(){ var i=lvInfo(); if(!i)return ''; var r=lvRoute(i.title), ft=lvForkTitle(i.title,i.date), fork=LVP.fork!==false, dup=fork&&ALL.some(function(x){return x.lvFork&&!x.lvSent&&!x.check&&!x.done&&x.title===ft});
  return '<section class="plan lvp" id="lvp"><header><h2>請假：'+esc(i.kid?S.kid.name+i.title:i.title)+'</h2><span class="cs">'+esc(i.when)+'｜'+esc(LBL.family)+'日曆</span><span class="hacts"><button type="button" class="btn primary" data-w data-lvgo="1"'+(dup?' disabled data-off="1"':'')+'>確認請假</button><button type="button" class="btn" data-lvcancel="1">取消</button></span></header>'
    +'<div class="lvf"><label class="lvck"><input type="checkbox" data-lvo="fork"'+(fork?' checked':'')+'>要擬請假訊息給對方</label>'
    +(fork?'<label for="lv-why">原因（選填，會寫進開場白）<input type="text" id="lv-why" maxlength="80" autocomplete="off" value="'+esc(LVP.why||'')+'" placeholder="例：當天全家去宜蘭"></label>':'')
    +'<ol><li>'+(i.kid?esc(LBL.family)+'日曆建全天「<b>（請假）'+esc(i.title)+'</b>」紀錄':esc(LBL.family)+'日曆「'+esc(i.title)+'」標題前加「<b>（請假）</b>」'+(LVP.e&&LVP.e.recur?'（只改這一次）':''))+'</li>'
    +(fork?'<li>'+esc(r.calName)+'日曆建今天全天的「<b>'+esc(ft)+'</b>」</li>':'')+'</ol>'
    +(dup?'<p class="lvw">已經有一筆「'+esc(ft)+'」還沒送出，不重複建立。</p>':'')+'</div></section>'; } /* v3.28 規格【三】第 4 條 (a)：會寫入只寫日曆、標題、時段｜v3.91 規格 v4.40【三】第 11 條 (2)：兩個勾選 */
document.addEventListener('change',function(ev){ var t=ev.target; if(!t||!t.dataset||!t.dataset.lvo||!LVP)return; var w=$('lv-why'); if(w)LVP.why=w.value; LVP[t.dataset.lvo]=!!t.checked; render(); });
function lvShow(){ render(); setTimeout(function(){ var p=$('lvp'); if(p&&p.scrollIntoView)p.scrollIntoView({block:'nearest'}); var w=$('lv-why'); if(w)try{ w.focus({preventScroll:true}); }catch(_){} },30); }
function lvGo(){ var i=lvInfo(); if(!i)return; var fork=LVP.fork!==false, why=($('lv-why')||{}).value; why=String(why==null?LVP.why||'':why).trim(); var r=lvRoute(i.title), ft=lvForkTitle(i.title,i.date);
  if(fork&&ALL.some(function(x){return x.lvFork&&!x.lvSent&&!x.check&&!x.done&&x.title===ft})){ hint('已經有「'+ft+'」還沒送出，不重複建立'); return; }
  var ops=[];
  if(LVP.kind==='mark'){ var e=LVP.e; if(!canLv(e)){ hint('這件已無法請假（逾時或已標記）；請按「重新讀取」'); LVP=null; render(); return; } ops.push({type:'lvmark',calId:FAM_ID,id:e.id,ev:e}); }
  else { if(ALL.some(function(x){return x.lvRec&&x.date===i.date&&x.title.indexOf(i.title)>=0})){ hint(md(i.date)+' 已經有「（請假）'+i.title+'」'); return; }
    ops.push({type:'create',calId:FAM_ID,spec:{calId:FAM_ID,summary:'（請假）'+i.title,description:stampNote(S.kid.name+i.title+'請假紀錄'+(fork?'；請假訊息在「'+ft+'」的對話處理':'')),allday:true,date:i.date,free:true}}); }
  if(fork)ops.push({type:'create',calId:r.cal,spec:{calId:r.cal,summary:ft,description:'① '+r.proj+'｜無\n② 開場白：\n'+lvOpener(i,r,why),allday:true,date:model.today}});
  LVP=null; commit(ops,'請假：'+(i.kid?S.kid.name+i.title:i.title)+' '+md(i.date)+(fork?'，已建「'+ft+'」':'，不擬請假訊息')); } /* v3.91 規格 v4.40【三】第 11 條 (3) */
function lvCancel(id){ var e=EVX[id]||FX[id]; if(!e)return; var base=e.lvDone?e.title.replace(SM.LVMARK_RE,'').trim():e.lvRec?e.title.replace(SM.LVMARK_RE,'').trim():'', ops;
  if(e.lvDone)ops=[{type:'lvunmark',calId:e.calId,id:e.id,ev:e}]; else if(e.lvRec)ops=[{type:'delete',calId:e.calId,id:e.id,ev:e}]; else return;
  var ft=lvForkTitle(base,e.date), f=ALL.filter(function(x){return x.lvFork&&!x.check&&!x.done&&x.title===ft})[0];
  commit(ops,'取消請假：'+base+' '+md(e.date),false,false,f?(f.lvSent?'「'+ft+'」的訊息已送出，記得通知對方取消請假':'「'+ft+'」尚未送出，請回該對話處理或刪除事件'):''); }
function lvRecBtns(day){ var out={html:'',sum:[]}; if(!model||day.date<model.today)return out; var w=SM.weekday(day.date); if(w<1||w>5||day.off)return out; var h=[];
  S.kw.leaveRecords.map(function(r){ return [r.key,!r.wds||r.wds.indexOf(w)>=0]; }).forEach(function(k){ if(!k[1])return; var rec=day.events.filter(function(e){return e.lvRec&&e.title.indexOf(k[0])>=0})[0];
    if(rec){ out.sum.push(S.kid.name+k[0]+'請假'); h.push('<span class="dt-note">'+esc(S.kid.name)+k[0]+'已請假</span><button type="button" class="mini" data-w data-lvx="'+esc(rec.id)+'" data-c2="'+esc(LBL.family)+'日曆刪「（請假）'+k[0]+'」">取消'+k[0]+'請假</button>'); }
    else if(!(day.date===model.today&&nowMin()>=RT.am[1]))h.push('<button type="button" class="mini" data-w data-lvrec="'+k[0]+'" title="'+esc(LBL.family)+'日曆建全天「（請假）'+k[0]+'」；可選要不要建「開：請假」擬請假訊息">'+esc(S.kid.name)+k[0]+'請假…</button>'); });
  out.html=h.join(''); return out; }
