import assert from 'node:assert/strict';
const ranges=[{days:1,interval:5},{days:7,interval:60},{days:30,interval:240}];
const timeout=15000;
async function getJson(url){
 const response=await fetch(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(timeout)});
 if(!response.ok)throw new Error('HTTP '+response.status);
 return response.json();
}
let failures=0;
for(const range of ranges){
 const {days,interval}=range;
 let provider='CoinGecko',points=[];
 try{
  const data=await getJson('https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days='+days);
  points=Array.isArray(data.prices)?data.prices.filter(p=>Array.isArray(p)&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1]))&&Number(p[1])>0):[];
  if(points.length<2)throw new Error('CoinGecko returned fewer than two valid price points');
 }catch(cgError){
  provider='Kraken';
  try{
   const since=Math.floor(Date.now()/1000-days*86400);
   const data=await getJson('https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval='+interval+'&since='+since);
   if(data.error?.length)throw new Error(data.error.join(', '));
   const key=Object.keys(data.result||{}).find(k=>k!=='last');
   const candles=key?data.result[key]:[];
   points=Array.isArray(candles)?candles.slice(0,-1).map(c=>[Number(c[0])*1000,Number(c[4])]).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[1]>0):[];
   if(points.length<2)throw new Error('Kraken returned fewer than two valid candles');
  }catch(krakenError){
   failures++;
   console.error('FAIL '+days+'D: CoinGecko '+cgError.message+'; Kraken '+krakenError.message);
   continue;
  }
 }
 const first=points[0][0],last=points[points.length-1][0],now=Date.now();
 const spanHours=(last-first)/3600000;
 if(last>now+3600000||last<now-2*86400000||spanHours<Math.min(days*24*.5,6)){
  failures++;console.error('FAIL '+days+'D: '+provider+' data range is incomplete or stale ('+points.length+' points; '+spanHours.toFixed(1)+'h span).');continue;
 }
 console.log('PASS '+days+'D: '+provider+' returned '+points.length+' valid BTC price points across '+spanHours.toFixed(1)+' hours.');
}
if(failures)process.exitCode=1;
else console.log('PASS: all 1D, 7D and 30D live historical API checks succeeded.');
