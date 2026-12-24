import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const allowedOrigin = "https://siam62393-cloud.github.io";
const MAX_BODY_BYTES = 1024;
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

async function readBoundedJson(req: Request): Promise<unknown> {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("empty");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error("too_large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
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

  const contentType = req.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return json({ error: "Content-Type must be application/json." }, 415);
  const declaredLength = req.headers.get("Content-Length");
  if (declaredLength !== null && (!/^\\d+$/.test(declaredLength) || Number(declaredLength) > MAX_BODY_BYTES)) {
    return json({ error: "Request body exceeds the 1 KB limit or has an invalid length." }, 413);
  }

  let body: unknown;
  try {
    body = await readBoundedJson(req);
  } catch (error) {
    if (error instanceof Error && error.message === "too_large") {
      return json({ error: "Request body exceeds the 1 KB limit." }, 413);
    }
    return json({ error: "Request body must be valid JSON." }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "Request body must be a JSON object." }, 400);
  }
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== "test_run_id") {
    return json({ error: "Only the test_run_id field is accepted." }, 400);
  }
  const testRunId = (body as { test_run_id?: unknown }).test_run_id;
  if (!isUuid(testRunId)) return json({ error: "A valid test_run_id UUID is required." }, 400);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: rateLimit, error: rateLimitError } = await adminClient.rpc(
    "consume_reviewer_invite_test_rate_limit",
    { p_admin_id: userData.user.id, p_test_run_id: testRunId },
  );
  if (rateLimitError || !rateLimit) return json({ error: "Test rate limit service unavailable; test failed closed." }, 503);

  if (rateLimit.allowed !== true) {
    const retryAfter = Math.max(1, Number(rateLimit.retry_after_seconds) || 1);
    const dailyCap = rateLimit.reason === "daily_test_run_limit";
    return json({
      allowed: false,
      status: 429,
      limit: 5,
      window_seconds: 900,
      remaining: 0,
      retry_after_seconds: retryAfter,
      reason: rateLimit.reason ?? "test_run_rate_limit",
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
