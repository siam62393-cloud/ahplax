import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';

const $ = (id) => document.getElementById(id);
const setup = $('setupNotice'), setupText = $('setupText'), login = $('loginPanel');
const denied = $('deniedPanel'), dashboard = $('dashboardPanel');
const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL) &&
  !SUPABASE_URL.includes('YOUR-PROJECT') &&
  SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE');
let supabase = null, currentUser = null;

function show(panel) {
  [setup, login, denied, dashboard].forEach(el => el.hidden = el !== panel);
}
function message(id, text, error = false) {
  const el = $(id); el.textContent = text; el.classList.toggle('error', error);
}
function safeText(tag, text, className) {
  const el = document.createElement(tag); el.textContent = text ?? '';
  if (className) el.className = className;
  return el;
}
if (!configured) {
  setupText.textContent = 'Supabase is not configured yet. Follow the setup guide, apply the SQL migration, and add your project URL plus anon/publishable key to assets/supabase-config.js. Do not add a service-role key.';
  show(setup);
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  boot();
}

async function boot() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) await verifyAdmin(session.user); else show(login);
  supabase.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => session?.user ? verifyAdmin(session.user) : show(login), 0);
  });
}
async function verifyAdmin(user) {
  currentUser = user;
  const { data: profile, error } = await supabase.from('profiles').select('role,display_name').eq('id', user.id).maybeSingle();
  if (error || profile?.role !== 'admin') {
    $('deniedText').textContent = error ? 'Could not verify your role. Check that the migration is applied and your profile exists.' : 'Signed in, but this account does not have the admin role.';
    show(denied); return;
  }
  $('welcomeName')?.replaceChildren(safeText('span', profile.display_name || user.email || 'Administrator'));
  show(dashboard); await loadProjects();
}
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); message('loginMessage', 'Signing in…');
  const { error } = await supabase.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
  if (error) message('loginMessage', error.message, true);
});
async function signOut() { if (supabase) await supabase.auth.signOut(); show(login); }
$('signout').addEventListener('click', signOut); $('deniedSignout').addEventListener('click', signOut);

async function loadProjects() {
  $('projectsList').replaceChildren(safeText('p','Loading projects…','muted'));
  const { data, error } = await supabase.from('projects').select('id,name,slug,ticker,status,updated_at').order('updated_at',{ascending:false}).limit(100);
  if (error) { $('projectsList').replaceChildren(safeText('p',error.message,'message error')); return; }
  $('projectCount').textContent = data.length;
  $('draftCount').textContent = data.filter(p=>p.status==='draft').length;
  $('publishedCount').textContent = data.filter(p=>p.status==='published').length;
  const list=$('projectsList'); list.replaceChildren();
  if (!data.length) list.append(safeText('p','No projects yet. Add the first reviewed project record.','muted'));
  for (const project of data) {
    const card=safeText('article','', 'project-item');
    card.append(safeText('strong',project.name));
    const meta=safeText('div','', 'project-meta');
    meta.append(safeText('span',project.ticker || 'No ticker'),safeText('span','/'+project.slug),safeText('span',project.status,'status'));
    card.append(meta); list.append(card);
  }
}
$('refreshProjects').addEventListener('click',loadProjects);
$('projectName').addEventListener('input', e => {
  if (!$('projectSlug').dataset.edited) $('projectSlug').value=e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
});
$('projectSlug').addEventListener('input', e => { e.target.dataset.edited='1'; });
$('projectForm').addEventListener('submit', async e => {
  e.preventDefault(); message('projectMessage','Saving project…');
  const payload={
    name:$('projectName').value.trim(),
    slug:$('projectSlug').value.trim().toLowerCase(),
    ticker:$('projectTicker').value.trim().toUpperCase() || null,
    website_url:$('projectWebsite').value.trim() || null,
    chain:$('projectChain').value.trim() || null,
    description:$('projectDescription').value.trim() || null,
    status:$('projectStatus').value,
    created_by:currentUser.id
  };
  const {error}=await supabase.from('projects').insert(payload);
  if(error){message('projectMessage',error.message,true);return;}
  e.target.reset(); delete $('projectSlug').dataset.edited;
  message('projectMessage','Project saved.'); await loadProjects();
});