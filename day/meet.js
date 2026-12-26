/* 會議：把會議那支程式放進同一個框，左邊（手機在下面）的導覽不動，切來切去不重新載入、不用重新登入 */
'use strict';
NV.meet=function(){ var h=$('mt'), on=NV.v==='meet'; h.hidden=!on; if(!on)return; if(!h.firstChild)NV.meetLoad(); };
NV.meetLoad=function(){ var h=$('mt'); if(h.firstChild)return; var f=document.createElement('iframe'); f.title='會議'; f.src='./meeting/'; h.appendChild(f); };
/* 按「會議」那一下順便登入（要有這一下點擊，Google 的視窗才不會被擋） */
NV.meetGo=function(){ NV.meetWant=true; window.dayMeetReady(); };
/* 日曆那邊連到某場會議的連結，直接在這裡打開那一場 */
NV.meetId=''; NV.meetWant=false;
NV.meetOpen=function(id){ NV.v='meet'; NV.sid=''; NV.pop=''; NV.ov=''; NV.meetId=id; NV.meetWant=true; render(); window.dayMeetReady(); };
window.dayMeetReady=function(){ var f=document.querySelector('#mt iframe'), w=f&&f.contentWindow; if(NV.v!=='meet'||!NV.meetWant||!w||!w.mtgEnter)return; NV.meetWant=false; if(NV.meetId)w.mtgOpen(NV.meetId); else w.mtgEnter(); NV.meetId=''; };
window.addEventListener('click',function(ev){ var a=ev.target.closest&&ev.target.closest('a[href]'), h=a&&a.getAttribute('href'); if(!h||!/^https:/.test(MEET_URL||'')||h.indexOf(MEET_URL)!==0)return; ev.preventDefault(); ev.stopImmediatePropagation(); NV.meetOpen(decodeURIComponent((h.split('#')[1]||''))); },true);
