import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://siam62393-cloud.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const origin = req.headers.get("Origin");
  if (origin !== "https://siam62393-cloud.github.io") {
    return json({ error: "Origin not allowed." }, 403);
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "A signed-in administrator session is required." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({
      error: "Server configuration is incomplete. Confirm the standard Supabase Edge Function environment variables are available; never add a secret key to the website.",
    }, 500);
  }

  const token = authorization.slice("Bearer ".length);
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) return json({ error: "Session is invalid or expired." }, 401);

  const { data: profile, error: profileError } = await userClient
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError || profile?.role !== "admin") {
    return json({ error: "Only an AhplaX administrator can invite reviewers." }, 403);
  }

  let body: { email?: unknown; name?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const emailParts = email.split("@");
  const domainParts = emailParts[1]?.split(".") ?? [];
  const hasWhitespace = [...email].some((character) => character.trim() === "");
  if (email.length > 254 || emailParts.length !== 2 || !emailParts[0] || domainParts.length < 2 || domainParts.some((part) => !part) || hasWhitespace) {
    return json({ error: "Enter a valid reviewer email address." }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Fail closed: never send an invitation if the database limiter cannot be checked.
  const { data: rateLimit, error: rateLimitError } = await adminClient.rpc(
    "consume_reviewer_invite_rate_limit",
    { p_admin_id: userData.user.id },
  );
  if (rateLimitError || !rateLimit) {
    return json({ error: "Invitation rate limit service is temporarily unavailable. Please try again later." }, 503);
  }

  if (rateLimit.allowed !== true) {
    const retryAfter = Math.max(1, Number(rateLimit.retry_after_seconds) || 1);
    return new Response(JSON.stringify({
      error: "Too many reviewer invitations. Try again after the current 15-minute window.",
      limit: 5,
      window_seconds: 900,
      retry_after_seconds: retryAfter,
    }), {
      status: 429,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Retry-After": String(retryAfter),
      },
    });
  }

  const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    data: name ? { name } : {},
    redirectTo: "https://siam62393-cloud.github.io/ahplax/admin/",
  });
  if (inviteError || !inviteData.user) {
    return json({ error: inviteError?.message || "Supabase did not return the invited user." }, 400);
  }

  const { data: assignedProfile, error: roleError } = await adminClient
    .from("profiles")
    .update({ role: "reviewer" })
    .eq("id", inviteData.user.id)
    .select("id")
    .maybeSingle();
  if (roleError || !assignedProfile) {
    return json({
      invited: true,
      roleAssigned: false,
      email,
      error: "Invitation was sent, but Reviewer role assignment failed. Do not approve evidence until an administrator confirms the profile role.",
    }, 202);
  }

  return json({
    invited: true,
    roleAssigned: true,
    email,
    message: "Reviewer invitation sent. The invited person must accept the email invitation and sign in with their own account.",
    rate_limit: { limit: 5, window_seconds: 900, remaining: rateLimit.remaining },
  });
});
