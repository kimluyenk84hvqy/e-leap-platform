/* In-memory database for the content management API (node tests and the UI test server). */
export const U=n=>`00000000-0000-4000-8000-00000000000${n}`;
export const USERS={
  y:{user_id:U(1),role:'teacher',email:'y@qa.test'},      // teaches ESP Medicine
  dc:{user_id:U(2),role:'teacher',email:'dc@qa.test'},    // teaches ESP Pharmacy
  sk:{user_id:U(3),role:'teacher',email:'sk@qa.test'},    // teaches B2; skills publisher
  y2:{user_id:U(4),role:'teacher',email:'y2@qa.test'},    // second ESP Medicine teacher
  admin:{user_id:U(5),role:'admin',email:'admin@qa.test'},
  st:{user_id:U(6),role:'student'},                       // student of the ESP Medicine class
  out:{user_id:U(7),role:'student'}                       // student with no class
};
Object.assign(process.env,{STUDIO_EDITOR_EMAILS:'y@qa.test,dc@qa.test,sk@qa.test,y2@qa.test',
  STUDIO_PUBLISHER_EMAILS:'y@qa.test,dc@qa.test,y2@qa.test',STUDIO_SKILLS_PUBLISHER_EMAILS:'sk@qa.test'});
export const CLASSES={[U(1)]:['esp-medicine'],[U(2)]:['esp-pharmacy'],[U(3)]:['objective-first-b2'],[U(4)]:['esp-medicine'],[U(6)]:['esp-medicine']};
export const ASSET='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

export function database(){
  const db={overlay:null,version:0,resources:[],audit:[],media:[{asset_id:ASSET,owner_id:U(1),content_type:'application/pdf',blob_path:'studio-library/document-x/y-pdf',original_name:'Case notes.pdf',status:'active'}]};
  const sql=async(parts,...v)=>{
    const q=parts.join('?').replace(/\s+/g,' ').trim();
    if(q.startsWith('CREATE'))return [];
    if(q.startsWith('SELECT DISTINCT course_id FROM classes'))return (CLASSES[v[0]]||[]).map(course_id=>({course_id}));
    if(q.startsWith('SELECT DISTINCT c.course_id FROM auth_class_members'))return (CLASSES[v[0]]||[]).map(course_id=>({course_id}));
    if(q.startsWith('SELECT shells,updated_at::text AS version FROM platform_shell_state'))return db.overlay?[{shells:structuredClone(db.overlay),version:'v'+db.version}]:[];
    if(q.startsWith('INSERT INTO platform_shell_state')){if(db.overlay)return [];db.overlay=JSON.parse(v[0]);db.version++;return [{}];}
    if(q.startsWith('UPDATE platform_shell_state')){if(v[2]!=='v'+db.version)return [];db.overlay=JSON.parse(v[0]);db.version++;return [{}];}
    if(q.startsWith('INSERT INTO platform_content_audit_v1')){db.audit.push({actor:v[0],action:v[2],target:v[3]});return [];}
    if(q.startsWith('SELECT asset_id,content_type FROM studio_media_v1'))return db.media.filter(m=>m.asset_id===v[0]&&m.owner_id===v[1]&&m.status==='active');
    if(q.startsWith('INSERT INTO platform_resources_v1')){const r={resource_id:`bbbbbbbb-bbbb-4bbb-8bbb-${String(db.resources.length+1).padStart(12,'0')}`,shell_id:v[0],title:v[1],kind:v[2],asset_id:v[3],url:v[4],owner_user_id:v[5],status:'draft',created_at:db.resources.length};db.resources.push(r);return [{resource_id:r.resource_id}];}
    if(q.startsWith('SELECT resource_id,shell_id,owner_user_id,status FROM platform_resources_v1'))return db.resources.filter(r=>r.resource_id===v[0]);
    if(q.startsWith('UPDATE platform_resources_v1 SET status')){db.resources.find(r=>r.resource_id===v[1]).status=v[0];return [];}
    if(q.startsWith('SELECT resource_id,shell_id,title,kind,status,owner_user_id,created_at FROM platform_resources_v1'))return db.resources.filter(r=>r.shell_id===v[0]&&r.status!=='archived');
    if(q.startsWith('SELECT r.*,m.blob_path'))return db.resources.filter(r=>r.resource_id===v[0]).map(r=>{const m=db.media.find(m=>m.asset_id===r.asset_id&&m.owner_id===r.owner_user_id&&m.status==='active');return {...r,blob_path:m?.blob_path,content_type:m?.content_type,original_name:m?.original_name};});
    throw Error('Unexpected SQL: '+q);
  };
  return {db,sql};
}
