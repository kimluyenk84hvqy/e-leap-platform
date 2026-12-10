/* Model answers stay hidden until the teacher (or learner) clicks the box. One standard for every course.
 * The label line stays visible; the answer is blurred until revealed. State is not saved. */
export function wireModelAnswers(root){
 if(!root)return 0;
 let n=0;
 root.querySelectorAll('.studio-text-role.role-model-answer,.eleap-role-model-answer').forEach(el=>{
  if(el.dataset.modelWired)return;
  el.dataset.modelWired='1';el.classList.add('is-hidden-model');el.setAttribute('role','button');el.tabIndex=0;
  el.setAttribute('aria-expanded','false');el.title='Click to show / hide the model answer';
  const toggle=()=>{const open=el.classList.toggle('is-hidden-model')===false;el.setAttribute('aria-expanded',String(open))};
  el.addEventListener('click',toggle);
  el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}});
  n++;
 });
 return n;
}
