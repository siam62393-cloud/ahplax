(() => {
'use strict';
const sidebar=document.getElementById('sidebar'),overlay=document.getElementById('overlay'),toggle=document.getElementById('menuToggle');
const labels={dashboard:'Dashboard',explore:'Explore Projects',trust:'Trust Intelligence',risk:'Risk Analysis',tokenomics:'Tokenomics',security:'Security & Audit',research:'Research',academy:'Alpha Academy',insights:'News & Insights',settings:'Settings',about:'About AhplaX'};
const pages=[...document.querySelectorAll('.page')],links=[...document.querySelectorAll('[data-page]')];
function closeMenu(){sidebar.classList.remove('open');overlay.classList.remove('show')}
function go(id){if(!labels[id])return;pages.forEach(p=>p.classList.toggle('active',p.id===id));links.forEach(a=>a.classList.toggle('active',a.dataset.page===id));history.replaceState(null,'','#'+id);closeMenu();window.scrollTo({top:0,behavior:'smooth'})}
links.forEach(a=>a.addEventListener('click',e=>{e.preventDefault();go(a.dataset.page)}));
toggle.addEventListener('click',()=>{sidebar.classList.toggle('open');overlay.classList.toggle('show')});
overlay.addEventListener('click',closeMenu);
document.getElementById('moreButton').addEventListener('click',()=>{sidebar.classList.add('open');overlay.classList.add('show')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
const hash=location.hash.slice(1);if(labels[hash])go(hash);
function search(v){const q=v.trim().toLowerCase();if(!q)return;const match=Object.entries(labels).find(([id,label])=>id.includes(q)||label.toLowerCase().includes(q));if(match){go(match[0]);return}go('explore');const input=document.getElementById('projectFilter');if(input){input.value=v;input.dispatchEvent(new Event('input'))}}
['searchInput','mobileSearch'].forEach(id=>document.getElementById(id)?.addEventListener('keydown',e=>{if(e.key==='Enter')search(e.target.value)}));

// Public CoinGecko market data. No API key is embedded in this public website.
const money=n=>n==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:n>=100?0:2}).format(n);
const compact=n=>n==null?'—':'$'+new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(n);
const pct=n=>n==null?'—':(n>=0?'+':'')+n.toFixed(2)+'%';
const changeColor=n=>n>=0?'#20cb78':'#ff6868';
const statCards=[...document.querySelectorAll('.stat-card')];
function setStat(i,value,caption){if(!statCards[i])return;const strong=statCards[i].querySelector('strong'),span=statCards[i].querySelector('span');if(strong)strong.textContent=value;if(span)span.textContent=caption}
function renderCoins(coins){
 const rows=[...document.querySelectorAll('.coin-row')];
 coins.slice(0,5).forEach((coin,i)=>{const row=rows[i];if(!row)return;const name=row.querySelector('strong');if(name)name.innerHTML='';if(name){name.append(document.createTextNode(coin.name+' '));const ticker=document.createElement('small');ticker.textContent=coin.symbol.toUpperCase();name.append(ticker)}const value=row.querySelector('.coin-value');if(value){value.textContent=money(coin.current_price);value.title='24h: '+pct(coin.price_change_percentage_24h);value.style.color=changeColor(coin.price_change_percentage_24h||0)}});
 const area=document.getElementById('projectLiveList');if(area){area.replaceChildren();coins.forEach((coin,i)=>{const card=document.createElement('article');card.className='coin-row';const rank=document.createElement('b');rank.textContent='#'+(i+1);const img=document.createElement('img');img.src=coin.image;img.alt='';img.width=28;img.height=28;img.loading='lazy';img.style.borderRadius='50%';const name=document.createElement('strong');name.textContent=coin.name+' ('+coin.symbol.toUpperCase()+')';const details=document.createElement('div');details.style.cssText='display:flex;flex:1;flex-wrap:wrap;gap:8px;align-items:center';const price=document.createElement('span');price.className='coin-value';price.textContent=money(coin.current_price);const cap=document.createElement('small');cap.textContent='MCap '+compact(coin.market_cap);cap.style.color='#999';const volume=document.createElement('small');volume.textContent='Vol '+compact(coin.total_volume);volume.style.color='#999';const move=document.createElement('span');move.textContent=pct(coin.price_change_percentage_24h);move.style.color=changeColor(coin.price_change_percentage_24h||0);details.append(price,move,cap,volume);card.append(rank,img,name,details);area.append(card)})}
}
async function loadMarket(){
 const status=document.querySelector('.last-updated b');
 try{
  const [globalRes,coinRes]=await Promise.all([
   fetch('https://api.coingecko.com/api/v3/global',{headers:{accept:'application/json'}}),
   fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=24h',{headers:{accept:'application/json'}})
  ]);
  if(!globalRes.ok||!coinRes.ok)throw new Error('Market data provider temporarily unavailable');
  const globalJson=await globalRes.json(),coins=await coinRes.json(),g=globalJson.data;
  setStat(0,compact(g.total_market_cap.usd),'Global crypto market cap');
  setStat(1,compact(g.total_volume.usd),'24-hour reported volume');
  setStat(2,g.market_cap_percentage.btc.toFixed(2)+'%','Bitcoin market share');
  setStat(3,new Intl.NumberFormat('en-US').format(g.active_cryptocurrencies),'Active cryptocurrencies');
  renderCoins(coins);
  if(status)status.innerHTML='Live market data <i>●</i>';
  let stamp=document.getElementById('marketStamp');if(!stamp){stamp=document.createElement('p');stamp.id='marketStamp';stamp.className='data-caption';document.querySelector('.market-stats')?.after(stamp)}
  stamp.textContent='Market data by CoinGecko · Updated '+new Date().toLocaleTimeString()+' · Prices are indicative and may be delayed.';
 }catch(err){if(status)status.textContent='Market feed unavailable';let msg=document.getElementById('marketError');if(!msg){msg=document.createElement('p');msg.id='marketError';msg.className='data-caption';document.querySelector('.market-stats')?.after(msg)}msg.textContent='Live market feed could not load. Please refresh later. No sample prices are shown.'}
}
const explore=document.getElementById('explore');
if(explore&&!document.getElementById('projectLiveList')){
 const state=explore.querySelector('.empty-state');if(state){state.className='panel';state.innerHTML='<div class="panel-heading"><h2>Top 20 by market capitalization</h2><span class="data-caption">Live feed · CoinGecko</span></div><input id="projectFilter" aria-label="Filter projects" placeholder="Filter by project or ticker..." style="width:100%;padding:12px;background:#171717;border:1px solid #493728;border-radius:8px;color:white;margin-bottom:12px"><div id="projectLiveList"></div><p class="disclaimer">Market rank and price are market data, not a trust rating. AhplaX has not independently assessed these projects.</p>'}
}
document.getElementById('projectFilter')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('#projectLiveList .coin-row').forEach(row=>row.style.display=row.textContent.toLowerCase().includes(q)?'flex':'none')});
loadMarket();setInterval(loadMarket,60000);
})();