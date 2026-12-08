/* Minimal `sql` tagged-template adapter over the psql CLI, for tests that need a REAL PostgreSQL
 * (atomic CTE statements, constraints, SQLSTATE codes). Not used in production code.
 * Set ELEAP_TEST_PG="host=/tmp port=54329 dbname=postgres" to enable; tests skip otherwise. */
import {spawnSync} from 'node:child_process';
const lit=v=>{
  if(v===null||v===undefined)return 'NULL';
  if(Array.isArray(v))return "'{"+v.map(x=>'"'+String(x).replace(/(["\\])/g,'\\$1')+'"').join(',')+"}'";
  if(typeof v==='number'||typeof v==='boolean')return String(v);
  return "'"+String(v).replace(/'/g,"''")+"'";
};
function parseCsv(text){
  const rows=[];let row=[],cell='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
    else if(c==='"')q=true;else if(c===','){row.push(cell);cell=''}
    else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell=''}else cell+=c;
  }
  if(cell||row.length){row.push(cell);rows.push(row)}
  return rows;
}
export function pgAvailable(conn=process.env.ELEAP_TEST_PG||'host=/tmp port=54329 dbname=postgres'){
  return spawnSync('psql',[conn,'-qAtc','select 1']).status===0;
}
export function makeSql(schema,conn=process.env.ELEAP_TEST_PG||'host=/tmp port=54329 dbname=postgres'){
  const run=text=>{
    const r=spawnSync('psql',[conn,'-q','--csv','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],
      {input:`SET search_path=${schema};\n${text}`,encoding:'utf8',env:{...process.env,PGOPTIONS:'-c client_min_messages=warning'}});
    if(r.status!==0){const m=/ERROR:\s+([0-9A-Z]{5}):\s*(.*)/.exec(r.stderr||'');const e=new Error(m?m[2]:r.stderr);e.code=m?m[1]:undefined;throw e}
    return r.stdout;
  };
  const sql=async(parts,...params)=>{
    let text=parts[0];params.forEach((p,i)=>{text+=lit(p)+parts[i+1]});
    const out=run(text.trim().replace(/;?$/,';')+'\n');
    // psql prints SET's silent output as nothing in -q mode; the last result set is the query's
    const rows=parseCsv(out);if(!rows.length)return [];
    const [head,...body]=rows;
    return body.map(r=>Object.fromEntries(head.map((h,i)=>{const v=r[i];
      return [h,v===''?null:v==='t'?true:v==='f'?false:(/^-?\d+$/.test(v)&&!/^0\d/.test(v)?Number(v):/^[\[{]/.test(v)?(()=>{try{return JSON.parse(v)}catch{return v}})():v)]})));
  };
  sql.exec=t=>{run(t);};
  return sql;
}
