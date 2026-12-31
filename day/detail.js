/* 點開一件事：主要動作、時間、提醒、重要度、更多。寫入一律走共用的動作（commit、moveTo、moveDate、stackOn…） */
'use strict';
NV.find=function(id){ return EVX[id]||null; };
/* 找這件在七天裡的哪一天；等待中的不在任何一天，當今天 */
NV.where=function(id){ for(var i=0;i<model.days.length;i++)if(model.days[i].events.some(function(x){return x.id===id}))return i; return EVX[id]&&EVX[id].waiting?0:-1; };
NV.chip=function(t,on,nv,x,o){ return '<button type="button" class="chp'+(o&&o.cls?' '+o.cls:'')+'" data-w data-nv="'+nv+'" data-x="'+esc(x)+'" aria-pressed="'+!!on+'"'+(o&&o.title?' title="'+esc(o.title)+'"':'')+'>'+t+'</button>'; };
NV.fr=function(k,l,v,body){ var on=NV.ed===k; return '<div class="fr"><button type="button" data-nv="ed" data-x="'+k+'" aria-expanded="'+on+'"><span>'+l+'</span><b>'+v+'</b>'+NV.ic('chev')+'</button>'+(on?'<div class="fb">'+body()+'</div>':'')+'</div>'; };
/* 主按鈕：依這件是什麼決定 */
NV.acts=function(e,day){ var a=[], id=esc(e.id), nv=function(k,t,p){ return '<button type="button" class="b'+(p?' p':'')+'" data-w data-nv="'+k+'" data-x="'+id+'">'+t+'</button>'; }, m=remMsg(e), sch=e.sched&&!schedLate(e), conv=e.kind==='claude'&&((e.v2&&!e.v2rem)||e.fork)&&!e.done&&!e.check;
  if(e.finished){ if(e.selfMark||e.canUntick||e.localDone||e.ignored||e.lvSent)a.push(nv('undone',e.ignored?'取消忽略':'取消完成')); return a; }
  if(e.live&&(e.intr||e.lvFork))a.push(NV.endBtn(e,'b p','結束')); else if(e.live)a.push(NV.reBtn(e,'b p'));
  if(e.lvFork&&!e.check&&!e.done){ a.push(nv('sent','已送出',true)); if(!e.live)a.push(chatBtn(e.project,wtOpener(e),e).replace('class="chatbtn"','class="chatbtn sub"')); return a; }
  if(conv&&!sch&&(!e.live||e.intr))a.push(chatBtn(e.project,wtOpener(e),e));
  if(m)a.push(msgBtn(m).replace('class="mini"','class="b p"'));
  else if(e.kind==='claude'&&e.v2rem&&!e.fork&&!e.done&&!e.check&&!e.liveEv)a.push(lowChat(e));
  if(NV.inStrip(e)&&e.movable&&!e.waiting)a.push(nv('fit',e.stale&&e.pp&&!e.pp.allday?'順延到 '+hm(e.pp.s):'排進下一個空檔',!a.length));
  if(canSelf(e)||e.canTick)a.push(nv('done','做完了',!a.length)); else if(canLocal(e)&&!canIgn(e))a.push(nv('done',e.allday?'做完了':'提前結束',!a.length));
  return a; };
/* 改時間：和舊版按「改時間」寫同樣的內容；j＝哪天，s＝幾點開始（分），d＝多長（分） */
NV.put=function(e,j,s,d,rem){ var day=model.days[j]; if(!e||!e.movable||e.finished)return; if(!(d>0))d=30; var en=s+d; if(en>1440){ note('<span class="err">結束時間超過午夜，請縮短或改到隔天</span>'); return; }
  if(!e.allday&&!e.overdue&&e.date===day.date&&e.s===s&&e.e===en&&rem===undefined){ hint('時間沒有變'); render(); return; }
  var clash=day.events.filter(function(x){return x!==e&&!x.allday&&!x.overdue&&!x.stale&&((!x.finished&&!x.noCount)||x.keepCount)&&!x.holiday&&!x.isLeave&&x.s<en&&x.e>s}).map(function(x){return x.summary});
  return commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:s,e:en},rem:rem}],'改時間到 '+(j?md(day.date)+' ':'')+hm(s)+'–'+hm(en),false,false,clash.length?'和「'+clash.slice(0,2).join('」「')+'」'+(clash.length>2?'等 '+clash.length+' 件':'')+'時間重疊':''); };
/* 排進下一個空檔：先照舊版建議的時段，再依序找放得下的 */
NV.fit=function(id){ var e=EVX[id], j=sel, day=model.days[j]; if(!e||!e.movable||e.finished)return; if(e.stale&&e.pp&&!e.pp.allday)return applyPp(id);
  var s=view.sim[id]||{}, ks=[s.slot].concat(s.pref||[]).concat(day.slots.map(function(x){return x.k})).filter(function(k,i,a){ var x=day.slots.filter(function(y){return y.k===k})[0]; return k&&a.indexOf(k)===i&&x&&!x.fixed&&!(day.date===model.today&&x.w[1]<=nowMin()); }), ok=null;
  for(var i=0;i<ks.length&&!ok;i++){ var ids=colOcc(day,ks[i]).map(function(x){return x.id}).filter(function(x){return x!==id}).concat([id]), r=placeOps(day,ks[i],ids,{id:id},true); if(!r.over&&r.ops.length)ok=ks[i]; }
  if(!ok){ hint((j===0?'今天':NV.dname(j))+'沒有放得下「'+esc(e.title)+'」（'+NV.du(needMin(e))+'）的空檔，可以改天或縮短'); return; } moveTo(id,ok); };
NV.when=function(e,day){ var id=esc(e.id), str=NV.inStrip(e), days=model.days.map(function(d,i){ var k=view.dates.indexOf(d.date), on=e.date===d.date&&!e.overdue; return NV.chip((i===0?'今天':i===1?'明天':'週'+SM.wdName(d.date)+' '+NV.dn2(d.date))+(k===0&&!on?'<small>建議'+(d.work?'，剩 '+NV.du(d.left*60):'')+'</small>':''),on,'wd',d.date,{title:d.work?'剩 '+NV.du(d.left*60):'非工作日'}); }), nx=nextWeekDay();
  if(nx&&!model.days.some(function(d){return d.date===nx}))days.push(NV.chip('下週'+SM.wdName(nx)+' '+NV.dn2(nx),false,'nw',nx)); days.push(NV.chip('選日期…',NV.cust,'cust',''));
  var nm=day.date===model.today?SM.ceil5(nowMin()):SM.wsOf(day.date), s0=str&&(e.allday||e.overdue)?Math.min(Math.max(nm,360),1380):e.s, ts=[], t; for(t=360;t<=1425;t+=15)ts.push(t); if(ts.indexOf(s0)<0)ts.push(s0); ts.sort(function(a,b){return a-b});
  var L=e.allday?SM.EST_OPTS.map(function(h){return Math.round(h*60)}):[15,30,45,60,90,120,180,240], d0=NV.len(e); if(L.indexOf(d0)<0)L.push(d0); L.sort(function(a,b){return a-b});
  return '<span class="m">哪天</span><div class="chs">'+days.join('')+'</div>'+(NV.cust?'<div class="chs"><input type="date" class="inp" id="nv-date" min="'+model.today+'" aria-label="改到哪天"><button type="button" class="b p" data-w data-nv="dgo" data-x="'+id+'">改到這天</button></div>':'')+(!e.allday&&!e.overdue?'<span class="m">換到別天時，上班時間的事會先放進那天的待排</span>':'')
    +'<span class="m">幾點</span><div class="chs"><select class="inp" data-w id="nv-tm" data-x="'+id+'" aria-label="幾點開始">'+(e.allday||e.overdue?'<option value="">選時間</option>':'')+ts.map(function(x){ return '<option value="'+hm(x)+'"'+(x===s0&&!e.allday&&!e.overdue?' selected':'')+'>'+hm(x)+'</option>'; }).join('')+'</select>'+(str?'':NV.chip('早 15 分',false,'nud','-15')+NV.chip('晚 15 分',false,'nud','15'))+'</div>'
    +'<span class="m">多長'+(e.allday&&e.est==null?'（現在是暫估）':'')+'</span><div class="chs">'+L.map(function(m){ return NV.chip(NV.du(m),m===d0&&!(e.allday&&e.est==null),'ln',String(m)); }).join('')+'</div>'; };
NV.whenTxt=function(e){ var i=NV.where(e.id), d=e.date===model.today?'今天':i>0&&model.days[i].date===e.date?NV.dname(i):md(e.date); return (e.allday||e.overdue)?(e.overdue&&!e.openNow?'原本 '+md(e.date):'還沒排時間')+'，'+NV.du(NV.len(e)):d+' '+hm(e.s)+'–'+e.endTime; };
NV.remTxt=function(e){ return e.allday?'排上時間後，前 5 分':remTxt(e.rem).replace(/^提醒 /,'開始前 ').replace(/ 分前$/,' 分')||'未知'; };
NV.more=function(e,day){ var id=esc(e.id), b=[], nv=function(k,t,c){ b.push('<button type="button" data-w data-nv="'+k+'" data-x="'+id+'"'+(c?' class="'+c+'"':'')+'>'+t+'</button>'); }, L=evLinks(e).filter(function(h){ return !/chatbtn|data-gate|data-endp|uzdg/.test(h); });
  if(e.movable&&!e.finished&&!e.allday)nv('back',NV.inStrip(e)?'拿掉時間，留在待排':'放回待排');
  if(e.movable&&!e.finished&&e.stale&&e.pp&&e.pp.allday)nv('pp','改成今天的待排');
  if(!e.finished&&holdCan(e)){ if(HOLDF&&HOLDF.id===e.id)b.push(holdForm(e)); else nv('hold','在等別人，先收起來'); }
  if(!e.finished&&!e.isLeave&&!e.isRev&&!e.oldRev){ if(!e.movable&&e.fixDate)nv('unfix','取消固定'); if(e.movable&&!e.allday&&e.kind!=='claude'&&!e.oldRev&&!e.fmtBad&&!e.overdue&&!e.stale&&(day.date>model.today||e.e>nowMin()))nv('fix',NV.fixArm===e.id?'再按一次，固定在這個時間':'固定在這個時間，規劃時不動它'); }
  var st=e.waiting?'':stackSel(e,day).replace('疊在…','跟另一件同時做…').replace('class="mini"','class="inp"'); if(st)b.push('<div class="mlr">'+st+'</div>');
  var nt=e.waiting?'':noteHtml(e); if(nt)b.push('<div class="mlr">'+nt+'</div>');
  if(canIgn(e))b.push('<div class="mlr">'+ignTk(e)+'</div>');
  if(e.canDelete)b.push('<button type="button" data-w data-del="'+id+'" class="crit">刪掉這筆紀錄</button>');
  L.forEach(function(h){ b.push('<div class="mlr">'+h+'</div>'); });
  if(NV.pcCan(e))nv('pc',NV.isPc(e.opener)?'不用電腦了，照平常的方式開':'這件要用到電腦，開的時候先問我');
  if(NV.openPref()&&!IS_PHONE&&e.kind==='claude')b.push('<button type="button" data-nv="opn">開對話時改用'+(NV.openPref()==='dk'?'瀏覽器':'桌面版')+'</button>');
  return '<div class="ml">'+b.join('')+'</div>'; };
/* 最下面的小字與紅字：借舊版卡片算好的說明（等誰、誰休假、依據、延期幾次、固定原因、內容全文、同對話的提醒） */
NV.notes=function(e,day){ var keep=xp[e.id], h; xp[e.id]=true; try{ h=card(e,NV.col(e,day),day); }finally{ if(keep===undefined)delete xp[e.id]; else xp[e.id]=keep; }
  var t=document.createElement('template'); t.innerHTML=h; var n=t.content.querySelector('.cx-n'), ns=t.content.querySelector('.nest'), nt=n&&n.querySelector('.cx-nt'); if(nt)nt.remove();
  var red=[].slice.call(t.content.querySelectorAll('.cx-n .warnline')).map(function(x){ var y=x.innerHTML; x.remove(); return y; }); if(e.fmtBad&&n){ var c=n.querySelector('.conv'); if(c){ red.unshift(c.innerHTML); c.remove(); } }
  var out=n?n.innerHTML:''; out=out.replace(/(<div class="conv cx-j">)(?:\s*·\s*)+/,'$1').replace(/(?:\s*·\s*)+(<\/div>)/g,'$1').replace(/(?:\s*·\s*){2,}/g,' · ').replace(/<div class="conv cx-j"><\/div>/,'');
  return {red:red,sub:out,nest:ns?ns.innerHTML:''}; };
/* 「依據」是給規則看的說明，收進更多 */
NV.why='';
NV.det=function(){ var e=NV.find(NV.sid); if(!e)return ''; var day=model.days[sel], s=view.sim[e.id], N=NV.notes(e,day), A=NV.acts(e,day), wy=[], mv=e.movable&&!e.finished&&!e.waiting, red=N.red.slice(), late=NV.late(e), tag=e.kind==='claude'?(e.isRev||e.fork?'跟 Claude 一起做':'提醒'):e.isLeave?'請假':e.holiday?'假日':e.movable?'自己做':'固定行程';
  if(e.live&&NV.bad(e))red.unshift(esc(NV.bad(e))); if(e.live&&!e.intr&&!NV.bad(e))late='進行中，已 '+NV.du(e.liveAge); if(e.sched&&!e.done)late=schedLate(e)?'<span class="crit">排程沒回來</span>':'等排程 '+esc(schedTxt(e));
  N.sub=NV.tpl(N.sub,function(c){ [].slice.call(c.querySelectorAll('.conv')).forEach(function(x){ if(/^\s*依據：/.test(x.textContent)&&!x.querySelector('a,button')){ wy.push(x.textContent.trim()); x.remove(); } }); }); var why=mv?'':(e.fixedWhy?'時間不能改：'+e.fixedWhy:e.finished?NV.doneTxt(e):e.waiting?'在等別的事，等到了才排時間':''), sub=[]; if(s&&s.n&&!e.finished)sub.push('建議第 '+s.n+' 件做'); var ut=uzScope(e)&&!e.finished?uzOf(e,null):null; if(ut)sub.push('建議模型 '+esc(ut.model)+(ut.est?'（推估）':'')+'，用量'+ut.usage); if(NV.isPc(e.opener)&&!e.finished&&!(ut&&/要用電腦/.test(ut.model)))sub.push('要用電腦');
  return '<div class="card" data-id="'+esc(e.id)+'"><div class="dh2"><h2>'+esc(NV.nm(dsum(e)).a)+(NV.nm(dsum(e)).b?'<small>'+esc(NV.nm(dsum(e)).b)+'</small>':'')+'</h2><button type="button" class="ic" data-nv="shut" aria-label="關閉">'+NV.ic('x')+'</button></div><p class="m mt0"><span class="dot '+NV.cc(e)+'"></span>'+esc(e.holiday?'假日':e.cal)+'・'+tag+(late?'・'+late:'')+'</p>'
    +(red.length?'<p class="uw">'+red.join('<br>')+'</p>':'')+(A.length?'<div class="acts two">'+A.join('')+'</div>':'')
    +(e.kind==='claude'&&(e.isRev||e.fork)&&!e.finished&&!e.live&&!e.lvFork?'<p class="m un">做完請在那條對話裡打「結案」或「收工」，這裡會自己更新。</p>':'')
    +(mv?NV.fr('w','時間',NV.whenTxt(e),function(){ return NV.when(e,day); })+(e.allday||e.stale?'':NV.fr('r','提醒',NV.remTxt(e),function(){ var m=e.rem&&e.rem.known?(e.rem.mode==='none'?'none':e.rem.mode==='min'?String(e.rem.min):''):''; return '<div class="chs">'+[['none','不提醒'],['0','準時'],['5','前 5 分'],['10','前 10 分'],['15','前 15 分'],['30','前 30 分']].map(function(o){ return NV.chip(o[1],m===o[0],'rem',o[0]); }).join('')+'</div>'; }))
      :'<p class="m wh">'+(e.allday?md(e.date):NV.whenTxt(e))+(why?'<br>'+esc(why):'')+'</p>')
    +(!e.finished&&!e.ro&&!e.holiday&&!e.isLeave&&!e.recur&&!e.liveEv&&e.calId!==ARC_CAL&&(e.kind==='claude'||e.movable)?NV.fr('i','重要度',e.impSet||'照規則，'+((e.rule&&e.rule.imp)||'中'),function(){ return '<div class="chs">'+[['','照規則'],['高','高'],['低','低']].map(function(o){ return NV.chip(o[1],(e.impSet||'')===o[0],'imp',o[0]); }).join('')+'</div>'; }):'')
    +(NV.canCal(e)?NV.fr('c','日曆',esc(e.cal),function(){ return '<div class="chs">'+NV.addCals().map(function(x){ return NV.chip(esc(x[1]),x[0]===e.calId,'cal',x[0]); }).join('')+'</div>'; }):'')
    +NV.fr('m','更多','',function(){ return NV.more(e,day)+(wy.length?'<p class="m un">'+esc(wy.join('；'))+'</p>':''); })
    +(N.nest?'<div class="nest"><p class="m">同一條對話的提醒，一起處理</p>'+N.nest+'</div>':'')+'<div class="sub0">'+(sub.length?'<div class="conv">'+sub.join('・')+'</div>':'')+N.sub+'</div></div>'; };
/* 標完成、取消完成：照這件的種類走舊版那一種寫法 */
NV.done=function(e,on){ var c=function(t,x){ return commit([{type:t,calId:e.calId,id:e.id,ev:e}],x); };
  if(on){ if(canSelf(e))return c('selftick','標記完成（寫回日曆）'); if(e.canTick)return tick(e.id,true); ldone[e.id]=e.date; saveLd(); render(); return note('<span class="ok">已在本機標記完成</span><span>'+esc(e.summary)+'｜只記在這台裝置，日曆未更動</span>'); }
  if(e.lvSent)return c('lvunsent','取消已送出：'+e.title); if(e.ignored){ delete ign[e.id]; saveIgn(); return render(); } if(e.localDone){ delete ldone[e.id]; saveLd(); return render(); } if(e.selfMark)return c('selfuntick','取消完成標記'); return tick(e.id,false); };
