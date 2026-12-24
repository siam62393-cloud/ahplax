import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const allowedOrigin = "https://siam62393-cloud.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const json = (body: Record<string, unknown>, status = 200, extra: Record<string,string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, ...extra, "Content-Type": "application/json" },
  });

function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

// A unique synthetic limiter identity per administrator + test run.
// This uses the production RPC but cannot consume the administrator's live invitation quota.
async function testBucketId(adminId: string, runId: string): Promise<string> {
  const input = new TextEncoder().encode(`ahplax-reviewer-invite-test:${adminId}:${runId}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input)).slice(0, 16);
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (req.headers.get("Origin") !== allowedOrigin) return json({ error: "Origin not allowed." }, 403);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "A signed-in administrator session is required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: "Server configuration is incomplete." }, 500);

  const token = authorization.slice("Bearer ".length);
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) return json({ error: "Session is invalid or expired." }, 401);

  const { data: profile, error: profileError } = await userClient
    .from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
  if (profileError || profile?.role !== "admin") return json({ error: "Only an AhplaX administrator can run this test." }, 403);

  let body: { test_run_id?: unknown };
  try { body = await req.json(); } catch { return json({ error: "Request body must be valid JSON." }, 400); }
  if (!isUuid(body.test_run_id)) return json({ error: "A valid test_run_id UUID is required." }, 400);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const bucketId = await testBucketId(userData.user.id, body.test_run_id);
  const { data: rateLimit, error: rateLimitError } = await adminClient.rpc(
    "consume_reviewer_invite_rate_limit",
    { p_admin_id: bucketId },
  );
  if (rateLimitError || !rateLimit) return json({ error: "Rate limit service unavailable; test failed closed." }, 503);

  if (rateLimit.allowed !== true) {
    const retryAfter = Math.max(1, Number(rateLimit.retry_after_seconds) || 1);
    return json({
      allowed: false,
      status: 429,
      limit: 5,
      window_seconds: 900,
      remaining: 0,
      retry_after_seconds: retryAfter,
      email_sent: false,
      test_only: true,
    }, 429, { "Retry-After": String(retryAfter) });
  }

  return json({
    allowed: true,
    status: 200,
    limit: 5,
    window_seconds: 900,
    remaining: rateLimit.remaining,
    email_sent: false,
    test_only: true,
  });
});
