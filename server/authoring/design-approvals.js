/* Design approvals are made BY THE SERVER. A saved lesson can never carry an approval the browser wrote:
 * on every save the server puts back the gates and shortened-stage approvals it stored earlier, and a
 * framework lesson stays a framework lesson. Only the actions below (Admin, own draft) add an approval,
 * recording the signed-in user and the signature of the content approved. Publication reads the stored
 * draft, so it only ever sees server-made approvals. */
import {approveGate,gateSignature} from '../../assets/js/authoring/design/design-gates.js';
import {GATE_IDS,STAGES} from '../../assets/js/authoring/design/design-schema.js';
const fail=(res,status,error,code)=>res.status(status).json({ok:false,error,code});
const goodId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{4,120}$/.test(v);
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};

/* stored = the lesson JSON already saved for this draft (or null on first save / import / copy source).
 * Mutates and returns `lesson`. */
export function carryServerDesignState(lesson,stored){
  const old=stored&&typeof stored==='object'?stored:null;
  if(old&&old.framework===true)lesson.framework=true;          // cannot be switched off by a save
  if(lesson.design&&typeof lesson.design==='object'){
    const od=old&&old.design&&typeof old.design==='object'?old.design:{};
    lesson.design.gates=plain(od.gates);                       // never taken from the browser
    const sh=plain(lesson.design.shortened),osh=plain(od.shortened),next={};
    Object.keys(sh).forEach(k=>{next[k]={reason:String(plain(sh[k]).reason||''),approved:!!(osh[k]&&osh[k].approved===true&&osh[k].reason===String(plain(sh[k]).reason||''))};
      if(next[k].approved)next[k].by=osh[k].by;});
    lesson.design.shortened=next;
  }
  return lesson;
}
/* Imported or newly created drafts start with no approval. */
export const freshDesignState=lesson=>carryServerDesignState(lesson,null);

/* An Admin may act on (1) their own drafts and (2) drafts they handed to a Teacher: those carry
 * copiedFrom.ownerUserId = the Admin, set only by the server at hand-over and restored on every save,
 * so a Teacher cannot name another Admin or remove it. */
const handedBy=(lesson,user)=>!!lesson&&!!lesson.copiedFrom&&lesson.copiedFrom.by==='admin'&&String(lesson.copiedFrom.ownerUserId)===String(user.user_id);
async function loadForAdmin(sql,user,draftId,expected){
  const [row]=await sql`SELECT lesson,revision,owner_user_id FROM studio_lesson_drafts_v1
    WHERE lesson_id=${draftId} AND (owner_user_id=${user.user_id} OR lesson->'copiedFrom'->>'ownerUserId'=${String(user.user_id)}) LIMIT 1`;
  if(!row)return null;
  if(String(row.owner_user_id)!==String(user.user_id)&&!handedBy(row.lesson,user))return null;
  return row.revision===expected?row:'conflict';
}
async function store(sql,user,draftId,expected,lesson){
  const json=JSON.stringify(lesson);
  if(Buffer.byteLength(json,'utf8')>350000)return null;
  const rows=await sql`UPDATE studio_lesson_drafts_v1 SET lesson=${json}::jsonb,revision=revision+1,updated_at=NOW()
    WHERE lesson_id=${draftId} AND revision=${expected}
      AND (owner_user_id=${user.user_id} OR lesson->'copiedFrom'->>'ownerUserId'=${String(user.user_id)}) RETURNING revision`;
  return rows[0]||null;
}
/* GET ?id=...&handedOver=1 (Admin): read a draft this Admin handed to a Teacher, to review it and
 * see the revision to approve. Read-only; returns the lesson and revision. */
export async function readHandedOverDraft(sql,user,draftId,res){
  if(user.role!=='admin')return fail(res,403,'Only an Admin can review a handed-over draft','FORBIDDEN');
  if(!goodId(draftId))return fail(res,400,'Invalid ID','INVALID_ID');
  const [row]=await sql`SELECT lesson,revision,updated_at,owner_user_id FROM studio_lesson_drafts_v1
    WHERE lesson_id=${draftId} AND lesson->'copiedFrom'->>'ownerUserId'=${String(user.user_id)} LIMIT 1`;
  if(!row||!handedBy(row.lesson,user))return fail(res,404,'Draft not found','NOT_FOUND');
  return res.status(200).json({ok:true,draft:row.lesson,revision:row.revision,savedAt:row.updated_at,handedOver:true});
}

/* POST {action:'approve-design-gate',draftId,gate,expectedRevision} */
export async function approveDesignGate(sql,user,body,res){
  if(user.role!=='admin')return fail(res,403,'Only an Admin can approve a design gate','FORBIDDEN');
  const draftId=String(body?.draftId||''),gate=Number(body?.gate),expected=body?.expectedRevision;
  if(!goodId(draftId)||!GATE_IDS.includes(gate)||!Number.isSafeInteger(expected))return fail(res,400,'draftId, gate and expectedRevision are required','INVALID');
  const row=await loadForAdmin(sql,user,draftId,expected);
  if(!row)return fail(res,404,'Draft not found','NOT_FOUND');
  if(row==='conflict')return fail(res,409,'Draft changed. Reload first.','VERSION_CONFLICT');
  const lesson=row.lesson;
  if(lesson.framework!==true||!lesson.design)return fail(res,422,'This lesson does not use the design framework','NOT_FRAMEWORK');
  try{approveGate(lesson.design,gate,{role:user.role,userId:String(user.user_id)});}
  catch(e){return fail(res,422,e.message,'GATE_NOT_READY');}
  const saved=await store(sql,user,draftId,expected,lesson);
  if(!saved)return fail(res,409,'Draft changed. Reload first.','VERSION_CONFLICT');
  return res.status(200).json({ok:true,gate,revision:saved.revision,record:lesson.design.gates[gate]});
}
/* POST {action:'approve-design-shortened',draftId,stage,expectedRevision}: Admin approves a stage the lesson
 * asked to skip, for the reason written in design.shortened[stage].reason. */
export async function approveShortenedStage(sql,user,body,res){
  if(user.role!=='admin')return fail(res,403,'Only an Admin can approve a shortened stage','FORBIDDEN');
  const draftId=String(body?.draftId||''),stage=Number(body?.stage),expected=body?.expectedRevision;
  if(!goodId(draftId)||!STAGES.some(s=>s.n===stage)||!Number.isSafeInteger(expected))return fail(res,400,'draftId, stage and expectedRevision are required','INVALID');
  const row=await loadForAdmin(sql,user,draftId,expected);
  if(!row)return fail(res,404,'Draft not found','NOT_FOUND');
  if(row==='conflict')return fail(res,409,'Draft changed. Reload first.','VERSION_CONFLICT');
  const lesson=row.lesson,sh=plain(lesson.design&&lesson.design.shortened)[stage];
  if(lesson.framework!==true||!sh||!String(sh.reason||'').trim())return fail(res,422,'A written reason is required first','NO_REASON');
  lesson.design.shortened[stage]={reason:sh.reason,approved:true,by:{role:user.role,userId:String(user.user_id)},at:new Date().toISOString()};
  const saved=await store(sql,user,draftId,expected,lesson);
  if(!saved)return fail(res,409,'Draft changed. Reload first.','VERSION_CONFLICT');
  return res.status(200).json({ok:true,stage,revision:saved.revision});
}
export {gateSignature};
