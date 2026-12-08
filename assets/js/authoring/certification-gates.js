/* E-LEAP certified template acceptance checklist.
 * Static checks are separate from human projection acceptance and runtime E2E.
 * Never label a template 'approved' solely because source strings are present.
 */
import {validateCertifiedTemplate,certifiedSourceSignature,certifiedLayoutSignature} from './certified-templates.js';

/* Human projection acceptance is recorded per content: any change of family, design variant or
 * slot values invalidates it. Recording it is a Studio editor action (Teacher with Studio
 * entitlement or Admin) and only possible after the automatic 16:9 overflow check passed. */
export function projectionReviewValid(data){
 const r=data?.projectionReview;
 return Boolean(r&&r.approved===true&&r.signature===certifiedLayoutSignature(data)&&typeof r.at==='string'&&r.by);
}
export function recordProjectionReview(data,{role,userId,at=new Date().toISOString()}){
 if(!data||!['teacher','admin'].includes(role))return {ok:false,error:'Only a Studio Teacher or Admin can record projection review.'};
 if(!data.layoutReview||data.layoutReview.passed!==true||data.layoutReview.signature!==certifiedLayoutSignature(data))
  return {ok:false,error:'Run the 16:9 layout check first (open the slide in the canvas).'};
 return {ok:true,data:{...data,projectionReview:{approved:true,signature:certifiedLayoutSignature(data),by:{role,userId:userId?String(userId):null},at}}};
}
export function evaluateCertifiedGates(screen){
 const data=screen?.certifiedTemplate;
 if(!data)return [];
 const v=data.values||{};
 const issues=validateCertifiedTemplate(data,{sourceBlocks:screen.blocks});
 const mediaRequired=['cover','opener'].includes(data.family);
 const mediaOK=!mediaRequired||Boolean(data.mediaCheck?.loaded===true&&data.mediaCheck?.src===v.imageSrc);
 const sourceOK=!data.sourceReview?.required||(data.sourceReview?.approved===true&&data.sourceReview.contentSignature===JSON.stringify(v)&&data.sourceReview.sourceSignature===certifiedSourceSignature(screen.blocks));
 const contentIssues=issues.filter(s=>!/Image|image|source needs review/i.test(s));
 const rows=[
  {id:'slots',label:'Required slots and content rules',status:contentIssues.length?'fail':'pass',note:contentIssues.length?contentIssues.slice(0,3).join(' · '):'Automated checks passed'},
  {id:'source',label:'Source mapping and lesson fidelity',status:sourceOK?'pass':'fail',note:sourceOK?'Source review status recorded':'Review original activities and confirm mapping'},
  {id:'media',label:'Image load and accessibility',status:!mediaOK||issues.some(s=>/Image|image/i.test(s))?'fail':'pass',note:mediaOK?'Browser image load checked; confirm licensing separately':'Image has not passed browser load/alt checks'},
  {id:'projection',label:'16:9 readability and real-device overflow',status:projectionReviewValid(data)?'pass':'pending',
   note:projectionReviewValid(data)?'Projection review recorded ('+data.projectionReview.by.role+', '+data.projectionReview.at.slice(0,10)+')':'Check the slide at 1920×1080 and 1366×768, then record the projection review'},
  {id:'interaction',label:'Real lesson runtime and role controls',status:data.family==='opener'?'pending':'not-applicable',note:data.family==='opener'?'Check · Reset · Submit · Responses are not integrated yet':'No answer or submission workflow required'},
  // Publication itself is enforced by the server (gate + publication and version history in
  // one transaction); it is not a property of a slide and must not block the slide.
  {id:'publish',label:'Server publish and version history',status:'not-applicable',note:'Checked by the server at publication'}
 ];
 return rows;
}
export function certifiedGroupStatus(screen){
 const rows=evaluateCertifiedGates(screen);
 return rows.some(r=>r.status==='fail')?'BLOCKED':rows.some(r=>r.status==='pending')?'AWAITING QA':'PASSED';
}
