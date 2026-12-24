import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';

const root=document.getElementById('publicTrustScores');
if(root){
  const db=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
  const showEmpty=message=>{root.replaceChildren(node('div','public-trust-empty',message))};
  async function loadPublicScores(){
    showEmpty('Loading approved public assessments…');
    try{
      const [pr,ar]=await Promise.all([
        db.from('projects').select('id,name,slug,ticker').eq('status','published').order('name'),
        db.from('assessments').select('id,project_id,overall_score,published_at,methodology_version,last_verified_at,evidence_coverage,confidence_label').eq('status','published').not('overall_score','is',null).order('published_at',{ascending:false})
      ]);
      if(pr.error||ar.error)throw new Error('Public research is temporarily unavailable.');
      const projects=pr.data||[],assessments=ar.data||[];
      if(!projects.length||!assessments.length){showEmpty('No public Trust Scores have been approved yet. AhplaX will show a score here only after a complete, independently approved assessment is published.');return}
      const ids=assessments.map(a=>a.id);
      const ir=await db.from('assessment_indicator_reviews').select('assessment_id,evidence_source_id').in('assessment_id',ids);
      if(ir.error)throw new Error('Evidence status could not be confirmed.');
      const evidenceIds=[...new Set((ir.data||[]).map(x=>x.evidence_source_id).filter(Boolean))];
      const er=evidenceIds.length?await db.from('evidence_sources').select('id,status,review_due_at').in('id',evidenceIds):{data:[],error:null};
      if(er.error)throw new Error('Evidence freshness could not be confirmed.');
      const evidence=new Map((er.data||[]).map(e=>[e.id,e]));
      const fresh=new Map();
      for(const a of assessments){
        const rows=(ir.data||[]).filter(x=>x.assessment_id===a.id);
        const current=rows.length===30&&rows.every(x=>{const e=evidence.get(x.evidence_source_id);return e&&e.status==='verified'&&e.review_due_at&&new Date(e.review_due_at)>new Date()});
        fresh.set(a.id,current);
      }
      const latest=new Map();
      for(const a of assessments){if(fresh.get(a.id)&&!latest.has(a.project_id))latest.set(a.project_id,a)}
      const items=projects.map(p=>({project:p,assessment:latest.get(p.id)})).filter(x=>x.assessment);
      if(!items.length){showEmpty('Published assessments exist, but none currently meet the public evidence-freshness checks. Scores are withheld until the evidence is reverified and reassessed.');return}
      root.replaceChildren();
      items.slice(0,5).forEach(({project,assessment})=>{
        const item=node('article','public-trust-item'),left=node('div','');
        const link=node('a','',project.name);link.href='research/?slug='+encodeURIComponent(project.slug);
        const ticker=node('small','',project.ticker||'Published research');
        const meta=node('small','','Methodology '+(assessment.methodology_version||'unspecified')+' · Verified '+(assessment.last_verified_at?new Date(assessment.last_verified_at).toLocaleDateString():'date unavailable'));
        left.append(link,ticker,meta);
        const score=node('div','public-score',Number(assessment.overall_score).toFixed(1));score.append(node('small','','/ 100'));
        item.append(left,score);root.append(item);
      });
      root.append(node('p','public-trust-status','Scores reflect published research, not a guarantee of safety or future performance.'));
    }catch(error){showEmpty(error.message||'Public Trust Scores could not be loaded. No estimated scores are shown.')}
  }
  loadPublicScores();
}
