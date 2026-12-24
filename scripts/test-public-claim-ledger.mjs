import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page=readFileSync("research/research.js","utf8");
const html=readFileSync("research/index.html","utf8");
const css=readFileSync("research/research.css","utf8");
const checks=[
 ["Public library reads only the publication-gated claim view",page.includes("from('published_research_claims')")],
 ["Claim query is scoped to the selected published project",page.includes(".eq('project_id',projectId)")],
 ["Claim text is rendered as text, not HTML",page.includes("el('h3','',claim.claim_text)")],
 ["Supporting passage is rendered as text, not HTML",page.includes("el('blockquote','claim-excerpt','“'+p.supporting_passage+'”')")],
 ["Passage locator and interpretation are displayed",page.includes("Location: '+p.locator")&&page.includes("p.interpretation_note")],
 ["Official source link is validated before opening",page.includes("const href=safeUrl(p.source_url)")&&page.includes("rel='noopener noreferrer'")],
 ["Claim review date and evidence review due date are visible",page.includes("claim.claim_review_due_at")&&page.includes("p.evidence_review_due_at")],
 ["Only the gated view is used for public claims",!page.includes("from('research_claims')")&&!page.includes("from('claim_evidence_passages')")],
 ["No-results state explains that unapproved claims are withheld",page.includes("Pending, rejected or expired research is not displayed.")],
 ["Claim section renders even when no Trust Score assessment exists",page.includes("detail.append(await renderVerifiedClaims(p.id));if(!a)")],
 ["Public library has a research directory and detail container",html.includes('id="directory"')&&html.includes('id="detail"')],
 ["Claim evidence layout has responsive styling",css.includes(".claim-card")&&css.includes("@media(max-width:600px){.claim-card")]
];
for(const [name,ok] of checks) console.log((ok?"PASS":"FAIL")+" — "+name);
const failed=checks.filter(([,ok])=>!ok);
console.log((checks.length-failed.length)+"/"+checks.length+" public claim rendering checks passed.");
if(failed.length)process.exitCode=1;
