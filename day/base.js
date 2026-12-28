/* 新版畫面共用的小工具與狀態。日曆、空檔、用量都用 schedule/ 那一份程式算，這裡只管畫面 */
'use strict';
var NV={v:'today',d:0,sid:'',sj:0,ed:'',main:'',pop:'',cust:false,ov:''};
NV.I={sort:'<path d="M7 5v14M3.5 15.5L7 19l3.5-3.5M13 7h7M13 12h5M13 17h3"/>',today:'<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',inbox:'<path d="M4 13l2.5-8h11L20 13v6H4zM4 13h5l1 2.5h4L15 13h5"/>',meet:'<path d="M4 5h16v11H11l-4 4v-4H4z"/>',find:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',ok:'<path d="M5 12.5l4.5 4.5L19 7"/>',more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',chev:'<path d="M7 10l5 5 5-5"/>'};
NV.ic=function(k){ return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+NV.I[k]+'</svg>'; };
/* 事情的顏色照日曆分：公司、品牌、個人、家庭 */
NV.cc=function(e){ return 'c-'+({ctx:'g',company:'g',ndess:'n',personal:'p',family:'h',kid:'h'}[e.crole]||'g'); };
/* 給人看的長度：1 小時 30 分 */
NV.du=function(m){ m=Math.round(m); if(m<=0)return '0 分'; var h=Math.floor(m/60), x=m%60; return [h?h+' 小時':'',x?x+' 分':''].filter(Boolean).join(' '); };
/* 電腦：待排、找攤開成幾欄，詳情開在右邊 */
NV.wide=function(){ return window.innerWidth>=1180; };
NV.phone=function(){ return window.innerWidth<=600; };
/* 平板（書桌排法）：直的 port、橫的 land；其他是空字串。橫的只認手指或筆操作的裝置，電腦視窗照電腦版 */
NV.tab=function(){ var w=window.innerWidth, h=window.innerHeight; if(w<=600)return ''; if(w<=980)return 'port'; return w<=1400&&matchMedia('(pointer:coarse)').matches?(w>=h?'land':'port'):''; };
NV.day=function(j){ return model.days[j]; };
NV.dname=function(j){ return j===0?'今天':j===1?'明天':'週'+SM.wdName(model.days[j].date); };
NV.dn2=function(date){ return +date.slice(8,10); };
/* 這件在哪一欄：全天、過期、逾時的算待排，其餘照時段 */
NV.inStrip=function(e){ return !!(e.allday||e.overdue||e.stale); };
NV.col=function(e,day){ return e.stale?'stale':(e.allday||e.overdue)?'all':SM.column(e,day.work,day.church); };
/* 同一對話的提醒收進回訪、同一件的兩筆合成一筆（做法照舊版 render） */
NV.nest=function(day){ var nest={}, ids={};
  day.events.forEach(function(e){ if(!e.isRev||e.finished||!e.owner)return; if(day.events.filter(function(r){return r.isRev&&!r.finished&&r.owner===e.owner}).length>1)return;
    var rems=day.events.filter(function(x){return x!==e&&x.kind==='claude'&&!x.isRev&&!x.fork&&!x.liveEv&&x.owner===e.owner&&!x.finished}); if(rems.length){ nest[e.id]=rems; rems.forEach(function(r){ids[r.id]=e.id}); } });
  day.events.forEach(function(e){ if(e.sameHost)ids[e.id]=e.sameHost; });
  return {nest:nest,ids:ids}; };
/* 舊版的動作要讀 view：哪天、建議順序、收合關係 */
NV.mkView=function(j){ var day=model.days[j], N=NV.nest(day), mv={}, mvf={}, past=day.date===model.today?nowMin():-1;
  day.slots.forEach(function(c){ mv[c.k]=colOcc(day,c.k).filter(function(e){return e.movable&&!e.finished&&!e.grp&&e.s>=past&&!N.ids[e.id]}).map(function(e){return e.id}); mvf[c.k]=mvFull(day,c.k,N.ids); });
  return {day:day,sim:SM.simulate(day.events,day.date,model.today,nowMin(),day.work,day.opt),dates:SM.suggestDates(model.days,day.date),nest:N.nest,nestedIds:N.ids,mv:mv,mvf:mvf}; };
/* 待排清單：和舊版「待安排」同一份、同一個順序 */
NV.strip=function(j){ var day=model.days[j], V=j===NV.vj&&view?view:NV.mkView(j);
  return stripItems(day).filter(function(e){return !V.nestedIds[e.id]&&!e.finished}).sort(function(a,b){ return ((V.sim[a.id]||{}).n||999)-((V.sim[b.id]||{}).n||999); }); };
NV.timed=function(j){ var day=model.days[j], ids=NV.nest(day).ids; return day.events.filter(function(e){ return !e.allday&&!e.overdue&&!e.stale&&!ids[e.id]; }).sort(function(a,b){return a.s-b.s||a.e-b.e}); };
/* 還空多少：各時段剩下的加起來，清晨不算（和舊版的容量同一套） */
NV.slotLeft=function(day,x){ return Math.max(0,SM.slotCap(day.events,x,day.date,model.today,nowMin()).left); };
NV.free=function(j){ var day=model.days[j]; return day.slots.reduce(function(n,x){ return (x.fixed||x.k==='morn')?n:n+NV.slotLeft(day,x); },0); };
NV.full=function(j){ var day=model.days[j], a=0, b=0; day.slots.forEach(function(x){ if(x.fixed||x.k==='morn')return; var c=SM.slotCap(day.events,x,day.date,model.today,nowMin()); a+=c.avail; b+=c.booked; }); return a?Math.min(100,Math.round(b/a*100)):100; };
NV.over=function(j){ var d=model.days[j]; return d.work&&d.left<0?Math.round(-d.left*60):0; };
/* 這件現在的狀況：過期、逾時、排不下、可開（字照舊版） */
NV.late=function(e){ var s=view&&view.sim&&view.sim[e.id]; if(e.finished)return ''; if(e.openNow)return '<span class="good">可以開了</span>'; if(e.overdue){ var n=dayDiff(e.date,model.today); return '<span class="crit">過期'+(n>0?' '+n+' 天':'')+'</span>'; } if(e.stale)return '<span class="crit">過了 '+e.endTime+' 還沒做</span>'; if(s&&s.over)return '<span class="crit">今天排不下</span>'; if(e.wkFrom)return '原排 '+md(e.wkFrom); return ''; };
NV.len=function(e){ return e.allday?Math.round((e.est!=null?e.est:SM.EST_GUESS)*60):e.dur; };
/* 兩行的名稱：任務名一行，第幾步、做什麼一行 */
NV.nb=function(t){ var m=NV.nm(t); return '<b>'+esc(m.a)+'</b>'+(m.b?'<span class="m stp">'+esc(m.b)+'</span>':''); };
/* 整理共用程式產生的小卡：直線改成一般標點 */
NV.tpl=function(h,f){ var t=document.createElement('template'); t.innerHTML=h; f(t.content); return t.innerHTML; };
/* 平板直的：標題旁邊的小標籤，一眼分得出急不急、多久、用哪個模型（開場白有寫才有）、哪個專案（沒有專案才寫日曆，左邊色條已經分得出日曆）、在等誰 */
NV.tags=function(e){ var L=[], t=function(c,h){ L.push('<span class="tg '+c+'">'+h+'</span>'); }, l=NV.late(e), ps=peerSt(e,view&&view.day?view.day.date:null); if(l)t(/class="crit"/.test(l)?'t-c':'',l); if(e.rule&&e.rule.imp==='高')t('t-i','重要'); t('',(e.allday&&e.est==null?'約 ':'')+NV.du(NV.len(e))); var md0=uzPgModel(e); if(md0)t('t-m',esc(md0)); t('t-k','<i class="dot '+NV.cc(e)+'"></i>'+esc(e.project||e.cal)); if(ps)t(ps[1]?'t-c':'',esc(ps[0])); return '<span class="m tgs">'+L.join('')+'</span>'; };
NV.row=function(e,o){ o=o||{}; var bits=[NV.late(e),NV.du(NV.len(e))+(e.allday&&e.est==null?'（暫估）':''),esc(e.cal)]; var ps=peerSt(e,view&&view.day?view.day.date:null); if(ps)bits.push('<span class="'+(ps[1]?'crit':'')+'">'+esc(ps[0])+'</span>');
  if(e.rule&&e.rule.imp==='高')bits.push('重要');
  var add=e.movable&&!e.finished, sub=o.tag?NV.tags(e):'<span class="m">'+bits.filter(Boolean).map(function(b){ return '<span class="nw">'+b+'</span>'; }).join('・<wbr>')+'</span>';
  return '<div class="it"'+(add?' draggable="true" data-dr="'+esc(e.id)+'"':'')+' data-row="'+esc(e.id)+'"><span class="dot '+NV.cc(e)+'"></span><button type="button" class="x" data-nv="sel" data-x="'+esc(e.id)+'">'+(o.tag?'<span class="nms">'+NV.nb(dsum(e))+'</span>':NV.nb(dsum(e)))+sub+'</button>'
    +(add?'<button type="button" class="ic" data-w data-nv="fit" data-x="'+esc(e.id)+'" aria-label="把'+esc(e.title)+'排進下一個空檔" title="排進下一個空檔">'+NV.ic('plus')+'</button>':'')+'</div>'; };
/* 開對話：第一次問桌面版或瀏覽器，之後記在這台 */
NV.OPEN_KEY='tools-day-open-v1';
NV.openPref=function(v){ try{ if(v!==undefined){ if(v)localStorage.setItem(NV.OPEN_KEY,v); else localStorage.removeItem(NV.OPEN_KEY); } var x=localStorage.getItem(NV.OPEN_KEY); return x==='dk'||x==='web'?x:''; }catch(_){ return ''; } };
NV.THEME_KEY='tools-day-theme-v1';
NV.dark=function(){ var t=document.documentElement.dataset.theme; return t?t==='dark':!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches); };
NV.theme=function(t){ if(t)document.documentElement.dataset.theme=t; else delete document.documentElement.dataset.theme; document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){ if(!m.dataset.o)m.dataset.o=m.content; m.content=t?(t==='dark'?'#111512':'#F3F6F1'):m.dataset.o; }); };
try{ (function(t){ if(t==='dark'||t==='light')NV.theme(t); else if(/SamsungBrowser/.test(navigator.userAgent))NV.theme('dark'); /* 三星瀏覽器會把淺色頁硬轉成深色、顏色全跑掉，所以直接給深色版；更多裡可以換回淺色 */ })(localStorage.getItem(NV.THEME_KEY)); }catch(_){}
