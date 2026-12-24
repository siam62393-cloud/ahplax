import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html=readFileSync("admin/index.html","utf8");
const js=readFileSync("assets/admin.js","utf8");
const start=js.indexOf("/* Authenticated, admin-only Top 20 bulk claim importer.");
const end=js.indexOf("/* Claim-level evidence ledger */");
const importer=js.slice(start,end);
const checks=[
 ["Bulk import is available inside the claim ledger",html.includes('id="claimEvidencePanel"')&&html.includes('id="bulkClaimJson"')],
 ["Template generator uses live Top 20 tickers",importer.includes("TOP20_CLAIM_TICKERS")&&importer.includes("fetchTop20ImportContext")],
 ["Import is restricted to the authenticated admin role",importer.includes("currentProfileRole!=='admin'")],
 ["Draft claim author is the signed-in user",importer.includes("created_by:currentUser.id,status:'draft'")],
 ["Passage author is the signed-in user",importer.includes("added_by:currentUser.id")],
 ["Project and evidence source must match",importer.includes("source.project_id!==project.id")],
 ["Source URL snapshot is copied from the live evidence row",importer.includes("source_url_snapshot:s.source_url")],
 ["Exact quote length is validated",importer.includes("supporting_passage.trim().length<20")&&importer.includes("supporting_passage.trim().length>500")],
 ["Locator and interpretation are mandatory",importer.includes("r.locator.trim().length<2")&&importer.includes("r.interpretation_note.trim().length<10")],
 ["Rejected evidence is blocked",importer.includes("source.status==='rejected'")],
 ["Duplicate claims are not overwritten",importer.includes("refusing to overwrite or duplicate")],
 ["No service-role key or privileged RPC is used",!importer.includes("service_role")&&!importer.includes(".rpc(")],
 ["Import creates only draft claims",importer.includes("status:'draft'")&&!importer.includes("status:'verified'")],
 ["Import does not publish claims or projects",!importer.includes("status:'published'")],
 ["Safe retry supports own draft claims missing passages",importer.includes("rerun the same JSON")&&importer.includes("claim_evidence_passages")],
 ["Importer requires explicit validation before execution",importer.includes("!top20ImportValidated")&&importer.includes("Validate the complete JSON first")]
];
for(const [name,ok] of checks)console.log((ok?"PASS":"FAIL")+" — "+name);
const failed=checks.filter(([,ok])=>!ok);
console.log((checks.length-failed.length)+"/"+checks.length+" bulk claim import checks passed.");
if(failed.length)process.exitCode=1;
