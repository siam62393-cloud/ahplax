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

Run each complete file once, in order. Migration 0002 adds a database-enforced link from every scored dimension to verified evidence belonging to the same project. Do not seed invented project scores.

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
5. Enable MFA for the administrator account where available.

Do not send passwords, recovery codes, API keys, or private credentials in chat or commit them to GitHub.

## 4. Open the console

After the config file is saved and the GitHub Pages deployment completes, visit:

`https://siam62393-cloud.github.io/ahplax/admin/`

Sign in with the administrator account. The page checks `profiles.role = 'admin'` before showing the console. An ordinary authenticated user is denied.

## Current admin MVP scope

- Supabase email/password sign-in and sign-out.
- Explicit database role check for admin.
- Project list and counts.
- Create project records as drafts.
- Add evidence records and review them as verified or rejected with a reviewer note.
- Create assessment drafts, add risk findings, and save dimension reviews backed by verified evidence.
- RLS remains the authorization boundary; the browser role check is only a user-interface gate.

## Not yet included

- Admin user/role management UI.
- Overall score calculation, assessment approval and publication controls.
- Immutable audit-log write workflow.
- MFA enrollment flow, password reset UI, rate-limit configuration, backups, monitoring, independent security review, or formal penetration test.

Do not publish projects or assessments until their sources and content have been independently reviewed. A Trust Score is not a safety guarantee. The interface does not create or calculate Trust Scores automatically.
