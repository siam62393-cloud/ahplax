# AhplaX Test-only Reviewer Invitation Rate Limit Endpoint — Security Audit

**Date:** 2026-12-24  
**Scope:** `reviewer-invite-rate-limit-test` Edge Function, deployed Supabase function source, admin UI caller, production invitation endpoint, and rate-limit migration.  
**Deployment observed:** ACTIVE, version 1, `verify_jwt=true`. Deployed source matched the repository source inspected for this audit.

## Executive summary

The endpoint has sound baseline controls for its intended low-risk test use: Supabase JWT verification is enabled; the handler independently validates the bearer token with `auth.getUser`; it reads the caller's current `profiles.role` from the database and permits only `admin`; and the handler calls only the rate-limit RPC. It does not invoke Supabase Auth invitation methods or any email-sending provider.

The test counter is logically isolated from the production invitation quota by deriving a synthetic UUID from a test namespace, authenticated admin ID, and caller-supplied test-run UUID. It nevertheless writes test rows into the same private rate-limit table through the same production RPC. This is quota-isolated, but not storage-isolated.

**Overall:** No critical or high-severity issue found in the inspected code. One medium operational-hardening issue and two low-priority hardening opportunities remain. This was a source/configuration audit, not a live authenticated penetration test.

## Control-by-control results

| Area | Result | Evidence / assessment |
|---|---|---|
| Supabase gateway authentication | PASS | Deployed function reports `verify_jwt=true`; invalid/missing JWTs are rejected at the gateway. |
| Handler token validation | PASS | Calls `auth.getUser(token)`; invalid or expired sessions return 401. |
| Admin authorization | PASS | Reads `profiles.role` using the caller's JWT and requires the database value to equal `admin`; other roles return 403. Does not trust user-editable metadata or a client-supplied role. |
| Origin / CORS | PASS with note | POST requires the exact GitHub Pages Origin. CORS is browser access control, not authentication; the actual security boundary remains JWT validation and the database role check. |
| HTTP method | PASS | Only POST is accepted (OPTIONS is handled for preflight). |
| Test bucket isolation | PASS, logical only | SHA-256 namespace derivation includes authenticated admin ID and test-run UUID; production limiter is keyed by the real admin UUID, while the test uses a synthetic UUID. A test run therefore does not normally consume the admin's production five-invitation quota. |
| RPC privilege boundary | PASS | The migration revokes RPC execution from PUBLIC, anon, and authenticated and grants it to service_role. The endpoint invokes it server-side with the service-role key. |
| Email-sending protection | PASS | The test handler contains no `inviteUserByEmail`, Auth admin invitation call, SMTP/provider call, or call to the production invite endpoint. It only consumes a synthetic rate-limit bucket and returns `email_sent:false`. |
| Fail-closed behavior | PASS | Missing limiter result or RPC error returns 503 rather than treating the test request as allowed. |
| Input validation | PASS with note | Requires a valid UUID test-run ID and parses JSON; request size and content-type are not explicitly bounded/validated. |

## Findings

### MEDIUM — Test buckets share the production limiter table and have no cleanup policy

The synthetic ID prevents normal test runs from consuming the live administrator quota, but every distinct admin/test-run pair creates a row in `private.reviewer_invite_rate_limits`. The inspected migration and endpoint show no TTL cleanup or test-row deletion. Repeated runs with fresh UUIDs can therefore grow the same table used by real invitation limits. This is not an unauthenticated exposure—the endpoint requires an admin—but it increases storage and maintenance risk if an admin account is misused or automated tests are run frequently.

**Recommended remediation:** use a dedicated private test-counter table and narrowly scoped test RPC, or add a safe cleanup policy that deletes only expired synthetic test rows. Keep the production limiter table free of test data. Add a bounded test-run policy and monitor table growth.

### LOW — Request body size and content type are not explicitly constrained

The handler calls `req.json()` without checking `Content-Type` or enforcing a small body-size limit. Authentication substantially reduces exposure, but explicit bounds are good defensive practice.

**Recommended remediation:** require `application/json`, reject an excessive `Content-Length` (and/or read with a strict byte limit), and reject unexpected body properties.

### LOW — Test-run replay is not distinguished from a new run

The caller supplies `test_run_id`. Reusing the same UUID reuses the same synthetic bucket for the current 15-minute window, so a repeated test may immediately return 429. This does not affect the production quota or send email, but can confuse operators.

**Recommended remediation:** document that every run must use a fresh cryptographically random UUID (the current admin UI uses `crypto.randomUUID()`), and show a clear replay/previous-run message. A server-created test-run record would provide stronger lifecycle control.

## Explicitly verified separation from invitation sending

The production endpoint calls `adminClient.auth.admin.inviteUserByEmail(...)`. The test-only endpoint does not. The test-only endpoint calls only `consume_reviewer_invite_rate_limit` using the synthetic bucket ID. No invitation email or reviewer account creation is performed by this test endpoint.

## Limitations

- No authenticated live HTTP test was run during this audit because no administrator session token was available to the audit process.
- Therefore, 401/403/200/429 behavior was assessed from deployed configuration and source, not independently observed through authenticated requests.
- No email delivery test was performed; the absence of email-sending calls was established by source inspection.
- Supabase Security Advisor separately reports `auth_leaked_password_protection` as disabled. This is an existing project-level warning, not a defect specific to this endpoint.

## Recommended next steps

1. Keep the endpoint restricted to admins and `verify_jwt=true`.
2. Separate test counters from the production rate-limit table and implement cleanup.
3. Add request-size/content-type validation.
4. Run authenticated positive/negative HTTP tests (admin, reviewer, reader, invalid JWT, wrong Origin) and confirm five 200 responses followed by a sixth 429 with `Retry-After`.
