import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync("supabase/functions/invite-reviewer/index.ts", "utf8");
const admin = readFileSync("assets/admin.js", "utf8");
const html = readFileSync("admin/index.html", "utf8");
const browserConfig = readFileSync("assets/supabase-config.js", "utf8");
const limiterMigration = readFileSync("supabase/migrations/0018_reviewer_invitation_rate_limit.sql", "utf8");
const testEdge = readFileSync("supabase/functions/reviewer-invite-rate-limit-test/index.ts", "utf8");
const testLimiterMigration = readFileSync("supabase/migrations/0019_isolate_reviewer_invite_test_rate_limit.sql", "utf8");

const checks = [
  ["Only POST requests are accepted", /if \(req\.method !== "POST"\)[\s\S]*?405/.test(edge)],
  ["CORS is restricted to the AhplaX Pages origin", /Access-Control-Allow-Origin": "https:\/\/siam62393-cloud\.github\.io"/.test(edge) && /origin !== "https:\/\/siam62393-cloud\.github\.io"[\s\S]*?403/.test(edge)],
  ["A bearer session is required", /authorization\?\.startsWith\("Bearer "\)/.test(edge)],
  ["The bearer token is validated with Auth getUser", /auth\.getUser\(token\)/.test(edge)],
  ["The database profile role, not user metadata, authorizes Admin", /from\("profiles"\)[\s\S]*?select\("role"\)[\s\S]*?profile\?\.role !== "admin"/.test(edge)],
  ["Email input is length-limited and structurally validated", /email\.length > 254/.test(edge) && /emailParts = email\.split\("@"\)/.test(edge) && /hasWhitespace/.test(edge)],
  ["Invitation uses the Auth Admin API server-side", /auth\.admin\.inviteUserByEmail\(email/.test(edge)],
  ["Invitation redirect points to the Admin Console", /redirectTo: "https:\/\/siam62393-cloud\.github\.io\/ahplax\/admin\//.test(edge)],
  ["New profile is assigned the Reviewer role", /from\("profiles"\)[\s\S]*?update\(\{ role: "reviewer" \}\)/.test(edge)],
  ["Role assignment failure is reported distinctly", /roleAssigned: false/.test(edge)],
  ["Invitation limit is five attempts per 15-minute window", /limit: 5/.test(edge) && /window_seconds: 900/.test(edge)],
  ["Rate limiting uses the server-side database RPC", /rpc\(\s*"consume_reviewer_invite_rate_limit"/.test(edge)],
  ["Rate limit responses use HTTP 429 and Retry-After", /status: 429/.test(edge) && /"Retry-After": String\(retryAfter\)/.test(edge)],
  ["Rate limiter outages fail closed", /rateLimitError \|\| !rateLimit[\s\S]*?503/.test(edge)],
  ["Rate limit counter is atomic per admin and time window", /primary key \(admin_id, window_start\)/i.test(limiterMigration) && /on conflict \(admin_id, window_start\)[\s\S]*?request_count = limits\.request_count \+ 1/i.test(limiterMigration)],
  ["Only service_role can execute the rate-limit RPC", /revoke execute on function public\.consume_reviewer_invite_rate_limit\(uuid\) from public, anon, authenticated/i.test(limiterMigration) && /grant execute on function public\.consume_reviewer_invite_rate_limit\(uuid\) to service_role/i.test(limiterMigration)],
  ["Request body accepts only email and optional name, not a password", /let body: \{ email\?: unknown; name\?: unknown \}/.test(edge) && !/body\.password/.test(edge)],
  ["Admin UI invokes the server-side function", /functions\.invoke\('invite-reviewer'/.test(admin)],
  ["Invitation form is present", /id="reviewerInviteForm"/.test(html)],
  ["Service-role secret is absent from browser files", !/SERVICE_ROLE_KEY|SECRET_KEYS|sb_secret_/.test(admin + browserConfig)],
  ["Browser config uses a publishable key", /sb_publishable_/.test(browserConfig)],
];

checks.push(
  ["Test endpoint uses its own dedicated database RPC", testEdge.includes('"consume_reviewer_invite_test_rate_limit"') && !testEdge.includes('"consume_reviewer_invite_rate_limit"')],
  ["Test counters use a separate private table", testLimiterMigration.includes("create table if not exists private.reviewer_invite_test_rate_limits")],
  ["Test counter rows are cleaned after 24 hours", testLimiterMigration.includes("created_at < clock_timestamp() - interval '24 hours'")],
  ["Unique test runs are capped at 20 per rolling day", testLimiterMigration.includes("v_active_runs >= 20")],
  ["Only service_role can execute the test RPC", testLimiterMigration.includes("revoke execute on function public.consume_reviewer_invite_test_rate_limit(uuid, uuid) from public, anon, authenticated") && testLimiterMigration.includes("grant execute on function public.consume_reviewer_invite_test_rate_limit(uuid, uuid) to service_role")],
  ["Test table is inaccessible to client roles", testLimiterMigration.includes("revoke all on table private.reviewer_invite_test_rate_limits from public, anon, authenticated, service_role")],
  ["Test endpoint requires application/json", testEdge.includes('contentType !== "application/json"')],
  ["Test endpoint enforces a 1 KB streamed body limit", testEdge.includes("MAX_BODY_BYTES = 1024") && testEdge.includes("total > MAX_BODY_BYTES")],
  ["Test endpoint rejects unexpected JSON fields", testEdge.includes('keys.length !== 1 || keys[0] !== "test_run_id"')],
  ["Test endpoint never invokes Auth invitation or email APIs", !testEdge.includes("inviteUserByEmail") && !testEdge.includes("sendEmail")],
  ["Test endpoint explicitly reports that no email was sent", testEdge.includes("email_sent: false")],
  ["Admin test creates one isolated UUID per run", /const runId=crypto\\.randomUUID\\(\\)/.test(admin) && /test_run_id:runId/.test(admin)],
  ["Admin test sends exactly six sequential requests", /for\\(let attempt=1;attempt<=6;attempt\\+\\+\\)/.test(admin)],
  ["Admin test requires HTTP 200 for requests one through five", /attempt<=6[\\s\\S]*?data\\?\\.status===200[\\s\\S]*?data\\?\\.allowed===true/.test(admin)],
  ["Admin test requires HTTP 429 on request six", /attempt===6 && status===429/.test(admin)],
  ["Admin test validates remaining quota counts down from four", /remaining===4-i/.test(admin)],
  ["Admin UI reports isolated test success without email or production quota use", /PASS — requests 1–5 returned HTTP 200; request 6 returned HTTP 429\\. Isolated test bucket only; no invitation email sent and live invitation quota unchanged\\./.test(admin)],
  ["Admin test calls only the dedicated test endpoint", /functions\\.invoke\\('reviewer-invite-rate-limit-test'/.test(admin) && !/functions\\.invoke\\('invite-reviewer-rate-limit-test'/.test(admin)],
);

for (const [name, passed] of checks) {
  console.log((passed ? "PASS" : "FAIL") + " — " + name);
}
const failed = checks.filter(([, passed]) => !passed);
console.log((checks.length - failed.length) + "/" + checks.length + " static security/functionality checks passed.");
if (failed.length) process.exitCode = 1;

// Includes isolated test-endpoint storage, request-size, content-type, and email-safety assertions.
