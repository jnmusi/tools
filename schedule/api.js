/* 對日曆的讀寫呼叫、讀取排隊、錯誤說明、狀態列與浮動提示 */
'use strict';
/* ---- 呼叫層：讀取可重試一次；寫入不自動重試（避免重複插行） ---- */
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
async function getMcp(){ if(!mcp)mcp=window.GAPI||null; if(!mcp)throw {code:'unavailable',message:'還沒登入 Google，連不上日曆'}; return mcp; } /* 網頁版：Calendar v3／Sheets v4 REST 轉接層，介面同 Claude 版連接器 */
/* v1.94：讀取排隊——同時最多 2 個讀取請求（掃描、星星提醒、找事件、寫入前 get_event 共用），避免一次打出 7 個被擋 */
var RQ_MAX=2, rqN=0, rqW=[];
function rqGet(){ return new Promise(function(r){ if(rqN<RQ_MAX){ rqN++; r(); } else rqW.push(r); }); }
function rqPut(){ var n=rqW.shift(); if(n)n(); else rqN--; }
function isRate(e){ return !!e&&(e.code==='rate_limited'||/429|rate.?limit|too many|頻率/i.test(String(e.message||''))); }
async function read(tool,input){ var m=await getMcp(); await rqGet();
  try{ try{ return (await m.callTool('Google Calendar',tool,input,{cache:false})).payload; }
    catch(e){ if(isRate(e)){ await sleep(4000+Math.random()*2000); return (await m.callTool('Google Calendar',tool,input,{cache:false})).payload; } /* v1.94：被頻率限制擋下時等 4–6 秒再讀一次；寫入仍不自動重試（【八】第 5 條） */
      if(e&&e.retryable){ await sleep(800+Math.random()*1200); return (await m.callTool('Google Calendar',tool,input,{cache:false})).payload; } throw e; } }
  finally{ rqPut(); } }
async function act(tool,input){ var m=await getMcp(); return (await m.callTool('Google Calendar',tool,input,{cache:false})).payload; }
var api={get:function(cal,id){return read('get_event',{calendarId:cal,eventId:id})},update:function(i){return act('update_event',i)},create:function(i){return act('create_event',i)},del:function(i){return act('delete_event',i)}};
function errText(e){return (e&&e.code?e.code:'unknown')+'｜'+(e&&e.message?e.message:String(e))}
function fix(e){switch(e&&e.code){
 case 'needs_reauth':return 'Google 登入已失效，請按畫面下方的「重新登入」，再按「重新讀取」。';
 case 'not_signed_in':return '還沒登入 Google，請先登入。';
 case 'not_granted':return '這個帳號沒有這本日曆或試算表的權限：確認日曆有分享給登入的帳號、登入時權限都有勾選。';
 case 'network':return '網路連不上 Google，稍後再按「重新讀取」。';
 default:return ''}}
/* v2.03：狀態列正常時不佔版面，掃描中、失敗、紅字才出現；點時間戳看全文 */ var stOpen=false, stNote=false; function stQuiet(){ var el=$('scan'), n=el.closest('.stline'), must=(stNote?/class="err"|失敗|讀不到|未能寫完/:/class="(?:st|err)"|失敗|讀不到|未能寫完/).test(el.innerHTML); n.classList.toggle('quiet',!must&&!stOpen); var b=$('stamp'); if(b)b.setAttribute('aria-expanded',(must||stOpen)?'true':'false'); } function status(html,isNote){ stNote=!!isNote; $('scan').innerHTML=html; stQuiet(); }
/* v1.6：寫入結果另外浮在畫面下方 5 秒，手機上不用捲回頂端看 */
function toastTop(t){ try{ var h=document.querySelector('header.top.pin'), b=h?h.getBoundingClientRect().bottom:0; t.style.top=Math.max(8,Math.round(b)+8)+'px'; }catch(x){} } /* v2.18：浮動訊息貼在凍結頁首下方 */
function hint(html){ var t=$('toast'); if(!t)return; toastTop(t); t.innerHTML=html; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(function(){t.hidden=true},4000); } /* v1.36：一次性提示只跳浮動訊息，不留在狀態列 */
function note(html){ status(html,true); var t=$('toast'); if(!t)return; toastTop(t); t.innerHTML=html; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(function(){t.hidden=true},5000); }
