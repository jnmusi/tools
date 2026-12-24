/* 畫面組裝（render）與開頁 */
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
