# AhplaX Admin Setup (MVP)

The admin interface lives at **/admin/**. It is a static browser app protected by Supabase Auth plus a database role check and Row Level Security (RLS). It is not usable until the steps below are completed.

## 1. Create the Supabase project

1. Create a Supabase project in your own account.
2. Open **Project Settings → API** (or API Keys).
3. Copy the Project URL and the public **anon/publishable** key.
4. In this repository, edit `assets/supabase-config.js` and replace the two placeholder values.
5. The anon/publishable key is designed for browser use only when RLS is correctly configured. Never use a `service_role` or secret key in this file.

## 2. Apply the database migration

Open **SQL Editor** in Supabase and run these files in order:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_dimension_evidence_link.sql`
3. `supabase/migrations/0003_draft_assessment_preview.sql`
4. `supabase/migrations/0004_indicator_level_methodology.sql`
5. `supabase/migrations/0005_restrict_indicator_trigger_function.sql`
6. `supabase/migrations/0006_independent_review_and_publication_gate.sql`
7. `supabase/migrations/0007_publication_gate_uuid_fix_and_staff_roles.sql`
8. `supabase/migrations/0008_tighten_approval_permissions.sql`
9. `supabase/migrations/0009_harden_role_helper_functions.sql`
10. `supabase/migrations/0010_lock_assessment_workflow_transitions.sql`
11. `supabase/migrations/0011_public_research_indicator_access.sql`
12. `supabase/migrations/0012_tighten_public_risk_findings.sql`
13. `supabase/migrations/0013_evidence_freshness_controls.sql`
14. `supabase/migrations/0014_evidence_change_audit_trail.sql`
15. `supabase/migrations/0015_independent_security_evidence_review.sql`
16. `supabase/migrations/0016_harden_independent_reviewer_role_check.sql`
17. `supabase/migrations/0017_retain_review_history_and_flag_new_security_evidence.sql`
18. `supabase/migrations/0018_reviewer_invitation_rate_limit.sql`
19. `supabase/migrations/0019_isolate_reviewer_invite_test_rate_limit.sql`

For each file, click **New Query**, paste the complete SQL contents (not the filename/path), then click **Run**. Do not rerun 0001 or 0002 if they already succeeded. Migration 0002 enforces same-project verified evidence links. Migrations 0004–0010 add indicator-level scoring, append-only approvals, Research Lead assignments, staff-role management, database-enforced publication gates, hardened role-check helpers, and immutable assessment transitions. Migration 0009 moves SECURITY DEFINER role-check logic into a non-exposed schema; migration 0010 blocks direct publication inserts and post-review content changes; migration 0011 permits public indicator-level reads only for published assessments belonging to published projects; migration 0012 applies the same project-publication check to public risk findings; migration 0013 adds reviewer-set evidence review deadlines and database-enforced freshness checks for indicator scoring, review submission and publication; migration 0014 adds append-only evidence change history; migration 0015 flags the 23 collected security records for independent review, adds a protected decision ledger and requires a different authorized reviewer with documented scope, findings and remediation; migration 0016 hardens the reviewer-role check; migration 0017 protects review-ledger retention from evidence/project deletion and automatically flags future security evidence added for these ten project tickers. Apply each migration only once and in order. The score is calculated only when the database approves a valid publication transition. Do not seed invented project scores.

## 3. Create and promote the first administrator

1. In Supabase **Authentication → Users**, create the intended admin account with an email and strong unique password.
2. Verify the account's UUID in the Users table.
3. In the SQL Editor, run the following after replacing the placeholder UUID with the verified UUID:

```sql
update public.profiles
set role = 'admin'
where id = 'REPLACE-WITH-VERIFIED-AUTH-USER-UUID';
```

4. Confirm exactly one profile row was updated. The profile trigger creates a default `reader` profile when an Auth user is created.
5. Enable MFA for the administrator account where available. Supabase's leaked-password protection setting is currently disabled for this project; Supabase documents this feature as available on Pro plans and above.

Do not send passwords, recovery codes, API keys, or private credentials in chat or commit them to GitHub.

## 4. Create separate research staff accounts

Create separate Auth users for the people who will perform research and approvals. The preparer, Independent Reviewer, and Research Lead must be three different people for each assessment.

1. Sign in as an AhplaX administrator and open **Manage reviewers & Research Leads** in the Admin Console.
2. In **Invite an independent reviewer**, enter the reviewer's email address and optional display name, then send the invitation.
3. The server-side `invite-reviewer` Edge Function verifies the signed-in user's database role is `admin`, sends a Supabase Auth invitation, and assigns the new profile the `reviewer` role. It never accepts or sets a password.
4. The invitee opens the email invitation, completes their own account setup, and signs in at the Admin Console.
5. Confirm the new profile appears with the `reviewer` role. Assign a different Reviewer/Admin profile as **Research Lead** when required.
6. Each reviewer uses their own account; never share administrator credentials.

The invitation function requires Supabase's standard server-side Edge Function environment variables, including `SUPABASE_SERVICE_ROLE_KEY`. That secret stays inside the Edge Function and must never be copied into GitHub Pages, browser JavaScript, or chat. Configure Supabase Auth email delivery and ensure the Admin Console URL is included in allowed redirect URLs.

For security evidence, the submitter and independent reviewer must be different accounts. The 23 current security records were submitted by the existing administrator account, so that same administrator cannot approve or reject them. Create a separate Auth user, promote its profile to Reviewer, and have that person sign in with their own account. The reviewer must inspect the actual source, document component scope, report date where available, affected code/version, findings and remediation status, add a reviewer note, and choose a source-appropriate future review deadline before approval. This is an internal independent review control; it does not mean AhplaX has independently performed or commissioned the third-party audit itself.

A Research Lead assignment does not replace the user's Reviewer/Admin access. An approval is tied to the signed-in user's ID and cannot be edited or deleted. A rejected assessment version must be revised as a new version.

## 5. Open the console

After the config file is saved and the GitHub Pages deployment completes, visit:

`https://siam62393-cloud.github.io/ahplax/admin/`

Sign in with the administrator account. The page checks `profiles.role` and permits only `admin` or `reviewer`. Ordinary readers are denied. Research Lead accounts must also be assigned in the console.

## Current admin MVP scope

- Supabase email/password sign-in and sign-out.
- Role-based console access for reviewer and administrator accounts.
- Project list and counts; project records are created as drafts.
- Add evidence records and review them as verified or rejected with a reviewer note and reviewer-set next review date. Overdue evidence must be re-verified before it can support an indicator.
- Security evidence flagged for independent review cannot be approved/rejected by its submitter; the database checks the signed-in reviewer identity and staff role.
- Security decisions require source scope, findings summary, remediation status and reviewer note; each decision is recorded in an append-only evidence review ledger.
- Admin Console shows the security evidence decision history alongside the existing evidence change history.
- Create assessment drafts, add risk findings, and capture 30 indicator-level reviews.
- Draft readiness preview requires all 30 indicators and verified evidence.
- Admins can invite new Reviewer accounts through a server-side Supabase Auth invitation function; invitees set their own passwords.
- Admins can change existing profile roles and assign a Research Lead.
- Submit completed assessments for review; independent reviewers and assigned Research Leads can approve or reject with comments.
- Admins can request publication; database triggers enforce distinct identities, complete evidence, approval eligibility, project publication and critical-risk checks.
- Public Research Library at `/research/` displays published project profiles, assessments, dimension/indicator details, verified evidence links and risk findings. Draft and in-review assessments remain hidden by RLS.
- RLS and database triggers are the authorization boundary; browser role checks only control the interface.

## Not yet included

- Public approval identity/history display (the publication gate enforces the two approvals; public pages do not expose approver identities).
- Automated background reminders or scheduled expiry jobs (freshness is checked dynamically at use time and by database gates).
- Immutable audit-log write workflow.
- MFA enrollment flow, password reset UI, rate-limit configuration, backups, monitoring, independent security review, or formal penetration test.

Do not publish projects or assessments until their sources and content have been independently reviewed. A Trust Score is not a safety guarantee. The interface does not create or calculate Trust Scores automatically.


### Reviewer invitation rate limit

The `invite-reviewer` Edge Function enforces an atomic database-backed limit of **5 invitation attempts per administrator per 15-minute window**. Requests above the limit receive HTTP `429` and a `Retry-After` header. The counter is stored in the private `reviewer_invite_rate_limits` table; only the server-side `service_role` can execute the limiter RPC. If the database limiter is unavailable, the function fails closed with HTTP `503` and does not send an invitation. Invalid email addresses are rejected before consuming a rate-limit slot.


### Isolated reviewer invitation rate-limit test

The `reviewer-invite-rate-limit-test` Edge Function is test-only. It requires a valid administrator JWT and checks the database role server-side. It accepts only a JSON object containing `test_run_id`, with `Content-Type: application/json` and a maximum request body of 1 KB. It uses a dedicated `consume_reviewer_invite_test_rate_limit` RPC and the private `reviewer_invite_test_rate_limits` table; it does not read or write the production invitation counter table. Expired test rows are deleted opportunistically when the test RPC next runs (24-hour retention), and each administrator is limited to 20 unique test runs per rolling day. The RPC is executable only by `service_role`; direct table access is revoked. The endpoint never calls Supabase Auth invitation APIs and never sends email.

In the Admin Console, click **Run 5 + 1 rate-limit test**. The expected sequence is five HTTP 200 responses followed by HTTP 429 on request six, with a `Retry-After` header. Each run uses a fresh UUID. This confirms the live Edge Function HTTP contract without sending invitations; it is not a high-volume stress test.
