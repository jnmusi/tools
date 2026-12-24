/* 改時間、改日期、疊放、上移下移 */
'use strict';
/* ---- 操作 → 寫入批次 ---- */
/* v2.23 規格【十四】第 5 條：疊在…——開始＝對方開始（已開始取現在進位 5 分），時長＝本身或預計工時（沒填 30 分） */
function stackAt(e,x,day){ var nm=day.date===model.today?SM.ceil5(nowMin()):0, st=x.s<nm?nm:x.s, d=e.allday?(e.est!=null?Math.round(e.est*60):30):e.dur; return {s:st,e:Math.min(1440,st+d)}; }
function stackSel(e,day){ if(!e.movable||e.finished)return ''; var nm=day.date===model.today?nowMin():-1, base=cntList(day,e), tg=day.events.filter(function(x){ return x!==e&&!x.allday&&!x.overdue&&!x.stale&&!x.holiday&&!x.isLeave&&!x.noCount&&!x.finished&&x.date===day.date&&x.e>nm; }).sort(function(a,b){return a.s-b.s});
  var o=tg.map(function(x){ var p=stackAt(e,x,day), cc=SM.concur(base.concat([{s:p.s,e:p.e,cls:e.cls,id:e.id}]),true), bad=cc.viol.some(function(v){return v.s<p.e&&v.e>p.s}), n=base.filter(function(y){return y.s<p.e&&y.e>p.s}).length;
    if(bad&&e.cls!=='ovl')return ''; return '<option value="'+esc(x.id)+'"'+(bad?' disabled':'')+'>'+hm(x.s)+'–'+x.endTime+' '+esc(x.title)+(bad?'（這段已有 '+n+' 件）':(x.cls!=='ovl'&&e.cls!=='ovl')?'（建議獨立；疊上後這段只能再有 1 件獨立類）':'')+'</option>'; }).join('');
  return o?'<select class="mini" data-w data-stack="'+esc(e.id)+'" aria-label="疊在哪件事的同一時段：'+esc(e.title)+'"><option value="">疊在…</option>'+o+'</select>':''; }
function stackOn(id,tid){ var day=model.days[sel], e=EVX[id], x=EVX[tid]; if(!e||!x)return; var p=stackAt(e,x,day); commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:p.s,e:p.e}}],'疊在「'+x.title+'」（'+hm(p.s)+'–'+hm(p.e)+'）'); }
function colItems(day,k){ return day.events.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&SM.column(e,day.work,day.church)===k}); }
function occ(e){ return !((e.finished&&!e.keepCount)||(e.noCount&&!e.keepCount)); } /* v2.30 規格【五】第 6 條：不扣時間與已完成（沒選計入）不是障礙物 */
function colOcc(day,k){ return colItems(day,k).filter(occ); }
function startFor(day){ return day.date===model.today?SM.ceil5(nowMin()):0; }
function placeOps(day,k,orderIds,newcomer,append,ordered){ /* 依新順序重排該欄，回傳寫入批次；append＝只放入新事件、既有事件不動 */
  var slot=SM.slotOf(k,day.work,day.opt).w, past=day.date===model.today?SM.ceil5(nowMin()):-1;
  var items=orderIds.map(function(id){ var e=EVX[id];
    if(newcomer&&id===newcomer.id){ var d=Math.round((e.allday?(e.est!=null?e.est:SM.EST_GUESS):e.dur/60)*60); return {id:id,fixed:false,s:-1,e:-1,dur:d}; }
    if(append)return {id:id,fixed:true,s:e.s,e:e.e,dur:e.dur};
    return {id:id,fixed:!e.movable||e.finished||e.s<past||!!e.grp,s:e.s,e:e.e,dur:e.dur}; });
  var plan=SM.planColumn(items,slot,startFor(day),ordered);
  var over=plan.some(function(p){return p.over});
  return {ops:plan.filter(function(p){return !p.same}).map(function(p){ var e=EVX[p.id]; return {type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:p.s,e:p.e}}; }),over:over};
}
function mvOk(e){ return !!e&&e.movable&&!e.finished&&!e.grp; } /* v2.23：並行組整組當固定行程 */
function mvFull(day,k,nested){ var past=day.date===model.today?nowMin():-1; return colOcc(day,k).filter(function(e){return !nested[e.id]&&!(e.s<past)}).sort(function(a,b){return a.s-b.s||a.e-b.e}).map(function(e){return e.id}); } /* v1.58：上下移動看整欄（含固定行程） */
function moveWithin(id,dir){ /* v1.6：只和相鄰的可移動事件互換，從兩者較早的開始時間排，不再把整欄擠到時段起點；v1.58：相鄰是固定行程時跳到它的另一邊，後面的事順延 */
  var day=model.days[sel], e=EVX[id], k=SM.column(e,day.work,day.church), full=(view.mvf&&view.mvf[k])||[], fi=full.indexOf(id), nbF=EVX[full[fi+dir]];
  if(fi>=0&&nbF&&!mvOk(nbF)&&mvOk(e))return jumpFixed(day,k,full,fi,dir);
  var ord=view.mv[k]||[], i=ord.indexOf(id), j=i+dir;
  if(i<0||j<0||j>=ord.length){ note('<span class="st">'+(dir<0?'上面':'下面')+'沒有可互換的事件（固定行程、已完成或已結束的不動）</span>'); return; }
  var nb=EVX[ord[j]], a=dir<0?nb:e, b2=dir<0?e:nb, sl=SM.slotOf(k,day.work,day.opt);
  var r=SM.swapPair(colOcc(day,k),a,b2,sl.w,startFor(day));
  commit(r.filter(function(x){return !x.same}).map(function(x){ var ev=EVX[x.id]; return {type:'time',calId:ev.calId,id:ev.id,ev:ev,to:{allday:false,date:day.date,s:x.s,e:x.e}}; }),'和'+(dir<0?'上':'下')+'一件互換',r.some(function(x){return x.over})); }
function jumpFixed(day,k,full,i,dir){ var id=full[i], nb=EVX[full[i+dir]], arr=full.slice(); arr.splice(i,1); arr.splice(dir>0?i+1:i-1,0,id); var lo=Math.min(i,i+dir), sl=SM.slotOf(k,day.work,day.opt), prev=lo>0?EVX[full[lo-1]]:null, st=Math.max(startFor(day),prev?prev.e:sl.w[0]);
  if(dir<0)st=Math.max(st,nb.s-(EVX[id].e-EVX[id].s)); /* 往上跳：緊貼在固定行程之前 */
  var items=arr.map(function(x,n){ var ev=EVX[x]; return {id:x,fixed:n<lo||!mvOk(ev),s:ev.s,e:ev.e,dur:ev.e-ev.s}; }), r=SM.planColumn(items,sl.w,st,true);
  commit(r.filter(function(x){return !x.same}).map(function(x){ var ev=EVX[x.id]; return {type:'time',calId:ev.calId,id:ev.id,ev:ev,to:{allday:false,date:day.date,s:x.s,e:x.e}}; }),(dir>0?'移到「':'移到「')+nb.summary+(dir>0?'」之後':'」之前'),r.some(function(x){return x.over})); }
var TO_LBL='';
function moveTo(id,target,beforeId){ var day=model.days[sel], e=EVX[id];
  if(target==='all'){ if(e.allday&&!e.overdue)return; if(e.overdue){ moveDate(id,day.date); return; } commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:day.date}}],(function(l){ TO_LBL=''; return l||'移回待安排'; })(TO_LBL)); return; }
  var ids=colOcc(day,target).map(function(x){return x.id}).filter(function(x){return x!==id}); if(beforeId&&EVX[beforeId]&&EVX[beforeId].grp){ var gq=EVX[beforeId].grp; beforeId=ids.filter(function(x){return EVX[x]&&EVX[x].grp===gq})[0]||beforeId; } /* v2.23：拖到並行組內＝排在整組之前 */ var at=beforeId?ids.indexOf(beforeId):-1, append=at<0; if(at<0)at=ids.length; ids.splice(at,0,id);
  var r=placeOps(day,target,ids,{id:id},append); if(r.over){ fullNote(day,target,e); return; } commit(r.ops,(e.allday?'全天排到':'移到')+slotName(target,day.work)); } /* v1.38：排不下就不寫，說明要先清出空間 */
function fullNote(day,k,e){ var sl=SM.slotOf(k,day.work,day.opt), cap=SM.slotCap(day.events,sl,day.date,model.today,nowMin()), need=Math.round((e.allday||e.overdue||e.stale?(e.est!=null?e.est:SM.EST_GUESS)*60:e.dur));
  note('<span class="err">'+slotName(k,day.work)+'排不下「'+esc(e.title)+'」</span><span>'+slotName(k,day.work)+'剩 '+dur(Math.max(0,cap.left))+'，這件要 '+dur(need)+'；先把'+slotName(k,day.work)+'某件拖回待安排或改期後再拖入。未寫入日曆。</span>'); render(); }
function moveDate(id,date){ var e=EVX[id], day=model.days[sel]; if(!date)return; if(date===e.date){ hint('這件已經排在 '+md(date)+' 週'+SM.wdName(date)+'，沒有改動'+(e.openNow?'；「可開」的事日期在今天或以前時都列在今天的待安排':'')); render(); return; } /* v3.17：選到事件原本的日期不再無聲無息（維修行程管理器 11/30-5） */
  /* 工作日上班時段（上午、下午）的定時事件換日改回全天（還沒細排）；其餘時段保留時刻；比照 session-start 第四條 */
  var k=e.allday?'all':SM.column(e,e.overdue?true:day.work,e.overdue?false:day.church), inWork=(e.overdue||day.work)&&(k==='am'||k==='pm');
  var to=e.allday?{allday:true,date:date}:inWork?{allday:true,date:date}:{allday:false,date:date,s:e.s,e:e.e};
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:to}],'改日期到 '+md(date)+(to.allday&&!e.allday?'（移回待安排）':'')); }
function setEstimate(id,v){ var e=EVX[id]; commit([{type:'est',calId:e.calId,id:e.id,ev:e,est:parseFloat(v)}],'預計工時 '+dur(parseFloat(v)*60)); }
function tick(id,want){ var e=EVX[id]; commit([{type:want?'tick':'untick',calId:e.calId,id:e.id,ev:e,review:e.kind==='claude'||!!e.src}],want?'標記完成':'取消標記'); }
function stampNote(t){ return '行程管理器建立（'+SM.nowTaipei()+'）：'+t; }
