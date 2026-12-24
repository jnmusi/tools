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
