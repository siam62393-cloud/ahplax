# GitHub Pages Deployment

AhplaX includes a GitHub Actions workflow at `.github/workflows/pages.yml`.

## One-time repository setting

1. Open the repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Save if GitHub shows a Save button.

After this is configured, pushes to `main` run JavaScript syntax and site-structure checks, then deploy the static site to GitHub Pages. A manual run is also available under **Actions → Check and deploy AhplaX → Run workflow**.

## Verify deployment

- Open the latest workflow run and confirm both `validate` and `deploy` jobs succeed.
- Open the deployment URL shown by the `deploy` job.
- Allow a few minutes for the first deployment and DNS/cache propagation.

## Important limitations

- This workflow deploys only the static front end. It does not create a Supabase project, apply SQL migrations, configure authentication, or create an admin account.
- Do not add API secrets to public files or commit them to the repository.
- If Pages is not enabled for GitHub Actions, deployment may fail until the one-time setting above is selected.
