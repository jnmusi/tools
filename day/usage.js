/* 用量卡：今天還能用（大字）、這週還剩、照理、預估、這週走勢。數字全部來自 schedule/ui-usage.js，這裡不另算規則 */
'use strict';
NV.uz=function(){ var o=uzlState(), L=o.L, E=o.E, r=function(n){ return Math.max(0,Math.min(100,n)); };
  if(!L||L.u==null)return {none:true,o:o,left:UZ_FULL};
  var u=uzState(E?E.u:L.u).u; if(u==null)u=Math.round(L.u); u=r(u);
  var nt=SM.nowTaipei(), lk=uzLock(model.today,u), ex=uzExp(nt), pj=u>=UZ_FULL?uzProj(u,nt):uzProj(L.u,L.dt+' '+L.at);
  var w={u:u}, rv0=uzReview(w,uzClock()), dn=rv0?uzDone(uzCycle(nt)):null, rv=(rv0&&dn&&u<dn.u+UZ_REDO)?null:rv0;
  var age=o.age, at=(L.dt===model.today?'':md(L.dt)+' ')+L.at;
  /* dy：大字與圓圈用的今天剩幾點，可以是負數；起床前就用到 95 的日子拿 95 減已用；週五重置後到睡前沒有停止點，是 null。arc：今天的份用掉幾成 */
  var gone=!!(lk&&lk.n==null), dy=gone?UZ_FULL-u:lk?Math.round(lk.n-u):null, sh=lk&&!gone?lk.n-lk.base:0, arc=dy==null?0:gone||dy<0?1:sh>0?Math.max(0,Math.min(1,(u-lk.base)/sh)):1;
  return {dy:dy,gone:gone,bad:gone||(dy!=null&&dy<0),arc:arc,o:o,L:L,E:E,u:u,est:!!(E&&E.n>0),left:Math.max(0,UZ_FULL-u),ex:ex==null?null:r(ex),st:lk&&lk.n!=null?r(lk.n):null,lk:lk,td:lk&&lk.n!=null?lk.n-u:null,df:ex==null?null:u-ex,pj:pj,rv:rv,rv0:rv0,dn:dn,at:at,age:age,need:o.need||(age>=UZL_STALE&&o.c.n>=1),w:w}; };
NV.uNum=function(n){ return n<0?'\u2212'+(-n):String(n); };
/* 圓圈的朗讀字：電腦、手機、平板同一句 */
NV.uSay=function(z){ return 'Claude 用量'+(z.none?'，這週還沒記':(z.dy==null?'':z.dy<0?'，今天多用了 '+(-z.dy)+' 點':'，今天還能用 '+z.dy+' 點')+'，這週還剩 '+z.left+' 點'+(z.need?'，該更新了':'')); };
NV.uGauge=function(z){ var p=[]; if(z.st!=null&&z.u<z.st)p.push('<i class="d" style="left:'+z.u+'%;width:'+(z.st-z.u)+'%"></i>');
  p.push('<i class="u" style="width:'+(z.st!=null?Math.min(z.u,z.st):z.u)+'%"></i>'); if(z.st!=null&&z.u>z.st)p.push('<i class="o" style="left:'+z.st+'%;width:'+(z.u-z.st)+'%"></i>');
  return '<div class="ga" role="img" aria-label="已用 '+z.u+'%'+(z.ex!=null?'，照理 '+z.ex+'%':'')+(z.st!=null?'，今天停在 '+z.st+'%':'')+'，滿額 95%"><div class="q">'+p.join('')+'<i class="z"></i></div>'+(z.ex!=null?'<u style="left:'+z.ex+'%"></u><em style="left:'+Math.max(9,Math.min(91,z.ex))+'%">照理 '+z.ex+'</em>':'')+'</div>'; };
NV.uFacts=function(z){ var rows=[], row=function(k,v,hot,sw){ rows.push('<div><span>'+(sw?'<i class="sw"></i>':'')+k+'</span><b'+(hot?' class="hot"':'')+'>'+v+'</b></div>'); };
  if(z.dy!=null)row('這週還剩',z.left+' 點',z.left<10);
  if(z.td!=null)row('今天用到這裡就停',z.st+'%',false,true); else if(z.gone)row('今天的額度','早上就已經用完',true);
  if(z.df!=null)row('跟平均進度比',z.df>0?'快了 '+z.df+' 點':z.df<0?'慢了 '+(-z.df)+' 點':'剛好',z.df>=UZ_AHEAD);
  if(z.pj)row(z.u>=UZ_FULL?'到 100% 為止':'照目前速度',esc(z.pj.outS),z.pj.hot);
  return '<div class="uf">'+rows.join('')+'</div>'; };
/* 說明行：該降模型、今天還沒記、本週已檢討過 */
NV.uNotes=function(z){ var h=uzDgLine().replace(/class="[^"]*"/g,'class="uw"'); if(z.u>=UZ_FULL&&z.pj)h+='<p class="uw">'+esc(z.pj.out)+'</p>'; if(z.rv0&&!z.rv&&z.dn)h+='<p class="m un">本週已檢討：'+esc(z.dn.name)+'（'+(z.dn.done?'已結案':'進行中')+'）</p>'; return h; };
NV.uReview=function(z){ if(!z.rv&&!(z.pj&&z.pj.hit!=null&&!z.dn))return ''; var rv=z.rv||(function(c){ return {u:z.u,days:Math.floor(c.left/1440),left:c.left}; })(uzClock());
  return '<div class="urv">'+chatBtn0(PJ.usage_review,uzReviewText(rv,z.w,z.L,z.E,z.o,z.at)).replace('>開對話<','>開用量檢討對話<')+'</div>'; };
NV.uForm=function(z){ var lk=z.L?z.L.dt+' '+z.L.at:''; if(!uzlF||(!uzlF.edit&&uzlF.k!==lk)){ uzlF=uzlPre(z.o); uzlF.k=lk; } var off=writing||uzlBusy;
  return '<input type="number" class="inp" data-uzlf="u" min="0" max="100" step="1" inputmode="numeric" aria-label="現在用了幾 %" placeholder="%" value="'+esc(uzlF.u||'')+'"'+(off?' disabled':'')+'><button type="button" class="b" data-uzl="rec"'+(off?' disabled':'')+'>記錄</button>'; };
NV.uHead=function(z,x){ return '<div class="uh"><h2>Claude 用量</h2>'+NV.uForm(z)+(x||'')+'</div>'+(z.none?'<p class="uw">這週還沒有用量紀錄，先記一筆。</p>'
  :'<div class="ub"><span>'+(z.dy==null?'這週還剩':'今天還能用')+'</span><b class="'+((z.dy==null?z.left<10:z.bad)?'hot':'')+'">'+(z.dy==null?z.left:NV.uNum(z.dy))+'</b><span>點</span><span class="m">'+(z.dy>0?'約 '+Math.floor(z.dy/UZ_BAR+1e-9)+' 條對話<br>':'')+'已用 '+z.u+'%'+(z.est?'（推估）':'')+'<br>'+(z.need?'<b class="crit">該更新了</b>，':'')+'<span>'+esc(z.at)+' 記錄</span></span></div>'+NV.uGauge(z)+NV.uFacts(z)+NV.uNotes(z)+NV.uReview(z)); };
NV.uCard=function(){ var z=NV.uz(); return '<div class="uc" data-uc="1">'+NV.uHead(z)+(z.none?'':'<button type="button" class="b um" data-nv="pop" data-x="usage">看這週走勢</button>')+'</div>'; };
/* 手機右上角的小圓圈（看今天時）：一圈是今天的份，走過的弧是今天用掉的，中間是今天還能用幾點；超過時整圈與數字轉紅，今天沒有停止點時寫「－」；點了看全部。紅點＝該記一筆 */
NV.uRing=function(){ var z=NV.uz(), R=19, C=2*Math.PI*R, u=z.none?0:z.arc;
  return '<button type="button" class="ug'+(z.none?' none':z.bad?' low':'')+'" data-nv="pop" data-x="usage" aria-label="'+NV.uSay(z)+'"><svg viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="t" cx="22" cy="22" r="'+R+'"/>'+(u?'<circle class="a" cx="22" cy="22" r="'+R+'" transform="rotate(-90 22 22)" stroke-dasharray="'+(u*C).toFixed(1)+' '+C.toFixed(1)+'"/>':'')+'</svg><span>'+(z.none?'<b class="w">記</b>':'<b'+(z.dy!=null&&NV.uNum(z.dy).length>2?' class="s"':'')+'>'+(z.dy==null?'－':NV.uNum(z.dy))+'</b>')+'</span>'+(z.need||z.none?'<i></i>':'')+'</button>'; };
/* 這週走勢：粗線是每次記錄，虛線是照目前速度，細點線是平均用到週五剛好 95% */
NV.uChart=function(z){ var cy=uzCycle(), a=uzlTs(cy+' 21:00'), b=a+10080, nt=SM.nowTaipei(), now=uzlTs(nt), X=function(t){ return 30+(t-a)/10080*300; }, Y=function(v){ return 150-v*1.3; }, S=function(m){ return new Date(m*60000).toISOString().slice(0,16).replace('T',' '); };
  var line=function(p){ return p.map(function(q){ return X(q[0]).toFixed(1)+','+Y(q[1]).toFixed(1); }).join(' '); }, pts=uzPts(cy).map(function(p){ return [p.m,p.u]; }), E=[], t; if(now>pts[pts.length-1][0])pts.push([now,z.u]);
  for(t=a+360;t<b;t+=360){ var x=uzExp(S(t)); if(x!=null)E.push([t,x]); } E.unshift([a,0]); E.push([b,UZ_FULL]);
  var P=[[now,z.u]]; if(z.pj){ if(z.pj.hit!=null&&z.u<UZ_FULL)P.push([z.pj.hit,UZ_FULL]); P.push([b,Math.min(108,Math.max(z.u,z.pj.n))]); }
  return '<svg class="ch" viewBox="0 0 348 178" role="img" aria-label="這週走勢：已用 '+z.u+'%'+(z.pj?'，'+esc(z.pj.outS):'')+'"><line x1="30" x2="330" y1="'+Y(95)+'" y2="'+Y(95)+'" stroke="var(--crit)" stroke-width="1.5"/><text x="0" y="'+(Y(95)+4)+'">95</text><text x="8" y="'+(Y(0)+4)+'">0</text><line x1="30" x2="330" y1="'+Y(0)+'" y2="'+Y(0)+'" stroke="var(--line)" stroke-width="1.5"/>'
    +'<polyline points="'+line(E)+'" fill="none" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="2 4"/><polyline points="'+line(P)+'" fill="none" stroke="var(--sun)" stroke-width="4" stroke-dasharray="7 5" stroke-linecap="round"/><polyline points="'+line(pts)+'" fill="none" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+X(now)+'" cy="'+Y(z.u)+'" r="6" fill="var(--ink)"/>'
    +[1,2,3,4,5,6,7].map(function(k){ var d=SM.addDays(cy,k); return '<text x="'+X(uzlTs(d+' 12:00')).toFixed(1)+'" y="172" text-anchor="middle">'+SM.wdName(d)+'</text>'; }).join('')+'</svg>'; };
NV.uPop=function(){ var z=NV.uz(), c=uzClock(); return NV.uHead(z,'<button type="button" class="ic" data-nv="close" aria-label="關閉">'+NV.ic('x')+'</button>')+'<p class="m un">週五 21:00 重置，還有 '+String(c.rest).replace(/ 時/g,' 小時')+'</p>'+(z.none?'':'<div class="sh"><h2>這週走勢</h2></div>'+NV.uChart(z)+'<p class="m">粗線是已用，虛線是照目前速度，細點線是平均用到週五剛好 95%。</p>'); };
