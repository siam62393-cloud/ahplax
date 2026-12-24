import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html=readFileSync("admin/index.html","utf8");
const js=readFileSync("assets/admin.js","utf8");
const checks=[
 ["Bulk import is available only inside the claim ledger",html.includes('id="claimEvidencePanel"')&&html.includes('id="bulkClaimJson"')],
 ["Template generator uses live Top 20 tickers",js.includes("TOP20_CLAIM_TICKERS")&&js.includes("fetchTop20ImportContext")],
 ["Import is restricted to the authenticated admin role",js.includes("currentProfileRole!=='admin'")],
 ["Draft claim author is the signed-in user",js.includes("created_by:currentUser.id,status:'draft'")],
 ["Passage author is the signed-in user",js.includes("added_by:currentUser.id")],
 ["Project and evidence source must match",js.includes("source.project_id!==project.id")],
 ["Source URL snapshot is copied from the live evidence row",js.includes("source_url_snapshot:s.source_url")],
 ["Exact quote length is validated",js.includes("supporting_passage.trim().length<20")&&js.includes("supporting_passage.trim().length>500")],
 ["Locator and interpretation are mandatory",js.includes("r.locator.trim().length<2")&&js.includes("r.interpretation_note.trim().length<10")],
 ["Rejected evidence is blocked",js.includes("source.status==='rejected'")],
 ["Duplicate claims are not overwritten",js.includes("refusing to overwrite or duplicate")],
 ["No service-role key or privileged RPC is used",!js.includes("service_role")&&!js.includes("rpc(")],
 ["Import creates only draft claims",js.includes("status:'draft'")&&!js.includes("status:'verified'")],
 ["Import does not publish claims or projects",!js.includes("update({status:'published'})")],
 ["Safe retry supports own draft claims missing passages",js.includes("rerun the same JSON")&&js.includes("claim_evidence_passages").],
 ["Importer requires explicit validation before execution",js.includes("!top20ImportValidated")&&js.includes("Validate the complete JSON first")]
];
for(const [name,ok] of checks)console.log((ok?"PASS":"FAIL")+" — "+name);
const failed=checks.filter(([,ok])=>!ok);
console.log((checks.length-failed.length)+"/"+checks.length+" bulk claim import checks passed.");
if(failed.length)process.exitCode=1;
