(() => {
'use strict';
const sidebar=document.getElementById('sidebar'),overlay=document.getElementById('overlay'),toggle=document.getElementById('menuToggle');
const labels={compare:'Compare Projects',watchlist:'Watchlist',dashboard:'Dashboard',explore:'Explore Projects',trust:'Trust Intelligence',risk:'Risk Analysis',tokenomics:'Tokenomics',unlocks:'Token Unlock Calendar',security:'Security & Audit',research:'Research',academy:'Alpha Academy',insights:'News & Insights',settings:'Settings',about:'About AhplaX',privacy:'Privacy Notice',terms:'Terms & Disclaimer'};
const pages=[...document.querySelectorAll('.page')],links=[...document.querySelectorAll('[data-page]')];
function closeMenu(){sidebar.classList.remove('open');overlay.classList.remove('show')}
function go(id,updateUrl=true){if(!labels[id])return;pages.forEach(p=>p.classList.toggle('active',p.id===id));links.forEach(a=>{const active=a.dataset.page===id;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});if(updateUrl&&location.hash!=='#'+id)history.pushState(null,'','#'+id);closeMenu();window.scrollTo({top:0,behavior:'smooth'})}
links.forEach(a=>a.addEventListener('click',e=>{e.preventDefault();go(a.dataset.page)}));
toggle?.addEventListener('click',()=>{sidebar.classList.toggle('open');overlay.classList.toggle('show')});
overlay?.addEventListener('click',closeMenu);
document.getElementById('moreButton')?.addEventListener('click',()=>{sidebar.classList.add('open');overlay.classList.add('show')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(labels[id])go(id,false)});window.addEventListener('popstate',()=>{const id=location.hash.slice(1);if(labels[id])go(id,false)});const hash=location.hash.slice(1);if(labels[hash])go(hash,false);else go('dashboard',false);
const money=n=>n==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:n>=100?0:n>=1?2:6}).format(n);
const compact=n=>n==null?'—':'$'+new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(n);
const pct=n=>n==null?'—':(n>=0?'+':'')+n.toFixed(2)+'%';
const color=n=>n>=0?'#20cb78':'#ff6868';
const statCards=[...document.querySelectorAll('.stat-card')];
function setStat(i,value,caption){const card=statCards[i];if(!card)return;card.querySelector('strong').textContent=value;card.querySelector('span').textContent=caption}
let allCoins=[],currentPage=1,pageSize=25,sortBy='market_cap',lastLoaded=0;
const savedRead=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}};
let watchIds=savedRead('ahplax_watchlist'),compareIds=savedRead('ahplax_compare');
const saveLocal=()=>{try{localStorage.setItem('ahplax_watchlist',JSON.stringify(watchIds));localStorage.setItem('ahplax_compare',JSON.stringify(compareIds))}catch{}};
function renderSaved(){
 const watch=document.getElementById('watchlistList'),compare=document.getElementById('compareList');
 if(watch){watch.replaceChildren();const items=allCoins.filter(c=>watchIds.includes(c.id));if(!items.length)watch.textContent='No saved assets yet. Open Explore Projects and tap ☆ Watch.';items.forEach(c=>{const row=document.createElement('div');row.className='saved-row';row.textContent=c.name+' ('+c.symbol.toUpperCase()+') · '+money(c.current_price);watch.append(row)})}
 if(compare){compare.replaceChildren();const items=allCoins.filter(c=>compareIds.includes(c.id));if(!items.length)compare.textContent='Choose assets from Explore Projects and tap Compare to add them here.';else{const table=document.createElement('div');table.className='compare-grid';items.forEach(c=>{const card=document.createElement('div');card.className='compare-card';const title=document.createElement('strong');title.textContent=c.name+' ('+c.symbol.toUpperCase()+')';card.append(title);[['Price',money(c.current_price)],['24h change',pct(c.price_change_percentage_24h)],['Market cap',compact(c.market_cap)],['24h volume',compact(c.total_volume)],['Market rank',c.market_cap_rank||'—']].forEach(([k,v])=>{const line=document.createElement('p');line.textContent=k+': '+v;card.append(line)});table.append(card)});compare.append(table)}}
}
function renderCoins(coins){
 const homeRows=[...document.querySelectorAll('.top-crypto .coin-row')];
 coins.slice(0,10).forEach((coin,i)=>{const row=homeRows[i];if(!row)return;const name=row.querySelector('strong');name.textContent='';name.append(document.createTextNode(coin.name+' '));const ticker=document.createElement('small');ticker.textContent=coin.symbol.toUpperCase();name.append(ticker);const value=row.querySelector('.coin-value');value.textContent=money(coin.current_price);value.title='24h change: '+pct(coin.price_change_percentage_24h);value.style.color=color(coin.price_change_percentage_24h||0)});
 drawExplorer();
 renderTokenSupply();
}
function formatSupply(n){
 if(n==null||!Number.isFinite(Number(n)))return '—';
 return new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:3}).format(Number(n));
}
function renderTokenSupply(){
 const body=document.getElementById('tokenSupplyList');
 const status=document.getElementById('supplyStatus');
 if(!body)return;
 body.replaceChildren();
 if(!allCoins.length){body.textContent='Supply data unavailable.';if(status)status.textContent='Feed unavailable';return}
 allCoins.slice(0,20).forEach(coin=>{
  const tr=document.createElement('tr');
  const asset=document.createElement('td');asset.className='token-asset';
  const img=document.createElement('img');img.src=coin.image;img.alt='';img.width=22;img.height=22;img.loading='lazy';
  const label=document.createElement('span');label.textContent=coin.name+' ('+coin.symbol.toUpperCase()+')';
  asset.append(img,label);
  const circulating=document.createElement('td');circulating.textContent=formatSupply(coin.circulating_supply);
  const total=document.createElement('td');total.textContent=formatSupply(coin.total_supply);
  const max=document.createElement('td');max.textContent=formatSupply(coin.max_supply);
  const fdv=document.createElement('td');fdv.textContent=compact(coin.fully_diluted_valuation);
  tr.append(asset,circulating,total,max,fdv);body.append(tr);
 });
 if(status)status.textContent='CoinGecko · '+allCoins.slice(0,20).length+' assets · refreshed '+new Date(lastLoaded).toLocaleTimeString();
}
function drawExplorer(){
 const area=document.getElementById('projectLiveList');
 if(!area)return;
 const filter=document.getElementById('projectFilter')?.value.trim().toLowerCase()||'';
 let filtered=allCoins.filter(c=>(c.name+' '+c.symbol).toLowerCase().includes(filter));
 filtered.sort((a,b)=>{const x=a[sortBy],y=b[sortBy];return (Number(y)||0)-(Number(x)||0)});
 const pagesCount=Math.max(1,Math.ceil(filtered.length/pageSize));currentPage=Math.min(currentPage,pagesCount);
 const start=(currentPage-1)*pageSize;area.replaceChildren();
 filtered.slice(start,start+pageSize).forEach((coin,i)=>{
  const row=document.createElement('article');row.className='coin-row explorer-row';
  const rank=document.createElement('b');rank.textContent='#'+(coin.market_cap_rank||start+i+1);
  const img=document.createElement('img');img.src=coin.image;img.alt='';img.width=27;img.height=27;img.loading='lazy';img.style.borderRadius='50%';
  const name=document.createElement('strong');name.textContent=coin.name+' ('+coin.symbol.toUpperCase()+')';
  const details=document.createElement('div');details.className='coin-details';
  const price=document.createElement('span');price.textContent=money(coin.current_price);
  const move=document.createElement('span');move.textContent=pct(coin.price_change_percentage_24h);move.style.color=color(coin.price_change_percentage_24h||0);
  const cap=document.createElement('small');cap.textContent='MCap '+compact(coin.market_cap);
  const volume=document.createElement('small');volume.textContent='Vol '+compact(coin.total_volume);
  details.append(price,move,cap,volume);
  const actions=document.createElement('div');actions.className='asset-actions';
  const watchBtn=document.createElement('button');watchBtn.type='button';watchBtn.textContent=watchIds.includes(coin.id)?'★ Saved':'☆ Watch';watchBtn.setAttribute('aria-label','Toggle '+coin.name+' watchlist');watchBtn.addEventListener('click',()=>{watchIds=watchIds.includes(coin.id)?watchIds.filter(x=>x!==coin.id):[...watchIds,coin.id];saveLocal();renderSaved();drawExplorer()});
  const compareBtn=document.createElement('button');compareBtn.type='button';compareBtn.textContent=compareIds.includes(coin.id)?'✓ Added':'⇄ Compare';compareBtn.disabled=!compareIds.includes(coin.id)&&compareIds.length>=4;compareBtn.title='Compare up to four assets';compareBtn.addEventListener('click',()=>{compareIds=compareIds.includes(coin.id)?compareIds.filter(x=>x!==coin.id):[...compareIds,coin.id];saveLocal();renderSaved();drawExplorer()});
  actions.append(watchBtn,compareBtn);row.append(rank,img,name,details,actions);area.append(row);
 });
 const info=document.getElementById('explorerPageInfo');if(info)info.textContent=filtered.length?('Showing '+(start+1)+'–'+Math.min(start+pageSize,filtered.length)+' of '+filtered.length+' assets'):'No matching assets found.';
 const prev=document.getElementById('explorerPrev'),next=document.getElementById('explorerNext');if(prev)prev.disabled=currentPage===1;if(next)next.disabled=currentPage>=pagesCount;
}
const explore=document.getElementById('explore');
if(explore&&!document.getElementById('projectLiveList')){
 const state=explore.querySelector('.empty-state');
 if(state){state.className='panel';state.innerHTML='<div class="panel-heading"><h2>Top 100 Crypto Assets</h2><span id="explorerStatus" class="data-caption">Connecting to CoinGecko…</span></div><div class="explorer-tools"><input id="projectFilter" aria-label="Search crypto assets" placeholder="Search by coin name or ticker…"><select id="coinSort" aria-label="Sort assets"><option value="market_cap">Market cap: high to low</option><option value="current_price">Price: high to low</option><option value="total_volume">24h volume: high to low</option><option value="price_change_percentage_24h">24h change: high to low</option></select></div><div class="explorer-head"><span>Rank / Asset</span><span>Price · 24h · Market cap · Volume</span></div><div id="projectLiveList" aria-live="polite"></div><div class="explorer-pagination"><span id="explorerPageInfo">Loading market data…</span><div><button id="explorerPrev" type="button" disabled>Previous</button><button id="explorerNext" type="button" disabled>Next</button></div></div><p class="disclaimer">Top 100 assets ranked by market capitalization from CoinGecko. Market data is separate from AhplaX Trust Intelligence. AhplaX has not independently assessed these projects. Data may be delayed or unavailable.</p>'}
}
document.getElementById('projectFilter')?.addEventListener('input',()=>{currentPage=1;drawExplorer()});
document.getElementById('coinSort')?.addEventListener('change',e=>{sortBy=e.target.value;currentPage=1;drawExplorer()});
document.getElementById('explorerPrev')?.addEventListener('click',()=>{currentPage=Math.max(1,currentPage-1);drawExplorer()});
document.getElementById('explorerNext')?.addEventListener('click',()=>{currentPage++;drawExplorer()});
document.getElementById('clearCompare')?.addEventListener('click',()=>{compareIds=[];saveLocal();renderSaved();drawExplorer()});
document.getElementById('clearWatchlist')?.addEventListener('click',()=>{watchIds=[];saveLocal();renderSaved();drawExplorer()});
function search(v){const q=v.trim().toLowerCase();if(!q)return;const match=Object.entries(labels).find(([id,label])=>id.includes(q)||label.toLowerCase().includes(q));if(match){go(match[0]);return}go('explore');const input=document.getElementById('projectFilter');if(input){input.value=v;currentPage=1;drawExplorer()}}
['searchInput','mobileSearch'].forEach(id=>document.getElementById(id)?.addEventListener('keydown',e=>{if(e.key==='Enter')search(e.target.value)}));
// Evidence-gated Token Unlock Calendar. Only independently reviewed, current records are rendered.
let verifiedUnlockEvents=[],unlockCalendarMonth=new Date(),selectedUnlockDate=null;
const unlockDateKey=value=>String(value||'').slice(0,10);
const unlockDateObj=value=>{const k=unlockDateKey(value);if(!/^\d{4}-\d{2}-\d{2}$/.test(k))return null;const [y,m,d]=k.split('-').map(Number);const dt=new Date(Date.UTC(y,m-1,d));return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?dt:null};
const unlockFmtAmount=value=>{const raw=String(value??'').trim();if(!/^\d+(?:\.\d+)?$/.test(raw))return '—';const [whole,fraction='']=raw.split('.');const grouped=BigInt(whole).toLocaleString('en-US');return fraction?grouped+'.'+fraction:grouped};
const unlockFmtDate=value=>{const d=unlockDateObj(value);return d?new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(d):'Date unavailable'};
function unlockRecordIsEligible(e){
 if(!e||typeof e!=='object')return false;
 const date=unlockDateObj(e.unlock_date),now=new Date(),due=e.review_due_at?new Date(e.review_due_at):null,checked=e.source_checked_at?new Date(e.source_checked_at):null,reviewed=e.reviewed_at?new Date(e.reviewed_at):null;
 let source;
 try{source=new URL(e.source_url)}catch{return false}
 return !!(e.event_id&&e.project_id&&e.project_verified===true&&e.review_status==='verified'&&date&&date.getTime()>=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())&&Number.isFinite(Number(e.token_amount))&&Number(e.token_amount)>0&&typeof e.allocation==='string'&&e.allocation.trim()&&typeof e.project_name==='string'&&e.project_name.trim()&&typeof e.symbol==='string'&&e.symbol.trim()&&['https:'].includes(source.protocol)&&typeof e.source_type==='string'&&e.source_type.trim()&&typeof e.precision==='string'&&e.precision.trim()&&checked&&!Number.isNaN(checked.getTime())&&due&&!Number.isNaN(due.getTime())&&due>now&&typeof e.reviewer_id==='string'&&e.reviewer_id.trim()&&reviewed&&!Number.isNaN(reviewed.getTime()));
}
function unlockMakeCell(tag,cls,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el}
function renderUnlockCalendar(){
 const grid=document.getElementById('unlockCalendarGrid'),list=document.getElementById('unlockEventsList');if(!grid||!list)return;
 const year=unlockCalendarMonth.getFullYear(),month=unlockCalendarMonth.getMonth(),first=new Date(year,month,1),days=new Date(year,month+1,0).getDate(),offset=(first.getDay()+6)%7,monthKey=year+'-'+String(month+1).padStart(2,'0');
 const monthLabel=document.getElementById('unlockMonthLabel');if(monthLabel)monthLabel.textContent=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric'}).format(first);
 grid.replaceChildren();
 ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].forEach(d=>grid.append(unlockMakeCell('div','unlock-weekday',d)));
 for(let i=0;i<offset;i++)grid.append(unlockMakeCell('div','unlock-day is-empty',''));
 const eventDays=new Map();verifiedUnlockEvents.forEach(e=>eventDays.set(unlockDateKey(e.unlock_date),(eventDays.get(unlockDateKey(e.unlock_date))||0)+1));
 for(let day=1;day<=days;day++){
  const key=monthKey+'-'+String(day).padStart(2,'0'),n=eventDays.get(key)||0;
  const cell=unlockMakeCell(n?'button':'div','unlock-day'+(n?' has-events':'')+(selectedUnlockDate===key?' is-selected':''),String(day));
  if(n){cell.type='button';cell.setAttribute('aria-pressed',String(selectedUnlockDate===key));cell.setAttribute('aria-label',key+': '+n+' verified unlock event'+(n===1?'':'s'));cell.append(unlockMakeCell('small','unlock-day-count',String(n)+' event'+(n===1?'':'s')));cell.addEventListener('click',()=>{selectedUnlockDate=selectedUnlockDate===key?null:key;renderUnlockCalendar()})}
  grid.append(cell);
 }
 const range=document.getElementById('unlockRange')?.value||'90',now=new Date(),today=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
 let visible=verifiedUnlockEvents.filter(e=>{const t=unlockDateObj(e.unlock_date)?.getTime();if(t==null)return false;if(selectedUnlockDate&&unlockDateKey(e.unlock_date)!==selectedUnlockDate)return false;if(range==='month')return unlockDateKey(e.unlock_date).startsWith(monthKey);if(range==='all')return true;return t>=today&&t<=today+Number(range)*86400000});
 visible.sort((a,b)=>unlockDateKey(a.unlock_date).localeCompare(unlockDateKey(b.unlock_date))||a.project_name.localeCompare(b.project_name));
 const count=document.getElementById('unlockEventCount');if(count)count.textContent=visible.length+' verified event'+(visible.length===1?'':'s')+(selectedUnlockDate?' · '+selectedUnlockDate:'');
 list.replaceChildren();
 if(selectedUnlockDate){const clear=unlockMakeCell('button','unlock-clear-filter','Clear selected date');clear.type='button';clear.addEventListener('click',()=>{selectedUnlockDate=null;renderUnlockCalendar()});list.append(clear)}
 if(!visible.length){list.append(unlockMakeCell('div','empty-state',selectedUnlockDate?'No verified unlock events on this date. Select another highlighted date or clear the date filter.':'No eligible verified unlock events are currently available. Events appear only after project identity, unlock details and current source evidence pass independent review.'));return}
 visible.forEach(e=>{
  const card=unlockMakeCell('article','unlock-event-card'),date=unlockMakeCell('div','unlock-event-date',unlockFmtDate(e.unlock_date)),body=unlockMakeCell('div','unlock-event-main'),top=unlockMakeCell('div','unlock-event-top'),title=unlockMakeCell('strong','',e.project_name+' ('+e.symbol.toUpperCase()+')'),amount=unlockMakeCell('b','unlock-amount',unlockFmtAmount(e.token_amount)+' '+e.symbol.toUpperCase()),meta=unlockMakeCell('div','unlock-event-meta');
  top.append(title,amount);body.append(top,unlockMakeCell('p','', 'Allocation: '+e.allocation),unlockMakeCell('small','', 'Timing precision: '+e.precision+' · Source type: '+e.source_type));
  const link=unlockMakeCell('a','unlock-source','View evidence ↗');link.href=e.source_url;link.target='_blank';link.rel='noopener noreferrer';meta.append(unlockMakeCell('span','unlock-verified','Independently reviewed'),link);body.append(meta);card.append(date,body);list.append(card);
 });
}
async function loadUnlockCalendar(){
 const status=document.getElementById('unlockCalendarStatus'),retry=document.getElementById('unlockRetryButton');if(!status)return;
 if(retry){retry.disabled=true;retry.textContent='Loading…'}
 status.textContent='Loading unlock records…';
 const list=document.getElementById('unlockEventsList');if(list)list.textContent='Loading verified unlock records…';
 try{
  const response=await fetch('./data/token-unlocks.json',{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);
  const payload=await response.json();if(!payload||payload.schema_version!=='1.0'||!Array.isArray(payload.events))throw new Error('Invalid calendar data schema');
  const raw=payload.events,seen=new Set();verifiedUnlockEvents=raw.filter(e=>{if(!unlockRecordIsEligible(e)||seen.has(e.event_id))return false;seen.add(e.event_id);return true});
  const excluded=raw.length-verifiedUnlockEvents.length;
  const heading=document.getElementById('unlockCalendarHeadingNote');
  if(raw.length===0&&payload.integration_status==='awaiting_commercial_redistribution_license'){
   status.textContent='Awaiting licence';
   if(heading)heading.textContent='Calendar integration is prepared. Tokenomist events will appear after commercial redistribution licensing, secure API setup and independent review. No unverified events are shown.';
  }else{
   status.textContent=verifiedUnlockEvents.length+' verified · '+excluded+' excluded';
   if(heading)heading.textContent=raw.length+' records received; only current, independently reviewed events are displayed.';
  }
  renderUnlockCalendar();
 }catch(err){
  verifiedUnlockEvents=[];status.textContent='Data unavailable';
  if(list){list.replaceChildren(unlockMakeCell('div','empty-state','Calendar data could not be loaded or did not match the required schema. Please retry.'))}
  const heading=document.getElementById('unlockCalendarHeadingNote');if(heading)heading.textContent='The feed is temporarily unavailable. No sample events are shown.';
 }finally{if(retry){retry.disabled=false;retry.textContent='Refresh data'}}
}
document.getElementById('unlockPrevMonth')?.addEventListener('click',()=>{unlockCalendarMonth.setMonth(unlockCalendarMonth.getMonth()-1);selectedUnlockDate=null;renderUnlockCalendar()});
document.getElementById('unlockNextMonth')?.addEventListener('click',()=>{unlockCalendarMonth.setMonth(unlockCalendarMonth.getMonth()+1);selectedUnlockDate=null;renderUnlockCalendar()});
document.getElementById('unlockRange')?.addEventListener('change',()=>{selectedUnlockDate=null;renderUnlockCalendar()});
document.getElementById('unlockRetryButton')?.addEventListener('click',loadUnlockCalendar);
loadUnlockCalendar();
let marketChartDays=7;
let marketChartRequest=0;
const chartMoney=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:value>=1000?0:2,notation:value>=1000000?'compact':'standard'}).format(value);
async function getHistoricalChartPoints(days){
 const cg=await fetch('https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days='+days,{headers:{accept:'application/json'}});
 if(cg.ok){
  const payload=await cg.json();
  const points=Array.isArray(payload.prices)?payload.prices.filter(p=>Array.isArray(p)&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1]))&&Number(p[1])>0):[];
  if(points.length>=2)return {points,provider:'CoinGecko'};
 }
 // Independent public fallback if CoinGecko is rate-limited or unavailable.
 const interval=days===1?5:days===7?60:240;
 const since=Math.floor(Date.now()/1000-days*86400);
 const kraken=await fetch('https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval='+interval+'&since='+since,{headers:{accept:'application/json'}});
 if(!kraken.ok)throw new Error('Market data providers unavailable');
 const data=await kraken.json();
 if(data.error?.length)throw new Error(data.error.join(', '));
 const key=Object.keys(data.result||{}).find(k=>k!=='last');
 const candles=key?data.result[key]:null;
 if(!Array.isArray(candles))throw new Error('No fallback candle data');
 const points=candles.slice(0,-1).map(c=>[Number(c[0])*1000,Number(c[4])]).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[1]>0);
 if(points.length<2)throw new Error('Insufficient fallback price history');
 return {points,provider:'Kraken'};
}
async function loadHistoricalMarketChart(days=marketChartDays){
 const request=++marketChartRequest;
 const message=document.getElementById('marketChartMessage'),line=document.getElementById('marketChartLine'),area=document.getElementById('marketChartArea'),yAxis=document.getElementById('marketChartY'),xAxis=document.getElementById('marketChartX'),stamp=document.getElementById('marketChartStamp');
 if(!message||!line||!area||!yAxis||!xAxis)return;
 const hadChart=!!line.getAttribute('d');
 if(!hadChart){message.hidden=false;message.textContent='Loading historical Bitcoin data…'}
 try{
  const result=await getHistoricalChartPoints(days);
  if(request!==marketChartRequest)return;
  const points=result.points,values=points.map(p=>Number(p[1])),low=Math.min(...values),high=Math.max(...values),spread=high-low||high*.01||1,pad=spread*.12,min=low-pad,max=high+pad;
  const coords=points.map((p,i)=>({x:i/(points.length-1)*900,y:238-((Number(p[1])-min)/(max-min))*220}));
  const path=coords.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join(' ');
  line.setAttribute('d',path);area.setAttribute('d',path+' L 900 250 L 0 250 Z');
  yAxis.replaceChildren();
  for(let i=0;i<4;i++){const value=max-(max-min)*i/3,label=document.createElement('span');label.textContent=chartMoney(value);yAxis.append(label)}
  const fmt=t=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',...(days===1?{hour:'numeric'}:{})}).format(new Date(t));
  xAxis.replaceChildren();const first=document.createElement('span'),last=document.createElement('span');first.textContent=fmt(points[0][0]);last.textContent=fmt(points[points.length-1][0]);xAxis.append(first,last);
  marketChartDays=days;
  document.querySelectorAll('[data-chart-days]').forEach(b=>{const active=Number(b.dataset.chartDays)===days;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active))});
  message.hidden=true;
  if(stamp)stamp.textContent='Source: '+result.provider+' · Bitcoin (BTC) historical price in USD · '+points.length+' data points · Last refreshed '+new Date().toLocaleTimeString()+'. Data may be delayed.';
 }catch(error){
  if(request!==marketChartRequest)return;
  if(hadChart&&line.getAttribute('d')){
   message.hidden=true;
   if(stamp)stamp.textContent='Historical data refresh failed. Showing the last successfully loaded chart; selected range was not changed.';
  }else{
   message.hidden=false;message.textContent='Historical market data is temporarily unavailable from CoinGecko and the fallback provider. No sample price data is shown.';
   if(stamp)stamp.textContent='Historical data unavailable. Please retry later.';
  }
 }
}
document.querySelectorAll('[data-chart-days]').forEach(button=>button.addEventListener('click',()=>{
 const days=Number(button.dataset.chartDays);if(![1,7,30].includes(days))return;
 loadHistoricalMarketChart(days);
}));
async function loadMarket(){
 const status=document.getElementById('explorerStatus'),marketStatus=document.querySelector('.last-updated b');
 try{
  const [gr,cr]=await Promise.all([
   fetch('https://api.coingecko.com/api/v3/global',{headers:{accept:'application/json'}}),
   fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=24h',{headers:{accept:'application/json'}})
  ]);
  if(!gr.ok||!cr.ok)throw new Error('HTTP '+(!gr.ok?gr.status:cr.status));
  const gj=await gr.json(),coins=await cr.json(),g=gj.data;
  if(!Array.isArray(coins)||!coins.length)throw new Error('No market data returned');
  allCoins=coins;lastLoaded=Date.now();renderSaved();
  setStat(0,compact(g.total_market_cap.usd),'Global crypto market cap');
  setStat(1,compact(g.total_volume.usd),'24-hour reported volume');
  setStat(2,g.market_cap_percentage.btc.toFixed(2)+'%','Bitcoin market share');
  setStat(3,new Intl.NumberFormat('en-US').format(g.active_cryptocurrencies),'Active cryptocurrencies');
  renderCoins(coins);
  if(status)status.textContent='Live · '+coins.length+' assets';
  if(marketStatus)marketStatus.textContent='Live market data · Updated '+new Date().toLocaleTimeString();
  let stamp=document.getElementById('marketStamp');if(!stamp){stamp=document.createElement('p');stamp.id='marketStamp';stamp.className='data-caption';document.querySelector('.market-stats')?.after(stamp)}
  stamp.replaceChildren(document.createTextNode('Source: '));const sourceLink=document.createElement('a');sourceLink.href='https://www.coingecko.com/';sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceLink.textContent='CoinGecko';sourceLink.style.color='#c47a45';stamp.append(sourceLink,document.createTextNode(' · Last refreshed '+new Date(lastLoaded).toLocaleTimeString()+' · Market data may be delayed.'));
  document.getElementById('marketError')?.remove();
 }catch(err){
  if(status)status.textContent='Market feed unavailable';
  if(marketStatus)marketStatus.textContent='Market feed unavailable';
  let msg=document.getElementById('marketError');if(!msg){msg=document.createElement('p');msg.id='marketError';msg.className='data-caption';document.querySelector('.market-stats')?.after(msg)}
  msg.textContent='CoinGecko data could not load (network or rate limit). Please try again later. No sample prices are shown.';
 }
}
loadMarket();
loadHistoricalMarketChart(7);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastLoaded>300000)loadMarket()});
setInterval(()=>{if(!document.hidden)loadMarket()},300000);
})();