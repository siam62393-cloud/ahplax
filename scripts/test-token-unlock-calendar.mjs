import fs from 'node:fs';
import assert from 'node:assert/strict';

const feed=JSON.parse(fs.readFileSync('data/token-unlocks.json','utf8'));
const app=fs.readFileSync('assets/app.js','utf8');
assert.equal(feed.schema_version,'1.0','schema version must be 1.0');
assert.ok(Array.isArray(feed.events),'events must be an array');

const required=['event_id','project_id','project_name','symbol','project_verified','unlock_date','token_amount','allocation','source_url','source_type','precision','review_status','source_checked_at','reviewed_at','review_due_at','reviewer_id'];
const ids=new Set();
const now=Date.now();
for(const [index,event] of feed.events.entries()){
  for(const key of required) assert.ok(event[key]!==undefined&&event[key]!==null&&event[key]!=='',`event ${index+1}: missing ${key}`);
  assert.equal(event.project_verified,true,`event ${index+1}: project must be verified`);
  assert.equal(event.review_status,'verified',`event ${index+1}: independent review must be verified`);
  assert.ok(Number.isFinite(Number(event.token_amount))&&Number(event.token_amount)>0,`event ${index+1}: token amount must be positive`);
  assert.ok(/^https:\/\//i.test(event.source_url),`event ${index+1}: source URL must use HTTPS`);
  assert.ok(/^\d{4}-\d{2}-\d{2}(T.*Z)?$/.test(event.unlock_date),`event ${index+1}: unlock date must be ISO UTC`);
  assert.ok(Date.parse(event.unlock_date)>=Date.parse(new Date().toISOString().slice(0,10)),`event ${index+1}: only upcoming events may be published`);
  for(const field of ['source_checked_at','reviewed_at','review_due_at']) assert.ok(Number.isFinite(Date.parse(event[field])),`event ${index+1}: invalid ${field}`);
  assert.ok(Date.parse(event.review_due_at)>now,`event ${index+1}: review has expired`);
  assert.ok(typeof event.reviewer_id==='string'&&event.reviewer_id.trim(),`event ${index+1}: reviewer id required`);
  assert.ok(!ids.has(event.event_id),`event ${index+1}: duplicate event_id`);
  ids.add(event.event_id);
}
assert.ok(app.includes("e.project_verified===true&&e.review_status==='verified'"),'browser must enforce verified project and review status');
assert.ok(app.includes('due>now'),'browser must exclude expired review records');
assert.ok(app.includes('Number(e.token_amount)>0'),'browser must exclude invalid token amounts');
assert.ok(app.includes('/^https:\\/\\//i.test(e.source_url)'),'browser must require HTTPS source links');
console.log(`Token Unlock Calendar QA PASS — ${feed.events.length} verified event records validated.`);
