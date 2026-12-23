# AhplaX Security Baseline

This document is an implementation checklist, not a security certification.

## Current status

The repository is a public static front-end prototype. It does not currently have a database connection, sign-in, or a secure admin dashboard. The SQL migration under `supabase/migrations/` is a starter schema only; it has not been applied to a live Supabase project.

## Non-negotiable rules

- Never commit passwords, API keys, access tokens, private keys, recovery codes, or service-role secrets.
- Never put a Supabase service-role key in browser JavaScript or public environment variables.
- Use server-side authorization for privileged operations; hiding an admin button is not authorization.
- Require multi-factor authentication for administrator accounts where supported.
- Give each person the minimum role needed. Do not let users edit their own role.
- Keep unpublished drafts and pending evidence private.
- Log administrative changes and preserve assessment version history.
- Validate and normalize all user input on the server.
- Restrict external URLs and safely render user-provided text to reduce injection and phishing risks.
- Use HTTPS, secure cookies, rate limits, backups, and dependency updates before launch.

## Initial database roles

- `reader`: ordinary authenticated user; no research editing privileges.
- `reviewer`: may work on draft research through trusted server/database policies.
- `admin`: manages roles and administrative settings.

The initial SQL migration gives public visitors read access only to published project research and verified evidence associated with published projects. It deliberately provides no client-side audit-log write policy.

## First administrator setup

1. Create the Supabase project and apply the migration after review.
2. Create the intended administrator account through Supabase Auth.
3. Verify the account UUID in the Supabase dashboard.
4. Promote that account to `admin` manually in the Supabase SQL editor.
5. Enable MFA and test policies with separate anonymous, reader, reviewer, and admin accounts.

Do not share credentials in ChatGPT or commit them to GitHub.

## Before public launch

- Test row-level security for every table using anon and authenticated roles.
- Confirm readers cannot create or edit projects, evidence, scores, roles, or audit logs.
- Confirm reviewers cannot promote users or change administrator roles.
- Confirm unpublished records and rejected/pending evidence are not publicly visible.
- Review database backups, retention, incident response, and account recovery.
- Perform an independent security review. This checklist is not a substitute for a penetration test.
