/* Presentation only: a slide with little content is enlarged (text, boxes and pictures together) so it fills the
 * screen instead of leaving a big blank area. Slides that already fill the screen, or scroll (long readings),
 * are left as they are. Nothing is saved: the zoom is recomputed each time the slide is drawn. */
export const FIT_MAX=1.8;
export const FIT_TRIGGER=0.9;
function usedBottom(body){let m=0;for(const c of body.children){const r=c.getBoundingClientRect();if(r.height)m=Math.max(m,r.bottom)}return m}
let observed=null,timer=0,busy=false;
function watch(root,role,theme){
 if(observed===root||typeof MutationObserver==='undefined')return;
 observed=root;
 new MutationObserver(()=>{if(busy)return;clearTimeout(timer);timer=setTimeout(()=>{busy=true;try{fitPresentationContent(root,role,theme)}finally{setTimeout(()=>{busy=false},0)}},60)}).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','style']});
}
/* What is still blank after enlarging is filled with a quiet original pattern band (no photo, no book content). */
export const DECOR_MIN=0.28;
function addDecor(body,top,avail,zoom,theme){
 const left=avail-(usedBottom(body)-top)-48;
 if(left<avail*DECOR_MIN||left<160)return;
 const d=document.createElement('div');d.className='fit-decor'+(theme==='transport'?' fit-decor--transport':'');d.setAttribute('aria-hidden','true');
 d.style.height=Math.round(Math.min(left,avail*0.45)/zoom)+'px';
 body.appendChild(d);
}
export function fitPresentationContent(root,role,theme=''){
 if(role!=='presentation'||!root)return 1;
 watch(root,role,theme);
 const body=root.querySelector('.lesson-canvas .canvas-body');
 if(!body)return 1;
 body.style.zoom='';body.querySelectorAll(':scope>.fit-decor').forEach(n=>n.remove());
 const top=body.getBoundingClientRect().top,avail=body.getBoundingClientRect().height;
 if(!avail)return 1;
 const used=()=>usedBottom(body)-top;
 if(body.scrollHeight>body.clientHeight+1||used()>avail*FIT_TRIGGER)return 1;
 let lo=1,hi=FIT_MAX,best=1;
 for(let i=0;i<9;i++){const mid=(lo+hi)/2;body.style.zoom=String(mid);
  const ok=body.scrollHeight<=body.clientHeight+1&&used()<=avail*0.96;if(ok){best=mid;lo=mid}else hi=mid}
 body.style.zoom=best>1.02?String(+best.toFixed(3)):'';
 addDecor(body,top,avail,best,theme);
 return best;
}
