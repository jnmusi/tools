/* 排法頁面的組裝與步驟切換 */
'use strict';
/* v2.64 規格 v2.93：一次性大掃除已於 2026-11-17 清完，面板移除 */

function writeDone(P){ P.restDone=true; P.finished=true; P.written=true; P.view=null; P.wErr=null; P.wNew=null; delete P.wTgt; delete P.wRs; if(P.wlogP){ P.wlog=P.wlogP; P.wlog.at=SM.nowTaipei().slice(11,16); delete P.wlogP; } pcSave(P); }
async function applyRest(){ var day=model.days[sel]; if(!plan||!plan.todayDone)return; var P=plan, R=restRows(day), ack=P.ackIds||[], nw=R.must.filter(function(r){return ack.indexOf(r.e.id)<0}), miss=R.must.filter(function(r){return !r.date}), back=restBackRows(R), cont=wCont(); /* v2.07 規格【十三】第 9 條 (2)：依當下時間再比對一次；來源只有起始待安排，問過之後才出現的不擋；v3.02：繼續寫入不再比對（第一批已比對過） */
  if(!cont&&(nw.length||miss.length||back.length)){ P.wNew=nw.map(function(r){return r.e.summary}); P.view=3; pcSave(P); render(); hint(nw.length?'有 '+nw.length+' 件新的事要確認，日曆沒有寫入':'還有事沒選日期，日曆沒有寫入'); return planTop(); }
  P.wNew=null; var PO=pendOps(day,R), L=cont?PO.L:PO.L0, T=cont?PO.T:PO.T0, wIds=P.wIds||[], ops=PO.ops, lg=writeLog(day,R,T,L); if(!cont){ P.wTgt={}; PO.T0.forEach(function(o){ P.wTgt[o.id]={to:o.to,t:1}; }); restOps(PO.L0).forEach(function(o,i){ P.wTgt[o.id]={to:o.to,td:PO.L0[i].date==='tdall'?1:0}; }); P.wRs=JSON.parse(JSON.stringify(P.rsel||{})); } /* v3.02 規格【十三】第 10 條：第一批寫入前存下每件的目標，繼續寫入照這份寫 */ /* v2.99：ops 另排除日曆上已是目標狀態的；紀錄照舊用完整排法 */ /* v2.87 規格【十三】第 10 條：繼續寫入只寫還沒寫成的（已寫的依 id 排除，時刻依現在重算也不重寫） */ if(P.wlogP){ ['today','moved'].forEach(function(k){ lg[k].forEach(function(x){ P.wlogP[k]=P.wlogP[k].filter(function(y){return y.id!==x.id}); P.wlogP[k].push(x); }); }); P.wlogP.fixed=lg.fixed; } else P.wlogP=lg;
  if(!ops.length){ writeDone(P); render(); if(P.date===model.today)arcAuto(); return planTop(); }
  undoMerge=!!P.wErr; var nl0=(P.wErr&&P.wErr.noLine)||[]; P.wErr=null; pcSave(P); var r=await commit(ops,'寫入'+(day.date===model.today?'今天':md(day.date))+'的排法 '+PO.T.length+' 件'+(PO.L.length?'、改天 '+PO.L.length+' 件':''),null,false,null,{skip:true}); undoMerge=false;
  if(r){ P.wIds=wIds.concat(r.doneIds||[]); }
  if(r&&!r.err){ writeDone(P); delete P.wIds; if(nl0.concat(r.noLine||[]).length)hint('已寫入；說明已滿、沒記調整行：'+nl0.concat(r.noLine).map(function(t){return '「'+t+'」'}).join('、')); }
  else if(r){ P.wErr={n:P.wIds.length,t:P.wIds.length+(r.failed||[]).length||r.total,msg:r.msg,fails:(r.failed||[]).map(function(f){return {title:f.title,code:f.code,msg:f.msg}}),noLine:nl0.concat(r.noLine||[])}; if(!(r.failed||[]).length)P.wErr.fails=null; P.view=4; pcSave(P); }
  render(); planTop(); if(r&&(!r.err||(r.failed||[]).length&&r.doneIds&&r.doneIds.length)&&P.date===model.today)arcAuto(r.err?(r.failed||[]).length:0); /* v2.87 規格【八】第 1 條 (11)：有跳過也照歸檔，浮動訊息註明 */
  if(r&&!r.err&&P.date===model.today){ try{ var eI={}; (P.items||[]).forEach(function(p){ if(p.early)eI[p.id]=1; }); var pulled=(P.tday||[]).map(function(t){return t.id}).filter(function(id){ return eI[id]; });  }catch(x){ logErr('用量超出',errText(x)); } } } /* v2.79 規格【十七】第 2 條 (3)：寫入後再算；v2.07 規格【十三】第 10 條：全部寫入成功才標已寫入；失敗可接續 */
/* v3.86 規格 v4.28【十三】第 9 條 (10)：「請 Claude 再看一次」已刪（askRest、restBusy、restReady、restAskBtn、restMsg）；改期日由頁面照第 9 條 (3) 預選 */
function rselSig(){ var o=(plan&&plan.rsel)||{}; return JSON.stringify(Object.keys(o).sort().map(function(k){return [k,o[k]]})); }
function restBack(){ var day=model.days[sel]; if(!plan)return; var R=restRows(day), T=restBackRows(R); if(!T.length||R.must.some(function(r){return !r.date}))return; var ex={}; T.forEach(function(r){ ex[r.e.id]={kind:'add'}; if(plan.rsel)delete plan.rsel[r.e.id]; }); sendR2(ex); } /* v1.64：排回今天＝下一輪重排，這幾件要排進今天；什麼都還沒寫入 */
function planTop(){ setTimeout(function(){ var s=document.querySelector('section.plan:not(.pre)'); if(!s)return; try{ s.scrollIntoView({block:'start',behavior:'smooth'}); }catch(_){ try{ s.scrollIntoView(); }catch(__){} } s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); },80); } /* v1.62：送出、重排、排回今天之後把畫面帶回排法開頭並閃一下 */
function restOps(list){ return list.map(function(x){ var e=x.e, k=e.allday?'all':SM.column(e,true), to=x.date==='tdall'?{allday:true,date:model.days[sel].date}:(e.allday||k==='am'||k==='pm')?{allday:true,date:x.date}:{allday:false,date:x.date,s:e.s,e:e.e}; return {type:'time',calId:e.calId,id:e.id,ev:e,to:to}; }); }
function rchgSet(p){ p.rchg={}; Object.keys(p.rsel||{}).forEach(function(k){p.rchg[k]=1}); } /* v2.10 第 9 條 (6)：離開這一步或下一輪才移到「你改過的」 */
function goStep(k){ plan.leave=null; rchgSet(plan); if(k>=3&&!plan.todayDone&&!plan.written){ if(reqN()){ plan.leave=k; pcSave(plan); render(); return planTop(); } plan.todayDone=true; plan.restOpen=true; } plan.view=k===Math.min(tdayStep(),4)?null:k; pcSave(plan); render(); planTop(); } /* v1.69：點到其他事或寫入＝定案今天；有沒送出的調整先問 */
function applyToday(){ var day=model.days[sel]; if(!plan||plan.date!==day.date)return; plan.todayDone=true; plan.written=false; plan.restOpen=true; plan.view=null; pcSave(plan); render(); planTop(); } /* v1.64：定案不寫入，到第 4 步一次寫入 */
function planHtml(day){ if(!plan||plan.date!==day.date)return '';
  var groups={}, order=[], IR={'高':0,'中':1,'低':2};
  plan.items.forEach(function(p,i){ var e=EVX[p.id]; if(!e)return; var k=(e.overdue&&!e.openNow)?'a':(e.openNow||e.date===day.date)?'b':'c'+e.date; p._g=k;
    if(!groups[k]){ groups[k]={label:k==='a'?'逾期':k==='b'?(day.date===model.today?'今天 ':'')+md(day.date)+' 週'+SM.wdName(day.date):md(e.date)+' 週'+SM.wdName(e.date),items:[]}; order.push(k); } groups[k].items.push(i); });
  order.sort();
  function sugSlot(p){ var o=p.opts[p.def]; return o&&o.sug&&o.act==='slot'; }
  var n=planN();
  var html=order.map(function(k){ var g=groups[k];
    g.items.sort(function(a,b){ var pa=plan.items[a], pb=plan.items[b], ea=EVX[pa.id], eb=EVX[pb.id]; return (sugSlot(pb)-sugSlot(pa))||(!!pb.opts[pb.def].sug-!!pa.opts[pa.def].sug)||(IR[ea.rule.imp]-IR[eb.rule.imp])||ea.summary.localeCompare(eb.summary); });
    var ns=g.items.filter(function(i){return sugSlot(plan.items[i])}).length, nsg=g.items.filter(function(i){var o=plan.items[i].opts[plan.items[i].def];return o&&o.sug}).length, on=g.items.filter(function(i){return plan.items[i].on}).length;
    var open=pgOpen[k]!=null?pgOpen[k]:(plan.tday&&plan.tday.length?false:(k==='b'||ns>0)); /* v1.48：有這天的排法時分組預設收合 */
    return '<details class="pgrp" data-pg="'+k+'"'+(open?' open':'')+'><summary><b>'+esc(g.label)+'</b><span>'+g.items.length+' 件</span>'+(ns?'<span class="pg-s">建議排'+(day.date===model.today?'今天':'這天')+' '+ns+'</span>':'')+(nsg>ns?'<span class="pg-m">其他建議 '+(nsg-ns)+'</span>':'')+'<span class="pg-on" data-pgn="'+k+'">'+(on?'已勾 '+on:'')+'</span></summary>'+g.items.map(function(i){ var p=plan.items[i], e=EVX[p.id], o=p.opts[p.pick]||p.opts[0];
      var st=p.early?'<span class="early">'+(p.extra?'原 ':'可提前｜原 ')+md(e.date)+'</span>':e.stale?'<span class="late">逾時 '+e.endTime+'</span>':e.openNow?'<span class="early">可開</span>':e.overdue?'<span class="late">逾期 '+md(e.date)+'</span>':'';
      var mins=Math.round((e.allday?(e.est!=null?e.est:e.rule.est[0]):e.dur/60)*60);
      var chips=p.opts.map(function(x,j){ return '<label class="chip'+(x.sug?' sug':'')+'"><input type="radio" name="pk'+i+'" data-pk="'+i+'" value="'+j+'"'+(j===p.pick?' checked':'')+'>'+esc(optLabel(x,day,p.early))+(x.sug&&x.act!=='keep'?'<em>建議</em>':'')+'</label>'; }).join('');
      return '<div class="pi'+(o.act==='keep'?' keep':'')+(p.on?' on':'')+(p.on&&p.pick!==p.def?' changed':'')+'" data-pi="'+i+'"><div class="pi-h">'+st+'<span class="imp i'+IMPK[e.rule.imp]+'">'+e.rule.imp+'</span><span>'+esc(dsum(e))+'</span><span class="est">'+dur(mins)+'｜'+esc(e.cal)+'</span></div>'
        +'<div class="pi-o" role="radiogroup" aria-label="'+esc(e.title)+' 的安排">'+chips+'</div>'
        +'<p class="pi-r"'+(o.reason?'':' hidden')+'><b>理由</b>　<span>'+esc(o.reason||'')+'</span></p>'+(p.how?'<p class="pi-how"><b>做法</b>　'+esc(p.how)+'</p>':'')+'</div>'; }).join('')+'</details>'; }).join('');
  var nAll=plan.items.length;
  var acts='<button type="button" class="btn primary" data-w data-apply="1"'+(n?'':' disabled data-off="1"')+'>'+applyTxt(n)+'</button>'+(plan.cached?'<button type="button" class="btn" data-w data-replan="1" title="可先修改今天的方向">再排一版</button>':'')+'';
  if(plan.tday){ /* v1.52：照 本人 的流程分步：①Claude 排 ②你調整、請它重排 ③確認今天 ④其餘去哪裡；逐件分組收進「進階」 */
    var rqn=reqN(), st=tdayStep(), V=tdayView();
    var steps=['今日排程','其餘改期','寫入'].map(function(t,k){ var v=k+2, dn=v<st, c=(dn?' done':'')+(v===V?' cur':''); return '<li class="'+c.trim()+'"><button type="button" class="stp" data-step="'+v+'"'+(v===V?' aria-current="step"':'')+'>'+(dn?'✓ ':(k+1)+'. ')+t+'</button></li>'; }).join(''); /* v1.63：步驟可點，只換畫面不清除內容 */
    var hint=plan.written?(V===4?'今天與改天的事都已寫入日曆，再按一次「規劃排程」收起。':'已寫入日曆，這裡只供查看。'):V===1?'這是本輪的草稿；要修改請點「修改」。':V===2?(plan.todayDone?'今天已定案，尚未寫入。要修改請用「調整…」再按「依此重排」；確認無誤請到「其餘改期」。':rqn?'你有 '+rqn+' 項調整尚未重排：按「依此重排」由頁面重算。':'請檢視時間表與每列的理由；要修改請用各件的「調整…」，再按「依此重排」；確認後點「2. 其餘改期」，即定案今天，尚未寫入日曆。'):V===3?'今天已定案。請確認其他事排到哪天（已先選定），也可選「今天（不定時）」或「今天（排時段）」；完成後到「寫入」。':'最後確認：按「寫入日曆」後，今天與改期的事才會一次寫入。';
    return '<section class="plan"><header><h2>規劃排程：'+(day.date===model.today?'今天':md(day.date))+'的排法</h2><span class="cs">'+(plan.round>1?'第 '+plan.round+' 輪｜':'')+(plan.written?'已寫入日曆':'<b class="neg">還沒寫入日曆</b>')+'</span><span class="hacts">'+stepActs(day,V)+'<button type="button" class="btn" data-w data-replan="1" title="重新回答問題，從第 1 輪開始">從頭規劃</button></span></header>'
      +'<ol class="steps">'+steps+'</ol>'+(plan.leave?'<div class="td-leave" role="alert"><b>你有 '+rqn+' 項調整還沒重排</b><div class="pbtn"><button type="button" class="btn primary" data-w data-leave="re">先重排</button><button type="button" class="btn" data-w data-leave="drop">不要這些調整，直接往下</button><button type="button" class="btn" data-leave="x">取消</button></div></div>':'<p class="pnote stepnow">'+esc(hint)+'</p>')
      +(plan.cached&&plan.fresh&&!plan.written?'<p class="pnote warnline">之後新增了 '+plan.fresh+' 件待安排，沒在這份建議裡</p>':'')+(plan.dir?'<p class="pnote pdir">依你的方向：'+esc(plan.dir)+'</p>':'')+(plan.summary&&!plan.todayDone?'<p class="psum">'+esc(plan.summary)+'</p>':'')+(plan.uzOverN&&!plan.todayDone?'<p class="pnote warnline">用量超出：自動移走 '+plan.uzOverN+' 件</p>':'')+(plan.written?'':planNotes(day))
      +tdayHtml(day)
      +'</section>'; }
  return '<section class="plan"><header><h2>規劃排程的排法</h2><span class="cs">'+(plan.cached?'今天 '+esc(plan.at||'')+' 的建議（沒重新計算）｜':'')+'還沒寫入日曆</span><span class="hacts">'+acts+'</span></header>'+(plan.dir?'<p class="pnote pdir">依你的方向：'+esc(plan.dir)+'</p>':'')
    +(plan.cached&&plan.fresh?'<p class="pnote warnline">之後新增了 '+plan.fresh+' 件待安排不在這份排法裡（已列於下方，預設不動）；要一併排請按下方「再排一版」。</p>':'')
    +(plan.summary?'<p class="psum">'+esc(plan.summary)+'</p>':'')
    +tdayHtml(day)
    +'<p class="pnote">'+(plan.tday&&plan.tday.length?'調整用：':'')+'下面依原日期分組列出七天內全部 '+nAll+' 件待安排（逾期、'+(day.date===model.today?'今天':'這天')+'、之後每天）；這輪看過的 '+(plan.cand+plan.early)+' 件附理由，其餘預設不動。每件都可選這天尚未結束的時段；已排定時間的 '+plan.fixed+' 件不動。點選項即採用（建議的標「建議」），點「先不動」或「不提前」可取消；點卡片空白處可在建議與先不動之間切換。只有選定排法的才會寫入。</p><div class="pbtn psel"><button type="button" class="btn" data-pall="1">全部採用建議</button><button type="button" class="btn" data-pall="0">全不選</button></div>'
    +html+'<div class="pbtn">'+acts+'</div></section>'; }
document.addEventListener('toggle',function(ev){ var d=ev.target; if(d&&d.dataset&&d.dataset.addg)addGOpen[d.dataset.addg]=d.open; if(d&&d.dataset&&d.dataset.pg)pgOpen[d.dataset.pg]=d.open; if(d&&d.dataset&&d.dataset.dt)dtOpen=d.open; if(d&&d.dataset&&d.dataset.sf)sfOpen=d.open; if(d&&d.dataset&&d.dataset.addd&&plan&&plan.addOpen!==d.open){ plan.addOpen=d.open; pcSave(plan); } },true); /* v1.95：「其他待安排」開合以手動最後一次為準；沒動過才依有無勾選 */
function applyPlan(){ var day=model.days[sel]; if(!plan||plan.date!==day.date)return; var ops=[], bySlot={}, skipped=[];
  plan.items.forEach(function(p){ var o=p.opts[p.pick]; if(!p.on||!o||o.act==='keep')return; var e=EVX[p.id]; if(!e||!e.movable||e.finished)return;
    if(o.act==='slot'){ (bySlot[o.slot]=bySlot[o.slot]||[]).push(e); }
    else if(o.act==='move'&&o.date!==e.date){ var k=e.allday?'all':SM.column(e,true), to=(e.allday||k==='am'||k==='pm')?{allday:true,date:o.date}:{allday:false,date:o.date,s:e.s,e:e.e}; ops.push({type:'time',calId:e.calId,id:e.id,ev:e,to:to}); } });
  Object.keys(bySlot).forEach(function(k){ var sl=SM.slotOf(k,day.work,day.opt); if(!sl)return;
    var items=colOcc(day,k).filter(function(x){return (plan.skip||[]).indexOf(x.id)<0}).map(function(x){return {id:x.id,fixed:true,s:x.s,e:x.e,dur:x.dur}}).concat(bySlot[k].map(function(e){ return {id:e.id,fixed:false,s:-1,e:-1,dur:Math.round((e.allday?(e.est!=null?e.est:SM.EST_GUESS):e.dur/60)*60)}; }));
    SM.planColumn(items,sl.w,startFor(day)).forEach(function(r){ var e=EVX[r.id]; if(r.over){ if(bySlot[k].indexOf(e)>=0)skipped.push(e.summary); return; } if(!r.same)ops.push({type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:r.s,e:r.e}}); }); }); /* v1.38：放不進時段的不寫，留在待安排（不再排到時段結尾之後） */
  plan=null; setStrip(false); if(!ops.length&&skipped.length){ note('<span class="err">時段已排滿，'+skipped.length+' 件排不下，都留在待安排</span>'); render(); return; } commit(ops,'套用規劃排程的排法',false,false,skipped.length?skipped.length+' 件因時段已滿排不下，留在待安排：'+skipped.slice(0,3).join('、')+(skipped.length>3?'…':''):''); }
