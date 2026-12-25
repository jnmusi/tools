/* 寫入日曆與畫面先行更新 */
'use strict';
var saving={}; /* v1.43：先動畫面再寫日曆，寫入中的卡片標「寫入中」 */
function hhmm(m){ return SM.pad(Math.floor(m/60))+':'+SM.pad(m%60); }
function optimistic(o){ var c=SM.CALS.filter(function(c){return c.id===o.calId})[0]; if(!c)return; var arr=state.events[c.role]||[], k=-1; arr.forEach(function(v,i){if(v.id===o.id)k=i}); if(k<0)return; var x=JSON.parse(JSON.stringify(arr[k])); arr[k]=x; /* 換成副本，不動頁面比對用的原物件 */
  var t=o.to; if(t.allday){ x.start={date:t.date+'T00:00:00Z'}; x.end={date:SM.addDays(t.date,1)+'T00:00:00Z'}; }
  else if(t.s!=null&&t.e!=null&&t.e<1440){ x.start={dateTime:t.date+'T'+hhmm(t.s)+':00+08:00'}; x.end={dateTime:t.date+'T'+hhmm(t.e)+':00+08:00'}; } }
var undoMerge=false;
/* v2.20：time 類寫入成功後，日期、全天／定時或所在時段有變的卡片收起 */
function slotKey(sh){ if(!sh||sh.allday)return (sh&&sh.date||'')+'|all'; var d=model&&model.days?model.days.filter(function(x){return x.date===sh.date})[0]:null; return sh.date+'|'+SM.column({allday:false,s:sh.s},d?d.work:SM.isWorkday(sh.date,OFFD,OVD),d?d.church:false); }
function collapseMoved(ops,done){ done.forEach(function(d){ var op=ops.filter(function(o){return o.id===d.id&&o.type==='time'})[0]; if(!op||!d.before||!d.after||!d.after.start)return;
  try{ if(slotKey(SM.freshShape(d.before))!==slotKey(SM.freshShape(d.after))){ xp[d.id]=false; if(SSEL===d.id)SSEL=null; } }catch(_){} }); } /* v2.27：格子面板同卡片自動收起 */
async function commit(ops,what,over,isUndo,warn,bopt){
  if(!ops.length){ note('<span class="st">沒有需要寫入的變動</span>'); render(); return; }
  if(busy||writing){ hint(writing?'正在寫入日曆，這筆寫完再按一次':'正在讀取日曆，讀完再按一次'); render(); return; } /* v3.83：寫入或讀取中按了不再沒反應 */
  if(!ops.every(allowed)){ status('<span class="err">本頁無法執行這個動作，未寫入日曆</span>'); render(); return; }
  writing=true; lock(true);
  var snap=null, opt=isUndo?[]:ops.filter(function(o){return o.type==='time'&&o.to});
  if(opt.length){ snap=JSON.stringify(state.events); saving={}; opt.forEach(function(o){ optimistic(o); saving[o.id]=1; }); render(); }
  status('<span class="st">寫入日曆 '+ops.length+' 筆</span><span>'+esc(what)+'。首次使用需允許寫入 Google 日曆，請留意畫面上方的提示</span>');
  var stamp=SM.nowTaipei(), res=null, err=null;
  try{ res=await SM.runBatch(api,ops,stamp,bopt); }catch(x){ err=x; res={done:x.done||[],updated:x.updated||[]}; }
  var failed=(res&&res.failed)||[]; if(!err&&failed.length)err={code:'partial',message:failed.length+' 件沒寫成：'+failed.slice(0,3).map(function(f){return '「'+f.title+'」'+f.code}).join('、')+(failed.length>3?'…':''),partial:true}; /* v2.87：跳過模式的單筆失敗 */
  saving={}; if(err&&snap){ try{ state.events=JSON.parse(snap); }catch(_){} } /* 失敗：畫面退回寫入前，再套上已寫成功的部分 */
  if(err&&err.fresh)res.updated=res.updated.concat([err.fresh]); /* v2.20：比對不符時以日曆現況換掉該筆 */
  res.updated.forEach(function(u){ var c=SM.CALS.filter(function(c){return c.id===u.calId})[0]; if(!c)return; var arr=state.events[c.role]||[];
    if(u.removed){ state.events[c.role]=arr.filter(function(x){return x.id!==u.id}); return; }
    var k=-1; arr.forEach(function(x,i){if(x.id===u.ev.id)k=i}); var s=slim(u.ev); if(k>=0)arr[k]=s; else arr.push(s); state.events[c.role]=arr; });
  if(!isUndo)collapseMoved(ops,res.done); /* v2.20 規格【三】第 3 條：移到別的時段或別天後收起 */
  wroteMark(res.updated); if(res.done.length)state.readAt=Date.now(); /* v2.19：寫入成功也算一次讀取，1 分鐘內不自動重讀 */
  save();
  if(isUndo)undo=null; else if(res.done.length)undo=(undoMerge&&undo)?undo.concat(res.done):res.done;
  writing=false; if(bopt&&bopt.keepUi&&document.querySelector('.dkc,.chatbtn.go,.chatnote,.chatta,.gatec')){ PENDR=true; lock(false); $('undo').hidden=!undo; if(undo)$('undo').innerHTML='復原<span class="lg">上一步（'+undo.length+' 筆）</span>'; } else render(); /* v3.89：開對話寫開始行後，畫面上還有開到的按鈕或手機第二步連結時先不重畫，切回頁面或下次重畫時更新 */
  if(err)logErr('寫入',errText(err));
  if(err) note('<span class="err">未能寫完：'+esc(errText(err))+(fix(err)?'｜'+esc(fix(err)):'')+'</span><span>已寫入 '+res.done.length+'/'+ops.length+' 筆'+(res.done.length&&!isUndo?'，可按「復原上一步」退回':'')+(err.fresh||err.partial?'</span>':'；按「重新讀取」核對</span>'));
  else { note('<span class="ok">已寫入 '+res.done.length+' 筆</span><span>'+esc(what)+'｜'+esc(stamp)+(over?'｜<b class="neg">有事件排超過時段結尾</b>':'')+(warn?'｜<b class="neg">'+esc(warn)+'</b>':'')+'</span>');
    /* v1.93：寫回日曆的打勾類（行動提醒打勾／取消、自建完成／取消）浮動訊息停 8 秒並附「復原」＝復原上一步 */
    if(!isUndo&&undo&&ops.every(function(o){return /^(?:tick|untick|selftick|selfuntick|lvsent|lvunsent)$/.test(o.type)})){ var tt=$('toast'); if(tt){ tt.insertAdjacentHTML('beforeend','<button class="btn tundo" id="tundo" type="button">復原</button>'); clearTimeout(toastT); toastT=setTimeout(function(){tt.hidden=true},8000); } } }
  return {err:err,done:res.done.length,total:ops.length,msg:err?(errText(err)+(fix(err)?'｜'+fix(err):'')):'',failed:failed,doneIds:res.done.map(function(d){return d.id}),noLine:res.done.filter(function(d){return d.noLine}).map(function(d){ var o=ops.filter(function(x){return x.id===d.id})[0]; return (o&&o.ev&&o.ev.summary)||''; })};
}
