import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';

const $ = (id) => document.getElementById(id);
const setup = $('setupNotice'), setupText = $('setupText'), login = $('loginPanel');
const denied = $('deniedPanel'), dashboard = $('dashboardPanel');
const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL) &&
  !SUPABASE_URL.includes('YOUR-PROJECT') &&
  SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE');
let supabase = null, currentUser = null, currentProfileRole = null, currentIsResearchLead = false;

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
  if (error || !['admin','reviewer'].includes(profile?.role)) {
    $('deniedText').textContent = error ? 'Could not verify your role. Check that the migration is applied and your profile exists.' : 'Signed in, but this account does not have reviewer or administrator access.';
    show(denied); return;
  }
  currentProfileRole = profile.role;
  $('staffAccessPanel').hidden = profile.role !== 'admin';
  $('top20BulkImportPanel').hidden = profile.role !== 'admin';
  const {data:leadAssignment} = await supabase.from('research_lead_assignments').select('user_id').eq('user_id',user.id).maybeSingle();
  currentIsResearchLead = !!leadAssignment;
  $('welcomeName')?.replaceChildren(safeText('span', profile.display_name || user.email || 'Administrator'));
  show(dashboard);
  await loadProjects();
  // Load these panels directly after staff authorization; do not rely on a late verifyAdmin wrapper.
  $('importTokenUnlockCandidates').hidden = profile.role !== 'admin';
  await Promise.all([loadSupplyClassifications(), loadTokenUnlockCandidates()]);
}
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); message('loginMessage', 'Signing in…');
  const { error } = await supabase.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
  if (error) message('loginMessage', error.message, true);
});
async function signOut() { if (supabase) await supabase.auth.signOut(); show(login); }
$('signout').addEventListener('click', signOut); $('deniedSignout').addEventListener('click', signOut);

async function loadEvidenceFreshness() {
  const status = $('freshnessMessage');
  if (status) status.textContent = 'Refreshing evidence status…';
  const now = new Date();
  const soon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const nowIso = now.toISOString();
  const soonIso = soon.toISOString();
  const [pending, dueSoon, staleMissing, staleExpired, current] = await Promise.all([
    supabase.from('evidence_sources').select('id',{count:'exact',head:true}).eq('status','pending'),
    supabase.from('evidence_sources').select('id',{count:'exact',head:true}).eq('status','verified').gt('review_due_at',nowIso).lte('review_due_at',soonIso),
    supabase.from('evidence_sources').select('id',{count:'exact',head:true}).eq('status','verified').is('review_due_at',null),
    supabase.from('evidence_sources').select('id',{count:'exact',head:true}).eq('status','verified').lte('review_due_at',nowIso),
    supabase.from('evidence_sources').select('id',{count:'exact',head:true}).eq('status','verified').gt('review_due_at',soonIso)
  ]);
  const failed = [pending,dueSoon,staleMissing,staleExpired,current].find(x=>x.error);
  if (failed) {
    if (status) { status.textContent = 'Could not load freshness counts: ' + failed.error.message; status.classList.add('error'); }
    return;
  }
  $('freshPending').textContent = pending.count ?? 0;
  $('freshDueSoon').textContent = dueSoon.count ?? 0;
  $('freshStale').textContent = (staleMissing.count ?? 0) + (staleExpired.count ?? 0);
  $('freshCurrent').textContent = current.count ?? 0;
  if (status) { status.textContent = 'Updated ' + now.toLocaleString() + ' · Review deadlines are reviewer-set.'; status.classList.remove('error'); }
}
$('refreshFreshness').addEventListener('click', loadEvidenceFreshness);

const TOP20_OWNERSHIP_SOURCES=[
 ['BTC','8b1322bd-d6a7-4bc2-91b4-af14a820da6d'],['ETH','7c96de7f-442f-4d48-8255-9b2c7f841d43'],
 ['USDT','ccd15af3-7975-4ca8-a1ff-3a546fd2d5d0'],['USDC','a5848b59-71a9-4384-8bc9-b5e26b0c53ae'],
 ['BNB','38ae7e3a-fe76-4a12-9825-2559c7b3fda7'],['XRP','5736db22-1acb-4ed0-8479-e5bacb2112dd'],
 ['SOL','4c0a0d47-2693-4892-ad92-2686336995b1'],['FIGR_HELOC','835bb469-95b9-4c0c-8c84-f3c260b314c8'],
 ['TRX','ac007c77-913b-4c8c-a344-27935c314b72'],['AVAX','5ecf37c6-5ecd-424b-be38-91d23723dc2d'],
 ['DOGE','5b97ffc6-e1d3-46c0-9061-8b6db2285097'],['LEO','853b52d5-0f4b-43d7-b4e5-55fd01ef2452'],
 ['XMR','0b83828d-9f44-464d-b4cb-461b5339c3ac'],['DOT','0dccc3fe-4616-40d8-95ec-9b5444df7b50'],
 ['POL','2981a925-0422-45ef-a617-ff9caee0d9d1'],['LINK','75d094b5-c55e-4bbd-a122-71e1cf3562de'],
 ['XLM','4775b345-d2ab-4ea7-9984-41f30c994f67'],['USDS','72ae192c-2a6a-4b1b-a090-ff420db491b5'],
 ['USDE','a2ac68a5-f793-44f1-9b8b-8adb2682611a'],['DAI','c7c6269f-df9f-48e9-b078-6b01c1ae19fc']
];
async function loadTop20Ownership(){
 const list=$('top20OwnershipList'),summary=$('top20OwnershipSummary'),button=$('refreshTop20Ownership');
 if(!list||!summary||!button)return;
 button.disabled=true;button.textContent='Loading…';
 list.replaceChildren(safeText('p','Loading Top 20 ownership details…','muted'));
 message('top20OwnershipMessage','Loading ownership details…');
 try{
  const ids=TOP20_OWNERSHIP_SOURCES.map(([,id])=>id);
  const {data:src,error}=await supabase.from('evidence_sources')
   .select('id,project_id,title,source_url,publisher,status,ownership_confidence,ownership_verification_basis,ownership_limitations,ownership_checked_at')
   .in('id',ids);
  if(error)throw new Error('Evidence query failed: '+error.message);
  const records=src||[];
  const projectIds=[...new Set(records.map(x=>x.project_id).filter(Boolean))];
  let projects=[];
  if(projectIds.length){
   const result=await supabase.from('projects').select('id,ticker,name').in('id',projectIds);
   if(result.error)throw new Error('Project labels query failed: '+result.error.message);
   projects=result.data||[];
  }
  const projectById=new Map(projects.map(p=>[p.id,p]));
  const sourceById=new Map(records.map(x=>[x.id,x]));
  const rows=TOP20_OWNERSHIP_SOURCES.map(([ticker,id])=>{
   const item=sourceById.get(id);
   return item?{...item,ticker:projectById.get(item.project_id)?.ticker||ticker,projectName:projectById.get(item.project_id)?.name||ticker}:{id,ticker,missing:true};
  });
  const counts={high:0,medium:0,low:0,unknown:0,verified:0,missing:0};
  rows.forEach(x=>{
   if(x.missing){counts.missing++;return;}
   if(['high','medium','low'].includes(x.ownership_confidence))counts[x.ownership_confidence]++;
   else counts.unknown++;
   if(x.status==='verified')counts.verified++;
  });
  summary.replaceChildren();
  [['High confidence',counts.high],['Medium confidence',counts.medium],['Low confidence',counts.low],['Not assessed',counts.unknown],['Missing source',counts.missing],['Evidence verified',counts.verified]].forEach(([label,value])=>{
   const card=safeText('article','');card.append(safeText('span',label),safeText('b',String(value)));summary.append(card);
  });
  list.replaceChildren();
  rows.forEach(item=>{
   const card=safeText('article','','project-item');
   if(item.missing){
    card.append(safeText('strong',item.ticker+' · Source record missing'));
    card.append(safeText('p','No matching evidence_sources row was returned for this Top 20 source ID. Check source record existence and reviewer/admin read permissions.','muted'));
    list.append(card);return;
   }
   card.append(safeText('strong',item.ticker+' · '+(item.title||'Untitled evidence source')));
   const confidence=['high','medium','low'].includes(item.ownership_confidence)?item.ownership_confidence.toUpperCase():'NOT ASSESSED';
   card.append(safeText('div',(item.publisher||'Publisher not recorded')+' · Ownership confidence: '+confidence+' · Evidence status: '+(item.status||'unknown'),'project-meta'));
   card.append(safeText('p','Verification basis: '+(item.ownership_verification_basis?.trim()||'Not recorded — ownership basis needs review.'),'muted'));
   card.append(safeText('p','Limitations: '+(item.ownership_limitations?.trim()||'Not recorded — limitations need review.'),'muted'));
   if(item.ownership_checked_at){
    const checked=new Date(item.ownership_checked_at);
    card.append(safeText('small','Ownership research checked '+(Number.isNaN(checked.getTime())?'(invalid date)':checked.toLocaleString()),'muted'));
   }else card.append(safeText('small','Ownership research date not recorded.','muted'));
   if(item.source_url){
    try{const url=new URL(item.source_url);if(url.protocol==='https:'||url.protocol==='http:'){const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open evidence source';card.append(link);}}
    catch{card.append(safeText('small','Source URL is invalid.','muted'));}
   }else card.append(safeText('small','Source URL not recorded.','muted'));
   list.append(card);
  });
  const basisMissing=rows.filter(x=>!x.missing&&(!x.ownership_verification_basis?.trim()||!x.ownership_limitations?.trim())).length;
  message('top20OwnershipMessage','Loaded '+(20-counts.missing)+' of 20 source records. '+counts.missing+' missing; '+counts.unknown+' without a confidence level; '+basisMissing+' with incomplete basis/limitations. Evidence verification remains independent.');
 }catch(error){
  list.replaceChildren(safeText('p','Could not load Top 20 ownership details: '+(error?.message||String(error)),'message error'));
  summary.replaceChildren();
  [['High confidence','—'],['Medium confidence','—'],['Low confidence','—'],['Not assessed','—'],['Missing source','—'],['Evidence verified','—']].forEach(([label,value])=>{const card=safeText('article','');card.append(safeText('span',label),safeText('b',value));summary.append(card);});
  message('top20OwnershipMessage','Ownership panel failed to load. Use Refresh Sources to retry. '+(error?.message||String(error)),true);
 }finally{
  button.disabled=false;button.textContent='Refresh sources';
 }
}
$('refreshTop20Ownership').addEventListener('click',loadTop20Ownership);

async function loadProjects() {
  const list=$('projectsList');
  list.replaceChildren(safeText('p','Loading projects and publication readiness…','muted'));
  const {data,error}=await supabase.from('projects')
    .select('id,name,slug,ticker,status,updated_at,website_url,chain,description')
    .order('updated_at',{ascending:false}).limit(100);
  if(error){list.replaceChildren(safeText('p',error.message,'message error'));return;}
  $('projectCount').textContent=data.length;
  $('draftCount').textContent=data.filter(p=>p.status==='draft').length;
  $('publishedCount').textContent=data.filter(p=>p.status==='published').length;
  await Promise.all([loadEvidenceFreshness(),loadTop20Ownership()]);
  list.replaceChildren();
  if(!data.length){list.append(safeText('p','No projects yet. Add the first reviewed project record.','muted'));return;}

  const projectIds=data.map(p=>p.id);
  const [assessmentResult,evidenceResult,claimResult]=await Promise.all([
    supabase.from('assessments').select('id,project_id,status,overall_score,last_verified_at').in('project_id',projectIds),
    supabase.from('evidence_sources').select('id,project_id,status,review_due_at').in('project_id',projectIds),
    supabase.from('research_claims').select('id,project_id,status,review_due_at').in('project_id',projectIds)
  ]);
  const loadErrors=[assessmentResult.error,evidenceResult.error,claimResult.error].filter(Boolean);
  if(loadErrors.length){
    list.append(safeText('p','Publication readiness could not be fully calculated: '+loadErrors.map(x=>x.message).join(' · '),'message error'));
  }
  const assessments=assessmentResult.data||[],evidence=evidenceResult.data||[],claims=claimResult.data||[];
  const assessmentIds=assessments.map(a=>a.id);
  let indicators=[];
  if(assessmentIds.length){
    const result=await supabase.from('assessment_indicator_reviews')
      .select('assessment_id,evidence_source_id').in('assessment_id',assessmentIds);
    if(result.error)list.append(safeText('p','Indicator review check unavailable: '+result.error.message,'message error'));
    else indicators=result.data||[];
  }
  const evidenceById=new Map(evidence.map(e=>[e.id,e]));
  const now=Date.now();
  for(const project of data){
    const card=safeText('article','','project-item');
    card.append(safeText('strong',project.name||'Unnamed project'));
    const meta=safeText('div','','project-meta');
    meta.append(safeText('span',project.ticker||'No ticker'),safeText('span','/'+(project.slug||'')),safeText('span',project.status||'unknown','status'));
    card.append(meta);

    const projectEvidence=evidence.filter(e=>e.project_id===project.id);
    const currentVerifiedEvidence=projectEvidence.filter(e=>e.status==='verified'&&e.review_due_at&&new Date(e.review_due_at).getTime()>now);
    const projectAssessments=assessments.filter(a=>a.project_id===project.id&&a.status==='published');
    const currentCompleteAssessments=projectAssessments.filter(a=>{
      const rows=indicators.filter(i=>i.assessment_id===a.id);
      return rows.length===30&&rows.every(i=>{
        const source=evidenceById.get(i.evidence_source_id);
        return source&&source.project_id===project.id&&source.status==='verified'&&source.review_due_at&&new Date(source.review_due_at).getTime()>now;
      });
    });
    const currentVerifiedClaims=claims.filter(c=>c.project_id===project.id&&c.status==='verified'&&c.review_due_at&&new Date(c.review_due_at).getTime()>now);
    const readiness=safeText('div','','publication-readiness');
    readiness.append(safeText('strong','Publication readiness'));
    const checks=[
      ['Project record',!!project.name&&!!project.slug,'Project identity and slug recorded'],
      ['Current verified evidence',currentVerifiedEvidence.length>0, currentVerifiedEvidence.length+' current verified source record(s)'],
      ['Published assessment',projectAssessments.length>0,projectAssessments.length+' published assessment(s)'],
      ['Complete assessment evidence',currentCompleteAssessments.length>0,currentCompleteAssessments.length+' assessment(s) with 30 current evidence-backed indicator reviews']
    ];
    checks.forEach(([label,pass,detail])=>{
      const row=safeText('div','','readiness-check');
      row.append(safeText('span',(pass?'✓ ':'○ ')+label),safeText('small',detail));
      readiness.append(row);
    });
    readiness.append(safeText('p',currentVerifiedClaims.length+' current verified claim(s) with supporting passages are available for public claim display. Claims are an additional evidence layer, not a substitute for assessment review.','muted'));
    const canProceed=checks.every(x=>x[1]);
    readiness.append(safeText('p',canProceed?'READY FOR HUMAN PUBLICATION REVIEW · This panel does not publish automatically.':'NOT READY · Resolve the checks above before publication review.','message '+(canProceed?'success':'')));
    card.append(readiness);

    const preview=document.createElement('details');
    preview.className='draft-preview';
    const summary=document.createElement('summary');summary.textContent='Preview profile content';preview.append(summary);
    const body=safeText('div','','draft-preview-body');
    body.append(safeText('h3',project.name||'Untitled project'));
    if(project.ticker)body.append(safeText('p','Ticker: '+project.ticker));
    if(project.chain)body.append(safeText('p','Network: '+project.chain));
    body.append(safeText('p',project.description||'No project description supplied.'));
    if(project.website_url){
      try{const url=new URL(project.website_url);if(['https:','http:'].includes(url.protocol)){const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open project website ↗';body.append(link);}}
      catch{body.append(safeText('small','Website URL is invalid.','muted'));}
    }
    body.append(safeText('small','Preview only · private Admin view · not published','muted'));
    preview.append(body);card.append(preview);
    list.append(card);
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
  for (const id of ['evidenceProject','assessmentProject','claimProject']) {
    const select=$(id); const previous=select.value; select.replaceChildren(new Option('Select project',''));
    cachedProjects.forEach(p=>select.add(new Option(p.name+' ('+p.status+')',p.id)));
    if(previous) select.value=previous;
  }
}
async function loadEvidence(projectId) {
  const list=$('evidenceList');
  list.replaceChildren(safeText('p','Loading evidence…','muted'));
  const history=$('evidenceAuditList');
  if(history)history.replaceChildren(safeText('p','Select a project to view its evidence history.','muted'));
  const reviewHistory=$('evidenceReviewHistory');
  if(reviewHistory)reviewHistory.replaceChildren(safeText('p','Select a project to view independent review decisions.','muted'));
  if(!projectId){list.replaceChildren(safeText('p','Select a project to view its evidence.','muted'));return;}
  const {data,error}=await supabase.from('evidence_sources')
    .select('id,title,kind,source_url,status,checked_at,review_due_at,reviewer_note,submitted_by,reviewed_by,requires_independent_review,review_scope,report_date,code_version,findings_summary,remediation_status')
    .eq('project_id',projectId).order('created_at',{ascending:false});
  if(error){list.replaceChildren(safeText('p',error.message,'message error'));return;}
  list.replaceChildren();
  if(!data?.length)list.append(safeText('p','No evidence records yet.','muted'));
  data.forEach(item=>{
    const card=safeText('article','','project-item');
    card.append(safeText('strong',item.title));
    const due=item.review_due_at?new Date(item.review_due_at):null;
    const stale=item.status==='verified'&&(!due||due<=new Date());
    card.append(safeText('div',item.kind+' · '+(stale?'verified · STALE — re-verify required':item.status+(due?' · review due '+due.toLocaleDateString():'')),'project-meta'));
    if(item.requires_independent_review){
      card.append(safeText('div','INDEPENDENT REVIEW REQUIRED · Submitter: '+(item.submitted_by||'unknown')+' · Reviewer: '+(item.reviewed_by||'not yet assigned'),'project-meta'));
      if(item.review_scope)card.append(safeText('p','Scope: '+item.review_scope,'muted'));
      if(item.code_version)card.append(safeText('p','Code / version: '+item.code_version,'muted'));
      if(item.findings_summary)card.append(safeText('p','Findings: '+item.findings_summary,'muted'));
      if(item.remediation_status)card.append(safeText('p','Remediation: '+item.remediation_status,'muted'));
    }
    if(item.checked_at)card.append(safeText('small','Last checked '+new Date(item.checked_at).toLocaleString(),'muted'));
    const a=document.createElement('a');a.href=item.source_url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open source';card.append(a);
    if(item.reviewer_note)card.append(safeText('p',item.reviewer_note,'muted'));
    const actions=safeText('div','','project-meta');
    const isSubmitter=item.submitted_by===currentUser.id;
    if(item.requires_independent_review&&isSubmitter&&(item.status==='pending'||stale)){
      actions.append(safeText('span','You submitted this record. A different reviewer must decide.','muted'));
    }else{
      if(item.status==='pending'||stale){
        const verify=document.createElement('button');verify.type='button';verify.className='secondary';
        verify.textContent=stale?'Re-verify':'Review & approve';
        verify.addEventListener('click',()=>reviewEvidence(item.id,'verified',projectId,item));actions.append(verify);
      }
      if(item.status==='pending'){
        const reject=document.createElement('button');reject.type='button';reject.className='secondary';
        reject.textContent='Review & reject';
        reject.addEventListener('click',()=>reviewEvidence(item.id,'rejected',projectId,item));actions.append(reject);
      }
    }
    card.append(actions);list.append(card);
  });
  await Promise.all([loadEvidenceAuditHistory(projectId),loadEvidenceReviewHistory(projectId)]);
}
async function loadEvidenceReviewHistory(projectId){
  const list=$('evidenceReviewHistory');if(!list)return;
  list.replaceChildren(safeText('p','Loading independent review decisions…','muted'));
  const {data,error}=await supabase.from('evidence_review_decisions')
    .select('evidence_source_id,reviewer_id,submitter_id,decision,review_scope,report_date,code_version,findings_summary,remediation_status,review_due_at,reviewer_note,created_at')
    .eq('project_id',projectId).order('created_at',{ascending:false}).limit(100);
  if(error){list.replaceChildren(safeText('p','Review history unavailable: '+error.message,'message error'));return;}
  list.replaceChildren();
  if(!data?.length){list.append(safeText('p','No independent review decisions recorded yet.','muted'));return;}
  data.forEach(entry=>{
    const card=safeText('article','','project-item');
    card.append(safeText('strong',entry.decision.toUpperCase()+' · Evidence '+entry.evidence_source_id));
    card.append(safeText('div',new Date(entry.created_at).toLocaleString()+' · Reviewer: '+entry.reviewer_id+' · Submitter: '+(entry.submitter_id||'unknown'),'project-meta'));
    card.append(safeText('p','Scope: '+entry.review_scope,'muted'));
    if(entry.report_date)card.append(safeText('p','Report date: '+entry.report_date,'muted'));
    if(entry.code_version)card.append(safeText('p','Code / version: '+entry.code_version,'muted'));
    card.append(safeText('p','Findings: '+entry.findings_summary,'muted'));
    card.append(safeText('p','Remediation: '+entry.remediation_status,'muted'));
    if(entry.review_due_at)card.append(safeText('p','Next review due: '+new Date(entry.review_due_at).toLocaleString(),'muted'));
    card.append(safeText('p','Reviewer note: '+entry.reviewer_note,'muted'));
    list.append(card);
  });
}
async function loadEvidenceAuditHistory(projectId){
 const list=$('evidenceAuditList');if(!list)return;list.replaceChildren(safeText('p','Loading evidence history…','muted'));
 if(!projectId){list.replaceChildren(safeText('p','Select a project to view its evidence history.','muted'));return;}
 if(currentProfileRole!=='admin'){list.replaceChildren(safeText('p','Evidence history is restricted to administrators.','muted'));return;}
 const {data,error}=await supabase.from('audit_logs').select('actor_id,action,record_id,details,created_at').eq('table_name','evidence_sources').contains('details',{project_id:projectId}).order('created_at',{ascending:false}).limit(100);
 if(error){list.replaceChildren(safeText('p','History unavailable: '+error.message,'message error'));return;}
 list.replaceChildren();if(!data?.length){list.append(safeText('p','No evidence changes recorded yet.','muted'));return;}
 data.forEach(entry=>{const d=entry.details||{},snapshot=d.new||d.old||{},card=safeText('article','','project-item');
  const labels={evidence_submitted:'Evidence submitted',evidence_updated:'Evidence updated',evidence_deleted:'Evidence deleted'};
  card.append(safeText('strong',(labels[entry.action]||entry.action)+' · '+(snapshot.title||'Evidence record')));
  card.append(safeText('div',new Date(entry.created_at).toLocaleString()+' · Actor: '+(entry.actor_id||'System / unavailable')+' · Record: '+entry.record_id,'project-meta'));
  const oldStatus=d.old?.status,newStatus=d.new?.status;
  if(oldStatus||newStatus)card.append(safeText('p','Status: '+(oldStatus||'—')+' → '+(newStatus||'—'),'muted'));
  if(d.new?.review_due_at||d.old?.review_due_at)card.append(safeText('p','Review due: '+(d.old?.review_due_at||'—')+' → '+(d.new?.review_due_at||'—'),'muted'));
  const note=d.new?.reviewer_note||d.old?.reviewer_note;if(note)card.append(safeText('p','Reviewer note: '+note,'muted'));
  list.append(card);
 });
}
$('evidenceProject').addEventListener('change',e=>loadEvidence(e.target.value));
$('evidenceForm').addEventListener('submit',async e=>{e.preventDefault();message('evidenceMessage','Saving pending evidence…');const payload={project_id:$('evidenceProject').value,kind:$('evidenceKind').value,title:$('evidenceTitle').value.trim(),source_url:$('evidenceUrl').value.trim(),publisher:$('evidencePublisher').value.trim()||null,published_at:$('evidencePublished').value||null,reviewer_note:$('evidenceNote').value.trim()||null,status:'pending',submitted_by:currentUser.id};const {error}=await supabase.from('evidence_sources').insert(payload);if(error){message('evidenceMessage',error.message,true);return;}e.target.reset();message('evidenceMessage','Saved as pending. It is not publicly visible.');await loadEvidence(payload.project_id);});


/* Authenticated, admin-only Top 20 bulk claim importer. Never uses service-role credentials. */
const TOP20_CLAIM_TICKERS=['BTC','ETH','USDT','USDC','BNB','XRP','SOL','FIGR_HELOC','TRX','AVAX','DOGE','LEO','XMR','DOT','POL','LINK','XLM','USDS','USDE','DAI'];
const CLAIM_CATEGORIES=['overview','architecture','consensus','token_utility','tokenomics','governance','security','adoption','risk','other'];
let top20ImportValidated=false;
function setBulkImportMessage(text,isError=false){message('bulkClaimImportMessage',text,isError);top20ImportValidated=false;$('runTop20ClaimImport').disabled=true;}
function validateBulkClaimRows(rows,projects,sources){
 if(!Array.isArray(rows)||rows.length!==20)throw new Error('JSON must contain exactly 20 records.');
 const byTicker=new Map(projects.map(p=>[p.ticker,p]));
 const sourceById=new Map(sources.map(s=>[s.id,s]));
 const seen=new Set();
 for(const [i,r] of rows.entries()){
  const n=i+1;
  if(!r||typeof r!=='object'||Array.isArray(r))throw new Error('Record '+n+' must be an object.');
  if(!TOP20_CLAIM_TICKERS.includes(r.ticker)||seen.has(r.ticker))throw new Error('Record '+n+': invalid or duplicate Top 20 ticker.');
  seen.add(r.ticker);
  const project=byTicker.get(r.ticker);
  if(!project||project.status!=='draft')throw new Error(r.ticker+': project is missing or not Draft.');
  if(typeof r.claim_key!=='string'||!/^[a-z0-9][a-z0-9._-]{2,99}$/.test(r.claim_key))throw new Error(r.ticker+': claim_key must be 3–100 lowercase letters/numbers/dot/underscore/hyphen.');
  if(!CLAIM_CATEGORIES.includes(r.claim_category))throw new Error(r.ticker+': invalid claim_category.');
  if(typeof r.claim_text!=='string'||r.claim_text.trim().length<20||r.claim_text.trim().length>2000)throw new Error(r.ticker+': claim_text must be 20–2,000 characters.');
  if(typeof r.limitation_note!=='string'||r.limitation_note.trim().length<10||r.limitation_note.trim().length>1500)throw new Error(r.ticker+': limitation_note must explain scope (10–1,500 characters).');
  if(!['supports','contradicts','context'].includes(r.relation))throw new Error(r.ticker+': invalid passage relation.');
  if(typeof r.locator!=='string'||r.locator.trim().length<2||r.locator.trim().length>500)throw new Error(r.ticker+': locator is required (2–500 characters).');
  if(typeof r.supporting_passage!=='string'||r.supporting_passage.trim().length<20||r.supporting_passage.trim().length>500)throw new Error(r.ticker+': exact supporting_passage must be 20–500 characters.');
  if(typeof r.interpretation_note!=='string'||r.interpretation_note.trim().length<10||r.interpretation_note.trim().length>1500)throw new Error(r.ticker+': interpretation_note must be 10–1,500 characters.');
  const source=sourceById.get(r.evidence_source_id);
  if(!source||source.project_id!==project.id||source.source_url!==r.evidence_url)throw new Error(r.ticker+': evidence source ID, project ownership, or URL does not match live database data.');
  if(source.status==='rejected')throw new Error(r.ticker+': rejected evidence cannot be attached.');
  let url;try{url=new URL(r.evidence_url);}catch{throw new Error(r.ticker+': invalid evidence URL.');}
  if(url.protocol!=='https:')throw new Error(r.ticker+': evidence URL must use HTTPS.');
 }
 const missing=TOP20_CLAIM_TICKERS.filter(t=>!seen.has(t));
 if(missing.length)throw new Error('Missing Top 20 tickers: '+missing.join(', '));
 return true;
}
async function fetchTop20ImportContext(){
 const {data:projects,error:pe}=await supabase.from('projects').select('id,name,ticker,status').in('ticker',TOP20_CLAIM_TICKERS);
 if(pe)throw pe;
 if(!projects||projects.length!==20)throw new Error('Expected exactly 20 Top 20 project records; found '+(projects?.length||0)+'.');
 const ids=projects.map(p=>p.id);
 const {data:sources,error:se}=await supabase.from('evidence_sources').select('id,project_id,title,kind,source_url,status,published_at').in('project_id',ids);
 if(se)throw se;
 return {projects,sources:sources||[]};
}
$('generateTop20ClaimTemplate')?.addEventListener('click',async()=>{
 const b=$('generateTop20ClaimTemplate');b.disabled=true;b.textContent='Loading live records…';setBulkImportMessage('Loading the 20 project records and their source records…');
 try{
  const {projects,sources}=await fetchTop20ImportContext();
  const rows=TOP20_CLAIM_TICKERS.map(ticker=>{
   const project=projects.find(p=>p.ticker===ticker);
   const options=sources.filter(s=>s.project_id===project?.id&&!['rejected'].includes(s.status));
   options.sort((a,b)=>({official_documentation:0,tokenomics_disclosure:1,github_repository:2,blockchain_explorer:3,team_disclosure:4,other:5,audit_report:6}[a.kind]??9)-({official_documentation:0,tokenomics_disclosure:1,github_repository:2,blockchain_explorer:3,team_disclosure:4,other:5,audit_report:6}[b.kind]??9));
   const source=options[0];
   if(!source)throw new Error(ticker+': no eligible evidence source exists. Add a source record before generating the template.');
   return {ticker,claim_key:'top20.'+ticker.toLowerCase()+'.overview.v1',claim_category:'overview',claim_text:'',limitation_note:ticker==='FIGR_HELOC'?'Asset classification, legal instrument type, holder rights and transfer restrictions remain unverified. Do not describe this record as a fungible crypto coin without further evidence.':'State what this source establishes and explicitly identify what it does not establish.',evidence_source_id:source.id,evidence_url:source.source_url,relation:'supports',locator:'',supporting_passage:'',interpretation_note:''};
  });
  $('bulkClaimJson').value=JSON.stringify(rows,null,2);
  setBulkImportMessage('Template generated from live records. Complete all factual claims and copy exact source passages before validating.');
 }catch(err){setBulkImportMessage('Template generation failed: '+(err?.message||'Unknown error'),true);}
 finally{b.disabled=false;b.textContent='Generate 20-project template';}
});
$('validateTop20ClaimImport')?.addEventListener('click',async()=>{
 setBulkImportMessage('Validating JSON and live project/source ownership…');
 try{
  if(currentProfileRole!=='admin')throw new Error('Only an authenticated Administrator may import claims.');
  const rows=JSON.parse($('bulkClaimJson').value);
  const {projects,sources}=await fetchTop20ImportContext();
  validateBulkClaimRows(rows,projects,sources);
  const {data:existing,error}=await supabase.from('research_claims').select('id,project_id,claim_key,claim_text,status,created_by').in('project_id',projects.map(p=>p.id));
  if(error)throw error;
  const byKey=new Map((existing||[]).map(c=>[c.project_id+'|'+c.claim_key,c]));
  for(const r of rows){
   const project=projects.find(p=>p.ticker===r.ticker),old=byKey.get(project.id+'|'+r.claim_key);
   if(old&&(old.status!=='draft'||old.created_by!==currentUser.id||old.claim_text!==r.claim_text.trim()))throw new Error(r.ticker+': claim key already exists and cannot be safely reused.');
   if(old){
    const {data:passages,error:passErr}=await supabase.from('claim_evidence_passages').select('id').eq('claim_id',old.id);
    if(passErr)throw passErr;
    if(passages?.length)throw new Error(r.ticker+': this draft already has passage(s); refusing to overwrite or duplicate.');
   }
  }
  top20ImportValidated=true;
  $('runTop20ClaimImport').disabled=false;
  message('bulkClaimImportMessage','VALID — all 20 Top 20 projects, draft-only statuses, exact source IDs/URLs, passage lengths and duplicate checks passed. Import is ready.',false);
 }catch(err){setBulkImportMessage('Validation failed: '+(err?.message||'Unknown error'),true);}
});
$('runTop20ClaimImport')?.addEventListener('click',async()=>{
 if(currentProfileRole!=='admin'||!top20ImportValidated){setBulkImportMessage('Validate the complete JSON first using an authenticated Administrator session.',true);return;}
 const b=$('runTop20ClaimImport');b.disabled=true;b.textContent='Importing…';
 try{
  const rows=JSON.parse($('bulkClaimJson').value);
  const {projects,sources}=await fetchTop20ImportContext();
  validateBulkClaimRows(rows,projects,sources);
  const {data:existing,error:existingError}=await supabase.from('research_claims').select('id,project_id,claim_key,claim_text,status,created_by').in('project_id',projects.map(p=>p.id));
  if(existingError)throw existingError;
  const existingMap=new Map((existing||[]).map(c=>[c.project_id+'|'+c.claim_key,c]));
  const claimPayload=rows.filter(r=>!existingMap.has(projects.find(p=>p.ticker===r.ticker).id+'|'+r.claim_key)).map(r=>{
   const p=projects.find(x=>x.ticker===r.ticker);
   return {project_id:p.id,claim_key:r.claim_key,claim_text:r.claim_text.trim(),claim_category:r.claim_category,limitation_note:r.limitation_note.trim(),created_by:currentUser.id,status:'draft'};
  });
  let inserted=[];
  if(claimPayload.length){
   const {data,error}=await supabase.from('research_claims').insert(claimPayload).select('id,project_id,claim_key');
   if(error)throw new Error('Draft claim batch insert failed: '+error.message);
   inserted=data||[];
  }
  const claimMap=new Map([...(existing||[]).filter(c=>c.status==='draft'&&c.created_by===currentUser.id).map(c=>[c.project_id+'|'+c.claim_key,c]),...inserted.map(c=>[c.project_id+'|'+c.claim_key,c])]);
  const passages=rows.map(r=>{
   const p=projects.find(x=>x.ticker===r.ticker),c=claimMap.get(p.id+'|'+r.claim_key),s=sources.find(x=>x.id===r.evidence_source_id);
   if(!c)throw new Error(r.ticker+': could not resolve newly created draft claim.');
   return {claim_id:c.id,project_id:p.id,evidence_source_id:s.id,relation:r.relation,locator:r.locator.trim(),supporting_passage:r.supporting_passage.trim(),interpretation_note:r.interpretation_note.trim(),source_url_snapshot:s.source_url,source_date:s.published_at?new Date(s.published_at).toISOString().slice(0,10):null,added_by:currentUser.id};
  });
  const {error:passageError}=await supabase.from('claim_evidence_passages').insert(passages);
  if(passageError)throw new Error('Claims were saved as Draft, but passage batch failed: '+passageError.message+'. Correct the issue and rerun the same JSON; the importer can resume drafts that have no passages.');
  message('bulkClaimImportMessage','SUCCESS — 20 Draft Claims and 20 supporting passages inserted under your signed-in Admin identity. All source records retain their existing review status; nothing was verified or published.');
  $('claimProject').value='';
  await loadResearchProjects();await loadClaimProjectOptions();
  const summary=await supabase.from('research_claims').select('id',{count:'exact',head:true}).in('project_id',projects.map(p=>p.id));
  if(summary.error)message('bulkClaimImportMessage','Import request succeeded. Could not refresh count: '+summary.error.message,true);
  else message('bulkClaimImportMessage','SUCCESS — 20 Draft Claims and 20 supporting passages submitted. Top 20 ledger now contains '+(summary.count??'an unknown number')+' claims. Nothing was verified or published.');
  $('runTop20ClaimImport').disabled=true;top20ImportValidated=false;
  await loadClaims(projects[0].id);await loadClaimOptions(projects[0].id);
 }catch(err){message('bulkClaimImportMessage','Import incomplete: '+(err?.message||'Unknown error')+'. Check the live ledger before retrying.',true);}
 finally{b.disabled=false;b.textContent='Import 20 Draft Claims + Passages';top20ImportValidated=false;}
});

/* Claim-level evidence ledger */
async function loadClaimProjectOptions(){
 const sel=$('claimProject'); if(!sel)return;
 const previous=sel.value;sel.replaceChildren(new Option('Select project',''));
 cachedProjects.forEach(p=>sel.add(new Option(p.name+' · '+p.status,p.id)));
 if(previous)sel.value=previous;
}
async function loadClaimOptions(projectId){
 const claimSel=$('passageClaim'), evidenceSel=$('passageEvidence');
 claimSel.replaceChildren(new Option('Select claim',''));
 evidenceSel.replaceChildren(new Option('Select source',''));
 if(!projectId)return;
 const [{data:claims,error:ce},{data:sources,error:se}]=await Promise.all([
  supabase.from('research_claims').select('id,claim_key,claim_text,status,created_by').eq('project_id',projectId).in('status',['draft','needs_review']).order('created_at',{ascending:false}),
  supabase.from('evidence_sources').select('id,title,kind,status,source_url').eq('project_id',projectId).order('title')
 ]);
 if(ce){message('claimMessage',ce.message,true);return;}
 if(se){message('passageMessage',se.message,true);return;}
 (claims||[]).forEach(c=>claimSel.add(new Option(c.claim_key+' · '+c.status,c.id)));
 (sources||[]).forEach(s=>evidenceSel.add(new Option(s.title+' · '+s.status,s.id)));
}
async function loadClaims(projectId){
 const list=$('claimList');list.replaceChildren(safeText('p','Loading claims…','muted'));
 if(!projectId){list.append(safeText('p','Select a project to load its claim ledger.','muted'));return;}
 const {data:claims,error}=await supabase.from('research_claims')
  .select('id,project_id,claim_key,claim_text,claim_category,status,limitation_note,created_by,reviewed_by,reviewed_at,review_due_at,reviewer_decision_note,created_at')
  .eq('project_id',projectId).order('created_at',{ascending:false});
 if(error){list.replaceChildren(safeText('p',error.message,'message error'));return;}
 list.replaceChildren();
 if(!claims?.length){list.append(safeText('p','No claims recorded for this project yet.','muted'));return;}
 for(const claim of claims){
  const card=safeText('article','','project-item');
  card.append(safeText('strong',claim.claim_key+' · '+claim.status.toUpperCase()));
  card.append(safeText('div',claim.claim_category+' · Author: '+claim.created_by+' · '+new Date(claim.created_at).toLocaleString(),'project-meta'));
  card.append(safeText('p',claim.claim_text,'claim-statement'));
  if(claim.limitation_note)card.append(safeText('p','Limitations: '+claim.limitation_note,'muted'));
  const {data:passages,error:pe}=await supabase.from('claim_evidence_passages')
   .select('id,evidence_source_id,relation,locator,supporting_passage,interpretation_note,source_url_snapshot,evidence_sources(title,status,review_due_at)')
   .eq('claim_id',claim.id).order('created_at');
  if(pe)card.append(safeText('p','Passages unavailable: '+pe.message,'message error'));
  else if(!passages?.length)card.append(safeText('p','No supporting passages linked yet.','muted'));
  else passages.forEach(p=>{
   const box=safeText('div','','claim-passage');
   box.append(safeText('b',(p.relation||'').toUpperCase()+' · '+(p.evidence_sources?.title||p.evidence_source_id)));
   box.append(safeText('small','Source status: '+(p.evidence_sources?.status||'unknown')+' · Locator: '+p.locator,'muted'));
   box.append(safeText('blockquote',p.supporting_passage));
   box.append(safeText('p',p.interpretation_note,'muted'));
   const a=document.createElement('a');a.href=p.source_url_snapshot;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open exact source';box.append(a);
   card.append(box);
  });
  if(claim.status==='draft' && claim.created_by===currentUser.id){
   const submit=document.createElement('button');submit.type='button';submit.className='secondary';submit.textContent='Submit claim for independent review';
   submit.addEventListener('click',async()=>{
    const {error}=await supabase.from('research_claims').update({status:'needs_review'}).eq('id',claim.id).eq('status','draft');
    if(error){window.alert(error.message);return;}await loadClaims(projectId);await loadClaimOptions(projectId);
   });card.append(submit);
  }
  if(claim.status==='needs_review' && claim.created_by!==currentUser.id && ['admin','reviewer'].includes(currentProfileRole)){
   const actions=safeText('div','','workflow-actions');
   for(const decision of ['verified','rejected']){
    const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=decision==='verified'?'Verify claim':'Reject claim';
    b.addEventListener('click',async()=>{
     const rationale=window.prompt('Independent reviewer rationale (minimum 20 characters):');if(rationale===null)return;
     if(rationale.trim().length<20){window.alert('Please provide at least 20 characters of rationale.');return;}
     const fields={status:decision,reviewed_by:currentUser.id,reviewer_decision_note:rationale.trim(),review_due_at:null};
     if(decision==='verified'){
      const due=window.prompt('Next review due date (YYYY-MM-DD):');if(due===null)return;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(due)){window.alert('Use YYYY-MM-DD.');return;}
      const dt=new Date(due+'T23:59:59');if(Number.isNaN(dt.getTime())||dt<=new Date()){window.alert('A valid future date is required.');return;}
      fields.review_due_at=dt.toISOString();
     }
     const {error}=await supabase.from('research_claims').update(fields).eq('id',claim.id).eq('status','needs_review');
     if(error){window.alert(error.message);return;}await loadClaims(projectId);await loadClaimOptions(projectId);
    });actions.append(b);
   }
   card.append(actions);
  }
  if(claim.reviewed_at)card.append(safeText('small','Decision '+claim.status+' by '+claim.reviewed_by+' · '+new Date(claim.reviewed_at).toLocaleString()+' · Due '+(claim.review_due_at?new Date(claim.review_due_at).toLocaleDateString():'not applicable'),'muted'));
  if(claim.reviewer_decision_note)card.append(safeText('p','Reviewer rationale: '+claim.reviewer_decision_note,'muted'));
  list.append(card);
 }
}
$('claimProject')?.addEventListener('change',async e=>{await loadClaimOptions(e.target.value);await loadClaims(e.target.value);});
$('refreshClaims')?.addEventListener('click',()=>loadClaims($('claimProject').value));
$('claimForm')?.addEventListener('submit',async e=>{
 e.preventDefault();message('claimMessage','Saving draft claim…');
 const projectId=$('claimProject').value;
 const payload={project_id:projectId,claim_key:$('claimKey').value.trim().toLowerCase(),claim_text:$('claimText').value.trim(),claim_category:$('claimCategory').value,limitation_note:$('claimLimitations').value.trim()||null,created_by:currentUser.id,status:'draft'};
 const {error}=await supabase.from('research_claims').insert(payload);
 if(error){message('claimMessage',error.message,true);return;}
 e.target.reset();$('claimProject').value=projectId;message('claimMessage','Claim saved as Draft. Attach exact source passages before submission.');await loadClaimOptions(projectId);await loadClaims(projectId);
});
$('claimPassageForm')?.addEventListener('submit',async e=>{
 e.preventDefault();message('passageMessage','Attaching source passage…');
 const claimId=$('passageClaim').value,sourceId=$('passageEvidence').value;
 const {data:claim,error:ce}=await supabase.from('research_claims').select('id,project_id').eq('id',claimId).maybeSingle();
 if(ce||!claim){message('passageMessage',ce?.message||'Claim not found.',true);return;}
 const {data:source,error:se}=await supabase.from('evidence_sources').select('id,source_url,published_at').eq('id',sourceId).eq('project_id',claim.project_id).maybeSingle();
 if(se||!source){message('passageMessage',se?.message||'Evidence source does not match this project.',true);return;}
 const payload={claim_id:claim.id,project_id:claim.project_id,evidence_source_id:source.id,relation:$('passageRelation').value,locator:$('passageLocator').value.trim(),supporting_passage:$('passageText').value.trim(),interpretation_note:$('passageInterpretation').value.trim(),source_url_snapshot:source.source_url,source_date:source.published_at?new Date(source.published_at).toISOString().slice(0,10):null,added_by:currentUser.id};
 const {error}=await supabase.from('claim_evidence_passages').insert(payload);
 if(error){message('passageMessage',error.message,true);return;}
 e.target.reset();message('passageMessage','Exact source passage linked. The source itself remains in its existing review status.');await loadClaims(claim.project_id);await loadClaimOptions(claim.project_id);
});

async function loadAssessments(){
 const {data,error}=await supabase.from('assessments').select('id,project_id,version,status,methodology_version,prepared_by,created_at,projects(name)').order('created_at',{ascending:false});
 const list=$('assessmentList');list.replaceChildren();
 if(error){list.append(safeText('p',error.message,'message error'));return;}
 const risk=$('riskAssessment'),dim=$('dimensionAssessment'),ind=$('indicatorAssessment'),workflow=$('approvalAssessment');
 [risk,dim,ind,workflow].forEach(s=>s.replaceChildren(new Option('Select assessment','')));
 if(!data?.length){list.append(safeText('p','No assessments yet.','muted'));return;}
 data.forEach(a=>{
  const label=(a.projects?.name||'Project')+' · v'+a.version+' · '+a.status;
  [risk,dim,ind,workflow].forEach(s=>s.add(new Option(label,a.id)));
  const card=safeText('article','','project-item');
  card.append(safeText('strong',label));
  card.append(safeText('div','Methodology: '+a.methodology_version+' · Prepared by: '+(a.prepared_by||'Unknown'),'project-meta'));
  list.append(card);
 });
}
$('assessmentForm').addEventListener('submit',async e=>{e.preventDefault();message('assessmentMessage','Creating draft…');const projectId=$('assessmentProject').value;const {data:prior,error:priorError}=await supabase.from('assessments').select('version').eq('project_id',projectId).order('version',{ascending:false}).limit(1);if(priorError){message('assessmentMessage',priorError.message,true);return;}const payload={project_id:projectId,version:(prior?.[0]?.version||0)+1,status:'draft',methodology_version:$('methodologyVersion').value.trim(),summary:$('assessmentSummary').value.trim(),limitations:$('assessmentLimitations').value.trim(),prepared_by:currentUser.id,overall_score:null,evidence_coverage:null,confidence_label:null};const {error}=await supabase.from('assessments').insert(payload);if(error){message('assessmentMessage',error.message,true);return;}e.target.reset();$('methodologyVersion').value='1.0';message('assessmentMessage','Assessment draft created. No score was generated.');await loadAssessments();});

$('prepareTop20Assessments').addEventListener('click',async()=>{
 const button=$('prepareTop20Assessments');
 if(!currentUser){message('top20AssessmentMessage','Sign in with an authorized AhplaX staff account first.',true);return;}
 if(!window.confirm('Prepare draft-only assessment records for the 20 Top 20 projects? No scores or reviewer decisions will be created.'))return;
 button.disabled=true;button.textContent='Preparing draft assessments…';
 message('top20AssessmentMessage','Loading Top 20 projects and existing assessment versions…');
 const tickers=['BTC','ETH','USDT','USDC','BNB','XRP','SOL','FIGR_HELOC','TRX','AVAX','DOGE','LEO','XMR','DOT','POL','LINK','XLM','USDS','USDE','DAI'];
 try{
  const {data:projects,error:projectError}=await supabase.from('projects').select('id,name,ticker').in('ticker',tickers);
  if(projectError)throw projectError;
  if((projects||[]).length!==20)throw new Error('Expected 20 Top 20 projects; found '+(projects||[]).length+'. No assessment records were created.');
  const {data:existing,error:existingError}=await supabase.from('assessments').select('id,project_id,version,status').in('project_id',projects.map(p=>p.id));
  if(existingError)throw existingError;
  let created=0,reused=0;
  for(const project of projects){
   const versions=(existing||[]).filter(a=>a.project_id===project.id);
   const draft=versions.filter(a=>a.status==='draft').sort((a,b)=>b.version-a.version)[0];
   if(draft){reused++;continue;}
   const version=Math.max(0,...versions.map(a=>a.version||0))+1;
   const payload={
    project_id:project.id,version,status:'draft',methodology_version:'1.0',
    summary:'Top 20 research assessment draft. Official primary-source discovery has started; indicator-level evidence mapping and independent review remain incomplete. No score is assigned.',
    limitations:'All indicator ratings remain unknown until relevant, current, project-matched evidence is reviewed. A URL opening or an official project statement is not independent corroboration. No public Trust Score or publication approval is implied.',
    prepared_by:currentUser.id,overall_score:null,evidence_coverage:null,confidence_label:null
   };
   const {data:inserted,error:insertError}=await supabase.from('assessments').insert(payload).select('id').single();
   if(insertError)throw new Error(project.ticker+': '+insertError.message);
   created++;
  }
  await loadAssessments();
  const first=(await supabase.from('assessments').select('id,projects!inner(ticker)').in('projects.ticker',tickers).eq('status','draft').order('created_at',{ascending:true}).limit(1)).data?.[0];
  if(first){$('indicatorAssessment').value=first.id;await loadIndicatorReviews(first.id);}
  message('top20AssessmentMessage','Complete: '+created+' new draft assessment(s), '+reused+' existing draft(s) reused. Each selected assessment opens the 30-indicator checklist; all indicators remain Not reviewed until evidence-based staff review is submitted. No ratings, scores, evidence approvals, or publication were created.');
 }catch(error){message('top20AssessmentMessage','Preparation stopped: '+(error.message||String(error))+'. Check created drafts before retrying.',true);}
 finally{button.disabled=false;button.textContent='Prepare Top 20 draft assessments';}
});

async function loadRiskEvidence(assessmentId){const sel=$('riskEvidence');sel.replaceChildren(new Option('No linked evidence',''));if(!assessmentId)return;const {data:a}=await supabase.from('assessments').select('project_id').eq('id',assessmentId).maybeSingle();if(!a)return;const {data}=await supabase.from('evidence_sources').select('id,title,status').eq('project_id',a.project_id);(data||[]).forEach(x=>sel.add(new Option(x.title+' · '+x.status,x.id)));}
$('riskAssessment').addEventListener('change',e=>loadRiskEvidence(e.target.value));
$('riskForm').addEventListener('submit',async e=>{e.preventDefault();message('riskMessage','Saving risk finding…');const payload={assessment_id:$('riskAssessment').value,severity:$('riskSeverity').value,title:$('riskTitle').value.trim(),description:$('riskDescription').value.trim(),evidence_source_id:$('riskEvidence').value||null,status:'open'};const {error}=await supabase.from('risk_findings').insert(payload);if(error){message('riskMessage',error.message,true);return;}e.target.reset();message('riskMessage','Risk finding saved. It remains part of a draft assessment until reviewed and published.');});
const originalVerifyAdmin=verifyAdmin;
verifyAdmin=async function(user){await originalVerifyAdmin(user);if(dashboard && !dashboard.hidden){await loadResearchProjects();await loadAssessments();if(currentProfileRole==='admin')await loadStaffProfiles();}};

async function reviewEvidence(id,status,projectId,item){
  const note=window.prompt('Reviewer decision note: explain the evidence assessment and any limitations.');
  if(note===null)return;
  if(!note.trim()){window.alert('A reviewer note is required.');return;}
  const fields={reviewer_note:note.trim(),reviewed_by:currentUser.id,checked_at:new Date().toISOString(),status,review_due_at:null};
  if(item?.requires_independent_review){
    if(item.submitted_by===currentUser.id){window.alert('Independent review required: you cannot decide evidence you submitted.');return;}
    const scope=window.prompt('Audit / disclosure scope: which component, contracts, chain, or program does this source cover?');
    if(scope===null)return;if(!scope.trim()){window.alert('Source scope is required.');return;}
    const reportDate=window.prompt('Report / disclosure date (YYYY-MM-DD), or leave blank if not applicable:');
    if(reportDate===null)return;if(reportDate.trim()&&!/^\d{4}-\d{2}-\d{2}$/.test(reportDate.trim())){window.alert('Use YYYY-MM-DD or leave blank.');return;}
    const codeVersion=window.prompt('Affected code commit / version / deployment, or enter N/A if not applicable:');
    if(codeVersion===null)return;
    const findings=window.prompt('Findings summary: state the report outcome and material limitations. Do not paste exploit instructions.');
    if(findings===null)return;if(!findings.trim()){window.alert('A findings summary is required.');return;}
    const remediation=window.prompt('Remediation status: e.g. fixed and retested, accepted risk, open, not stated, or not applicable. Include source-backed context.');
    if(remediation===null)return;if(!remediation.trim()){window.alert('Remediation status is required.');return;}
    Object.assign(fields,{review_scope:scope.trim(),report_date:reportDate.trim()||null,code_version:codeVersion.trim()||null,findings_summary:findings.trim(),remediation_status:remediation.trim()});
  }
  if(status==='verified'){
    const dueInput=window.prompt('Set next review due date (YYYY-MM-DD), based on report age, code changes and source volatility:');
    if(dueInput===null)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(dueInput)){window.alert('Use YYYY-MM-DD format.');return;}
    const dueDate=new Date(dueInput+'T23:59:59');
    if(Number.isNaN(dueDate.getTime())||dueDate<=new Date()){window.alert('The review due date must be a valid future date.');return;}
    fields.review_due_at=dueDate.toISOString();
  }
  const {error}=await supabase.from('evidence_sources').update(fields).eq('id',id);
  if(error){window.alert(error.message);return;}
  await loadEvidence(projectId);
}

const methodologyIndicators = [
 ['transparency','Transparency',20,[
  ['transparency_disclosures','Project disclosures'],['transparency_governance','Governance and decision-making'],['transparency_treasury','Treasury and material relationships'],['transparency_incidents','Change and incident communication'],['transparency_consistency','Consistency and accountability']]],
 ['security_evidence','Security evidence',20,[
  ['security_independent_review','Independent security review'],['security_remediation','Finding remediation'],['security_privileged_controls','Privileged access controls'],['security_operations','Operational security'],['security_deployment_verification','On-chain and deployment verification']]],
 ['tokenomics','Tokenomics',15,[
  ['tokenomics_supply','Supply and issuance'],['tokenomics_allocation','Allocation and vesting'],['tokenomics_utility','Utility and value flows'],['tokenomics_distribution','Distribution and concentration'],['tokenomics_resilience','Economic resilience']]],
 ['team_verification','Team verification',15,[
  ['team_roles','Role clarity'],['team_experience','Experience evidence'],['team_continuity','Responsibility and continuity'],['team_accountability','Accountability'],['team_conflicts','Disclosure and conflicts']]],
 ['development_activity','Development activity',15,[
  ['development_repository','Repository authenticity'],['development_maintenance','Maintenance activity'],['development_releases','Release and change management'],['development_engineering','Engineering quality signals'],['development_issue_response','Issue and security response']]],
 ['documentation','Documentation',15,[
  ['documentation_architecture','Architecture and design'],['documentation_operations','User and protocol operation'],['documentation_developer','Developer documentation'],['documentation_risks','Risks and limitations'],['documentation_maintenance','Accuracy and maintenance']]]
];

$('indicatorAssessment').addEventListener('change',e=>loadIndicatorReviews(e.target.value));
async function loadIndicatorReviews(assessmentId){
 const list=$('indicatorReviewList');list.replaceChildren();
 if(!assessmentId){list.append(safeText('p','Select an assessment to load its 30 indicators.','muted'));return;}
 const {data:a,error:ae}=await supabase.from('assessments').select('project_id,status').eq('id',assessmentId).maybeSingle();
 if(ae||!a){list.append(safeText('p',ae?.message||'Assessment not found.','message error'));return;}
 if(a.status!=='draft'){list.append(safeText('p','Only draft assessments can be edited.','message error'));return;}
 const [{data:evidence,error:ee},{data:reviews,error:re}]=await Promise.all([
  supabase.from('evidence_sources').select('id,title,kind,source_url,checked_at,review_due_at').eq('project_id',a.project_id).eq('status','verified').gt('review_due_at',new Date().toISOString()),
  supabase.from('assessment_indicator_reviews').select('indicator_key,dimension_key,rating,evidence_source_id,rationale,evidence_summary').eq('assessment_id',assessmentId)
 ]);
 if(ee||re){list.append(safeText('p',ee?.message||re?.message,'message error'));return;}
 const reviewMap=new Map((reviews||[]).map(x=>[x.indicator_key,x]));
 const verified=evidence||[];
 methodologyIndicators.forEach(([dimension,label,weight,items])=>{
  const group=safeText('section','','project-item');
  group.append(safeText('strong',label+' · '+weight+'%'));
  items.forEach(([key,name])=>{
   const saved=reviewMap.get(key)||{};
   const card=safeText('article','','indicator-card');
   card.append(safeText('strong',name));
   const grid=safeText('div','','indicator-grid');
   const ratingLabel=safeText('label','Rating (0–4)');const rating=document.createElement('select');
   rating.add(new Option('Unknown / not rated',''));for(let n=0;n<=4;n++)rating.add(new Option(n+' · '+['Material deficiency','Weak','Partial','Good','Strong'][n],String(n)));
   if(saved.rating!==null&&saved.rating!==undefined)rating.value=String(saved.rating);
   ratingLabel.append(rating);
   const evidenceLabel=safeText('label','Verified evidence source');const ev=document.createElement('select');ev.add(new Option('No evidence selected',''));
   verified.forEach(v=>ev.add(new Option(v.title+' · '+v.kind,v.id)));
   if(saved.evidence_source_id)ev.value=saved.evidence_source_id;
   evidenceLabel.append(ev);
   const rationaleLabel=safeText('label','Reviewer rationale');const rationale=document.createElement('textarea');rationale.rows=2;rationale.maxLength=2000;rationale.required=true;rationale.value=saved.rationale||'';rationale.placeholder='Explain what the evidence supports and its limits.';rationaleLabel.append(rationale);
   const summaryLabel=safeText('label','Evidence summary (optional)');const summary=document.createElement('textarea');summary.rows=2;summary.maxLength=1200;summary.value=saved.evidence_summary||'';summaryLabel.append(summary);
   const save=document.createElement('button');save.type='button';save.className='secondary';save.textContent='Save indicator review';
   const status=safeText('p',saved.indicator_key?'Saved review':'Not reviewed','message');
   save.addEventListener('click',async()=>{
    const ratingValue=rating.value===''?null:Number(rating.value);
    if(!rationale.value.trim()){status.textContent='Reviewer rationale is required.';status.classList.add('error');return;}
    if(ratingValue!==null&&!ev.value){status.textContent='A verified evidence source is required for a rated indicator.';status.classList.add('error');return;}
    save.disabled=true;status.textContent='Saving…';status.classList.remove('error');
    const payload={assessment_id:assessmentId,dimension_key:dimension,indicator_key:key,indicator_name:name,rating:ratingValue,evidence_source_id:ev.value||null,rationale:rationale.value.trim(),evidence_summary:summary.value.trim()||null};
    const {error}=await supabase.from('assessment_indicator_reviews').upsert(payload,{onConflict:'assessment_id,indicator_key'});
    save.disabled=false;
    if(error){status.textContent=error.message;status.classList.add('error');return;}
    status.textContent=ratingValue===null?'Saved as unknown / not rated.':'Saved with verified evidence.';status.classList.remove('error');
   });
   grid.append(ratingLabel,evidenceLabel,rationaleLabel,summaryLabel);
   card.append(grid,save,status);group.append(card);
  });
  list.append(group);
 });
}
$('previewV1Assessment').addEventListener('click',async()=>{
 const assessmentId=$('indicatorAssessment').value;const result=$('previewV1Result');result.replaceChildren();
 if(!assessmentId){message('previewV1Message','Select an assessment first.',true);return;}
 message('previewV1Message','Checking all 30 indicators and verified evidence…');
 const {data,error}=await supabase.rpc('ahplax_preview_assessment',{p_assessment_id:assessmentId});
 if(error){message('previewV1Message','Preview unavailable: '+error.message,true);return;}
 const p=data||{};const card=safeText('article','','project-item');
 card.append(safeText('strong',p.ready?'Methodology v1.0 · Draft preview':'Readiness check'));
 card.append(safeText('p',p.reason||'All required indicator reviews are complete.','muted'));
 card.append(safeText('div','Indicators with ratings: '+(p.indicator_count??0)+'/30','project-meta'));
 card.append(safeText('div','Completed dimensions: '+(p.dimension_count??0)+'/6 · Evidence coverage: '+(p.evidence_coverage??0)+'%','project-meta'));
 if(p.ready)card.append(safeText('div',Number(p.preview_score).toFixed(1)+'/100 · NOT PUBLISHED','project-meta'));
 card.append(safeText('p','This is an internal draft calculation only. Independent approval is not implemented; no public rating is issued.','muted'));
 result.append(card);message('previewV1Message',p.ready?'Draft preview calculated. It remains unpublished.':'Not ready. No overall score was calculated.',!p.ready);
});

const dimensionWeights={transparency:20,security_evidence:20,tokenomics:15,team_verification:15,development_activity:15,documentation:15};
$('dimensionAssessment').addEventListener('change',async e=>{const assessmentId=e.target.value;const evidence=$('dimensionEvidence');evidence.replaceChildren(new Option('Select verified evidence',''));$('dimensionList').replaceChildren();if(!assessmentId)return;const {data:a}=await supabase.from('assessments').select('project_id').eq('id',assessmentId).maybeSingle();if(!a)return;const {data:ev,error}=await supabase.from('evidence_sources').select('id,title,kind,checked_at,review_due_at').eq('project_id',a.project_id).eq('status','verified').gt('review_due_at',new Date().toISOString());if(error){message('dimensionMessage',error.message,true);return;}(ev||[]).forEach(x=>evidence.add(new Option(x.title+' · '+x.kind,x.id)));await loadDimensions(assessmentId);});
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



$('runReviewerRateLimitTest').addEventListener('click',async()=>{
 if(currentProfileRole!=='admin'){message('reviewerRateLimitTestMessage','Only an administrator can run this test.',true);return;}
 const button=$('runReviewerRateLimitTest');
 button.disabled=true;button.textContent='Testing rate limiter…';
 message('reviewerRateLimitTestMessage','Running six isolated test requests. No invitation email will be sent.');
 const runId=crypto.randomUUID();
 const results=[];
 try{
  for(let attempt=1;attempt<=6;attempt++){
   const {data,error}=await supabase.functions.invoke('reviewer-invite-rate-limit-test',{body:{test_run_id:runId}});
   if(!error && data?.status===200 && data?.allowed===true){
    results.push({attempt,status:200,remaining:data.remaining});
    continue;
   }
   const status=Number(error?.context?.status||data?.status||0);
   if(attempt===6 && status===429){
    results.push({attempt,status:429,remaining:0});
    break;
   }
   throw new Error('Unexpected result on request '+attempt+': HTTP '+status+' '+(data?.error||error?.message||'Unknown response'));
  }
  const passed=results.length===6 && results.slice(0,5).every((r,i)=>r.status===200&&r.remaining===4-i) && results[5].status===429;
  if(passed){
   message('reviewerRateLimitTestMessage','PASS — requests 1–5 returned HTTP 200; request 6 returned HTTP 429. Isolated test bucket only; no invitation email sent and live invitation quota unchanged.');
  }else{
   message('reviewerRateLimitTestMessage','FAIL — unexpected response sequence: '+results.map(r=>'#'+r.attempt+'='+r.status).join(', '),true);
  }
 }catch(err){
  message('reviewerRateLimitTestMessage','Test could not complete: '+(err?.message||'Unknown error'),true);
 }finally{
  button.disabled=false;button.textContent='Run 5 + 1 rate-limit test';
 }
});

$('reviewerInviteForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(currentProfileRole!=='admin'){message('reviewerInviteMessage','Only an administrator can invite reviewers.',true);return;}
 const email=$('reviewerInviteEmail').value.trim();
 const name=$('reviewerInviteName').value.trim();
 const button=$('sendReviewerInvite');button.disabled=true;button.textContent='Sending invitation…';
 message('reviewerInviteMessage','Sending a secure invitation email…');
 try{
  const {data,error}=await supabase.functions.invoke('invite-reviewer',{body:{email,name}});
  if(error){message('reviewerInviteMessage',error.message||'Invitation request failed.',true);return;}
  if(!data?.invited){message('reviewerInviteMessage',data?.error||'Invitation was not sent.',true);return;}
  if(data.roleAssigned===false){
   message('reviewerInviteMessage','Invitation sent to '+email+', but Reviewer role assignment needs administrator attention. Do not use this account for evidence approval yet. '+(data.error||''),true);
   return;
  }
  message('reviewerInviteMessage','Invitation sent to '+email+'. Reviewer role assigned. The invitee must accept the email and set their own password before signing in.');
  $('reviewerInviteForm').reset();
  await loadStaffProfiles();
 }catch(err){
  message('reviewerInviteMessage',err?.message||'Invitation request failed.',true);
 }finally{
  button.disabled=false;button.textContent='Send reviewer invitation';
 }
});

let staffProfilesCache=[];
async function loadStaffProfiles(){
 if(currentProfileRole!=='admin')return;
 const {data,error}=await supabase.from('profiles').select('id,display_name,role').order('created_at',{ascending:true});
 const select=$('staffProfileSelect');select.replaceChildren(new Option('Select user profile',''));
 if(error){message('staffAccessMessage',error.message,true);return;}
 staffProfilesCache=data||[];
 staffProfilesCache.forEach(p=>select.add(new Option((p.display_name||'User')+' · '+p.role+' · '+p.id.slice(0,8),p.id)));
 const list=$('staffProfilesList');list.replaceChildren();
 (data||[]).forEach(p=>{const card=safeText('article','','project-item');card.append(safeText('strong',p.display_name||'Unnamed user'));card.append(safeText('div',p.id+' · '+p.role,'project-meta'));list.append(card);});
}
$('staffProfileSelect').addEventListener('change',()=>{
 const selected=staffProfilesCache.find(p=>p.id===$('staffProfileSelect').value);
 if(selected)$('staffRoleSelect').value=selected.role;
});
$('saveStaffRole').addEventListener('click',async()=>{
 const userId=$('staffProfileSelect').value,role=$('staffRoleSelect').value;
 if(!userId){message('staffAccessMessage','Select a user profile first.',true);return;}
 if(userId===currentUser.id&&role!=='admin'){message('staffAccessMessage','You cannot change your own administrator role here.',true);return;}
 const {error}=await supabase.from('profiles').update({role}).eq('id',userId);
 if(error){message('staffAccessMessage',error.message,true);return;}
 message('staffAccessMessage','User role updated. They may need to sign in again.');
 await loadStaffProfiles();
});
$('assignResearchLead').addEventListener('click',async()=>{
 const userId=$('staffProfileSelect').value;
 if(!userId){message('staffAccessMessage','Select a user profile first.',true);return;}
 const {data:profile,error:pe}=await supabase.from('profiles').select('role').eq('id',userId).maybeSingle();
 if(pe||!profile||!['reviewer','admin'].includes(profile.role)){message('staffAccessMessage','Set this user to Reviewer or Administrator before assigning Research Lead.',true);return;}
 const {error}=await supabase.from('research_lead_assignments').insert({user_id:userId,assigned_by:currentUser.id});
 if(error){message('staffAccessMessage',error.message,true);return;}
 message('staffAccessMessage','Research Lead assignment saved.');
});
$('approvalAssessment').addEventListener('change',e=>loadApprovalWorkflow(e.target.value));
async function loadApprovalWorkflow(assessmentId){
 const history=$('approvalHistory');history.replaceChildren();
 if(!assessmentId){message('workflowStatus','Select an assessment to view its workflow.');return;}
 const [{data:a,error:ae},{data:approvals,error:apError},{data:lead}]=await Promise.all([
  supabase.from('assessments').select('id,status,prepared_by,methodology_version,overall_score,evidence_coverage').eq('id',assessmentId).maybeSingle(),
  supabase.from('assessment_approvals').select('approval_stage,decision,approver_id,comments,created_at').eq('assessment_id',assessmentId).order('created_at',{ascending:true}),
  supabase.from('research_lead_assignments').select('user_id').eq('user_id',currentUser.id).maybeSingle()
 ]);
 if(ae||apError||!a){message('workflowStatus',ae?.message||apError?.message||'Assessment not found.',true);return;}
 currentIsResearchLead=!!lead;
 message('workflowStatus','Status: '+a.status+' · Methodology: '+a.methodology_version+(a.overall_score!==null?' · Published score: '+a.overall_score+'/100':''));
 $('submitForReview').hidden=!(a.status==='draft' && currentProfileRole!=='reader');
 $('approveIndependent').hidden=!(a.status==='in_review' && ['admin','reviewer'].includes(currentProfileRole) && currentUser.id!==a.prepared_by);
 $('rejectIndependent').hidden=$('approveIndependent').hidden;
 $('approveLead').hidden=!(a.status==='in_review' && currentIsResearchLead && currentUser.id!==a.prepared_by);
 $('rejectLead').hidden=$('approveLead').hidden;
 $('publishAssessment').hidden=!(a.status==='in_review' && currentProfileRole==='admin');
 if(!approvals?.length)history.append(safeText('p','No approvals submitted yet.','muted'));
 (approvals||[]).forEach(x=>{
  const card=safeText('article','','project-item');
  card.append(safeText('strong',x.approval_stage.replace('_',' ')+' · '+x.decision));
  card.append(safeText('div','Approver: '+x.approver_id+' · '+new Date(x.created_at).toLocaleString(),'project-meta'));
  card.append(safeText('p',x.comments,'muted'));history.append(card);
 });
}
async function submitApproval(stage,decision){
 const assessmentId=$('approvalAssessment').value,comments=$('approvalComments').value.trim();
 if(!assessmentId){message('workflowStatus','Select an assessment first.',true);return;}
 if(comments.length<8){message('workflowStatus','Add a meaningful review comment (at least 8 characters).',true);return;}
 const {error}=await supabase.from('assessment_approvals').insert({assessment_id:assessmentId,approval_stage:stage,decision,comments});
 if(error){message('workflowStatus',error.message,true);return;}
 $('approvalComments').value='';
 message('workflowStatus','Approval decision saved.');await loadApprovalWorkflow(assessmentId);
}
$('submitForReview').addEventListener('click',async()=>{
 const id=$('approvalAssessment').value;if(!id){message('workflowStatus','Select an assessment first.',true);return;}
 const {error}=await supabase.from('assessments').update({status:'in_review'}).eq('id',id).eq('status','draft');
 if(error){message('workflowStatus',error.message,true);return;}
 message('workflowStatus','Assessment submitted for independent review.');await loadApprovalWorkflow(id);await loadAssessments();
});
$('approveIndependent').addEventListener('click',()=>submitApproval('independent_review','approved'));
$('rejectIndependent').addEventListener('click',()=>submitApproval('independent_review','rejected'));
$('approveLead').addEventListener('click',()=>submitApproval('research_lead','approved'));
$('rejectLead').addEventListener('click',()=>submitApproval('research_lead','rejected'));
$('publishAssessment').addEventListener('click',async()=>{
 const id=$('approvalAssessment').value;if(!id){message('workflowStatus','Select an assessment first.',true);return;}
 if(!window.confirm('Publish this assessment? The database will re-check all 30 indicators, both independent approvals, distinct identities, project status and critical risks.'))return;
 const {error}=await supabase.from('assessments').update({status:'published'}).eq('id',id).eq('status','in_review');
 if(error){message('workflowStatus',error.message,true);return;}
 message('workflowStatus','Assessment published. Trust Score and evidence coverage were calculated by the database.');
 await loadApprovalWorkflow(id);await loadAssessments();
});


// Tokenomist candidate import and independent review queue.
function tokenUnlockMessage(text,isError=false){message('tokenUnlockCandidateMessage',text,isError);}
function tokenUnlockSafeUrl(value){
 try{const u=new URL(value);return u.protocol==='https:'?u.href:null;}catch{return null;}
}
async function loadSupplyClassifications(){
 const list=$('supplyClassificationList'),summary=$('supplyClassificationSummary'),button=$('refreshSupplyClassifications');
 if(!list||!summary||!button)return;
 button.disabled=true;button.textContent='Loading…';
 list.replaceChildren(safeText('p','Loading Top 20 supply classifications…','muted'));
 message('supplyClassificationMessage','Loading classifications…');
 try{
  const [{data:rows,error:re},{data:projects,error:pe}]=await Promise.all([
   supabase.from('project_supply_classifications').select('id,project_id,classification_type,classification_status,provisional_summary,review_note,evidence_source_id,evidence_locator,evidence_passage,reference_url,checked_at,review_due_at,reviewed_by,updated_at').order('classification_type').limit(100),
   supabase.from('projects').select('id,name,ticker').in('ticker',['BTC','ETH','USDT','USDC','BNB','XRP','SOL','FIGR_HELOC','TRX','AVAX','DOGE','LEO','XMR','DOT','POL','LINK','XLM','USDS','USDE','DAI'])
  ]);
  if(re||pe)throw new Error(re?.message||pe?.message||'Could not load classification records.');
  const categories=['emission','unlock','mint_burn'];
  const rowMap=new Map((rows||[]).map(r=>[r.project_id+'|'+r.classification_type,r]));
  const counts={emission:0,unlock:0,mint_burn:0,pending:0,confirmed:0,missing:0};
  (rows||[]).forEach(r=>{if(counts[r.classification_type]!==undefined)counts[r.classification_type]++;if(r.classification_status==='pending_review')counts.pending++;else if(r.classification_status==='confirmed')counts.confirmed++;});
  const expected=[];
  (projects||[]).forEach(project=>categories.forEach(type=>{
   const record=rowMap.get(project.id+'|'+type);
   if(!record)counts.missing++;
   expected.push({project,type,record:record||null});
  }));
  const missingProjects=Math.max(0,20-(projects||[]).length);
  counts.missing+=missingProjects*3;
  summary.replaceChildren();
  [['Emission',counts.emission+'/20'],['Unlock',counts.unlock+'/20'],['Mint-Burn',counts.mint_burn+'/20'],['Pending review',counts.pending],['Confirmed',counts.confirmed],['Missing records',counts.missing]].forEach(([label,n])=>{const card=safeText('article','');card.append(safeText('span',label),safeText('b',String(n)));summary.append(card);});
  list.replaceChildren();
  if(!projects?.length)list.append(safeText('p','No Top 20 project records returned. Check project ticker records and staff read permissions.','message error'));
  expected.forEach(({project,type,record})=>{
   const card=safeText('article','','project-item');
   const label=type==='mint_burn'?'MINT-BURN':type.toUpperCase();
   card.append(safeText('strong',(project.ticker||'Unknown ticker')+' · '+(project.name||'Unnamed project')+' · '+label));
   if(!record){
    card.append(safeText('div','MISSING CLASSIFICATION RECORD · Expected '+type+' row was not returned.','message error'));
    card.append(safeText('p','Check classification seed data and the unique project/category constraint. No placeholder is written to the database.','muted'));
    list.append(card);return;
   }
   card.append(safeText('div','Status: '+String(record.classification_status||'unknown').replace(/_/g,' ').toUpperCase(),'project-meta'));
   card.append(safeText('p',record.provisional_summary||'No provisional summary supplied.',''));
   card.append(safeText('p',record.review_note||'No review note supplied.','muted'));
   if(record.evidence_source_id){
    card.append(safeText('div','Evidence source linked · Locator: '+(record.evidence_locator||'missing'),'project-meta'));
    if(record.checked_at)card.append(safeText('small','Checked: '+new Date(record.checked_at).toLocaleString(),'muted'));
    if(record.review_due_at)card.append(safeText('small','Review due: '+new Date(record.review_due_at).toLocaleString(),'muted'));
    if(!record.evidence_locator||!record.evidence_passage)card.append(safeText('p','Evidence is incomplete; do not confirm until locator and supporting passage are present.','message error'));
   }else card.append(safeText('small','No evidence linked — cannot be confirmed.','muted'));
   list.append(card);
  });
  if(missingProjects)list.append(safeText('p',missingProjects+' Top 20 project record(s) missing from projects query.','message error'));
  message('supplyClassificationMessage','Loaded '+(rows||[]).length+' database rows for '+(projects||[]).length+' projects; rendered '+expected.length+' expected slots. '+counts.pending+' pending, '+counts.confirmed+' confirmed, '+counts.missing+' missing.');
 }catch(err){list.replaceChildren(safeText('p','Classification load failed: '+(err?.message||String(err)),'message error'));message('supplyClassificationMessage','Could not load classifications. Check sign-in, staff role and table SELECT policy.',true);}
 finally{button.disabled=false;button.textContent='Refresh classifications';}
}
$('refreshSupplyClassifications')?.addEventListener('click',loadSupplyClassifications);

async function loadTokenUnlockCandidates(){
 const list=$('tokenUnlockCandidateList'),summary=$('tokenUnlockCandidateSummary');
 if(!list||!summary)return;
 $('refreshTokenUnlockCandidates').disabled=true;
 list.replaceChildren(safeText('p','Loading candidate queue…','muted'));
 tokenUnlockMessage('Loading candidate records…');
 try{
  const [{data:candidates,error:ce},{data:projects,error:pe}] = await Promise.all([
   supabase.from('token_unlock_candidates').select('id,candidate_key,project_id,ticker,provider_project_name,provider_symbol,tokenomist_token_id,unlock_date,token_amount,allocation_breakdown,precision,source_type,provider_updated_at,source_url_snapshot,retrieved_at,imported_by,status,evidence_source_id,reviewed_by,reviewed_at,review_due_at,public_eligible').order('unlock_date',{ascending:true}).limit(500),
   supabase.from('projects').select('id,name,ticker,status')
  ]);
  if(ce||pe)throw new Error(ce?.message||pe?.message||'Could not load projects or candidates.');
  const projectMap=new Map((projects||[]).map(p=>[p.id,p]));
  const counts={pending:0,approved:0,rejected:0,unmatched:0};
  (candidates||[]).forEach(x=>{if(x.status==='pending_review')counts.pending++;else if(x.status==='approved')counts.approved++;else if(x.status==='rejected')counts.rejected++;if(!projectMap.has(x.project_id))counts.unmatched++;});
  summary.replaceChildren();
  [['Pending review',counts.pending],['Approved internally',counts.approved],['Rejected',counts.rejected],['Project record missing',counts.unmatched]].forEach(([label,n])=>{const a=safeText('article','');a.append(safeText('span',label),safeText('b',String(n)));summary.append(a);});
  list.replaceChildren();
  if(!candidates?.length){list.append(safeText('p','No Tokenomist candidates are stored yet. Use “Load candidate feed” after a licensed sync has produced the candidate file.','muted'));}
  for(const item of candidates||[]){
   const project=projectMap.get(item.project_id);
   const card=safeText('article','','candidate-card');
   card.append(safeText('strong',(item.ticker||'Unknown')+' · '+(project?.name||'AhplaX project missing')+' · '+item.status.toUpperCase()));
   card.append(safeText('div','AhplaX project: '+(project?.name||'Missing')+' · Provider project label: '+(item.provider_project_name||'Not supplied')+' · Provider symbol: '+item.provider_symbol,'project-meta'));
   if(!project||String(project.ticker||'').toUpperCase()!==String(item.ticker||'').toUpperCase())card.append(safeText('p','PROJECT MATCH WARNING — ticker does not match the current AhplaX project record. This candidate cannot be approved.','message error'));
   else if(item.provider_project_name&&String(item.provider_project_name).toLowerCase().replace(/[^a-z0-9]/g,'')!==String(project.name||'').toLowerCase().replace(/[^a-z0-9]/g,''))card.append(safeText('p','Project-name labels differ. Reviewer must independently confirm the provider token identity using official Tokenomist documentation before approval.','candidate-warning'));
   card.append(safeText('div','Unlock: '+new Date(item.unlock_date).toLocaleString()+' · Amount: '+String(item.token_amount)+' tokens','project-meta'));
   card.append(safeText('div','Allocation: '+((item.allocation_breakdown||[]).map(a=>(a.allocation||'Unlabelled')+': '+(a.amount??'not supplied')).join(' · ')||'Not supplied'),'project-meta'));
   card.append(safeText('div','Precision: '+(item.precision||'not supplied')+' · Provider updated: '+(item.provider_updated_at||'not supplied'),'project-meta'));
   const sourceUrl=tokenUnlockSafeUrl(item.source_url_snapshot);
   if(sourceUrl){const a=document.createElement('a');a.href=sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open Tokenomist API source endpoint';card.append(a);}
   card.append(safeText('small','Imported '+new Date(item.retrieved_at).toLocaleString()+' · Importer '+item.imported_by+' · Public eligible: '+String(item.public_eligible),'muted'));
   if(item.status!=='pending_review'){
    card.append(safeText('div','Decision by '+(item.reviewed_by||'unknown')+' · '+(item.reviewed_at?new Date(item.reviewed_at).toLocaleString():'timestamp missing')+' · Review due '+(item.review_due_at?new Date(item.review_due_at).toLocaleDateString():'not applicable'),'project-meta'));
    const {data:decisions,error:de}=await supabase.from('token_unlock_review_decisions').select('decision,rationale,reviewer_id,created_at,evidence_source_id').eq('candidate_id',item.id).order('created_at',{ascending:false}).limit(5);
    if(de)card.append(safeText('p','Decision history unavailable: '+de.message,'message error'));
    (decisions||[]).forEach(d=>{card.append(safeText('p',d.decision.toUpperCase()+' by '+d.reviewer_id+' · '+new Date(d.created_at).toLocaleString(),'project-meta'));card.append(safeText('p',d.rationale,'muted'));});
    list.append(card);continue;
   }
   if(item.imported_by===currentUser.id){
    card.append(safeText('p','Independent review required: the importer cannot approve or reject this candidate.','candidate-warning'));
    list.append(card);continue;
   }
   if(!['admin','reviewer'].includes(currentProfileRole)){list.append(card);continue;}
   const {data:ev,error:ee}=await supabase.from('evidence_sources').select('id,title,publisher,source_url,checked_at,review_due_at').eq('project_id',item.project_id).eq('status','verified').gt('review_due_at',new Date().toISOString());
   if(ee){card.append(safeText('p','Could not load verified source evidence: '+ee.message,'message error'));list.append(card);continue;}
   const validSources=(ev||[]).filter(s=>s.checked_at&&s.review_due_at&&(
    String(s.publisher||'').toLowerCase().includes('tokenomist')||
    /^https:\/\/(?:[a-z0-9-]+\.)?tokenomist\.ai\//i.test(s.source_url||'')
   ));
   const grid=safeText('div','','candidate-grid');
   const sourceLabel=safeText('label','Verified Tokenomist source evidence (same project)');
   const sourceSelect=document.createElement('select');sourceSelect.add(new Option(validSources.length?'Select current source record':'No current verified Tokenomist source evidence',''));
   validSources.forEach(s=>sourceSelect.add(new Option(s.title+' · '+s.publisher+' · due '+new Date(s.review_due_at).toLocaleDateString(),s.id)));
   sourceLabel.append(sourceSelect);grid.append(sourceLabel);
   const sourcePreview=safeText('div','Select a source record to inspect its official URL and verification date.','project-meta');
   sourceSelect.addEventListener('change',()=>{
    sourcePreview.replaceChildren();
    const selected=validSources.find(x=>x.id===sourceSelect.value);
    if(!selected){sourcePreview.textContent='No source selected.';return;}
    sourcePreview.append(safeText('span','Checked '+(selected.checked_at?new Date(selected.checked_at).toLocaleString():'date missing')+' · Due '+new Date(selected.review_due_at).toLocaleDateString()+' · '));
    const href=tokenUnlockSafeUrl(selected.source_url);
    if(href){const link=document.createElement('a');link.href=href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open official evidence';sourcePreview.append(link);}
    else sourcePreview.append(safeText('span','Source URL is invalid.'));
   });
   grid.append(sourcePreview);
   const dueLabel=safeText('label','Next candidate review due date');
   const due=document.createElement('input');due.type='date';due.min=new Date(Date.now()+86400000).toISOString().slice(0,10);dueLabel.append(due);grid.append(dueLabel);
   card.append(grid);
   const checks=safeText('div','','candidate-checks');
   const makeCheck=(label)=>{const wrap=safeText('label','');const input=document.createElement('input');input.type='checkbox';wrap.append(input,safeText('span',label));checks.append(wrap);return input;};
   const projectCheck=makeCheck('Project/ticker mapping confirmed');
   const eventCheck=makeCheck('Unlock date, amount and allocation checked');
   const evidenceCheck=makeCheck('Official Tokenomist source evidence checked');
   card.append(checks);
   const rationaleLabel=safeText('label','Reviewer rationale (minimum 30 characters)');
   const rationale=document.createElement('textarea');rationale.rows=3;rationale.maxLength=2000;rationale.placeholder='Explain what you checked, source scope and any limitations.';rationaleLabel.append(rationale);card.append(rationaleLabel);
   const actions=safeText('div','','workflow-actions');
   const approve=document.createElement('button');approve.type='button';approve.className='primary';approve.textContent='Approve candidate internally';
   const reject=document.createElement('button');reject.type='button';reject.className='secondary';reject.textContent='Reject candidate';
   approve.addEventListener('click',()=>decideTokenUnlockCandidate(item,{decision:'approved',sourceSelect,due,projectCheck,eventCheck,evidenceCheck,rationale,approve,reject}));
   reject.addEventListener('click',()=>decideTokenUnlockCandidate(item,{decision:'rejected',sourceSelect,due,projectCheck,eventCheck,evidenceCheck,rationale,approve,reject}));
   if(!validSources.length)approve.disabled=true;
   actions.append(approve,reject);card.append(actions);
   if(!validSources.length)card.append(safeText('p','Approval is disabled until this project has a current verified Tokenomist evidence source. Add and independently verify the official API documentation/source record first.','candidate-warning'));
   list.append(card);
  }
  tokenUnlockMessage('Loaded '+(candidates?.length||0)+' candidate records. Only different staff identities can review; public publication is not part of this workflow.');
 }catch(err){
  list.replaceChildren(safeText('p','Candidate queue failed to load: '+(err?.message||String(err)),'message error'));
  tokenUnlockMessage('Could not load candidate queue: '+(err?.message||String(err)),true);
 }finally{$('refreshTokenUnlockCandidates').disabled=false;}
}
async function decideTokenUnlockCandidate(item,controls){
 const {decision,sourceSelect,due,projectCheck,eventCheck,evidenceCheck,rationale,approve,reject}=controls;
 const projectId=item.project_id;
 const {data:project,error:projectError}=await supabase.from('projects').select('id,ticker').eq('id',projectId).maybeSingle();
 if(projectError||!project||String(project.ticker||'').toUpperCase()!==String(item.ticker||'').toUpperCase()){
  tokenUnlockMessage('Project ticker mismatch. Candidate cannot be approved or rejected until the mapping is corrected in a new candidate import.',true);return;
 }
 if(rationale.value.trim().length<30){tokenUnlockMessage('Reviewer rationale must be at least 30 characters.',true);return;}
 let evidenceId=null,reviewDueAt=null;
 if(decision==='approved'){
  if(!projectCheck.checked||!eventCheck.checked||!evidenceCheck.checked){tokenUnlockMessage('Confirm project mapping, event details and source evidence before approval.',true);return;}
  evidenceId=sourceSelect.value;
  if(!evidenceId||!due.value){tokenUnlockMessage('Select a current Tokenomist evidence source and review due date.',true);return;}
  reviewDueAt=new Date(due.value+'T23:59:59Z').toISOString();
 }
 approve.disabled=true;reject.disabled=true;tokenUnlockMessage('Saving independent review decision…');
 const {data,error}=await supabase.rpc('ahplax_review_token_unlock_candidate',{
  p_candidate_id:item.id,p_decision:decision,p_evidence_source_id:evidenceId,
  p_project_match_confirmed:decision==='approved'?projectCheck.checked:false,
  p_event_details_confirmed:decision==='approved'?eventCheck.checked:false,
  p_source_evidence_confirmed:decision==='approved'?evidenceCheck.checked:false,
  p_rationale:rationale.value.trim(),p_review_due_at:reviewDueAt
 });
 approve.disabled=false;reject.disabled=false;
 if(error){tokenUnlockMessage('Review decision failed: '+error.message,true);return;}
 tokenUnlockMessage('Candidate '+decision+' and review decision recorded. Public calendar remains unchanged.');
 await loadTokenUnlockCandidates();
}
async function importTokenUnlockCandidateFeed(){
 if(currentProfileRole!=='admin'){tokenUnlockMessage('Only administrators may import candidate feed rows.',true);return;}
 const button=$('importTokenUnlockCandidates');button.disabled=true;button.textContent='Loading feed…';
 try{
  const response=await fetch('../data/token-unlock-candidates.json',{cache:'no-store'});
  if(!response.ok)throw new Error('Candidate feed unavailable (HTTP '+response.status+'). Run the licensed Tokenomist sync first.');
  const feed=await response.json();
  if(feed.provider!=='Tokenomist API'||feed.redistribution_approved!==true||feed.license_gate_variable!=='TOKENOMIST_PUBLIC_REDISTRIBUTION_APPROVED'||feed.schema_version!=='1.1'||!Array.isArray(feed.events))throw new Error('Candidate feed provider/schema or commercial redistribution approval is invalid.');
  if(!feed.events.length)throw new Error('Candidate feed contains no valid events.');
  const {data:projects,error}=await supabase.from('projects').select('id,name,ticker');
  if(error)throw error;
  const byTicker=new Map();
  (projects||[]).forEach(p=>{const key=String(p.ticker||'').toUpperCase();if(!key)return;if(!byTicker.has(key))byTicker.set(key,[]);byTicker.get(key).push(p);});
  const rows=[],skipped=[];
  for(const event of feed.events){
   const ticker=String(event.ticker||'').toUpperCase(),matches=byTicker.get(ticker)||[];
   if(matches.length!==1){skipped.push(ticker+': '+(matches.length?'ambiguous project ticker':'no exact AhplaX project ticker'));continue;}
   const providerSymbol=String(event.symbol||'').toUpperCase();
   if(!providerSymbol||providerSymbol!==ticker){skipped.push(ticker+': provider symbol mismatch ('+providerSymbol+')');continue;}
   const tokenId=String(event.tokenomist_token_id||'');
   const amountText=String(event.token_amount??'').trim();
   const [amountWhole,amountFraction='']=amountText.split('.');
   if(!/^\d+(?:\.\d+)?$/.test(amountText)||amountWhole.length>30||amountFraction.length>30||!/[1-9]/.test(amountText)){skipped.push(ticker+': invalid or imprecise token amount');continue;}
   const sourceUrl=tokenUnlockSafeUrl('https://api.tokenomist.ai/v4/unlock/events?tokenId='+encodeURIComponent(tokenId));
   if(!tokenId||!sourceUrl||!Number.isFinite(Date.parse(event.unlock_date))||!amountText){skipped.push(ticker+': invalid event fields');continue;}
   rows.push({
    candidate_key:String(event.candidate_id||[ticker,event.unlock_date,event.token_amount].join(':')).slice(0,240),
    project_id:matches[0].id,ticker,provider_project_name:String(event.project_name||'').slice(0,180),
    provider_symbol:providerSymbol,tokenomist_token_id:tokenId,
    unlock_date:new Date(event.unlock_date).toISOString(),token_amount:amountText,
    allocation_breakdown:Array.isArray(event.allocation_breakdown)?event.allocation_breakdown:[],
    precision:String(event.precision||'not supplied').slice(0,200),source_type:String(event.source_type||'Tokenomist API').slice(0,120),
    provider_updated_at:event.provider_updated_at&&Number.isFinite(Date.parse(event.provider_updated_at))?new Date(event.provider_updated_at).toISOString():null,
    provider:'Tokenomist',source_url_snapshot:sourceUrl,
    retrieved_at:event.retrieved_at&&Number.isFinite(Date.parse(event.retrieved_at))?new Date(event.retrieved_at).toISOString():new Date().toISOString(),
    imported_by:currentUser.id,status:'pending_review',public_eligible:false
   });
  }
  if(!rows.length)throw new Error('No rows passed exact ticker and field validation. '+skipped.join(' | '));
  const {data,error:insertError}=await supabase.from('token_unlock_candidates').upsert(rows,{onConflict:'candidate_key',ignoreDuplicates:true}).select('id');
  if(insertError)throw insertError;
  tokenUnlockMessage('Feed processed: '+rows.length+' valid candidate rows submitted; '+(insertedCount(data)||0)+' newly inserted. '+skipped.length+' skipped. '+skipped.slice(0,8).join(' | '));
  await loadTokenUnlockCandidates();
 }catch(err){tokenUnlockMessage('Candidate feed import failed: '+(err?.message||String(err)),true);}
 finally{button.disabled=false;button.textContent='Load candidate feed';}
}
function insertedCount(data){return Array.isArray(data)?data.length:0;}
$('refreshTokenUnlockCandidates')?.addEventListener('click',loadTokenUnlockCandidates);
$('importTokenUnlockCandidates')?.addEventListener('click',importTokenUnlockCandidateFeed);

