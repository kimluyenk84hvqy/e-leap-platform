/* Local test server: static E-LEAP files + the real /api/research/content handler on the
 * in-memory database. The signed-in user is chosen per browser context with the
 * X-QA-User header. Other APIs return small stubs; Studio draft saves are recorded. */
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,join,normalize} from 'node:path';
import {createContentHandler} from '../../server/research/content.js';
import {USERS,database} from './content-fake-db.mjs';
const ROOT=new URL('../../',import.meta.url).pathname;
const store=database(),saved=[];
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const userOf=req=>USERS[req.headers['x-qa-user']]||null;
const handler=req=>createContentHandler({getResearchDb:()=>store.sql,getAuth:async()=>userOf(req),
  requireAuth:async(r,res,roles)=>{const u=userOf(req);if(!u||!roles.includes(u.role)){res.status(403).json({ok:false});return null}return u},
  requireSameOrigin:()=>true,acceptance:()=>true,blobGet:async()=>null});
const wrap=res=>Object.assign(res,{status(n){res.statusCode=n;return res},json(b){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(b));return res}});
const body=req=>new Promise(r=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{try{r(d?JSON.parse(d):{})}catch{r({})}})});
http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://x');wrap(res);
  if(url.pathname==='/api/research/content'){
    return handler(req)({method:req.method,query:Object.fromEntries(url.searchParams),body:req.method==='POST'?await body(req):undefined,headers:req.headers},res);
  }
  if(url.pathname==='/__saved')return res.json(saved);
  if(url.pathname.startsWith('/api/auth/')){const u=userOf(req);return u?res.json({ok:true,user:{...u,display_name:'QA',permissions:u.role==='teacher'?['studio:edit']:[]},memberships:u.role==='student'?[{class_id:'c-y',course_id:'esp-medicine',status:'active'}]:[]}):res.status(401).json({ok:false})}
  if(url.pathname.startsWith('/api/authoring/lessons')){
    if(req.method==='POST'){saved.push((await body(req)).lesson);return res.status(201).json({ok:true,saved:true,revision:1,savedAt:'n'})}
    return res.json({ok:true,drafts:[]});
  }
  if(url.pathname.startsWith('/api/'))return res.json({ok:true,files:[],assignments:[]});
  const path=normalize(join(ROOT,decodeURIComponent(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname)));
  if(!path.startsWith(ROOT))return res.status(403).end();
  try{const data=await readFile(path);res.setHeader('Content-Type',TYPES[extname(path)]||'application/octet-stream');res.end(data)}
  catch{res.statusCode=404;res.end('not found')}
}).listen(Number(process.argv[2]||0),'127.0.0.1',function(){console.log('READY '+this.address().port)});
