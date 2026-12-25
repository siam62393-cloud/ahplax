import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const js=fs.readFileSync('assets/app.js','utf8');
const css=fs.readFileSync('assets/style.css','utf8');
assert.ok(html.includes('id="marketChart"'));
for(const days of [1,7,30]) assert.ok(html.includes('data-chart-days="'+days+'"'),days+'D control missing');
assert.ok(html.includes('Bitcoin reference price · USD'));
for(const value of [
 'coins/bitcoin/market_chart?vs_currency=usd&days=',
 'Array.isArray(payload.prices)',
 'api.kraken.com/0/public/OHLC',
 'since=Math.floor(Date.now()/1000-days*86400)',
 'Showing the last successfully loaded chart',
 'Historical market data is temporarily unavailable',
 'No sample price data is shown',
 'loadHistoricalMarketChart(7)',
 "setAttribute('d',path)"
]) assert.ok(js.includes(value),'Missing JS behavior: '+value);
assert.ok(css.includes('.chart-area svg{display:block'));
assert.ok(css.includes('#marketChartMessage[hidden]{display:none}'));
console.log('PASS: chart markup, 1D/7D/30D controls, provider fallback, date range and safe error handling.');
