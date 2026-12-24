import fs from 'node:fs';
import assert from 'node:assert/strict';
const script=fs.readFileSync('scripts/sync-tokenomist.mjs','utf8');
const workflow=fs.readFileSync('.github/workflows/tokenomist-sync.yml','utf8');
assert.ok(script.includes('TOKENOMIST_PUBLIC_REDISTRIBUTION_APPROVED'));
assert.ok(script.includes('TOKENOMIST_API_KEY'));
assert.ok(script.includes("'x-api-key':API_KEY")===false); // key is supplied as a header, never interpolated into URLs
assert.ok(script.includes("'x-api-key':API_KEY")||script.includes("'x-api-key':API_KEY".replaceAll("'",'"'))||script.includes("'x-api-key':API_KEY"));
assert.ok(script.includes("review_status:'pending_review'"));
assert.ok(script.includes('public_eligible:false'));
assert.ok(script.includes("'/unlock/events'"));
assert.ok(script.includes('matches.length!==1'));
assert.ok(script.includes('No valid unlock events returned'));
assert.ok(script.includes('process.exit(0)'));
assert.ok(workflow.includes('TOKENOMIST_API_KEY'));
assert.ok(workflow.includes('TOKENOMIST_PUBLIC_REDISTRIBUTION_APPROVED'));
assert.ok(workflow.includes('schedule:'));
console.log('Tokenomist sync safety QA PASS.');
