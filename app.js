const VERSION='1.5.7';
import { loadState, saveState, clearState, askPersistent } from './store.js';
import * as FB from './firebase.js';
import { syncNow, ensureBase } from './sync.js';
import { wmo, fetchForecast, searchCity } from './weather.js';
import { prayerTimes, methodFor, METHODS } from './prayer.js';
let H=44;
const $=s=>document.querySelector(s);
const pad=n=>String(n).padStart(2,'0');
const key=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const addMonths=(d,n)=>{const x=new Date(d.getFullYear(),d.getMonth()+n,1);const last=new Date(x.getFullYear(),x.getMonth()+1,0).getDate();x.setDate(Math.min(d.getDate(),last));return x};
const TODAY=()=>key(new Date());
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const fmt=(d,o)=>d.toLocaleDateString('en-US',o);
const toMin=t=>{if(!t)return 0;const[h,m]=t.split(':').map(Number);return h*60+m};
const hm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const addMin=(t,n)=>hm(Math.min(toMin(t)+n,23*60+59));
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;

const COLORS=['#e5484d','#f07a6a','#e8913a','#c9a227','#d4c23a','#9cc23a','#3fb27f','#1f9d6e','#2aa9bb','#3bb4e0','#5ba5f5','#5b8def','#6c6ff0','#9b7bea','#b45fd6','#d9649f','#e86a8a','#a87a5a','#7d8aa3','#8b94a7'];
const CV=[['year','Year'],['month','Month'],['week','Week'],['3day','3 Days'],['day','Day'],['schedule','Schedule']];
const REPEAT=[['none','Does not repeat'],['daily','Daily'],['weekdays','Every weekday (Mon–Fri)'],['weekly','Weekly'],['monthly','Monthly'],['yearly','Yearly'],['custom','Custom days…']];
const QS=[
  {k:'q1',imp:true,urg:true,n:'Do first',s:'Urgent & important',c:'var(--danger)'},
  {k:'q2',imp:true,urg:false,n:'Schedule',s:'Important, not urgent',c:'var(--accent)'},
  {k:'q3',imp:false,urg:true,n:'Delegate',s:'Urgent, not important',c:'var(--warn)'},
  {k:'q4',imp:false,urg:false,n:'Eliminate',s:'Neither',c:'var(--muted)'}];
const SORTS=[['date','Date'],['category','Category'],['urgency','Urgency']];
const qOf=t=>t.imp?(t.urg?'q1':'q2'):(t.urg?'q3':'q4');
const qInfo=k=>QS.find(q=>q.k===k);

const IC={
  prev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6l-6 6 6 6"/></svg>',
  next:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 6l6 6-6 6"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  sort:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  ev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8.5 3v4M15.5 3v4"/></svg>',
  task:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.6 2.6 4.9-5.4"/></svg>',
  panel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  tag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3-8.7 8.7z"/><circle cx="8.5" cy="8.5" r="1.5"/></svg>',
  notes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 11h16M4 16h10"/></svg>',
  caret:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 9.5l5.5 5.5 5.5-5.5"/></svg>',
  chev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 6l6 6-6 6"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
  laptop:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="5" width="15" height="10.5" rx="1.5"/><path d="M2.5 19h19"/></svg>'
};

function deviceInfo(){
  const ua=navigator.userAgent||'';
  if(/iPhone|iPad/.test(ua))return{name:/iPad/.test(ua)?'iPad':'iPhone',kind:'phone'};
  if(/Android/.test(ua))return{name:'Android',kind:'phone'};
  const br=/Edg\//.test(ua)?'Edge':/Firefox/.test(ua)?'Firefox':/Chrome/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'Browser';
  const os=/Windows/.test(ua)?'Windows':/Mac/.test(ua)?'Mac':/Linux/.test(ua)?'Linux':'computer';
  return{name:`${br} on ${os}`,kind:'laptop'};
}

/* ---------- starter state ---------- */
function fresh(){
  const cats=[
    {id:'work',name:'Work',color:'#5b8def'},{id:'personal',name:'Personal',color:'#3fb27f'},
    {id:'health',name:'Health',color:'#2aa9bb'},{id:'family',name:'Family',color:'#e8913a'},
    {id:'study',name:'Study',color:'#9b7bea'},{id:'finance',name:'Finance',color:'#c9a227'}];
  return{v:1,app:'falapps-calendar',auth:null,dev:{id:uid(),...deviceInfo()},cats,events:[],tasks:[],devices:[],
    settings:{weekStart:1,defView:'month',clock:24,theme:'system',weather:true,hol:{jp:true,id:false,isl:false},hijriAdj:0,
      loc:{name:'Toyota',region:'Aichi, Japan',lat:35.0824,lon:137.1563}},
    sync:{last:0,pending:0,backup:null,lastPull:0,editAt:0},base:{},ui:{},wxc:null,holx:null,holAt:0};
}

// Only accept saved data that is really this app's; fill in anything missing from older versions.
function normalize(x){
  const f=fresh();
  if(!x||typeof x!=='object'||x.v!==1||!['falapps-calendar','daybook'].includes(x.app)||!Array.isArray(x.cats)||!Array.isArray(x.events)||!Array.isArray(x.tasks))return f;
  x.app='falapps-calendar';
  for(const k in f)if(x[k]===undefined||x[k]===null&&f[k]!==null)x[k]=f[k];
  x.settings={...f.settings,...(x.settings||{})};x.sync={...f.sync,...(x.sync||{})};x.ui=x.ui||{};
  return x;
}
let D=normalize(await loadState());
if(!D.dev)D.dev={id:uid(),...deviceInfo()};
D.devices=D.devices||[];ensureBase(D);
H=D.settings.hourH||44;
const U={sec:D.ui.sec||'calendar',back:'calendar',cv:D.ui.cv||D.settings.defView,cur:TODAY(),sel:TODAY(),hide:{cf:new Set(D.ui.hideC||[]),tf:new Set(D.ui.hideT||[])},tv:D.ui.tv||'list',ts:D.ui.ts||'date',showDone:false,undo:null,exp:new Set(),sch:null,sideOn:D.ui.side!==false,sideC:new Set(D.ui.sideC||[])};
if(U.sec==='settings')U.sec='calendar';
let saveT=0;
function save(){D.ui={sec:U.sec,cv:U.cv,tv:U.tv,ts:U.ts,hideC:[...U.hide.cf],hideT:[...U.hide.tf],side:U.sideOn,sideC:[...U.sideC]};clearTimeout(saveT);saveT=setTimeout(()=>saveState(D),250)}
const flush=()=>{clearTimeout(saveT);return saveState(D)};
let autoT=0;
function changed(){D.sync.pending++;D.sync.editAt=Date.now();save();flush();if(D.auth){clearTimeout(autoT);autoT=setTimeout(()=>doSync(true),15000)}}

const cat=id=>D.cats.find(c=>c.id===id)||D.cats[0]||{id:'',name:'None',color:'#8b94a7'};
const activeCats=()=>D.cats.filter(c=>!c.archived);
const firstCat=()=>(activeCats()[0]||D.cats[0]).id;
function isoWeek(d){
  const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())),day=t.getUTCDay()||7;
  t.setUTCDate(t.getUTCDate()+4-day);
  return Math.ceil(((t-Date.UTC(t.getUTCFullYear(),0,1))/864e5+1)/7);
}
const weekNo=rowStart=>isoWeek(addDays(rowStart,D.settings.weekStart===0?1:0));
const col=x=>cat(x.cat).color;
const own=x=>(x&&/^#[0-9a-f]{6}$/i.test(x.color||''))?' own':'';
const fil=x=>(x&&/^#[0-9a-f]{6}$/i.test(x.color||''))?x.color:col(x);
function timeLabel(t){
  if(!t)return'';
  if(D.settings.clock===24)return t;
  const[h,m]=t.split(':').map(Number);
  return `${h%12||12}${m?':'+pad(m):''}${h<12?'am':'pm'}`;
}
function ago(ts){
  if(!ts)return'never';
  const s=(Date.now()-ts)/1000;
  if(s<60)return'just now';
  if(s<3600)return`${Math.floor(s/60)} min ago`;
  if(s<86400)return`${Math.floor(s/3600)} h ago`;
  return`${plural(Math.floor(s/86400),'day')} ago`;
}
function range(a,b){
  const ma=fmt(a,{month:'short'}),mb=fmt(b,{month:'short'});
  if(a.getFullYear()!==b.getFullYear())return`${ma} ${a.getDate()}, ${a.getFullYear()} – ${mb} ${b.getDate()}, ${b.getFullYear()}`;
  if(a.getMonth()!==b.getMonth())return`${ma} ${a.getDate()} – ${mb} ${b.getDate()}, ${b.getFullYear()}`;
  return`${ma} ${a.getDate()} – ${b.getDate()}, ${a.getFullYear()}`;
}
const wkStart=d=>addDays(d,-((d.getDay()-D.settings.weekStart+7)%7));
const dows=()=>Array.from({length:7},(_,i)=>(D.settings.weekStart+i)%7);
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

/* ---------- events ---------- */
const dayNum=k=>{const[y,m,d]=k.split('-').map(Number);return Date.UTC(y,m-1,d)/864e5};
const ORD=['first','second','third','fourth','fifth'];
function monthInfo(k){const d=parse(k),dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();return{day:d.getDate(),n:Math.ceil(d.getDate()/7),wd:d.getDay(),last:d.getDate()+7>dim}}
function monthOpts(k,sel){
  const m=monthInfo(k),wd=fmt(parse(k),{weekday:'long'});
  const o=[['date',`On day ${m.day} each month`],['nth',`On every ${ORD[m.n-1]} ${wd}`]];
  if(m.last)o.push(['last',`On every last ${wd}`]);
  if(sel==='last'&&!m.last)sel='date';
  return o.map(([v,l])=>`<option value="${v}" ${sel===v?'selected':''}>${l}</option>`).join('');
}
const ruleDays=e=>e.days&&e.days.length?e.days:[parse(e.date).getDay()];
function matchRule(e,k){
  const d=parse(k),b=parse(e.date);
  switch(e.repeat){
    case'daily':{const iv=Math.max(1,e.interval||1);return iv===1||(dayNum(k)-dayNum(e.date))%iv===0}
    case'weekdays':{const w=d.getDay();return w>0&&w<6}
    case'weekly':return d.getDay()===b.getDay();
    case'monthly':{
      const iv=Math.max(1,e.interval||1),md=(d.getFullYear()-b.getFullYear())*12+d.getMonth()-b.getMonth();
      if(md%iv)return false;
      const mo=e.mode||'date';
      if(mo==='date')return d.getDate()===b.getDate();
      if(d.getDay()!==b.getDay())return false;
      if(mo==='nth')return Math.ceil(d.getDate()/7)===Math.ceil(b.getDate()/7);
      return d.getDate()+7>new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    }
    case'yearly':return d.getDate()===b.getDate()&&d.getMonth()===b.getMonth()&&(d.getFullYear()-b.getFullYear())%Math.max(1,e.interval||1)===0;
    case'custom':{
      if(!ruleDays(e).includes(d.getDay()))return false;
      const iv=Math.max(1,e.interval||1);if(iv===1)return true;
      const mon=x=>dayNum(x)-((parse(x).getDay()+6)%7);
      return Math.round((mon(k)-mon(e.date))/7)%iv===0;
    }
  }
  return false;
}
const LAST=new Map();
function lastOcc(e){
  const sig=[e.date,e.repeat,ruleDays(e).join(''),e.interval,e.mode,e.count].join('|');
  if(LAST.has(sig))return LAST.get(sig);
  let n=0,d=parse(e.date),last=e.date;
  for(let i=0;i<20000&&n<e.count;i++){const k=key(d);if(matchRule(e,k)){n++;last=k}d=addDays(d,1)}
  LAST.set(sig,last);return last;
}
function occurs(e,k){
  if(k<e.date)return false;
  if(e.ex&&e.ex.includes(k))return false;
  const r=e.repeat||'none';
  if(r==='none')return k===e.date;
  if(e.endType==='date'&&e.until&&k>e.until)return false;
  if(e.endType==='count'&&e.count>0&&k>lastOcc(e))return false;
  return matchRule(e,k);
}
function repeatLabel(e){
  const r=e.repeat||'none';if(r==='none')return'';
  let s;
  if(r==='custom'){
    const ws=D.settings.weekStart,ds=ruleDays(e).slice().sort((a,b)=>((a-ws+7)%7)-((b-ws+7)%7)).map(i=>DOW[i]).join(', ');
    const iv=e.interval||1;s=(iv>1?`Every ${iv} weeks`:'Weekly')+` on ${ds}`;
  }else if(r==='monthly'){
    const m=monthInfo(e.date),wd=DOW[m.wd],iv=e.interval||1,base=iv>1?`Every ${iv} months`:'Monthly';
    s=e.mode==='nth'?`${base} on the ${ORD[m.n-1]} ${wd}`:e.mode==='last'?`${base} on the last ${wd}`:`${base} on day ${m.day}`;
  }else if(r==='daily'&&(e.interval||1)>1)s=`Every ${e.interval} days`;
  else if(r==='yearly'&&(e.interval||1)>1)s=`Every ${e.interval} years`;
  else s={daily:'Every day',weekdays:'Every weekday',weekly:'Every week',yearly:'Every year'}[r]||REPEAT.find(x=>x[0]===r)[1];
  if(e.endType==='count'&&e.count)s+=`, ${e.count} times`;
  else if(e.endType==='date'&&e.until)s+=`, until ${fmt(parse(e.until),{month:'short',day:'numeric',year:'numeric'})}`;
  return s;
}
const arch=id=>{const c=D.cats.find(x=>x.id===id);return!!(c&&c.archived)};
const adSpan=e=>(e.allDay&&e.end&&e.end>e.date)?dayNum(e.end)-dayNum(e.date):0;
const spanOf=e=>{if(e.allDay)return 0;if(e.endDate&&e.endDate>e.date)return dayNum(e.endDate)-dayNum(e.date);return(e.start&&e.finish&&toMin(e.finish)<toMin(e.start))?1:0};
const evDur=e=>spanOf(e)*1440+toMin(e.finish)-toMin(e.start);
// Every occurrence that touches day k. With repeats, several occurrences can overlap one day
// (e.g. a daily 21:00-03:00 event: yesterday's continuation + today's start), so collect all.
// grid=false (month, schedule, lists): a timed event shorter than 24 h is listed only on its start day, as Google does.
function eventsOn(k,grid=false){
  const out=[],d0=parse(k);
  for(const e of D.events){
    if(U.hide.cf.has(e.cat)||arch(e.cat))continue;const N=e.allDay?adSpan(e):spanOf(e);
    if(!N){if(occurs(e,k))out.push(e);continue}
    const short=!e.allDay&&evDur(e)<1440;
    for(let j=0;j<=N;j++){
      if(j&&short&&!grid)break;
      const ok=key(addDays(d0,-j));
      if(occurs(e,ok))out.push({...e,_occ:ok,_j:j,_n:N,_s:j?0:toMin(e.start),_f:j===N?toMin(e.finish):1440});
    }
  }
  return out.sort((a,b)=>(b.allDay-a.allDay)||((a._s??toMin(a.start))-(b._s??toMin(b.start)))||a.title.localeCompare(b.title));
}

/* ---------- rendering ---------- */
const isWE=d=>d.getDay()===0||d.getDay()===6;
const MK=`<span class="mk">${IC.check}</span>`;
const visCat=w=>(activeCats().find(c=>!U.hide[w].has(c.id))||activeCats()[0]||D.cats[0]).id;
function catBtn(w){
  const vis=activeCats().filter(c=>!U.hide[w].has(c.id)),all=vis.length===activeCats().length,one=vis.length===1?vis[0]:null;
  const label=all?'All':one?esc(one.name):`${vis.length} of ${activeCats().length}`;
  return `<button class="dd cat ${all?'':'on'}" ${one?`style="--c:${one.color}"`:''} data-act="menuCat" data-w="${w}" aria-haspopup="menu" aria-expanded="false" aria-label="Categories shown: ${label}" title="Categories"><i class="${one?'':'all'}"></i><span class="wide">${label}</span>${!all&&!one?`<span class="cbadge num">${vis.length}</span>`:''}</button>`;
}
function catMenuHTML(w){
  const h=U.hide[w],arch=D.cats.filter(c=>c.archived).length,all=activeCats().every(c=>!h.has(c.id));
  const box=on=>`<span class="cbx ${on?'on':''}" aria-hidden="true">${on?IC.check:''}</span>`;
  return `<button class="mi" role="menuitemcheckbox" aria-checked="${all}" data-act="filter" data-w="${w}" data-v="all" data-keep>${box(all)}<i class="all"></i>All categories</button><div class="msep"></div>`+
    activeCats().map(c=>`<button class="mi" role="menuitemcheckbox" aria-checked="${!h.has(c.id)}" style="--c:${c.color}" data-act="filter" data-w="${w}" data-v="${c.id}" data-hold="${c.id}" data-keep>${box(!h.has(c.id))}<i></i>${esc(c.name)}</button>`).join('')+
    (w==='cf'?`<div class="msep"></div><p class="mhint" style="padding-bottom:2px">Holidays &amp; calendars</p>`+[['jp','Japan holidays','var(--danger)'],['id','Indonesia holidays','var(--warn)'],['isl','Islamic calendar','var(--good)'],['pr','Prayer times','var(--pr)']].map(([v,l,c])=>`<button class="mi" role="menuitemcheckbox" aria-checked="${!!holOn()[v]}" style="--c:${c}" data-act="holT" data-w="${w}" data-v="${v}" data-keep>${box(!!holOn()[v])}<i></i>${l}${v==='pr'?`<small class="mi-s">${METHODS[methodFor(loc())].short}</small>`:''}</button>`).join(''):'')+
    `<div class="msep"></div><button class="mi" data-act="newCat"><i class="add"></i>New category</button>`+
    (arch?`<button class="mi" data-act="showArchived"><i style="--c:var(--line)"></i>Archived (${arch})</button>`:'')+
    `<p class="mhint">Tick the categories to show. Hold one to rename, recolor or archive it.</p>`;
}
let MENU=null;
function openMenu(btn,html,cls=''){
  closeMenu();
  const m=document.createElement('div');m.className='menu '+cls;m.setAttribute('role','menu');m.innerHTML=html;
  document.body.appendChild(m);
  btn.setAttribute('aria-expanded','true');MENU={m,btn};placeMenu();
}
function placeMenu(){
  if(!MENU)return;const{m,btn}=MENU,r=btn.getBoundingClientRect(),vh=(window.visualViewport&&visualViewport.height)||innerHeight;
  m.style.maxHeight='';const w=m.offsetWidth;let h=m.offsetHeight;
  const below=vh-r.bottom-12,above=r.top-12;
  if(h>below&&above>below){const mh=Math.min(h,above);m.style.maxHeight=mh+'px';m.style.top=(r.top-6-mh)+'px'}
  else{if(h>below)m.style.maxHeight=Math.max(160,below)+'px';m.style.top=(r.bottom+6)+'px'}
  m.style.left=Math.max(8,Math.min(r.right-w,innerWidth-w-8))+'px';
}
function closeMenu(){if(!MENU)return;MENU.m.remove();MENU.btn.setAttribute('aria-expanded','false');MENU=null}
const t2=(top,bot)=>`<span class="t2"><small>${top}</small><b>${bot}</b></span>`;
function monthTop(a,b){
  const yr=b.getFullYear()!==new Date().getFullYear()||a.getFullYear()!==b.getFullYear();
  if(a.getMonth()===b.getMonth())return fmt(a,{month:'long'})+(yr?` ${a.getFullYear()}`:'');
  return `${fmt(a,{month:'short'})} – ${fmt(b,{month:'short'})}`+(yr?` ${b.getFullYear()}`:'');
}
function calTitle(){
  const c=parse(U.cur),nr=innerWidth<560,M=d=>fmt(d,{month:'short'});
  if(nr){
    const rg2=(a,b)=>t2(monthTop(a,b),`${a.getDate()} – ${b.getDate()}`);
    switch(U.cv){
      case'year':return t2('Year',c.getFullYear());
      case'month':case'schedule':return t2(fmt(c,{month:'long'}),c.getFullYear());
      case'week':{const s=wkStart(c);return rg2(s,addDays(s,6))}
      case'3day':return rg2(c,addDays(c,2));
      case'day':return t2(monthTop(c,c),`${DOW[c.getDay()]} ${c.getDate()}`);
    }
  }
  const rg=(a,b)=>!nr?range(a,b):a.getMonth()===b.getMonth()?`${M(a)} ${a.getDate()}–${b.getDate()}`:`${M(a)} ${a.getDate()}–${M(b)} ${b.getDate()}`;
  switch(U.cv){
    case'year':return String(c.getFullYear());
    case'month':return fmt(c,{month:nr?'short':'long',year:'numeric'});
    case'week':{const s=wkStart(c);return rg(s,addDays(s,6))}
    case'3day':return rg(c,addDays(c,2));
    case'day':return fmt(c,{weekday:nr?'short':'long',month:'short',day:'numeric'})+(!nr&&c.getFullYear()!==new Date().getFullYear()?`, ${c.getFullYear()}`:'');
    case'schedule':return fmt(c,{month:nr?'short':'long',year:'numeric'});
  }
}
function viewCalendar(){
  let body='';
  switch(U.cv){
    case'year':body=viewYear();break;
    case'month':body=viewMonth();break;
    case'week':body=viewGrid(7);break;
    case'3day':body=viewGrid(3);break;
    case'day':body=viewGrid(1);break;
    case'schedule':body=viewSchedule();break;
  }
  return body;
}
function modeBtn(){
  const t=U.sec==='tasks'||(U.sec==='settings'&&U.back==='tasks');
  return `<button class="hb mode" data-act="mode" aria-label="${t?'Tasks':'Calendar'} mode. Switch to ${t?'calendar':'tasks'}" title="Switch to ${t?'Calendar':'Tasks'}">${t?IC.task:IC.ev}<span class="swap" aria-hidden="true"></span></button>`;
}
function calToolbar(){
  return `${modeBtn()}
      <button class="ib nav-a" data-act="nav" data-v="-1" aria-label="Previous">${IC.prev}</button>
      <button class="ib nav-a" data-act="nav" data-v="1" aria-label="Next">${IC.next}</button>
      <h1 class="ttl"><button class="ttl-b" data-act="menuJump" aria-haspopup="dialog" title="Go to a date">${calTitle()}</button></h1>
      <button class="dd" data-act="menuView" aria-haspopup="menu" aria-expanded="false" aria-label="View: ${CV.find(v=>v[0]===U.cv)[1]}">${CV.find(v=>v[0]===U.cv)[1]}${IC.caret}</button>
      ${catBtn('cf')}
      <button class="ib tdy nav-a" data-act="menuJump" aria-haspopup="dialog" aria-label="Go to a date" title="Go to a date"><span>${new Date().getDate()}</span></button>
      <button class="ib acc" data-act="newMenu" aria-haspopup="menu" aria-expanded="false" aria-label="Add event or task" title="Add">${IC.plus}</button>`;
}
function viewMonth(){
  const c=parse(U.cur),first=new Date(c.getFullYear(),c.getMonth(),1);
  const off=(first.getDay()-D.settings.weekStart+7)%7;
  const dim=new Date(c.getFullYear(),c.getMonth()+1,0).getDate();
  const rows=Math.ceil((off+dim)/7),start=addDays(first,-off),t=TODAY();
  let cells='';
  const per=Math.max(1,Math.floor(((innerHeight-(innerWidth>=760?120:130))/rows-(innerWidth>=760?30:28))/(innerWidth>=760?19:16)));
  for(let i=0;i<rows*7;i++){
    const d=addDays(start,i),k=key(d),evs=eventsOn(k);
    const cls=['mc',isWE(d)||isRed(k)?'we':'',d.getMonth()!==c.getMonth()?'out':'',k===t?'today':'',k===U.sel?'sel':'',i>=(rows-1)*7?'lr':''].join(' ');
    const tks=tasksOn(k,false),items=[...holsOn(k).map(h=>holPill(h)),...evs.map(e=>`<span class="ev-p" style="--c:${col(e)};--f:${fil(e)}" data-mid="${e.id}" data-occ="${e._occ||k}">${esc(e.title)}</span>`),...tks.map(x=>`<span class="ev-p tk ${x.done?'done':''}${own(x)}" style="--c:${col(x)};--f:${fil(x)}" data-mtid="${x.id}" data-occ="${k}">${esc(x.title)}</span>`)];
    const fit=items.length>per?per-1:per;
    cells+=`<button class="${cls}" data-act="pickDay" data-k="${k}" aria-label="${fmt(d,{weekday:'long',month:'long',day:'numeric'})}, ${plural(evs.length,'event')}${tks.length?', '+plural(tks.length,'task'):''}">${i%7===0?`<span class="wk" title="Week ${weekNo(d)}">${weekNo(d)}</span>`:''}<span class="dn">${d.getDate()}</span>${wxTag(k,'wx-m',innerWidth>=760)}${items.slice(0,fit).join('')}${items.length>fit?`<span class="more">+${items.length-fit}</span>`:''}</button>`;
  }
  return `<div class="mg"><div class="mg-dow">${dows().map(i=>`<span class="${i%6===0?'we':''}">${DOW[i]}</span>`).join('')}</div><div class="mg-cells">${cells}</div></div>`;
}
function agenda(k){
  const d=parse(k),evs=eventsOn(k),tks=tasksOn(k);
  return `<section class="card" aria-label="Selected day"><div class="ag-h"><b>${fmt(d,{weekday:'short',month:'short',day:'numeric'})}<small>${plural(evs.length,'event')}${tks.length?` · ${plural(tks.length,'task')}`:''}</small></b>
    <button class="lnk" data-act="openDay" data-k="${k}">Open day</button>
    <button class="ib" data-act="newEvent" data-k="${k}" aria-label="Add event on this day">${IC.plus}</button></div>
    ${evs.length||tks.length?`<div class="card ag-l" style="border:0;border-radius:0;border-top:1px solid var(--line)">${evs.map(e=>evRow(e)).join('')}${tks.map(t=>taskRow(t,'cal')).join('')}</div>`:`<div class="empty">Nothing planned. Tap + to add an event.</div>`}</section>`;
}
function evRow(e){
  const rl=repeatLabel(e),rep=rl?' · '+rl:'';
  const span=e.allDay&&e._n?` · ${e._j?`day ${e._j+1} of ${e._n+1}`:`until ${fmt(addDays(parse(e._occ),e._n),{month:'short',day:'numeric'})}`}`:'';
  const ov=e._n&&!e.allDay?` · ${e._j?'continued':'ends '+fmt(addDays(parse(e._occ),e._n),{weekday:'short'})}`:'';
  return `<button class="er" style="--c:${col(e)};--f:${fil(e)}" data-act="editEvent" data-id="${e.id}" data-occ="${e._occ||''}">
    <span class="er-t">${e.allDay?'All day':`${timeLabel(e.start)}<br><small>${timeLabel(e.finish)}</small>`}</span>
    <span class="er-b"></span>
    <span class="er-m"><b>${esc(e.title)}</b><small>${esc(cat(e.cat).name)}${rep}${span}${ov}</small></span></button>`;
}
function layout(evs){
  // overlap is judged on the real times (a 20:30-20:45 event does not clash with one starting 20:45);
  // only the drawn height has a minimum, so short events stay readable
  const items=evs.map(e=>{const s=e._s??toMin(e.start);return{e,s,f:Math.max(e._f??toMin(e.finish),s+1)}}).sort((a,b)=>a.s-b.s||b.f-a.f);
  const out=[];let cluster=[],cols=[],end=-1;
  const flush=()=>{cluster.forEach(it=>it.n=cols.length);out.push(...cluster);cluster=[];cols=[];end=-1};
  for(const it of items){
    if(cluster.length&&it.s>=end)flush();
    let ci=cols.findIndex(f=>f<=it.s);
    if(ci<0){ci=cols.length;cols.push(0)}
    cols[ci]=it.f;it.c=ci;cluster.push(it);end=Math.max(end,it.f);
  }
  flush();return out;
}
function viewGrid(n){
  const c=parse(U.cur),s=n===7?wkStart(c):c,t=TODAY();
  const days=Array.from({length:n},(_,i)=>addDays(s,i));
  const all=days.map(d=>eventsOn(key(d),true));
  const tkAll=days.map(d=>tasksOn(key(d),false)),tks=tkAll.map(a=>a.filter(t=>!taskTime(t))),tkT=tkAll.map(a=>a.filter(t=>taskTime(t)));
  const hols=days.map(d=>holsOn(key(d)));
  const anyAll=all.some(a=>a.some(e=>e.allDay))||tks.some(a=>a.length)||hols.some(a=>a.length);
  const nowM=new Date().getHours()*60+new Date().getMinutes();
  const head=days.map(d=>{const k=key(d);return`<button class="tg-dh ${k===t?'today':''} ${isWE(d)||isRed(k)?'we':''} ${n>=7&&innerWidth<560?'col':''}" data-act="openDay" data-k="${k}"><small>${n>=7&&innerWidth<560?DOW[d.getDay()].slice(0,2):DOW[d.getDay()]}</small><b>${d.getDate()}</b>${n>=7&&innerWidth<560?`<span class="dh-l2">${wxTag(k,'wx-w')||'&nbsp;'}</span>`:wxTag(k,'wx-h')}</button>`}).join('');
  const LIM=2,adOpen=U.exp.has('ad');
  const adItems=all.map((a,i)=>[...hols[i].map(h=>holPill(h)),...a.filter(e=>e.allDay).map(e=>`<button class="ev-p" style="--c:${col(e)};--f:${fil(e)}" data-act="editEvent" data-id="${e.id}" data-mid="${e.id}" data-occ="${e._occ||key(days[i])}">${esc(e.title)}</button>`),...tks[i].map(t=>`<div class="ev-p tk ${t.done?'done':''}${own(t)}" style="--c:${col(t)};--f:${fil(t)}" data-mtid="${t.id}" data-occ="${key(days[i])}"><button class="tck" data-act="toggleTask" data-id="${t.id}" aria-label="${t.done?'Mark not done':'Mark done'}: ${esc(t.title)}"></button><button class="tkt" data-act="editTask" data-id="${t.id}" aria-label="Edit task: ${esc(t.title)}">${esc(t.title)}</button></div>`)]);
  const anyOver=adItems.some(x=>x.length>LIM);
  const ad=anyAll?`<div class="tg-ad" style="--n:${n}"><div class="tg-gl">all<br>day${anyOver&&adOpen?`<button class="adless" data-act="adToggle">less</button>`:''}</div>${adItems.map((x,i)=>`<div class="tg-adc" data-k="${key(days[i])}">${x.length>LIM&&!adOpen?x.slice(0,LIM-1).join('')+`<button class="ev-p more-p" data-act="adToggle" aria-label="Show ${x.length-LIM+1} more">+${x.length-LIM+1}</button>`:x.join('')}</div>`).join('')}</div>`:'';
  const hours=Array.from({length:23},(_,i)=>`<span style="top:${(i+1)*H}px">${timeLabel(hm((i+1)*60))}</span>`).join('');
  const cols=days.map((d,i)=>{
    const k=key(d);
    const tItems=tkT[i].map(t=>{const m=toMin(taskTime(t));return{id:t.id,title:t.title,start:taskTime(t),finish:hm(Math.min(1439,m+30)),_s:m,_f:Math.min(1440,m+30),_task:t}});
    const blocks=layout([...all[i].filter(e=>!e.allDay),...tItems]).map(it=>{
      const h=Math.max(15,(it.f-it.s)/60*H-2);
      if(it.e._task){const t=it.e._task;return `<div class="eb tkb ${t.done?'done':''}" data-tid="${t.id}" style="--c:${col(t)};--f:${fil(t)};top:${it.s/60*H+1}px;height:${h}px;left:calc(${it.c} * 100% / ${it.n});width:calc(100% / ${it.n} - 2px)"><span class="eb-i"><button class="tck2" data-act="toggleTask" data-id="${t.id}" aria-label="${t.done?'Mark not done':'Mark done'}: ${esc(t.title)}">${IC.check}</button><button class="tkt2" data-act="editTask" data-id="${t.id}"><b>${esc(t.title)}</b>${h>24?`<small>${timeLabel(it.e.start)}${t.plan&&t.due&&t.dueT&&it.e.start===t.planT?` · due ${t.due===t.plan?'':fmt(parse(t.due),{month:'short',day:'numeric'})+' '}${timeLabel(t.dueT)}`:''}</small>`:''}</button></span></div>`}
      const sp=!!it.e._n,du=durLabel(sp?evDur(it.e):toMin(it.e.finish)-it.s),tm=n>=7?`${timeLabel(it.e.start)}${du?` · ${du}`:''}`:`${timeLabel(it.e.start)}–${timeLabel(it.e.finish)}${du?` · ${du}`:''}`;
      const xs=h<26;
      return `<button class="eb ${sp?'span':''} ${xs?'xs':''}" style="--c:${col(it.e)};--f:${fil(it.e)};top:${it.s/60*H+1}px;height:${h}px;left:calc(${it.c} * 100% / ${it.n});width:calc(100% / ${it.n} - 2px)" data-act="editEvent" data-id="${it.e.id}" data-occ="${it.e._occ||''}" aria-label="${esc(it.e.title)}, ${timeLabel(it.e.start)} to ${timeLabel(it.e.finish)}"><span class="eb-i"><b>${esc(it.e.title)}</b>${h>22||xs?`<small>${tm}</small>`:''}</span>${(!sp||!it.e._j)&&h>=36?'<span class="rz rz-t" data-rz="t" aria-hidden="true"></span>':''}${!sp||it.e._j===it.e._n?`<span class="rz rz-b ${h<30?'out':''}" data-rz="b" aria-hidden="true"></span>`:''}</button>`;
    }).join('');
    return `<div class="tg-col ${k===t?'today':''}" data-act="slot" data-k="${k}" aria-label="${fmt(d,{weekday:'long',month:'long',day:'numeric'})}">${prayerHTML(k,H)}${blocks}${k===t?`<div class="now" style="top:${nowM/60*H}px"></div>`:''}</div>`;
  }).join('');
  const wn=weekNo(n===7?s:wkStart(s));
  return `<div class="tg" data-n="${n}" style="--H:${H}px"><div class="tg-head" style="--n:${n}"><div class="tg-wk" title="Week ${wn}">W${wn}</div>${head}</div>${ad}
    <div class="tg-scroll" id="tgs" title="Tap an empty slot to add an event"><div class="tg-body" style="--n:${n}"><div class="tg-hours">${hours}</div>${cols}</div></div></div>`;
}
function viewYear(){
  const y=parse(U.cur).getFullYear(),t=TODAY(),now=new Date();
  const ds=dows();
  let out='';
  for(let m=0;m<12;m++){
    const first=new Date(y,m,1),off=(first.getDay()-D.settings.weekStart+7)%7,dim=new Date(y,m+1,0).getDate();
    let g=ds.map(i=>`<span class="dw ${i%6===0?'we':''}">${DOW[i][0]}</span>`).join('')+'<span></span>'.repeat(off);
    for(let d=1;d<=dim;d++){
      const k=key(new Date(y,m,d)),evs=eventsOn(k);
      g+=`<button class="yd ${k===t?'today':''} ${isWE(new Date(y,m,d))||isRed(k)?'we':''} ${evs.length?'has':''}" ${evs.length?`style="--c:${col(evs[0])}"`:''} data-act="openDay" data-k="${k}" aria-label="${fmt(new Date(y,m,d),{month:'long',day:'numeric'})}, ${plural(evs.length,'event')}">${d}</button>`;
    }
    const cur=y===now.getFullYear()&&m===now.getMonth();
    out+=`<div class="ym"><button class="ym-h ${cur?'cur':''}" data-act="openMonth" data-y="${y}" data-m="${m}">${fmt(first,{month:'long'})}</button><div class="ym-g">${g}</div></div>`;
  }
  return `<div class="yg">${out}</div>`;
}
function shiftSeries(e,dd){
  if(!dd)return;e.date=key(addDays(parse(e.date),dd));
  if(e.repeat==='custom'&&e.days&&e.days.length)e.days=e.days.map(x=>((x+dd)%7+7)%7);
  if(e.end)e.end=key(addDays(parse(e.end),dd));
  if(e.endDate)e.endDate=key(addDays(parse(e.endDate),dd));
  if(e.ex)e.ex=e.ex.map(x=>key(addDays(parse(x),dd)));
}
function splitAt(e,occ){
  const n=JSON.parse(JSON.stringify(e));n.id=uid();n.date=occ;if(spanOf(e))n.endDate=key(addDays(parse(occ),spanOf(e)));n.ex=(e.ex||[]).filter(x=>x>=occ);
  if(e.endType==='count'&&e.count){let c=0,d=parse(e.date);while(key(d)<occ){if(matchRule(e,key(d)))c++;d=addDays(d,1)}n.count=Math.max(1,e.count-c)}
  e.endType='date';e.until=key(addDays(parse(occ),-1));e.count=0;e.ex=(e.ex||[]).filter(x=>x<occ);
  return n;
}
function askScope(title,onThis,onAll,onCancel,onFollow,noun='event'){
  U.scope={onThis,onAll,onCancel,onFollow};
  openSheet(`<div class="frm scope"><h2>${title}</h2><p class="hint" style="margin:0;text-align:center">This is a repeating ${noun}.</p>
    <button class="btn primary big-b" data-act="scopeThis">This ${noun} only</button>
    ${onFollow?`<button class="btn big-b" data-act="scopeFollow">This and following ${noun}s</button>`:''}
    <button class="btn big-b" data-act="scopeAll">All ${noun}s in the series</button>
    <button class="btn big-b ghost-b" data-act="scopeCancel">Cancel</button></div>`);
}
const WXC={0:['☀️','Sunny'],2:['⛅','Partly cloudy'],3:['☁️','Cloudy'],61:['☔','Rain'],71:['❄️','Snow']};
const loc=()=>D.settings.loc&&D.settings.loc.lat!=null?D.settings.loc:{name:'Toyota',region:'Aichi, Japan',lat:35.0824,lon:137.1563};
const locKey=()=>`${loc().lat},${loc().lon}`;
function wx(k){
  if(D.settings.weather===false||!D.wxc||D.wxc.key!==locKey())return null;
  const d=D.wxc.days[k];if(!d)return null;const[i,t]=wmo(d.c);
  return{i,t,mx:d.mx,mn:d.mn,p:d.p};
}
let wxBusy=false;
async function refreshWeather(force){
  if(D.settings.weather===false||wxBusy||!navigator.onLine)return;
  if(!force&&D.wxc&&D.wxc.key===locKey()&&Date.now()-D.wxc.at<3*36e5)return;
  wxBusy=true;
  try{D.wxc={key:locKey(),at:Date.now(),days:await fetchForecast(loc())};save();softRender()}catch(e){/* keep the last forecast; try again in 5 minutes */setTimeout(()=>refreshWeather(false),5*60e3)}
  wxBusy=false;
}
const wxTitle=w=>`${loc().name}: ${w.t}, low ${w.mn}°, high ${w.mx}°${w.p!=null?`, ${w.p}% chance of rain`:''}`;
function wxTag(k,cls='',temp=true){const w=wx(k);return w?`<span class="wx ${cls}" title="${wxTitle(w)}" aria-label="${wxTitle(w)}"><span class="wi">${w.i}</span>${temp?`<span class="wt"><i class="lo">${w.mn}°</i><i class="hi">${w.mx}°</i></span>`:''}</span>`:''}
const HOL_C={};
const mkFmt=c=>{try{const f=new Intl.DateTimeFormat('en-u-ca-'+c,{day:'numeric',month:'numeric',year:'numeric',timeZone:'UTC'});return f.resolvedOptions().calendar.startsWith(c.split('-')[0])?f:null}catch(e){return null}};
const ISL=mkFmt('islamic-umalqura'),CHN=mkFmt('chinese');
const HM=['Muharram','Safar','Rabi al-Awwal','Rabi al-Thani','Jumada al-Ula','Jumada al-Akhirah','Rajab','Shaban','Ramadan','Shawwal','Dhu al-Qadah','Dhu al-Hijjah'];
function calParts(f,d){const p=f.formatToParts(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),12)));const g=t=>parseInt((p.find(x=>x.type===t)||{}).value);return{d:g('day'),m:g('month'),y:g('year')||g('relatedYear')}}
const hijri=d=>ISL?calParts(ISL,addDays(d,-(D.settings.hijriAdj||0))):null;
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da)}
function moonDays(y,full,tzH){const out=[];for(let n=Math.floor((y-2000)*12.3685)-2;n<Math.floor((y-2000)*12.3685)+16;n++){const jd=2451550.09766+29.530588861*n+(full?14.765:0),dt=new Date((jd-2440587.5)*864e5+tzH*36e5);if(dt.getUTCFullYear()===y)out.push(`${y}-${pad(dt.getUTCMonth()+1)}-${pad(dt.getUTCDate())}`)}return out}
function holidaysOf(y){
  if(HOL_C[y])return HOL_C[y];
  const jp={},id={},isl={},D2=(m,d)=>`${y}-${pad(m)}-${pad(d)}`,put=(o,k,n)=>{o[k]=o[k]?o[k]+' · '+n:n};
  // Japan (national holiday law; equinox formula valid 1980-2099)
  const nthMon=(m,n)=>{const w=new Date(y,m-1,1).getDay();return 1+(8-w)%7+7*(n-1)};
  [[1,1,"New Year's Day"],[1,nthMon(1,2),'Coming of Age Day'],[2,11,'National Foundation Day'],[2,23,"Emperor's Birthday"],
   [3,Math.floor(20.8431+0.242194*(y-1980)-Math.floor((y-1980)/4)),'Vernal Equinox Day'],[4,29,'Showa Day'],[5,3,'Constitution Memorial Day'],[5,4,'Greenery Day'],[5,5,"Children's Day"],
   [7,nthMon(7,3),'Marine Day'],[8,11,'Mountain Day'],[9,nthMon(9,3),'Respect for the Aged Day'],[9,Math.floor(23.2488+0.242194*(y-1980)-Math.floor((y-1980)/4)),'Autumnal Equinox Day'],
   [10,nthMon(10,2),'Sports Day'],[11,3,'Culture Day'],[11,23,'Labor Thanksgiving Day']].forEach(([m,d,n])=>jp[D2(m,d)]=n);
  Object.keys(jp).forEach(k=>{const k1=key(addDays(parse(k),1)),k2=key(addDays(parse(k),2));if(jp[k2]&&!jp[k1]&&parse(k1).getDay()!==0)jp[k1]="Citizens' Holiday"});
  Object.keys(jp).sort().forEach(k=>{if(parse(k).getDay()===0){let d=addDays(parse(k),1);while(jp[key(d)])d=addDays(d,1);jp[key(d)]='Substitute Holiday'}});
  // Indonesia (fixed, Easter-based, lunar)
  [[1,1,"New Year's Day"],[5,1,'Labour Day'],[6,1,'Pancasila Day'],[8,17,'Independence Day'],[12,25,'Christmas Day']].forEach(([m,d,n])=>put(id,D2(m,d),n));
  const E=easter(y);put(id,key(addDays(E,-2)),'Good Friday');put(id,key(E),'Easter Sunday');put(id,key(addDays(E,39)),'Ascension of Jesus');
  const ny={2024:'2024-03-11',2025:'2025-03-29',2026:'2026-03-19'}[y];
  put(id,ny||(()=>{const nm=moonDays(y,false,8).find(k=>k>=D2(2,25));return key(addDays(parse(nm),1))})(),ny?'Nyepi (Day of Silence)':'Nyepi (approx.)');
  const fm=moonDays(y,true,7).find(k=>k>=D2(5,7));if(fm)put(id,fm,'Vesak Day');
  for(let d=new Date(y,0,1);d.getFullYear()===y;d=addDays(d,1)){
    const k=key(d);
    if(CHN&&d.getMonth()<3){const c=calParts(CHN,d);if(c.m===1&&c.d===1)put(id,k,'Chinese New Year')}
    const h=hijri(d);if(!h)continue;
    const m=h.m,dd=h.d,I=n=>put(isl,k,n),N=n=>put(id,k,n);
    if(m===1&&dd===1){I('Islamic New Year '+h.y+' AH');N('Islamic New Year')}
    if(m===1&&dd===10)I('Ashura');
    if(m===3&&dd===12){I('Mawlid (Prophet’s Birthday)');N('Prophet’s Birthday')}
    if(m===7&&dd===27){I('Isra and Mi’raj');N('Isra Mi’raj')}
    if(m===8&&dd===15)I('Nisfu Shaban');
    if(m===9&&dd===1)I('Ramadan begins');
    if(m===9&&dd===17)I('Nuzul al-Quran');
    if(m===10&&dd===1){I('Eid al-Fitr');N('Eid al-Fitr')}
    if(m===10&&dd===2)N('Eid al-Fitr (day 2)');
    if(m===12&&dd===9)I('Day of Arafah');
    if(m===12&&dd===10){I('Eid al-Adha');N('Eid al-Adha')}
  }
  const X=D.holx;
  if(X){
    if(X.jp&&Array.isArray(X.jp.years)&&X.jp.years.includes(y)){
      const off={};for(const k in X.jp.dates||{})if(k.startsWith(y+'-'))off[k]=jp[k]||X.jp.dates[k];
      for(const k in jp)delete jp[k];Object.assign(jp,off);
    }
    for(const[src,o]of[['id',id],['isl',isl]]){const c=X[src]||{};
      (c.remove||[]).forEach(k=>{if(k.startsWith(y+'-'))delete o[k]});
      for(const k in c.add||{})if(k.startsWith(y+'-'))o[k]=c.add[k];}
  }
  return HOL_C[y]={jp,id,isl};
}
async function refreshHolidays(){
  const h=hijri(new Date()),sensitive=h&&((h.m===8&&h.d>=25)||(h.m===9&&h.d>=25)||(h.m===11&&h.d>=25)||(h.m===12&&h.d<=10));
  if(!navigator.onLine||Date.now()-(D.holAt||0)<(sensitive?864e5:7*864e5))return;
  try{const r=await fetch('holidays.json',{cache:'no-cache'});if(!r.ok)return;D.holx=await r.json();D.holAt=Date.now();
    Object.keys(HOL_C).forEach(y=>delete HOL_C[y]);save();softRender()}catch(e){/* offline */}
}
const holOn=()=>D.settings.hol||{jp:true,id:false,isl:false};
function holsOn(k){
  const o=holOn();if(!o.jp&&!o.id&&!o.isl)return[];const L=holidaysOf(+k.slice(0,4)),out=[];
  if(o.jp&&L.jp[k])out.push({src:'jp',name:L.jp[k],red:1});
  if(o.id&&L.id[k])out.push({src:'id',name:L.id[k],red:1});
  if(o.isl&&L.isl[k])out.push({src:'isl',name:L.isl[k],red:0});
  return out;
}
const isRed=k=>holsOn(k).some(h=>h.red);
// Prayer times: computed on the device for the weather location (prayer.js), shown in the time grid only.
const PT=new Map();
function prayersOn(k){
  if(!holOn().pr)return[];const L=loc(),id=k+'|'+L.lat+'|'+L.lon;
  if(!PT.has(id)){if(PT.size>400)PT.clear();let v=[];try{v=prayerTimes(k,L)}catch(e){}PT.set(id,v)}
  return PT.get(id);
}
// Floating chips on top of events (like Google's overlapping events): right-aligned, taps pass through.
const prayerHTML=(k,H)=>{
  const P=prayersOn(k),out=[],lab=x=>`${x.name} <small>${timeLabel(hm(x.min))}</small>`;
  const chip=(m,len,txt)=>{const h=Math.max(15,len/60*H),t=Math.max(0,Math.min(24*H-h,m/60*H));
    return `<div class="pr" style="top:${t}px;height:${h}px" aria-hidden="true"><span>${txt}</span></div>`};
  for(let i=0;i<P.length;i++){const p=P[i],n=P[i+1];
    // Imsak is 10 min before Subuh: when the two chips would collide, show them as one chip
    if(p.id==='imsak'&&n&&n.id==='fajr'&&(n.min-p.min)/60*H<15){out.push(chip(p.min,n.min-p.min+15,`<em>${lab(p)} · </em>${lab(n)}`));i++;continue}
    out.push(chip(p.min,p.id==='imsak'&&n?Math.min(15,n.min-p.min):15,lab(p)))}
  return out.join('');
};
// Schedule: one compact line per listed day
const prayerRow=k=>{const P=prayersOn(k);return P.length?`<div class="se pr-r"><span class="se-t"></span><span class="pr-l">${P.map(p=>`<span>${p.name} <b>${timeLabel(hm(p.min))}</b></span>`).join('')}</span></div>`:''};
const holPill=(h,tag='span')=>`<${tag} class="ev-p hol ${h.src}" title="${esc(h.name)}">${esc(h.name)}</${tag}>`;
function hijriLabel(k){if(!holOn().isl)return'';const h=hijri(parse(k));return h?`${h.d} ${HM[h.m-1]} ${h.y}`:''}
function setZoom(nh,anchor){
  nh=Math.round(Math.max(24,Math.min(160,nh)));if(nh===H)return;
  const g=$('#tgs'),a=anchor??(g?g.clientHeight/2:0),hr=g?(g.scrollTop+a)/H:8;
  H=nh;D.settings.hourH=H;save();render();
  const g2=$('#tgs');if(g2)g2.scrollTop=hr*H-a;
  const zv=$('#zv');if(zv)zv.textContent=Math.round(H/44*100)+'%';
}
function durLabel(m){if(m<=0)return'';if(m<60)return`${m} min`;const h=Math.floor(m/60),r=m%60;return r?`${h}h ${r}m`:`${h}h`}
function viewSchedule(){
  if(!U.sch||U.sch.anchor!==U.cur){U.sch={anchor:U.cur,a:key(addDays(parse(U.cur),-45)),b:key(addDays(parse(U.cur),75))};U.schJump=true}
  const s=parse(U.sch.a),t=TODAY(),len=dayNum(U.sch.b)-dayNum(U.sch.a);let out='',lastM=-1,rows='';
  const flush=()=>{if(rows){out+=`<div class="card">${rows}</div>`;rows=''}};
  for(let i=0;i<len;i++){
    const d=addDays(s,i),k=key(d),evs=eventsOn(k),tks0=tasksOn(k,false),TL=3,more=tks0.length>TL&&!U.exp.has(k),tks=more?tks0.slice(0,TL-1):tks0;
    const hs=holsOn(k);if(!evs.length&&!tks.length&&!hs.length&&k!==t)continue;
    if(d.getMonth()!==lastM){flush();lastM=d.getMonth();out+=`<p class="sect-h">${fmt(d,{month:'long',year:'numeric'})}</p>`}
    const list=hs.map(h=>`<div class="se hol-r"><span class="se-t"></span><span class="hol-t ${h.src}">${esc(h.name)}</span></div>`).join('')+prayerRow(k)+(evs.length||tks.length||hs.length?evs.map(e=>{
      let tm,du;
      if(e.allDay){tm='All day';const n=(e._n||0)+1;du=n>1?`Day ${(e._j||0)+1} of ${n}`:''}
      else{tm=`${timeLabel(e.start)}<small>${timeLabel(e.finish)}</small>`;du=e._n?(e._j?`Continued from ${DOW[parse(e._occ).getDay()]} · ${durLabel(evDur(e))}`:`${durLabel(evDur(e))} · ends ${DOW[addDays(parse(e._occ),e._n).getDay()]}`):durLabel(toMin(e.finish)-toMin(e.start))}
      return `<button class="se" style="--c:${col(e)};--f:${fil(e)}" data-act="editEvent" data-id="${e.id}" data-occ="${e._occ||''}" aria-label="${esc(e.title)}, ${esc(cat(e.cat).name)}"><span class="se-t">${tm}</span><span class="se-n"><b>${esc(e.title)}</b>${du?`<small>${du}</small>`:''}</span></button>`;
    }).join('')+tks.map(x=>taskRow(x,'cal')).join('')+(tks0.length>TL?`<button class="se more-r" data-act="expDay" data-k="${k}"><span class="se-t"></span><span class="more-t">${more?`+${tks0.length-tks.length} more tasks`:'Show less'}</span></button>`:'')
      :`<button class="se" data-act="newEvent" data-k="${k}"><span class="se-n" style="color:var(--muted)">Nothing planned · tap to add</span></button>`);
    rows+=`<div class="sd ${k===t?'today':''} ${isWE(d)||isRed(k)?'we':''}" data-k="${k}"><button class="sd-d" data-act="openDay" data-k="${k}" aria-label="${fmt(d,{weekday:'long',month:'long',day:'numeric'})}"><b>${d.getDate()}</b><small>${DOW[d.getDay()]}</small>${wxTag(k,'wx-s')}</button><div class="sd-l">${list}</div></div>`;
  }
  flush();
  return `<div class="sc">${out}<p class="hint" style="text-align:center;margin:8px 0">Scroll for more</p></div>`;
}

/* ---------- tasks ---------- */
function dueLabel(t){
  if(!t.due)return'';
  const td=TODAY();
  if(t.due===td)return'Today';
  if(t.due===key(addDays(new Date(),1)))return'Tomorrow';
  const s=fmt(parse(t.due),{weekday:'short',month:'short',day:'numeric'});
  return t.due<td&&!t.done?`<span class="od">Overdue · ${s}</span>`:s;
}
function taskRow(t,mode='list'){
  const inMatrix=mode==='matrix',td=TODAY(),tmw=key(addDays(new Date(),1)),nowT=hm(new Date().getHours()*60+new Date().getMinutes());
  const od=!t.done&&t.due&&(t.due<td||(t.due===td&&t.dueT&&t.dueT<nowT)),w=when(t),wT=t.plan?t.planT:t.dueT;
  const sd=k=>k===td?'Today':k===tmw?'Tmrw':fmt(parse(k),{month:'short',day:'numeric'});
  const hide=mode==='cal'?!(w&&w<td&&!t.done):(mode==='list'&&U.ts==='date'&&w&&w<=td&&!t.done&&!od);
  const parts=[];if(w)parts.push(hide?(wT?timeLabel(wT):''):sd(w)+(wT?' '+timeLabel(wT):''));
  if(t.plan&&t.due&&(t.due!==t.plan||(t.dueT&&t.dueT!==t.planT)))parts.push(`due ${t.due===t.plan?'':sd(t.due)+' '}${t.dueT?timeLabel(t.dueT):''}`.trim());
  if(t.repeat&&t.repeat!=='none'&&!t.done)parts.push('↻');
  const pf=parts.filter(Boolean);parts.length=0;parts.push(...pf);
  const due=parts.join(' · ');
  const pri=!inMatrix&&!t.done&&qOf(t)==='q1'&&(mode!=='list'||U.ts!=='urgency')?'<span class="pri" title="Urgent &amp; important">!</span>':'';
  return `<div class="tr ${t.done?'done':''}" style="--c:${col(t)};--f:${fil(t)}" ${t.done?'':'draggable="true"'} data-id="${t.id}">
    <button class="ck" data-act="toggleTask" data-id="${t.id}" aria-label="${t.done?'Mark not done':'Mark done'}: ${esc(t.title)}">${IC.check}</button>
    <button class="tr-m" data-act="editTask" data-id="${t.id}" aria-label="${esc(t.title)}, ${esc(cat(t.cat).name)}, ${qInfo(qOf(t)).n}${t.plan?', do on '+t.plan:''}${t.due?', due '+t.due:''}"><b>${pri}${esc(t.title)}</b>${due?`<small class="${od?'od':''}">${due}</small>`:''}</button></div>`;
}
const qRank={q1:0,q2:1,q3:2,q4:3};
function tasksOn(k,overdue=true){
  const t=TODAY();
  const doneToday=x=>x.done&&x.doneAt&&key(new Date(x.doneAt))===t;
  const virt=D.tasks.filter(x=>tRep(x)&&k>when(x)&&!U.hide.cf.has(x.cat)&&!arch(x.cat)&&occurs(tRule(x),k)).map(x=>virtTask(x,k));
  return D.tasks.filter(x=>!U.hide.cf.has(x.cat)&&!arch(x.cat)&&(when(x)===k||(overdue&&k===t&&(!x.done||doneToday(x))&&((x.due&&x.due<t)||(when(x)&&when(x)<t))))).concat(virt)
    .sort((a,b)=>a.done-b.done||when(a).localeCompare(when(b))||((a.plan?a.planT:a.dueT)||'99').localeCompare((b.plan?b.planT:b.dueT)||'99')||qRank[qOf(a)]-qRank[qOf(b)]);
}
const when=t=>t.plan||t.due||'';
// Repeating tasks (like Google Tasks): the task itself is the current occurrence; its rule starts at t.r0.
// Ticking it leaves a done copy on that day and moves the task to the next occurrence.
// Later occurrences are shown in the calendar as virtual copies with id "<id>@<date>".
const tRep=t=>!!(t&&t.repeat&&t.repeat!=='none'&&when(t)&&!t.done);
const tRule=t=>({...t,date:t.r0||when(t)});
function nextTaskOcc(t,after){const r=tRule(t);let d=addDays(parse(after),1);for(let i=0;i<1500;i++){const k=key(d);if(occurs(r,k))return k;d=addDays(d,1)}return''}
function shiftTask(x,k){const w=when(x),dd=dayNum(k)-dayNum(w);if(x.plan)x.plan=key(addDays(parse(x.plan),dd));if(x.due)x.due=key(addDays(parse(x.due),dd));return x}
const virtTask=(t,k)=>({...shiftTask({...t},k),id:t.id+'@'+k,_sid:t.id,_v:k});
// Move a task to day k. tm: undefined = keep its time, null = no time (all day), 'HH:MM' = at that time.
// id "<id>@<date>" is a later occurrence of a repeating task: only that occurrence moves (it becomes its own task).
function moveTask(id,k,tm){
  const[sid,vk]=String(id).split('@'),t=D.tasks.find(v=>v.id===sid);if(!t)return;
  const k0=vk||when(t),tm0=taskTime(t);
  if(k===k0&&(tm===undefined||(tm===null?!tm0:tm===tm0)))return;
  const snap=JSON.stringify(D.tasks),undo=()=>{D.tasks=JSON.parse(snap);changed();render()},dd=dayNum(k)-dayNum(k0);
  const setTime=x=>{if(tm===null)x.allDay=true;else if(tm){x.allDay=false;if(x.plan)x.planT=tm;else x.dueT=tm}};
  const done=(x,what)=>{
    changed();render();
    const t2=taskTime(x),w=when(x),late=x.due&&(w>x.due||(w===x.due&&x.dueT&&t2&&t2>x.dueT));
    toast(`${late?'Heads up: now after the due date · ':''}${what?what+' to ':'Do on '}${fmt(parse(w),{weekday:'short',month:'short',day:'numeric'})}${t2?', '+timeLabel(t2):''}`,undo);
  };
  // one occurrence only
  const one=()=>{
    let x=t;
    if(vk){t.ex=[...(t.ex||[]),vk];x={...JSON.parse(JSON.stringify(shiftTask({...t},vk))),id:uid(),repeat:'none',days:[],interval:1,mode:'',endType:'never',until:'',count:0,ex:[],r0:''};D.tasks.push(x)}
    else if(tRep(t)&&!t.r0)t.r0=when(t); // the series stays where it was
    if(x.plan||!x.due||k!==x.due)x.plan=k;setTime(x);done(x,tRep(t)?'Moved this task':'');
  };
  if(!tRep(t)){one();return}
  // move a series by dd days (its start, the current occurrence, skipped dates and custom weekdays)
  const shiftRule=x=>{
    if(!dd)return;if(x.r0)x.r0=key(addDays(parse(x.r0),dd));
    if(x.repeat==='custom'&&x.days&&x.days.length)x.days=x.days.map(d=>((d+dd)%7+7)%7);
    if(x.ex)x.ex=x.ex.map(d=>key(addDays(parse(d),dd)));
  };
  const all=()=>{
    if(!t.r0)t.r0=when(t);shiftRule(t);shiftTask(t,key(addDays(parse(when(t)),dd)));setTime(t);done(t,'Moved all tasks in the series');
  };
  // this and following: the old series ends the day before, a new one starts from the moved occurrence
  const follow=()=>{
    const r=tRule(t),n=JSON.parse(JSON.stringify(t));n.id=uid();
    shiftTask(n,vk);n.r0=vk;n.ex=(t.ex||[]).filter(d=>d>=vk);
    if(t.endType==='count'&&t.count){let c=0,d=parse(r.date);while(key(d)<vk){if(matchRule(r,key(d)))c++;d=addDays(d,1)}n.count=Math.max(1,t.count-c)}
    if(!t.r0)t.r0=when(t);t.endType='date';t.until=key(addDays(parse(vk),-1));t.count=0;t.ex=(t.ex||[]).filter(d=>d<vk);
    shiftRule(n);shiftTask(n,k);setTime(n);D.tasks.push(n);done(n,'Moved this and following tasks');
  };
  askScope('Move task',one,all,()=>render(),vk?follow:null,'task');
}
const taskTime=t=>t.allDay===false?((t.plan?t.planT:t.dueT)||''):'';
const byPrio=(a,b)=>qRank[qOf(a)]-qRank[qOf(b)]||(when(a)||'9').localeCompare(when(b)||'9');
function viewTasks(){
  const ts=D.tasks.filter(t=>!U.hide.tf.has(t.cat)&&!arch(t.cat));
  const open=ts.filter(t=>!t.done),td=TODAY(),od=open.filter(t=>t.due&&t.due<td).length;
  return U.tv==='list'?viewTaskList(ts):viewMatrix(ts);
}
function taskToolbar(){
  const open=D.tasks.filter(t=>!t.done&&!U.hide.tf.has(t.cat)&&!arch(t.cat)).length;
  return `${modeBtn()}
      <h1 class="ttl">Tasks<small class="cnt">${open}</small></h1>
      <button class="dd" data-act="menuTv" aria-haspopup="menu" aria-expanded="false" aria-label="View: ${U.tv==='list'?'List':'Matrix'}">${U.tv==='list'?'List':'Matrix'}${IC.caret}</button>
      ${U.tv==='list'?`<button class="dd ic" data-act="menuSort" aria-haspopup="menu" aria-expanded="false" aria-label="Sort by ${SORTS.find(x=>x[0]===U.ts)[1]}" title="Sort">${IC.sort}<span class="wide">${SORTS.find(x=>x[0]===U.ts)[1]}</span></button>`:''}
      ${catBtn('tf')}
      <button class="ib acc" data-act="newTask" aria-label="New task" title="New task">${IC.plus}</button>`;
}
function viewTaskList(ts){
  const td=TODAY(),open=ts.filter(t=>!t.done),done=ts.filter(t=>t.done).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));
  const byDue=(a,b)=>(when(a)||'9').localeCompare(when(b)||'9')||qRank[qOf(a)]-qRank[qOf(b)];
  const isOd=t=>t.due&&t.due<td;
  let groups;
  if(U.ts==='category')groups=D.cats.map(c=>({name:esc(c.name),list:open.filter(t=>t.cat===c.id).sort(byDue),dot:c.color}));
  else if(U.ts==='urgency')groups=QS.map(q=>({name:q.n,list:open.filter(t=>qOf(t)===q.k).sort(byDue),color:q.c}));
  else groups=[['Overdue',open.filter(isOd)],['Today',open.filter(t=>!isOd(t)&&when(t)&&when(t)<=td)],
    ['Upcoming',open.filter(t=>!isOd(t)&&when(t)>td)],['No date',open.filter(t=>!when(t))]].map(([name,list])=>({name,list:list.sort(byDue)}));
  groups=groups.filter(g=>g.list.length);
  const sec=g=>`<section class="tsec"><p class="sect-h" ${g.color?`style="color:${g.color}"`:''}>${g.dot?`<i class="sdot" style="--c:${g.dot}"></i>`:''}${g.name}<span>${g.list.length}</span></p><div class="card">${g.list.map(t=>taskRow(t)).join('')}</div></section>`;
  const body=groups.length?`<div class="tlist">${groups.map(sec).join('')}</div>`:`<div class="card empty">All clear. Tap + to add a task.</div>`;
  const dn=done.length?`<section class="tsec"><button class="sect-h" data-act="showDone" style="text-align:left">${U.showDone?'Hide':'Show'} completed<span>${done.length}</span></button>${U.showDone?`<div class="card">${done.map(t=>taskRow(t)).join('')}</div>`:''}</section>`:'';
  return body+dn;
}
function viewMatrix(ts){
  const open=ts.filter(t=>!t.done);
  const quad=q=>{
    const items=open.filter(t=>qOf(t)===q.k).sort(byPrio);
    return `<section class="q" data-q="${q.k}" style="--qc:${q.c}" aria-label="${q.n}: ${q.s}"><header class="q-h"><b>${q.n}</b><span>${items.length}</span><button class="q-plus" data-act="newTask" data-q="${q.k}" aria-label="Add to ${q.n}">${IC.plus}</button></header>${items.length?`<div class="q-l">${items.map(t=>taskRow(t,'matrix')).join('')}</div>`:`<p class="q-e">Empty</p>`}</section>`;
  };
  return `<div class="mx"><span></span><span class="mx-ax">Urgent</span><span class="mx-ax">Not urgent</span>
    <span class="mx-ay">Important</span>${quad(QS[0])}${quad(QS[1])}
    <span class="mx-ay">Not important</span>${quad(QS[2])}${quad(QS[3])}</div>`;
}

/* ---------- settings ---------- */
function viewSettings(){
  const s=D.settings,back=U.back==='tasks'?'Tasks':'Calendar';
  const segP=(k,opts)=>`<div class="seg sm" role="group">${opts.map(([v,l])=>`<button data-act="pref" data-k="${k}" data-v="${v}" aria-pressed="${String(s[k]??(k==='weather'?true:k==='hijriAdj'?0:''))===String(v)}">${l}</button>`).join('')}</div>`;
  const devs=(D.devices.length?D.devices:[{...D.dev,last:D.sync.last}]).slice().sort((a,b)=>(b.id===D.dev.id)-(a.id===D.dev.id)||(b.last||0)-(a.last||0)).map(d=>{const me=d.id===D.dev.id;return `<div class="sr"><span class="dv-i">${IC[d.kind]||IC.phone}</span><span class="sr-m"><b>${esc(d.name)}${me?'<span class="this">this device</span>':''}</b><small>${d.last?`Last synced ${ago(d.last)}`:'Not synced yet'}</small></span>${me?'':`<button class="btn" data-act="rmDevice" data-id="${d.id}">Remove</button>`}</div>`}).join('');
  const n=D.events.length+D.tasks.length;
  return `<div class="set">
    <section><p class="sect-h">Account &amp; sync</p><div class="card">
      ${!FB.configured?`<div class="sr"><span class="sr-m"><b>Sync is off</b><small>Fill in firebase-config.js to sync between devices. Your data stays on this device.</small></span></div>`:D.auth?`<div class="sr"><span class="sr-m"><b>${esc(D.auth.email)}</b><small>Synced ${ago(D.sync.last)}${D.sync.pending?` · ${plural(D.sync.pending,'change')} waiting`:''}</small></span><button class="btn" data-act="sync">Sync</button></div>
      <button class="sr" data-act="authSheet" data-v="password"><span class="sr-m"><b>Change password</b><small>Sends a reset link to your email</small></span><span class="chev">${IC.chev}</span></button>
      <button class="sr danger" data-act="signout"><span class="sr-m"><b>Sign out</b><small>Removes data from this device; your data on the server stays safe</small></span></button>`
      :`<div class="sr"><span class="sr-m"><b>Not signed in</b><small>Your data is only on this device. Sign in to sync with your phone and laptop.</small></span></div>
      <div class="sr auth-r"><button class="btn primary" data-act="authSheet" data-v="signin">Sign in</button><button class="btn" data-act="authSheet" data-v="signup">Create account</button></div>`}
    </div></section>
    ${D.auth?`<section><p class="sect-h">Devices</p><div class="card">${devs}</div></section>`:''}
    <section><p class="sect-h">Preferences</p><div class="card">
      <div class="sr"><span class="sr-m"><b>Week starts on</b></span>${segP('weekStart',[[0,'Sun'],[1,'Mon']])}</div>
      <div class="sr"><span class="sr-m"><b>Time format</b></span>${segP('clock',[[24,'24h'],[12,'12h']])}</div>
      <div class="sr"><label class="sr-m" for="pDef"><b>Calendar opens in</b></label><select class="sel-in" id="pDef" data-pref="defView">${CV.map(([k,l])=>`<option value="${k}" ${s.defView===k?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="sr"><span class="sr-m"><b>Weather</b><small>Forecast for the next 16 days from Open-Meteo</small></span>${segP('weather',[['true','On'],['false','Off']])}</div>
      <button class="sr" data-act="locSheet"><span class="sr-m"><b>Weather location</b><small>${esc(loc().name)}, ${esc(loc().region)}</small></span><span class="chev">${IC.chev}</span></button>
      <div class="sr"><span class="sr-m"><b>Hijri date adjustment</b><small>Shift Islamic dates if the official announcement (sidang isbat) differs from the calculation.</small></span>${segP('hijriAdj',[[-1,'−1'],[0,'0'],[1,'+1']])}</div>
      <div class="sr"><span class="sr-m"><b>Theme</b></span>${segP('theme',[['system','Auto'],['light','Light'],['dark','Dark']])}</div>
      <a class="sr" href="widget/" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><span class="sr-m"><b>iPhone widget</b><small>Home-screen and lock-screen widget with the free Scriptable app</small></span><span class="chev">${IC.chev}</span></a>
    </div></section>
    <section><p class="sect-h">Data</p><div class="card">
      <button class="sr" data-act="backup"><span class="sr-m"><b>Backup (JSON)</b><small>${D.sync.backup?`Last backup ${ago(D.sync.backup)}`:'Never backed up'}</small></span><span class="chev">${IC.chev}</span></button>
      <button class="sr" data-act="restore"><span class="sr-m"><b>Restore from backup</b><small>Choose a backup .json file</small></span><span class="chev">${IC.chev}</span></button>
    </div></section>
    <p class="note">Back up once a month and keep the file in Google Drive.</p>
    <p class="note" style="margin-top:0">Calendar ${VERSION}</p>
  </div>`;
}

/* ---------- sheets ---------- */
function openSheet(html,focus){
  U.refresh=null;
  $('#sheetRoot').innerHTML=`<div class="sh-bg" data-act="closeSheet"></div><div class="sh" role="dialog" aria-modal="true">${html}</div>`;
  const f=focus&&$(focus);if(f&&matchMedia('(pointer:fine)').matches)f.focus();
}
function closeSheet(){$('#sheetRoot').innerHTML='';U.refresh=null}
function dayHTML(k){
  const evs=eventsOn(k),tks0=tasksOn(k),TL=5,more=tks0.length>TL&&!U.exp.has(k),tks=more?tks0.slice(0,TL-1):tks0;
  const hs=holsOn(k),hl=hs.length?`<div class="hol-list">${hs.map(h=>`<span class="hol-t ${h.src}">${esc(h.name)}</span>`).join('')}</div>`:'';
  return hl+(evs.length||tks0.length?`<div class="card ag-l">${evs.map(e=>evRow(e)).join('')}${tks.map(t=>taskRow(t,'cal')).join('')}${tks0.length>TL?`<button class="tr more-tr" data-act="expDay" data-k="${k}">${more?`+${tks0.length-tks.length} more tasks`:'Show less'}</button>`:''}</div>`:`<div class="card empty">Nothing planned.</div>`);
}
function daySheet(k){
  const d=parse(k);
  openSheet(`<div class="frm"><div class="sh-h"><h2>${fmt(d,{weekday:'long',month:'short',day:'numeric'})}${d.getFullYear()!==new Date().getFullYear()?`, ${d.getFullYear()}`:''}<small class="dsub">W${weekNo(wkStart(d))}${hijriLabel(k)?` · ${hijriLabel(k)}`:''}</small></h2>${(()=>{const w=wx(k);return w?`<span class="wx-d" title="${wxTitle(w)}">${w.i} <span class="lo">${w.mn}°</span> – <span class="hi">${w.mx}°</span>${w.p!=null?` · ☔ ${w.p}%`:''}</span>`:''})()}<button type="button" class="ib" data-act="closeSheet" aria-label="Close">${IC.x}</button></div>
    <div id="dayBody" data-k="${k}">${dayHTML(k)}</div>
    <div class="sh-f"><button class="btn" data-act="openDay" data-k="${k}">Open day</button><span class="grow"></span><button class="btn" data-act="newTask" data-k="${k}">+ Task</button><button class="btn primary" data-act="newEvent" data-k="${k}">+ Event</button></div></div>`);
  U.refresh=()=>{const b=$('#dayBody');if(b)b.innerHTML=dayHTML(k)};
}
const TOUCH=matchMedia('(pointer:coarse)').matches;
const dLabel=v=>v?fmt(parse(v),{weekday:'short',month:'short',day:'numeric',...(parse(v).getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})}):'None';
const dateBtn=(id,name,v,opt=false)=>`<button type="button" class="in dbtn ${v?'':'empty'}" data-act="datePick" data-f="${id}" ${opt?'data-opt="1"':''} aria-label="Choose date">${dLabel(v)}</button><input type="hidden" id="${id}" name="${name}" value="${v}">`;
function normT(s){
  s=String(s||'').trim().toLowerCase().replace(/\s+/g,'');if(!s)return'';
  let m=s.match(/^(\d{1,2})(?:[:.h](\d{1,2}))?(am|pm|a|p)?$/),h,mi;
  if(m){h=+m[1];mi=m[2]?+m[2]:0;if(m[2]&&m[2].length===1)mi*=10}
  else if((m=s.match(/^(\d{3,4})(am|pm|a|p)?$/))){h=+m[1].slice(0,-2);mi=+m[1].slice(-2)}else return'';
  const ap=m[m.length-1];if(ap&&ap[0]==='p'&&h<12)h+=12;if(ap&&ap[0]==='a'&&h===12)h=0;
  return h<24&&mi<60?hm(h*60+mi):'';
}
const durWords=d=>d<60?`${d} mins`:d%60===0?`${d/60} ${d===60?'hr':'hrs'}`:`${Math.floor(d/60)} hr ${d%60} min`;
function setDateField(id,v){
  const inp=$('#'+id);if(!inp)return;const old=inp.value;inp.value=v;
  const b=document.querySelector(`[data-f="${id}"]`);if(b){b.textContent=dLabel(v);b.classList.toggle('empty',!v)}
  if(id==='fDate'&&v){
    const e2=$('#fEndD');if(e2&&old){const nv=key(addDays(parse(e2.value||old),dayNum(v)-dayNum(old)));setDateField('fEndD',nv<v?v:nv)}
    if($('#fMode'))$('#fMode').innerHTML=monthOpts(v,$('#fMode').value);
  }
  if(id==='fEndD'&&v&&$('#fDate')&&v<$('#fDate').value)setDateField('fEndD',$('#fDate').value);
  if(id==='tPlan'||id==='tDue')checkTaskDates();
}
function curSpan(){const a=$('#fDate').value,b=$('#fEndD').value||a;return (dayNum(b)-dayNum(a))*1440+toMin(normT($('#fFinish').value)||'00:00')-toMin(normT($('#fStart').value)||'00:00')}
function setTime(id,v,nextDay){
  const sI=$('#fStart'),fI=$('#fFinish');
  if(id==='fStart'){
    const dur=Math.max(15,curSpan());sI.value=v;const endM=toMin(v)+dur;
    fI.value=hm(endM%1440);setDateField('fEndD',key(addDays(parse($('#fDate').value),Math.floor(endM/1440))));
  }else{
    fI.value=v;if(nextDay!==undefined)setDateField('fEndD',key(addDays(parse($('#fDate').value),nextDay?1:0)));
    else if($('#fEndD').value===$('#fDate').value&&toMin(v)<=toMin(normT(sI.value)))setDateField('fEndD',key(addDays(parse($('#fDate').value),1)));
  }
  sI.dataset.prev=sI.value;fI.dataset.prev=fI.value;
}
function tmHTML(id){
  const cur=normT($('#'+id).value);let out=TOUCH?`<button class="mi" data-act="typeTime" data-f="${id}">${IC.edit}Type a time</button><div class="msep"></div>`:'';
  if(id!=='fFinish'){for(let m=0;m<1440;m+=15){const v=hm(m);out+=`<button class="mi tmi ${v===cur?'on':''}" data-act="pickTime" data-f="${id}" data-v="${v}">${timeLabel(v)}</button>`}}
  else{const base=toMin(normT($('#fStart').value)||'09:00');for(let d=15;d<=1440;d+=15){const t=(base+d)%1440,v=hm(t),nd=base+d>=1440;out+=`<button class="mi tmi ${v===cur?'on':''}" data-act="pickTime" data-f="${id}" data-v="${v}" data-nd="${nd?1:0}">${timeLabel(v)}${nd?'<sup>+1</sup>':''}<span class="mdur">(${durWords(d)})</span></button>`}}
  return out;
}
function checkTaskDates(){
  const p=$('#tPlan'),d=$('#tDue'),w=$('#tWarn');if(!p||!d||!w)return true;
  const ad=$('#tAll')&&$('#tAll').checked,pt=ad?'':normT($('#tPlanT').value),dt=ad?'':normT($('#tDueT').value);
  const bad=p.value&&d.value&&(p.value>d.value||(p.value===d.value&&pt&&dt&&pt>dt));w.hidden=!bad;return!bad;
}
const PALETTE=['#ad1457','#d81b60','#e67c73','#d50000','#f4511e','#ef6c00','#f09300','#f6bf26','#e4c441','#c0ca33','#7cb342','#0b8043',
  '#33b679','#009688','#039be5','#4285f4','#3f51b5','#7986cb','#b39ddb','#9e69af','#8e24aa','#795548','#616161','#a79b8e'];
const colorBtn=(id,v)=>`<button type="button" class="in dbtn cbtn" data-act="colorMenu" data-f="${id}"><i class="${v?'':'def'}" style="--c:${v||'transparent'}"></i>${v?v.toUpperCase():'Category colour'}</button><input type="hidden" id="${id}" name="color" value="${v||''}">`;
function setColor(id,v){const i=$('#'+id);if(!i)return;i.value=v;const b=document.querySelector(`[data-f="${id}"].cbtn`);if(b)b.outerHTML=colorBtn(id,v).replace(/<input[^>]*>$/,'')}
function colorHTML(id){
  const cur=($('#'+id)||{}).value||'';
  return `<div class="cpal">${PALETTE.map(c=>`<button class="cs ${c===cur?'on':''}" style="--c:${c}" data-act="pickColor" data-f="${id}" data-v="${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
    <button class="mi" data-act="pickColor" data-f="${id}" data-v=""><i class="all"></i>Category colour${cur?'':MK}</button>
    <div class="chex"><input type="color" id="hexPick" value="${cur||'#4285f4'}" aria-label="Pick any colour"><input class="in" id="hexIn" placeholder="#RRGGBB" maxlength="7" value="${cur}" autocomplete="off" aria-label="Colour code"><button class="btn" data-act="pickHex" data-f="${id}">Use</button></div>`;
}
const formHead=t=>`<div class="fh"><button type="button" class="ib" data-act="closeSheet" aria-label="Close">${IC.x}</button><h2>${t}</h2><button class="btn primary" type="submit">Save</button></div>`;
const sheetHead=t=>`<div class="sh-h"><h2>${t}</h2><button type="button" class="ib" data-act="closeSheet" aria-label="Close">${IC.x}</button></div>`;
function catPick(sel){
  return `<div class="cp" role="radiogroup" aria-label="Category">${D.cats.filter(c=>!c.archived||c.id===sel).map(c=>`<label class="cpc" style="--c:${c.color}"><input type="radio" name="cat" value="${c.id}" ${c.id===sel?'checked':''}><span><i></i>${esc(c.name)}</span></label>`).join('')}</div>`;
}
// Repeat rows shared by the event and task forms. e.date is the date the rule is based on.
function repeatRows(e){
  const days=ruleDays(e),endT=e.endType||'never',iv=e.interval||1;
  return `<div class="lrow"><label class="lb" for="fRepeat">Repeat</label>
      <select class="in" id="fRepeat" name="repeat">${REPEAT.map(([k,l])=>`<option value="${k}" ${e.repeat===k?'selected':''}>${l}</option>`).join('')}</select>
      <span class="inl rep-daily rep-n"><span>every</span><input class="in" type="number" inputmode="numeric" min="1" max="365" id="fIvD" name="intervalD" value="${e.repeat==='daily'?iv:1}" aria-label="Every how many days"><span>days</span></span>
      <span class="inl rep-yearly rep-n"><span>every</span><input class="in" type="number" inputmode="numeric" min="1" max="50" id="fIvY" name="intervalY" value="${e.repeat==='yearly'?iv:1}" aria-label="Every how many years"><span>yrs</span></span>
      <select class="in ivs rep-custom" id="fIv" name="interval" aria-label="How often">${[1,2,3,4].map(n=>`<option value="${n}" ${iv===n?'selected':''}>${n===1?'Weekly':`Every ${n} wk`}</option>`).join('')}</select>
      <select class="in ivs rep-monthly" id="fIvM" name="intervalM" aria-label="How often">${[1,2,3,4,6].map(n=>`<option value="${n}" ${iv===n&&e.repeat==='monthly'?'selected':''}>${n===1?'Monthly':`Every ${n} mo`}</option>`).join('')}</select></div>
    <div class="lrow rep-monthly"><label class="lb" for="fMode">On</label><select class="in" id="fMode" name="mode">${monthOpts(e.date,e.mode||'date')}</select></div>
    <div class="lrow rep-custom"><span class="lb">On</span><div class="wdp" role="group" aria-label="Days of the week">${dows().map(i=>`<label class="${i%6===0?'we':''}"><input type="checkbox" name="days" value="${i}" ${days.includes(i)?'checked':''} aria-label="${DOW[i]}"><span>${DOW[i].slice(0,2)}</span></label>`).join('')}</div></div>
    <div class="lrow rep-end"><span class="lb">Ends</span>
      <div class="rseg" role="radiogroup" aria-label="Ends">${[['never','Never'],['date','Date'],['count','After']].map(([v,l])=>`<label><input type="radio" name="endType" value="${v}" ${endT===v?'checked':''}><span>${l}</span></label>`).join('')}</div>
      <span class="end-date ue">${dateBtn('fUntil','until',e.until||'',true)}</span>
      <span class="inl end-count"><input class="in" type="number" inputmode="numeric" min="1" max="999" id="fCount" name="count" value="${e.count||10}" aria-label="Number of times">times</span></div>`;
}
// Read the repeat rows of a submitted form (date = first date of the series).
function readRepeat(fd,date){
  const rep=fd.get('repeat')||'none',days=fd.getAll('days').map(Number);
  let endType=rep==='none'?'never':(fd.get('endType')||'never'),until=fd.get('until')||'';
  if(endType==='date'&&(!until||until<date)){endType='never';until=''}
  return{repeat:rep,days:rep==='custom'?(days.length?days:[parse(date).getDay()]):[],
    interval:rep==='custom'?Math.max(1,Math.min(12,Number(fd.get('interval'))||1)):rep==='monthly'?Math.max(1,Math.min(12,Number(fd.get('intervalM'))||1)):rep==='daily'?Math.max(1,Math.min(365,Math.round(Number(fd.get('intervalD')))||1)):rep==='yearly'?Math.max(1,Math.min(50,Math.round(Number(fd.get('intervalY')))||1)):1,
    mode:rep==='monthly'?((fd.get('mode')==='last'&&!monthInfo(date).last)?'date':(fd.get('mode')||'date')):'',
    endType,until:endType==='date'?until:'',count:endType==='count'?Math.max(1,Math.min(999,Number(fd.get('count'))||1)):0};
}
function eventSheet(ev,pre={}){
  const st=pre.start||'09:00';
  const e=pre.copy?{...pre.copy,id:''}:ev||{id:'',title:'',date:pre.date||U.cur,end:'',allDay:false,start:st,finish:addMin(st,60),repeat:'none',cat:visCat('cf'),notes:''};
  const days=ruleDays(e),endT=e.endType||'never',iv=e.interval||1;
  const occ=ev&&pre.occ?pre.occ:'',shownDate=occ||e.date,endShown=key(addDays(parse(shownDate),e.allDay?(e.end&&e.end>e.date?dayNum(e.end)-dayNum(e.date):0):spanOf(e)));
  openSheet(`<form class="frm ev ${e.allDay?'is-ad':''}" data-form="event" data-id="${e.id}" data-occ="${occ}" data-rep="${e.repeat||'none'}" data-end="${endT}">
    ${formHead(ev?'Edit event':pre.copy?'Duplicate event':'New event')}
    <label class="sr-only" for="fTitle">Title</label>
    <input class="in big" id="fTitle" name="title" placeholder="Event title" required value="${esc(e.title)}" autocomplete="off">
    <div class="lrow"><span class="lb">Start</span>${dateBtn('fDate','date',shownDate)}
      <label class="sr-only" for="fStart">Start time</label><input class="in ft tp tm" type="text" inputmode="decimal" id="fStart" name="start" value="${e.start||'09:00'}" data-act="timeMenu" autocomplete="off" maxlength="8" ${TOUCH?'readonly':''}>
      <label class="adt"><input type="checkbox" id="fAll" name="allDay" ${e.allDay?'checked':''}><span>All day</span></label></div>
    <div class="lrow"><span class="lb">End</span>${dateBtn('fEndD','endd',endShown)}
      <label class="sr-only" for="fFinish">End time</label><input class="in ft tp tm" type="text" inputmode="decimal" id="fFinish" name="finish" value="${e.finish||addMin(e.start||'09:00',60)}" data-act="timeMenu" autocomplete="off" maxlength="8" ${TOUCH?'readonly':''}>
      <span class="adt-sp" aria-hidden="true"></span></div>
    ${repeatRows(e)}
    <div class="lrow"><span class="lb">Category</span>${catPick(e.cat)}</div>
    <div class="lrow"><span class="lb">Colour</span>${colorBtn('fColor',e.color||'')}</div>
    <div class="lrow"><label class="lb" for="fNotes">Notes</label><textarea class="in one" id="fNotes" name="notes" rows="1" placeholder="Optional">${esc(e.notes)}</textarea></div>
    ${ev?`<div class="del-row"><button type="button" class="btn" data-act="dupEvent" data-id="${e.id}">Duplicate</button><button type="button" class="btn danger" data-act="delEvent" data-id="${e.id}" data-occ="${occ}">Delete event</button></div>`:''}
    ${occ?`<p class="hint" style="margin:0;text-align:center">Repeating event · ${fmt(parse(occ),{weekday:'short',month:'short',day:'numeric'})}. When you save, choose this event or the whole series.</p>`:''}
  </form>`,'#fTitle');
}
function taskSheet(t,pre={}){
  const q0=pre.q?qInfo(pre.q):null;
  const x=t||{id:'',title:'',plan:pre.plan||'',due:'',allDay:true,planT:'',dueT:'',cat:visCat(U.sec==='tasks'?'tf':'cf'),imp:q0?q0.imp:false,urg:q0?q0.urg:false,notes:''};
  const cq=qOf(x);
  const tad=x.allDay!==false;
  const rr={...x,date:x.r0||when(x)||pre.plan||U.cur,repeat:x.repeat||'none'};
  openSheet(`<form class="frm ev ${tad?'is-ad':''}" data-form="task" data-id="${x.id}" data-rep="${rr.repeat}" data-end="${rr.endType||'never'}">
    ${formHead(t?'Edit task':'New task')}
    <label class="sr-only" for="tTitle">Task</label>
    <input class="in big" id="tTitle" name="title" placeholder="What needs doing?" required value="${esc(x.title)}" autocomplete="off">
    ${t?`<button type="button" class="donebtn ${t.done?'is-done':''}" style="--c:${col(t)};--f:${fil(t)}" data-act="toggleTaskForm" data-id="${t.id}" aria-pressed="${!!t.done}"><span class="ck">${IC.check}</span>${t.done?'Completed · tap to mark as not done':'Mark as done'}</button>`:''}
    <div class="lrow"><span class="lb">Do on</span>${dateBtn('tPlan','plan',x.plan||'',true)}<input class="in ft tp tm" type="text" inputmode="decimal" id="tPlanT" name="planT" value="${x.planT||'09:00'}" data-act="timeMenu" autocomplete="off" maxlength="8" aria-label="Do on time" ${TOUCH?'readonly':''}>
      <label class="adt"><input type="checkbox" id="tAll" name="allDay" ${tad?'checked':''}><span>All day</span></label></div>
    <div class="lrow"><span class="lb">Due</span>${dateBtn('tDue','due',x.due||'',true)}<input class="in ft tp tm" type="text" inputmode="decimal" id="tDueT" name="dueT" value="${x.dueT||'17:00'}" data-act="timeMenu" autocomplete="off" maxlength="8" aria-label="Due time" ${TOUCH?'readonly':''}>
      <span class="adt-sp" aria-hidden="true"></span></div>
    <p class="warn" id="tWarn" ${x.plan&&x.due&&x.plan>x.due?'':'hidden'}>“Do on” is after the due date. Pick an earlier day or a later due date.</p>
    ${repeatRows(rr)}
    ${tRep(x)&&pre.occ?`<p class="hint" style="margin:0">Repeating task · you opened ${fmt(parse(pre.occ),{weekday:'short',month:'short',day:'numeric'})}. Changes apply to the whole series.</p>`:''}
    <div class="fl"><div class="qp" role="radiogroup" aria-label="Priority">${QS.map(q=>`<label style="--qc:${q.c}"><input type="radio" name="q" value="${q.k}" ${cq===q.k?'checked':''}><span><b>${q.n}</b><small>${q.s}</small></span></label>`).join('')}</div></div>
    <div class="lrow"><span class="lb">Category</span>${catPick(x.cat)}</div>
    <div class="lrow"><span class="lb">Colour</span>${colorBtn('tColor',x.color||'')}</div>
    <div class="lrow"><label class="lb" for="tNotes">Notes</label><textarea class="in one" id="tNotes" name="notes" rows="1" placeholder="Optional">${esc(x.notes)}</textarea></div>
    ${t?`<div class="del-row"><button type="button" class="btn danger" data-act="delTask" data-id="${x.id}">Delete task</button></div>`:''}
  </form>`,'#tTitle');
}
function catSheet(c){
  const used=new Set(D.cats.map(x=>x.color));
  const x=c||{id:'',name:'',color:COLORS.find(k=>!used.has(k))||COLORS[0]};
  openSheet(`<form class="frm" data-form="cat" data-id="${x.id}">
    ${formHead(c?'Edit category':'New category')}
    <label class="sr-only" for="cName">Name</label>
    <input class="in big" id="cName" name="name" placeholder="Category name" required maxlength="24" value="${esc(x.name)}" autocomplete="off">
    <div class="swr" role="radiogroup" aria-label="Color">${COLORS.map(k=>`<label class="swc" style="--c:${k}"><input type="radio" name="color" value="${k}" ${k===x.color?'checked':''} aria-label="Color ${k}"><span></span></label>`).join('')}<label class="swc swx ${COLORS.includes(x.color)?'':'on'}" title="Custom color" style="--c:${x.color}"><input type="color" id="cCustom" value="${x.color}" aria-label="Custom color"><span></span></label></div>
    ${c?`<div class="del-row">${c.archived?'':`<button type="button" class="btn" data-act="archCat" data-id="${x.id}">Archive</button>`}${c.archived?`<button type="button" class="btn" data-act="archCat" data-id="${x.id}">Restore</button>`:''}${D.cats.length>1?`<button type="button" class="btn danger" data-act="delCat" data-id="${x.id}">Delete</button>`:''}</div>`:''}
    ${c?`<p class="hint" style="margin:0;text-align:center">Archive hides this category and its ${plural(D.events.filter(e=>e.cat===c.id).length,'event')} and ${plural(D.tasks.filter(t=>t.cat===c.id).length,'task')} everywhere. Nothing is deleted; restore it any time. Delete moves them to another category.</p>`:''}
  </form>`,'#cName');
}

function locRows(list){
  return list.length?`<div class="card">${list.map((c,i)=>`<button class="sr" data-act="setLoc" data-i="${i}"><span class="sr-m"><b>${esc(c.name)}</b><small>${esc(c.region||'')} · ${c.lat.toFixed(2)}, ${c.lon.toFixed(2)}</small></span>${c.lat===loc().lat&&c.lon===loc().lon?`<span class="mk" style="color:var(--accent)">${IC.check}</span>`:''}</button>`).join('')}</div>`:'';
}
let locT=0;
function locSearch(q){
  clearTimeout(locT);const res=$('#locRes');q=(q||'').trim();
  if(q.length<2){U.locRes=[loc()];res.innerHTML=locRows(U.locRes);return}
  res.innerHTML='<p class="hint" style="margin:6px 4px">Searching…</p>';
  locT=setTimeout(async()=>{try{U.locRes=await searchCity(q);if($('#locIn')&&$('#locIn').value.trim()===q)res.innerHTML=U.locRes.length?locRows(U.locRes):`<p class="hint" style="margin:6px 4px">No city called “${esc(q)}”. Check the spelling.</p>`}
    catch(e){res.innerHTML='<p class="hint" style="margin:6px 4px">Can’t search right now. Check your internet connection.</p>'}},350);
}
function locSheet(){
  U.locRes=[loc()];
  openSheet(`<div class="frm srch"><div class="sh-h"><label class="sr-only" for="locIn">Search city</label><input class="in" id="locIn" type="search" placeholder="Search a city, e.g. Malang" autocomplete="off"><button type="button" class="ib" data-act="closeSheet" aria-label="Close">${IC.x}</button></div>
    <button class="btn" data-act="geoLoc" style="align-self:flex-start">📍 Use my current location</button>
    <div id="locRes" class="qres">${locRows(U.locRes)}</div></div>`,'#locIn');
}
function authSheet(mode){
  if(mode==='password'){openSheet(`<div class="frm"><div class="sh-h"><h2>Change password</h2><button type="button" class="ib" data-act="closeSheet" aria-label="Close">${IC.x}</button></div><p class="hint" style="margin:0">We'll email a link to <b>${esc(D.auth.email)}</b>. Open it to set a new password.</p><button class="btn primary big-b" data-act="pwReset">Send reset link</button></div>`);return}
  const up=mode==='signup';
  openSheet(`<form class="frm auth" data-form="auth" data-mode="${mode}" novalidate>
    <div class="sh-h"><h2>${up?'Create account':'Sign in'}</h2><button type="button" class="ib" data-act="closeSheet" aria-label="Close">${IC.x}</button></div>
    <label class="fl" for="aEmail">Email<input class="in" id="aEmail" name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com" required></label>
    <label class="fl" for="aPass">Password<input class="in" id="aPass" name="password" type="password" autocomplete="${up?'new-password':'current-password'}" placeholder="${up?'At least 6 characters':''}" required></label>
    ${up?`<label class="fl" for="aPass2">Confirm password<input class="in" id="aPass2" name="password2" type="password" autocomplete="new-password" required></label>`:''}
    <p class="warn" id="aErr" hidden style="margin:0"></p>
    <button class="btn primary big-b" type="submit">${up?'Create account':'Sign in'}</button>
    <div class="auth-f">${up?`Already have an account? <button type="button" class="lnk" data-act="authMode" data-v="signin">Sign in</button>`:`<button type="button" class="lnk" data-act="forgot">Forgot password?</button><span>New here? <button type="button" class="lnk" data-act="authMode" data-v="signup">Create account</button></span>`}</div>
  </form>`,'#aEmail');
}
// Read-only details of an event (like Google Calendar); Edit opens the form.
function notesHTML(t){
  if(!t)return'';const lines=esc(t).split('\n');let out='',ul=false;
  const link=x=>x.replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>');
  for(const l of lines){const m=l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    if(m){if(!ul){out+='<ul>';ul=true}out+=`<li>${link(m[1])}</li>`}else{if(ul){out+='</ul>';ul=false}out+=l.trim()?`<p>${link(l)}</p>`:''}}
  return out+(ul?'</ul>':'');
}
function eventView(e,occ){
  const k0=occ||e.date,d0=parse(k0),cy=new Date().getFullYear();
  const dl=d=>fmt(d,{weekday:'long',month:'long',day:'numeric',...(d.getFullYear()!==cy?{year:'numeric'}:{})});
  const ds=d=>fmt(d,{weekday:'short',month:'short',day:'numeric',...(d.getFullYear()!==cy?{year:'numeric'}:{})});
  let when,dur;
  if(e.allDay){
    const n=e.end&&e.end>e.date?dayNum(e.end)-dayNum(e.date):0;
    when=n?`${ds(d0)} – ${ds(addDays(d0,n))}`:dl(d0);dur=`All day${n?` · ${plural(n+1,'day')}`:''}`;
  }else{
    const n=spanOf(e);
    when=n?`${ds(d0)}, ${timeLabel(e.start)} – ${ds(addDays(d0,n))}, ${timeLabel(e.finish)}`:`${dl(d0)}<br>${timeLabel(e.start)} – ${timeLabel(e.finish)}`;
    dur=durWords(Math.max(0,evDur(e)));
  }
  const rl=repeatLabel(e),c=cat(e.cat),w=wx(k0);
  openSheet(`<div class="evv" style="--c:${c.color}">
    <div class="evv-bar"><button class="ib" data-act="editEventForm" data-id="${e.id}" data-occ="${occ}" aria-label="Edit" title="Edit">${IC.edit}</button><button class="ib" data-act="dupEvent" data-id="${e.id}" aria-label="Duplicate" title="Duplicate">${IC.copy}</button><button class="ib" data-act="delEvent" data-id="${e.id}" data-occ="${occ}" aria-label="Delete" title="Delete">${IC.trash}</button><button class="ib" data-act="closeSheet" aria-label="Close" title="Close">${IC.x}</button></div>
    <div class="evv-row evv-t"><i class="evv-sq" style="background:${fil(e)}"></i><div><h2>${esc(e.title)}</h2><p>${when}</p></div></div>
    <div class="evv-row"><span class="evv-i">${IC.clock}</span><div><p><b>${dur}</b></p>${rl?`<p class="mut">${esc(rl)}</p>`:''}</div></div>
    <div class="evv-row"><span class="evv-i">${IC.tag}</span><div><p><i class="dotc" style="--c:${c.color};display:inline-block;width:10px;height:10px;margin:0 6px 0 0"></i>${esc(c.name)}${e.color?` <span class="mut">· own colour ${e.color.toUpperCase()}</span>`:''}</p></div></div>
    ${w?`<div class="evv-row"><span class="evv-i wx-i">${w.i}</span><div><p><span class="lo">${w.mn}°</span> – <span class="hi">${w.mx}°</span>${w.p!=null?` · ☔ ${w.p}%`:''} <span class="mut">· ${esc(loc().name)}</span></p></div></div>`:''}
    ${e.notes?`<div class="evv-row"><span class="evv-i">${IC.notes}</span><div class="evv-n">${notesHTML(e.notes)}</div></div>`:''}
  </div>`);
}
function archivedSheet(){
  const list=D.cats.filter(c=>c.archived);
  openSheet(`<div class="frm">${sheetHead('Archived categories')}<div class="card">${list.length?list.map(c=>`<div class="sr"><span class="dotc" style="--c:${c.color}"></span><span class="sr-m"><b>${esc(c.name)}</b><small>${plural(D.events.filter(e=>e.cat===c.id).length,'event')} · ${plural(D.tasks.filter(t=>t.cat===c.id).length,'task')}</small></span><button class="btn" data-act="archCat" data-id="${c.id}">Restore</button></div>`).join(''):'<div class="empty">No archived categories.</div>'}</div></div>`);
}
function pickerHTML(st,sel,o){
  const t=TODAY(),p=o.pre;
  if(st.ym){
    const y0=st.y-4;
    return `<div class="jp"><div class="jp-h"><button class="ib" data-act="${p}YP" data-v="-12" data-keep aria-label="Earlier years">${IC.prev}</button><b class="num">${y0} – ${y0+11}</b><button class="ib" data-act="${p}YP" data-v="12" data-keep aria-label="Later years">${IC.next}</button></div>
      <div class="jp-ms jp-ys">${Array.from({length:12},(_,i)=>y0+i).map(y=>`<button class="${y===st.y?'on':''} ${y===new Date().getFullYear()?'thisyr':''}" data-act="${p}YS" data-v="${y}" data-keep>${y}</button>`).join('')}</div></div>`;
  }
  if(o.compact&&st.mm)return `<div class="jp"><div class="jp-h"><button class="ib" data-act="${p}Y" data-v="-1" data-keep aria-label="Previous year">${IC.prev}</button><button class="jp-yb num" data-act="${p}Yr" data-keep aria-label="Choose year">${st.y}${IC.caret}</button><button class="ib" data-act="${p}Y" data-v="1" data-keep aria-label="Next year">${IC.next}</button></div>
    <div class="jp-ms jp-ys">${Array.from({length:12},(_,i)=>`<button class="${i===st.m?'on':''}" data-act="${p}M" data-v="${i}" data-keep>${fmt(new Date(2000,i,1),{month:'short'})}</button>`).join('')}</div></div>`;
  const first=new Date(st.y,st.m,1),off=(first.getDay()-D.settings.weekStart+7)%7,dim=new Date(st.y,st.m+1,0).getDate();
  let g=dows().map(i=>`<span class="dw ${i%6===0?'we':''}">${DOW[i][0]}</span>`).join('')+'<span></span>'.repeat(off);
  for(let d=1;d<=dim;d++){const dt=new Date(st.y,st.m,d),k=key(dt);g+=`<button class="jd ${isWE(dt)?'we':''} ${k===t?'today':''} ${k===sel?'cur':''} ${o.dots&&eventsOn(k).length?'has':''}" data-act="${o.day}" data-k="${k}">${d}</button>`}
  if(o.compact)return `<div class="jp"><div class="jp-h"><button class="ib" data-act="${p}Mo" data-v="-1" data-keep aria-label="Previous month">${IC.prev}</button><button class="jp-yb" data-act="${p}Mm" data-keep aria-label="Choose month and year">${fmt(first,{month:'long',year:'numeric'})}${IC.caret}</button><button class="ib" data-act="${p}Mo" data-v="1" data-keep aria-label="Next month">${IC.next}</button></div>
    <div class="jp-g">${g}</div>${o.foot||''}</div>`;
  return `<div class="jp"><div class="jp-h"><button class="ib" data-act="${p}Y" data-v="-1" data-keep aria-label="Previous year">${IC.prev}</button><button class="jp-yb num" data-act="${p}Yr" data-keep aria-label="Choose year">${st.y}${IC.caret}</button><button class="ib" data-act="${p}Y" data-v="1" data-keep aria-label="Next year">${IC.next}</button>${o.head||''}</div>
    <div class="jp-ms">${Array.from({length:12},(_,i)=>`<button class="${i===st.m?'on':''}" data-act="${p}M" data-v="${i}" data-keep>${fmt(new Date(2000,i,1),{month:'short'})}</button>`).join('')}</div>
    <div class="jp-g">${g}</div>${o.foot||''}</div>`;
}
const jumpHTML=()=>pickerHTML(U.jp,U.cur,{pre:'jp',day:'jump',dots:true,head:'<button class="pill-btn" data-act="today">Today</button>'});
const dpHTML=()=>pickerHTML(U.dp,$('#'+U.dp.f)?.value||'',{pre:'dp',day:'dpDay',compact:true,foot:`<div class="dp-f"><button class="btn" data-act="dpDay" data-k="${TODAY()}">Today</button>${U.dp.opt?'<button class="btn" data-act="dpDay" data-k="">Clear</button>':''}</div>`});

function nextOcc(e){
  const t=TODAY();if((e.repeat||'none')==='none')return e.date;
  let d=parse(e.date>t?e.date:t);
  for(let i=0;i<800;i++){const k=key(d);if(occurs(e,k))return k;d=addDays(d,1)}
  return e.date;
}
function hl(text,q){
  const s=esc(text),qq=esc(q);if(!qq)return s;
  const re=new RegExp(qq.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');
  return s.replace(re,m=>`<mark>${m}</mark>`);
}
function searchRes(raw){
  const q=raw.trim().toLowerCase(),t=TODAY();
  if(!q)return '<p class="hint" style="margin:6px 4px">Search event and task titles and notes.</p>';
  const evs=D.events.filter(e=>!arch(e.cat)&&(e.title+' '+(e.notes||'')).toLowerCase().includes(q)).map(e=>({e,k:nextOcc(e)}))
    .sort((a,b)=>((a.k<t)-(b.k<t))||(a.k<t?b.k.localeCompare(a.k):a.k.localeCompare(b.k))).slice(0,40);
  const tks=D.tasks.filter(x=>!arch(x.cat)&&(x.title+' '+(x.notes||'')).toLowerCase().includes(q)).sort((a,b)=>a.done-b.done||(a.due||'9').localeCompare(b.due||'9')).slice(0,40);
  if(!evs.length&&!tks.length)return `<p class="hint" style="margin:6px 4px">Nothing found for “${esc(raw.trim())}”.</p>`;
  const ev=evs.map(({e,k})=>{const rl=repeatLabel(e);return `<button class="sres" style="--c:${col(e)};--f:${fil(e)}" data-act="openAt" data-k="${k}"><span class="sres-d ${k<t?'past':''}"><b>${parse(k).getDate()}</b><small>${fmt(parse(k),{month:'short'})}${parse(k).getFullYear()!==new Date().getFullYear()?` ${parse(k).getFullYear()}`:''}</small></span><span class="se-n"><b>${hl(e.title,raw.trim())}</b><small>${e.allDay?'All day':`${timeLabel(e.start)}–${timeLabel(e.finish)}`}${rl?` · ${rl}`:''}</small></span></button>`}).join('');
  return (evs.length?`<p class="sect-h">Events<span class="num" style="margin-left:6px">${evs.length}</span></p><div class="card">${ev}</div>`:'')+
    (tks.length?`<p class="sect-h">Tasks<span class="num" style="margin-left:6px">${tks.length}</span></p><div class="card">${tks.map(x=>taskRow(x,'search')).join('')}</div>`:'');
}
function searchSheet(){
  openSheet(`<div class="frm srch"><div class="sh-h"><label class="sr-only" for="qIn">Search</label><input class="in" id="qIn" type="search" placeholder="Search events and tasks" autocomplete="off" enterkeyhint="search"><button type="button" class="ib" data-act="closeSheet" aria-label="Close">${IC.x}</button></div><div id="qRes" class="qres">${searchRes('')}</div></div>`);
  $('#qIn').focus();
  U.refresh=()=>{const q=$('#qIn');if(q)$('#qRes').innerHTML=searchRes(q.value)};
}

/* ---------- toast ---------- */
let tT=0;
function toast(msg,undo){
  const r=$('#toastRoot');
  r.innerHTML=`<div class="toast"><span>${esc(msg)}</span>${undo?'<button data-act="undo">Undo</button>':''}</div>`;
  U.undo=undo||null;clearTimeout(tT);
  tT=setTimeout(()=>{r.innerHTML='';U.undo=null},undo?5000:2400);
}

/* ---------- render ---------- */
const HOST_THEME=document.documentElement.getAttribute('data-theme');
function applyTheme(){
  const t=D.settings.theme,r=document.documentElement;
  if(t==='system'){HOST_THEME?r.setAttribute('data-theme',HOST_THEME):r.removeAttribute('data-theme')}
  else r.setAttribute('data-theme',t);
}
function sideHTML(){
  const w=U.sec==='tasks'?'tf':'cf';
  if(!U.sm||U.smCur!==U.cur){const c=parse(U.cur);U.sm={y:c.getFullYear(),m:c.getMonth()};U.smCur=U.cur}
  const{y,m}=U.sm,t=TODAY(),first=new Date(y,m,1),off=(first.getDay()-D.settings.weekStart+7)%7,dim=new Date(y,m+1,0).getDate();
  const c=parse(U.cur);let a='',b='';
  if(U.sec==='calendar'){if(U.cv==='month'){a=key(new Date(c.getFullYear(),c.getMonth(),1));b=key(new Date(c.getFullYear(),c.getMonth()+1,0))}
    else if(U.cv==='week'){const s=wkStart(c);a=key(s);b=key(addDays(s,6))}else if(U.cv==='3day'){a=U.cur;b=key(addDays(c,2))}else if(U.cv==='day'){a=b=U.cur}}
  let g=dows().map(i=>`<span class="dw ${i%6===0?'we':''}">${DOW[i][0]}</span>`).join('')+'<span></span>'.repeat(off);
  for(let d=1;d<=dim;d++){const dt=new Date(y,m,d),k=key(dt);g+=`<button class="jd ${isWE(dt)?'we':''} ${k===t?'today':''} ${a&&k>=a&&k<=b?'rng':''} ${eventsOn(k).length?'has':''}" data-act="sideDay" data-k="${k}">${d}</button>`}
  const tk=tasksOn(t),C=k=>U.sideC.has(k);
  const head=(k,label,extra='')=>`<div class="ss-h"><button class="ss-t" data-act="sideSec" data-v="${k}" aria-expanded="${!C(k)}"><span class="chv">${IC.caret}</span>${label}</button>${C(k)?'':extra}</div>`;
  return `<section class="ss ${C('mini')?'col':''}">${head('mini',fmt(first,{month:'long',year:'numeric'}),`<button class="ib" data-act="smNav" data-v="-1" aria-label="Previous month">${IC.prev}</button><button class="ib" data-act="smNav" data-v="1" aria-label="Next month">${IC.next}</button>`)}${C('mini')?'':`<div class="jp-g">${g}</div>`}</section>
    <section class="ss ${C('cats')?'col':''}">${head('cats',U.sec==='tasks'?'Task categories':'Calendar categories')}${C('cats')?'':`<div class="scats">${catMenuHTML(w)}</div>`}</section>
    ${U.sec==='calendar'?`<section class="ss ${C('tasks')?'col':''}">${head('tasks',`Tasks today<span class="num ss-n">${tk.filter(x=>!x.done).length}</span>`)}${C('tasks')?'':tk.length?`<div class="card ag-l">${tk.map(x=>taskRow(x,'cal')).join('')}</div>`:'<p class="hint" style="margin:0 4px">Nothing due today.</p>'}</section>`:''}`;
}
function renderSide(){
  const sd=$('#side'),on=innerWidth>=1100&&U.sec!=='settings'&&U.sideOn;
  sd.hidden=!on;sd.innerHTML=on?sideHTML():'';
}
function renderHeader(){
  $('#tbar').innerHTML=(U.sec!=='settings'?`<button class="hb side-tg ${U.sideOn?'on':''}" data-act="sideToggle" aria-label="${U.sideOn?'Hide':'Show'} sidebar" aria-pressed="${U.sideOn}" title="${U.sideOn?'Hide':'Show'} sidebar">${IC.panel}</button>`:'')+(U.sec==='calendar'?calToolbar():U.sec==='tasks'?taskToolbar():`${modeBtn()}<h1 class="ttl">Settings</h1>`);
  const b=$('#syncBtn');b.title=`Sync now · synced ${ago(D.sync.last)}`;b.querySelector('.dot')?.remove();
  if(D.sync.pending)b.insertAdjacentHTML('beforeend',`<span class="dot num">${D.sync.pending>99?'99+':D.sync.pending}</span>`);
  b.setAttribute('aria-label',D.sync.pending?`Sync now, ${plural(D.sync.pending,'change')} waiting`:'Sync now');
  document.querySelectorAll('.hnav [data-act=sec],.tab').forEach(x=>x.classList.toggle('on',x.dataset.v===U.sec));
  $('#setBtn').classList.toggle('on',U.sec==='settings');
}
function render(){
  const prev=$('#tgs')?.scrollTop;
  $('#view').innerHTML=U.sec==='calendar'?viewCalendar():U.sec==='tasks'?viewTasks():viewSettings();
  renderHeader();renderSide();
  const mg=$('.mg-cells');
  if(mg)mg.style.gridTemplateRows=`repeat(${mg.children.length/7},minmax(0,1fr))`;
  if(U.swipe){const b=$('#view').lastElementChild;if(b)b.classList.add('swipe-in');U.swipe=0}
  const g=$('#tgs');
  if(g)g.scrollTop=prev??(6*H-8);
  if(U.sec==='calendar'&&U.cv==='schedule'&&U.schJump){
    U.schJump=false;const v=$('#view'),r=[...document.querySelectorAll('.sd[data-k]')].find(x=>x.dataset.k>=U.cur);
    v.scrollTop=r?r.getBoundingClientRect().top-v.getBoundingClientRect().top+v.scrollTop-34:0;
  }
  save();
}

/* ---------- actions ---------- */
function step(n){
  const c=parse(U.cur);let d;
  switch(U.cv){
    case'year':d=new Date(c.getFullYear()+n,c.getMonth(),1);break;
    case'month':d=addMonths(c,n);break;
    case'week':d=addDays(c,7*n);break;
    case'3day':d=addDays(c,3*n);break;
    case'day':d=addDays(c,n);break;
    default:d=addDays(c,30*n);
  }
  U.cur=key(d);
  if(U.cv==='month'){const t=new Date();U.sel=d.getMonth()===t.getMonth()&&d.getFullYear()===t.getFullYear()?TODAY():key(new Date(d.getFullYear(),d.getMonth(),1));U.cur=U.sel}
  render();
}
const A={
  sec:el=>{let v=el.dataset.v;if(v==='settings'){if(U.sec==='settings')v=U.back;else U.back=U.sec}else U.back=v;U.sec=v;render();$('#view').scrollTop=0},
  mode:()=>{U.sec=U.sec==='settings'?U.back:(U.sec==='tasks'?'calendar':'tasks');U.back=U.sec;render();$('#view').scrollTop=0},
  menuTv:el=>openMenu(el,[['list','List'],['matrix','Eisenhower matrix']].map(([k,l])=>`<button class="mi" role="menuitemradio" aria-checked="${U.tv===k}" data-act="tv" data-v="${k}">${l}${U.tv===k?MK:''}</button>`).join('')),
  cv:el=>{U.cv=el.dataset.v;if(U.cv==='month')U.sel=U.cur;render()},
  nav:el=>step(Number(el.dataset.v)),
  today:()=>{U.cur=U.sel=TODAY();U.sch=null;render()},
  filter:el=>{
    const w=el.dataset.w,v=el.dataset.v,h=U.hide[w];
    if(v==='all'){if(activeCats().every(c=>!h.has(c.id)))activeCats().forEach(c=>h.add(c.id));else h.clear()}
    else h.has(v)?h.delete(v):h.add(v);
    render();if(MENU)MENU.m.innerHTML=catMenuHTML(w);
  },
  filterOnly:el=>{const w=el.dataset.w,h=U.hide[w];h.clear();activeCats().forEach(c=>{if(c.id!==el.dataset.v)h.add(c.id)});render();if(MENU)MENU.m.innerHTML=catMenuHTML(w)},
  pickDay:el=>{U.sel=el.dataset.k;render();daySheet(el.dataset.k)},
  openDay:el=>{U.cur=U.sel=el.dataset.k;U.cv='day';closeSheet();render()},
  openMonth:el=>{U.cur=U.sel=key(new Date(+el.dataset.y,+el.dataset.m,1));U.cv='month';render()},
  slot:(el,ev)=>{
    const r=el.getBoundingClientRect();
    const m=Math.max(0,Math.min(23*60+30,Math.floor((ev.clientY-r.top)/(H/2))*30));
    eventSheet(null,{date:el.dataset.k,start:hm(m)});
  },
  newEvent:el=>eventSheet(null,{date:el.dataset.k||(U.cv==='month'?U.sel:U.cur)}),
  editEvent:el=>{const e=D.events.find(x=>x.id===el.dataset.id);const occ=el.dataset.occ||el.closest('[data-k]')?.dataset.k;if(e)eventView(e,e.repeat!=='none'&&occ&&occurs(e,occ)?occ:'')},
  editEventForm:el=>{const e=D.events.find(x=>x.id===el.dataset.id);if(e)eventSheet(e,{occ:el.dataset.occ||''})},
  dupEvent:el=>{const e=D.events.find(x=>x.id===el.dataset.id);if(e)eventSheet(null,{copy:JSON.parse(JSON.stringify(e))})},
  delEvent:el=>{
    const i=D.events.findIndex(x=>x.id===el.dataset.id);if(i<0)return;
    const e=D.events[i],occ=el.dataset.occ,snap=JSON.stringify(D.events);
    const undo=()=>{D.events=JSON.parse(snap);changed();render()};
    const all=()=>{D.events.splice(D.events.indexOf(e),1);changed();render();toast(`Deleted “${e.title}”`,undo)};
    if(occ&&e.repeat!=='none'){askScope('Delete event',()=>{e.ex=[...(e.ex||[]),occ];changed();render();toast(`Deleted this “${e.title}” only`,undo)},all,null,()=>{
      if(occ===e.date){all();return}
      splitAt(e,occ);changed();render();toast(`Deleted “${e.title}” from ${fmt(parse(occ),{month:'short',day:'numeric'})} on`,undo)});return}
    closeSheet();all();
  },
  colorMenu:el=>openMenu(el,colorHTML(el.dataset.f),'cmenu'),
  pickColor:el=>setColor(el.dataset.f,el.dataset.v),
  pickHex:el=>{let v=($('#hexIn').value||'').trim();if(/^[0-9a-f]{6}$/i.test(v))v='#'+v;if(/^#[0-9a-f]{3}$/i.test(v))v='#'+v.slice(1).split('').map(x=>x+x).join('');
    if(!/^#[0-9a-f]{6}$/i.test(v)){toast('Use a colour code like #616161');return}setColor(el.dataset.f,v.toLowerCase())},
  closeSheet:()=>{const c=U.scope&&U.scope.onCancel;U.scope=null;closeSheet();c&&c()},
  scopeThis:()=>{const f=U.scope&&U.scope.onThis;U.scope=null;closeSheet();f&&f()},
  scopeFollow:()=>{const f=U.scope&&U.scope.onFollow;U.scope=null;closeSheet();f&&f()},
  scopeAll:()=>{const f=U.scope&&U.scope.onAll;U.scope=null;closeSheet();f&&f()},
  scopeCancel:()=>{const c=U.scope&&U.scope.onCancel;U.scope=null;closeSheet();c&&c()},
  menuView:el=>openMenu(el,CV.map(([k,l])=>`<button class="mi" role="menuitemradio" aria-checked="${U.cv===k}" data-act="cv" data-v="${k}">${l}${U.cv===k?MK:''}</button>`).join('')+
    (/week|3day|day/.test(U.cv)?`<div class="msep"></div><div class="mzoom"><span>Zoom</span><button class="ib" data-act="zoom" data-v="-1" data-keep aria-label="Zoom out">−</button><b id="zv" class="num">${Math.round(H/44*100)}%</b><button class="ib" data-act="zoom" data-v="1" data-keep aria-label="Zoom in">+</button></div><p class="mhint" style="padding-top:0">Or pinch the time grid.</p>`:'')),
  zoom:el=>setZoom(H*(Number(el.dataset.v)>0?1.25:0.8)),
  adToggle:()=>{U.exp.has('ad')?U.exp.delete('ad'):U.exp.add('ad');render()},
  expDay:el=>{const k=el.dataset.k;U.exp.has(k)?U.exp.delete(k):U.exp.add(k);if(U.refresh)U.refresh();render()},
  menuCat:el=>openMenu(el,catMenuHTML(el.dataset.w)),
  sideToggle:()=>{U.sideOn=!U.sideOn;render()},
  sideSec:el=>{const k=el.dataset.v;U.sideC.has(k)?U.sideC.delete(k):U.sideC.add(k);save();renderSide()},
  sideDay:el=>{U.cur=U.sel=el.dataset.k;if(U.sec!=='calendar')U.sec=U.back='calendar';if(U.cv==='year'||U.cv==='schedule')U.cv='day';U.sch=null;render()},
  smNav:el=>{const d=new Date(U.sm.y,U.sm.m+Number(el.dataset.v),1);U.sm={y:d.getFullYear(),m:d.getMonth()};$('#side').innerHTML=sideHTML()},
  menuJump:el=>{const c=parse(U.cur);U.jp={y:c.getFullYear(),m:c.getMonth(),ym:U.cv==='year'};openMenu(el,jumpHTML())},
  ...(()=>{const o={};for(const[p,st,h]of[['jp',()=>U.jp,()=>jumpHTML()],['dp',()=>U.dp,()=>dpHTML()]]){
    o[p+'Y']=el=>{st().y+=Number(el.dataset.v);(MENU.m.innerHTML=h(),placeMenu())};
    o[p+'M']=el=>{st().m=Number(el.dataset.v);st().mm=false;(MENU.m.innerHTML=h(),placeMenu())};
    o[p+'Mo']=el=>{const d=new Date(st().y,st().m+Number(el.dataset.v),1);st().y=d.getFullYear();st().m=d.getMonth();(MENU.m.innerHTML=h(),placeMenu())};
    o[p+'Mm']=()=>{st().mm=true;(MENU.m.innerHTML=h(),placeMenu())};
    o[p+'Yr']=()=>{st().ym=true;(MENU.m.innerHTML=h(),placeMenu())};
    o[p+'YP']=el=>{st().y+=Number(el.dataset.v);(MENU.m.innerHTML=h(),placeMenu())};
    o[p+'YS']=el=>{st().y=Number(el.dataset.v);st().ym=false;st().mm=true;(MENU.m.innerHTML=h(),placeMenu())};
  }return o})(),
  datePick:el=>{const f=el.dataset.f,v=$('#'+f).value||($('#fDate')||{}).value||TODAY(),d=parse(v);U.dp={f,y:d.getFullYear(),m:d.getMonth(),ym:false,opt:!!el.dataset.opt};openMenu(el,dpHTML())},
  dpDay:el=>{setDateField(U.dp.f,el.dataset.k)},
  timeMenu:el=>{if(MENU&&MENU.btn===el)return;openMenu(el,tmHTML(el.id),'tmenu');const on=MENU.m.querySelector('.tmi.on')||MENU.m.querySelector(`.tmi[data-v^="${(normT(el.value)||'09:00').slice(0,2)}"]`);if(on)MENU.m.scrollTop=on.offsetTop-MENU.m.clientHeight/2+16},
  pickTime:el=>{const f=el.dataset.f;if(f[0]==='t'){$('#'+f).value=el.dataset.v;$('#'+f).dataset.prev=el.dataset.v;checkTaskDates()}else setTime(f,el.dataset.v,f==='fFinish'?el.dataset.nd==='1':undefined)},
  typeTime:el=>{const i=$('#'+el.dataset.f);closeMenu();i.removeAttribute('readonly');i.focus();i.select()},
  jump:el=>{U.cur=U.sel=el.dataset.k;if(U.cv==='year')U.cv='month';render()},
  showArchived:()=>archivedSheet(),
  pwReset:async()=>{closeSheet();try{await FB.resetPassword(D.auth.email);toast(`Reset link sent to ${D.auth.email}`)}catch(e){toast(e.message)}},
  locSheet:()=>locSheet(),
  setLoc:el=>{const c=U.locRes&&U.locRes[+el.dataset.i];if(!c)return;D.settings.loc={name:c.name,region:c.region,lat:c.lat,lon:c.lon};D.wxc=null;changed();closeSheet();render();toast(`Weather location: ${c.name}`);refreshWeather(true)},
  geoLoc:()=>{if(!navigator.geolocation){toast('Location is not available on this device');return}
    navigator.geolocation.getCurrentPosition(p=>{const c={name:'Current location',region:'',lat:Math.round(p.coords.latitude*1e4)/1e4,lon:Math.round(p.coords.longitude*1e4)/1e4};U.locRes=[c];A.setLoc({dataset:{i:'0'}})},
      ()=>toast('Location permission was denied'),{timeout:10000})},
  holT:el=>{const h=D.settings.hol=D.settings.hol||{jp:true,id:false,isl:false};h[el.dataset.v]=!h[el.dataset.v];save();render();if(MENU)MENU.m.innerHTML=catMenuHTML(el.dataset.w)},
  search:()=>searchSheet(),
  openAt:el=>{U.sec='calendar';U.cur=U.sel=el.dataset.k;if(U.cv==='year')U.cv='month';closeSheet();render();$('#view').scrollTop=0},
  archCat:el=>{
    const c=D.cats.find(x=>x.id===el.dataset.id);if(!c)return;
    if(!c.archived&&activeCats().length<2){toast('Keep at least one active category');return}
    c.archived=!c.archived;
    changed();closeSheet();render();
    toast(c.archived?`Archived ${c.name} · its events and tasks are hidden`:`Restored ${c.name}`,()=>{c.archived=!c.archived;changed();render()});
  },
  tv:el=>{U.tv=el.dataset.v;render()},
  menuSort:el=>openMenu(el,`<p class="mhint" style="padding-top:6px">Sort by</p>`+SORTS.map(([k,l])=>`<button class="mi" role="menuitemradio" aria-checked="${U.ts===k}" data-act="sortBy" data-v="${k}">${l}${U.ts===k?MK:''}</button>`).join('')),
  sortBy:el=>{U.ts=el.dataset.v;render()},
  newTask:el=>taskSheet(null,{q:el.dataset.q,plan:el.dataset.k}),
  newMenu:el=>{const k=U.cv==='month'?U.sel:U.cur;openMenu(el,`<button class="mi" data-act="newEvent" data-k="${k}">${IC.ev}Event</button><button class="mi" data-act="newTask" data-k="${k}">${IC.task}Task</button>`)},
  editTask:el=>{const t=D.tasks.find(x=>x.id===el.dataset.id.split('@')[0]);if(t)taskSheet(t,{occ:el.dataset.id.split('@')[1]||''})},
  toggleTask:el=>{
    const [sid,vk]=el.dataset.id.split('@'),t=D.tasks.find(x=>x.id===sid);if(!t)return;
    if(vk||(!t.done&&tRep(t))){
      // complete one occurrence of a repeating task
      const snap=JSON.stringify(D.tasks),k=vk||when(t),copy={...shiftTask({...t},k),id:uid(),repeat:'none',days:[],interval:1,mode:'',endType:'never',until:'',count:0,ex:[],r0:'',done:true,doneAt:Date.now()};
      D.tasks.push(copy);
      if(vk)t.ex=[...(t.ex||[]),vk];
      else{const n=nextTaskOcc(t,k);if(n){t.r0=t.r0||k;shiftTask(t,n)}else{D.tasks.pop();t.done=true;t.doneAt=Date.now()}}
      changed();render();U.refresh&&U.refresh();
      toast(`Done: ${t.title}${!vk&&!t.done?` · next ${fmt(parse(when(t)),{weekday:'short',month:'short',day:'numeric'})}`:''}`,()=>{D.tasks=JSON.parse(snap);changed();render()});
      return;
    }
    t.done=!t.done;t.doneAt=t.done?Date.now():null;changed();render();
    U.refresh&&U.refresh();
    if(t.done)toast(`Done: ${t.title}`,()=>{t.done=false;t.doneAt=null;changed();render()});
  },
  delTask:el=>{
    const i=D.tasks.findIndex(x=>x.id===el.dataset.id);if(i<0)return;
    const [t]=D.tasks.splice(i,1);changed();closeSheet();render();
    toast(`Deleted “${t.title}”`,()=>{D.tasks.splice(i,0,t);changed();render()});
  },
  toggleTaskForm:el=>{closeSheet();A.toggleTask(el)},
  setDue:el=>{$('#tDue').value=el.dataset.v},
  showDone:()=>{U.showDone=!U.showDone;render()},
  sync:()=>{if(!FB.configured){toast('Sync is not set up yet. Fill in firebase-config.js (see PANDUAN.md).');return}if(!D.auth){authSheet('signin');toast('Sign in to sync');return}doSync(false)},
  rmDevice:async el=>{
    const d=D.devices.find(x=>x.id===el.dataset.id);if(!d||!D.auth)return;
    try{await (await FB.backend(D.auth.uid)).removeDevice(d.id);D.devices=D.devices.filter(x=>x!==d);save();render();toast(`Removed ${d.name}. It stops syncing after you sign out there.`)}
    catch(e){toast('Can’t remove it right now. Check your internet connection.')}
  },
  newCat:()=>catSheet(null),
  editCat:el=>{const c=D.cats.find(x=>x.id===el.dataset.id);if(c)catSheet(c)},
  delCat:el=>{
    const id=el.dataset.id,i=D.cats.findIndex(c=>c.id===id);if(i<0)return;
    if(!activeCats().some(c=>c.id!==id)){toast('Keep at least one active category');return}
    const snap=JSON.stringify({cats:D.cats,events:D.events,tasks:D.tasks});
    const [c]=D.cats.splice(i,1),to=firstCat();
    D.events.forEach(e=>{if(e.cat===id)e.cat=to});D.tasks.forEach(t=>{if(t.cat===id)t.cat=to});
    U.hide.cf.delete(id);U.hide.tf.delete(id);
    changed();closeSheet();render();
    toast(`Deleted ${c.name}`,()=>{Object.assign(D,JSON.parse(snap));changed();render()});
  },
  pref:el=>{
    const k=el.dataset.k,v=el.dataset.v;
    D.settings[k]=(k==='weekStart'||k==='clock'||k==='hijriAdj')?Number(v):k==='weather'?v==='true':v;
    if(k==='hijriAdj')Object.keys(HOL_C).forEach(y=>delete HOL_C[y]);
    if(k==='theme')applyTheme();
    changed();render();
  },
  backup:()=>{
    const data={app:'falapps-calendar',version:1,exported:new Date().toISOString(),cats:D.cats,events:D.events,tasks:D.tasks,settings:D.settings};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=`calendar-backup-${TODAY()}.json`;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),4000);D.sync.backup=Date.now();save();render();toast('Backup saved. Keep the file in Google Drive.');
  },
  restore:()=>$('#restoreFile').click(),
  signout:async()=>{
    if(D.auth&&navigator.onLine){try{await doSync(true)}catch(e){}}
    if(D.sync.pending&&!confirmSignout){confirmSignout=true;toast('Some changes are not synced yet. Tap Sign out again to sign out anyway.');setTimeout(()=>confirmSignout=false,6000);return}
    try{await FB.signOutUser()}catch(e){}
    const th=D.settings.theme;await clearState();D=fresh();D.settings.theme=th;U.hide.cf.clear();U.hide.tf.clear();save();render();toast('Signed out. This device no longer has your data.');
  },
  authSheet:el=>{if(!FB.configured){toast('Sync is not set up yet. Fill in firebase-config.js (see PANDUAN.md).');return}authSheet(el.dataset.v)},
  authMode:el=>authSheet(el.dataset.v),
  forgot:async()=>{const v=(($('#aEmail')||{}).value||'').trim();if(!/^\S+@\S+\.\S+$/.test(v)){toast('Type your email first');$('#aEmail')&&$('#aEmail').focus();return}try{await FB.resetPassword(v);toast(`If an account exists, a reset link was sent to ${v}`)}catch(e){toast(e.message)}},
  undo:()=>{const f=U.undo;U.undo=null;$('#toastRoot').innerHTML='';f&&f()}
};
/* hold (long-press) or right-click a category to edit it */
let holdT=0,holdXY=null,held=false;
const holdOpen=el=>{held=true;const c=D.cats.find(x=>x.id===el.dataset.hold);closeMenu();if(c)catSheet(c);try{navigator.vibrate&&navigator.vibrate(15)}catch(e){}};
document.addEventListener('pointerdown',ev=>{
  held=false;const el=ev.target.closest('[data-hold]');if(!el)return;
  holdXY=[ev.clientX,ev.clientY];clearTimeout(holdT);holdT=setTimeout(()=>holdOpen(el),500);
});
document.addEventListener('pointermove',ev=>{if(holdXY&&Math.hypot(ev.clientX-holdXY[0],ev.clientY-holdXY[1])>8){clearTimeout(holdT);holdXY=null}});
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,()=>{clearTimeout(holdT);holdXY=null}));
document.addEventListener('contextmenu',ev=>{const el=ev.target.closest('[data-hold]');if(!el)return;ev.preventDefault();clearTimeout(holdT);holdOpen(el);held=false});
document.addEventListener('click',ev=>{
  if(held){held=false;ev.preventDefault();return}
  const el=ev.target.closest('[data-act]');
  if(MENU&&!ev.target.closest('.menu')){const same=el===MENU.btn;closeMenu();if(same)return}
  if(!el)return;
  const inMenu=!!el.closest('.menu'),keep=el.hasAttribute('data-keep');
  const f=A[el.dataset.act];if(f){ev.preventDefault();f(el,ev)}
  if(MENU&&inMenu&&!keep)closeMenu();
});
let swp=null;
$('#view').addEventListener('touchstart',ev=>{if(U.sec!=='calendar'||ev.touches.length!==1||$('#sheetRoot').innerHTML||ev.target.closest('.tb,.chips'))return;const t=ev.touches[0];swp={x:t.clientX,y:t.clientY,t:Date.now()}},{passive:true});
$('#view').addEventListener('touchend',ev=>{
  if(!swp)return;const t=ev.changedTouches[0],dx=t.clientX-swp.x,dy=t.clientY-swp.y,dt=Date.now()-swp.t;swp=null;
  if(U.cv!=='schedule'&&Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5&&dt<800){closeMenu();U.swipe=dx<0?1:-1;step(dx<0?1:-1)}
},{passive:true});
let drag=null,dragT=0;
const kNum=n=>{const d=new Date(n*864e5);return `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`};
const fl=(a,b)=>Math.floor(a/b);
function absAt(x,y){
  const cols=[...document.querySelectorAll('.tg-body .tg-col')];if(!cols.length)return null;
  let c=cols.find(c=>{const r=c.getBoundingClientRect();return x>=r.left&&x<r.right});
  if(!c)c=x<cols[0].getBoundingClientRect().left?cols[0]:cols[cols.length-1];
  return dayNum(c.dataset.k)*1440+(y-c.getBoundingClientRect().top)/H*60;
}
function toParts(S,E){if(E%1440===0)E-=1;const d0=fl(S,1440),d1=fl(E,1440);return{k:kNum(d0),st:hm(S-d0*1440),fi:hm(E-d1*1440),sd:d1-d0}}
function drawGhosts(S,E,c,title){
  document.querySelectorAll('.eb.ghost').forEach(g=>g.remove());
  const body=$('.tg-body');if(!body)return;const br=body.getBoundingClientRect();
  body.querySelectorAll('.tg-col').forEach(col=>{
    const D0=dayNum(col.dataset.k)*1440,a=Math.max(S,D0),b=Math.min(E,D0+1440);if(b<=a)return;
    const cr=col.getBoundingClientRect(),g=document.createElement('div');g.className='eb ghost';g.style.setProperty('--c',c);
    Object.assign(g.style,{left:(cr.left-br.left+1)+'px',width:(cr.width-3)+'px',top:((a-D0)/60*H+1)+'px',height:Math.max(8,(b-a)/60*H-2)+'px'});
    g.innerHTML=`<span class="eb-i"><b>${esc(title)}</b><small>${timeLabel(hm(((S%1440)+1440)%1440))}–${timeLabel(hm(((E%1440)+1440)%1440||0))}</small></span>`;body.appendChild(g);
  });
}
function dragStart(el,x,y){
  if(el.dataset.tid){
    const t0=D.tasks.find(v=>v.id===el.dataset.tid.split('@')[0]),col=el.closest('.tg-col');if(!t0||!col)return;
    const t=el.dataset.tid.includes('@')?{...t0,id:el.dataset.tid}:t0;
    const S0=dayNum(col.dataset.k)*1440+toMin(taskTime(t));el.classList.add('lifted');held=true;swp=null;closeMenu();
    drag={task:t,e:{title:t.title},S0,S:S0,dur:30,grab:(absAt(x,y)??S0)-S0,segs:[el],c:el.style.getPropertyValue('--c'),x,y,iv:setInterval(dragAuto,16)};
    try{navigator.vibrate&&navigator.vibrate(12)}catch(err){}
    dragMove(x,y);return;
  }
  const col=el.closest('.tg-col'),e=D.events.find(v=>v.id===el.dataset.id);if(!col||!e)return;
  const occ=el.dataset.occ||col.dataset.k,S0=dayNum(occ)*1440+toMin(e.start),dur=Math.max(15,evDur(e)>0?evDur(e):60);
  const segs=[...document.querySelectorAll(`.eb[data-id="${e.id}"]`)].filter(b=>(b.dataset.occ||b.closest('.tg-col').dataset.k)===occ);
  segs.forEach(b=>b.classList.add('lifted'));held=true;swp=null;closeMenu();
  drag={e,occ,S0,S:S0,dur,grab:(absAt(x,y)??S0)-S0,segs,c:col.style.getPropertyValue('--c')||el.style.getPropertyValue('--c'),x,y,iv:setInterval(dragAuto,16)};
  try{navigator.vibrate&&navigator.vibrate(12)}catch(err){}
  dragMove(x,y);
}
function dragMove(x,y){
  if(!drag)return;drag.x=x;drag.y=y;const P=absAt(x,y);if(P==null)return;
  drag.S=Math.round((P-drag.grab)/15)*15;drawGhosts(drag.S,drag.S+drag.dur,drag.c,drag.e.title);
}
function dragAuto(){
  const s=$('#tgs');if(!drag||!s)return;const r=s.getBoundingClientRect();
  const d=drag.y<r.top+36?-8:drag.y>r.bottom-36?8:0;if(d){s.scrollTop+=d;dragMove(drag.x,drag.y)}
}
function applyTime(e,k0,k,st,fi,verb,sd=0){
  const dd=dayNum(k)-dayNum(k0);if(!dd&&st===e.start&&fi===e.finish&&sd===spanOf(e))return;
  const snap=JSON.stringify(D.events),undo=()=>{D.events=JSON.parse(snap);changed();render()};
  const ed=d=>sd?key(addDays(parse(d),sd)):'';
  const where=verb==='Resized'?`${timeLabel(st)}–${timeLabel(fi)}${sd?` (+${sd})`:''}`:[dd?fmt(parse(k),{weekday:'short',month:'short',day:'numeric'}):'',st?timeLabel(st):''].filter(Boolean).join(', ');
  const doAll=()=>{e.start=st;e.finish=fi;shiftSeries(e,dd);e.endDate=ed(e.date);changed();render();toast(`${verb}${e.repeat!=='none'?' all events':''} to ${where}`,undo)};
  if(e.repeat==='none'){doAll();return}
  askScope(verb==='Resized'?'Change duration':'Move event',()=>{
    e.ex=[...(e.ex||[]),k0];D.events.push({...JSON.parse(JSON.stringify(e)),id:uid(),date:k,start:st,finish:fi,end:'',endDate:ed(k),repeat:'none',days:[],interval:1,mode:'',endType:'never',until:'',count:0,ex:[]});
    changed();render();toast(`${verb} this event to ${where}`,undo);
  },doAll,()=>render(),()=>{
    if(k0===e.date){doAll();return}
    const n=splitAt(e,k0);n.start=st;n.finish=fi;shiftSeries(n,dd);n.endDate=ed(n.date);D.events.push(n);
    changed();render();toast(`${verb} this and following events to ${where}`,undo);
  });
}
const adCellAt=(x,y)=>{const el=document.elementFromPoint(x,y);return el&&el.closest('.tg-adc')};
function dragEnd(){
  if(!drag)return;const drag0=drag,{e,occ,S,dur,segs,iv,task,S0}=drag;drag=null;clearInterval(iv);
  document.querySelectorAll('.eb.ghost').forEach(g=>g.remove());segs.forEach(b=>b.classList.remove('lifted'));
  const ad=adCellAt(drag0.x,drag0.y);
  if(task){
    if(ad){moveTask(task.id,ad.dataset.k,null);return} // dropped on the all-day row: no time
    if(S===S0)return;moveTask(task.id,kNum(Math.floor(S/1440)),hm(((S%1440)+1440)%1440));
    return;
  }
  if(ad&&e.repeat==='none'){ // timed event dropped on the all-day row
    const snap=JSON.stringify(D.events);Object.assign(e,{allDay:true,date:ad.dataset.k,end:'',endDate:''});changed();render();
    toast(`Moved to ${fmt(parse(ad.dataset.k),{weekday:'short',month:'short',day:'numeric'})}, all day`,()=>{D.events=JSON.parse(snap);changed();render()});return;
  }
  if(S===S0){segs.forEach(b=>b.classList.add('sel'));return}
  const r=toParts(S,S+dur);applyTime(e,occ,r.k,r.st,r.fi,'Moved',r.sd);
}
let rs=null;
function rsStart(h,y){
  const el=h.closest('.eb'),e=el&&D.events.find(v=>v.id===el.dataset.id),col=el&&el.closest('.tg-col');if(!e||!col)return;
  const occ=el.dataset.occ||col.dataset.k,S0=dayNum(occ)*1440+toMin(e.start),E0=S0+Math.max(15,evDur(e)>0?evDur(e):60);
  rs={el,e,occ,edge:h.dataset.rz,S0,E0,S:S0,E:E0,y0:y,D0:dayNum(col.dataset.k)*1440};
  el.classList.add('resizing');held=true;swp=null;clearTimeout(dragT);dragP=null;closeMenu();
}
function rsMove(y){
  if(!rs)return;const dm=Math.round((y-rs.y0)/H*60/15)*15;
  if(rs.edge==='b'){rs.S=rs.S0;rs.E=Math.max(rs.S0+15,rs.E0+dm)}else{rs.E=rs.E0;rs.S=Math.min(rs.E0-15,rs.S0+dm)}
  const a=Math.max(rs.S,rs.D0)-rs.D0,b=Math.min(rs.E,rs.D0+1440)-rs.D0;
  Object.assign(rs.el.style,{top:(a/60*H+1)+'px',height:Math.max(8,(b-a)/60*H-2)+'px'});
  const r=toParts(rs.S,rs.E),lb=`${timeLabel(r.st)}–${timeLabel(r.fi)}${r.sd?` (+${r.sd})`:''} · ${durLabel(rs.E-rs.S)}`,sm=rs.el.querySelector('small');
  if(sm)sm.textContent=lb;else rs.el.querySelector('b').insertAdjacentHTML('afterend',`<small>${lb}</small>`);
}
function rsEnd(){
  if(!rs)return;const r0=rs;rs=null;r0.el.classList.remove('resizing');
  if(r0.S===r0.S0&&r0.E===r0.E0)return;
  const r=toParts(r0.S,r0.E);applyTime(r0.e,r0.occ,r.k,r.st,r.fi,'Resized',r.sd);
}
let dragP=null;
document.addEventListener('touchstart',ev=>{
  // touch: an event's top/bottom edges only resize after it has been picked (hold it, then let go),
  // so swiping between days or scrolling can't stretch an event by accident
  document.querySelectorAll('.eb.sel').forEach(b=>{if(!(ev.target.closest&&ev.target.closest('.eb.sel')))b.classList.remove('sel')});
  const el=ev.target.closest&&ev.target.closest('.eb');if(!el||ev.touches.length!==1)return;
  const t=ev.touches[0],hz=ev.target.closest('.rz');if(hz&&el.classList.contains('sel')){rsStart(hz,t.clientY);return}
  dragP={x:t.clientX,y:t.clientY};clearTimeout(dragT);
  dragT=setTimeout(()=>{if(dragP)dragStart(el,dragP.x,dragP.y)},420);
},{passive:true});
document.addEventListener('touchmove',ev=>{
  const t=ev.touches[0];
  if(rs){ev.preventDefault();rsMove(t.clientY);return}
  if(drag){ev.preventDefault();dragMove(t.clientX,t.clientY);return}
  if(dragP&&Math.hypot(t.clientX-dragP.x,t.clientY-dragP.y)>8){clearTimeout(dragT);dragP=null}
},{passive:false});
['touchend','touchcancel'].forEach(n=>document.addEventListener(n,()=>{clearTimeout(dragT);dragP=null;if(rs)rsEnd();if(drag)dragEnd()}));
document.addEventListener('mousedown',ev=>{
  const el=ev.button===0&&ev.target.closest&&ev.target.closest('.eb');if(!el)return;
  const hz=ev.target.closest('.rz');if(hz){ev.preventDefault();rsStart(hz,ev.clientY);return}
  dragP={x:ev.clientX,y:ev.clientY,el};clearTimeout(dragT);
  dragT=setTimeout(()=>{if(dragP&&!drag)dragStart(el,dragP.x,dragP.y)},420);
});
document.addEventListener('mousemove',ev=>{
  if(rs){ev.preventDefault();rsMove(ev.clientY);return}
  if(drag){ev.preventDefault();dragMove(ev.clientX,ev.clientY);return}
  if(dragP&&dragP.el&&Math.hypot(ev.clientX-dragP.x,ev.clientY-dragP.y)>5){clearTimeout(dragT);const p=dragP;dragP=null;dragStart(p.el,p.x,p.y);dragMove(ev.clientX,ev.clientY)}
});
document.addEventListener('mouseup',()=>{clearTimeout(dragT);dragP=null;if(rs)rsEnd();if(drag)dragEnd()});
/* month view: hold a pill, then drag it to another day */
let md=null,mdT=0,mdP=null;
function mdStart(pill,x,y){
  const g=pill.cloneNode(true),r=pill.getBoundingClientRect();g.className+=' mghost';Object.assign(g.style,{width:Math.max(70,r.width)+'px'});document.body.appendChild(g);
  pill.classList.add('lifted');held=true;swp=null;closeMenu();
  md={pill,g,id:pill.dataset.mid||pill.dataset.mtid,task:!!pill.dataset.mtid,occ:pill.dataset.occ,k:pill.dataset.occ,dx:x-r.left,dy:y-r.top,title:pill.textContent.trim()};
  try{navigator.vibrate&&navigator.vibrate(12)}catch(err){}mdMove(x,y);
}
function mdMove(x,y){
  if(!md)return;md.g.style.left=(x-md.dx)+'px';md.g.style.top=(y-md.dy)+'px';
  md.g.style.visibility='hidden';const at=document.elementFromPoint(x,y),cell=at&&at.closest('.mc,.tg-adc'),col=!cell&&at&&at.closest('.tg-body .tg-col');md.g.style.visibility='';
  document.querySelectorAll('.mc.drop,.tg-adc.drop,.tg-col.drop').forEach(c=>c!==cell&&c!==col&&c.classList.remove('drop'));
  md.t=undefined;
  if(cell){cell.classList.add('drop');md.k=cell.dataset.k}
  else if(col){ // over the time grid: drop at a time (15-minute steps)
    col.classList.add('drop');md.k=col.dataset.k;
    const m=Math.max(0,Math.min(1425,Math.round((y-col.getBoundingClientRect().top)/H*60/15)*15));md.t=hm(m);
  }
  md.g.textContent=md.title+(md.t?' · '+timeLabel(md.t):'');
}
function mdEnd(){
  if(!md)return;const m=md;md=null;m.g.remove();m.pill.classList.remove('lifted');document.querySelectorAll('.mc.drop,.tg-adc.drop,.tg-col.drop').forEach(c=>c.classList.remove('drop'));
  if(!m.k)return;
  if(m.task){moveTask(m.id,m.k,m.t);return}
  const e=D.events.find(v=>v.id===m.id);if(!e)return;
  if(m.t&&e.allDay&&e.repeat==='none'){ // all-day event dropped on the grid: give it a time (1 hour)
    const snap=JSON.stringify(D.events);Object.assign(e,{allDay:false,date:m.k,end:'',endDate:'',start:m.t,finish:hm(Math.min(toMin(m.t)+60,1439))});changed();render();
    toast(`Moved to ${fmt(parse(m.k),{weekday:'short',month:'short',day:'numeric'})}, ${timeLabel(m.t)}`,()=>{D.events=JSON.parse(snap);changed();render()});return;
  }
  if(m.k!==m.occ)applyTime(e,m.occ,m.k,e.start,e.finish,'Moved',e.allDay?0:spanOf(e));
}
document.addEventListener('touchstart',ev=>{
  const pill=ev.target.closest&&ev.target.closest('.mc .ev-p[data-mid],.mc .ev-p[data-mtid],.tg-adc .ev-p[data-mid],.tg-adc .ev-p[data-mtid]');if(!pill||ev.touches.length!==1)return;
  const t=ev.touches[0];mdP={x:t.clientX,y:t.clientY};clearTimeout(mdT);mdT=setTimeout(()=>{if(mdP)mdStart(pill,mdP.x,mdP.y)},420);
},{passive:true});
document.addEventListener('touchmove',ev=>{
  const t=ev.touches[0];if(md){ev.preventDefault();mdMove(t.clientX,t.clientY);return}
  if(mdP&&Math.hypot(t.clientX-mdP.x,t.clientY-mdP.y)>8){clearTimeout(mdT);mdP=null}
},{passive:false});
['touchend','touchcancel'].forEach(n=>document.addEventListener(n,()=>{clearTimeout(mdT);mdP=null;if(md)mdEnd()}));
document.addEventListener('mousedown',ev=>{const pill=ev.button===0&&ev.target.closest&&ev.target.closest('.mc .ev-p[data-mid],.mc .ev-p[data-mtid],.tg-adc .ev-p[data-mid],.tg-adc .ev-p[data-mtid]');if(pill){mdP={x:ev.clientX,y:ev.clientY,pill};ev.preventDefault()}});
document.addEventListener('mousemove',ev=>{if(md){mdMove(ev.clientX,ev.clientY);return}if(mdP&&mdP.pill&&Math.hypot(ev.clientX-mdP.x,ev.clientY-mdP.y)>5){const q=mdP;mdP=null;mdStart(q.pill,q.x,q.y);mdMove(ev.clientX,ev.clientY)}});
document.addEventListener('mouseup',()=>{if(mdP&&mdP.pill)mdP=null;if(md)mdEnd()});
let pin=null;
document.addEventListener('touchstart',ev=>{
  if(ev.touches.length!==2||!ev.target.closest('#tgs'))return;
  const[a,b]=ev.touches,g=$('#tgs').getBoundingClientRect();
  pin={d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,h:H,y:(a.clientY+b.clientY)/2-g.top,raf:0};swp=null;
},{passive:true});
document.addEventListener('touchmove',ev=>{
  if(!pin||ev.touches.length!==2)return;ev.preventDefault();
  const[a,b]=ev.touches,nh=pin.h*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pin.d;
  if(!pin.raf)pin.raf=requestAnimationFrame(()=>{if(pin){pin.raf=0;setZoom(nh,pin.y)}});
},{passive:false});
document.addEventListener('touchend',ev=>{if(pin&&ev.touches.length<2)pin=null},{passive:true});
document.addEventListener('wheel',ev=>{
  if(!ev.ctrlKey||!ev.target.closest||!ev.target.closest('#tgs'))return;ev.preventDefault();
  setZoom(H*(1-ev.deltaY*0.01),ev.clientY-$('#tgs').getBoundingClientRect().top);
},{passive:false});
$('#view').addEventListener('scroll',()=>{
  if(U.sec!=='calendar'||U.cv!=='schedule'||!U.sch)return;
  const v=$('#view');
  if(v.scrollTop+v.clientHeight>v.scrollHeight-400){U.sch.b=key(addDays(parse(U.sch.b),60));render()}
  else if(v.scrollTop<200&&U.sch.a>key(addDays(new Date(),-3650))){const h0=v.scrollHeight;U.sch.a=key(addDays(parse(U.sch.a),-60));render();v.scrollTop+=v.scrollHeight-h0}
  const top=v.getBoundingClientRect().top,r=[...document.querySelectorAll('.sd[data-k]')].find(x=>x.getBoundingClientRect().bottom>top+8),tb=$('.ttl-b');
  if(r&&tb){const d=parse(r.dataset.k);tb.innerHTML=innerWidth<560?t2(fmt(d,{month:'long'}),d.getFullYear()):fmt(d,{month:'long',year:'numeric'})}
},{passive:true});
let rzT=0;
addEventListener('resize',()=>{closeMenu();clearTimeout(rzT);rzT=setTimeout(render,150)});
document.addEventListener('scroll',ev=>{const t=ev.target;if(t&&t.id==='tgs'||(t&&t.closest&&t.closest('.menu')))return;closeMenu()},{passive:true,capture:true});
document.addEventListener('change',ev=>{
  const t=ev.target;
  if(t.id==='fAll'||t.id==='tAll'){t.form.classList.toggle('is-ad',t.checked);checkTaskDates()}
  if(t.id==='tPlanT'||t.id==='tDueT'){const v=normT(t.value);if(v){t.value=v;t.dataset.prev=v}else{t.value=t.dataset.prev||t.defaultValue;toast('Type a time like 9:07, 21.30 or 9:07pm')}if(TOUCH)t.setAttribute('readonly','');checkTaskDates()}
  if(t.id==='fRepeat')t.form.dataset.rep=t.value;
  if(t.id==='fDate'&&t.value&&$('#fMode'))$('#fMode').innerHTML=monthOpts(t.value,$('#fMode').value);
  if((t.id==='tPlan'||t.id==='tDue')&&$('#fMode')){const a=$('#tPlan').value||$('#tDue').value;if(a)$('#fMode').innerHTML=monthOpts(a,$('#fMode').value)}
  if(t.name==='color'){const x=$('.swx');x&&x.classList.remove('on')}
  if(t.name==='endType')t.form.dataset.end=t.value;
  if(t.id==='fStart'||t.id==='fFinish'){const v=normT(t.value);if(!v){t.value=t.dataset.prev||t.defaultValue;toast('Type a time like 9:07, 21.30 or 9:07pm')}else{if(t.id==='fStart'){t.value=t.dataset.prev||t.defaultValue;setTime('fStart',v)}else setTime('fFinish',v)}if(TOUCH)t.setAttribute('readonly','')}
  if(t.dataset.pref){D.settings[t.dataset.pref]=t.value;changed();render()}
});
document.addEventListener('input',ev=>{
  const t=ev.target;
  if(t.id==='hexPick'){$('#hexIn').value=t.value;return}
  if(t.id==='qIn'){$('#qRes').innerHTML=searchRes(t.value);return}
  if(t.id==='locIn'){locSearch(t.value);return}
  if(t.id!=='cCustom')return;
  t.form.querySelectorAll('input[name=color]').forEach(r=>r.checked=false);
  const x=t.closest('.swx');x.classList.add('on');x.style.setProperty('--c',t.value);
});
document.addEventListener('submit',ev=>{
  const f=ev.target,kind=f.dataset.form;if(!kind)return;
  ev.preventDefault();
  const fd=new FormData(f),id=f.dataset.id;
  if(kind==='quick'){
    const v=$('#qaIn').value.trim();if(!v)return;
    D.tasks.push({id:uid(),title:v,due:'',cat:visCat('tf'),imp:false,urg:false,done:false,notes:''});
    changed();render();$('#qaIn')?.focus();toast('Task added');return;
  }
  if(kind==='event'){
    const allDay=fd.get('allDay')==='on';
    let start=normT(fd.get('start'))||'09:00',finish=normT(fd.get('finish'))||addMin(start,60);
    const date=fd.get('date');let endD=fd.get('endd')||date;if(endD<date)endD=date;
    if(!allDay&&endD===date&&toMin(finish)<=toMin(start)){if(toMin(finish)<toMin(start))endD=key(addDays(parse(date),1));else finish=addMin(start,60)}
    const end=allDay&&endD>date?endD:'',endDate=!allDay&&endD>date?endD:'';
    const o={title:fd.get('title').trim()||'Untitled',date,allDay,start:allDay?'':start,finish:allDay?'':finish,end,endDate,...readRepeat(fd,date),
      cat:fd.get('cat')||firstCat(),color:(/^#[0-9a-f]{6}$/i.test(fd.get('color')||'')?fd.get('color'):''),notes:fd.get('notes').trim()};
    const e=D.events.find(x=>x.id===id),occ=f.dataset.occ;
    if(e&&occ&&e.repeat!=='none'){
      const snap=JSON.stringify(D.events),undo=()=>{D.events=JSON.parse(snap);changed();render()};
      const saveAll=()=>{
        const dd=dayNum(date)-dayNum(occ),base=e.date,ex=e.ex;Object.assign(e,o);e.date=base;e.ex=ex;
        if(o.endDate)e.endDate=key(addDays(parse(base),dayNum(o.endDate)-dayNum(date)));if(o.end)e.end=key(addDays(parse(base),dayNum(o.end)-dayNum(date)));
        const days=e.days;shiftSeries(e,dd);if(e.repeat==='custom')e.days=days;
        changed();render();toast('Saved for all events',undo);
      };
      askScope('Save changes',()=>{
        e.ex=[...(e.ex||[]),occ];D.events.push({...o,id:uid(),repeat:'none',days:[],interval:1,mode:'',endType:'never',until:'',count:0,ex:[]});
        changed();render();toast('Saved for this event only',undo);
      },saveAll,null,()=>{
        if(occ===e.date){saveAll();return}
        const orig=e.count,n=splitAt(e,occ),rem=n.count;Object.assign(n,o);
        if(o.endType==='count'&&o.count===orig)n.count=rem;
        D.events.push(n);changed();render();toast('Saved for this and following events',undo);
      });
      return;
    }
    if(e)Object.assign(e,o);else D.events.push({id:uid(),...o});
    if(U.cv==='month'){U.sel=date;U.cur=date}
    changed();closeSheet();render();toast(e?'Event updated':'Event added');
  }
  if(kind==='task'){
    if(!checkTaskDates()){toast('“Do on” is after the due date');return}
    const q=qInfo(fd.get('q')||'q4');
    const tAD=fd.get('allDay')==='on',plan=fd.get('plan')||'',due=fd.get('due')||'';
    const o={title:fd.get('title').trim()||'Untitled',plan,due,color:(/^#[0-9a-f]{6}$/i.test(fd.get('color')||'')?fd.get('color'):''),allDay:tAD,planT:!tAD&&plan?normT(fd.get('planT')):'',dueT:!tAD&&due?normT(fd.get('dueT')):'',cat:fd.get('cat')||firstCat(),imp:q.imp,urg:q.urg,notes:fd.get('notes').trim()};
    const anchor=plan||due,R=readRepeat(fd,anchor||TODAY());
    if(R.repeat!=='none'&&!anchor){toast('Set a “Do on” or due date to repeat this task');return}
    const t=D.tasks.find(x=>x.id===id);
    const sig=x=>[x.repeat||'none',(x.days||[]).join(),x.interval||1,x.mode||'',x.endType||'never',x.until||'',x.count||0].join('|');
    // keep the series start unless the rule or the current date changed
    Object.assign(o,R,{r0:R.repeat==='none'?'':(t&&t.r0&&sig(t)===sig(R)&&when(t)===anchor?t.r0:anchor),ex:t&&sig(t)===sig(R)?(t.ex||[]):[]});
    if(t)Object.assign(t,o);else D.tasks.push({id:uid(),done:false,...o});
    changed();closeSheet();render();toast(t?'Task updated':'Task added');
  }
  if(kind==='auth'){
    const em=fd.get('email').trim(),pw=fd.get('password'),up=f.dataset.mode==='signup',err=$('#aErr');
    const fail=m=>{err.textContent=m;err.hidden=false};
    if(!/^\S+@\S+\.\S+$/.test(em))return fail('Enter a valid email address.');
    if(pw.length<6)return fail('Password must be at least 6 characters.');
    if(up&&pw!==fd.get('password2'))return fail('The two passwords do not match.');
    const btn=f.querySelector('[type=submit]');btn.disabled=true;btn.textContent=up?'Creating account…':'Signing in…';
    (up?FB.signUp(em,pw):FB.signIn(em,pw)).then(async u=>{D.auth=u;D.sync.lastPull=0;ensureBase(D);save();closeSheet();render();toast(up?'Account created · you are signed in':'Signed in · syncing…');await doSync(false)})
      .catch(e=>{btn.disabled=false;btn.textContent=up?'Create account':'Sign in';fail(e.message)});
    return;
  }
  if(kind==='cat'){
    const o={name:fd.get('name').trim()||'Untitled',color:fd.get('color')||$('#cCustom')?.value||COLORS[0]};
    const c=D.cats.find(x=>x.id===id);
    if(c)Object.assign(c,o);else D.cats.push({id:uid(),...o});
    changed();closeSheet();render();toast(c?'Category updated':'Category added');
  }
});
/* drag tasks between Eisenhower boxes (mouse) */
let dragId=null;
document.addEventListener('dragstart',ev=>{const r=ev.target.closest?.('.tr[draggable="true"]');if(!r)return;dragId=r.dataset.id;r.classList.add('dragging');try{ev.dataTransfer.setData('text/plain',dragId);ev.dataTransfer.effectAllowed='move'}catch(e){}});
document.addEventListener('dragend',()=>{dragId=null;document.querySelectorAll('.dragging,.over').forEach(x=>x.classList.remove('dragging','over'))});
document.addEventListener('dragover',ev=>{const q=ev.target.closest?.('.q');if(!q||!dragId)return;ev.preventDefault();document.querySelectorAll('.q.over').forEach(x=>x!==q&&x.classList.remove('over'));q.classList.add('over')});
document.addEventListener('drop',ev=>{
  const q=ev.target.closest?.('.q');if(!q||!dragId)return;ev.preventDefault();
  const t=D.tasks.find(x=>x.id===dragId),info=qInfo(q.dataset.q);
  if(t&&qOf(t)!==info.k){t.imp=info.imp;t.urg=info.urg;changed();render();toast(`Moved to ${info.n}`)}
});
/* keyboard: Esc closes, ←/→ move, T today, N new */
document.addEventListener('keydown',ev=>{
  if(ev.key==='Enter'&&document.activeElement&&document.activeElement.id==='hexIn'){ev.preventDefault();const b=document.querySelector('.chex [data-act=pickHex]');b&&b.click();return}
  if(ev.key==='Escape'&&MENU){closeMenu();return}
  if(ev.key==='Escape'&&$('#sheetRoot').innerHTML){closeSheet();return}
  if($('#sheetRoot').innerHTML||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)||ev.metaKey||ev.ctrlKey||ev.altKey)return;
  if(ev.key==='/'){ev.preventDefault();searchSheet();return}
  if(U.sec==='calendar'){
    if(ev.key==='ArrowLeft')step(-1);else if(ev.key==='ArrowRight')step(1);
    else if(ev.key==='t')A.today();else if(ev.key==='n')A.newEvent({dataset:{}});
  }else if(U.sec==='tasks'&&ev.key==='n')A.newTask({dataset:{}});
});
setInterval(()=>{renderHeader();if(U.sec==='calendar'&&/week|3day|day/.test(U.cv)&&!$('#sheetRoot').innerHTML&&!drag&&!rs&&!pin&&!MENU)render()},60000);


let confirmSignout=false,syncing=false;
function softRender(){if(!$('#sheetRoot').innerHTML&&!MENU&&!drag&&!rs&&!md&&!pin)render();else renderHeader()}
async function doSync(quiet){
  if(!D.auth||!FB.configured||syncing)return;
  if(!navigator.onLine){if(!quiet)toast('You’re offline. Changes are saved on this device and sync later.');return}
  syncing=true;const b=$('#syncBtn');b.classList.add('spin');
  try{
    const r=await syncNow(D,await FB.backend(D.auth.uid),D.dev);
    D.devices=r.devices;D.sync.pending=0;await flush();softRender();
    b.classList.add('ok');setTimeout(()=>b.classList.remove('ok'),1600);
    if(!quiet)toast(r.pushed||r.pulled?`Synced · ${r.pushed} sent, ${r.pulled} received`:'Synced · everything is up to date');
  }catch(e){
    const m=String(e&&(e.code||e.message)||'');
    if(!quiet)toast(m.includes('permission')?'Sync was refused. Check the Firestore rules (see PANDUAN.md).':'Sync failed. Try again in a moment.');
  }finally{syncing=false;b.classList.remove('spin');renderHeader()}
}
async function boot(){
  applyTheme();render();askPersistent();
  $('#restoreFile').addEventListener('change',async ev=>{
    const f=ev.target.files[0];ev.target.value='';if(!f)return;
    try{const j=JSON.parse(await f.text());if(!['falapps-calendar','daybook'].includes(j.app)||!Array.isArray(j.events)||!Array.isArray(j.tasks)||!Array.isArray(j.cats))throw 0;
      const snap=JSON.stringify({cats:D.cats,events:D.events,tasks:D.tasks});
      D.cats=j.cats;D.events=j.events;D.tasks=j.tasks;if(j.settings)Object.assign(D.settings,j.settings);
      changed();render();toast(`Restored ${plural(j.events.length,'event')} and ${plural(j.tasks.length,'task')}`,()=>{Object.assign(D,JSON.parse(snap));changed();render()});
    }catch(e){toast('That file is not a Calendar backup')}
  });
  if(FB.configured){try{const u=await FB.currentUser();if(u){D.auth=u;save()}else if(D.auth){D.auth=null;save()}}catch(e){}}
  renderHeader();
  doSync(true);refreshWeather(false);refreshHolidays();
  addEventListener('pagehide',()=>{flush()});
  addEventListener('online',()=>{doSync(true);refreshWeather(false);refreshHolidays()});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();if(document.visibilityState==='visible'){doSync(true);refreshWeather(false);refreshHolidays()}});
  setInterval(()=>{refreshWeather(false)},30*60*1000);
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
boot();

