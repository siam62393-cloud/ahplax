import fs from 'node:fs';
import assert from 'node:assert/strict';

const html=fs.readFileSync('admin/index.html','utf8');
const js=fs.readFileSync('assets/admin.js','utf8');
const section=html.slice(html.indexOf('ownership-panel'),html.indexOf('<div class="workspace">',html.indexOf('ownership-panel')));
assert.ok(section.includes('top20OwnershipSummary'),'summary container exists');
assert.ok(section.includes('top20OwnershipList'),'list container exists');
assert.ok(section.includes('refreshTop20Ownership'),'manual refresh control exists');
assert.ok(section.includes('top20OwnershipMessage'),'status/error message exists');

const start=js.indexOf('const TOP20_OWNERSHIP_SOURCES=[');
const end=js.indexOf("\n$('refreshTop20Ownership').addEventListener",start);
assert.ok(start>=0&&end>start,'ownership module exists');
const moduleText=js.slice(start,end);
const ids=[...moduleText.matchAll(/\['[A-Z_]+','([0-9a-f-]{36})'\]/g)].map(x=>x[1]);
assert.equal(ids.length,20,'exactly 20 source IDs configured');
assert.equal(new Set(ids).size,20,'source IDs are unique');
assert.match(moduleText,/try\s*\{/,'load path catches runtime errors');
assert.match(moduleText,/catch\(error\)/,'load path renders errors');
assert.match(moduleText,/finally\s*\{/,'loading state always resets');
assert.match(moduleText,/missing:\s*true/,'missing source records are represented');
assert.match(moduleText,/NOT ASSESSED/,'unknown confidence has a visible fallback');
assert.match(moduleText,/Not recorded — ownership basis needs review/,'missing basis has a visible fallback');
assert.match(moduleText,/Not recorded — limitations need review/,'missing limitations have a visible fallback');
assert.match(moduleText,/new URL\(item\.source_url\)/,'source links are URL parsed before display');
assert.match(moduleText,/button\.disabled=true/,'refresh control is disabled during loading');
assert.match(moduleText,/counts\.missing/,'missing records are counted');
console.log('PASS: Top 20 ownership panel static QA (14 assertions)');
