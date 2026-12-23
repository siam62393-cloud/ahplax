import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]));
const errors = [];
for (const match of html.matchAll(/\bdata-page=["']([^"']+)["']/g)) {
  if (!ids.has(match[1])) errors.push(`Navigation target is missing: #${match[1]}`);
}
for (const path of ['assets/style.css', 'assets/app.js', 'assets/favicon.svg', '404.html']) {
  if (!existsSync(path)) errors.push(`Required asset is missing: ${path}`);
}
for (const path of ['README.md', 'SECURITY.md', 'docs/RESEARCH_METHODOLOGY.md', 'docs/SECURITY.md', 'docs/DEPLOYMENT.md', 'docs/FEATURE_STATUS.md', 'supabase/migrations/0001_initial_schema.sql']) {
  if (!existsSync(path)) errors.push(`Required project document is missing: ${path}`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('AhplaX structure checks passed.');
