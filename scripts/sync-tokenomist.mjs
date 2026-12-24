import fs from 'node:fs/promises';
import path from 'node:path';

const API='https://api.tokenomist.ai/v4';
const API_KEY=process.env.TOKENOMIST_API_KEY;
const LICENSE_OK=process.env.TOKENOMIST_PUBLIC_REDISTRIBUTION_APPROVED==='true';
const OUT=process.env.TOKENOMIST_CANDIDATE_OUTPUT||'data/token-unlock-candidates.json';
const TOP20=[
 ['BTC','Bitcoin'],['ETH','Ethereum'],['USDT','Tether'],['USDC','USDC'],
 ['BNB','BNB'],['XRP','XRP'],['SOL','Solana'],['FIGR_HELOC','Figure Heloc'],
 ['TRX','TRON'],['AVAX','Avalanche'],['DOGE','Dogecoin'],['LEO','UNUS SED LEO'],
 ['XMR','Monero'],['DOT','Polkadot'],['POL','POL'],['LINK','Chainlink'],
 ['XLM','Stellar'],['USDS','USDS'],['USDE','USDe'],['DAI','Dai']
];
const isoDate=d=>d.toISOString().slice(0,10);
const today=new Date();const start=isoDate(today);const end=isoDate(new Date(today.getTime()+365*86400000));
const fail=(m)=>{throw new Error(m)};
function decimalString(value){
 if(typeof value==='string'){
  const v=value.trim(); if(!/^\\d+(?:\\.\\d+)?$/.test(v))return null;
  const [whole,fraction='']=v.split('.'); if(whole.length>30||fraction.length>30||!/[1-9]/.test(v))return null; return v;
 }
 if(typeof value==='number'&&Number.isFinite(value)){if(Number.isInteger(value)&&!Number.isSafeInteger(value))return null;return decimalString(String(value));}
 return null;
}
if(!LICENSE_OK){console.log('SKIP: TOKENOMIST_PUBLIC_REDISTRIBUTION_APPROVED is not true; no API call made.');process.exit(0)}
if(!API_KEY)fail('TOKENOMIST_API_KEY secret is missing.');
async function getJson(url){
 const res=await fetch(url,{headers:{'x-api-key':API_KEY,accept:'application/json'},signal:AbortSignal.timeout(30000)});
 if(!res.ok)fail('Tokenomist API returned HTTP '+res.status+' for '+new URL(url).pathname);
 const body=await res.json();
 if(!body||body.status===false||!Array.isArray(body.data))fail('Unexpected Tokenomist API response schema.');
 return body;
}
const tokenResponse=await getJson(API+'/token/list');
const tokens=tokenResponse.data;
if(!tokens.length)fail('Token list is empty; refusing to publish an empty successful sync.');
const candidates=[],unmatched=[],ambiguous=[];
for(const [ticker,expectedName] of TOP20){
 const matches=tokens.filter(t=>String(t.symbol||'').toUpperCase()===ticker);
 if(matches.length!==1){(matches.length?ambiguous:unmatched).push({ticker,expectedName,match_count:matches.length});continue}
 const token=matches[0],tokenId=token.tokenId??token.id??token.tokenID;
 if(tokenId==null||String(tokenId).trim()===''){unmatched.push({ticker,expectedName,reason:'Token list record has no token identifier'});continue}
 const url=new URL(API+'/unlock/events');
 url.searchParams.set('tokenId',String(tokenId));url.searchParams.set('start',start);url.searchParams.set('end',end);
 const response=await getJson(url.toString());
 for(const [idx,event] of response.data.entries()){
  const date=event.unlockDate;
  const timestamp=Date.parse(date);
  const amount=decimalString(event.cliffUnlocks?.cliffAmount);
  if(!date||!Number.isFinite(timestamp)||!amount)continue;
  const allocations=Array.isArray(event.cliffUnlocks?.allocationBreakdown)?event.cliffUnlocks.allocationBreakdown:[];
  const eventId=[ticker,String(date),amount,String(idx)].join(':');
  candidates.push({
   candidate_id:eventId,ticker,project_name:event.tokenName||token.name||expectedName,
   symbol:String(token.symbol||ticker).toUpperCase(),
   provider_event_symbol:String(event.tokenSymbol||'').toUpperCase()||null,
   tokenomist_token_id:String(tokenId),unlock_date:new Date(timestamp).toISOString(),
   token_amount:amount,allocation_breakdown:allocations.map(a=>({
    allocation:a.allocationName||a.standardAllocationName||null,
    amount:Number.isFinite(Number(a.cliffAmount))?Number(a.cliffAmount):null,
    precision:a.unlockPrecision||null
   })),
   precision:allocations.map(a=>a.unlockPrecision).filter(Boolean).join(', ')||'not supplied',
   source_type:event.dataSource||'Tokenomist API',
   source_label:event.dataSource||null,
   provider_updated_at:event.latestUpdateDate||null,
   provider:'Tokenomist',
   retrieved_at:new Date().toISOString(),
   review_status:'pending_review',
   public_eligible:false
  });
 }
}
if(ambiguous.length)console.error('Ambiguous symbol matches:',JSON.stringify(ambiguous));
if(unmatched.length)console.warn('No unique Tokenomist mapping for:',JSON.stringify(unmatched));
const unique=new Map();
for(const e of candidates)unique.set(e.candidate_id,e);
const result={
 schema_version:'1.1',provider:'Tokenomist API',redistribution_approved:true,license_gate_variable:'TOKENOMIST_PUBLIC_REDISTRIBUTION_APPROVED',generated_at:new Date().toISOString(),
 requested_window:{start,end},top20_requested:TOP20.length,
 matched_projects:TOP20.length-unmatched.length-ambiguous.length,
 unmatched,ambiguous,review_policy:'Imported provider records are candidates only. They are never auto-verified or made public. Independent reviewer must verify project mapping, source evidence, event and licence scope.',
 events:[...unique.values()].sort((a,b)=>a.unlock_date.localeCompare(b.unlock_date)||a.ticker.localeCompare(b.ticker))
};
if(!result.events.length)fail('No valid unlock events returned; previous candidate file was left unchanged.');
const output=path.resolve(OUT);await fs.mkdir(path.dirname(output),{recursive:true});
const tmp=output+'.tmp';await fs.writeFile(tmp,JSON.stringify(result,null,2)+'\n',{mode:0o600});await fs.rename(tmp,output);
console.log('Tokenomist sync complete: '+result.events.length+' candidate events from '+result.matched_projects+' uniquely mapped projects. Nothing was published to the public calendar.');
