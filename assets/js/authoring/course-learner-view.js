import {normalizeAssessment, scoreText} from '../grading-core.js';

function node(tag,text){
  const item=document.createElement(tag);
  if(text)item.textContent=text;
  return item;
}

export function matchingCourseAssignments(assignments,shellId,blockId){
  return (Array.isArray(assignments)?assignments:[]).filter(a=>
    a.status==='active' && !a.is_jigsaw && String(a.activity_id)===String(blockId) &&
    [shellId,'res-'+shellId].includes(String(a.resource_id)));
}

function fieldValue(field){
  const text=field.querySelector('textarea,select');
  if(text)return text.value;
  return field.querySelector('input[type=radio]:checked')?.value||'';
}

function activityForm(block,request,shellId,assignmentState,versionReceipt){
  const form=node('form');
  const heading=node('h3',block.prompt);heading.className='eleap-role-question';
  form.append(heading);
  const rows=block.rows.map(row=>{
    const field=node('fieldset');
    if(row.prompt){const legend=node('legend',row.prompt);legend.className='eleap-role-question';field.append(legend);}
    if(row.multi){
      for(const option of row.options||[]){
        const label=node('label');
        label.className='eleap-role-option';
        const input=node('input');
        input.type='checkbox';
        input.value=option.id;
        label.append(input,document.createTextNode(option.label));
        field.append(label);
      }
    }else if(row.options&&row.display!=='choices'){
      const select=node('select');
      select.setAttribute('aria-label',row.prompt||block.prompt||'Answer');
      select.append(new Option('Choose…',''));
      for(const option of row.options)select.append(new Option(option.label,option.id));
      field.append(select);
    }else if(row.options){
      // Single-answer choices stay visible on the page (one radio group per row).
      const group='opt-'+block.id+'-'+row.id;
      for(const option of row.options){
        const label=node('label');
        label.className='eleap-role-option';
        const input=node('input');
        input.type='radio';
        input.name=group;
        input.value=option.id;
        label.append(input,document.createTextNode(option.label));
        field.append(label);
      }
    }else{
      const input=node('textarea');
      input.setAttribute('aria-label',row.prompt||block.prompt||'Response');
      input.maxLength=4000;
      field.append(input);
    }
    form.append(field);
    return [row,field];
  });
  const feedback=node('p');
  feedback.setAttribute('role','status');
  const reset=node('button','Reset');
  reset.type='reset';
  const check=node('button','Check');
  check.type='submit';
  if(block.checkable)form.append(check);
  feedback.className='course-score';
  feedback.setAttribute('aria-live','polite');
  const clearScore=()=>{feedback.textContent=block.checkable?'Score —':' ';};
  clearScore();
  const submit=node('button','Submit');
  submit.type='button';
  submit.disabled=true;
  const savedStatus=node('p');
  savedStatus.setAttribute('role','status');
  const assignmentChoice=node('select');
  assignmentChoice.setAttribute('aria-label','Assignment');
  assignmentChoice.hidden=true;
  let matched=[],pending=null,busy=false;
  const syncSubmit=()=>{submit.disabled=busy||!matched.some(a=>String(a.assignment_id)===assignmentChoice.value);};
  const loadAssignments=async()=>{
    try{
      matched=matchingCourseAssignments(await assignmentState,shellId,block.id);
      if(matched.length>1){
        assignmentChoice.append(new Option('Choose assignment…',''));
        for(const a of matched)assignmentChoice.append(new Option(a.title+' · '+a.class_id,a.assignment_id));
        assignmentChoice.hidden=false;
      }
      if(matched.length===1)assignmentChoice.append(new Option(matched[0].title,matched[0].assignment_id));
      syncSubmit();
      savedStatus.textContent=matched.length?'':'No active assignment for this activity. Check remains available for practice.';
    }catch(error){savedStatus.textContent='Submission unavailable: '+error.message;}
  };
  assignmentChoice.addEventListener('change',()=>{pending=null;syncSubmit();savedStatus.textContent='';});
  // Research consent is asked, never assumed: unticked by default, sent with each submission.
  // Wording reuses the platform's existing student consent sentence; the research team approves the final text.
  const consentLabel=node('label');
  consentLabel.className='course-consent';
  const consent=document.createElement('input');
  consent.type='checkbox';consent.dataset.researchConsent='1';
  consentLabel.append(consent,document.createTextNode(' I agree that my de-identified learning data may be used for research.'));
  form.append(reset,submit,assignmentChoice,consentLabel,feedback,savedStatus);
  const readValues=()=>Object.fromEntries(rows.map(([row,field])=>[row.id,row.multi
    ?Array.from(field.querySelectorAll('input:checked'),input=>input.value)
    :fieldValue(field)]));
  submit.addEventListener('click',async()=>{
    if(busy||submit.disabled)return;
    const a=matched.find(a=>String(a.assignment_id)===assignmentChoice.value);
    if(!a)return;
    const value=readValues();
    const response={resourceId:String(a.resource_id),activityId:String(a.activity_id),value};
    const signature=JSON.stringify([a.assignment_id,response,consent.checked===true]);
    if(!pending||pending.signature!==signature)pending={signature,id:crypto.randomUUID()};
    busy=true;
    const fields=[...form.querySelectorAll('input,select,textarea,button')];
    const prior=fields.map(field=>field.disabled);
    fields.forEach(field=>{field.disabled=true;});
    savedStatus.textContent='Submitting…';
    try{
      const result=await request('/api/research/submissions',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({assignmentId:a.assignment_id,response,researchConsent:consent.checked===true,clientRequestId:pending.id,...(versionReceipt?{lessonVersionReceipt:versionReceipt}:{})})
      });
      if(!result.submission?.submission_id)throw Error('Server did not confirm saving.');
      savedStatus.textContent='Submitted · Attempt '+result.submission.attempt_no;
      pending=null;
    }catch(error){savedStatus.textContent='Not confirmed: '+error.message+' · Retry Submit to verify.';}
    finally{busy=false;fields.forEach((field,i)=>{field.disabled=prior[i];});syncSubmit();}
  });
  loadAssignments();
  form.addEventListener('reset',clearScore);
  form.addEventListener('input',clearScore);
  form.addEventListener('change',clearScore);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||!block.checkable||check.disabled)return;
    const values=Object.fromEntries(rows.map(([row,field])=>[row.id,row.multi
      ?Array.from(field.querySelectorAll('input:checked'),input=>input.value)
      :fieldValue(field)]));
    busy=true;
    check.disabled=true;
    reset.disabled=true;
    syncSubmit();
    const fields=[...form.querySelectorAll('input,select,textarea')];
    const prior=fields.map(field=>field.disabled);
    fields.forEach(field=>{field.disabled=true;});
    feedback.textContent='Checking…';
    try{
      const reply=await request('/api/authoring/publish-course',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'check',shellId,blockId:block.id,values,...(versionReceipt?{versionReceipt}:{})})
      });
      feedback.textContent='Score: '+scoreText(normalizeAssessment(reply.score));
    }catch(error){feedback.textContent=error.message;}
    finally{busy=false;check.disabled=false;reset.disabled=false;fields.forEach((field,i)=>{field.disabled=prior[i];});syncSubmit();}
  });
  return form;
}

/* version: {draftId,revision} of the publication opened; versionReceipt: server-signed proof of it,
 * sent back with Check and Submit so results are tied to exactly this version. */
export function mountCourseLearner(root,lesson,request,shellId,{version=null,versionReceipt=null}={}){
  let index=0,step='';
  const activityForms=new Map();
  const assignmentState=request('/api/research/assignments').then(r=>r.assignments||[]);
  assignmentState.catch(()=>{});
  const render=()=>{
    const screen=lesson.screens[index];
    const canvas=node('article');
    canvas.className='lesson-canvas course-learner-canvas';
    if(version?.revision)canvas.dataset.lessonRevision=String(version.revision);
    const back=node('a','Back to Courses');
    back.href='../index.html';
    const previous=node('button','Previous');
    const next=node('button','Next');
    previous.disabled=index===0;
    next.disabled=index===lesson.screens.length-1;
    previous.onclick=()=>{index--;step='';render();};
    next.onclick=()=>{index++;step='';render();};
    canvas.append(back,node('h1',lesson.lessonNumber+' · '+lesson.title),
      previous,node('span',' Slide '+(index+1)+'/'+lesson.screens.length+' '),next,
      node('h2',screen.title));
    if(screen.instruction){const instruction=node('p',screen.instruction);instruction.className='eleap-role-instruction';canvas.append(instruction);}
    if(!step)step=screen.steps[0]?.id||'';
    for(const item of screen.steps){
      const button=node('button',item.label||item.id);
      button.setAttribute('aria-pressed',String(step===item.id));
      button.onclick=()=>{step=item.id;render();};
      canvas.append(button);
    }
    for(const block of screen.blocks){
      if(block.step&&block.step!==step)continue;
      if(block.type==='text'){const passage=node('p',block.text);passage.className='eleap-role-passage';canvas.append(passage);}
      if(block.type==='image'){
        const image=node('img');
        image.src=block.src;
        image.alt=block.alt;
        canvas.append(image);
      }
      if(block.type==='activity'){
        if(!activityForms.has(block.id))activityForms.set(block.id,activityForm(block,request,shellId,assignmentState,versionReceipt));
        canvas.append(activityForms.get(block.id));
      }
    }
    root.replaceChildren(canvas);
  };
  render();
}
