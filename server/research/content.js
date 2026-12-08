/* Courses content management on the server: Add, Rename, Move, Reorder, Hide, Archive,
 * Publish and Add Resource, with Teacher/Admin rules from assets/js/content/content-policy.js.
 * Changes are stored as an overlay on the static catalogs (platform_shell_state, scope
 * 'global') and every change is audited. Resources keep real files (Studio private media)
 * or approved https links. Nothing is deleted: Archive keeps IDs and history.
 */
import {getResearchDb} from '../_research-db.js';
import {getAuth,requireAuth,requireSameOrigin} from '../_auth.js';
import {studioPermissions} from '../authoring/studio-entitlement.js';
import {acceptanceEnabled,ensureShellStore,loadOverlay,fullCatalog} from '../content/catalog.js';
import acceptanceShells from '../../data/acceptance/esp-test-shells.json' with {type:'json'};
import {decide,areaOf,indexShells,allocateIds,visibleShell,visibleResource,teachesArea} from '../../assets/js/content/content-policy.js';

const fail=(res,status,error,code)=>res.status(status).json({ok:false,error,code});
const CODE_STATUS={FORBIDDEN:403,WRONG_CLASS:403,NOT_OWNER:403,NO_PUBLISH:403,PROTECTED:403,LOCKED:423,WRONG_AREA:422,BAD_TYPE:422,BAD_MOVE:422,SLOT_FIXED:422,BAD_STATUS:422,NO_AREA:422,BAD_ACTION:400,NOT_FOUND:404};
const FILE_TYPES=new Set(['application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg','image/png','image/webp','image/gif','audio/mpeg','audio/wav','audio/mp4','audio/ogg','video/mp4','video/webm']);
const name=v=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,160):'';
const slug=v=>name(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'item';
const uuid=v=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(v||''));
const httpsUrl=v=>{try{const u=new URL(String(v));return u.protocol==='https:'&&String(v).length<=600?u.href:null;}catch{return null;}};

let ensured=false;
export async function ensureContentStore(sql){
  if(ensured)return;
  await ensureShellStore(sql);
  await sql`CREATE TABLE IF NOT EXISTS platform_resources_v1 (
    resource_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shell_id TEXT NOT NULL,
    title TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('file','link')),
    asset_id UUID,
    url TEXT,
    owner_user_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','hidden','archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((kind='file' AND asset_id IS NOT NULL) OR (kind='link' AND url IS NOT NULL))
  )`;
  await sql`CREATE INDEX IF NOT EXISTS platform_resources_v1_shell_idx ON platform_resources_v1(shell_id,status)`;
  await sql`CREATE TABLE IF NOT EXISTS platform_content_audit_v1 (
    audit_id BIGSERIAL PRIMARY KEY,
    at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actor_user_id TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    target_id TEXT NOT NULL,
    meta JSONB NOT NULL DEFAULT '{}'::jsonb
  )`;
  ensured=true;
}

/* Teacher scope comes from the database, never from the browser. */
export async function actorFor(sql,user){
  if(!user)return null;
  const actor={role:user.role,userId:String(user.user_id),permissions:studioPermissions(user),classCourses:[],hasActiveClass:false};
  if(user.role==='teacher'){
    const rows=await sql`SELECT DISTINCT course_id FROM classes
      WHERE (teacher_id=${user.user_id} OR teacher_id IN (SELECT user_id FROM users WHERE external_auth_id=${String(user.user_id)}))
        AND status='active'`;
    actor.classCourses=rows.map(r=>r.course_id).filter(Boolean);
    actor.hasActiveClass=rows.length>0;
  }
  if(user.role==='student'){
    const rows=await sql`SELECT DISTINCT c.course_id FROM auth_class_members m JOIN classes c ON c.class_id::text=m.class_id
      WHERE m.student_user_id=${user.user_id} AND m.status='active' AND c.status='active'`;
    actor.classCourses=rows.map(r=>r.course_id).filter(Boolean);
    actor.hasActiveClass=rows.length>0;
  }
  return actor;
}

function studentMayOpen(actor,area){
  if(actor?.role!=='student')return true;
  return area?(area.open?actor.hasActiveClass:actor.classCourses.includes(area.courseId)):true;
}

async function saveOverlay(sql,prevUpdatedAt,overlay,userId){
  if(prevUpdatedAt===null){
    const rows=await sql`INSERT INTO platform_shell_state(scope,shells,updated_by,updated_at)
      VALUES('global',${JSON.stringify(overlay)}::jsonb,${userId},NOW()) ON CONFLICT(scope) DO NOTHING RETURNING updated_at`;
    return rows.length>0;
  }
  const rows=await sql`UPDATE platform_shell_state SET shells=${JSON.stringify(overlay)}::jsonb,updated_by=${userId},updated_at=NOW()
    WHERE scope='global' AND updated_at::text=${prevUpdatedAt} RETURNING updated_at`;
  return rows.length>0;
}
const audit=(sql,actor,action,target,meta={})=>sql`INSERT INTO platform_content_audit_v1(actor_user_id,actor_role,action,target_id,meta)
  VALUES(${actor.userId},${actor.role},${action},${target},${JSON.stringify(meta)}::jsonb)`;

/* Apply one shell action to the overlay. Returns {status,body} or {overlay,result}. */
export function applyShellAction(actor,overlay,body,{acceptance=false,now=Date.now()}={}){
  const shells=fullCatalog(overlay,acceptance),byId=indexShells(shells);
  const next=overlay.map(x=>({...x}));
  const put=(id,fields)=>{const i=next.findIndex(x=>x.id===id);if(i<0)next.push({id,...fields});else next[i]={...next[i],...fields};};
  const refuse=d=>({status:CODE_STATUS[d.code]||400,body:{ok:false,error:d.error,code:d.code}});
  const {action}=body;
  if(action==='add'){
    const parent=byId.get(String(body.parentId||'')),type=String(body.type||''),title=name(body.name);
    if(!title)return {status:400,body:{ok:false,error:'Name is required.',code:'BAD_NAME'}};
    const d=decide(actor,'add',{byId,parent,type});if(!d.ok)return refuse(d);
    const ids=allocateIds(byId,parent,type,slug(title),now.toString(36));
    if(byId.has(ids.id)||(ids.slotLesson&&byId.has(ids.slotLesson)))return {status:409,body:{ok:false,error:'Try again: the new item id is already taken.',code:'ID_TAKEN'}};
    const siblings=shells.filter(s=>s.parentId===parent.id);
    const created={id:ids.id,parentId:parent.id,name:title,type,order:siblings.reduce((m,s)=>Math.max(m,s.order||0),0)+1,
      status:'draft',custom:true,ownerUserId:actor.userId,createdAt:new Date(now).toISOString(),...(ids.slotUnit?{slotUnit:ids.slotUnit}:{})};
    next.push(created);
    const made=[created.id];
    if(ids.slotLesson){
      const area=areaOf(byId,parent.id);
      next.push({id:ids.slotLesson,parentId:created.id,name:(area?.profile.mode==='lecture'?'Lecture · ':'Practice · ')+title,type:'lesson',order:1,
        status:'draft',custom:true,ownerUserId:actor.userId,createdAt:new Date(now).toISOString(),studioDestination:area?.profile.id});
      made.push(ids.slotLesson);
    }
    return {overlay:next,result:{ok:true,created:made},audit:['add',created.id,{parentId:parent.id,type,slot:ids.slotLesson||(/-u\d{2}-l\d{2}$/.test(created.id)?created.id:null)}]};
  }
  const shell=byId.get(String(body.id||''));
  if(action==='rename'){
    const title=name(body.name);if(!title)return {status:400,body:{ok:false,error:'Name is required.',code:'BAD_NAME'}};
    const d=decide(actor,'rename',{byId,shell});if(!d.ok)return refuse(d);
    put(shell.id,{name:title});return {overlay:next,result:{ok:true},audit:['rename',shell.id,{from:shell.name,to:title}]};
  }
  if(action==='status'){
    const status=String(body.status||'');
    const d=decide(actor,'status',{byId,shell,status});if(!d.ok)return refuse(d);
    put(shell.id,{status});return {overlay:next,result:{ok:true},audit:['status',shell.id,{from:shell.status,to:status}]};
  }
  if(action==='move'){
    const target=byId.get(String(body.parentId||''));
    const d=decide(actor,'move',{byId,shell,target});if(!d.ok)return refuse(d);
    const order=shells.filter(s=>s.parentId===target.id).reduce((m,s)=>Math.max(m,s.order||0),0)+1;
    put(shell.id,{parentId:target.id,order});return {overlay:next,result:{ok:true},audit:['move',shell.id,{from:shell.parentId,to:target.id}]};
  }
  if(action==='reorder'){
    const d=decide(actor,'reorder',{byId,shell});if(!d.ok)return refuse(d);
    const delta=Number(body.delta)<0?-1:1;
    const sib=shells.filter(s=>s.parentId===shell.parentId&&s.status!=='archived').sort((a,b)=>(a.order||0)-(b.order||0)||a.id.localeCompare(b.id));
    const i=sib.findIndex(s=>s.id===shell.id),j=i+delta;
    if(j<0||j>=sib.length)return {overlay:next,result:{ok:true,unchanged:true}};
    // Renumber the sibling list so equal or missing orders cannot block a swap.
    [sib[i],sib[j]]=[sib[j],sib[i]];
    sib.forEach((s,k)=>{if((s.order||0)!==k+1)put(s.id,{order:k+1});});
    return {overlay:next,result:{ok:true},audit:['reorder',shell.id,{delta}]};
  }
  return {status:400,body:{ok:false,error:'Unknown action.',code:'BAD_ACTION'}};
}

async function handleResourceAction(sql,actor,byId,body,res){
  if(body.action==='resource-add'){
    const shell=byId.get(String(body.shellId||'')),title=name(body.title);
    const d=decide(actor,'resource-add',{byId,shell});
    if(!d.ok)return fail(res,CODE_STATUS[d.code]||400,d.error,d.code);
    if(!title)return fail(res,400,'Title is required.','BAD_NAME');
    let assetId=null,url=null;
    if(body.kind==='file'){
      if(!uuid(body.assetId))return fail(res,400,'Upload the file first.','NO_FILE');
      const [asset]=await sql`SELECT asset_id,content_type FROM studio_media_v1
        WHERE asset_id::text=${body.assetId} AND owner_id=${actor.userId} AND status='active' LIMIT 1`;
      if(!asset||!FILE_TYPES.has(asset.content_type))return fail(res,422,'The file is not in your private media library.','NO_FILE');
      assetId=asset.asset_id;
    }else if(body.kind==='link'){
      url=httpsUrl(body.url);if(!url)return fail(res,400,'Use an https link.','BAD_URL');
    }else return fail(res,400,'Choose File or Link.','BAD_KIND');
    const [row]=await sql`INSERT INTO platform_resources_v1(shell_id,title,kind,asset_id,url,owner_user_id)
      VALUES(${shell.id},${title},${body.kind},${assetId},${url},${actor.userId}) RETURNING resource_id`;
    await audit(sql,actor,'resource-add',shell.id,{resourceId:row.resource_id,kind:body.kind});
    return res.status(201).json({ok:true,resourceId:row.resource_id});
  }
  if(body.action==='resource-status'){
    if(!uuid(body.resourceId))return fail(res,400,'Invalid resource.','NOT_FOUND');
    const [r]=await sql`SELECT resource_id,shell_id,owner_user_id,status FROM platform_resources_v1 WHERE resource_id::text=${body.resourceId}`;
    if(!r)return fail(res,404,'Resource not found.','NOT_FOUND');
    const status=String(body.status||'');
    const d=decide(actor,'resource-status',{byId,resource:{shellId:r.shell_id,ownerUserId:r.owner_user_id},status});
    if(!d.ok)return fail(res,CODE_STATUS[d.code]||400,d.error,d.code);
    await sql`UPDATE platform_resources_v1 SET status=${status},updated_at=NOW() WHERE resource_id=${r.resource_id}`;
    await audit(sql,actor,'resource-status',r.shell_id,{resourceId:r.resource_id,from:r.status,to:status});
    return res.status(200).json({ok:true});
  }
  return null;
}

async function openResource(sql,actor,byId,id,res,blobGet){
  const [r]=await sql`SELECT r.*,m.blob_path,m.content_type,m.original_name FROM platform_resources_v1 r
    LEFT JOIN studio_media_v1 m ON m.asset_id=r.asset_id AND m.owner_id=r.owner_user_id AND m.status='active'
    WHERE r.resource_id::text=${id}`;
  const view={...r,ownerUserId:r?.owner_user_id};
  if(!r||!visibleResource(actor,view)||!byId.has(r.shell_id)||!studentMayOpen(actor,areaOf(byId,r.shell_id)))return fail(res,404,'Resource not found.','NOT_FOUND');
  if(r.kind==='link')return res.status(200).json({ok:true,url:r.url});
  if(!r.blob_path)return fail(res,404,'File unavailable.','NOT_FOUND');
  const file=await blobGet(r.blob_path);
  if(!file?.stream)return fail(res,404,'File unavailable.','NOT_FOUND');
  res.setHeader('Content-Type',r.content_type);
  res.setHeader('Content-Disposition','inline; filename*=UTF-8\'\''+encodeURIComponent(r.original_name||'resource'));
  res.setHeader('X-Content-Type-Options','nosniff');
  for await(const chunk of file.stream)res.write(Buffer.from(chunk));
  return res.end();
}

const defaultDeps={getResearchDb,getAuth,requireAuth,requireSameOrigin,acceptance:acceptanceEnabled,
  blobGet:async path=>(await import('@vercel/blob')).get(path,{access:'private'})};
/* Factory so the whole request flow can be tested with an in-memory database. */
export function createContentHandler(overrides={}){
 const {getResearchDb,getAuth,requireAuth,requireSameOrigin,acceptance:acceptanceNow,blobGet}={...defaultDeps,...overrides};
 return async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  const acceptance=acceptanceNow();
  if(req.method==='GET'){
    let sql=null,user=null;
    try{sql=getResearchDb();user=await getAuth(req).catch(()=>null);}catch{sql=null;}
    if(!sql)return res.status(200).json({ok:true,acceptance,shells:acceptance?acceptanceShells.shells:[],actor:null,storage:false});
    try{
      await ensureContentStore(sql);
      const actor=await actorFor(sql,user);
      const {shells:overlay,updatedAt}=await loadOverlay(sql);
      const byId=indexShells(fullCatalog(overlay,acceptance));
      if(req.query?.resource&&req.query?.open==='1')return openResource(sql,actor,byId,String(req.query.resource),res,blobGet);
      if(req.query?.shellId){
        const shellId=String(req.query.shellId);
        if(!byId.has(shellId)||!studentMayOpen(actor,areaOf(byId,shellId)))return res.status(200).json({ok:true,resources:[]});
        const rows=await sql`SELECT resource_id,shell_id,title,kind,status,owner_user_id,created_at FROM platform_resources_v1
          WHERE shell_id=${shellId} AND status<>'archived' ORDER BY created_at`;
        return res.status(200).json({ok:true,resources:rows.filter(r=>visibleResource(actor,{...r,ownerUserId:r.owner_user_id}))
          .map(r=>({id:r.resource_id,shellId:r.shell_id,title:r.title,kind:r.kind,status:r.status,mine:String(r.owner_user_id)===String(actor?.userId),
            href:'/api/research/content?resource='+r.resource_id+'&open=1'}))});
      }
      const shells=[...(acceptance?acceptanceShells.shells:[]),...overlay.filter(s=>visibleShell(actor,s))];
      // Areas this actor may edit, so the page only offers actions the server will accept.
      const areas=actor&&['teacher','admin'].includes(actor.role)?[...new Set([...byId.keys()].map(id=>areaOf(byId,id)).filter(a=>a&&teachesArea(actor,a)).map(a=>a.root))]:[];
      return res.status(200).json({ok:true,acceptance,shells,updatedAt,storage:true,
        actor:actor?{role:actor.role,userId:actor.userId,permissions:actor.permissions,classCourses:actor.classCourses,hasActiveClass:actor.hasActiveClass,editableAreas:areas}:null});
    }catch(error){
      console.error('content read failed',error?.message);
      return res.status(200).json({ok:true,acceptance,shells:acceptance?acceptanceShells.shells:[],actor:null,storage:false});
    }
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return fail(res,405,'Method not allowed','METHOD');}
  if(!requireSameOrigin(req,res))return;
  const user=await requireAuth(req,res,['teacher','admin']);if(!user)return;
  const body=req.body||{};
  try{
    const sql=getResearchDb();
    await ensureContentStore(sql);
    const actor=await actorFor(sql,user);
    if(String(body.action||'').startsWith('resource-')){
      const {shells:overlay}=await loadOverlay(sql);
      const handled=await handleResourceAction(sql,actor,indexShells(fullCatalog(overlay,acceptance)),body,res);
      return handled??fail(res,400,'Unknown action.','BAD_ACTION');
    }
    for(let attempt=0;attempt<3;attempt++){
      const {shells:overlay,updatedAt}=await loadOverlay(sql);
      const out=applyShellAction(actor,overlay,body,{acceptance});
      if(out.status)return res.status(out.status).json(out.body);
      if(out.result.unchanged)return res.status(200).json(out.result);
      if(await saveOverlay(sql,updatedAt,out.overlay,user.user_id)){
        if(out.audit)await audit(sql,actor,...out.audit);
        return res.status(200).json(out.result);
      }
    }
    return fail(res,409,'Content changed at the same time. Reload and try again.','CONFLICT');
  }catch(error){
    console.error('content change failed',error?.message);
    return fail(res,503,'Content storage is unavailable.','STORAGE');
  }
}
}
export default createContentHandler();
