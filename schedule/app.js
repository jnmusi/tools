/* 畫面與呼叫層（拆檔中，還沒搬出去的部分）；載入前 window.SETTINGS、window.GAPI、parse.js、rules.js 必須已備好 */
'use strict';
function render(){ RRC=null; PENDR=false; /* v2.57：每次重畫重算「調整…」選單用的其餘改期剩餘 */
  if(!state.today){ $('app').innerHTML='<div class="empty"><b>尚未讀取</b>按「重新讀取」讀取未來 7 天的行程。</div>'; return; }
  model=build(); if(sel>6)sel=0; var day=model.days[sel];
  var stale=state.today!==SM.nowTaipei().slice(0,10);
  var sim=SM.simulate(day.events,day.date,model.today,nowMin(),day.work,day.opt);
  /* 同一對話：當天有回訪事件、又有同對話的行動提醒時，提醒收進回訪卡片裡一起看 */
  var nest={}, nestedIds={};
  day.events.forEach(function(e){ if(!e.isRev||e.finished||!e.owner)return; if(day.events.filter(function(r){return r.isRev&&!r.finished&&r.owner===e.owner}).length>1)return; /* v1.87：同日同歸屬回訪兩筆以上就不收，提醒單獨成卡並標歸屬 */ var rems=day.events.filter(function(x){return x!==e&&x.kind==='claude'&&!x.isRev&&!x.fork&&!x.liveEv&&x.owner===e.owner&&!x.finished}); if(rems.length){ nest[e.id]=rems; rems.forEach(function(r){nestedIds[r.id]=e.id}); } });
  day.events.forEach(function(e){ if(e.sameHost)nestedIds[e.id]=e.sameHost; }); /* v3.09：同一件的次要那筆收進主體卡片 */
  var mv={}, mvf={}, past=day.date===model.today?nowMin():-1; day.slots.forEach(function(c){ mv[c.k]=colOcc(day,c.k).filter(function(e){return e.movable&&!e.finished&&!e.grp&&e.s>=past&&!nestedIds[e.id]}).map(function(e){return e.id}); mvf[c.k]=mvFull(day,c.k,nestedIds); });
  view={day:day,sim:sim,dates:SM.suggestDates(model.days,day.date),nest:nest,nestedIds:nestedIds,mv:mv,mvf:mvf}; view.uzP=uzDayP();
  var tabs='<div class="days" role="tablist">'+model.days.map(function(d,i){ var tag=d.ov==='leave'?'<em>請假</em>':d.ov==='makeup'?'<em class="mk">補班</em>':(d.work&&d.left<0?'<em>超排</em>':'');
    return '<button class="day'+(d.work?'':' rest')+'" role="tab" type="button" data-day="'+i+'" aria-selected="'+(i===sel)+'"><span class="dd">'+md(d.date)+'</span><span class="dw">'+(i===0?'今天':'週'+SM.wdName(d.date))+'</span><span class="dn">'+d.open+'<span class="dnu"> 件</span>'+tag+'</span></button>'; }).join('')+'</div>';
  /* 全天未排：橫列放在上面，排完就收起來（拖曳時才出現當作「移回待安排」的落點） */
  var sAll=stripItems(day).filter(function(e){return !nestedIds[e.id]}), sOpen=sAll.filter(function(e){return !e.finished}), sPend=sAll.filter(isPending), sDone=sAll.filter(function(e){return e.finished});
  sOpen.sort(function(a,b){ return ((sim[a.id]||{}).n||999)-((sim[b.id]||{}).n||999); }); /* v1.23：待安排只放還沒排的事；已標完成、待覆核的全天提醒收進「已完成」（仍標待覆核），不再留在待安排 */
  var early=earlyCands(day); view.early=early;
  var sCnt=function(f){ return sOpen.filter(f).length; }, sSum=[['逾期',sCnt(function(e){return e.overdue&&!e.openNow})],['逾時',sCnt(function(e){return e.stale})],['今天',sCnt(function(e){return (!e.overdue&&!e.stale)||e.openNow})]].filter(function(x){return x[1]}).map(function(x){return x[0]==='今天'?x[0]+' '+x[1]:'<span class="hot">'+x[0]+' '+x[1]+'</span>'}).join('・');
  var sOn=!!sOpen.length; /* v3.23 規格【三】第 18 條 (4)：待安排收進「事項」區塊，在裡面一律展開 */ /* v1.34：待安排可收成一行，專心排時段時不佔版面 */
  var strip=!sOpen.length?'<div class="folds sfw"><details class="done fold sfold" data-drop="all" data-sf="1"'+(sfOpen?' open':'')+'><summary><span class="car"></span><h2>待安排</h2><span class="n">0</span></summary></details></div>':(function(){ /* v1.55：空的待安排收成一行，拖曳時整行亮起當落點 */ var rows=sOn?stripRows(sOpen,day):'', vis=view.stripShown||[]; /* v2.22：按鈕字樣只看篩選後畫面上的卡片 */ var strip='<section class="strip'+(sOpen.length?'':' empty')+(sOn?'':' shut')+'" data-drop="all"><header>'+(sOpen.length?'<button type="button" class="stog" data-stog="1" aria-expanded="'+(sOn?'true':'false')+'"><span class="car" aria-hidden="true">'+(sOn?'▾':'▸')+'</span><h2>待安排 <span class="n">'+sOpen.length+'</span></h2></button>':'<h2>待安排 <span class="n">0</span></h2>')
    
    +'<span class="cs">'+sSum+'</span></header>'
    +rows+'</section>'; return strip; })(); /* v1.17：可提前不再常駐待安排，改由「Claude 排程建議」按需產生 */
  /* 摺疊列：全天已完成，以及沒有待辦的時段（沒東西或逾時），格式相同；拖曳時摺疊的時段也能放 */
  var smL0=!!((pre&&pre.date===day.date)||(asking&&askDay===day.date)||(plan&&plan.date===day.date&&!plan.written)); var folds=[]; if(sDone.length&&smL0)folds.push('<details class="done fold sdone"><summary><span class="car"></span><h2>已完成</h2><span class="n">'+sDone.length+'</span><span class="cs">全天的事'+pendN(sDone)+'</span></summary><div class="row">'+sDone.map(function(e){return card(e,'all',day,true)}).join('')+'</div></details>');
  var shown=[], GB=gridBucket(), SG=GB?slotItems(day,nestedIds):null, sSel=SG?SG.all.filter(function(x){return x.id===SSEL})[0]||null:null; var stSel=null; if(!sSel&&SSEL&&sOn){ var se0=sOpen.filter(function(e){return e.id===SSEL})[0]; if(se0)stSel={k:se0.stale?'stale':'all',ev:se0,strip:true}; } if(!sSel&&!stSel)SSEL=null; /* v2.50：待安排的列也能開詳細面板 */ /* v2.27 規格【十五】：620px 以上時段欄改格子 */
  day.slots.forEach(function(c){ var all=day.events.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&!nestedIds[e.id]&&SM.column(e,day.work,day.church)===c.k});
    var open=all.filter(function(e){return !e.finished}), done=all.filter(function(e){return e.finished}); /* v2.00：待覆核的行動提醒也收進該欄「已完成」，與全天一致 */
    var counts=day.work&&(c.k==='am'||c.k==='pm'), cap=SM.slotCap(day.events,c,day.date,model.today,nowMin());
    var win=c.w[1]>c.w[0]?hm(c.w[0])+'–'+hm(c.w[1]):'今天沒有空檔';
    if(c.fixed){ shown.push('<section class="col col-church soft'+(slotShut(day,c.k)?' shut':'')+'"><header data-slot="'+c.k+'"><span class="car"></span><h2>'+c.t+'</h2><span class="n">'+open.length+'</span><span class="cs">'+win+'・不排事'+(c.note?'・'+esc(c.note):'')+'</span></header><div class="list">'+(open.length?open.map(function(e){return card(e,c.k,day)}).join(''):'<p class="none">照常去'+esc(RT.churchLabel)+'</p>')+'</div></section>'); return; }
    if(!open.length){ /* v2.03：沒有待辦的時段一律收成一行（今天與其他日子），留在原本的時間順序位置，拖曳時亮起當落點 */ shown.push('<details class="done fold slotf" data-drop="'+c.k+'"><summary><span class="car"></span><h2>'+c.t+'</h2><span class="n">0</span><span class="cs">'+win+(cap.left>0?'・剩 '+dur(cap.left):'')+(done.length?'・已完成 '+done.length+pendN(done):'')+'</span></summary>'+(done.length?'<div class="list in">'+done.map(function(e){return card(e,c.k,day,true)}).join('')+'</div>':'')+'</details>'); return; } /* v3.66 規格【三】第 2 條 (7)：沒有待辦的時段點開後，已完成照現在時段的單行清單，不橫排 */
    var pct=cap.avail?Math.min(100,cap.booked/cap.avail*100):100;
    shown.push('<section class="col col-'+c.k+(counts?'':' soft')+(slotShut(day,c.k)?' shut':'')+'" data-drop="'+c.k+'"><header data-slot="'+c.k+'" title="可用 '+dur(cap.avail)+'，已排 '+dur(cap.booked)+(counts?'':'，不計工時')+'"><span class="car"></span><h2>'+c.t+'</h2><span class="n">'+open.length+'</span><span class="cs">'+win+'・<b class="cl'+(cap.left<0?' neg':'')+'">'+(cap.left<0?'超排 ':'剩 ')+dur(Math.abs(cap.left))+'</b>'+(function(){ var cv=(day.cc?day.cc.viol:[]).filter(function(v){return v.s<c.w[1]&&v.e>c.w[0]}); return cv.length?'・'+violTxt(cv):''; })()+'</span>'
      +'<i class="cbar cb1'+(cap.left<0?' neg':'')+'"><i style="width:'+pct+'%"></i></i></header><div class="list">'
      +(SG?(function(){ var it=SG.by[c.k]||[], nc=open.filter(function(e){return e.noCount&&!e.keepCount&&!e.freeRem}).sort(function(a,b){return a.s-b.s});
          return (nc.length?'<p class="gnc">不佔時間：'+nc.map(function(e){return hm(e.s)+' '+esc(dsum(e))}).join('、')+'</p>':'')+(it.length?(SG.ls[c.k]?slotList(it,SG.nc[c.k]):gridHtml(it,c.w[0],c.w[1],SG.nc[c.k]||1,{slot:true})):''); })()
        :open.map(function(e){return card(e,c.k,day)}).join(''))
      +(done.length?'<details class="done"><summary>已完成 '+done.length+pendN(done)+'</summary><div class="list in">'+done.map(function(e){return card(e,c.k,day,true)}).join('')+'</div></details>':'')
      +'</div></section>'); });
  var colsIn='<div class="cols n'+Math.max(1,shown.length)+(SG?' gcols':'')+'">'+shown.join('')+'</div>'; if(GB===2&&sSel)colsIn='<div class="gwrap has-side slotw"><div class="gmain">'+colsIn+'</div><div class="gside sside">'+slotPanel(day,sSel)+'</div></div>'; /* 900px 以上面板在右側 380px；v3.74：620–900px 改由 slotList 在該列正下方展開 */
  var cols=(folds.length?'<div class="folds">'+folds.join('')+'</div>':'')+colsIn; var stripOut=strip; if(GB===2&&stSel)stripOut='<div class="gwrap has-side slotw"><div class="gmain">'+strip+'</div><div class="gside sside">'+slotPanel(day,stSel)+'</div></div>'; /* v2.50｜v3.74：620–900px 待安排改由 stripRow 在該列正下方展開 */
  smLock=!!((pre&&pre.date===day.date)||(asking&&askDay===day.date)||(plan&&plan.date===day.date&&!plan.written));
  var lk=function(h){ return smLock?'<div class="smlock" inert>'+h+'</div>':h; };
  var isTd=day.date===model.today, dtIn=!smLock&&(dtOpen||!!PSEL); /* v3.23 規格【三】第 4 條：看今天時容量列放進當天設定面板 */
  if(smLock)dtOpen=false; dtLockBtn();
  $('app').innerHTML=(stale?'<div class="warn">資料日期是 '+esc(state.today)+'，不是今天；請按「重新讀取」。</div>':'')+(smLock?(dtIn?'':cpHtml())+pendNote(day)+preHtml(day)+planHtml(day)+'<p class="smnote">規劃中，下方暫停操作；按「寫入日曆」或再按一次「規劃排程」後恢復。</p>'+lk(tabs+capBar(day,true)+stripOut+cols)
    :(dtPanel(day)+tabs+midTop(day)+hubHtml(day,stripOut,sOpen,sDone,sCnt)+(isTd?'':capBar(day,true))+(dtIn?'':cpHtml()+lvHtml())+(isTd?'':pendNote(day))+preHtml(day)+planHtml(day)+cols)); planH(); /* v3.32 規格【十三】第 13 條：規劃中題目頁與排法接在頁首下面，反灰的日期頁籤、容量列（不帶當天設定）、待安排與時段放在下方 */
  chipify(); daysStick();
  try{ var bdt=$('btn-dt'), bdg=$('dt-bd'), nb=isTd?0:dtTodo(day).length; if(bdt)bdt.setAttribute('aria-expanded',dtIn?'true':'false'); var bak=$('btn-ask'); if(bak)bak.setAttribute('aria-expanded',(pre||asking||plan)?'true':'false'); /* v3.41 規格【三】第 9 條 */ if(bdg){ bdg.hidden=!nb; bdg.textContent=nb?'•'+nb:''; } }catch(_){}
  var fd=$('find'); if(fd){ fd.classList.toggle('smlock',smLock); if(smLock)fd.setAttribute('inert',''); else fd.removeAttribute('inert'); } renderFind(); /* v1.90 */
  $('stamp').innerHTML='<span class="lg">截至 </span>'+(state.stampTime?(state.stampTime.slice(0,10)===SM.nowTaipei().slice(0,10)?state.stampTime.slice(11):state.stampTime+'（台北）'):'—');
  var ft=state.fullTime||''; $('stamp').title=(ft&&ft!==state.stampTime)?LBL.company+'、'+LBL.family+'、假日與星星提醒讀於 '+(ft.slice(0,10)===SM.nowTaipei().slice(0,10)?ft.slice(11):ft):''; /* v2.13：切回分頁只重讀可寫日曆，其餘日曆的讀取時間放在提示 */
  $('undo').hidden=!undo; if(undo)$('undo').innerHTML='復原<span class="lg">上一步（'+undo.length+' 筆）</span>'; /* 寬 620px 以下只寫「復原」（規格【三】第 9 條） */
  lock(busy||writing);
}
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

/* ---- 事件繫結 ---- */
document.addEventListener('click',function(ev){ var t=ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.dataset.c2&&t.dataset.arm&&Date.now()-(+t.dataset.armAt||0)<500)return; /* v3.47 規格【三】第 4 條 (b)：第二下距第一下不到 0.5 秒不算，快點兩下不會直接寫入 */
  if(t.dataset.c2&&!t.dataset.arm){ t.dataset.arm='1'; t.dataset.armAt=String(Date.now()); var c2o=t.innerHTML, c2n=document.createElement('span'); t.innerHTML='再按一次確認'; t.classList.add('armed'); c2n.className='c2n'; c2n.textContent='→ '+t.dataset.c2; t.insertAdjacentElement('afterend',c2n); setTimeout(function(){ if(c2n.parentNode)c2n.parentNode.removeChild(c2n); if(t.isConnected&&t.dataset.arm){ delete t.dataset.arm; t.innerHTML=c2o; t.classList.remove('armed'); } },4000); return; } /* 按鈕字縮短、結果放在按鈕後面，第二下不會因按鈕變寬換行而按空 */ /* v2.71 輕量確認：4 秒內再按一次才寫 */
  if(t.dataset.lvopen)return cpOpenLv('new');
  if(t.dataset.fullfill)return cpOpenLv('fillall');
  if(t.dataset.lvdel){ var xe=EVX[t.dataset.lvdel]; if(!xe||!xe.canDelete)return; preKeep(); var kp={}; nuForks(xe.date).forEach(function(f){ if(!nuForkHit(f,xe))kp[f.id]=1; }); CP={kind:'lvx',date:xe.date,id:xe.id,keep:kp}; return cpShow(); } /* v3.05 H6：只預設勾時段對得上的那張，其他不勾 */
  if(t.dataset.loopen){ var lom=+(($('lo-m')||{}).value||0); CP={kind:'lo',date:view.day.date,n:lom}; return cpShow(); }
  if(t.dataset.otsw){ CP={kind:'ots',date:view.day.date,nu:t.dataset.otsw==='nu'}; return cpShow(); } /* v3.27 午休加班切換路線 */
  if(t.dataset.eoopen){ var eom=+(($('eo-m')||{}).value||0); CP={kind:'eo',date:view.day.date,n:eom}; return cpShow(); } /* v3.27 晚上加班 */
  if(t.dataset.otb){ OTB=(OTB&&OTB.date===t.dataset.otb)?null:{date:t.dataset.otb,k:''}; return render(); } /* v3.27 補記：選日子，再按一次收起 */
  if(t.dataset.otk){ if(OTB)OTB.k=t.dataset.otk; return render(); }
  if(t.dataset.obopen){ if(!OTB||!OTB.k)return; var obm=+(($('ob-m')||{}).value||0); CP={kind:OTB.k,date:OTB.date,n:obm}; return cpShow(); }
  if(t.dataset.eaopen){ var eam=+(($('ea-m')||{}).value||0); CP={kind:'ea',date:view.day.date,n:eam}; return cpShow(); }
  if(t.dataset.cpgo)return cpGo();
  if(t.dataset.cpx){ CP=null; return render(); }
  if(t.dataset.psok){ var ps=PSEL; PSEL=null; if(!ps)return render(); if(ps.k==='ws')return wsSet(ps.date,ps.v); if(ps.k==='sleep')return setSleep(ps.date,ps.v); return setWake(ps.date,ps.v); }
  if(t.dataset.psx){ PSEL=null; return render(); }
  if(t.dataset.same){ var sp=t.dataset.same.split('|'), fe=EVX[sp[0]]||FX[sp[0]], pe=EVX[sp[1]]||FX[sp[1]]; if(!fe||!pe||!sameCands(fe).some(function(x){return x.id===pe.id})){ hint('這兩筆已無法標成同一件；請按「重新讀取」'); return; } return commit([{type:'samemark',calId:FAM_ID,id:fe.id,ev:fe,peer:pe.id,peerTitle:pe.title}],'視為同一件：'+fe.title+'＋'+pe.title+' '+md(fe.date)); } /* v3.09 */
  if(t.dataset.sameoff){ var fo=EVX[t.dataset.sameoff]||FX[t.dataset.sameoff]; if(!fo||!fo.sameId){ hint('這筆已沒有同一件標記；請按「重新讀取」'); return; } return commit([{type:'sameunmark',calId:FAM_ID,id:fo.id,ev:fo}],'取消同一件：'+fo.title+' '+md(fo.date)); }
  if(t.dataset.lv){ var le0=EVX[t.dataset.lv]||FX[t.dataset.lv]; if(le0&&canLv(le0)){ LVP={kind:'mark',e:le0,why:''}; lvShow(); } return; }
  if(t.dataset.lvrec){ LVP={kind:'rec',rec:t.dataset.lvrec,date:view.day.date,why:''}; lvShow(); return; }
  if(t.dataset.lvgo)return lvGo();
  if(t.dataset.lvcancel){ LVP=null; return render(); }
  if(t.dataset.lvx)return lvCancel(t.dataset.lvx);
  if(t.dataset.xp){ var id=t.dataset.xp, art=t.closest('.card'); xp[id]=!xp[id]; if(art&&EVX[id]){ art.outerHTML=card(EVX[id],art.dataset.col,view.day); lock(busy||writing); var nb=document.querySelector('.card[data-id="'+id+'"] [data-xp]'); if(nb)nb.focus(); } syncXpAll(); return; }
  if(t.dataset.sf){ sf=t.dataset.sf; return render(); }
  if(t.dataset.sc){ sc=t.dataset.sc; return render(); }
  if(t.dataset.stmore){ stripAll[view.day.date]=true; return render(); } /* v2.50：待安排「再顯示 N 件」 */
  if(t.id==='stamp'){ stOpen=!stOpen; stQuiet(); return; }
  if(t.id==='btn-rescan')return scan(); if(t.id==='undo')return doUndo(); if(t.id==='tundo'){ var tt=$('toast'); if(tt)tt.hidden=true; return doUndo(); } if(t.id==='btn-ask'){ if(pre||plan)return planFold(); if(PREK&&PREK.today===model.today){ /* v3.33：有收起的題目頁就一律還原，不看這台存著的排法 */ pre=PREK.pre; sel=PREK.sel; PREK=null; render(); window.scrollTo(0,0); return; } PREK=null; var ap=askClaude(false); if(ap&&ap.catch)ap.catch(askFail); return; }
  if(t.dataset.day!=null){ sel=+t.dataset.day; sf='all'; sc='all'; return render(); } /* 換天、重讀日曆都回到「全部」，不記住篩選 */
  if(t.dataset.mv)return moveWithin(t.dataset.id,+t.dataset.mv);
  if(t.dataset.to){ TO_LBL=t.dataset.ppl||''; return moveTo(t.dataset.id,t.dataset.to); } /* v3.78：按的是「拿掉時間」時，訊息照按鈕字寫 */
  if(t.dataset.del)return delMark(t.dataset.del);
  if(t.dataset.endp){ var pe=EVX[t.dataset.endp]; if(!pe)return; return commit([{type:'endpatch',calId:pe.calId,id:pe.id,ev:pe}],'結束：'+pe.title); } /* v2.23；v3.89 改名「結束」 */
  if(t.dataset.hold1){ if(!t.dataset.arm){ t.dataset.arm='1'; var ho=t.textContent; t.textContent='再按一次確認'; setTimeout(function(){ if(t.isConnected){ delete t.dataset.arm; t.textContent=ho; } },4000); return; } var he=EVX[t.dataset.hold1]; if(!he||!holdCan(he))return; HOLDF={id:he.id,who:'',why:'',ch:SM.addDays(model.today,3)}; render(); var hi=document.querySelector('input[data-holdf="who"]'); if(hi)try{ hi.focus({preventScroll:true}); }catch(_){} return; } /* v3.85 規格【十八】第 12 條：標為等候，4 秒內按兩次才展開三格 */
  if(t.dataset.holdx){ HOLDF=null; return render(); }
  if(t.dataset.holdgo){ var hg=EVX[t.dataset.holdgo], hf=HOLDF; if(!hg||!hf||hf.id!==hg.id)return render(); var hw=String(hf.who||'').trim(); if(!hw){ hint('先寫等誰（對象必填）'); var hw0=document.querySelector('input[data-holdf="who"]'); if(hw0)try{ hw0.focus(); }catch(_){} return; } var hc=/^\d{4}-\d{2}-\d{2}$/.test(hf.ch||'')?SM.md(hf.ch):''; return commit([{type:'holdset',calId:hg.calId,id:hg.id,ev:hg,who:hw,why:String(hf.why||'').trim(),chMd:hc}],'標為等候：'+hg.title).then(function(r){ if(r&&!r.err){ holdAtSet(hg.id,model.today); if(HOLDF&&HOLDF.id===hg.id)HOLDF=null; render(); } }); }
  if(t.dataset.holdok){ var hk=EVX[t.dataset.holdok]; if(!hk||!hk.hold)return; var hto=hk.movable?model.today:null; return commit([{type:'holddone',calId:hk.calId,id:hk.id,ev:hk,to:hto}],'等到了：'+hk.title+(hto?'（改到今天的待安排，不算延期）':'（這件不能改期，只拿掉等候行）')); } /* v3.85：同一批刪等候行、改到今天、寫調整行；可復原 */
  if(t.dataset.holdch){ var hq=EVX[t.dataset.holdch]; if(!hq)return; HOLDC={id:hq.id,v:SM.addDays(model.today,3)}; return render(); }
  if(t.dataset.holdcx){ HOLDC=null; return render(); }
  if(t.dataset.holdcgo){ var hz=EVX[t.dataset.holdcgo], hcv=(HOLDC&&HOLDC.id===t.dataset.holdcgo)?HOLDC.v:null; if(!hz||!hz.hold||hcv==null)return render(); var hcm=/^\d{4}-\d{2}-\d{2}$/.test(hcv)?SM.md(hcv):''; if(hcm===(hz.hold.chMd||'')){ HOLDC=null; hint('追蹤日沒有改動'); return render(); } return commit([{type:'holdchase',calId:hz.calId,id:hz.id,ev:hz,chMd:hcm}],(hcm?'改追蹤日到 '+hcm+'：':'取消追蹤日：')+hz.title).then(function(r){ if(r&&!r.err){ HOLDC=null; render(); } }); } /* v3.85：只改「追 MM/DD」，不寫調整行、不算延期 */
  if(t.dataset.fixd1){ if(!t.dataset.arm){ t.dataset.arm='1'; var o=t.textContent; t.textContent='再按一次確認固定'; setTimeout(function(){ if(t.isConnected){ delete t.dataset.arm; t.textContent=o; } },4000); return; } var fe1=EVX[t.dataset.fixd1]; if(!fe1)return; return commit([{type:'fixdate',calId:fe1.calId,id:fe1.id,ev:fe1}],'固定日期：'+fe1.summary); } /* v2.68 */
  if(t.dataset.fixd||t.dataset.unfixd){ var fe=EVX[t.dataset.fixd||t.dataset.unfixd]; if(!fe)return; return commit([{type:t.dataset.fixd?'fixdate':'unfixdate',calId:fe.calId,id:fe.id,ev:fe}],(t.dataset.fixd?'固定日期：':'取消固定：')+fe.summary); }
  if(t.dataset.apply)return applyPlan();
  if(t.dataset.tdapply)return applyToday();
  if(t.dataset.rest&&plan){ plan.restOpen=true; return render(); }
  if(t.dataset.restx&&plan){ plan.restOpen=false; if(plan.todayDone){ plan.restDone=true; plan.finished=true; } pcSave(plan); return render(); }
  if(t.dataset.addmore!=null&&plan){ addMore[t.dataset.addmore]=1; return render(); }
  if(t.dataset.rpick&&plan){ plan.rsel=plan.rsel||{}; plan.rsel[t.dataset.rpick]=t.dataset.v; pcSave(plan); var rid=t.dataset.rpick; render(); [].forEach.call(document.querySelectorAll('.rmx-r[data-rid]'),function(x){ if(x.dataset.rid===rid){ x.classList.add('flash'); setTimeout(function(){x.classList.remove('flash')},1100); } }); return; } /* v2.10 第 9 條 (8)：留在原位閃一下 */
  if(t.dataset.leave&&plan){ var lv=plan.leave; plan.leave=null; if(t.dataset.leave==='re'){ try{ sendR2(null); }catch(x){ askFail(x); } return; } if(t.dataset.leave==='drop'&&lv){ (plan.tday||[]).forEach(function(x){delete x.req}); plan.adds={}; plan.noteEd={}; plan.tnote=plan.tnoteSent||''; return goStep(lv); } pcSave(plan); return render(); }
  if(t.dataset.step&&plan&&plan.tday)return goStep(+t.dataset.step);
  if(t.dataset.resume){ var rs=askClaude(false); if(rs&&rs.catch)rs.catch(askFail); return; }
  if(t.dataset.restgo)return applyRest();
  if(t.dataset.restback){ var rb=restBack(); if(rb&&rb.catch)rb.catch(askFail); return; }
  if(t.dataset.tdclr&&plan){ (plan.tday||[]).forEach(function(x){delete x.req}); plan.adds={}; plan.noteEd={}; plan.tnote=plan.tnoteSent||''; pcSave(plan); return render(); }

  if(t.dataset.tdre&&plan){ try{ sendR2(null); }catch(x){ askFail(x); } return; }
  if(t.dataset.stog){ if(view&&view.day&&view.day.date!==model.today){ stripOther=!stripOther; return render(); } setStrip(!stripOpen); return render(); }
  if(t.dataset.replan){ if(asking){ var ar=askClaude(true); return; } plan=null; var rp=askClaude(true); if(rp&&rp.catch)rp.catch(askFail); return; }
  if(t.dataset.dgo)return preGo(t.dataset.dgo==='skip');
  if(t.dataset.dpick&&pre){ if(t.dataset.dpick==='tmr'){ var t1=tmrDay(); if(!t1)return; pre.tmr=pre.date; pre.date=t1.date; pre.mode='full'; pre.a=dirLoad(t1.date); parApply(pre.a); /* v3.05 M14：規劃明天也沿用上一次的允許並行 */ pre.prev=null; pre.step='q'; sel=1; sf='all'; sc='all'; return render(); } /* v2.58 規劃明天：切到明天的頁籤、用規劃今天的題目（明天已排好的不重排） */ pre.step='q'; return render(); }
  if(t.dataset.rv&&pre){ pre.step='rv'; return render(); }
  if(t.dataset.dback&&pre){ var nb=$('dq-note'); if(nb)pre.a.note=nb.value; pre.step='pick'; if(pre.tmr){ pre.date=pre.tmr; delete pre.tmr; sel=0; if(model.days[0])preDay(model.days[0]); } return render(); }
  if(t.dataset.dclr){ return preClear(); } /* v3.32：題目頁「清空資料」 */
  if(t.dataset.pall!=null){ if(plan)plan.items.forEach(function(p,i){ var ki=p.opts.map(function(o){return o.act}).lastIndexOf('keep'); if(t.dataset.pall==='1'){ if((p.opts[p.def]||{}).act!=='keep'&&!p.on)p.pick=p.def; } else p.pick=ki; p.on=(p.opts[p.pick]||{}).act!=='keep'; syncPi(i); }); return; } /* v1.35：全部採用建議＝沒選的改選建議；全不選＝回到先不動 */
  if(t.dataset.lvq)return lvClick(t);
  if(t.dataset.nufill){ var nm2=String(t.dataset.nufill||'').split('-'); return cpOpenLv('fill',+nm2[0],+nm2[1]); } /* v2.71 補建先跳面板 */
  if(t.dataset.lunchot)return addLunchOT();
  /* v2.71：當天設定的提前下班改用 data-eaopen，卡片「提前到今天（待安排）」的 data-early 交給下方處理（原本在這裡被當成提前下班） */
  if(t.dataset.fullleave)return addFullLeave();
  if(t.dataset.makeup){ var mkd=view.day; if(!mkd)return; preKeep(); CP={kind:'mk',date:mkd.date}; return cpShow(); } /* v3.47 規格【三】第 4 條 (a)：補班改確認面板 */
  if(t.dataset.nochurch)return addNoChurch();
  if(t.dataset.noop)return addNoOp();
  if(t.dataset.tgo)return setTime(t.dataset.tgo);
  if(t.dataset.remfill){ var dy=model.days[sel], nl=noRem(dy); if(nl.length)commit(nl.map(function(e){return {type:'rem',calId:e.calId,id:e.id,ev:e,rem:SM.REM_DEFAULT}}),'補上提醒 '+nl.length+' 件（開始前 5 分）'); return; }
  if(t.dataset.early){ var ee=EVX[t.dataset.early], dd=model.days[sel]; if(ee)commit([{type:'time',calId:ee.calId,id:ee.id,ev:ee,to:{allday:true,date:dd.date}}],'提前到 '+md(dd.date)+'（待安排）'); return; }
  if(t.dataset.ppall)return applyPp();
  if(t.dataset.pp)return applyPp(t.dataset.pp,t.dataset.ppl);
  if(t.dataset.go){ var inp=$('d-'+t.dataset.go); if(inp&&inp.value)moveDate(t.dataset.go,inp.value); else hint('先按「選日期…」選一天'); }
});
document.addEventListener('change',function(ev){ var t=ev.target; if(t.dataset&&t.dataset.add!=null&&plan){ plan.adds=plan.adds||{}; if(t.checked)plan.adds[t.dataset.add]=1; else delete plan.adds[t.dataset.add]; if(plan.addOpen==null)plan.addOpen=true; pcSave(plan); render(); return; } if(t.dataset&&t.dataset.dreq&&pre){ pre.req[t.dataset.dreq]=t.value; return; } if(t.dataset&&t.dataset.dmode&&pre){ pre.mode=t.dataset.dmode; render(); return; } if(t.dataset&&t.dataset.rsel!=null&&plan){ plan.rsel=plan.rsel||{}; plan.rsel[t.dataset.rsel]=t.value; pcSave(plan); render(); return; } if(t.dataset&&t.dataset.tdq!=null&&plan&&plan.tday){ var tq=plan.tday[+t.dataset.tdq], v=t.value; if(tq&&v){ if(v==='clear')delete tq.req; else if(v.indexOf('slot:')===0)tq.req={kind:'slot',slot:v.slice(5)}; else if(v.indexOf('move:')===0)tq.req={kind:'move',date:v.slice(5)}; else tq.req={kind:v}; var nt2=$('td-note'); if(nt2)plan.tnote=nt2.value; pcSave(plan); render(); } return; }
  if(t.dataset.lvs){ var fe2=EVX[t.dataset.lvs]; if(!fe2){ render(); return; } return commit([{type:t.checked?'lvsent':'lvunsent',calId:fe2.calId,id:fe2.id,ev:fe2}],t.checked?'請假訊息已送出：'+fe2.title:'取消已送出：'+fe2.title); } /* v1.97 */
  if(t.dataset.stk){ var se=EVX[t.dataset.stk]; if(!se){ render(); return; } return commit([{type:t.checked?'selftick':'selfuntick',calId:se.calId,id:se.id,ev:se}],t.checked?'標記完成（寫回日曆）':'取消完成標記'); }
  if(t.dataset.ign){ var gid=t.dataset.ign, ge=EVX[gid]; if(t.checked)ign[gid]={d:ge?ge.date:SM.nowTaipei().slice(0,10),c:0}; else delete ign[gid]; saveIgn(); render(); note('<span class="ok">'+(t.checked?'已忽略':'已取消忽略')+'</span><span>'+esc(ge?ge.summary:'')+'｜只記在這台裝置，日曆未更動'+(t.checked&&ge&&!ge.allday?'；預設不計時間，要計入請在卡片上修改':'')+'</span>'); return; }   if(t.dataset.igc){ var cid=t.dataset.igc, ce=EVX[cid]; if(ign[cid]){ ign[cid].c=t.value==='1'?1:0; saveIgn(); } render(); note('<span class="ok">'+(t.value==='1'?'這段時間計入':'這段時間不計')+'</span><span>'+esc(ce?ce.summary:'')+'</span>'); return; }   if(t.dataset.ld){ var lid=t.dataset.ld, le=EVX[lid]; if(t.checked)ldone[lid]=le?le.date:SM.nowTaipei().slice(0,10); else delete ldone[lid]; saveLd(); render(); note('<span class="ok">'+(t.checked?'已在本機標記完成':'已取消本機標記')+'</span><span>'+esc(le?le.summary:'')+'｜只記在這台裝置，日曆未更動</span>'); return; }
  if(t.classList.contains('tk'))return tick(t.dataset.tick,t.checked);
  if(t.dataset.mvall!=null){ var mvv=t.value, mvk={p:'place',s:'stack',d:'move'}[mvv.charAt(0)], mvc=t.closest('.card'), mvs=null; t.value=''; if(!mvk||mvv.charAt(1)!==':'||!mvc)return; [].some.call(mvc.querySelectorAll('.mvh select'),function(x){ if(x.dataset[mvk]===t.dataset.mvall){ mvs=x; return true; } return false; }); if(!mvs){ render(); return; } mvs.value=mvv.slice(2); mvs.dispatchEvent(new Event('change',{bubbles:true})); return; } /* v3.76：「移到…」轉給藏著的原選單，走原本的處理 */
  if(t.dataset.impset){ var ie=EVX[t.dataset.impset]; if(!ie)return; return commit([{type:'imp',calId:ie.calId,id:ie.id,ev:ie,imp:t.value}],'重要度：'+(t.value||'照規則')); }
  if(t.dataset.est)return setEstimate(t.dataset.est,t.value);
  if(t.dataset.tdur){ var tde=EVX[t.dataset.tdur], tdh=parseInt(t.value,10)/60; if(tde&&tde.allday&&!tde.holiday&&(tde.span||1)===1&&!tde.isLeave&&tde.movable&&!tde.finished&&SM.EST_OPTS.indexOf(tdh)>=0&&tde.est!==tdh)return setEstimate(t.dataset.tdur,String(tdh)); return; } /* v3.78：全天事件改「長度」＝改預計工時，當場寫入（同原本的預計選單）；定時事件照舊等按「改時間」 */
  if(t.dataset.stack){ var sv=t.value; t.value=''; if(sv)stackOn(t.dataset.stack,sv); return; } /* v2.23 */
  if(t.dataset.place){ if(t.value)moveTo(t.dataset.place,t.value); return; }
  if(t.dataset.pk!=null){ planPick(+t.dataset.pk,+t.value); return; }
  if(t.dataset.pon!=null){ planOn(+t.dataset.pon,t.checked); return; }
  if(t.dataset.dq){ if(!pre)return; var q=t.dataset.dq; if(q.indexOf('s_')===0)pre.a.slot[q.slice(2)]=t.value; else pre.a[q]=t.value; return; }
  if(t.id==='dq-note'){ if(pre)pre.a.note=t.value.trim(); return; }
  if(t.dataset.dparg){ if(!pre)return; var pgv=Math.max(1,Math.min(3,parseInt(t.value,10)||1)); if(pre.a.parW==null||pre.a.parO==null)parApply(pre.a); pre.a[t.dataset.dparg]=pgv; pre.a.par=pre.a.parW>1||pre.a.parO>1; parKeep2(pre.a.parW,pre.a.parO); return; } /* v2.23｜v3.34：「接下來」版本也寫 pre.a（題目頁與送出只讀 pre.a） */
  if(t.dataset.dfo!=null){ if(!pre)return; pre.a.fonly=t.checked; return; } /* v3.86 規格 v4.28【十三】第 3 條 (3)：只排這些專案 */
  if(t.dataset.df!=null){ if(!pre)return; var f=pre.a.focus, k2=t.dataset.df, ix=f.indexOf(k2); if(t.checked&&ix<0)f.push(k2); if(!t.checked&&ix>=0)f.splice(ix,1); return; }
  if(t.dataset.dskip!=null){ if(!pre)return; var skO=pre.a.skip; if(t.checked)skO[t.dataset.dskip]=1; else delete skO[t.dataset.dskip]; var li=t.closest('li'); if(li)li.classList.toggle('sk',t.checked); return; }
  if(t.id==='bufsel'){ bufSet(view.day.date,+t.value); return render(); } /* v2.58 */
  if(t.id==='nwcap'){ nwSet(view.day.date,+t.value); return render(); } /* v2.07 */
  if(t.dataset&&t.dataset.cproute){ if(CP){ CP.route=t.dataset.cproute; render(); } return; } /* v3.27 午休加班路線二選一 */
  if(t.id==='slpsel'){ var sd=view.day.date, sv2=+t.value; if(sv2===view.day.opt.sleep){ PSEL=null; return render(); } if(!alarmFor(SM.addDays(sd,1)).length){ PSEL=null; setSleep(sd,sv2); return; } PSEL={k:'sleep',date:sd,v:sv2}; return render(); } /* v3.27：前一晚有設鬧鐘提醒要動時才照 (c) 選後確定 */
  if(t.id==='wake'){ var wd=view.day.date, wv2=+t.value; if(wv2===view.day.opt.wake){ PSEL=null; return render(); } if(!wakeOps(wd,wv2).length){ PSEL=null; setWake(wd,wv2); return; } PSEL={k:'wake',date:wd,v:wv2}; dtOpen=true; return render(); } /* v2.71：會寫日曆時先確認 */
  if(t.dataset&&t.dataset.wssel){ var sd=t.dataset.wssel, sv2=+t.value; PSEL=(sv2===SM.wsOf(sd))?null:{k:'ws',date:sd,v:sv2}; if(PSEL)dtOpen=true; return render(); } /* v2.71：選後按確定才寫 */
  if(t.dataset&&t.dataset.cppre&&CP){ CP.pre=t.dataset.cppre; var dy2=cpDay(); if(dy2&&CP.pre!=='cu'&&CP.pre!=='all'){ var pr2=lvPreset(dy2,CP.pre); CP.s=pr2[0]; CP.e=pr2[1]; } var w2=$('cp-why'); if(w2)CP.why=w2.value; return render(); }
  if(t.dataset&&(t.dataset.cps||t.dataset.cpe)&&CP){ if(t.dataset.cps)CP.s=+t.value; else CP.e=+t.value; var dy3=cpDay(); if(dy3){ var am=lvPreset(dy3,'am'), pm=lvPreset(dy3,'pm'); CP.pre=(CP.s===am[0]&&CP.e===am[1])?'am':(CP.s===pm[0]&&CP.e===pm[1])?'pm':'cu'; } var w3=$('cp-why'); if(w3)CP.why=w3.value; return render(); }
  if(t.dataset&&t.dataset.cplvr&&CP){ CP.rec=t.dataset.cplvr==='pre'; var w5=$('cp-why'); if(w5)CP.why=w5.value; return render(); } /* v3.46 請假：要申請或已申請 */
  if(t.dataset&&t.dataset.cptype&&CP){ CP.type=t.value; var w4=$('cp-why'); if(w4)CP.why=w4.value; return render(); }
  if(t.dataset&&t.dataset.cpfk&&CP){ CP.keep=CP.keep||{}; if(t.checked)delete CP.keep[t.dataset.cpfk]; else CP.keep[t.dataset.cpfk]=1; return render(); }
  if(t.dataset.move!=null){ var id=t.dataset.move, v=t.value; if(/^nw:/.test(v)){ t.value=''; moveToDay(id,v.slice(3)); return; } if(v==='custom'){ var c=t.closest('.acts, .cx-g')||t.parentNode; /* v2.68：v2.72 版面後選單在 .cx-g，原本找 .acts 為 null 而中斷 */ if(!c.querySelector('.cust')){ c.insertAdjacentHTML('beforeend','<span class="cust"><input type="hidden" id="d-'+esc(id)+'"><button type="button" class="mini dp-btn" data-w data-dp="d-'+esc(id)+'" aria-label="自訂日期">選日期…</button><button type="button" class="mini" data-w data-go="'+esc(id)+'">移過去</button></span>'); } t.value=''; var db=c.querySelector('.cust [data-dp]'); if(db)setTimeout(function(){ db.click(); },0); /* v3.15：日期框改頁內小月曆（規格【三】第 17 條），選了「自訂日期…」直接打開 */ return; } if(v)moveDate(id,v); }
});
/* v1.27：點建議卡片空白處＝切換採用（框、選項、連結照常） */
document.addEventListener('click',function(ev){ var pi=ev.target.closest&&ev.target.closest('.pi[data-pi]'); if(!pi||!plan)return; if(ev.target.closest('label,input,button,a,select,textarea'))return; var i=+pi.dataset.pi, p=plan.items[i]; if(!p)return; var ki=p.opts.map(function(o){return o.act}).lastIndexOf('keep'); if(p.on){ planPick(i,ki); return; } if((p.opts[p.def]||{}).act==='keep'){ hint('這件沒有 Claude 建議，點選項即採用'); return; } planPick(i,p.def); });
/* 桌面拖曳；手機用「排到…」與上移下移。全天未排是上方橫列，往下拖到時段欄就排上時間 */
document.addEventListener('dragstart',function(ev){ var c=ev.target.closest&&ev.target.closest('.card[draggable],.gb.sb[draggable],.sl-row[draggable]'); if(!c||busy||writing)return; drag=c.dataset.id; c.classList.add('dragging'); var inPanel=!!c.closest('.spanel'); setTimeout(function(){ if(drag){ document.body.classList.add('is-drag'); markDrops(drag); if(SSEL){ SSEL=null; sPend=true; if(!inPanel){ document.querySelectorAll('.spanel').forEach(function(x){x.hidden=true}); var w=document.querySelector('.gwrap.slotw'); if(w)w.classList.remove('has-side'); } } } },0); /* v2.27 規格【十五】第 5 條：開始拖曳時關閉詳細面板（從面板內拖的，放下後才重畫） */ /* v1.39：延後切版面，避免 Chrome 在 dragstart 改版面時直接取消拖曳 */ try{ev.dataTransfer.setData('text/plain',drag);ev.dataTransfer.effectAllowed='move'}catch(x){} });
document.addEventListener('dragend',function(){ drag=null; document.body.classList.remove('is-drag'); document.querySelectorAll('.dragging,.over-drop,.fit,.nofit,.ins').forEach(function(x){x.classList.remove('dragging','over-drop','fit','nofit','ins')}); if(sPend){ sPend=false; if(!writing&&!busy)render(); } });
/* v1.40：拖曳時把可以放的地方亮起來（虛線＋底色），時段排不下的標紅；上方日期頁籤＝改到那天的待安排 */
function needMin(e){ return Math.round(e.allday||e.overdue||e.stale?(e.est!=null?e.est:SM.EST_GUESS)*60:e.dur); }
function markDrops(id){ var e=EVX[id], day=model.days[sel]; if(!e||!day)return; var cur=(e.allday||e.overdue||e.stale)?'all':SM.column(e,day.work,day.church);
  document.querySelectorAll('[data-drop]').forEach(function(z){ var k=z.dataset.drop, ok;
    if(k==='all')ok=!(e.allday&&!e.overdue);
    else if(k===cur)ok=true;
    else { var sl=SM.slotOf(k,day.work,day.opt); ok=!!sl&&SM.slotCap(day.events,sl,day.date,model.today,nowMin()).left>=needMin(e); }
    z.classList.add(ok?'fit':'nofit'); });
  document.querySelectorAll('.day[data-day]').forEach(function(b){ var d=model.days[+b.dataset.day]; b.classList.add(d&&!(d.date===e.date&&e.allday&&!e.overdue)?'fit':'nofit'); }); }
function moveToDay(id,date){ var e=EVX[id]; if(!e||!e.movable||e.finished)return; if(e.allday&&!e.overdue&&e.date===date){ hint('這件已經在 '+md(date)+' 的待安排'); return; }
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:date}}],'改到 '+md(date)+' 週'+SM.wdName(date)+' 的待安排'); }
document.addEventListener('dragover',function(ev){ var z=ev.target.closest&&(ev.target.closest('[data-drop]')||ev.target.closest('.day[data-day]')); if(!z||!drag)return; ev.preventDefault(); var ic=ev.target.closest('.col .card,.col .gb.sb,.col .sl-row'); document.querySelectorAll('.card.ins,.gb.sb.ins,.sl-row.ins').forEach(function(x){ if(x!==ic)x.classList.remove('ins'); }); if(ic&&ic.dataset.id!==drag)ic.classList.add('ins'); /* v1.58：插入位置的縫 */ document.querySelectorAll('.over-drop').forEach(function(x){if(x!==z)x.classList.remove('over-drop')}); z.classList.add('over-drop'); });
document.addEventListener('drop',function(ev){ var dt=ev.target.closest&&ev.target.closest('.day[data-day]'); if(dt&&drag){ ev.preventDefault(); var did=drag, dd=model.days[+dt.dataset.day]; drag=null; document.body.classList.remove('is-drag'); document.querySelectorAll('.over-drop,.fit,.nofit').forEach(function(x){x.classList.remove('over-drop','fit','nofit')}); if(dd)moveToDay(did,dd.date); return; }
  var z=ev.target.closest&&ev.target.closest('[data-drop]'); if(!z||!drag)return; ev.preventDefault(); var id=drag, to=z.dataset.drop, e=EVX[id], day=model.days[sel]; drag=null; z.classList.remove('over-drop'); document.body.classList.remove('is-drag');
  var before=ev.target.closest('.card,.gb.sb,.sl-row'); var bid=before&&before.dataset.id!==id?before.dataset.id:null;
  if(to==='all'){ if(!e.allday||e.overdue)moveTo(id,'all'); return; }
  var k=(e.allday||e.overdue||e.stale)?'all':SM.column(e,day.work,day.church);
  if(k===to){ var ids=colOcc(day,to).slice().sort(function(a,b){return a.s-b.s||a.e-b.e}).map(function(x){return x.id}).filter(function(x){return x!==id}); var at=bid?ids.indexOf(bid):-1; if(at<0)at=ids.length; ids.splice(at,0,id); var r=placeOps(day,to,ids,null,false,true); /* v1.58：照放下的位置排，固定行程之後的就排在它之後 */ var sw=SM.slotOf(to,day.work,day.opt).w, newOver=r.ops.some(function(o){ return o.to.e>sw[1]&&!(EVX[o.id].e>sw[1]); }); if(newOver){ fullNote(day,to,e); return; } /* v1.38：重排後有原本沒超出的事被擠出時段結尾，就不寫 */ commit(r.ops,'重排'+slotName(to,day.work),r.over); }
  else moveTo(id,to,bid);
});

/* ---- v1.90 找事件：搜尋框＋第 7–60 天清單。遠期資料打開面板時才讀、只存在這次開頁的記憶體；只供顯示、開連結與「改日期…」（改到 7 天內某天的待安排），不進排程模型 ---- */
var FOPEN={}, FIND={open:false,q:'',fc:'',ft:'',lim:10,far:null,from:'',loading:false,err:'',warn:'',at:'',n:0,tot:0}, FX={}, fOpen={};
function farFrom(){ return SM.addDays(state.today||SM.nowTaipei().slice(0,10),7); }
async function loadFar(){ if(FIND.loading)return; var from=farFrom(), to=SM.addDays(from,54); FIND.loading=true; FIND.fc=''; FIND.ft=''; FIND.lim=10; FIND.err=''; FIND.warn=''; FIND.n=0; FIND.tot=SM.CALS.length; FIND.far=null; findBody();
  try{ var res=await Promise.all(SM.CALS.map(function(c){ return scanCal(c.id,from,to).then(function(r){ FIND.n++; findBody(); return r; },function(e){ FIND.n++; if(c.ro)return {failed:e}; throw e; }); }));
    var far={}, w=[]; SM.CALS.forEach(function(c,i){ var r=res[i]; if(r&&r.failed){ w.push(c.name); far[c.name]=[]; } else far[c.name]=r.map(slim); });
    FIND.far=far; FIND.from=from; FIND.at=SM.nowTaipei().slice(11,16); FIND.warn=w.length?w.join('、')+'日曆讀不到，已略過':''; }
  catch(e){ FIND.err='讀取失敗：'+errText(e)+(fix(e)?'｜'+fix(e):''); }
  FIND.loading=false; findBody(); }
function findable(e){ return !e.skip&&!e.finished&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.isAlarm&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.isStarRem&&!e.isLunchOT&&!e.isEveOT&&!e.lvRec; }
function farEvents(){ if(!FIND.far)return []; var from=FIND.from, raw={}, out=[];
  SM.CALS.forEach(function(c){ (FIND.far[c.name]||[]).forEach(function(ev){ raw[ev.id]={ev:ev,c:c}; }); });
  SM.CALS.forEach(function(c){ (state.events[c.role]||[]).forEach(function(ev){ if(raw[ev.id]||SM.eventDate(ev).date>=from)raw[ev.id]={ev:ev,c:c}; }); }); /* 本頁寫過的以 state 為準：改到 7 天內的就不再列 */
  Object.keys(raw).forEach(function(id){ var x=raw[id], e=SM.parseEvent(x.ev,x.c,false); if(e.date<from||!findable(e))return; out.push(e); });
  var revs=ALL.concat(out).filter(function(r){return r.v2&&!r.v2rem&&r.taskDoc}); out.forEach(function(e){ if(e.v2rem&&!e.fork){ var r=revs.filter(function(x){return x.owner===e.owner})[0]; e.taskDoc=r?r.taskDoc:''; } });
  return out; }
function cmpE(a,b){ return a.date<b.date?-1:a.date>b.date?1:((a.allday?-1:a.s)-(b.allday?-1:b.s))||a.title.localeCompare(b.title); }
function dedupeRec(list){ var seen={}, out=[]; list.slice().sort(cmpE).forEach(function(e){ var r=e.raw&&e.raw.recurringEventId; if(r){ if(seen[r]){ seen[r].recN++; return; } seen[r]=e; } e.recN=1; out.push(e); }); return out; } /* 重複性事件同一系列只列下一次 */
function fMatch(e,terms){ var h=(e.summary+' '+(e.body||'')+' '+(e.owner||'')+' '+(e.project||'')+' '+e.cal).toLowerCase(); return terms.every(function(t){return h.indexOf(t)>=0}); }
/* v2.88 規格【三】第 10 條：任務＝行動提醒取歸屬（②），其餘取標題去掉「✓ 」「開：」「進行中：」與標註後第一個「｜」前；組依最早日期排，組內照日期 */
function fTask(e){ var t=(e.kind==='claude'&&!e.isRev&&!e.fork&&!e.liveEv&&e.owner&&!/^無$/.test(e.owner))?e.owner:dsum(e).replace(/^✓\s*/,'').replace(/^(?:開|進行中)[：:]\s*/,''); return String(t).split(/[｜|]/)[0].trim()||dsum(e); }
function fGroup(list){ var m={}, gs=[]; list.forEach(function(e){ var k=fTask(e); if(!m[k]){ m[k]={key:k,items:[]}; gs.push(m[k]); } m[k].items.push(e); }); return gs; }
function fType(e){ return e.fmtBad?'格式異常':e.liveEv?'進行中':e.isRev?'回訪':e.fork?'開對話':e.kind==='claude'?'提醒':(e.oldRev||e.legacy)?'舊對話事件':'自建行程'; }
var FT_ORD=['格式異常','回訪','開對話','提醒','自建行程','舊對話事件'], FC_ORD=SM.CALS.map(function(c){return c.name});
function findRow(e,near){ FX[e.id]=e;
  var dt=md(e.date)+' '+SM.wdName(e.date), sub=e.project||'', open=!!FOPEN[e.id];
  if(e.recur)sub=(sub?sub+'｜':'')+'重複'; var fw=wtOf(e); if(fw&&fw.k!=='open')sub=(sub?sub+'｜':'')+'等待中'; /* v3.06 規格【三】第 10 條 */
  var act=(e.movable&&!e.finished)?'<select class="mini" data-w data-fmove="'+esc(e.id)+'" aria-label="改到 7 天內哪天的待安排：'+esc(e.title)+'"><option value="">改日期…</option>'+model.days.filter(function(d){return !(e.allday&&!e.overdue&&d.date===e.date)}).map(function(d){ return '<option value="'+d.date+'">'+(d.date===model.today?'今天':md(d.date)+' 週'+SM.wdName(d.date))+(d.work?'｜剩 '+dur(Math.max(0,Math.round(d.left*60))):'｜非工作日')+'</option>'; }).join('')+(function(n){ return n&&!(e.allday&&!e.overdue&&n===e.date)?'<option value="'+n+'">'+nwLabel(n)+'</option>':''; })(nextWeekDay())+'</select>':'<span class="fd-fixed">固定</span>';
  var h='<div class="fd-r'+(open?' open':'')+'" data-fx="'+esc(e.id)+'" title="點一下顯示開對話與日曆連結"><span class="fd-dot '+e.g+'"></span><span class="fd-d'+(e.overdue?' late':'')+'"'+(e.overdue?' title="逾期"':'')+'>'+dt+'</span><span class="fd-ttl">'+(e.allday?'':hm(e.s)+' ')+esc(dsum(e))+(sub?'<span class="fd-p">'+esc(sub)+'</span>':'')+'</span>'+act+'</div>';
  if(open){ var who=e.kind==='claude'&&e.body&&e.body!==e.title?(e.isRev?'對話：':e.fork?'上游：':'歸屬：')+e.body:''; if(/^上游：無$/.test(who))who='';
    h+='<div class="fd-ex">'+evLinks(e).join('')+(who?'<span>'+esc(who)+'</span>':'')+(e.recN>1?'<span>60 天內共 '+e.recN+' 次</span>':'')+(!e.movable&&e.fixedWhy?'<span>不能改日期：'+esc(e.fixedWhy)+'</span>':'')+'</div>'; }
  return h; }
function fSel(kind,base){ var cur=kind==='c'?FIND.fc:FIND.ft, ord=kind==='c'?FC_ORD:FT_ORD, key=kind==='c'?function(e){return e.cal}:fType, other=kind==='c'?function(e){return !FIND.ft||fType(e)===FIND.ft}:function(e){return !FIND.fc||e.cal===FIND.fc};
  var pool=base.filter(other), n={}; pool.forEach(function(e){ var k=key(e); n[k]=(n[k]||0)+1; });
  var ks=ord.filter(function(k){return n[k]||k===cur}), lbl=kind==='c'?'日曆':'類型';
  return '<select data-ff="'+kind+'"'+(cur?' class="on"':'')+' aria-label="依'+lbl+'篩選"><option value="">'+lbl+'：全部 '+pool.length+'</option>'+ks.map(function(k){return '<option value="'+esc(k)+'"'+(k===cur?' selected':'')+'>'+(k===cur?lbl+'：':'')+esc(k)+' '+(n[k]||0)+'</option>'}).join('')+'</select>'; }
function findBody(){ var box=$('find-res'), cs=$('find-cs'), fl=$('find-fl'); if(!box||!model)return; FX={};
  var q=FIND.q.trim().toLowerCase(), terms=q?q.split(/\s+/):[], from=farFrom();
  if(FIND.err&&!terms.length){ box.innerHTML='<p class="fd-err">'+esc(FIND.err)+'　<button type="button" class="btn" data-freload="1">再讀一次</button></p>'; cs.textContent=''; if(fl)fl.innerHTML=''; return; }
  if(!terms.length&&(FIND.loading||!FIND.far)){ cs.textContent=FIND.loading?'讀取中 '+FIND.n+'/'+FIND.tot:''; box.innerHTML='<p class="fd-none">正在讀取第 7–60 天的事件…</p>'; if(fl)fl.innerHTML=''; return; }
  var near=ALL.filter(function(e){return findable(e)&&(e.overdue||(e.date>=model.today&&e.date<from))}); /* v3.68：7 天內與逾期，打字搜尋與沒打字的提示行共用 */
  var base=terms.length?dedupeRec(near.concat(farEvents())).filter(function(e){return fMatch(e,terms)}):dedupeRec(farEvents());
  if(fl)fl.innerHTML=fSel('c',base)+fSel('t',base);
  var list=base.filter(function(e){return (!FIND.fc||e.cal===FIND.fc)&&(!FIND.ft||fType(e)===FIND.ft)}), wk='', h='', gs=null;
  if(terms.length){ gs=fGroup(list); list=[]; gs.forEach(function(g){ list=list.concat(g.items); }); } /* v2.88 規格【三】第 10 條：有打字時依任務分組 */
  var shown=list.slice(0,FIND.lim);
  if(gs){ var at=0; gs.forEach(function(g){ var n0=at; at+=g.items.length; if(n0>=shown.length)return; var multi=g.items.length>1;
      if(multi){ var d0=g.items[0].date, d1=g.items[g.items.length-1].date; h+='<div class="fd-wk fd-gh">'+esc(g.key)+'｜'+g.items.length+' 件（'+(d0===d1?md(d0):md(d0)+'–'+md(d1))+'）</div>'; }
      g.items.slice(0,shown.length-n0).forEach(function(e){ var r=findRow(e,e.date<from&&!e.overdue); h+=multi?r.replace('<div class="fd-r','<div class="fd-r fd-in'):r; }); }); }
  else shown.forEach(function(e){ var w=weekOf(e.date<model.today?model.today:e.date), k=e.date<model.today?'逾期':md(w[0])+'–'+md(w[1]); if(k!==wk){ wk=k; h+='<div class="fd-wk">'+k+'</div>'; } h+=findRow(e,e.date<from&&!e.overdue); });
  if(list.length>shown.length)h+='<button type="button" class="fd-more" data-fmore="1">再顯示 '+(list.length-shown.length)+' 件'+(gs?'':'（到 '+md(list[list.length-1].date)+'）')+' ›</button>';
  var flt=FIND.fc||FIND.ft, nh='';
  if(!terms.length){ var nN=0, nM=0; dedupeRec(near).forEach(function(e){ if((FIND.fc&&e.cal!==FIND.fc)||(FIND.ft&&fType(e)!==FIND.ft))return; if(e.overdue&&e.date<model.today)nM++; else nN++; }); if(nN||nM)nh='<p class="fd-none fd-7">7 天內另有 '+nN+' 件、逾期 '+nM+' 件，打字可一起搜</p>'; } /* v3.68：沒打字時提示打字會多列幾件；同系列重複的最早一次必在 7 天內，只在 near 內去重即與打字搜尋同數；照日曆與類型篩選；「可開」借逾期位置但日期未過的算 7 天內，不算逾期 */
  cs.textContent=list.length+' 件'+(terms.length&&FIND.loading?'（遠期讀取中）':terms.length&&FIND.err?'（只含 7 天內與逾期）':!terms.length&&FIND.warn?'｜'+FIND.warn:'');
  box.innerHTML=nh+(h||'<p class="fd-none">'+(terms.length?'找不到符合「'+esc(FIND.q.trim())+'」'+(flt?'且符合篩選':'')+'的未結事件':flt?'沒有符合篩選的事件':'第 7–60 天沒有未結事件')+'</p>');
  lock(busy||writing); }
function findTop(){ try{ var f=$('find'); if(!f||f.hidden)return; var pin=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pin-h'))||0, ft=f.getBoundingClientRect().top, hb=($('pin')||f).getBoundingClientRect().bottom, y=Math.max(0,Math.round(ft+window.scrollY-pin-8)); if(ft>=hb-1&&ft<=hb+24)return; /* v3.87：面板已緊接頁首下緣（停在頁頂時）就不捲，避免頁首由原位切成黏住而上移 */ if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y); }catch(_){} } /* v3.32 規格【三】第 10 條：打開找事件時捲到面板頂端、貼在頁首下方 */
function renderFind(){ var f=$('find'), b=$('btn-find'); if(b){ b.classList.toggle('on',FIND.open); b.setAttribute('aria-expanded',FIND.open?'true':'false'); }
  if(!f)return; if(!FIND.open||!state.today||!model){ f.innerHTML=''; f.hidden=true; return; } f.hidden=false;
  if(!$('find-q')){ f.innerHTML='<section class="find" aria-label="找事件"><div class="fd-q"><input type="search" id="find-q" autocomplete="off" placeholder="搜尋未結事件（含 7 天內與逾期）" aria-label="搜尋未結事件" title="未輸入時列出第 7–60 天；輸入後一併搜尋 7 天內與逾期"><span class="fd-fl" id="find-fl"></span><span class="fd-cnt" id="find-cs"></span></div><div id="find-res"></div></section>'; $('find-q').value=FIND.q; }
  findBody(); }
function farMove(e,date){ if(!e||!e.movable||e.finished||!date)return; if(e.allday&&!e.overdue&&e.date===date){ hint('這件已經在 '+md(date)+' 的待安排'); return; }
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:date}}],'改到 '+md(date)+' 週'+SM.wdName(date)+' 的待安排（原 '+md(e.date)+'）'); }
document.addEventListener('click',function(ev){ var t=ev.target.closest&&ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.id==='btn-find'){ FIND.open=!FIND.open; if(!FIND.open){ FIND.fc=''; FIND.ft=''; FIND.lim=10; FOPEN={}; } if(FIND.open&&!FIND.far&&!FIND.loading&&state.today){ renderFind(); loadFar(); } else renderFind(); if(FIND.open)findTop(); return; }
  if(t.dataset.freload){ loadFar(); return; }
  if(t.dataset.fclose){ FIND.open=false; FIND.fc=''; FIND.ft=''; FIND.lim=10; renderFind(); return; }
  if(t.dataset.fmore){ FIND.lim=1e9; findBody(); return; } });
document.addEventListener('click',function(ev){ var r=ev.target.closest&&ev.target.closest('.fd-r[data-fx]'); if(!r||ev.target.closest('select,a,button,input'))return; var id=r.dataset.fx; FOPEN[id]=!FOPEN[id]; findBody(); });
document.addEventListener('input',function(ev){ if(ev.target&&ev.target.id==='lv-why'&&LVP){ LVP.why=ev.target.value; return; } if(ev.target&&ev.target.id==='find-q'){ FIND.q=ev.target.value; FIND.lim=10; findBody(); } });
document.addEventListener('change',function(ev){ var t=ev.target; if(t&&t.dataset&&t.dataset.ff){ if(t.dataset.ff==='c')FIND.fc=t.value; else FIND.ft=t.value; FIND.lim=10; findBody(); return; } if(t&&t.dataset&&t.dataset.fmove!=null){ var e=FX[t.dataset.fmove]||EVX[t.dataset.fmove], v=t.value; t.value=''; if(v)farMove(e,v); } });

/* ---- v3.15 頁內選單（規格 v3.54【三】第 17 條）：所有下拉選單與自訂日期改由頁面自己畫，開在頁面看得到的範圍內，不再被 Claude 外框擋住 ---- */
(function(){
  var POP=null, SRC=null, SIG=null, DOWN=null, EAT=0, KIND='';
  var css=document.createElement('style');
  css.textContent='select{pointer-events:none}'
   +'.upk-bd{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.28)}'
   +'.upk{position:fixed;z-index:1001;box-sizing:border-box;display:flex;flex-direction:column;background:var(--surface,#fff);color:var(--fg,#222);border:1px solid var(--line,#ccc);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.18);font:inherit;font-size:14px;overflow:hidden}'
   +'.upk.upk-sheet{left:0;right:0;bottom:0;border-radius:12px 12px 0 0;border-bottom:0;padding-bottom:calc(80px + env(safe-area-inset-bottom,0px))}' /* v3.74：最後幾個選項與月曆最後一排不壓在右下角浮動鈕底下 */
   +'.upk-h{flex:none;display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line-soft,#eee);font-size:13px;color:var(--muted,#666)}'
   +'.upk-h span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
   +'.upk-x{flex:none;border:0;background:none;color:var(--muted,#666);font:inherit;font-size:18px;line-height:1;padding:4px 6px;cursor:pointer}'
   +'.upk-l{flex:1 1 auto;overflow-y:auto;overscroll-behavior:contain;padding:3px 0;outline:none;scrollbar-width:thin}'
   +'.upk-o{display:flex;align-items:baseline;gap:4px;width:100%;box-sizing:border-box;margin:0;padding:3px 12px 3px 6px;border:0;border-radius:0;background:none;color:inherit;font:inherit;line-height:1.45;text-align:left;white-space:nowrap;cursor:pointer}'
   +'.upk.wrap .upk-o{white-space:normal;overflow-wrap:anywhere}'
   +'.upk.upk-sheet .upk-o{min-height:44px;align-items:center;padding:8px 16px;font-size:15px}'
   +'.upk-o:hover,.upk-o.upk-act{background:var(--wash,#f0eee8)}'
   +'.upk-o .ck{flex:none;width:1.1em;text-align:center;font-size:.85em;color:var(--accent,#0f6e73)}'
   +'.upk-o.ov{color:var(--crit,#a8322a)}'
   +'.upk-o:disabled{color:var(--muted,#888);opacity:.55;cursor:default;background:none}'
   +'.upk-o.ph{color:var(--muted,#666);font-size:.92em}'
   +'.upk-cal{padding:8px 10px 10px}'
   +'.upk-cal-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;font-weight:500}'
   +'.upk-cal-h button{border:1px solid var(--line,#ccc);background:none;color:inherit;border-radius:4px;font:inherit;padding:2px 10px;cursor:pointer}'
   +'.upk-cal-g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}'
   +'.upk-cal-h button:disabled{opacity:.3;cursor:default}'
   +'.upk-cal-g .wd{font-size:12px;color:var(--muted,#666);padding:2px 0}'
   +'.upk-cal-g button{border:1px solid transparent;border-radius:4px;background:none;color:inherit;font:inherit;padding:6px 0;cursor:pointer;font-variant-numeric:tabular-nums}'
   +'.upk.upk-sheet .upk-cal-g button{padding:10px 0;font-size:15px}'
   +'.upk-cal-g button.upk-off{color:var(--muted,#888)}'
   +'.upk-cal-g button.upk-td{border-color:var(--fg,#222)}'
   +'.upk-cal-g button.upk-on{background:var(--fg,#222);color:var(--surface,#fff)}'
   +'.upk-cal-g button:hover:not(:disabled){background:var(--wash,#f0eee8)}'
   +'.upk-cal-g button.upk-on:hover{background:var(--fg,#222)}'
   +'.upk-cal-g button:disabled{opacity:.3;cursor:default}'
   +'.upk-cal-n{margin-top:6px;font-size:12px;color:var(--muted,#666)}'
   +'.dp-btn{min-width:7em}.cust .dp-btn{flex:1 1 auto;text-align:left}';
  document.head.appendChild(css);

  function narrow(){ return (window.innerWidth||document.documentElement.clientWidth)<=620; }
  function vp(){ var v=window.visualViewport; return v?{t:v.offsetTop,l:v.offsetLeft,w:v.width,h:v.height}:{t:0,l:0,w:window.innerWidth,h:window.innerHeight}; }
  /* 用來在重畫後找回同一個選單：id、data-*、aria-label 都相同 */
  function sigOf(el){ var a=[el.tagName]; if(el.id)a.push('#'+el.id); Array.prototype.forEach.call(el.attributes,function(x){ if(/^data-/.test(x.name)||x.name==='aria-label')a.push(x.name+'='+x.value); }); return a.join('|'); }
  function refind(sig,tag){ var all=document.querySelectorAll(tag||'select'); for(var i=0;i<all.length;i++)if(sigOf(all[i])===sig)return all[i]; return null; }
  /* 指到的位置上有沒有選單：選單本身不吃點擊（pointer-events:none），改看最上層元素是不是包著它 */
  function hitSelect(x,y){ var top=document.elementFromPoint(x,y); if(!top||(POP&&POP.contains(top)))return null; var all=document.querySelectorAll('select'); for(var i=0;i<all.length;i++){ var s=all[i]; if(s.disabled||s.multiple||s.size>1)continue; var r=s.getBoundingClientRect(); if(!r.width||!r.height)continue; if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&(top===s||top.contains(s)))return s; } return null; }

  function close(back){ if(!POP)return; var s=SRC; if(POP._bd)POP._bd.remove(); POP.remove(); POP=null; SRC=null; SIG=null; KIND=''; if(back&&s&&s.isConnected&&!narrow())try{ s.focus({preventScroll:true}); }catch(_){} }

  function place(p,anchor){
    if(narrow()){ p.classList.add('upk-sheet'); var bd=document.createElement('div'); bd.className='upk-bd'; document.body.appendChild(bd); p._bd=bd; document.body.appendChild(p); var v0=vp(); p.style.maxHeight=Math.round(v0.h*0.72)+'px'; return; }
    document.body.appendChild(p);
    var v=vp(), r=anchor.getBoundingClientRect(), m=8;
    p.style.width='max-content'; var nat=p.offsetWidth+2, mx=v.w-2*m; var w=Math.min(Math.max(r.width,nat,p._minW||0),mx); if(nat>mx)p.classList.add('wrap'); p.style.width=w+'px'; p.style.maxWidth=mx+'px'; /* 寬度貼合選項文字，至少和欄位一樣寬，放不下才換行 */
    var left=Math.min(Math.max(v.l+m,r.left),v.l+v.w-w-m); p.style.left=left+'px';
    var cap=p._cap||1e9, need=Math.min(p.scrollHeight,cap), below=Math.min(v.t+v.h-r.bottom-(left+w>v.l+v.w-88?88:m),cap), above=Math.min(r.top-v.t-m,cap); /* 清單最高 _cap，多的在清單內捲動 */
    if(need<=below||below>=above){ p.style.top=(r.bottom+2)+'px'; p.style.maxHeight=Math.max(120,below-2)+'px'; }
    else { var h=Math.min(need,above-2); p.style.top=(r.top-2-h)+'px'; p.style.maxHeight=h+'px'; }
  }
  function head(title){ var h=document.createElement('div'); h.className='upk-h'; h.innerHTML='<span></span><button type="button" class="upk-x" aria-label="關閉">×</button>'; h.firstChild.textContent=title||''; h.lastChild.addEventListener('click',function(ev){ ev.stopPropagation(); close(true); }); return h; }

  /* ---- 下拉選單 ---- */
  function openSel(s){
    close(false); SRC=s; SIG=sigOf(s); KIND='sel';
    var p=document.createElement('div'); p.className='upk'; p.setAttribute('role','dialog');
    var title=s.getAttribute('aria-label')||''; if(narrow())p.appendChild(head(title));
    var l=document.createElement('div'); l.className='upk-l'; l.setAttribute('role','listbox'); l.tabIndex=-1; if(title)l.setAttribute('aria-label',title);
    var cur=null, ops=s.options;
    for(var i=0;i<ops.length;i++){ var o=ops[i], txt=o.text;
      var ph=o.value===''&&/…$/.test(txt); if(ph&&s.value==='')continue; /* 提示項（改日期…）沒有選別的值時不列，選了別的值才列出來當「清除」 */ var b=document.createElement('button'); b.type='button'; b.className='upk-o'+(o.className?' '+o.className:'')+(ph?' ph':''); b.setAttribute('role','option'); b.dataset.v=o.value; b.disabled=o.disabled;
      b.innerHTML='<span class="ck"></span><span></span>'; b.lastChild.textContent=txt;
      if(o.selected&&!ph){ b.firstChild.textContent='✓'; b.setAttribute('aria-selected','true'); cur=b; }
      l.appendChild(b); }
    p.appendChild(l);
    l.addEventListener('click',function(ev){ var b=ev.target.closest('.upk-o'); ev.stopPropagation(); if(!b||b.disabled)return; pick(b.dataset.v); });
    l.addEventListener('mousemove',function(ev){ var b=ev.target.closest('.upk-o'); if(b&&!b.disabled)act(l,b,false); });
    p.style.fontSize=getComputedStyle(s).fontSize; p._minW=0; p._cap=Math.round(13*parseFloat(p.style.fontSize||14)*1.45+8); place(p,s); POP=p; /* 字級跟欄位一樣；最多約 12 列高 */
    var first=cur||l.querySelector('.upk-o:not(:disabled)'); if(first){ act(l,first,true); }
    try{ l.focus({preventScroll:true}); }catch(_){}
    l.addEventListener('keydown',function(ev){ var bs=Array.prototype.filter.call(l.querySelectorAll('.upk-o'),function(x){return !x.disabled}), a=l.querySelector('.upk-o.upk-act'), i=bs.indexOf(a);
      if(ev.key==='ArrowDown'){ ev.preventDefault(); act(l,bs[Math.min(bs.length-1,i+1)]||bs[0],true); }
      else if(ev.key==='ArrowUp'){ ev.preventDefault(); act(l,bs[Math.max(0,i-1)]||bs[0],true); }
      else if(ev.key==='Home'){ ev.preventDefault(); act(l,bs[0],true); }
      else if(ev.key==='End'){ ev.preventDefault(); act(l,bs[bs.length-1],true); }
      else if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); if(a)pick(a.dataset.v); }
      else if(ev.key==='Escape'){ ev.preventDefault(); close(true); }
      else if(ev.key==='Tab'){ close(true); } });
  }
  function act(l,b,scroll){ if(!b)return; var o=l.querySelector('.upk-o.upk-act'); if(o)o.classList.remove('upk-act'); b.classList.add('upk-act'); if(scroll)try{ b.scrollIntoView({block:'nearest'}); }catch(_){} }
  function pick(v){ var s=SRC, sig=SIG; close(true); if(!s||!s.isConnected)s=refind(sig); if(!s){ hint('畫面剛更新，請再選一次'); return; } if(s.disabled){ hint('正在寫入或更新日曆，請稍後再選'); return; } if(s.value===v)return; s.value=v; s.dispatchEvent(new Event('input',{bubbles:true})); s.dispatchEvent(new Event('change',{bubbles:true})); }

  /* ---- 自訂日期：小月曆 ---- */
  function offMap(){ var m={}; try{ (state.holidays||[]).forEach(function(h){ if(/國定假日/.test(h.description||''))m[SM.eventDate(h).date]=h.summary||'國定假日'; }); }catch(_){} return m; }
  function openCal(btn){
    close(false); SRC=btn; SIG=sigOf(btn); KIND='upk-cal';
    var inp=document.getElementById(btn.dataset.dp), today=SM.nowTaipei().slice(0,10), val=(inp&&inp.value)||'', off=offMap();
    var mon=(val||today).slice(0,7);
    var p=document.createElement('div'); p.className='upk'; p.setAttribute('role','dialog'); p.setAttribute('aria-label','選日期');
    if(narrow())p.appendChild(head('自訂日期'));
    var c=document.createElement('div'); c.className='upk-cal'; c.tabIndex=-1; p.appendChild(c);
    function draw(){ var y=+mon.slice(0,4), mo=+mon.slice(5,7), d1=new Date(y,mo-1,1), n=new Date(y,mo,0).getDate(), h='';
      h+='<div class="upk-cal-h"><button type="button" data-cm="-1" aria-label="上個月"'+(mon<=today.slice(0,7)?' disabled':'')+'>‹</button><span>'+y+' 年 '+mo+' 月</span><button type="button" data-cm="1" aria-label="下個月">›</button></div><div class="upk-cal-g">';
      '日一二三四五六'.split('').forEach(function(w){ h+='<span class="wd">'+w+'</span>'; });
      for(var k=0;k<d1.getDay();k++)h+='<span></span>';
      for(var d=1;d<=n;d++){ var ds=mon+'-'+String(d).padStart(2,'0'), wd=new Date(y,mo-1,d).getDay(), isOff=wd===0||wd===6||!!off[ds];
        h+='<button type="button" data-cd="'+ds+'" class="'+(isOff?'upk-off ':'')+(ds===today?'upk-td ':'')+(ds===val?'upk-on':'')+'"'+(ds<today?' disabled':'')+' title="'+esc(md(ds)+' 週'+'日一二三四五六'[wd]+(off[ds]?'｜'+off[ds]:wd===0||wd===6?'｜週末':''))+'">'+d+'</button>'; }
      h+='</div><div class="upk-cal-n">灰字是週末或國定假日，今天加框</div>'; c.innerHTML=h; }
    draw();
    c.addEventListener('click',function(ev){ ev.stopPropagation(); var b=ev.target.closest('button'); if(!b||b.disabled)return;
      if(b.dataset.cm){ var y=+mon.slice(0,4), m=+mon.slice(5,7)+(+b.dataset.cm); if(m<1){m=12;y--;} if(m>12){m=1;y++;} mon=y+'-'+String(m).padStart(2,'0'); draw(); return; }
      if(b.dataset.cd){ var bt=SRC&&SRC.isConnected?SRC:refind(SIG,'button'), i2=bt&&document.getElementById(bt.dataset.dp); close(true); if(!bt||!i2){ hint('畫面剛更新，請再選一次'); return; } i2.value=b.dataset.cd; bt.textContent=md(b.dataset.cd)+' 週'+SM.wdName(b.dataset.cd); } });
    c.addEventListener('keydown',function(ev){ if(ev.key==='Escape'){ ev.preventDefault(); close(true); } });
    p._minW=280; place(p,btn); POP=p; try{ c.focus({preventScroll:true}); }catch(_){}
  }

  /* ---- 事件：一律在 window 捕捉階段先處理，原本頁面的點擊、拖曳不會看到這次點擊 ---- */
  function eat(ev){ ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation)ev.stopImmediatePropagation(); }
  window.addEventListener('pointerdown',function(ev){
    if(POP){ if(POP.contains(ev.target))return; close(false); EAT=Date.now(); eat(ev); return; }
    if(ev.button>0)return;
    var s=hitSelect(ev.clientX,ev.clientY); if(!s)return;
    DOWN={s:s,x:ev.clientX,y:ev.clientY,id:ev.pointerId}; if(ev.pointerType==='mouse')eat(ev); else ev.stopPropagation();
  },true);
  window.addEventListener('mousedown',function(ev){ if(DOWN||(EAT&&Date.now()-EAT<800))eat(ev); },true);
  window.addEventListener('pointerup',function(ev){ if(!DOWN||ev.pointerId!==DOWN.id)return; var d=DOWN; DOWN=null; if(Math.abs(ev.clientX-d.x)>10||Math.abs(ev.clientY-d.y)>10)return; eat(ev); EAT=Date.now(); if(!d.s.disabled)openSel(d.s); },true);
  window.addEventListener('pointercancel',function(){ DOWN=null; },true);
  window.addEventListener('pointerup',function(ev){ if(POP||!(writing||busy))return; var x=ev.clientX, y=ev.clientY, el=document.elementFromPoint(x,y), b=el&&el.closest&&el.closest('[data-w]'); if(!(b&&b.disabled))b=Array.prototype.filter.call(document.querySelectorAll('select:disabled'),function(s){ var r=s.getBoundingClientRect(); return r.width&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom; })[0]||null; /* 選單本身不吃點擊，改看位置 */ if(b&&b.disabled)hint(writing?'正在寫入日曆，這筆寫完再選':'正在讀取日曆，讀完再選'); },true); /* v3.83：寫入或讀取中點到鎖住的選單或按鈕，跳提示，不再沒反應（維修行程管理器 12/12） */
  window.addEventListener('click',function(ev){
    if(EAT&&Date.now()-EAT<600){ EAT=0; eat(ev); return; } /* 打開那一下的點擊（手機會在手指放開後補一次 click）不能落到剛打開的清單上 */
    if(POP&&POP.contains(ev.target))return;
    var b=ev.target.closest&&ev.target.closest('[data-dp]'); if(b&&!b.disabled){ eat(ev); openCal(b); }
  },true);
  window.addEventListener('keydown',function(ev){ var t=ev.target; if(POP||!t||t.tagName!=='SELECT'||t.disabled)return;
    if(ev.key==='Enter'||ev.key===' '||ev.key==='ArrowDown'||ev.key==='ArrowUp'||ev.key==='F4'){ eat(ev); openSel(t); } },true);
  window.addEventListener('scroll',function(ev){ if(POP&&!POP.classList.contains('upk-sheet')&&!(ev.target&&ev.target.nodeType===1&&POP.contains(ev.target)))close(false); },true);
  window.addEventListener('resize',function(){ if(POP&&!POP.classList.contains('upk-sheet'))close(false); });
})();

/* ---- 開頁 ---- */
/* v1.94：開頁門檻——同一天、上次掃描不到 5 分鐘就只顯示快取，不重掃（星星提醒也一併略過）；換日、超過 5 分鐘、按「重讀日曆」照常讀 */
var FRESH_MIN=5;
function ageMin(st){ var t=Date.parse(String(st||'').replace(' ','T')+':00+08:00'); return isNaN(t)?1e9:Math.max(0,Math.floor((Date.now()-t)/60000)); }
SH=shLoad(); /* v3.06：先用這台裝置上次讀到的會議資料 */
var c=load(), age=c?ageMin(c.fullTime||c.stampTime):1e9; /* v2.13：開頁門檻只看上次完整掃描，不看切回分頁的輕量重讀 */
if(c&&c.today){ state=c; if(!state.events.company)state.events.company=[]; render();
  if(c.today===SM.nowTaipei().slice(0,10)&&age<FRESH_MIN){ status('<span class="ok">已更新</span><span>'+esc(c.stampTime||'')+'（'+age+' 分鐘前；'+FRESH_MIN+' 分鐘內重開不重新讀取；要最新資料請按「重新讀取」）</span>'); }
  else { status('<span class="st">先顯示上次結果（'+esc(c.stampTime||'')+'），正在重新讀取</span>'); scan(); } }
else { render(); scan(); }
