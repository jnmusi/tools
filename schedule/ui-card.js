/* 事件卡片 */
'use strict';
function card(e,col,day,dn){ /* v1.96：dn＝放在「已完成」區塊，改單行 */
  var open=!!xp[e.id];
  var s=view.sim[e.id]||null, r=e.rule, work=day.work;
  var timeTxt=e.allday?(e.span>1?'跨 '+e.span+' 天':'全天'):hm(e.s)+'–'+e.endTime;
  var liveTag=(e.live?(e.intr?'<span class="late"'+(e.intrBy?' title="同任務的「進行中：'+esc(e.intrBy.name)+'」已於 '+esc(e.intrBy.at)+' 結束"':'')+'>可能已中斷</span>':'<span class="par">進行中 '+liveSince(e)+' 起</span>'):''); /* v2.23 */
  var cls='card '+(saving[e.id]?'saving ':'')+e.g+(e.movable?'':' fixed')+(e.finished?' finished':'')+(isPending(e)?' pend':'')+(s&&s.over?' over':'')+(e.isLeave?' leave':'')+(e.grp&&!e.finished&&!dn?' pg pg'+(e.grp%3):'');
  var pmk=e.grp&&!e.finished?'<span class="pmk">並行</span>':''; /* v2.27 規格【十五】第 6 條：620px 以下標題前加「並行」，左側直線串起同組（CSS 只在 620px 以下顯示） */
  var est='';
  if(e.allday&&!e.holiday&&e.span===1&&!e.isLeave){
    if(e.movable&&!e.finished){ var sug=r.est;
      est='<label class="est">預計 <select data-w data-est="'+esc(e.id)+'" aria-label="預計工時：'+esc(e.title)+'">'+(e.est==null?'<option value="" selected>暫估 30 分</option>':'')
        +SM.EST_OPTS.map(function(o){ var k=sug.indexOf(o); return '<option value="'+o+'"'+(e.est===o?' selected':'')+'>'+dur(o*60)+(k>=0?'（建議'+LETTER[k]+'）':'')+'</option>'}).join('')+'</select></label>'; }
    else est='<span class="est">'+(e.est!=null?dur(e.est*60):'暫估 30 分')+'</span>'; }
  else if(!e.allday) est='<span class="est">'+dur(e.dur)+'</span>';
  var ldTk=(canSelf(e)||e.selfMark)&&col!=='early'?'<label class="ldl'+(e.selfMark?' on':'')+'" title="'+(e.selfMark?'取消完成：還原日曆標題與顏色，並在說明加註取消紀錄':'標記完成：在日曆標題加 ✓、改為灰色並加註紀錄；可再取消')+'"><input type="checkbox" class="tk ld" data-w data-stk="'+esc(e.id)+'"'+(e.selfMark?' checked':'')+' aria-label="'+(e.selfMark?'取消完成：':'標記完成：')+esc(e.title)+'">'+(e.selfMark?'已完成':'完成')+'</label>'
    :canIgn(e)&&col!=='early'?ignTk(e):canLocal(e)&&col!=='early'?'<label class="ldl'+(e.localDone?' on':'')+'" title="已提前結束或完成：只記在這台裝置，不改日曆；空出的時間可再安排"><input type="checkbox" class="tk ld" data-w data-ld="'+esc(e.id)+'"'+(e.localDone?' checked':'')+' aria-label="'+(e.localDone?'取消提前結束：':'提前結束：')+esc(e.title)+'">'+(e.allday?(e.localDone?'已完成':'完成'):(e.localDone?'已結束':'提前結束'))+'</label>':'';
  if(e.lvFork&&!e.check&&!e.done&&col!=='early')ldTk='<label class="ldl'+(e.lvSent?' on':'')+'" title="'+(e.lvSent?'取消已送出：在說明加註取消紀錄':(SM.OTFORK_RE.test(e.title)?'NUEIP 加班單已按確定送出':'請假訊息已傳給對方')+'：在說明加註紀錄並收進已完成，不需結案')+'"><input type="checkbox" class="tk ld" data-w data-lvs="'+esc(e.id)+'"'+(e.lvSent?' checked':'')+' aria-label="'+(e.lvSent?'取消已送出：':'已送出：')+esc(e.title)+'">已送出</label>'; /* v1.97 */
  var tk=canLocal(e)?'':(e.canTick||e.canUntick)?'<input type="checkbox" class="tk" data-w data-tick="'+esc(e.id)+'"'+(e.check?' checked':'')+' aria-label="'+(e.check?'取消標記：':'標記完成：')+esc(e.title)+'" title="'+(e.check?'取消標記':'標記完成，待回對話覆核')+'">':'';
  if(dn){ var dst=(e.liveEv&&e.liveEnd)?(e.liveEnd.patch?'已結束（補記）':'已結束 實際 '+(e.liveEnd.actual!=null?e.liveEnd.actual+' 分':'未記開始')):isPending(e)?'待回「'+esc(e.body||e.title)+'」覆核':e.ignored?'已忽略'+(e.allday?'':e.keepCount?'・計入':'・不計'):e.localDone?(e.allday?'本機完成':'本機提前結束'):e.pastFixed?'已結束':e.selfMark?'已標記完成':e.lvDone?'已請假':(e.lvFork&&e.lvSent)?'已送出':'';
    if(e.lvDone&&e.date>=model.today)ldTk+='<button type="button" class="mini" data-w data-lvx="'+esc(e.id)+'">取消請假</button>'; /* v1.97 */
    return '<article class="'+cls+' done1" data-id="'+esc(e.id)+'" data-col="'+col+'"><div class="d1">'+tk+'<span class="tm">'+timeTxt+'</span>'+(e.url?'<a class="ttl" target="_blank" rel="noopener" href="'+esc(e.url)+'" title="開日曆事件">'+esc(dsum(e))+'</a>':'<span class="ttl">'+esc(dsum(e))+'</span>')+'<span class="tag">'+esc(e.holiday?'假日':e.cal)+'</span>'+(dst?'<span class="dst'+(isPending(e)?' pend':'')+'">'+dst+'</span>':'')+(ldTk?'<span class="tr">'+ldTk+'</span>':'')+'</div></article>'; }
  var links=evLinks(e); /* v1.90：連結抽成 evLinks，找事件面板共用 */
  var badge=s&&!e.finished?'<span class="no" title="建議第 '+s.n+' 件">#'+s.n+'</span>':'';
  var imp=(!e.finished&&!e.holiday&&e.movable)?'<span class="imp i'+IMPK[r.imp]+'" title="'+esc(r.why||'一般')+'">'+r.imp+'</span>':'';
  var tipHtml='';
  if(!e.finished&&!e.isLeave){
    if(s&&s.over)tipHtml='<p class="tip warnline">今天排不下'+(view.dates[0]?'，建議改到 '+md(view.dates[0])+' 週'+SM.wdName(view.dates[0])+'（建議A）':'')+'</p>';
    if(e.oldRev)tipHtml+='<p class="tip">舊格式的對話回訪：這裡只安排時間；完成與否請回該對話收工或結案</p>';
    if(r.why&&e.movable)tipHtml+='<p class="tip">依據：'+esc(r.why)+'</p>';
  }
  var acts='', b=[], mvBtns='';
  if(e.canDelete&&!e.allday) b.push('<button type="button" class="mini" data-w data-del="'+esc(e.id)+'">取消請假</button>');
  if(!e.finished&&!e.isLeave&&!e.isRev&&!e.oldRev&&col!=='early'){ if(!e.movable&&e.fixDate)b.push('<button type="button" class="mini" data-w data-unfixd="'+esc(e.id)+'">取消固定</button>'); if(e.movable&&!e.allday&&e.kind!=='claude'&&!e.oldRev&&!e.fmtBad&&!e.overdue&&!e.stale&&col!=='stale'&&(day.date>model.today||(day.date===model.today&&e.e>nowMin())))b.push('<button type="button" class="mini" data-w data-fixd1="'+esc(e.id)+'" title="預約、活動這類只能在這個時間的事；固定後規劃排程與順延都不會移動它">固定這天</button>'); } /* v1.74；v2.68 固定這天回復：只給還沒結束的自建定時事件，按兩次才寫 */
  if(col!=='early'&&!e.finished&&!e.ro&&!e.holiday&&!e.isLeave&&!e.recur&&!e.liveEv&&e.calId!==ARC_CAL&&(e.kind==='claude'||e.movable))b.push('<label class="est" title="你標的壓過規則；在說明寫一行「重要度：高／低」，選「照規則」拿掉這行">重要度 <select data-w data-impset="'+esc(e.id)+'" aria-label="重要度：'+esc(e.title)+'"><option value=""'+(e.impSet?'':' selected')+'>照規則'+(e.impSet?'':'（'+((e.rule&&e.rule.imp)||'中')+'）')+'</option><option value="高"'+(e.impSet==='高'?' selected':'')+'>高</option><option value="低"'+(e.impSet==='低'?' selected':'')+'>低</option></select></label>'); /* GitHub v1.2.0 規格 v4.41【三】第 6 條 */
  if(col!=='early'&&holdCan(e))b.push(HOLDF&&HOLDF.id===e.id?holdForm(e):'<button type="button" class="mini" data-w data-hold1="'+esc(e.id)+'" title="在等別人回覆或交件：在說明寫一行「等候：」，收進等待中，不判逾期、不改期；按兩次才展開">標為等候</button>'); /* v3.85 規格【十八】第 12 條 */
  if(col==='early'){
    b.push('<button type="button" class="mini primary" data-w data-early="'+esc(e.id)+'">提前到'+(day.date===model.today?'今天':md(day.date))+'（待安排）</button>');
    b.push('<select class="mini" data-w data-place="'+esc(e.id)+'" aria-label="提前排進哪個時段：'+esc(e.title)+'"><option value="">提前排入時段…</option>'+day.slots.filter(function(x){ if(x.fixed)return false; return SM.slotCap(day.events,x,day.date,model.today,nowMin()).left>=15; }).map(function(x){ return '<option value="'+x.k+'">'+x.t+'</option>'; }).join('')+'</select>');
    tipHtml='<p class="tip">'+esc(md(day.date))+' 還有 '+dur(Math.round(freeMin(day)))+' 空檔，這件原排 '+md(e.date)+'，可以提前做；不提前則不必處理'+((e.isRev||e.oldRev)?'。回訪提前後以日曆日期為準':'')+'</p>'+tipHtml;
  } else if(e.movable&&!e.finished){
    if(col==='all'||col==='stale'){
      if(col==='stale'&&e.pp)b.push('<button type="button" class="mini primary" data-w data-pp="'+esc(e.id)+'">'+(e.pp.allday?'移回待安排':'順延到 '+hm(e.pp.s)+'–'+hm(e.pp.e))+'</button>');
      var pref=(s&&s.pref&&s.pref.length)?s.pref.slice():[], first=s&&s.slot?s.slot:null, order=[];
      if(first)order.push(first); pref.forEach(function(k){ if(order.indexOf(k)<0)order.push(k); });
      if(col==='stale'&&!(e.pp&&e.pp.allday))b.push('<button type="button" class="mini" data-w data-to="all" data-id="'+esc(e.id)+'">移回待安排</button>');
      b.push('<select class="mini" data-w data-place="'+esc(e.id)+'" aria-label="排到哪個時段：'+esc(e.title)+'"><option value="">排入時段…</option>'+day.slots.filter(function(x){return !x.fixed&&!(day.date===model.today&&x.w[1]<=nowMin())}).map(function(x){ var k=order.indexOf(x.k); return '<option value="'+x.k+'">'+x.t+(k>=0&&k<3&&!(s&&s.over&&k===0&&!first)?'（建議'+LETTER[k]+'）':'')+'</option>'; }).join('')+'</select>');
    } else {
      var ord=(view.mvf&&view.mvf[col])||[], oi=ord.indexOf(e.id), cu=oi>0, cd=oi>=0&&oi<ord.length-1, nbU=cu&&!mvOk(EVX[ord[oi-1]]), nbD=cd&&!mvOk(EVX[ord[oi+1]]); if(!e.movable||e.finished||e.grp){ cu=false; cd=false; }
      mvBtns='<span class="mvb"><button type="button" class="ic" data-w'+(cu?'':' data-off="1"')+' data-mv="-1" data-id="'+esc(e.id)+'" aria-label="上移：'+esc(e.title)+'" title="'+(cu?(nbU?'移到上面固定行程之前':'和上一件互換'):'上面沒有可互換的事件')+'">↑</button><button type="button" class="ic" data-w'+(cd?'':' data-off="1"')+' data-mv="1" data-id="'+esc(e.id)+'" aria-label="下移：'+esc(e.title)+'" title="'+(cd?(nbD?'移到下方固定行程之後，其後的事順延':'和下一件互換'):'下面沒有可互換的事件')+'">↓</button></span>'; if(e.grp)mvBtns=mvBtns.replace(/title="[^"]*"/g,'title="並行中；要拆開請用排入時段或移回待安排"'); /* v2.23 */
      var others=day.slots.filter(function(x){return !x.fixed&&x.k!==col&&!(day.date===model.today&&x.w[1]<=nowMin())}); /* v1.21：定時事件也能換時段（手機不能拖曳，原本只能先移回待安排再排） */
      if(others.length)b.push('<select class="mini" data-w data-place="'+esc(e.id)+'" aria-label="換到其他時段：'+esc(e.title)+'"><option value="">換時段…</option>'+others.map(function(x){return '<option value="'+x.k+'">'+x.t+'（'+hm(Math.max(x.w[0],day.date===model.today?SM.ceil5(nowMin()):0))+'–'+hm(x.w[1])+'）</option>'}).join('')+'</select>');
      b.push('<button type="button" class="mini" data-w data-to="all" data-id="'+esc(e.id)+'">移回待安排</button>');
    }
    (function(h){ if(h)b.push(h); })(stackSel(e,day)); /* v2.23 規格【十四】第 5 條 */
    var opts=model.days.filter(function(d){return d.date!==day.date||e.overdue}).map(function(d){ var k=view.dates.indexOf(d.date); if(e.overdue&&d.date===day.date)return '<option value="'+d.date+'">今天（待安排）</option>'; return '<option value="'+d.date+'">'+md(d.date)+' 週'+SM.wdName(d.date)+(d.work?'｜剩 '+dur(Math.max(0,d.left*60)):'｜非工作日')+(d.date===e.date?'｜目前在這天':k>=0?'（建議'+LETTER[k]+'）':'')+'</option>'}).join(''); /* v3.17：可開的事列在今天、日曆上卻在別天時，標出它目前在哪天 */
    b.push('<select class="mini" data-w data-move="'+esc(e.id)+'" aria-label="移到其他日期：'+esc(e.title)+'"><option value="">改日期…</option>'+opts+nwOpt()+'<option value="custom">自訂日期…</option></select>');
  }
  (function(n){ if(n)b.push(n); })(noteHtml(e));
  if(b.length)acts='<div class="acts">'+b.join('')+'</div>';
  if(!e.allday&&e.movable&&!e.finished&&!e.freeRem){ var evw=day.slots.filter(function(x){return x.k==='eve'})[0];
    if(col==='eve'&&e.e>evw.w[1])tipHtml='<p class="tip warnline">超過晚上時段終點（睡前緩衝 '+day.opt.buf+' 分，晚上排到 '+hm(evw.w[1])+'），建議移走</p>'+tipHtml;
    if(col==='morn'&&work&&e.s>=RT.mornWork)tipHtml='<p class="tip warnline">'+hm(RT.mornWork)+' 後要準備出門，建議移走</p>'+tipHtml; }
  if(e.sameGuest)tipHtml='<p class="tip">同一件：含 '+esc(e.sameGuest.cal)+'「'+esc(e.sameGuest.title)+'」'+hm(e.sameGuest.s)+'–'+hm(e.sameGuest.e)+'</p>'+tipHtml; if(e.sameBad)tipHtml='<p class="tip warnline">同一件標記失效：對方的公司行程找不到或已不重疊；按「取消同一件」清掉標記</p>'+tipHtml; /* v3.09 */
  var nestHtml='', rems=view.nest&&view.nest[e.id];
  if(rems){ tipHtml='<p class="tip">今天另有同一對話的提醒 '+rems.length+' 筆，回訪時一起處理</p>'+tipHtml;
    nestHtml='<div class="nest">'+rems.map(function(x){ var sx=view.sim[x.id]; var tk2=(x.canTick||x.canUntick)?'<input type="checkbox" class="tk" data-w data-tick="'+esc(x.id)+'"'+(x.check?' checked':'')+' aria-label="標記完成：'+esc(x.title)+'">':'';
      var ctl='';
      if(x.movable){ ctl=(x.allday?'<select class="mini" data-w data-place="'+esc(x.id)+'" aria-label="排到哪個時段：'+esc(x.title)+'"><option value="">排入時段…</option>'+day.slots.map(function(z){return '<option value="'+z.k+'">'+z.t+'</option>'}).join('')+'</select>':'<button type="button" class="mini" data-w data-to="all" data-id="'+esc(x.id)+'">移回待安排</button>')
        +'<select class="mini" data-w data-move="'+esc(x.id)+'" aria-label="移到其他日期：'+esc(x.title)+'"><option value="">改日期…</option>'+model.days.filter(function(d){return d.date!==day.date}).map(function(d){return '<option value="'+d.date+'">'+md(d.date)+' 週'+SM.wdName(d.date)+(d.date===x.date?'｜目前在這天':'')+'</option>'}).join('')+nwOpt()+'</select>'; }
      return '<div class="sub">'+tk2+(sx?'<span class="no">#'+sx.n+'</span>':'')+'<span class="tm">'+(x.allday?'全天':hm(x.s)+'–'+x.endTime)+'</span><span class="st2">'+esc(dsum(x))+'</span>'+(x.fork&&!x.check&&!x.done?chatBtn(x.project||x.forkProj,wtOpener(x),x):'')+'<a target="_blank" rel="noopener" href="'+esc(x.url)+'">查閱日曆</a>'+(ctl?'<span class="subctl">'+ctl+'</span>':'')+'</div>'; }).join('')+'</div>'; }
  var tag=e.holiday?'假日':e.cal;
  var xpBtn='<button type="button" class="ic xp" data-xp="'+esc(e.id)+'" aria-expanded="'+open+'" aria-label="'+(open?'收合':'展開')+'：'+esc(e.title)+'" title="'+(open?'收合':'展開：內容、預計工時、依據與操作')+'">'+(open?'◂':'▸')+'</button>';
  var flag=(s&&s.over&&!e.finished)?'<span class="flag">排不下</span>':'';
  var rt=(!e.allday||e.overdue)&&!e.allday&&e.movable&&!e.finished&&!e.stale&&!e.live?remTxt(e.rem):'', remSp=rt?'<span class="rem'+(e.rem.mode==='none'?' none':'')+'" title="日曆跳手機／手錶通知的時間">'+rt+'</span>':'';
  var more=!!(acts||tipHtml||nestHtml||/<select/.test(est)||(e.movable&&!e.finished&&!e.isLeave&&(e.span||1)===1&&!e.holiday)); if(!more){ open=true; xpBtn='<span class="ic xp nox" aria-hidden="true"></span>'; } /* v1.76：展開後沒有更多內容的卡片（固定行程、已完成）直接顯示全文、不給展開鈕 */
  if(!open){ var estTxt=e.allday&&!e.holiday&&e.span===1&&!e.isLeave?(e.est!=null?dur(e.est*60):'暫估 30 分'):(!e.allday?dur(e.dur):'');
    var nestTxt=rems?'<span class="flag soft">＋同對話提醒 '+rems.length+'</span>':'';
    return '<article class="'+cls+' compact" data-id="'+esc(e.id)+'" data-col="'+col+'"'+(e.movable&&!e.finished?' draggable="true"':'')+'>'+xpBtn
      +'<div class="top">'+badge+imp+tk+(col==='early'?'<span class="early">可提前｜原 '+md(e.date)+' 週'+SM.wdName(e.date)+'</span>':e.openNow?'<span class="early">可開</span>':e.overdue?'<span class="late">逾期 '+md(e.date)+'</span>':e.stale?'<span class="late">逾時 '+e.endTime+'</span>':'')+'<span class="tm">'+timeTxt+'</span>'+liveTag+'<span class="tag">'+esc(tag)+'</span>'+(e.role!=='行程'?'<span class="role">'+e.role+'</span>':'')+'<span class="tr">'+ldTk+mvBtns+'</span></div>'
      +'<div class="ttl">'+pmk+esc(dsum(e))+'</div>'+convLine(e)
      +'<div class="meta">'+(estTxt?'<span class="est">'+estTxt+'</span>':'')+remSp+flag+nestTxt+'<span class="lk">'+links.join('')+'</span></div></article>'; }
  /* v2.45 規格【三】第 3 條：展開版改版；v3.75：標題、灰字資訊列（含預計工時）、動作一列、改時間一行、最後小灰字（所屬、狀態、依據） */
  var lateTag=col==='early'?'<span class="early">可提前｜原 '+md(e.date)+' 週'+SM.wdName(e.date)+'</span>':e.openNow?'<span class="early">可開</span>':e.overdue?'<span class="late">逾期 '+md(e.date)+'</span>':e.stale?'<span class="late">逾時 '+e.endTime+'</span>':'';
  var estSel=/<select/.test(est), estTx=estSel?'':est.replace(/<[^>]+>/g,'');
  var cx0=convLine0(e), cxPj=''; if(cx0&&!/class="conv pend"|class="flag"/.test(cx0)&&/^<div class="conv">[\s\S]*<\/div>$/.test(cx0)){ cxPj='<span class="cx-pj">'+cx0.slice(18,-6)+'</span>'; cx0=''; } /* v3.77：所屬列文字接在灰字資訊列的日曆後 */
  var mi=[lateTag,'<span class="tm">'+timeTxt+(estTx?'（'+estTx+'）':'')+'</span>',badge,imp,'<span class="tag">'+esc(tag)+'</span>',cxPj,e.role!=='行程'?'<span class="role">類型 '+e.role+'</span>':'',remSp,liveTag,flag,(e.fixedWhy&&!e.isLeave?'<span class="why">固定：'+e.fixedWhy+'</span>':'')].filter(Boolean);
  var mvG=mvBtns?mvBtns.replace(/class="ic"/g,'class="mini"').replace('>↑<','>↑ 上移<').replace('>↓<','>↓ 下移<'):'';
  if(estSel&&e.est==null)mi.push('<span class="est">預計 暫估</span>'); /* v3.78：全天事件的預計工時併入改時間列的「長度」，灰字列只在未設時標「預計 暫估」 */ /* v3.75：預計工時接在灰字資訊列末 */
  var lkI=-1; links.forEach(function(l,i){ if(lkI<0&&/>查閱日曆<\/a>/.test(l))lkI=i; }); var lkA=lkI<0?links.slice():links.slice(0,lkI), lkZ=lkI<0?[]:links.slice(lkI).filter(function(l){ if(/chatbtn|data-gate/.test(l)){ lkA.push(l); return false; } return true; }); /* v3.75：開對話等主要動作在前、查閱日曆等連結在後 */
  var mvH=[], mvO={p:[],s:[],d:[]}, mvAt=-1, bb=[], back=[]; /* v3.76 規格【三】第 3 條 (11)：換時段、排入時段、疊在、改日期合成一個「移到…」；原本的選單藏在 .mvh 裡，選了轉給它們照舊處理 */
  b.forEach(function(h){ var m=/^<select class="mini" data-w data-(place|stack|move)="[^"]*"[^>]*>([\s\S]*)<\/select>$/.exec(h);
    if(m){ var k={place:'p',stack:'s',move:'d'}[m[1]]; if(mvAt<0){ mvAt=bb.length; bb.push(''); } mvH.push(h); mvO[k].push(m[2].replace(/^<option value="">[^<]*<\/option>/,'').replace(/<option value="/g,'<option value="'+k+':')); return; }
    if(/>移回待安排<\/button>$/.test(h)){ back.push((col==='all'||col==='stale')&&!e.allday?h.replace('>移回待安排</button>',' data-ppl="拿掉時間">拿掉時間</button>'):h); return; } bb.push(h); }) /* v3.78：待安排清單裡的定時事件（逾時、逾期沒能順延），這顆鈕是拿掉時間變全天，改叫「拿掉時間」；處理不變 */;
  if(mvAt>=0){ var mvGrp=[['p',(day.date===model.today?'今天':md(day.date)+' ')+((col==='all'||col==='stale'||col==='early')?'的時段':'其他時段')],['s','疊在某件上'],['d','其他日子']], mvOh='';
    mvGrp.forEach(function(g){ var o=mvO[g[0]].join(''); if(o)mvOh+='<option value="-'+g[0]+'" disabled class="grp">'+g[1]+'</option>'+o; });
    bb[mvAt]=(mvOh?'<select class="mini" data-w data-mvall="'+esc(e.id)+'" aria-label="移到：'+esc(e.title)+'"><option value="">移到…</option>'+mvOh+'</select>':'')+'<span class="mvh" hidden>'+mvH.join('')+'</span>'; }
  var lkL=lkZ.filter(function(l){ return !/^<button/.test(l); }); lkZ=lkZ.filter(function(l){ return /^<button/.test(l); }); mi=mi.concat(lkL); /* v3.78：查閱日曆等純連結移到灰字資訊列最後 */
  var grid=(lkA.join('')+back.map(function(h){ return h.replace('class="mini','class="mini cx-bk2'); }).join('')+bb.join('')+mvG+lkZ.join('')).replace(/<select class="mini"([^>]*)><option value="">([^<]*…)<\/option>/g,function(m,a,t){ return '<select class="mini pk"'+a+(function(w){ return w?' style="width:'+w+'px"':''; })(pkW(t))+'><option value="">'+t+'</option>'; }); /* v3.75：框內固定顯示「…」提示字、選了就動作的選單（換時段…、排入時段…、疊在…、改日期…），寬度只到提示字本身 */
  var canRt=e.movable&&!e.finished&&!e.isLeave&&(e.span||1)===1&&!e.holiday;
  var cxJ=[], cxE=endLine(e), cxD=SM.delayN(e); if(cxE)cxJ.push(cxE.replace(/^<div class="conv endl">/,'').replace(/<\/div>$/,'')); if(cxD)cxJ.push('已延期 '+cxD+' 次'); /* v3.77：已結束、已延期、狀態、依據併成一行小灰字 */
  if(e.localDone)cxJ.push('已提前結束（只記在這台裝置，日曆未改）'); if(e.ignored)cxJ.push('已忽略（只記在這台裝置，日曆未改）'+(e.allday?'':e.keepCount?'，時間計入':'，時間不計')); if(e.selfMark)cxJ.push('已在日曆標記完成'+(e.markDate?'（'+md(e.markDate)+'）':'')); if(e.pastFixed)cxJ.push('已結束（固定行程，自動收起）');
  tipHtml.replace(/<p class="tip([^"]*)">([\s\S]*?)<\/p>/g,function(m,c,t){ cxJ.push(/warnline/.test(c)?'<span class="warnline">'+t+'</span>':t); return ''; });
  var cxNh=noteHtml(e), cxNt=((cxNh.match(/<b class="td-q">[\s\S]*?<\/b>/)||[''])[0])+((cxNh.match(/<small class="notev">[\s\S]*?<\/small>/)||[''])[0]);
  var cxN=depAfter(e,cx0+depLine(e)+peerLine(e)+frzLine(e))+(cxJ.length?'<div class="conv cx-j">'+cxJ.join(' · ')+'</div>':'')+(cxNt?'<div class="cx-nt">'+cxNt+'</div>':'')+remBody(e);
  return '<article class="'+cls+' cx" data-id="'+esc(e.id)+'" data-col="'+col+'"'+(e.movable&&!e.finished?' draggable="true"':'')+'>'+xpBtn+'<div class="cx-w"><div class="cx-l">'
    +'<div class="cx-h">'+tk+'<div class="ttl">'+pmk+esc(dsum(e))+'</div>'+((back.length||ldTk)?'<span class="cx-done">'+back.map(function(h){ return h.replace('class="mini','class="mini cx-bk1'); }).join('')+ldTk+'</span>':'')+'</div>' /* v3.76：「移回待安排」在標題列右側；v3.77：兩欄時改在右欄（cx-bk2） */
    +'<div class="cx-m">'+mi.join('')+'</div>'
    +(canRt?rtRow(e,day).replace('<div class="rt">','<div class="rt"><span class="rt-k">改時間</span>'):'') /* v3.76：改時間緊接灰字資訊列 */
    +(cxN?'<div class="cx-n">'+cxN+'</div>':'')+'</div>'
    +(grid?'<div class="cx-g lk">'+grid+'</div>':'')+'</div>' /* v3.77：單欄時靠 order 排成 標題、灰字、改時間、動作列、小灰字；兩欄時動作列在右欄 */
    +nestHtml+'</article>';
}
function syncXpAll(){ var b=document.querySelector('.strip [data-xpall]'); if(!b)return; var any=[].some.call(document.querySelectorAll('.strip .card[data-id]'),function(c){return xp[c.dataset.id]}); b.dataset.xpall=any?'0':'1'; b.textContent=any?'全部收合':'全部展開'; } /* v2.22：逐張展開收合後同步標題列按鈕 */
function lock(on){ document.querySelectorAll('[data-w]').forEach(function(x){ if(x.id==='btn-ask'&&asking)return; x.disabled=on||!!x.dataset.off}); var r=$('btn-rescan'); if(r){ r.disabled=on||(smLock&&!(plan&&plan.wErr)); r.title=smLock?'規劃中：寫入日曆或再按一次「規劃排程」收起後才能重新讀取':''; } var u=$('undo'); if(u)u.disabled=on; var fb=$('btn-find'); if(fb)fb.disabled=smLock; dtLockBtn(); showAsk(); }
