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
    status:'draft',
    created_by:currentUser.id
  };
  const {error}=await supabase.from('projects').insert(payload);
  if(error){message('projectMessage',error.message,true);return;}
  e.target.reset(); delete $('projectSlug').dataset.edited;
  message('projectMessage','Project saved.'); await loadProjects();
});

// Evidence-based research workflows. All new records are saved as drafts/pending.
let cachedProjects = [];
async function loadResearchProjects() {
  const {data,error}=await supabase.from('projects').select('id,name,slug,status').order('name');
  if(error){ message('evidenceMessage',error.message,true); return; }
  cachedProjects=data||[];
  for (const id of ['evidenceProject','assessmentProject']) {
    const select=$(id); const previous=select.value; select.replaceChildren(new Option('Select project',''));
    cachedProjects.forEach(p=>select.add(new Option(p.name+' ('+p.status+')',p.id)));
    if(previous) select.value=previous;
  }
}
async function loadEvidence(projectId) {
  const list=$('evidenceList'); list.replaceChildren(safeText('p','Loading evidence…','muted'));
  if(!projectId){list.replaceChildren(safeText('p','Select a project to view its evidence.','muted'));return;}
  const {data,error}=await supabase.from('evidence_sources').select('id,title,kind,source_url,status,checked_at,reviewer_note').eq('project_id',projectId).order('created_at',{ascending:false});
  if(error){list.replaceChildren(safeText('p',error.message,'message error'));return;}
  list.replaceChildren();
  if(!data?.length){list.append(safeText('p','No evidence records yet.','muted'));return;}
  data.forEach(item=>{const card=safeText('article','','project-item');card.append(safeText('strong',item.title));card.append(safeText('div',item.kind+' · '+item.status,'project-meta'));const a=document.createElement('a');a.href=item.source_url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open source';card.append(a);if(item.reviewer_note)card.append(safeText('p',item.reviewer_note,'muted'));const actions=safeText('div','','project-meta');if(item.status==='pending'){const verify=document.createElement('button');verify.type='button';verify.className='secondary';verify.textContent='Mark verified';verify.addEventListener('click',()=>reviewEvidence(item.id,'verified',projectId));const reject=document.createElement('button');reject.type='button';reject.className='secondary';reject.textContent='Reject';reject.addEventListener('click',()=>reviewEvidence(item.id,'rejected',projectId));actions.append(verify,reject);}card.append(actions);list.append(card);});
}
$('evidenceProject').addEventListener('change',e=>loadEvidence(e.target.value));
$('evidenceForm').addEventListener('submit',async e=>{e.preventDefault();message('evidenceMessage','Saving pending evidence…');const payload={project_id:$('evidenceProject').value,kind:$('evidenceKind').value,title:$('evidenceTitle').value.trim(),source_url:$('evidenceUrl').value.trim(),publisher:$('evidencePublisher').value.trim()||null,published_at:$('evidencePublished').value||null,reviewer_note:$('evidenceNote').value.trim()||null,status:'pending',submitted_by:currentUser.id};const {error}=await supabase.from('evidence_sources').insert(payload);if(error){message('evidenceMessage',error.message,true);return;}e.target.reset();message('evidenceMessage','Saved as pending. It is not publicly visible.');await loadEvidence(payload.project_id);});
async function loadAssessments(){const {data,error}=await supabase.from('assessments').select('id,project_id,version,status,methodology_version,created_at,projects(name)').order('created_at',{ascending:false});const list=$('assessmentList');list.replaceChildren();if(error){list.append(safeText('p',error.message,'message error'));return;}if(!data?.length){list.append(safeText('p','No assessments yet.','muted'));return;}const sel=$('riskAssessment');sel.replaceChildren(new Option('Select assessment',''));const dsel=$('dimensionAssessment');dsel.replaceChildren(new Option('Select assessment',''));data.forEach(a=>{dsel.add(new Option((a.projects?.name||'Project')+' · v'+a.version+' · '+a.status,a.id));const name=a.projects?.name||'Project';const label=name+' · v'+a.version+' · '+a.status;sel.add(new Option(label,a.id));const card=safeText('article','','project-item');card.append(safeText('strong',label));card.append(safeText('div','Methodology: '+a.methodology_version,'project-meta'));list.append(card);});}
$('assessmentForm').addEventListener('submit',async e=>{e.preventDefault();message('assessmentMessage','Creating draft…');const projectId=$('assessmentProject').value;const {data:prior,error:priorError}=await supabase.from('assessments').select('version').eq('project_id',projectId).order('version',{ascending:false}).limit(1);if(priorError){message('assessmentMessage',priorError.message,true);return;}const payload={project_id:projectId,version:(prior?.[0]?.version||0)+1,status:'draft',methodology_version:$('methodologyVersion').value.trim(),summary:$('assessmentSummary').value.trim(),limitations:$('assessmentLimitations').value.trim(),prepared_by:currentUser.id,overall_score:null,evidence_coverage:null,confidence_label:null};const {error}=await supabase.from('assessments').insert(payload);if(error){message('assessmentMessage',error.message,true);return;}e.target.reset();$('methodologyVersion').value='Draft v0.1';message('assessmentMessage','Assessment draft created. No score was generated.');await loadAssessments();});
async function loadRiskEvidence(assessmentId){const sel=$('riskEvidence');sel.replaceChildren(new Option('No linked evidence',''));if(!assessmentId)return;const {data:a}=await supabase.from('assessments').select('project_id').eq('id',assessmentId).maybeSingle();if(!a)return;const {data}=await supabase.from('evidence_sources').select('id,title,status').eq('project_id',a.project_id);(data||[]).forEach(x=>sel.add(new Option(x.title+' · '+x.status,x.id)));}
$('riskAssessment').addEventListener('change',e=>loadRiskEvidence(e.target.value));
$('riskForm').addEventListener('submit',async e=>{e.preventDefault();message('riskMessage','Saving risk finding…');const payload={assessment_id:$('riskAssessment').value,severity:$('riskSeverity').value,title:$('riskTitle').value.trim(),description:$('riskDescription').value.trim(),evidence_source_id:$('riskEvidence').value||null,status:'open'};const {error}=await supabase.from('risk_findings').insert(payload);if(error){message('riskMessage',error.message,true);return;}e.target.reset();message('riskMessage','Risk finding saved. It remains part of a draft assessment until reviewed and published.');});
const originalVerifyAdmin=verifyAdmin;
verifyAdmin=async function(user){await originalVerifyAdmin(user);if(dashboard && !dashboard.hidden){await loadResearchProjects();await loadAssessments();}};

async function reviewEvidence(id,status,projectId){const note=window.prompt('Add a concise reviewer note explaining the decision:');if(note===null)return;if(!note.trim()){window.alert('A reviewer note is required.');return;}const {error}=await supabase.from('evidence_sources').update({status,checked_at:new Date().toISOString(),reviewed_by:currentUser.id,reviewer_note:note.trim()}).eq('id',id);if(error){window.alert(error.message);return;}await loadEvidence(projectId);}


const dimensionWeights={transparency:20,security_evidence:20,tokenomics:15,team_verification:15,development_activity:15,documentation:15};
$('dimensionAssessment').addEventListener('change',async e=>{const assessmentId=e.target.value;const evidence=$('dimensionEvidence');evidence.replaceChildren(new Option('Select verified evidence',''));$('dimensionList').replaceChildren();if(!assessmentId)return;const {data:a}=await supabase.from('assessments').select('project_id').eq('id',assessmentId).maybeSingle();if(!a)return;const {data:ev,error}=await supabase.from('evidence_sources').select('id,title,kind,checked_at').eq('project_id',a.project_id).eq('status','verified');if(error){message('dimensionMessage',error.message,true);return;}(ev||[]).forEach(x=>evidence.add(new Option(x.title+' · '+x.kind,x.id)));await loadDimensions(assessmentId);});
async function loadDimensions(assessmentId){const list=$('dimensionList');list.replaceChildren(safeText('p','Loading dimension reviews…','muted'));const {data,error}=await supabase.from('assessment_dimensions').select('dimension_key,dimension_name,proposed_weight,score,rationale,evidence_summary,evidence_source_id').eq('assessment_id',assessmentId).order('dimension_key');list.replaceChildren();if(error){list.append(safeText('p',error.message,'message error'));return;}if(!data?.length){list.append(safeText('p','No dimension reviews saved yet.','muted'));return;}data.forEach(d=>{const card=safeText('article','','project-item');card.append(safeText('strong',d.dimension_name+' · '+d.proposed_weight+'%'));card.append(safeText('div',d.score===null?'Not scored':d.score+'/100','project-meta'));card.append(safeText('p',d.rationale,'muted'));list.append(card);});}

$('previewAssessment').addEventListener('click',async()=>{
  const assessmentId=$('dimensionAssessment').value;
  const result=$('previewResult'); result.replaceChildren();
  if(!assessmentId){message('previewMessage','Select an assessment first.',true);return;}
  message('previewMessage','Checking evidence and calculating a draft-only preview…');
  const {data,error}=await supabase.rpc('ahplax_preview_assessment',{p_assessment_id:assessmentId});
  if(error){message('previewMessage','Preview unavailable: '+error.message,true);return;}
  const preview=data||{};
  if(!preview.ready){
    message('previewMessage','Assessment is not ready. No score calculated.',true);
    const card=safeText('article','','project-item');
    card.append(safeText('strong','Readiness check'));
    card.append(safeText('p',preview.reason||'Complete all six evidence-linked dimension reviews.','muted'));
    if(preview.dimension_count!==undefined) card.append(safeText('div','Completed dimensions: '+preview.dimension_count+'/6','project-meta'));
    if(preview.evidence_coverage!==undefined) card.append(safeText('div','Evidence coverage: '+preview.evidence_coverage+'%','project-meta'));
    result.append(card); return;
  }
  message('previewMessage','Preview calculated successfully. This is not a published or certified rating.');
  const card=safeText('article','','project-item');
  card.append(safeText('strong','Draft Trust Score Preview'));
  card.append(safeText('div',Number(preview.preview_score).toFixed(2)+'/100','project-meta'));
  card.append(safeText('div','Evidence coverage: '+preview.evidence_coverage+'% · Dimensions: '+preview.dimension_count+'/6','project-meta'));
  card.append(safeText('p','Calculated from the six proposed weighted dimensions and currently verified evidence. Admin review and independent validation are still required.','muted'));
  result.append(card);
});

$('dimensionForm').addEventListener('submit',async e=>{e.preventDefault();const assessmentId=$('dimensionAssessment').value;const key=$('dimensionKey').value;const labels={transparency:'Transparency',security_evidence:'Security evidence',tokenomics:'Tokenomics',team_verification:'Team verification',development_activity:'Development activity',documentation:'Documentation'};message('dimensionMessage','Saving dimension review…');const {data:assessment,error:ae}=await supabase.from('assessments').select('status,project_id').eq('id',assessmentId).maybeSingle();if(ae||!assessment){message('dimensionMessage',ae?.message||'Assessment not found.',true);return;}if(assessment.status!=='draft'){message('dimensionMessage','Only draft assessments can be edited.',true);return;}const {data:ev,error:ee}=await supabase.from('evidence_sources').select('id,status,project_id').eq('id',$('dimensionEvidence').value).maybeSingle();if(ee||ev?.status!=='verified'||ev?.project_id!==assessment.project_id){message('dimensionMessage','Verified evidence from the same project is required.',true);return;}const payload={assessment_id:assessmentId,evidence_source_id:ev.id,dimension_key:key,dimension_name:labels[key],proposed_weight:dimensionWeights[key],score:Number($('dimensionScore').value),rationale:$('dimensionRationale').value.trim(),evidence_summary:$('dimensionEvidenceSummary').value.trim()};const {error}=await supabase.from('assessment_dimensions').upsert(payload,{onConflict:'assessment_id,dimension_key'});if(error){message('dimensionMessage',error.message,true);return;}message('dimensionMessage','Dimension review saved to draft. Overall score remains unpublished.');await loadDimensions(assessmentId);});
