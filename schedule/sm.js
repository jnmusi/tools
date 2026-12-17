/* 行程管理器 GitHub 版 v1.2.6（規格 v4.46；v1.2.6：晨間不排；v1.2.5：RS 加日期固定預留，預留區段不讓任何事疊上）；原 v1.1.0 註記：對應 Claude 版 v3.89、規格 v4.32；改版歷程見 git log 與 Drive 機制變更紀錄 */
/* 純邏輯：SM（解析事件、時段、寫入內容）與 RS（規則排程）；一般 script，載入前 window.SETTINGS 必須已備好 */
(function(){ function upd(){ var p=document.getElementById('pin'); if(p)document.documentElement.style.setProperty('--pin-h',p.offsetHeight+'px'); } try{ var p=document.getElementById('pin'); if(p&&window.ResizeObserver)new ResizeObserver(upd).observe(p); }catch(_){} window.addEventListener('resize',upd); upd(); })(); /* v1.85：排法標頭貼在凍結頁首下方 */
/* v3.25 規格【三】第 1 條：日期頁籤捲過原位後縮成一行；縮小省下的高度補在下方，畫面不跳 */
function daysStick(){ try{ var d=document.querySelector('#app>.days'); if(!d)return; var pin=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pin-h'))||0, was=d.classList.contains('stuck');
  if(!was)d.dataset.h0=d.offsetHeight; var on=window.scrollY>0&&d.getBoundingClientRect().top<=pin+0.5;
  if(on!==was){ d.classList.toggle('stuck',on); d.style.marginBottom=''; }
  if(on){ var h0=+d.dataset.h0||d.offsetHeight, h1=d.offsetHeight, mb=parseFloat(getComputedStyle(d).marginBottom)||0; if(!d.style.marginBottom&&h0>h1)d.style.marginBottom=(mb+h0-h1)+'px'; document.documentElement.style.setProperty('--days-h',h1+'px'); }
  else document.documentElement.style.setProperty('--days-h',Math.min(48,d.offsetHeight)+'px'); }catch(_){} }
window.addEventListener('scroll',function(){ if(window.requestAnimationFrame)requestAnimationFrame(daysStick); else daysStick(); },{passive:true}); window.addEventListener('resize',daysStick);
/* ========== 行程管理器：純邏輯（無 DOM，可在 node 測試） ========== */
var SM=(function(){
'use strict';
/* 網頁版：所有個人設定（日曆、人名、作息、關鍵字、專案、網址）來自設定試算表，由 boot.js 登入後讀好放在 window.SETTINGS，再載入本檔 */
var S=window.SETTINGS; if(!S)throw new Error('SETTINGS 尚未載入');
var RT=S.rt; /* 作息（分鐘）：routine 分頁 */
var LBL={holiday:'假日'}; Object.keys(S.cal).forEach(function(k){ LBL[k]=S.cal[k].name; }); /* 日曆顯示名；邏輯一律比 role */
var CALS=S.cals; /* 六本日曆，依 role 順序：ctx、personal、kid、ndess、company、family（第 0 本公司日曆、第 1 本個人日曆）；kid、company、family 唯讀 */
var HOLIDAY_CAL='zh-tw.taiwan#holiday@group.v.calendar.google.com';
var SELF=S.selfEmail;
var LEGACY_RE=/來源對話[：:]|存檔摘要[：:]|完整摘要與行動方案/;
var AM=RT.am.slice(), PM=RT.pm.slice(), EVE_WORK=RT.eveWork; /* v1.13：工作日晚上從設定的時刻起才排 */ /* 上午、下午上班時段與一天工時來自設定 */
/* 欄位時段：工作日 晨間｜上午｜下午｜晚上；非工作日 上午｜下午｜晚上（v1.2） */
var SLOTS_WORK=[{k:'morn',t:'晨間',w:RT.slotWorkMorn.slice()},{k:'am',t:'上午',w:RT.am.slice()},{k:'pm',t:'下午',w:RT.pm.slice()},{k:'eve',t:'晚上',w:RT.slotWorkEve.slice()}];
var SLOTS_REST=[{k:'am',t:'上午',w:RT.slotRestAm.slice()},{k:'pm',t:'下午',w:RT.slotRestPm.slice()},{k:'eve',t:'晚上',w:RT.slotRestEve.slice()}];
var LUNCHOT_RE=/^\s*午休加班\s*(\d+)\s*分/, EVEOT_RE=/^\s*晚上加班\s*(\d+)\s*分/, EARLY_RE=/^\s*提前下班/; /* v3.27：晚上加班紀錄（規格【八】第 1 條 (6)） */ /* v1.41：午休加班紀錄、提前下班（比照請假扣下午） */
function lunchWin(date){ return weekday(date)===RT.lunchMonWd?RT.lunchMon.slice():RT.lunchOther.slice(); } /* 週一午休 HH:MM–HH:MM（不論有無 OP；OP 會議 HH:MM 起，HH:MM–HH:MM 為 OP 估計），其他平日 HH:MM–HH:MM */
function lvSentOf(dsc){ var t=String(dsc||'').replace(/<br\s*\/?>/gi,'\n'), re=/(?:^|\n)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+\d{1,2}:\d{2}[ \t]*(?:行程管理器|對話)(標記|取消)已送出/g, m, last=''; while((m=re.exec(t)))last=m[1]; return last==='標記'; } /* v1.99：本頁勾選或請假對話回報都算；以最後一行為準 */
var SAME_LINE_RE=/^[ \t]*\d{4}-\d{2}-\d{2} \d{2}:\d{2} 行程管理器標記同一件：([A-Za-z0-9_]+)（[^\n]*$/gm; /* v3.09 規格【八】第 1 條 (13)：同一件標記行 */
function sameTxt(d){ return String(d||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&'); }
function sameOf(d){ var t=sameTxt(d), m, last=null; SAME_LINE_RE.lastIndex=0; while((m=SAME_LINE_RE.exec(t)))last=m[1]; return last; }
function sameStrip(d){ d=String(d||''); if(/<br\s*\/?>|<\/p>|<\/div>/i.test(d))return d.replace(/(<br\s*\/?>)?[ \t]*\d{4}-\d{2}-\d{2} \d{2}:\d{2} 行程管理器標記同一件：[A-Za-z0-9_]+（[^<]*/g,''); return d.replace(/\n?[ \t]*\d{4}-\d{2}-\d{2} \d{2}:\d{2} 行程管理器標記同一件：[A-Za-z0-9_]+（[^\n]*/g,'').replace(/^\n/,''); }
var LVMARK_RE=/^\s*（請假）/, LVREC_RE=new RegExp('^\\s*（請假）('+S.kw.leaveRecords.map(function(r){ return reEsc(r.key); }).join('|')+')\\s*$'), LVFORK_RE=/^\s*開[：:](?:請假|加班申請)\s/, OTFORK_RE=/^\s*開[：:]加班申請\s/, NEXT_RE=/接著談(?:（\d+ 件）)?\s*$/, NEXT_DESC_RE=/(?:^|\n)來源會議：[^\n]+/, /* v3.27 規格【八】第 1 條 (14)：下次約定事件 */ LV_RE=new RegExp(S.kw.leave); /* v1.97：請假標註——家庭日曆標題前加「（請假）」；小孩課程、小孩課程沒有事件，建全天「（請假）小孩課程／小孩課程」紀錄；「開：請假 …」是請假對話的開對話事件 */
function reEsc(s){ return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }
var WS_TITLE='上班 '+hm(RT.wsAlt), WS_RE=new RegExp('^\\s*上班\\s*'+pad(Math.floor(RT.wsAlt/60))+'[:：]'+pad(RT.wsAlt%60)), WSMAP={}; function setWs(m){ WSMAP=m||{}; } function wsOf(d){ return WSMAP[d]||RT.wsDef; } /* v2.33：上班起點，預設 HH:MM；公司日曆全天「上班 HH:MM」＝HH:MM 起、HH:MM 止 */
var NULV_RE=/^\s*(.+?)\s*\[([^\[\]]+)\]\s*$/, NUSELF_RE=new RegExp(String(S.nueipSelf).trim().split(/\s+/).map(reEsc).join('\\s*'),'i'); /* v2.61 規格【二】第 1 條：人資系統 同步到公司帳號日曆的事件，標題「中文名 英文名 [類別]」；v2.82：類別為請假、以「假」結尾或含「休」＝請假，加班另判 */
function nuKindLv(k){ return k==='請假'||/假$/.test(k)||/休/.test(k)||/leave/i.test(k)||k==='員工旅遊'; } /* v2.83：照 人資系統 假別選單（Annual Leave、病假、事假、公假、員工旅遊、陪產檢及陪產假、喪假、婚假、補休/調休）；英文含 Leave 與員工旅遊也算 */ function nuUnkLog(k,t){ try{ var a=JSON.parse(localStorage.getItem('tools-schedule-nu-unk')||'[]')||[]; if(a.indexOf(k)>=0)return; a.push(k); localStorage.setItem('tools-schedule-nu-unk',JSON.stringify(a.slice(-20))); }catch(_){ return; } logErr('NUEIP 標示','認不得的類別「'+k+'」：'+t+'，照固定行程處理，請補規則'); } /* v2.82 規格【二】第 1 條 */
/* v2.67 規格【八】第 1 條 (12)：代記星星提醒（個人日曆）。範本照抄上游事件「開：行程管理器提醒配偶代填星星紀錄」現值（星星管理室 v1.19 對齊），內容由 家庭專案 星星整理定 */
var PXKEEP_LINE='（請假後仍不在家，保留）', PXKEEP_RE=/(?:^|\n)[ \t]*（請假後仍不在家，保留）[ \t]*(?=\n|$)/; /* v3.91 規格 v4.40【八】第 1 條 (12)：請假時勾「那晚我還是不在家」的代記提醒，說明末加這行，收尾不因那晚沒有符合的家庭事件刪除 */
var PX_RE=/^\s*代記星星\s+(\d{2})\/(\d{2})\s*(早|晚)\s*$/, PX_TPL={M:S.tpl.starM,N:S.tpl.starN};  /* v3.21 規格 v3.62【八】第 1 條 (12)：多行範本加星星算法 */
function pxTitle(d,sl){ return '代記星星 '+md(d)+' '+(sl==='M'?'早':'晚'); }
function pxDesc(d,sl){ return PX_TPL[sl].replace('__/__',md(d)); }
var LEAVE_RE=/^\s*請假/, MAKEUP_RE=/^\s*補班/, ALARM_RE=/^\s*設鬧鐘/, NOCHURCH_RE=new RegExp(S.kw.noChurch), NOOP_RE=new RegExp(S.kw.noOp,'i');
var NOCHURCH_T=S.kw.noChurch.replace(/^\^/,'').replace(/\\s\*/g,'').trim(), NOOP_T=S.kw.noOp.replace(/^\^/,'').replace(/^\\s\*/,'').replace(/\\s\*/g,' ').trim(); /* 建事件用的標題，由比對規則還原 */
var OP_END=RT.op.e; /* v1.6：週一 OP 開到 HH:MM，下午從 HH:MM 起算；公司日曆有全天「不開 OP」就照常 HH:MM */
var ALARM_PARSE=/^\s*設鬧鐘\s*(\d{2}:\d{2})（(\d{2})\/(\d{2}) 早起）/;
var EST_OPTS=[0.25,0.5,0.75,1,1.5,2,3,4], EST_GUESS=0.5;
var STAR_RE=/^\s*([MN])\s*\+\s*(\d+)\s*$/i;

/* ---- 沿用儀表板 v2.13：工具函式 ---- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function pad(n){return String(n).padStart(2,'0')}
function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function md(s){return s?s.slice(5,7)+'/'+s.slice(8,10):'—'}
function addDays(s,n){var d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return ymd(d)}
function eventDate(ev){ /* 全天事件 start.date 形如 2026-10-06T00:00:00Z，取前十碼；有時間的事件用 dateTime 的台北日期 */
  var s=ev.start||{}; if(s.date) return {date:String(s.date).slice(0,10),time:null,allday:true};
  if(s.dateTime){var m=String(s.dateTime).match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/); if(m) return {date:m[1],time:m[2]+':'+m[3],allday:false};}
  return {date:'',time:null,allday:true};
}
var MARK_RE=/(\d{4}-\d{2}-\d{2})(?:\s+\d{1,2}:\d{2})?\s*(開工|收工|儀表板|行程管理器)\s*標記完成[，,]?\s*(?:待回對話覆核)?[：:]?\s*([^\n<]*)/;
var SRC_RE=/docs\.google\.com|claude\.ai\/|\.md\b/; /* B 類事件有對話來源（摘要、工作檔或 Claude 連結），打勾時要加待覆核 */
var MARK_RE_G=new RegExp(MARK_RE.source,'g');
function nowTaipei(d){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d||new Date()).forEach(function(x){p[x.type]=x.value}); return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute; }
function insertLine(dsc,line){ /* 插在「對話：」錨點行之前，讓說明最後兩行維持錨點與工作檔；沒有錨點行就加在最後 */
  dsc=dsc||''; var html=/<br\s*\/?>|<\/p>|<\/div>/i.test(dsc);
  if(html){ var hm=dsc.match(/(^|<br\s*\/?>|<p[^>]*>|<div[^>]*>)\s*對話[：:]/i); if(hm){ var at=hm.index+hm[1].length; return dsc.slice(0,at)+esc(line)+'<br>'+dsc.slice(at); } return dsc+(dsc?'<br>':'')+esc(line); }
  var pm=dsc.match(/(^|\n)[ \t]*對話[：:]/); if(pm){ var at2=pm.index+pm[1].length; return dsc.slice(0,at2)+line+'\n'+dsc.slice(at2); }
  return dsc+(dsc?'\n':'')+line; }
/* v2.10 規格【八】第 7 條：排程備註行。解析一律用去掉備註行的說明；寫入仍以 get_event 全文為底 */
var FZN_RE=/(?:^|\n|<br\s*\/?>|<\/?p[^>]*>|<\/?div[^>]*>)[ \t]*(\d{4}-\d{2}-\d{2})[ \t]+凍結備註[：:][ \t]*([^\n<]*)/gi;
function fzNoteLast(dsc){ var re=new RegExp(FZN_RE.source,'gi'), m, o=null; while((m=re.exec(dsc||'')))o={date:m[1],text:m[2].replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').trim()}; return o&&o.text?o:null; } /* v2.75 規格【十七】第 10 條：只取最新一行 */
var NOTE_RE=/(^|\n|<br\s*\/?>|<\/?p[^>]*>|<\/?div[^>]*>)[ \t]*(\d{4}-\d{2}-\d{2})[ \t]+排程備註[：:][ \t]*([^\n<]*)/i;
function stripNotes(dsc){ dsc=dsc||''; var m; while((m=dsc.match(NOTE_RE))){ var at=m.index+m[1].length, end=m.index+m[0].length, sep=dsc.slice(end).match(/^(\r?\n|<br\s*\/?>)/i); if(sep)end+=sep[0].length; else if(m[1]&&/^(\n|<br)/i.test(m[1]))at=m.index; dsc=dsc.slice(0,at)+dsc.slice(end); } return dsc; }
function lastNote(dsc){ var re=new RegExp(NOTE_RE.source,'gi'), m, o=null; while((m=re.exec(dsc||'')))o={date:m[2],text:m[3].replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').trim()}; return o; }
function noteClean(t){ return String(t==null?'':t).replace(/\s*[\r\n]+\s*/g,' ').replace(/</g,'＜').replace(/>/g,'＞').trim(); }
function lastOrigColor(dsc){ var ms=(dsc||'').match(/(?:儀表板|行程管理器)標記完成[^\n<]*?（原色：([^）]*)）/g)||[]; if(!ms.length)return null; var v=ms[ms.length-1].match(/（原色：([^）]*)）/)[1].trim(); return v; }

/* ---- 時間 ---- */
function hm(min){return pad(Math.floor(min/60))+':'+pad(min%60)}
function toMin(t){var m=String(t).match(/(\d{2}):(\d{2})/);return m?(+m[1])*60+(+m[2]):0}
function iso(date,min){return date+'T'+hm(min)+':00+08:00'}
function dayIso(date){return date+'T00:00:00Z'} /* 全天寫法同 session-save：UTC 零點 */
function weekday(date){return new Date(date+'T00:00:00').getDay()}
function wdName(date){return '日一二三四五六'[weekday(date)]}
function fmtH(h){return (Math.round(h*100)/100).toString()}

/* ---- 預計工時行 ---- */
var EST_RE=/(^|\n|<br\s*\/?>|<\/?p[^>]*>|<\/?div[^>]*>)[ \t]*預計工時[：:]\s*([\d.]+)\s*小時[^\n<]*/i;
function getEst(dsc){var m=(dsc||'').match(EST_RE);return m?parseFloat(m[2]):null}
function removeEst(dsc){ dsc=dsc||''; var m=dsc.match(EST_RE); if(!m)return dsc;
  var at=m.index+m[1].length, end=m.index+m[0].length, rest=dsc.slice(end), sep=rest.match(/^(\r?\n|<br\s*\/?>)/i);
  if(sep)end+=sep[0].length; else if(m[1]&&/^(\n|<br)/i.test(m[1])){at=m.index;}
  return dsc.slice(0,at)+dsc.slice(end); }
var APPT_RE=/牙醫|診所|回診|門診|看診|眼科|醫院|復健|健檢|預約/; /* v2.68 */ var APPT_RE_R=/牙醫|診所|回診|門診|看診|眼科|醫院|復健|健檢/; /* v2.97：Claude 行動提醒不看「預約」，提醒寫「預約」多半是要去預約 */
var FIX_RE=/(^|\n|<br\s*\/?>|<\/?p[^>]*>|<\/?div[^>]*>)[ \t]*日期固定(?:[：:][^\n<]*)?(?=$|\n|<)/i; /* v1.74：說明裡有「日期固定」一行＝這天發生的事，不進待安排、不改期 */
function hasFix(dsc){ return FIX_RE.test(dsc||''); }
function removeFix(dsc){ dsc=dsc||''; var m=dsc.match(FIX_RE); if(!m)return dsc; var at=m.index+m[1].length, end=m.index+m[0].length, rest=dsc.slice(end), sep=rest.match(/^(\r?\n|<br\s*\/?>)/i); if(sep)end+=sep[0].length; else if(m[1]&&/^(\n|<br)/i.test(m[1])){at=m.index;} return dsc.slice(0,at)+dsc.slice(end); }
/* v3.85 規格【十八】第 12 條：說明一行「等候：<對象>｜<事由>｜追 MM/DD」＝不經會議的等待（事由、「｜追 MM/DD」可省）；判讀比照日期固定行（行首、全形或半形冒號、可夾在 <br> 或標籤間），是機器行 */
var HOLD_RE=/(^|\n|<br\s*\/?>|<\/?p[^>]*>|<\/?div[^>]*>)[ \t]*等候[：:][ \t]*([^\n<]*)/i, HOLD_CH_RE=/^\s*追\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/;
function hasHold(dsc){ return HOLD_RE.test(dsc||''); }
function holdOf(dsc,today){ var m=String(dsc||'').match(HOLD_RE); if(!m)return null; var ps=decEnt(m[2]).split(/[｜|]/).map(function(x){ return x.trim(); }), who=ps.shift()||'', ch='', why=[]; ps.forEach(function(p){ var c=p.match(HOLD_CH_RE); if(c)ch=pad(+c[1])+'/'+pad(+c[2]); else if(p)why.push(p); }); return {who:who,why:why.join('｜'),chMd:ch,chase:ch?adjDate(ch,today||nowTaipei().slice(0,10)):''}; } /* 追蹤日年份取離今天半年內那一年 */
function removeHold(dsc){ dsc=dsc||''; var m; while((m=dsc.match(HOLD_RE))){ var at=m.index+m[1].length, end=m.index+m[0].length, sep=dsc.slice(end).match(/^(\r?\n|<br\s*\/?>)/i); if(sep)end+=sep[0].length; else if(m[1]&&/^(\n|<br)/i.test(m[1]))at=m.index; dsc=dsc.slice(0,at)+dsc.slice(end); } return dsc; }
function holdLine(who,why,chMd){ var c=function(x){ return noteClean(x).replace(/[｜|]/g,'／'); }, w=c(why||''); return '等候：'+c(who)+(w?'｜'+w:'')+(chMd?'｜追 '+chMd:''); }
function setHoldChase(dsc,chMd){ dsc=dsc||''; var m=dsc.match(HOLD_RE); if(!m)return dsc; var ps=m[2].split(/[｜|]/).map(function(x){ return x.trim(); }).filter(function(p,i){ return i===0||(p&&!HOLD_CH_RE.test(decEnt(p))); }); if(chMd)ps.push('追 '+chMd); var at=m.index+m[1].length; return dsc.slice(0,at)+'等候：'+ps.join('｜')+dsc.slice(m.index+m[0].length); } /* 只改同一行的「追 MM/DD」，對象與事由原字照留 */
function setEst(dsc,h){ var line='預計工時：'+fmtH(h)+' 小時'; dsc=removeEst(dsc||''); return insertLine(dsc,line); }
/* GitHub v1.2.0 規格 v4.41【三】第 6 條：說明裡一行「重要度：高」或「重要度：低」＝本人手動標的，壓過規則；是機器行 */
var IMPL_RE=/(^|\n|<br\s*\/?>|<\/?p[^>]*>|<\/?div[^>]*>)[ \t]*重要度[：:][ \t]*(高|低)[ \t]*(?=$|\n|<)/i;
function getImp(dsc){ var m=(dsc||'').match(IMPL_RE); return m?m[2]:''; }
function removeImp(dsc){ dsc=dsc||''; var m=dsc.match(IMPL_RE); if(!m)return dsc;
  var at=m.index+m[1].length, end=m.index+m[0].length, rest=dsc.slice(end), sep=rest.match(/^(\r?\n|<br\s*\/?>)/i);
  if(sep)end+=sep[0].length; else if(m[1]&&/^(\n|<br)/i.test(m[1])){at=m.index;}
  return dsc.slice(0,at)+dsc.slice(end); }
function setImp(dsc,v){ dsc=removeImp(dsc||''); return (v==='高'||v==='低')?insertLine(dsc,'重要度：'+v):dsc; }

/* ---- 事件解析 ---- */
/* v1.85：Google 日曆連結不帶帳號時會用瀏覽器預設帳號（常是公司帳號）開，個人帳號底下的日曆就顯示找不到活動；依日曆加 authuser */
function evLink(u,calId){ if(!u)return ''; var c=null; Object.keys(S.cal).forEach(function(k){ if(S.cal[k].id===calId)c=S.cal[k]; }); var a=(c&&c.authuser)||S.cal.personal.authuser||SELF; return u+(u.indexOf('?')<0?'?':'&')+'authuser='+encodeURIComponent(a); }
/* v1.85：開場白——回訪取 ③ 到「④」之前（v2.29 起標籤可有可無）；岔題提醒（標題「開：」）取說明去掉對話網址行與機器寫的行 */
var MACH_RE=/^\s*(?:\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?\s|預計工時[：:]|日期固定|等候[：:]|重要度[：:][ \t]*(?:高|低)[ \t]*$)/; /* v3.85 規格【十八】第 12 條：等候行也是機器行 */
/* v1.87：「開：」事件取「② 」之後到說明結尾，去掉機器寫的行 */
var REVD_RE=/(?:^|\n)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+(?:\d{1,2}:\d{2}[ \t]+)?已覆核[：:]/;
function decEnt(t){ return String(t||'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0*39;|&apos;/g,"'").replace(/&nbsp;/g,' ').replace(/&amp;/g,'&'); } /* v3.05 L14 規格【二】第 5 條：預填前還原 HTML 實體 */
function fixVisit(op,e){ if(!op)return op; var nl='回訪事件：'+e.id+'\n日曆：'+e.calId, m=op.match(/(^|\n)[ \t]*回訪事件[：:][ \t]*([^\n]*)(\n[ \t]*日曆[：:][^\n]*)?/); if(!m){ return op+'\n'+nl; } var ok=m[2].trim().indexOf(e.id)===0; if(ok&&m[3])return op; if(!ok)e.opFixed=true; return op.replace(m[0],m[1]+nl); } /* v3.05 規格【二】第 5 條（H4、交M27）：回訪與「開：」都補；id 不是本筆時換成本筆。v3.61 規格 v4.04：改補兩行「回訪事件：」「日曆：」，舊一行寫法照認、改寫成兩行 */
function forkOpener(pl){ var out=[], on=false; String(pl||'').split('\n').forEach(function(l){ if(!on){ if(/^\s*②/.test(l)){ on=true; l=l.replace(/^\s*②\s*/,'').replace(/^(?:岔題)?開場白(?:全文)?[：:]\s*/,''); } else return; } if(MACH_RE.test(l))return; out.push(l); }); return out.join('\n').trim(); }
/* v1.87：Claude 事件＝說明第一行「① <已知專案名>｜」（已知專案名由頁面專案對 ID 表提供） */
function firstLine(pl){ var ls=String(pl||'').split('\n'); for(var i=0;i<ls.length;i++){ if(ls[i].trim())return ls[i]; } return ''; }
function claudeHead(pl){ var m=firstLine(pl).match(/^\s*①\s*([^｜|\n]+)[｜|]\s*(.*)$/); if(!m)return null; var p=m[1].trim(); if(!(SM.projOK&&SM.projOK(p)))return null; return {project:p,rest:m[2].trim()}; }
/* v2.06：看起來像 Claude 事件、第一行卻不符「① 已知專案名｜」：標格式異常，不猜類型 */
function fmtAnomaly(title,pl){ var f=firstLine(pl), m=f.match(/^\s*([^｜|\n①]+)[｜|]/); return !!((m&&SM.projOK&&SM.projOK(m[1].trim()))||/^\s*①/.test(f)||/開場\s*Prompt/.test(pl)||/^開[：:]/.test(title)||/^進行中[：:]/.test(title)); }
/* v2.23 規格【十四】第 8、9 條：對話開始與結束行，只認以日期時刻開頭的行，取最後一行 */
var LIVE_RE=/^[ \t]*(\d{4}-\d{2}-\d{2})[ \t]+(\d{1,2}):(\d{2})[ \t]*對話(開始|結束)(.*)$/;
function liveOf(dsc){ var last=null, ls=null; String(dsc||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,'').split('\n').forEach(function(l){ var m=l.match(LIVE_RE); if(!m)return; var at=m[1]+' '+pad(+m[2])+':'+m[3], rest=m[5]||''; if(m[4]==='開始'){ var nm=rest.match(/預計\s*(\d+)\s*分/); last={kind:'start',at:at,n:nm?+nm[1]:null,tag:(rest.match(/（(重做|複審)/)||[])[1]||''}; ls=last; } else { var am=rest.match(/實際\s*(\d+)\s*分/); last={kind:'end',at:at,actual:am?+am[1]:null,patch:/頁面補記/.test(rest),page:/^[ \t]*（頁面）/.test(rest),why:(rest.match(/（([^）]+)）/)||[])[1]||'',from:ls?ls.at:null}; ls=null; } /* v2.25：結束行記原因與對應的開始時刻 */ /* v3.89：「結束」鈕寫的「對話結束（頁面）實際 N 分」記 page，實際分鐘與原因照一般結束行取；舊「頁面補記」行照舊記 patch */ }); return last; }
/* v2.23 規格【十四】第 1～4 條：重疊、上限（沒有獨立類時可重疊類 5 件；有獨立類時另加 1 件）、並行組 */
var PAR_MAX=3, PAR_IND=1; /* GitHub v1.1.1 試用（規格未寫入，預定【十四】第 2、14 條）：沒有獨立類時，可重疊類同一時刻最多 3 件（原不設上限；實例 2026-12-14 規劃排程把 45 件疊在 08:50、只改期 1 件） */ /* v2.98：PAR_IND＝獨立類上最多再幾件獨立類，可重疊類不計｜ v2.90 規格 v3.21【十四】第 2 條：沒有獨立類時可重疊類不設上限（原 5 件）；有獨立類時仍只能再疊 1 件 */
function concur(list,strict){ list=(list||[]).filter(function(x){return x.e>x.s}); var pts=[]; list.forEach(function(x){ pts.push(x.s,x.e); }); pts=pts.filter(function(v,i,a){return a.indexOf(v)===i}).sort(function(a,b){return a-b});
  var max=0, maxAt=null, viol=[];
  for(var i=0;i<pts.length-1;i++){ var a=pts[i], b=pts[i+1], act=list.filter(function(x){return x.s<b&&x.e>a}), ni=act.filter(function(x){return x.cls!=='ovl'}).length, no=act.length-ni;
    if(act.length>max){ max=act.length; maxAt=[a,b]; } else if(act.length===max&&maxAt&&maxAt[1]===a)maxAt[1]=b;
    if(ni===0?no>PAR_MAX:((ni<act.length||strict)&&ni-1>PAR_IND)){ /* v2.98 規格 v3.32【十四】第 2 條：可重疊類不計，只算獨立類 */ /* v2.24：有獨立類時，除第 1 件獨立類外其餘不分類別合計超過 1 件即超量；全是獨立類照撞時間處理（strict＝疊在…，主動疊上的也算） */ var L=viol[viol.length-1]; if(L&&L.e===a){ L.e=b; L.n=Math.max(L.n,act.length); } else viol.push({s:a,e:b,n:act.length}); } }
  var srt=list.slice().sort(function(a,b){return a.s-b.s||a.e-b.e}), cur=[], end=-1, grp={}, gn=0;
  function flush(){ if(cur.length>1){ gn++; cur.forEach(function(id){ grp[id]=gn; }); } }
  srt.forEach(function(x){ if(x.s<end){ cur.push(x.id); end=Math.max(end,x.e); } else { flush(); cur=[x.id]; end=x.e; } }); flush();
  return {max:max,maxAt:maxAt,viol:viol,grp:grp,nOv:Object.keys(grp).length}; }
/* v2.23 規格【十四】第 4 條：已排＝時間聯集，重疊只算一次，再扣請假 */
function unionIn(ivs,w0,w1,lv){ var c=ivs.map(function(x){return [Math.max(x[0],w0),Math.min(x[1],w1)]}).filter(function(x){return x[1]>x[0]}).sort(function(a,b){return a[0]-b[0]}), m=[];
  c.forEach(function(x){ var L=m[m.length-1]; if(L&&x[0]<=L[1])L[1]=Math.max(L[1],x[1]); else m.push(x.slice()); });
  return m.reduce(function(n,x){ return n+(x[1]-x[0])-(lv||[]).reduce(function(k,l){ return k+Math.max(0,Math.min(x[1],l.e)-Math.max(x[0],l.s)); },0); },0); }
function parseEvent(ev,cal,holiday){
  var dsc=stripNotes(ev.description||''), dt=eventDate(ev), nt0=lastNote(ev.description||'');
  var e={id:ev.id,calId:cal.id,cal:cal.name,crole:cal.role||'',g:cal.g||'gh',raw:ev,summary:ev.summary||'（無標題）',date:dt.date,time:dt.time,allday:dt.allday,url:evLink(ev.htmlLink,cal.id),dsc:dsc,colorId:ev.colorId||'',kind:'sched',project:'',body:'',docUrl:'',holiday:!!holiday,rem:remOf(ev),note:(nt0&&nt0.text)?nt0:null};
  if(dt.allday){ var ed=ev.end&&ev.end.date?String(ev.end.date).slice(0,10):addDays(dt.date,1); e.span=Math.max(1,Math.round((new Date(ed+'T00:00:00')-new Date(dt.date+'T00:00:00'))/864e5)); }
  else { e.s=toMin(dt.time); var dur=(Date.parse(ev.end&&ev.end.dateTime)-Date.parse(ev.start.dateTime))/60000; if(!(dur>0))dur=15; e.dur=dur; e.e=e.s+dur; e.endTime=hm(Math.min(e.e,1439)); }
  var am=dsc.match(/(?:^|\n)\s*對話[：:]\s*([^｜|\n]+)[｜|]\s*([^\n]+)/);
  if(!am)am=dsc.replace(/<br\s*\/?>/gi,'\n').match(/(?:^|\n)\s*對話[：:]\s*([^｜|\n]+)[｜|]\s*([^\n<]+)/);
  if(am){e.kind='claude';e.project=am[1].trim();e.body=am[2].trim();e.owner=e.body;}
  /* v1.87：v2 格式不寫對話網址。第一行「① <已知專案名>｜…」才是 Claude 事件；回訪＝有一行以 ③ 開頭（v2.24；原為含「未答題稿」）（① 後為名稱主體、② 歸屬）；標題「開：」＝要開的新對話（① 後為上游歸屬、② 開場白）；其餘＝行動提醒（① 後為歸屬，以歸屬對到回訪） */
  if(!am){ var pl=dsc.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,''), hd=claudeHead(pl);
    if(hd){ e.kind='claude'; e.v2=true; e.project=hd.project; var isFork=/^(?:✓\s*)?開[：:]/.test(e.summary), isLv=/^(?:✓\s*)?進行中[：:]/.test(e.summary); /* v2.23：「進行中：」事件標題優先 */ /* v1.89：標題「開：」優先——「開：」事件的開場白常夾帶未答題稿，先前因此被當成回訪、取不到 ③ 而不預填 */
      if(isLv){ e.v2rem=true; e.liveEv=true; e.owner=hd.rest; e.body=hd.rest; }
      else if(!isFork&&/(?:^|\n)\s*③/.test(pl)){ /* v2.24：回訪＝說明有一行以 ③ 開頭（行動提醒只有 ①②）；交棒改掛把 ④ 寫成「目前沒有」，不再含「未答題稿」 */ e.body=hd.rest; var ow=pl.match(/(?:^|\n)\s*②\s*歸屬[：:]\s*([^\n]+)/); e.owner=ow?ow[1].trim():e.body;
        var op=pl.match(/(?:^|\n)[ \t]*③[ \t]*(?:開場[ \t]*Prompt[ \t]*[：:])?[ \t]*\n?([\s\S]*?)(?=\n\s*[④⑤⑥]|$)/); /* v3.58 規格【二】第 5 條：停在 ④⑤⑥ 先到者，沒有 ④ 時不吃進 ⑤⑥ 與照抄行；v2.29 規格【二】第 5 條：③ 在行首、「開場 Prompt：」標籤可有可無（舊版交棒改掛寫出無標籤的 ③） */ e.opener=op?op[1].replace(/\n+$/,'').trim():'';  /* v2.36 規格【二】第 5 條：舊格式 ③ 沒有「回訪事件：」行時補上，讓對話找得到事件寫開始行 */
        var q4=pl.match(/④\s*未答題稿[：:][ \t]*\n?([\s\S]*?)(?=\n\s*⑤|$)/); if(q4){ var qt=q4[1].split('\n').filter(function(l){return !MACH_RE.test(l)}).join('\n').trim(); if(qt&&!/^(?:目前沒有|見任務文件)/.test(qt)&&e.opener)e.opener+='\n\n未答題稿：\n'+qt; } /* 單件事的 ④ 一併預填；傳接球寫「見任務文件」不加 */
        var d5=pl.match(/(?:^|\n)\s*⑤[^\n]*?(https:\/\/[^\s｜|）)<"]+)/); e.taskDoc=d5?d5[1]:''; }
      else { e.v2rem=true; e.owner=hd.rest; e.body=hd.rest; if(/^(?:✓\s*)?開[：:]/.test(e.summary)){ e.fork=true; e.opener=forkOpener(pl); } } } }
  var wm=dsc.match(/工作檔[：:]\s*(https:\/\/docs\.google\.com\/document\/d\/[A-Za-z0-9_-]+)/); if(wm)e.docUrl=wm[1]+'/edit';
  e.fzNote=fzNoteLast(ev.description||''); if(e.opener){ e.opener=decEnt(e.opener.split('\n').filter(function(l){ return !/^[ \t]*等候[：:]/.test(l); }).join('\n').trim()); /* v3.85 規格【十八】第 12 條：預填與複製不帶等候行 */ if(e.fork||(e.v2&&!e.v2rem))e.opener=fixVisit(e.opener,e); } /* v3.05：凍結備註不再補進開場白（L6，凍結已停用）；還原實體、補或換回訪事件行 */
  e.check=/^✓\s*/.test(e.summary); e.done=/^結案\s*-\s*/.test(e.summary); e.reviewed=REVD_RE.test(dsc.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'')); /* v3.05 L15 規格【七】第 1 條 (3)：只認以日期開頭的「YYYY-MM-DD 已覆核：」行 */
  var mms=dsc.match(MARK_RE_G)||[]; var mm=mms.length?mms[mms.length-1].match(MARK_RE):null; if(mm){e.markDate=mm[1];e.markBy=mm[2];}
  e.title=e.summary.replace(/^✓\s*/,'').replace(/^結案\s*-\s*/,'');
  e.isRev=e.kind==='claude'&&!e.v2rem&&(e.v2||e.title.replace(/（凍：[^）]*）\s*$/,'').replace(/\s+$/,'').replace(/（等：[^）]*）\s*$/,'').trim()===e.body); /* v3.05 H1 規格【二】第 3 條：v2 事件有 ③ 就是回訪，不要求標題等於 ① 後的名稱；舊格式錨點仍比標題 */
  e.canTick=e.kind==='claude'&&!e.isRev&&!e.fork&&!e.done&&!e.check; /* v1.93：「開：」事件不給完成框，✓ 只由結案 Skill 打；頁面先前寫過標記的仍可取消（canUntick 不排除） */
  e.canUntick=e.kind==='claude'&&!e.isRev&&!e.done&&e.check&&!!e.markDate&&!e.reviewed;
  e.ro=!!cal.ro; e.selfMark=e.kind!=='claude'&&e.check&&e.markBy==='行程管理器'&&!e.reviewed&&!cal.ro; /* v1.26：純自建事件由本頁寫回日曆的完成標記，可從本頁取消 */
  e.role=e.kind!=='claude'?'行程':e.isRev?'回訪':e.fork?'開對話':'提醒';
  /* 不列：星數、S 結算、免登 */
  e.skip=cal.role==='kid'&&(STAR_RE.test(e.summary)||/^\s*S-\d/.test(e.summary)||/^\s*免登/.test(e.summary)||/^\s*B\s*\+\s*\d/.test(e.summary)||/^\s*剩餘\s*\d/.test(e.summary)); /* v1.7：補回額度 B+n 與舊的「剩餘n」也是星星紀錄 */
  e.est=dt.allday?getEst(dsc):null; e.impSet=getImp(dsc);
  /* 不可移動：國定假日（假日日曆全部）、有其他與會者、發起人不是 本人、重複性事件、跨多日全天事件 */
  var why='';
  if(holiday)why='假日';
  else if(cal.ro)why=cal.roWhy||'唯讀日曆';
  else if((ev.attendees||[]).some(function(a){return !a.self&&!a.resource&&a.email!==SELF}))why='有其他與會者';
  else if(ev.organizer&&ev.organizer.self===false&&ev.organizer.email!==cal.id)why='由他人發起';
  else if(ev.recurringEventId||ev.recurrence)why='重複性事件';
  else if(dt.allday&&e.span>1)why='跨多日';
  else if(hasFix(dsc))why='這天才有的事，不改期';
  else if(!dt.allday&&(e.kind!=='claude'||e.role==='提醒')&&(e.kind==='claude'?APPT_RE_R:APPT_RE).test(e.title))why='預約（標題含「'+e.title.match(e.kind==='claude'?APPT_RE_R:APPT_RE)[0]+'」）'; /* v2.68 規格【五】第 5 條：預約類定時事件不改期 */
  e.fixedWhy=why; e.movable=!why; e.appt=e.kind==='claude'&&/^預約/.test(why); /* v2.96：預約類 Claude 行動提醒當既定行程 */ e.recur=!!(ev.recurringEventId||ev.recurrence); e.fixDate=hasFix(dsc); e.hold=hasHold(dsc)?holdOf(dsc):null; /* v3.85 規格【十八】第 12 條 */ /* v1.80：過了不算逾期的兩種：重複性事件、日期固定 */
  /* v1.6：B 類（自建、沒有錨點、可移動）也可打勾；有對話來源的加待覆核，沒有的只記標記行 */
  e.src=SRC_RE.test(dsc);
  /* v1.7：撤回 v1.6 的 B 類打勾（自建事件常是舊格式回訪，應回對話處理，不在頁面標完成）。
     舊格式回訪：沒有錨點、附件有「YYYY/MM/DD - 標題.md」且標題對得上，視為某條舊對話的回訪 */
  /* v1.25：舊格式判定放寬。原本要附件 md 標題與事件標題前 12 字相同，標題改過就認不出，被當成自建事件、出現「提前結束」。
     改為：附件有「YYYY-MM-DD／YYYY/MM/DD - ….md」就算舊對話事件；沒有附件但說明有「來源對話：」「存檔摘要：」「完整摘要與行動方案」也算 */
  var mdA=(ev.attachments||[]).filter(function(a){return /\.md$/i.test(a.title||'')&&/^\s*\d{4}[-\/]\d{2}[-\/]\d{2}\s*-/.test(a.title||'')})[0];
  if(e.kind!=='claude'&&mdA){ e.oldRev=true; e.oldMd=mdA.fileUrl||''; e.role=(mdA.title||'').indexOf(e.title.slice(0,12))>=0?'舊對話回訪':'舊對話事件'; }
  else if(e.kind!=='claude'&&LEGACY_RE.test(dsc)){ e.legacy=true; e.role='舊對話事件'; var lm=dsc.match(/https:\/\/(?:drive|docs)\.google\.com\/[^\s｜|）)<]+/); if(lm)e.oldMd=lm[0]; }
  e.finished=e.check||e.done;
  if(e.kind!=='claude'&&!e.oldRev&&!e.legacy&&!cal.ro&&!holiday&&!e.check&&!e.done&&fmtAnomaly(e.title,dsc.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,''))){ e.fmtBad=true; var fm=firstLine(dsc.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'')).match(/^\s*①\s*([^｜|\n]+)[｜|]/); if(fm)e.fmtProj=fm[1].trim(); } /* v2.06 規格【二】第 3 條；v3.05 H3：第 (2) 種記下對不到的專案名 */
  /* 請假／補班紀錄（v1.2）：請假定時事件扣可用工時，全天請假＝非工作日，全天補班＝工作日 */
  e.isLeave=LEAVE_RE.test(e.title); e.isMakeup=dt.allday&&MAKEUP_RE.test(e.title);
  e.isEarly=!dt.allday&&EARLY_RE.test(e.title); if(e.isEarly)e.isLeave=true;
  e.isAlarm=!dt.allday&&ALARM_RE.test(e.title);
  if(e.isAlarm){ var am2=e.title.match(ALARM_PARSE); e.alarmFor=am2?{time:toMin(am2[1]),md:am2[2]+'/'+am2[3]}:null; e.fixedWhy='鬧鐘提醒，隨起床時間調整'; e.movable=false; e.canTick=false; e.canUntick=false; }
  if(e.isLeave||e.isMakeup){ e.fixedWhy=e.isEarly?'提前下班紀錄，以本週午休加班抵換':e.isLeave?'請假紀錄':'補班紀錄'; e.movable=false; e.canTick=false; e.canUntick=false; e.canDelete=!cal.ro&&!holiday; }
  e.noCount=cal.role==='family'&&WIFE_RE.test(e.title)&&!JOIN_RE.test(e.title); /* v1.6：標題有「本人標記字」＝要陪，計入時間 */ if(e.noCount)e.fixedWhy=S.wife.label+'的行程，僅顯示，不計時間';
  if(cal.role==='family'&&!dt.allday)e.sameId=sameOf(dsc); /* v3.09 規格【三】第 3 條 (13) */
  if(cal.role==='family'){ e.lvRec=dt.allday&&LVREC_RE.test(e.title); e.lvDone=!dt.allday&&LVMARK_RE.test(e.title); if(e.lvRec){ e.movable=false; e.noCount=true; e.fixedWhy='請假紀錄（行程管理器建立）'; } if(e.lvDone){ e.noCount=true; e.finished=true; e.fixedWhy='已請假（'+LBL.family+'日曆已標記）'; } } /* v1.97 */
  e.lvFork=!!e.fork&&LVFORK_RE.test(e.title); if(e.lvFork){ e.lvSent=lvSentOf(dsc); if(e.lvSent&&!e.check&&!e.done)e.finished=true; } /* v1.97：勾「已送出」只寫一行，不打 ✓；v1.98：勾已送出即收尾，請假對話不結案 */
  e.isStarDup=cal.role==='kid'&&/^\s*✓\s*重複\s*(補登星數|補記結算)\s/.test(e.summary); if(e.isStarDup)e.skip=true; /* v1.96：去重留下的「✓ 重複」不是一件事，不顯示、只在狀態列計數 */ e.isStarRem=cal.role==='kid'&&/^\s*(重複\s*)?(補登星數|補記結算)\s/.test(e.title); if(e.isStarRem){ e.movable=false; e.noCount=true; e.canTick=false; e.canUntick=false; e.fixedWhy='星星提醒，補登後自動結束'; } /* v1.32：星星冒險規格第九章第 7 條，收尾由提醒引擎依資料判斷，不給完成框 */
  e.isPxRem=cal.role==='personal'&&!dt.allday&&PX_RE.test(e.summary); if(e.isPxRem){ var pxm=e.summary.match(PX_RE); e.pxSlot=pxm[3]==='早'?'M':'N'; e.movable=false; e.noCount=true; e.canTick=false; e.canUntick=false; e.fmtBad=false; e.fixedWhy='代記星星提醒，補登或記免登後自動刪除'; } /* v2.67 規格【八】第 1 條 (12)：只顯示，不可移動、不扣時間、沒有完成框 */
  e.isLunchOT=!dt.allday&&LUNCHOT_RE.test(e.title); if(e.isLunchOT){ e.otNu=/申請加班）/.test(e.title); e.otPre=/（已申請加班）/.test(e.title); e.lunchMin=+e.title.match(LUNCHOT_RE)[1]; e.movable=false; e.noCount=true; e.canTick=false; e.canUntick=false; e.canDelete=!cal.ro; e.fixedWhy=e.otPre?'午休加班紀錄（已申請 NUEIP 加班，只記在這裡）':e.otNu?'午休加班紀錄（申請 NUEIP 加班，換補休）':'午休加班紀錄，本週可抵換提前下班'; } /* v3.46 規格【八】第 1 條 (6)：已申請 人資系統 的標題帶「（已申請加班）」 */
  e.isEveOT=!dt.allday&&EVEOT_RE.test(e.title); if(e.isEveOT){ e.eveMin=+e.title.match(EVEOT_RE)[1]; e.movable=false; e.noCount=true; e.canTick=false; e.canUntick=false; e.canDelete=!cal.ro; e.otNu=true; e.otPre=/（已申請加班）/.test(e.title); e.fixedWhy=e.otPre?'晚上加班紀錄（已申請 NUEIP 加班，只記在這裡）':'晚上加班紀錄（申請 NUEIP 加班，換補休）'; } /* v3.27 規格【八】第 1 條 (6)：顯示同午休加班 */
  e.isWs=dt.allday&&WS_RE.test(e.title); if(e.isWs){ e.movable=false; e.canTick=false; e.canUntick=false; e.canDelete=!cal.ro; e.fixedWhy='這天 '+hm(RT.wsAlt)+' 上班的紀錄'; }
  e.isNoOp=dt.allday&&NOOP_RE.test(e.title); if(e.isNoOp){ e.movable=false; e.canTick=false; e.canUntick=false; e.canDelete=!cal.ro; e.fixedWhy='這週'+'日一二三四五六'[RT.op.wd]+NOOP_T+'的紀錄'; }
  e.isNoChurch=dt.allday&&NOCHURCH_RE.test(e.title); if(e.isNoChurch){ e.movable=false; e.canTick=false; e.canUntick=false; e.canDelete=!cal.ro; e.fixedWhy='這週'+NOCHURCH_T+'的紀錄'; }
  e.freeRem=!dt.allday&&!cal.ro&&!holiday&&ev.transparency==='transparent'&&!e.noCount&&!e.isLeave&&!e.isAlarm&&e.movable!==false&&(e.role==='提醒'||e.role==='行程')&&!e.liveEv&&!e.fmtBad&&!e.oldRev&&!e.legacy; if(e.freeRem)e.noCount=true; /* v2.89 規格【五】第 6 條：日曆設為空閒的定時事件不佔時間，但照常成列、可打勾與改期 */
  e.declined=(ev.attendees||[]).some(function(a){return a.self&&a.responseStatus==='declined'});
  if(e.declined)e.skip=true;
  var nuM=cal.role==='company'&&!(ev.attendees||[]).some(function(a){return !a.self})?e.title.match(NULV_RE):null, nuK=nuM?nuM[2].trim():''; if(nuM&&!nuKindLv(nuK)){ if(nuK==='加班'){ if(!NUSELF_RE.test(nuM[1]))e.skip=true; } else nuUnkLog(nuK,e.title); nuM=null; } /* v2.82：同事加班不扣、不顯示；本人加班照舊；其他類別照舊並記一次最近錯誤 */
  if(nuM){ e.nuLv=true; e.skip=true; e.nuKind=nuK; e.nuName=nuM[1].trim(); e.nuSelf=NUSELF_RE.test(e.nuName); e.nuEnd=dt.allday?addDays(dt.date,(e.span||1)-1):new Date(Date.parse(ev.end&&ev.end.dateTime)+288e5-1).toISOString().slice(0,10); } /* v2.61 規格【二】第 1 條：人資系統 請假不進排程、容量、找事件與規劃排程，只在容量列下方與當天設定顯示 */
  if(cal.role==='personal'&&/^\s*週用量｜/.test(e.summary)){ e.skip=true; e.isUzLog=true; } /* v2.31 規格【二】第 3 條：週用量事件不列 */
  /* v2.23 規格【十四】第 9、10 條：進行中判定；「進行中：」事件不可移動、以結束行算完成 */
  var lvm=liveOf(dsc); e.liveMark=lvm;
  if(lvm&&lvm.kind==='end'&&/^等排程/.test(lvm.why||'')&&!e.check&&!e.done&&!cal.ro&&!holiday){ var smm=String(lvm.why).match(/等排程\s*(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})/), sy=+lvm.at.slice(0,4); if(smm&&+smm[1]<+lvm.at.slice(5,7))sy++; e.sched={at:smm?sy+'-'+pad(+smm[1])+'-'+pad(+smm[2])+' '+pad(+smm[3])+':'+smm[4]:null,raw:lvm.why}; e.movable=false; e.fixedWhy='等排程'; } /* v3.37 規格 v3.81【十四】第 8、9 條：最後一行是等排程的結束行＝在等排程，不算完成、不可移動、不判逾期逾時 */
  if(e.liveEv){ e.movable=false; e.fixedWhy=e.sched?'等排程':'對話進行中的紀錄'; e.canTick=false; e.canUntick=false; e.role='進行中'; if(lvm&&lvm.kind==='end'&&!e.sched){ e.finished=true; e.liveEnd=lvm; } }
  if(lvm&&lvm.kind==='start'&&!e.finished&&!cal.ro&&!holiday){ e.live=true; e.liveAt=lvm.at; e.liveN=lvm.n!=null?lvm.n:(dt.allday?60:e.dur); }
  e.cls=(e.v2&&cal.role!=='kid')?'ovl':'ind';
  return e;
}
/* v1.3：晨間＝起床到 HH:MM（HH:MM 後準備出門不排事）；晚上＝下班到睡前一小時（睡前一小時不碰 3C）。
   睡覺時間：週一、三、四、五、日 HH:MM；週二 HH:MM；週六隔天有週日固定行程 HH:MM，否則 HH:MM */
var WIFE_RE=new RegExp(S.kw.wifePrefix), JOIN_RE=new RegExp(S.kw.joinMark), WORSHIP_RE=new RegExp(S.kw.worship); /* 標題有「本人標記字」或「週日固定行程」就算 */
function sleepFor(date,nextDayEvents){ var w=weekday(date); if(w===RT.sleepTueWd)return RT.sleepTue; if(w===RT.sleepSatWd)return (nextDayEvents||[]).some(function(e){return WORSHIP_RE.test(e.summary||e.title||'')})?RT.sleepDef:RT.sleepSat; return RT.sleepDef; }
function slots(work,opt){ opt=opt||{}; var wake=opt.wake!=null?opt.wake:RT.wake, sleep=opt.sleep!=null?opt.sleep:RT.sleepDef, eveEnd=sleep-(opt.buf!=null?opt.buf:RT.sleepBuf); /* v2.58：睡前緩衝可逐日調整（規格【三】第 4 條） */
  var morn={k:'morn',t:'清晨',w:[Math.min(wake,RT.mornRest),RT.mornRest]}; /* v1.27：非工作日也有清晨（起床到 HH:MM），早起時一樣可以排事 */
  if(work===false&&opt.church)return [morn,{k:'church',t:RT.churchLabel,w:RT.church.slice(),fixed:true,note:RT.churchNote},{k:'pm',t:'下午',w:[RT.church[1],RT.slotRestPm[1]]},{k:'eve',t:'晚上',w:[RT.slotRestEve[0],Math.max(RT.slotRestEve[0],eveEnd)]}]; /* v1.5：週日 HH:MM–HH:MM 週日固定行程，不排事 */
  if(work===false)return [morn,{k:'am',t:'上午',w:RT.slotRestAm.slice()},{k:'pm',t:'下午',w:RT.slotRestPm.slice()},{k:'eve',t:'晚上',w:[RT.slotRestEve[0],Math.max(RT.slotRestEve[0],eveEnd)]}];
  var ws=opt.ws||RT.wsDef; return [{k:'morn',t:'晨間',w:[Math.min(wake,RT.mornWork),RT.mornWork]},{k:'am',t:'上午',w:[ws,AM[1]]},{k:'pm',t:'下午',w:[opt.op?OP_END:PM[0],ws+RT.dayLen]},{k:'eve',t:'晚上',w:[EVE_WORK,Math.max(EVE_WORK,eveEnd)]}]; }
function slotOf(k,work,opt){ return slots(work,opt).filter(function(x){return x.k===k})[0]||null; }
/* 每一欄自己的容量：可用（今天從現在起）扣請假、已排定時、剩餘 */
function slotCap(dayEvents,slot,date,today,nowMin){
  var from=date===today?nowMin:0, w=[Math.max(slot.w[0],from),slot.w[1]], avail=Math.max(0,w[1]-w[0]), leave=0, booked=0;
  var lv=dayEvents.filter(function(e){return e.isLeave&&!e.allday});
  lv.forEach(function(e){ leave+=overlap(e.s,e.e,w[0],w[1]); });
  var ivs=[]; dayEvents.forEach(function(e){ if(e.allday||(e.finished&&!e.keepCount)||e.holiday||e.isLeave||e.overdue||e.stale||(e.noCount&&!e.keepCount))return; /* v1.86：忽略但照扣的仍佔時間 */ ivs.push([e.s,e.e]); });
  booked=Math.max(0,unionIn(ivs,w[0],w[1],lv)); /* v2.23：時間聯集，重疊只算一次 */
  avail=Math.max(0,avail-leave);
  return {avail:avail,booked:booked,left:avail-booked,leave:leave};
}
function column(e,work,church){ if(e.allday)return 'all';
  if(work===false&&e.s<RT.mornRest)return 'morn';
  if(work===false&&church){ if(e.s<RT.church[1])return 'church'; if(e.s<RT.slotRestPm[1])return 'pm'; return 'eve'; }
  if(work===false){ if(e.s<RT.slotRestAm[1])return 'am'; if(e.s<RT.slotRestPm[1])return 'pm'; return 'eve'; }
  var ws=wsOf(e.date); if(e.s<ws)return 'morn'; if(e.s<AM[1])return 'am'; if(e.s<ws+RT.dayLen)return 'pm'; return 'eve'; }
function isWorkday(date,offDays,ov){ ov=ov||{}; if(ov[date]==='makeup')return true; if(ov[date]==='leave')return false; var w=weekday(date); return w!==0&&w!==6&&!offDays[date]; }

/* ---- 工時（小時） ---- */
function overlap(a0,a1,b0,b1){return Math.max(0,Math.min(a1,b1)-Math.max(a0,b0))}
function hours(dayEvents,date,today,nowMin,opt){
  var from=date===today?nowMin:0, pm0=opt&&opt.op?OP_END:PM[0];
  var ws=(opt&&opt.ws)||AM[0], win=[[Math.max(ws,from),AM[1]],[Math.max(pm0,from),ws+RT.dayLen]];
  var avail=win.reduce(function(n,w){return n+Math.max(0,w[1]-w[0])},0)/60;
  var booked=0, unsched=0, guess=0, leave=0, tiv=[];
  var lv=dayEvents.filter(function(e){return e.isLeave&&!e.allday});
  lv.forEach(function(e){ win.forEach(function(w){leave+=overlap(e.s,e.e,w[0],w[1])/60}); });
  function inLeave(a0,a1,w){ return lv.reduce(function(n,l){ var s0=Math.max(a0,l.s,w[0]), s1=Math.min(a1,l.e,w[1]); return n+Math.max(0,s1-s0); },0); }
  dayEvents.forEach(function(e){ if((e.finished&&!e.keepCount)||e.holiday||e.isLeave||e.isMakeup||(e.noCount&&!e.keepCount)||e.isNoChurch||e.isNoOp||e.isWs)return;
    if(e.overdue||e.stale){ var oh=e.allday?(e.est!=null?e.est:EST_GUESS):e.dur/60; if(e.allday&&e.est==null)guess++; unsched+=oh; return; } /* 逾期事件算進今天的全天未排 */
    if(e.allday){ if(e.span>1||!e.movable)return; var h=e.est!=null?e.est:EST_GUESS; if(e.est==null)guess++; unsched+=h; }
    else tiv.push([e.s,e.e]); });
  win.forEach(function(w){ booked+=Math.max(0,unionIn(tiv,w[0],w[1],lv))/60; }); /* v2.23：時間聯集；請假時段內的會議不重複扣 */
  avail=Math.max(0,avail-leave);
  return {avail:avail,booked:booked,unsched:unsched,left:avail-booked-unsched,guess:guess,leave:leave};
}

/* ---- 重排：依序從時段起點排，遇不可移動（或已完成）事件跳過；只回傳時間有變的 ---- */
function planColumn(items,slot,startMin,ordered){ /* v1.58：ordered＝照清單順序，固定行程排在誰前面就把後面的事推到它之後 */
  /* items：該欄新順序；每項 {id, fixed:bool, s, e, dur} */
  var fixed=items.filter(function(x){return x.fixed}).map(function(x){return [x.s,x.e]});
  var cur=Math.max(slot[0],startMin||0), out=[];
  items.forEach(function(x){ if(x.fixed){ if(ordered&&x.e>cur)cur=x.e; return; }
    var t=cur, moved=true;
    while(moved){ moved=false; fixed.forEach(function(f){ if(t<f[1]&&t+x.dur>f[0]){t=f[1];moved=true;} }); }
    var over=t+x.dur>slot[1];
    if(t!==x.s||t+x.dur!==x.e)out.push({id:x.id,s:t,e:t+x.dur,over:over});
    else if(over)out.push({id:x.id,s:t,e:t+x.dur,over:true,same:true});
    cur=t+x.dur; });
  return out;
}
function ceil5(min){return Math.ceil(min/5)*5}
/* v1.6 過時順延：今天已過結束時間、還沒打勾的可移動定時事件，順延到同一時段現在之後的空檔；排不下就轉今天全天 */
function postpone(dayEvents,daySlots,work,church,nowMin){
  var stale=dayEvents.filter(function(e){return !e.allday&&!e.overdue&&e.movable&&!e.finished&&!e.noCount&&!e.isLeave&&!e.live&&e.e<=nowMin}).sort(function(a,b){return a.s-b.s});
  var out=[], byK={};
  stale.forEach(function(e){ var k=column(e,work,church), sl0=daySlots.filter(function(x){return x.k===k})[0]; if(sl0&&sl0.w[1]>nowMin&&e.kind!=='claude'&&!e.oldRev&&!e.legacy&&!e.fmtBad)return; (byK[k]=byK[k]||[]).push(e); }); /* v1.2.4 規格 v4.44【三】第 2 條 (9)(10)：所在時段還沒結束時，自建的事留在原時段、不標逾時 */
  Object.keys(byK).forEach(function(k){ var sl=daySlots.filter(function(x){return x.k===k})[0];
    if(!sl||sl.fixed||sl.w[1]<=ceil5(nowMin)){ byK[k].forEach(function(e){out.push({e:e,to:{allday:true}})}); return; }
    var open=sl.w[1]>nowMin; /* 時段還沒結束：Claude 事件放得下就順延，放不下的留在原時段，等時段結束 */
    var fixed=dayEvents.filter(function(x){return !x.allday&&!x.overdue&&((!x.finished&&!x.noCount)||x.keepCount)&&byK[k].indexOf(x)<0&&x.e>nowMin}).map(function(x){return {id:x.id,fixed:true,s:x.s,e:x.e,dur:x.dur}});
    var items=fixed.concat(byK[k].map(function(e){return {id:e.id,fixed:false,s:e.s,e:e.e,dur:e.dur}}));
    planColumn(items,sl.w,ceil5(nowMin)).forEach(function(r){ var e=byK[k].filter(function(x){return x.id===r.id})[0]; if(!e)return; if(r.over&&open)return; out.push({e:e,to:r.over?{allday:true}:{allday:false,s:r.s,e:r.e}}); }); });
  return out.sort(function(a,b){return a.e.s-b.e.s}); }
/* v1.6 上下移：只和相鄰的可移動事件互換，從兩者中較早的開始時間依新順序排，其他事件不動 */
function swapPair(colEvents,a,b,slot,startMin){ /* a 原在前、b 原在後；回傳時間有變的 */
  var fixed=colEvents.filter(function(x){return x.id!==a.id&&x.id!==b.id}).map(function(x){return {id:x.id,fixed:true,s:x.s,e:x.e,dur:x.dur}});
  var from=Math.max(Math.min(a.s,b.s),startMin||0);
  return planColumn(fixed.concat([{id:b.id,fixed:false,s:b.s,e:b.e,dur:b.dur},{id:a.id,fixed:false,s:a.s,e:a.e,dur:a.dur}]),slot,from); }

/* ---- 時長顯示：35 分、1 時 30 分 ---- */
function fmtDur(min){ min=Math.round(min); var neg=min<0; min=Math.abs(min); var h=Math.floor(min/60), m=min%60; var s=(h?h+' 時':'')+(h&&m?' ':'')+(m||!h?m+' 分':''); return (neg?'−':'')+s; }

/* ---- 規則：重要度、預計工時建議（沿用 session-start 規格第五、六條） ---- */
var BLOCK_RE=/送出|寄出|寄給|寄信|回覆|回信|回報|提醒|貼出|貼上|交付|交出|發出|發給|通知|付款|匯款|簽核|核准|簽名|報價/;
var WAIT_RE=/^\s*等|等.{0,8}(回覆|回信|確認|結果)|確認是否|追問|查看|看看|追蹤|觀察|檢查是否|是否已/;
var TALK_RE=/談|會議|討論|面談|電話|開會|meeting|call/i;
var DUE_RE=/截止|到期|最後一天|期限|deadline|due/i;
function bodyText(dsc){ return String(dsc||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').split(/\n\s*對話[：:]/)[0]; }
function stepCount(dsc){ return bodyText(dsc).split('\n').filter(function(l){return /^\s*(\d+[.、．)）]|[•・\-*]|[（(]?[一二三四五六七八九][）)、.])/.test(l)}).length; }
var IMP_RANK={'高':0,'中':1,'低':2};
function ruleInfo(e,today){
  var t=e.title, why='', imp='中', est=[0.5,1];
  var steps=(e.isRev||e.fork)?0:stepCount(e.dsc); /* v1.89：「開：」事件開場白裡的題號不是多步驟 */ /* v1.84：回訪說明裡的未答題稿不是多步驟收尾 */
  if(e.impSet){imp=e.impSet;why='你標的';} /* GitHub v1.2.0 規格 v4.41：手動標的壓過規則；到期的回訪不再自動算高（原「回訪今天到期」），改在排序同分時回訪先 */
  else if(BLOCK_RE.test(t)&&e.crole!=='kid'){imp='高';why='他人在等這件（送出、回覆或提醒）';} /* v1.18：小孩日曆的「回報」是親子事，不算卡住別人 */
  else if(DUE_RE.test(t+bodyText(e.dsc).slice(0,200))){imp='高';why='有截止日';}
  else if(WAIT_RE.test(t)){imp='低';why='等候回覆，午休後一併查看';}
  else if(steps>=3){imp='低';why='步驟較多，排不下時優先改期';}
  else if(e.isRev){why='回訪：回對話處理';}
  if(WAIT_RE.test(t))est=[0.25,0.5];
  else if(steps>=3)est=[1.5,2];
  else if(e.isRev||TALK_RE.test(t))est=[1,1.5];
  else if(BLOCK_RE.test(t))est=[0.5,0.25];
  return {imp:imp,why:why,est:est,wait:WAIT_RE.test(t),block:BLOCK_RE.test(t)&&e.crole!=='kid'};
}

/* ---- 模擬當天順序：定時事件照時間；全天事件依重要度放進空檔，得出 #1…#N 與建議時段 ----
   工作日：小孩日曆的事排晨間、其次晚上；等人回覆的查看型先排下午；其餘先上午後下午。非工作日：上午、下午、晚上依序。 */
function prefSlots(e,work){ if(!work)return e.crole==='kid'?['morn','am','pm','eve']:['am','pm','eve']; if(e.crole==='kid')return ['morn','eve']; return e.rule.wait?['pm','am']:['am','pm']; }
function simulate(events,date,today,nowMin,work,opt){
  var res={}, list=events.filter(function(e){return !e.finished&&!e.holiday&&!e.skip&&!e.isMakeup&&!e.lvRec});
  var live=list.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&!e.noCount&&!(date===today&&e.e<=nowMin)});
  var timed=live.filter(function(e){return !e.isLeave});
  var open=list.filter(function(e){return (e.allday&&e.span===1&&!e.isLeave&&!e.isNoChurch&&!e.isNoOp&&!e.isWs)||e.overdue||e.stale});
  open.forEach(function(e){ e.rule=e.rule||ruleInfo(e,today); });
  function need(e){ return (e.overdue||e.stale)&&!e.allday?e.dur/60:(e.est!=null?e.est:e.rule.est[0]); }
  open.sort(function(a,b){ return IMP_RANK[a.rule.imp]-IMP_RANK[b.rule.imp]||(b.rule.block-a.rule.block)||(need(a)-need(b))||a.title.localeCompare(b.title); });
  var seq=[], from=date===today?ceil5(nowMin):0, busy=live.map(function(e){return [e.s,e.e]}).concat(events.filter(function(e){return e.keepCount&&!(date===today&&e.e<=nowMin)}).map(function(e){return [e.s,e.e]})); /* v1.86 */
  function fit(win,dur){ var t=Math.max(win[0],from), moved=true; while(moved){moved=false; busy.forEach(function(b){ if(t<b[1]&&t+dur>b[0]){t=b[1];moved=true;} });} return t+dur<=win[1]?t:-1; }
  open.forEach(function(e){ var dur=Math.round(need(e)*60); var pref=prefSlots(e,work); if(!e.movable){ seq.push({e:e,t:9999,slot:null,pref:pref}); return; }
    var t=-1, slot=null;
    for(var i=0;i<pref.length&&t<0;i++){ var sl=slotOf(pref[i],work,opt); if(!sl||sl.w[1]<=sl.w[0])continue; t=fit(sl.w,dur); if(t>=0)slot=pref[i]; }
    if(t>=0){ busy.push([t,t+dur]); seq.push({e:e,t:t,slot:slot,pref:pref}); } else seq.push({e:e,t:10000+seq.length,slot:null,over:true,pref:pref}); });
  timed.forEach(function(e){ seq.push({e:e,t:e.s,slot:column(e,work,opt&&opt.church)}); });
  seq.sort(function(a,b){return a.t-b.t});
  seq.forEach(function(x,i){ res[x.e.id]={n:i+1,slot:x.slot,over:!!x.over,vs:x.t<9999?x.t:null,pref:x.pref||[]}; });
  return res;
}
/* ---- 改期建議：其他工作日依剩餘工時由多到少，取前三（A、B、C） ---- */
function suggestDates(days,curDate,need){
  return days.filter(function(d){return d.date!==curDate&&d.work}).map(function(d){return {date:d.date,left:d.left}})
    .sort(function(a,b){return b.left-a.left||(a.date<b.date?-1:1)}).slice(0,3).map(function(x){return x.date});
}

/* ---- 工作檔片段取對話連結（沿用儀表板【三】第 4 條：檔頭區塊內所有 claude.ai 網址，去重） ---- */
function headLinks(snippet){ var snip=String(snippet||'').replace(/\\([_\-*#.()\[\]])/g,'$1'); var hi=snip.indexOf('【檔頭】'); if(hi<0)return null;
  var end=snip.indexOf('【',hi+4), head=end<0?snip.slice(hi+4):snip.slice(hi+4,end);
  var lm=head.match(/https:\/\/claude\.ai\/[^\s｜|）)／、，。\u4e00-\u9fff]+/g)||[]; return lm.filter(function(u,i,a){return a.indexOf(u)===i}); }

/* ---- 標籤 ---- */
function label(e){ return md(e.date)+' '+(e.allday?'全天':hm(e.s)+'–'+hm(Math.min(e.e,1439))); }
function labelT(t){ return md(t.date)+' '+(t.allday?'全天':hm(t.s)+'–'+hm(Math.min(t.e,1439))); }

/* ---- v1.15 提醒：讀事件目前的提醒（useDefaultReminders／overrideReminders，2026-10-07 實測連接器回傳這兩個欄位） ---- */
var REM_DEFAULT=5, REM_OPTS=[0,5,10,15,30];
function remOf(ev){ ev=ev||{}; var ov=ev.overrideReminders||(ev.reminders&&ev.reminders.overrides), ud=ev.useDefaultReminders!=null?ev.useDefaultReminders:(ev.reminders?ev.reminders.useDefault:undefined);
  if(Array.isArray(ov)&&ov.length){ var p=ov.filter(function(r){return r.method==='popup'}).map(function(r){return +r.minutes}); return {known:true,mode:p.length?'min':'other',min:p.length?Math.min.apply(null,p):null}; }
  if(ud===true)return {known:true,mode:'default'}; if(ud===false)return {known:true,mode:'none'}; return {known:false,mode:'unknown'}; }
function remInp(inp,r){ if(r==null)return inp; if(r==='none'){ inp.useDefaultReminders=false; delete inp.overrideReminders; } else if(r==='default'){ inp.useDefaultReminders=true; delete inp.overrideReminders; } else { delete inp.useDefaultReminders; inp.overrideReminders=[{method:'popup',minutes:+r}]; } return inp; }
/* ---- 由 get_event 重讀的事件組 update_event 參數（純函式） ---- */
function freshShape(fr){ var dt=eventDate(fr), o={allday:dt.allday,date:dt.date};
  if(dt.allday){ var ed=fr.end&&fr.end.date?String(fr.end.date).slice(0,10):addDays(dt.date,1); o.span=Math.max(1,Math.round((new Date(ed+'T00:00:00')-new Date(dt.date+'T00:00:00'))/864e5)); }
  else { o.s=toMin(dt.time); o.e=o.s+Math.round((Date.parse(fr.end.dateTime)-Date.parse(fr.start.dateTime))/60000); }
  return o; }
function sameAsPage(fr,e){ /* 日曆上的內容和頁面顯示的不同就停 */
  var a=fr.start||{}, b=(e.raw&&e.raw.start)||{}, c=fr.end||{}, d=(e.raw&&e.raw.end)||{};
  return (fr.summary||'')===(e.raw.summary||'')&&(fr.description||'')===(e.raw.description||'')&&(fr.colorId||'')===(e.raw.colorId||'')
    &&tKey(a)===tKey(b)&&tKey(c)===tKey(d); }
function tKey(x){ if(x.dateTime){ var t=Date.parse(x.dateTime); return isNaN(t)?String(x.dateTime).slice(0,19):'t'+t; } return String(x.date||'').slice(0,10); } /* v2.71：建立回應的時間是 UTC，重讀是 +08:00，改比實際時刻 */
function buildUpdate(fr,op,stamp){
  var inp={calendarId:op.calId,eventId:fr.id,notificationLevel:'NONE'}, fsum=fr.summary||'', fdsc=fr.description||'', fcolor=fr.colorId||'';
  if(op.type==='tick'){ /* 沿用儀表板 v2.13 打勾，格式完全相同 */
    if(/^✓\s*/.test(fsum))throw {code:'stale',message:'這筆已勾選，請按「重新讀取」'};
    inp.summary='✓ '+fsum; inp.colorId='8';
    inp.description=insertLine(fdsc,stamp+' 儀表板標記完成'+(op.review===false?'':'，待回對話覆核')+'（原色：'+(fcolor||'無')+'）'); /* v1.6：沒有對話來源的自建事件不加待覆核 */
    return inp; }
  if(op.type==='selftick'){ /* v1.26：純自建事件（全天或逾期）標完成寫回日曆；不加待覆核 */
    if(/^✓\s*/.test(fsum))throw {code:'stale',message:'這筆已勾選，請按「重新讀取」'};
    if(/(?:^|\n)\s*對話[：:]/.test(fdsc.replace(/<br\s*\/?>/gi,'\n'))||/未答題稿/.test(fdsc)||claudeHead(fdsc.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,''))||fmtAnomaly(String(fsum).replace(/^✓\s*/,''),fdsc.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'')))throw {code:'bad_op',message:'這筆屬於 Claude 對話，請回原對話處理'};
    inp.summary='✓ '+fsum; inp.colorId='8';
    inp.description=insertLine(fdsc,stamp+' 行程管理器標記完成（原色：'+(fcolor||'無')+'）');
    return inp; }
  if(op.type==='selfuntick'){
    if(!/^✓\s*/.test(fsum))throw {code:'stale',message:'這筆已取消勾選，請按「重新讀取」'};
    var sms=fdsc.match(MARK_RE_G)||[], sm=sms.length?sms[sms.length-1].match(MARK_RE):null;
    if(!sm||sm[2]!=='行程管理器')throw {code:'bad_op',message:'這個完成標記並非本頁所寫，無法在此取消'};
    var oc2=lastOrigColor(fdsc);
    inp.summary=fsum.replace(/^✓\s*/,''); inp.colorId=(oc2&&oc2!=='無')?oc2:'0';
    inp.description=insertLine(fdsc,stamp+' 行程管理器取消標記');
    return inp; }
  if(op.type==='untick'){
    if(!/^✓\s*/.test(fsum))throw {code:'stale',message:'這筆已取消勾選，請按「重新讀取」'};
    if(/已覆核/.test(fdsc))throw {code:'reviewed',message:'這筆已覆核，無法在此取消'};
    var oc=lastOrigColor(fdsc);
    inp.summary=fsum.replace(/^✓\s*/,''); inp.colorId=(oc&&oc!=='無')?oc:'0';
    inp.description=insertLine(fdsc,stamp+' 儀表板取消標記');
    return inp; }
  if(op.type==='samemark'){ if(sameOf(fdsc))throw {code:'stale',message:'這筆已標記同一件，請按「重新讀取」'}; if(!/^[A-Za-z0-9_]+$/.test(op.peer||''))throw {code:'bad_op',message:'對方事件 id 不正確'}; inp.description=insertLine(fdsc,stamp+' 行程管理器標記同一件：'+op.peer+'（'+String(op.peerTitle||'').replace(/[\n\r]/g,' ')+'）'); return inp; } /* v3.09 規格【八】第 1 條 (13) */
  if(op.type==='sameunmark'){ if(!sameOf(fdsc))throw {code:'stale',message:'這筆已取消同一件，請按「重新讀取」'}; inp.description=sameStrip(fdsc); return inp; }
  if(op.type==='lvmark'){ if(LVMARK_RE.test(fsum))throw {code:'stale',message:'這筆已標記請假，請按「重新讀取」'}; inp.summary='（請假）'+fsum; return inp; } /* v1.97：只改標題 */
  if(op.type==='lvunmark'){ if(!LVMARK_RE.test(fsum))throw {code:'stale',message:'這筆已取消請假，請按「重新讀取」'}; inp.summary=fsum.replace(/^\s*（請假）\s*/,''); return inp; }
  if(op.type==='otmark'){ if(!LUNCHOT_RE.test(fsum))throw {code:'bad_op',message:'只有午休加班可以切換'}; if(/（已申請加班）/.test(fsum))throw {code:'bad_op',message:'已申請 NUEIP 的加班不能切換'}; var hasNu=/（申請加班）/.test(fsum); if(op.nu===hasNu)throw {code:'stale',message:'這筆已切換過，請按「重新讀取」'}; inp.summary=op.nu?fsum.replace(/\s*$/,'')+'（申請加班）':fsum.replace(/（申請加班）/,''); return inp; } /* v3.27 規格【八】第 1 條 (6)：午休加班切換路線，只改標題 */
  if(op.type==='nxmove'){ if(!NEXT_DESC_RE.test(fdsc))throw {code:'bad_op',message:'只有下次約定事件可以照會議頁改'}; inp.startTime=iso(op.date,op.s); inp.endTime=iso(op.e>=1440?addDays(op.date,1):op.date,op.e%1440); inp.timeZone='Asia/Taipei'; return inp; } /* v3.27 規格【八】第 1 條 (14)：只改日期與開始、結束時刻，不加調整行、不動說明與提醒 */
  if(op.type==='otdesc'){ if(!OTFORK_RE.test(fsum))throw {code:'bad_op',message:'只有「開：加班申請 …」事件可以改開場白'}; if(lvSentOf(fdsc))throw {code:'stale',message:'這筆已標已送出，請按「重新讀取」'}; inp.description=String(op.desc||''); return inp; } /* v3.27 規格【八】第 1 條 (6)：還沒送出的加班申請把新時段加進開場白 */
  if(op.type==='pxkeep'){ if(!PX_RE.test(fsum))throw {code:'bad_op',message:'只有代記星星提醒可以標保留'}; if(PXKEEP_RE.test(String(fdsc||'').replace(/<br\s*\/?>/gi,'\n')))throw {code:'stale',message:'這筆已標保留，請按「重新讀取」'}; inp.description=String(fdsc||'').replace(/\s+$/,'')+'\n'+PXKEEP_LINE; return inp; } /* v3.91 規格 v4.40【八】第 1 條 (12)：只在說明末加保留行，不加調整行 */
  if(op.type==='lvsent'||op.type==='lvunsent'){ if(!LVFORK_RE.test(fsum))throw {code:'bad_op',message:'只有「開：請假 …」「開：加班申請 …」事件可以標已送出'};
    var on=lvSentOf(fdsc); if((op.type==='lvsent')===on)throw {code:'stale',message:'這筆的送出狀態已變更，請按「重新讀取」'};
    inp.description=insertLine(fdsc,stamp+(op.type==='lvsent'?' 行程管理器標記已送出':' 行程管理器取消已送出')); return inp; }
  if(op.type==='livestart'){ var lpl=fdsc.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,''); if(/^\s*✓/.test(fsum))throw {code:'stale',message:'這筆已打勾，開始行沒寫（對話照開）'}; if(LVFORK_RE.test(fsum)||!claudeHead(lpl)||!(/^\s*開[：:]/.test(fsum)||/(?:^|\n)\s*③/.test(lpl)))throw {code:'bad_op',message:'只有回訪與「開：」事件寫開始行（「開：請假」「開：加班申請」不寫）'};
    var lv1=liveOf(fdsc), ldsc=fdsc, lsh=freshShape(fr), ltd=stamp.slice(0,10), lnm=toMin(stamp.slice(11)), lkeep=hasFix(fdsc)&&lsh.date!==ltd, ln;
    if(lv1&&lv1.kind==='start'){ if(!op.again)throw {code:'stale',message:'「'+fsum+'」最後一行已是 '+lv1.at.slice(5).replace('-','/')+' 對話開始，開始行沒寫（對話照開）'}; ldsc=insertLine(ldsc,stamp+' 對話結束（未記，下次開始時補）'); } /* 已按「仍要開」：先補上一條的結束行 */
    if(!lsh.allday)ln=lsh.e-lsh.s; else { var les=getEst(ldsc); ln=les?Math.round(les*60):60; if(les&&!lkeep)ldsc=removeEst(ldsc); } if(!(ln>0))ln=60;
    ldsc=insertLine(ldsc,stamp+' 對話開始（預計 '+ln+' 分）'); inp.description=ldsc;
    if(!lkeep){ var len=lnm+ln; inp.allDay=false; inp.startTime=iso(ltd,lnm); inp.endTime=iso(addDays(ltd,Math.floor(len/1440)),len%1440); inp.timeZone='Asia/Taipei'; remInp(inp,'none'); } /* 今天從當下起 N 分；不寫調整行、不算延期（開始行之後的日期變動不算，見 delayN） */
    if(ldsc.length>DESC_MAX)throw {code:'desc_too_long',message:'「'+fsum+'」說明加開始行後會有 '+ldsc.length+' 字，超過 Google 日曆上限 '+DESC_MAX+' 字，開始行沒寫（對話照開）；請到對話裡精簡說明'};
    return inp; } /* v3.89 方案 A：開對話時由頁面寫開始行 */
  if(op.type==='endpatch'){ var lv0=liveOf(fdsc); if(!lv0||!(lv0.kind==='start'||(lv0.kind==='end'&&/^等排程/.test(lv0.why||''))))throw {code:'stale',message:'這筆已不是進行中，請按「重新讀取」'};
    var est0=lv0.kind==='start'?lv0.at:lv0.from, ems=function(x){ return Date.parse(x.replace(' ','T')+':00+08:00'); }, eam=est0?Math.max(1,Math.round((ems(stamp)-ems(est0))/60000)):null;
    inp.description=insertLine(fdsc,stamp+' 對話結束（頁面）實際 '+(eam!=null?eam+' 分':'未記開始'));
    if(/^進行中[：:]/.test(fsum)){ inp.summary='✓ '+fsum; var esh=freshShape(fr), enm=toMin(stamp.slice(11)); if(!esh.allday&&ems(stamp)>ems(esh.date+' '+hm(esh.s))){ inp.startTime=iso(esh.date,esh.s); inp.endTime=iso(stamp.slice(0,10),enm); inp.timeZone='Asia/Taipei'; } } /* 「進行中：」結束時刻改成當下 */
    return inp; } /* v3.89 方案 A：「補記結束」升級為「結束」——寫實際分鐘；回訪與「開：」不動時刻（原 v2.23 規格【十四】第 13 條只加補記行） */
  if(op.type==='note'){ inp.description=insertLine(fdsc,stamp.slice(0,10)+' 排程備註：'+noteClean(op.text)); return inp; } /* v2.10：一律追加；不加調整行 */
  if(op.type==='est'){ inp.description=setEst(fdsc,op.est); return inp; }
  if(op.type==='imp'){ inp.description=setImp(fdsc,op.imp); return inp; } /* GitHub v1.2.0：手動標重要度，空值＝拿掉這行 */
  if(op.type==='fixdate'){ if(hasFix(fdsc))return inp; inp.description=insertLine(fdsc,'日期固定：這天發生的事，不改期'); return inp; }
  if(op.type==='unfixdate'){ inp.description=removeFix(fdsc); return inp; }
  if(op.type==='holdset'){ if(hasHold(fdsc))throw {code:'stale',message:'這筆已標為等候，請按「重新讀取」'}; var hw=String(op.who==null?'':op.who).trim(); if(!hw)throw {code:'bad_op',message:'等候要寫對象'}; if(op.chMd&&!/^\d{2}\/\d{2}$/.test(op.chMd))throw {code:'bad_op',message:'追蹤日格式不對'}; inp.description=insertLine(fdsc,holdLine(hw,op.why,op.chMd||'')); return inp; } /* v3.85 規格【十八】第 12 條：寫等候行（位置照【八】第 4 條：有錨點行插在之前，否則接在最後），不加調整行 */
  if(op.type==='holdchase'){ if(!hasHold(fdsc))throw {code:'stale',message:'這筆已沒有等候行，請按「重新讀取」'}; if(op.chMd&&!/^\d{2}\/\d{2}$/.test(op.chMd))throw {code:'bad_op',message:'追蹤日格式不對'}; inp.description=setHoldChase(fdsc,op.chMd||''); return inp; } /* 改追蹤日：只改同一行，不寫調整行、不算延期 */
  if(op.type==='holddone'){ if(!hasHold(fdsc))throw {code:'stale',message:'這筆已沒有等候行，請按「重新讀取」'}; var hd=removeHold(fdsc); if(!op.to){ inp.description=hd; return inp; } /* 不可改期的事件只拿掉等候行 */
    var hf=freshShape(fr), ht={allday:true,date:op.to}; inp.allDay=true; inp.startTime=dayIso(op.to); inp.endTime=dayIso(addDays(op.to,1));
    if(!hf.allday){ hd=setEst(hd,Math.round((hf.e-hf.s)/15)*15/60||0.25); remInp(inp,'none'); } /* 定時改今天的全天：同改期，原時長寫成預計工時行、清掉提醒 */
    var hL=stamp+' 儀表板調整：由 '+labelT(hf)+' 移至 '+labelT(ht), hN=delayN({dsc:hd,date:hf.date}), hd0=hd; hd=dropAdj(hd); inp.description=insertLine(hd,hL+'（累計延期 '+hN+' 次）'); /* 這次不算延期：寫目前次數的「累計延期」，同批刪舊調整行只留這筆 */
    if(inp.description.length>DESC_MAX){ op.noLine=true; inp.description=hd0; } /* 超過上限：照拿掉等候行與改日期，不加調整行 */
    return inp; }
  if(op.type==='rem'){ if(freshShape(fr).allday)throw {code:'bad_op',message:'全天事件無法設提醒，請先排定時間'}; return remInp(inp,op.rem); } /* v1.15：只改提醒，不加調整行 */
  if(op.type==='time'){
    var from=freshShape(fr), to=op.to, dsc=fdsc;
    if(to.allday){
      var span=from.allday?from.span:1;
      inp.allDay=true; inp.startTime=dayIso(to.date); inp.endTime=dayIso(addDays(to.date,span));
      if(!from.allday)dsc=setEst(dsc,Math.round((from.e-from.s)/15)*15/60||0.25); /* 定時拖回全天：原時長寫成預計工時行 */
      if(!from.allday)remInp(inp,'none'); /* v2.01：轉回全天時清掉提醒（useDefaultReminders false、不帶 override），與收工第三節提醒條一致；也避免「開始前 5 分」變成前一天 23:55 跳通知 */
      to=Object.assign({},to,{allday:true});
    } else {
      inp.startTime=iso(to.date,to.s); inp.endTime=iso(to.e>=1440?addDays(to.date,1):to.date,to.e%1440); inp.timeZone='Asia/Taipei';
      if(from.allday){ inp.allDay=false; dsc=removeEst(dsc); remInp(inp,op.rem!=null?op.rem:REM_DEFAULT); } /* 全天轉定時一定要帶 allDay:false（2026-10-07 實測）；v1.15 起排上時間就設「開始前 5 分跳通知」（v1.0–v1.14 是清掉提醒） */
      else if(op.rem!=null)remInp(inp,op.rem); /* 定時改定時：提醒是相對時間，會跟著走；有指定才改 */
    }
    var adjL=stamp+' 儀表板調整：由 '+labelT(from)+' 移至 '+labelT(to), dP=delayN({dsc:dsc,date:from.date}), dN=delayN({dsc:insertLine(dsc,adjL),date:to.date}), dsc0=dsc; /* v3.58 規格【八】第 3 條：只留最近一筆調整行，行尾帶寫入後的已延期次數；這次算延期（次數增加）寫「第 N 次延期」，否則寫「累計延期 N 次」 */
    dsc=dropAdj(dsc); inp.description=insertLine(dsc,adjL+(dN>dP?'（第 '+dN+' 次延期）':'（累計延期 '+dN+' 次）'));
    if(inp.description.length>DESC_MAX){ op.noLine=true; dsc=dsc0; if(dsc.length<=DESC_MAX&&dsc!==fdsc)inp.description=dsc; else delete inp.description; } /* v3.58：超過上限時不加調整行，舊調整行也不刪（次數留在舊行） */ /* v2.87 規格【八】第 3 條：說明會超過日曆上限時照改時間、不加調整行 */
    return inp; }
  /* v3.07：停用的凍結寫入分支已刪除 */
  if(op.type==='sonnet'){ var sd=sonnetDesc(fdsc,!!op.fork); if(sd===fdsc)throw {code:'stale',message:'開場白第一行不是「建議模型：」或已是 Sonnet，未改'}; inp.description=sd; return inp; } /* v2.73 規格【十七】第 3 條：只改開場白第一行的建議模型 */
  if(op.type==='undo'){ var b=op.before, bs=freshShape(b);
    inp.summary=b.summary||''; inp.colorId=b.colorId||'0';
    if(bs.allday){ inp.allDay=true; inp.startTime=dayIso(bs.date); inp.endTime=dayIso(addDays(bs.date,bs.span)); }
    else { inp.startTime=b.start.dateTime; inp.endTime=b.end.dateTime; inp.timeZone='Asia/Taipei'; if(freshShape(fr).allday)inp.allDay=false; }
    inp.description=insertLine(b.description||'',stamp+' 儀表板調整復原'); /* v3.05 L11 規格【八】第 5 條：復原一律寫一行（原 v1.15 只改提醒時不加） */
    var br=remOf(b); if(br.known)remInp(inp,br.mode==='default'?'default':br.mode==='none'?'none':br.mode==='min'?br.min:null); /* v1.15：提醒一起退回 */
    return inp; }
  throw {code:'bad_op',message:'未知的寫入類型'};
}
/* 建立請假／補班事件（v1.2，只有這兩種標題可建） */
function buildCreate(spec){
  if(!LUNCHOT_RE.test(spec.summary)&&!EVEOT_RE.test(spec.summary)&&!EARLY_RE.test(spec.summary)&&!LEAVE_RE.test(spec.summary)&&!MAKEUP_RE.test(spec.summary)&&!ALARM_RE.test(spec.summary)&&!NOCHURCH_RE.test(spec.summary)&&!NOOP_RE.test(spec.summary)&&!WS_RE.test(spec.summary)&&!LVREC_RE.test(spec.summary)&&!LVFORK_RE.test(spec.summary)&&!PX_RE.test(spec.summary)&&!(NEXT_RE.test(spec.summary)&&NEXT_DESC_RE.test(spec.description||'')))throw {code:'bad_op',message:'只能建立「請假」「補班」「設鬧鐘」「'+NOCHURCH_T+'」「'+NOOP_T+'」「午休加班」「晚上加班」「提前下班」「'+S.kw.leaveRecords.map(function(r){return r.title}).join('／')+'」「開：請假」「開：加班申請」「代記星星」事件'};
  var inp={calendarId:spec.calId,summary:spec.summary,description:spec.description||'',notificationLevel:'NONE',useDefaultReminders:false,availability:spec.free?'AVAILABILITY_FREE':'AVAILABILITY_BUSY'};
  if(spec.allday){ inp.allDay=true; inp.startTime=dayIso(spec.date); inp.endTime=dayIso(addDays(spec.date,spec.span||1)); }
  else { inp.startTime=iso(spec.date,spec.s); inp.endTime=iso(spec.date,spec.e); inp.timeZone='Asia/Taipei'; }
  if(spec.popup0){ delete inp.useDefaultReminders; inp.overrideReminders=[{method:'popup',minutes:0}]; } /* 設鬧鐘提醒要跳通知 */
  if(spec.defRem)inp.useDefaultReminders=true; /* v3.27 下次約定事件：提醒照那本日曆的預設 */
  return inp;
}
function specFromEvent(ev,calId){ var sh=freshShape(ev); return {calId:calId,summary:ev.summary||'',description:ev.description||'',allday:sh.allday,date:sh.date,span:sh.span,s:sh.s,e:sh.e,free:ev.transparency==='transparent',popup0:ALARM_RE.test(ev.summary||'')||PX_RE.test(ev.summary||'')};
}

/* v2.73 規格【十七】第 3 條：改 Sonnet——回訪改 ③、「開：」改 ② 開場白的第一行；第一行不是「建議模型：」、說明是 HTML 或已是 Sonnet 時原樣退回（頁面據此把選項反灰） */
function sonnetDesc(d,fork){ d=String(d||''); if(/<br\s*\/?>|<\/p>|<\/div>/i.test(d))return d; var ls=d.split('\n'), i=-1, k;
  for(k=0;k<ls.length;k++){ if((fork?/^\s*②/:/^\s*③/).test(ls[k])){ i=k; break; } } if(i<0)return d;
  var m=ls[i].match(/^(\s*[②③]\s*(?:開場[ \t]*Prompt[ \t]*[：:]|(?:岔題)?開場白(?:全文)?[：:])?[ \t]*)(.*)$/); if(!m)return d; var j=i, pre=m[1], body=m[2];
  if(!body.trim()){ j=i+1; while(j<ls.length&&!ls[j].trim())j++; if(j>=ls.length)return d; pre=''; body=ls[j]; }
  var mm=body.match(/^(\s*建議模型[：:]\s*)([A-Za-z]+)(.*)$/); if(!mm||/^sonnet$/i.test(mm[2]))return d;
  ls[j]=pre+mm[1]+'Sonnet'+mm[3]; return ls.join('\n'); }
/* ---- 寫入一批（每筆先 get_event 重讀、比對；失敗即停，已完成的留給復原） ---- */
var DESC_MAX=8192; /* v2.87：Google 日曆說明上限約 8192 字，超過時回「Internal error encountered」 */
async function runBatch(api,ops,stamp,opt){
  var done=[], updated=[], failed=[];
  if(opt&&opt.skip){ for(var j=0;j<ops.length;j++){ try{ var r1=await runBatch(api,[ops[j]],stamp); done=done.concat(r1.done); updated=updated.concat(r1.updated); }catch(x){ done=done.concat(x.done||[]); updated=updated.concat(x.updated||[]); if(x.fresh)updated.push(x.fresh); failed.push({id:ops[j].id,title:(ops[j].ev&&ops[j].ev.summary)||'',code:x.code||'unknown',msg:String(x.message||x).slice(0,160)}); if(/^(?:server_not_connected|needs_reauth|not_in_manifest|consent_required|not_granted)$/.test(x.code||'')){ for(var k=j+1;k<ops.length;k++)failed.push({id:ops[k].id,title:(ops[k].ev&&ops[k].ev.summary)||'',code:'skipped',msg:'前一筆因連線或權限停下，未嘗試'}); break; } } } return {done:done,updated:updated,failed:failed}; } /* v2.87 規格【十三】第 10 條：單筆失敗跳過，其餘照寫；連線或權限錯誤時其餘不再試 */
  for(var i=0;i<ops.length;i++){ var op=ops[i];
    if(op.type==='create'){ var cin; try{ cin=buildCreate(op.spec); var cr=await api.create(cin); }catch(x){ x.done=done;x.updated=updated; throw x; }
      done.push({calId:op.calId,id:cr.id,before:null,after:cr,created:true}); updated.push({calId:op.calId,ev:cr}); continue; }
    var fr=await api.get(op.calId,op.id);
    if(op.type==='delete'){ if(op.ev&&!sameAsPage(fr,op.ev))throw {code:'stale',message:'「'+(fr.summary||'')+'」在日曆上已變更，請按「重新讀取」',done:done,updated:updated};
      if(!LUNCHOT_RE.test(fr.summary||'')&&!EVEOT_RE.test(fr.summary||'')&&!EARLY_RE.test(fr.summary||'')&&!LEAVE_RE.test(fr.summary||'')&&!MAKEUP_RE.test(fr.summary||'')&&!ALARM_RE.test(fr.summary||'')&&!NOCHURCH_RE.test(fr.summary||'')&&!NOOP_RE.test(fr.summary||'')&&!WS_RE.test(fr.summary||'')&&!LVREC_RE.test(fr.summary||'')&&!PX_RE.test(fr.summary||'')&&!((op.undo||op.nuFork)&&LVFORK_RE.test(fr.summary||''))&&!(op.undo&&NEXT_RE.test(fr.summary||'')&&NEXT_DESC_RE.test(fr.description||'')))throw {code:'bad_op',message:'只能刪除「請假」「補班」「設鬧鐘」「'+NOCHURCH_T+'」「'+NOOP_T+'」「午休加班」「晚上加班」「提前下班」「代記星星」事件',done:done,updated:updated};
      try{ await api.del({calendarId:op.calId,eventId:op.id,notificationLevel:'NONE'}); }catch(x){ x.done=done;x.updated=updated; throw x; }
      done.push({calId:op.calId,id:op.id,before:fr,after:null,deleted:true}); updated.push({calId:op.calId,id:op.id,removed:true}); continue; }
    /* v2.20 規格【八】第 2 條：比對不符時把日曆現況帶回（fresh），畫面換成該筆現況，不必重讀整個日曆 */
    var fresh={calId:op.calId,ev:fr}, now=labelT(freshShape(fr));
    if(op.type==='undo'){ if(!sameAsPage(fr,{raw:op.after}))throw {code:'stale',message:'「'+(fr.summary||'')+'」在上次寫入後又有變更，無法復原；畫面已改成日曆上的現況（'+now+'）',done:done,updated:updated,fresh:fresh}; }
    else if(op.ev&&!sameAsPage(fr,op.ev))throw {code:'stale',message:'「'+(fr.summary||'')+'」在日曆上已是 '+now+'，畫面已同步；要再改請再按一次',done:done,updated:updated,fresh:fresh};
    var inp; try{ inp=buildUpdate(fr,op,stamp); }catch(x){ x.done=done;x.updated=updated; if(x.code==='stale'){ x.fresh=fresh; x.message=String(x.message||'').replace(/，?請按「重新讀取」/,'，畫面已同步'); } throw x; }
    if(inp.description!=null&&inp.description.length>DESC_MAX)throw {code:'desc_too_long',message:'「'+(fr.summary||'')+'」說明寫入後會有 '+inp.description.length+' 字，超過 Google 日曆上限 '+DESC_MAX+' 字，這筆沒寫入；請到它的對話精簡說明',done:done,updated:updated}; /* v2.87 */
    var up; try{ up=await api.update(inp); }catch(x){ x.done=done;x.updated=updated; throw x; }
    /* v2.20 規格【八】第 6 條：寫完一律 get_event 重讀，以讀回版本更新畫面；update_event 的回傳只在重讀失敗時備用 */
    var after=null; try{ after=await api.get(op.calId,op.id); }catch(_){ after=null; }
    if(!after||!after.id)after=(up&&up.id)?up:null;
    if(!after)throw {code:'reread_failed',message:'已寫入日曆，但讀不回這筆；請按「重新讀取」核對',done:done.concat([{calId:op.calId,id:op.id,before:fr,after:{id:op.id}}]),updated:updated};
    done.push({calId:op.calId,id:op.id,before:fr,after:after,noLine:!!op.noLine}); updated.push({calId:op.calId,ev:after});
  }
  return {done:done,updated:updated};
}

/* ---- v2.07 規格【三】第 3 條 (8)：已延期次數（v3.59 從畫面層搬進 SM，buildUpdate 寫調整行要用） ---- */
function adjDate(lbl,stamp){ var m=String(lbl).match(/(\d{1,2})\/(\d{1,2})/); if(!m)return ''; var y=+stamp.slice(0,4), d=function(yy){ return yy+'-'+('0'+m[1]).slice(-2)+'-'+('0'+m[2]).slice(-2); }, t=function(x){ return Date.parse(x+'T00:00:00Z'); }, c=d(y), gap=t(c)-t(stamp); if(gap>15552000000)c=d(y-1); else if(gap<-15552000000)c=d(y+1); return c; }
var ADJ_RE=/(^|\n|<br\s*\/?>|<\/?p[^>]*>|<\/?div[^>]*>)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+\d{1,2}:\d{2}(?::\d{2})?[ \t]+儀表板調整：由[^\n<]*/i; /* v3.58：舊調整行（不含「儀表板調整復原」） */
function dropAdj(dsc){ dsc=dsc||''; var m; while((m=dsc.match(ADJ_RE))){ var at=m.index+m[1].length, end=m.index+m[0].length, sep=dsc.slice(end).match(/^(\r?\n|<br\s*\/?>)/i); if(sep)end+=sep[0].length; else if(m[1]&&/^(\n|<br)/i.test(m[1]))at=m.index; dsc=dsc.slice(0,at)+dsc.slice(end); } return dsc; }
function delayN(e){ if(!e||!e.dsc)return 0; var n=0, prev='', st=false, re=/^\s*(\d{4}-\d{2}-\d{2})\s+\d{1,2}:\d{2}(?::\d{2})?\s+儀表板調整：由\s*(.+?)\s*移至\s*(.+?)\s*$/; String(e.dsc).replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').split('\n').forEach(function(l){ if(/^\s*\d{4}-\d{2}-\d{2}\s+\d{1,2}:\d{2}\s*對話開始/.test(l)||/^\s*\d{4}-\d{2}-\d{2}\s+上一棒紀錄移至結果檔/.test(l)){ st=true; return; } /* v3.61 規格【三】第 3 條 (8)：交棒摘要行也算對話開始 */ var m=l.match(re); if(!m)return; var x=adjDate(m[2],m[1]), y=adjDate(m[3],m[1]); if(!x||!y)return; var k=m[3].match(/（(?:第\s*(\d+)\s*次延期|累計延期\s*(\d+)\s*次)）$/); if(k){ n=+(k[1]||k[2]); prev=y; st=false; return; } /* v3.58 規格【三】第 3 條 (8)：行尾帶次數的調整行，次數以行上數字為準 */ if(prev&&x>prev&&!st)n++; if(y>x)n++; prev=y; st=false; }); if(prev&&e.date>prev&&!st)n++; return n; } /* v3.05 交M19：上一行調整行之後有「對話開始」行時，沒寫調整行的日期變動是對話開始與收工移回的，不算延期 */
return {delayN:delayN,dropAdj:dropAdj,adjDate:adjDate,ADJ_RE:ADJ_RE,WS_RE:WS_RE,setWs:setWs,wsOf:wsOf,liveOf:liveOf,concur:concur,unionIn:unionIn,PAR_MAX:PAR_MAX,noteClean:noteClean,hasFix:hasFix,getImp:getImp,setImp:setImp,removeFix:removeFix,hasHold:hasHold,holdOf:holdOf,removeHold:removeHold,setHoldChase:setHoldChase,holdLine:holdLine,CALS:CALS,HOLIDAY_CAL:HOLIDAY_CAL,AM:AM,PM:PM,EST_OPTS:EST_OPTS,EST_GUESS:EST_GUESS,
  esc:esc,pad:pad,ymd:ymd,md:md,addDays:addDays,eventDate:eventDate,insertLine:insertLine,lastOrigColor:lastOrigColor,nowTaipei:nowTaipei,
  hm:hm,toMin:toMin,fmtDur:fmtDur,headLinks:headLinks,slots:slots,slotOf:slotOf,slotCap:slotCap,sleepFor:sleepFor,buildCreate:buildCreate,specFromEvent:specFromEvent,LEAVE_RE:LEAVE_RE,LUNCHOT_RE:LUNCHOT_RE,EVEOT_RE:EVEOT_RE,EARLY_RE:EARLY_RE,lunchWin:lunchWin,MAKEUP_RE:MAKEUP_RE,ALARM_RE:ALARM_RE,NOCHURCH_RE:NOCHURCH_RE,NOOP_RE:NOOP_RE,OP_END:OP_END,EVE_WORK:EVE_WORK,remOf:remOf,remInp:remInp,REM_DEFAULT:REM_DEFAULT,REM_OPTS:REM_OPTS,postpone:postpone,swapPair:swapPair,WORSHIP_RE:WORSHIP_RE,ruleInfo:ruleInfo,simulate:simulate,suggestDates:suggestDates,stepCount:stepCount,iso:iso,weekday:weekday,wdName:wdName,fmtH:fmtH,getEst:getEst,setEst:setEst,removeEst:removeEst,
  parseEvent:parseEvent,column:column,isWorkday:isWorkday,hours:hours,planColumn:planColumn,ceil5:ceil5,label:label,labelT:labelT,
  freshShape:freshShape,sameAsPage:sameAsPage,buildUpdate:buildUpdate,runBatch:runBatch,sameOf:sameOf,sonnetDesc:sonnetDesc,LVMARK_RE:LVMARK_RE,LVREC_RE:LVREC_RE,LVFORK_RE:LVFORK_RE,OTFORK_RE:OTFORK_RE,NEXT_RE:NEXT_RE,NEXT_DESC_RE:NEXT_DESC_RE,LV_RE:LV_RE,PX_RE:PX_RE,PXKEEP_LINE:PXKEEP_LINE,PXKEEP_RE:PXKEEP_RE,pxTitle:pxTitle,pxDesc:pxDesc,RT:RT,LBL:LBL,S:S,WS_TITLE:WS_TITLE,NOCHURCH_T:NOCHURCH_T,NOOP_T:NOOP_T,reEsc:reEsc};
})();

/* ========== v3.86 規格 v4.28【十三】第 18 條：規則排程（規劃排程不呼叫 Claude；純函式，不碰畫面，可在 node 測試）。同一份資料每次排出一樣：不用亂數與現在時刻，比較一律用字碼順序 ========== */
var RS=(function(){
'use strict';
var IR={'高':0,'中':1,'低':2};
var MAX={par:5,barW:36,barR:11,over:2,ahead:10}; /* 方案為 Max 時才生效（【三】第 16 條 (13)）：② 可重疊類同一時刻最多 5 件；⑥ 每日最多棒數 工作日 36、非工作日 11（暫代值，待第 12 步換算：任務新結構第 12 步，量 12/11 21:00–12/18 21:00）；③ 已排點數－可用點數 ≥ 2 算超出；⑦ 超前 10 點以上 */
var EARLY_MIN=15, EARLY_FULL=3, EARLY_DEF=2, EARLY_FOCUS=10; /* 第 18 條 (4)：建議提前 */
var SLOTN={morn:'晨間',am:'上午',pm:'下午',eve:'晚上',church:window.SETTINGS.rt.churchLabel};
function pad(n){ return (n<10?'0':'')+n; }
function hm(m){ m=Math.round(m); return pad(Math.floor(m/60))+':'+pad(m%60); }
function md(d){ return d?d.slice(5,7)+'/'+d.slice(8,10):''; }
function durT(m){ m=Math.max(0,Math.round(m)); var h=Math.floor(m/60), r=m%60; return h?h+' 時'+(r?' '+r+' 分':''):r+' 分'; }
function sc(a,b){ a=String(a==null?'':a); b=String(b==null?'':b); return a<b?-1:a>b?1:0; }
function imp(x){ var v=IR[x.imp]; return v==null?1:v; }
/* 排程備註固定選項（【八】第 7 條）：今天不排／排上午／排下午／排晚上／不早於 MM/DD；其他字樣＝自由文字，不影響排法 */
var NOTE_OPTS=['今天不排','排上午','排下午','排晚上'];
function noteKind(text,on,day){ var t=String(text||'').trim(), o={raw:t,on:on||'',k:'free'};
  if(t==='今天不排')o.k=(on&&day&&on!==day)?'old':'none'; else if(t==='排上午')o.k='am'; else if(t==='排下午')o.k='pm'; else if(t==='排晚上')o.k='eve';
  else { var m=t.match(/^不早於\s*(\d{1,2})\/(\d{1,2})$/); if(m&&on){ var y=+on.slice(0,4); if(+m[1]<+on.slice(5,7))y++; o.k='after'; o.d=y+'-'+pad(+m[1])+'-'+pad(+m[2]); } }
  if(!t)o.k='';
  return o; }
function noteLabel(n){ return !n||!n.raw?'':n.raw; }
/* 時段偏好（第 18 條 (2)）：公司、品牌 只排上午下午；家庭、小孩排晨間與晚上；其他照 prefSlots（工作日：等人回覆的先下午；非工作日上午、下午、晚上） */
function prefOf(it,work){ var c=it.cal, wk=c==='ctx'||c==='ndess'||c==='company', P; if(work)P=wk?['am','pm']:['eve']; else P=['am','pm','eve']; /* GitHub v1.2.6 規格 v4.46：晨間不排（Anders 2026-12-17：晨間沒辦法好好做事），晨間已排的事照舊當固定 */
  if(it.rcK&&P.indexOf(it.rcK)>0)P=[it.rcK].concat(P.filter(function(k){return k!==it.rcK})); return P; } /* GitHub v1.1.2 試用（Anders 2026-12-14 定，規格未寫入）：工作日白天（上午、下午）只排 CTX、NDESS 的事；個人、家庭、兒子日曆的事只排晨間與晚上，排滿就改期、不回頭佔白天。非工作日 CTX 不排（前面已擋），其餘全天可排。今天已排的定時事件只在原時段合乎規則時先留原時段 */
function isWork(it){ return it.cal==='ctx'||it.cal==='ndess'; } /* it.cal＝日曆 role（toIt 帶 e.crole） */
function isFam(it){ return it.cal==='family'||it.cal==='kid'; }
/* 同任務前後棒：同一步依 N 執行→各子棒 N-M（逐層比數字）→N 審查；不同主序號依數字比（同【十三】第 9 條 (9)） */
function stepCmp(a,b){ var x=String(a.n).split('-').map(Number), y=String(b.n).split('-').map(Number); if(x[0]!==y[0])return x[0]-y[0]; var g=function(p,w){ return p.length>1?1:(w==='審查'?2:0); }, ga=g(x,a.w), gb=g(y,b.w); if(ga!==gb)return ga-gb; if(ga===1){ for(var i=1;i<Math.max(x.length,y.length);i++){ var p=x[i]==null?-1:x[i], q=y[i]==null?-1:y[i]; if(p!==q)return p-q; } return (a.w==='審查'?1:0)-(b.w==='審查'?1:0); } return 0; }
/* 排序鍵（第 18 條 (1)）：① 本人 親自指定 ② 方向題（清理積壓：逾期逾時先；先做別人在等的：會卡住別人先；陪伴家人：家庭、小孩日曆的事先） ③ 重要度 ④ 會卡住別人 ⑤ 優先推進 ⑥ 回訪先於「開：」與提醒（v4.41） ⑦ 原日期早 ⑧ 工時短 ⑨ 標題字典序、事件 id */
function cmpOf(opt){ var dir=(opt&&opt.dir)||''; return function(a,b){
  return ((b.must?1:0)-(a.must?1:0))
    ||(dir==='清理積壓'?((b.overdue||b.stale?1:0)-(a.overdue||a.stale?1:0)):dir==='先做別人在等的'?((b.block?1:0)-(a.block?1:0)):dir==='陪伴家人'?((isFam(b)?1:0)-(isFam(a)?1:0)):0)
    ||(imp(a)-imp(b))||((b.block?1:0)-(a.block?1:0))||((b.focus?1:0)-(a.focus?1:0))||((b.rev?1:0)-(a.rev?1:0))||sc(a.date,b.date)||((a.min||0)-(b.min||0))||sc(a.title,b.title)||sc(a.id,b.id); }; }
function order(items,opt){ var cmp=cmpOf(opt), L=items.slice().sort(cmp);
  if(opt&&opt.dir==='照原本的排'){ var M=L.filter(function(x){return x.must}), R=L.filter(function(x){return !x.must&&x.rc}).sort(function(a,b){ return (a.rcS-b.rcS)||cmp(a,b); }), O=L.filter(function(x){return !x.must&&!x.rc}); L=M.concat(R,O); } /* 照原本的排：今天已排的事保留原先後，排在指定的事之後、其他待安排之前 */
  var by={}; L.forEach(function(it,i){ if(it.stepK)(by[it.stepK]=by[it.stepK]||[]).push(i); });
  Object.keys(by).sort().forEach(function(k){ var ix=by[k]; if(ix.length<2)return; var mem=ix.map(function(i){return L[i]}).sort(function(a,b){ return stepCmp({n:a.stepN,w:a.stepW},{n:b.stepN,w:b.stepW})||cmp(a,b); }); ix.forEach(function(i,j){ L[i]=mem[j]; }); }); /* 同任務的棒互換位置，前一棒在前 */
  return L; }
/* 理由用的排序標記：只寫實際起作用的鍵 */
function tagsOf(it,opt){ var t=[], dir=(opt&&opt.dir)||''; if(it.must)t.push('你指定：'+(it.mustWhy||'排進今天')); if(dir==='清理積壓'&&(it.overdue||it.stale))t.push(it.stale?'逾時先清':'逾期先清'); if(dir==='先做別人在等的'&&it.block)t.push('別人在等，先做'); if(dir==='陪伴家人'&&isFam(it))t.push('陪伴家人・家庭的事先'); t.push((it.imp||'中')+((it.impWhy&&it.imp!=='中'&&!it.block)?'（'+it.impWhy+'）':'')); if(it.block&&dir!=='先做別人在等的')t.push('他人在等這件'); if(it.focus)t.push('優先推進'); if(it.rev)t.push('回訪'); if(it.overdue&&dir!=='清理積壓')t.push('逾期 '+md(it.date)); return t.join('・'); }
function ivMaxOvl(busy,s,e){ var pts=[s]; busy.forEach(function(z){ if(z.ovl&&z.s>s&&z.s<e)pts.push(z.s); }); var mx=0; pts.forEach(function(p){ var n=0; busy.forEach(function(z){ if(z.ovl&&z.s<=p&&z.e>p)n++; }); if(n>mx)mx=n; }); return mx; }
/* 放得下：不允許並行時不可重疊；允許並行時可重疊類可疊在任何事上（方案為 Max 時同一時刻最多 parMax 件），獨立類只疊在可重疊類上（同【十四】第 2、14 條） */
function fitsAt(busy,s,e,it,loose,parMax){ if(busy.some(function(z){ return z.hard&&!(e<=z.s||s>=z.e); }))return false; /* GitHub v1.2.5 規格 v4.45【十三】第 18 條 (2)：日期固定預留不讓任何事疊上 */ if(!loose)return busy.every(function(z){ return e<=z.s||s>=z.e; }); if(it.ovl){ if(!(parMax<Infinity))return true; return ivMaxOvl(busy,s,e)<parMax; } return busy.every(function(z){ return z.ovl||e<=z.s||s>=z.e; }); }
function plan(inp){
  var opt=inp.opt||{}, work=!!inp.work, lo=inp.lo||0, day=inp.date, par=!!opt.par, isMax=opt.plan==='Max', parMax=Math.min(isMax?MAX.par:Infinity,SM.PAR_MAX), dir=opt.dir||'';
  var slots=(inp.slots||[]).filter(function(x){ return !x.fixed&&(!x.dir||x.dir!=='留白不排'); }), SL={}; slots.forEach(function(x){ SL[x.k]=x; });
  var busy=(inp.busy||[]).map(function(z){ return {s:z.s,e:z.e,ovl:!!z.ovl,hard:!!z.hard,id:z.id||''}; });
  var today=[], rest=[], placedBy={}, restBy={}, bars=+(opt.usedBars||0), quota=null, nofit=0;
  if(isMax){ var cap=work?MAX.barW:MAX.barR; quota=cap; if(opt.usageBars!=null)quota=Math.min(cap,Math.max(0,opt.usageBars)); } /* ⑥ 配額＝每日棒數與用量棒數（本週到 95% 還能開幾棒）較小者 */
  var ahead=isMax&&!!opt.ahead;
  var parBy=opt.parBy||null; function capOf(k){ var c=parMax; if(parBy){ var g=(work&&(k==='am'||k==='pm'))?parBy.work:parBy.off; if(g!=null)c=Math.min(c,Math.max(1,+g||1)); } return c; } /* GitHub v1.2.0 規格 v4.41【十四】第 14 條：同時件數分上班時段（工作日上午、下午）與上班以外（晨間、晚上、非工作日整天），1＝那段不疊 */
  function allowed(it,k){ var sl=SL[k]; if(!sl)return false; if(sl.dir==='排工作'&&!isWork(it))return false; if(sl.dir==='排家庭與孩子'&&!isFam(it))return false; return true; }
  function find(it,keys,floor,maxS){ var d=it.min||30; for(var pass=0;pass<(par?2:1);pass++){ for(var i=0;i<keys.length;i++){ var k=keys[i]; if(!allowed(it,k))continue; var cap=capOf(k); if(pass===1&&cap<=1)continue; var sl=SL[k], a=Math.max(sl.w[0],lo,floor||0), b=sl.w[1];
      var cs=[a].concat(busy.map(function(z){return z.e}).filter(function(t){return t>a&&t<b})).sort(function(x,y){return x-y});
      for(var j=0;j<cs.length;j++){ var s=Math.ceil(cs[j]/5)*5; /* GitHub v1.1.2 試用：起點對齊到 5 分 */ if(maxS!=null&&s>=maxS)break; if(s+d<=b&&fitsAt(busy,s,s+d,it,pass===1,cap))return {k:k,s:s,e:s+d,ki:i,par:pass===1&&!busy.every(function(z){return s+d<=z.s||s>=z.e})}; } } } return null; }
  function freeMin(){ var f=0; slots.forEach(function(sl){ if(sl.dir==='留白不排')return; var a=Math.max(sl.w[0],lo), b=sl.w[1]; if(b<=a)return; var iv=busy.filter(function(z){return z.e>a&&z.s<b}).map(function(z){return [Math.max(a,z.s),Math.min(b,z.e)]}).sort(function(x,y){return x[0]-y[0]}), used=0, c=a; iv.forEach(function(v){ if(v[1]<=c)return; used+=v[1]-Math.max(c,v[0]); c=v[1]; }); f+=b-a-used; }); return f; }
  function slotTxt(k){ var s=SL[k]; return s?(s.t||SLOTN[k]||k):(SLOTN[k]||k); }
  function toRest(it,code,why,x){ var r={id:it.id,code:code,why:why}; if(x)for(var q in x)r[q]=x[q]; rest.push(r); restBy[it.id]=r; }
  function put(it,p,why,early){ busy.push({s:p.s,e:p.e,ovl:!!it.ovl,id:it.id}); var t={id:it.id,slot:p.k,s:p.s,e:p.e,why:why,early:!!early,par:!!p.par}; today.push(t); placedBy[it.id]=t; if(it.claude)bars++; return t; }
  function where(p,keys,lead){ var nm=slotTxt(p.k), skip=keys.slice(0,p.ki).filter(function(k){return SL[k]}).map(slotTxt); return (lead||'')+'→ '+nm+(skip.length?' '+hm(p.s)+'（'+skip.join('、')+'已滿）':'第一個放得下的空檔 '+hm(p.s))+(p.par?'（並行）':''); }
  var stepEnd={}, stepOut={};
  var L=order(inp.items||[],opt), reqA=opt.req&&opt.req.a, reqB=opt.req&&opt.req.b, reqRel=opt.req&&opt.req.rel;
  if(reqA&&reqB&&reqRel==='after'){ var ia=-1, ib=-1; L.forEach(function(x,i){ if(x.id===reqA)ia=i; if(x.id===reqB)ib=i; }); if(ia>=0&&ib>ia){ var A=L.splice(ia,1)[0]; L.splice(ib,0,A); } } /* A 排在 B 之後：A 移到 B 後面再放 */
  var rank={}; L.forEach(function(x,i){ rank[x.id]=i+1; });
  /* GitHub v1.2.5 規格 v4.45【十三】第 18 條 (2)、第 19 條 (1)：日期固定的事先在時段最前面預留時間（公司、品牌 從上午起，其他從晨間、晚上起；非工作日全天），不讓其他事疊上、不寫日曆；放不下的只計件數 */
  var resv=[], resvMiss=[]; (inp.resv||[]).forEach(function(r){ var it={id:r.id,cal:r.cal,min:Math.max(5,r.min||30),ovl:false}, keys=prefOf(it,work).filter(function(k){ return !!SL[k]&&SL[k].dir!=='留白不排'; }), p=null, d=it.min;
    for(var i=0;i<keys.length&&!p;i++){ var sl=SL[keys[i]], a=Math.max(sl.w[0],lo), b=sl.w[1], cs=[a].concat(busy.map(function(z){return z.e}).filter(function(t){return t>a&&t<b})).sort(function(x,y){return x-y}); for(var j=0;j<cs.length;j++){ var s0=Math.ceil(cs[j]/5)*5; if(s0+d<=b&&busy.every(function(z){ return s0+d<=z.s||s0>=z.e; })){ p={k:keys[i],s:s0,e:s0+d}; break; } } }
    if(!p){ resvMiss.push(r.id); return; } busy.push({s:p.s,e:p.e,ovl:false,hard:true,id:r.id}); resv.push({id:r.id,slot:p.k,s:p.s,e:p.e}); });
  var minS={};
  L.forEach(function(it){ var tg='#'+rank[it.id]+'｜'+tagsOf(it,opt)+' ', n=it.note||null, lk=it.lock||null;
    if(lk&&lk.kind==='drop'){ toRest(it,'drop','你要：今天不排'); return; }
    if(n&&n.k==='none'&&!lk&&!it.must){ toRest(it,'note','備註：今天不排'); return; }
    if(n&&n.k==='after'&&n.d>day&&!lk&&!it.must){ toRest(it,'after','備註：不早於 '+md(n.d),{minD:n.d}); return; }
    if(it.cal==='ctx'&&!work&&!lk){ toRest(it,'ctx','非工作日不排公司的事'); return; }
    if(it.carry&&!it.must){ toRest(it,'carry',it.carry); return; }
    if(ahead&&it.heavy&&!it.must&&!it.rc&&!lk){ toRest(it,'heavy','用量超前 '+opt.aheadN+' 點，「重」的事不排今天',{win:true}); return; }
    if(it.stepK&&stepOut[it.stepK]&&!lk){ toRest(it,'step','前一棒「'+stepOut[it.stepK]+'」沒排進今天，這棒跟著改期'); return; }
    if(it.blockedBy&&!lk){ toRest(it,'step','前一棒「'+it.blockedBy+'」排在之後，這棒不排今天'); if(it.stepK)stepOut[it.stepK]=stepOut[it.stepK]||it.title; return; }
    if(isMax&&it.claude&&quota!=null&&bars+1>quota&&!it.must){ toRest(it,'quota','今天 Claude 對話已到配額 '+quota+' 棒'); if(it.stepK)stepOut[it.stepK]=it.title; return; }
    var keys=prefOf(it,work), floor=Math.max(it.minStart||0,it.stepK&&stepEnd[it.stepK]||0,minS[it.id]||0), maxS=null, lead='';
    if(it.rc&&dir==='照原本的排'&&!lk){ keys=slots.map(function(x){return x.k}).filter(function(k){ return prefOf(it,work).indexOf(k)>=0; }); floor=Math.max(floor,stepEnd.__rc||0); lead='照原本順序 '; }
    if(n&&(n.k==='am'||n.k==='pm'||n.k==='eve')&&!lk){ keys=[n.k]; lead='備註：'+n.raw+' '; }
    if(lk&&lk.kind==='slot'){ keys=[lk.slot]; lead='你要：排到'+slotTxt(lk.slot)+' '; }
    if(lk&&lk.kind==='earlier'){ var ix=slots.map(function(x){return x.k}).indexOf(lk.slot); keys=slots.slice(0,ix+1).map(function(x){return x.k}).reverse(); maxS=lk.ps; lead='你要：排早一點 '; }
    if(lk&&lk.kind==='later'){ var ix2=slots.map(function(x){return x.k}).indexOf(lk.slot); keys=slots.slice(Math.max(0,ix2)).map(function(x){return x.k}); floor=Math.max(floor,lk.ps+5); lead='你要：排晚一點 '; }
    if(reqA===it.id&&reqB){ var bz=opt.reqFixed||placedBy[reqB]; if(reqRel==='after'){ if(bz)floor=Math.max(floor,bz.e); else if(!opt.reqFixed){ toRest(it,'req','要排在「'+(opt.reqBT||'')+'」之後，那件沒排進今天'); return; } } else if(reqRel==='before'&&bz){ maxS=Math.min(maxS==null?Infinity:maxS,bz.s-(it.min||30)+1); } lead+='你要：排在「'+(opt.reqBT||'')+'」'+(reqRel==='before'?'之前 ':'之後 '); }
    var p=find(it,keys,floor,maxS);
    if(!p&&lk&&(lk.kind==='earlier'||lk.kind==='later')&&lk.slot){ p=find(it,[lk.slot],lk.kind==='later'?lk.ps:0,null); if(p)lead+='（找不到更'+(lk.kind==='earlier'?'早':'晚')+'的空檔）'; }
    if(!p){ var ks=keys.filter(function(k){return SL[k]}).map(slotTxt); nofit++; toRest(it,'nofit','排不下（'+(ks.length?ks.join(''):'可用時段')+(ks.length?'已滿':'都不能用')+'）',{lockFail:!!lk}); if(it.stepK)stepOut[it.stepK]=it.title; return; }
    var t=put(it,p,tg+where(p,keys,lead)+((n&&(n.k==='free'||n.k==='old'))?'｜備註 '+md(n.on)+'：'+n.raw+'（不影響排法）':'')); if(it.stepK)stepEnd[it.stepK]=p.e; if(it.rc&&dir==='照原本的排')stepEnd.__rc=p.e;
    if(reqA===it.id&&reqRel==='before'&&reqB)minS[reqB]=p.e; });
  /* 建議提前（第 18 條 (4)）：待安排全部放完、還剩 15 分鐘以上空檔、方向不是從容進行 */
  var free0=freeMin(), eN=0, eF=0, early=[], lim=dir==='全力推進'?EARLY_FULL:EARLY_DEF, why0='';
  if(dir==='從容進行')why0='從容進行：不提前'; else if(nofit)why0='待安排還有 '+nofit+' 件排不下，不提前'; else if(free0<EARLY_MIN)why0='今天剩的空檔不到 '+EARLY_MIN+' 分，不提前';
  else (inp.early||[]).forEach(function(it){ if(placedBy[it.id]||restBy[it.id])return; if(opt.focusOnly&&!it.focus)return; if(it.focus){ if(eF>=EARLY_FOCUS)return; } else if(eN>=lim)return;
    if(it.wait||it.dep||(!work&&it.cal==='ctx')||(ahead&&it.heavy))return; if(it.blockedBy)return; if(it.stepK&&stepOut[it.stepK])return;
    var n=it.note; if(n&&(n.k==='none'||(n.k==='after'&&n.d>day)))return; if(isMax&&it.claude&&quota!=null&&bars+1>quota)return;
    var fr=freeMin(); if(fr<EARLY_MIN)return; var keys=(n&&(n.k==='am'||n.k==='pm'||n.k==='eve'))?[n.k]:prefOf(it,work), p=find(it,keys,it.stepK&&stepEnd[it.stepK]||0,null); if(!p)return;
    put(it,p,'可提前：今天還空 '+durT(fr)+'，原排 '+md(it.date)+(it.focus?'（優先推進）':'')+' '+where(p,keys,''),true); early.push(it.id); if(it.stepK)stepEnd[it.stepK]=p.e; if(it.focus)eF++; else eN++; });
  /* ③ 方案為 Max：今天已排點數－今天可用 ≥ 2 時，從排序最後面的 Claude 對話往後移（不動 本人 指定的） */
  var overN=0; if(isMax&&opt.avail!=null&&opt.bar>0){ var all=(inp.items||[]).concat(inp.early||[]), byId={}; all.forEach(function(x){ byId[x.id]=x; }); var tl=today.slice().reverse();
    for(var i=0;i<tl.length&&(bars*opt.bar-opt.avail)>=MAX.over;i++){ var t=tl[i], it=byId[t.id]; if(!it||!it.claude||it.must||it.lock)continue; today.splice(today.indexOf(t),1); delete placedBy[t.id]; bars--; overN++; busy=busy.filter(function(z){return z.id!==t.id}); if(t.early){ early.splice(early.indexOf(t.id),1); continue; } toRest(it,'over','用量超出：已排 '+(Math.round((bars+1)*opt.bar*10)/10)+' 點、今天可用 '+opt.avail+' 點，往後移',{over:true}); } }
  today.sort(function(a,b){ return a.s-b.s||sc(a.id,b.id); });
  return {today:today,rest:rest,early:early,rank:rank,free:freeMin(),bars:bars,quota:quota,overN:overN,earlyWhy:why0,nofit:nofit,resv:resv,resvMiss:resvMiss}; }
/* 改期預選（【十三】第 9 條 (3)、第 16 條 (4)）：從明天起，先在放得下的工作日選最空（寬裕度最高）的一天，同樣空選較早；工作日都放不下才選放得下的非工作日；公司 的事不選非工作日；同事整天請假的日子跳過；都放不下選最空的工作日。o.fits(d)、o.slk(d)、o.peer(d) 由頁面給 */
function pickDay(cols,o){ var c0=cols.filter(function(d){ return !o.minD||d.date>=o.minD; }), fit=c0.filter(function(d){ return (!o.ctx||d.work)&&o.fits(d.date)&&!o.peer(d.date); }), fitW=fit.filter(function(d){return d.work}), pool=fitW.length?fitW:fit.length?fit:c0.filter(function(d){ return d.work&&!o.peer(d.date); }), best=null; pool.forEach(function(d){ if(!best||o.slk(d.date)>o.slk(best.date))best=d; }); return best?best.date:''; }
var DIRS={'全力推進':'空檔排滿，可提前的事最多 3 件','清理積壓':'逾期與逾時的事先排','穩健進行':'照重要度排，可提前最多 2 件','從容進行':'只排待安排，不提前之後的事','陪伴家人':window.SETTINGS.cal.family.name+'、'+window.SETTINGS.cal.kid.name+'日曆的事先排，其餘照重要度，可提前最多 2 件','照原本的排':'今天已排的事保留原先後，整串往前補空檔','先做別人在等的':'會卡住別人的事先排'};
function summary(res,opt){ var d=(opt&&opt.dir)||'', s=(d?'依「'+d+'」：'+DIRS[d]:'沒選方向：照重要度排，可提前最多 2 件')+'。排進'+(opt&&opt.tmr?'這天':'今天')+' '+res.today.length+' 件'+(res.early.length?'（含提前 '+res.early.length+' 件）':'')+'，改期 '+res.rest.length+' 件'+(res.nofit?'（其中 '+res.nofit+' 件排不下）':'')+'。';
  if(res.resv&&res.resv.length){ var rm=res.resv.reduce(function(n,r){ return n+r.e-r.s; },0); s+='先預留日期固定的事 '+res.resv.length+' 件共 '+durT(rm)+'。'; } if(res.resvMiss&&res.resvMiss.length)s+='另有 '+res.resvMiss.length+' 件日期固定的事放不下預留。';
  if(res.earlyWhy&&!res.early.length)s+=res.earlyWhy+'。'; if(res.overN)s+='用量超出：自動移走 '+res.overN+' 件。'; return s; }
return {plan:plan,order:order,cmpOf:cmpOf,stepCmp:stepCmp,noteKind:noteKind,noteLabel:noteLabel,NOTE_OPTS:NOTE_OPTS,prefOf:prefOf,fitsAt:fitsAt,ivMaxOvl:ivMaxOvl,summary:summary,pickDay:pickDay,MAX:MAX,EARLY_MIN:EARLY_MIN,durT:durT};
})();
