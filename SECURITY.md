# Security Policy

## Supported scope

AhplaX is an early-stage, public research and market-data frontend. It currently has no user accounts, payment processing, custody, or server-side admin panel. The public website must never request wallet seed phrases, private keys, passwords, or one-time codes.

## Reporting a vulnerability

Please do not publish exploitable vulnerability details in a public issue.

Use GitHub's **Report a vulnerability** option in the repository's Security tab to submit a private report, if that option is available. Include:
- A clear description of the affected page or component.
- The potential impact.
- Reproduction steps that do not access other people's data or disrupt services.
- A suggested fix, if known.

Do not test against third-party services beyond the minimum needed to demonstrate the issue. Do not access, modify, or retain data that is not yours.

## Security principles

- Never commit API secrets, access tokens, passwords, private keys, or service-role credentials.
- Public frontend code must use only public, publishable configuration.
- Any future Supabase tables must use Row Level Security and least-privilege policies.
- Administrative actions must be server-authorized; hiding controls in the browser is not access control.
- Treat external API responses and submitted research evidence as untrusted input.
- Keep dependencies and GitHub Actions permissions limited to what the workflow needs.

## Current limitations

The current static frontend is not a secure authenticated application. Do not store confidential information in it. Security controls for a future backend must be reviewed and tested before production use.
