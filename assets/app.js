(() => {
'use strict';
const sidebar=document.getElementById('sidebar'),overlay=document.getElementById('overlay'),toggle=document.getElementById('menuToggle');
const labels={compare:'Compare Projects',watchlist:'Watchlist',dashboard:'Dashboard',explore:'Explore Projects',trust:'Trust Intelligence',risk:'Risk Analysis',tokenomics:'Tokenomics',security:'Security & Audit',research:'Research',academy:'Alpha Academy',insights:'News & Insights',settings:'Settings',about:'About AhplaX',privacy:'Privacy Notice',terms:'Terms & Disclaimer'};
const pages=[...document.querySelectorAll('.page')],links=[...document.querySelectorAll('[data-page]')];
function closeMenu(){sidebar.classList.remove('open');overlay.classList.remove('show')}
function go(id){if(!labels[id])return;pages.forEach(p=>p.classList.toggle('active',p.id===id));links.forEach(a=>a.classList.toggle('active',a.dataset.page===id));history.replaceState(null,'','#'+id);closeMenu();window.scrollTo({top:0,behavior:'smooth'})}
links.forEach(a=>a.addEventListener('click',e=>{e.preventDefault();go(a.dataset.page)}));
toggle?.addEventListener('click',()=>{sidebar.classList.toggle('open');overlay.classList.toggle('show')});
overlay?.addEventListener('click',closeMenu);
document.getElementById('moreButton')?.addEventListener('click',()=>{sidebar.classList.add('open');overlay.classList.add('show')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
const hash=location.hash.slice(1);if(labels[hash])go(hash);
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
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastLoaded>300000)loadMarket()});
setInterval(()=>{if(!document.hidden)loadMarket()},300000);
})();