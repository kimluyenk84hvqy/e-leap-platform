import {mountCourseLearner} from './authoring/course-learner-view.js';
import {mapSharedPedagogy,pedagogyVisible,neutralPhoto,renderPedagogy,wirePedagogy} from './authoring/shared-pedagogy.js';
import {mapPictureReveal,activePictureGroup,renderPictureReveal,wirePictureReveal} from './authoring/picture-reveal.js';
import {renderReadingRegions} from './authoring/advanced-layout.js';
import {createComposite} from './authoring/composite-slide.js';
import {interactiveSupported,renderInteractivePreview,wireInteractivePreview} from './authoring/interactive-preview.js';
import {auditAuditorium,auditoriumVariables} from './authoring/auditorium-quality.js';
import {previewRefinement,createRefinementHistory} from './authoring/smart-refinement.js';
import {openDocumentImport} from './authoring/document-import-dialog.js';
import {documentMediaUrl,loadDocumentAssets,hasLocalDocumentMedia} from './authoring/document-import.js';
import {ELeapRuntimeContext} from './runtime-context.js';
import {mountFoundationLab} from './authoring/foundation-lab.js';
import {ELeapNativeActivity} from './native-activity.js';
import {sourceIntakeToStudioReviewScreen,projectJigsawRoleForReview} from './authoring/source-studio-review-adapter.js';
import {recommendTeachingMethod,previewStepInstructionEdit,acceptStepInstructionEdit,undoStepInstructionEdit,fingerprintReviewSource} from './authoring/studio-review-workbench.js';
import {importResourceZip,rehydrateResourceBank,createResourceScreens,renderResourceStage,renderResourceProperties,wireResourceStage} from './authoring/resource-bank-assembly.js';
import {E_LEAP_ACTIVITY_TYPES,E_LEAP_AUTHORING_LIBRARY} from './activity-registry.js';
import {lessonGateIssues} from './quality/publish-readiness.js';
import {SKILL_TAGS,lessonHasSkill,COURSE_PROFILES,courseProfileById,ADVANCED_SKILL_PATHS,courseIsSelectable,resolveCourseProfile,normaliseCourseIdentity,createCourseDraft,validateCourseIdentity} from './authoring/course-profile-registry.js';
import {fetchU6TeacherSource} from './authoring/u6-source-review.js';
import {E_LEAP_THEME_DEFAULT,E_LEAP_THEME_PRESETS,E_LEAP_ALLOWED_FONTS,applyThemePreset} from './theme-tokens.js';
import {E_LEAP_SMART_TEMPLATES,createSmartTemplate} from './smart-templates.js';
import {normaliseDeliveryPolicy,E_LEAP_DELIVERY_POLICIES} from './assessment-policy.js';
import {auditLesson} from './quality-gate.js';
import {ELeapAuthoringSaveService} from './authoring-save-service.js';
import {createNativeLessonRequest,bindTrackReferences} from './authoring/native-authoring-request.js';
import {validateNativeAuthoringMetadata} from './authoring/s82-authoring-plan.js';
import {validateNativePackage,nativeSourceReview,resolvePrivateMedia,sourceFromNativeDraft} from './authoring/native-blueprint.js';
import {suggestCoursePlan} from './authoring/course-adaptive-plan.js';
import {inspectPdfLesson,requestPdfAiLesson,toUnverifiedLessonDraft,getPdfAiCapability} from './authoring/pdf-ai-intake.js';
import {createReviewRequest,importChatGPTResponse,revertChatGPTRevision,recordTeacherReview,validateChatGPTResponse} from './authoring/chatgpt-authoring-bridge.js';
import {parseLessonRanges,runLessonBatch,assessExtractedSource,validateBatchForPaidRun} from './authoring/pdf-batch-plan.js';
import {controlModelForRole} from './controls/control-shell.js';
import {renderStudioControlDock,wireStudioControlDock} from './controls/studio-control-dock.js';
import {hasObjectiveEditor,renderObjectiveEditor,applyObjectiveContent} from './authoring/activity-content-editor.js';
import {createLesson as modelCreateLesson,ensureLessonSchema as modelEnsureLessonSchema,createScreen as modelCreateScreen,createBlock as modelCreateBlock,normaliseActivity as modelNormaliseActivity,defaultActivityPrompt,legacyToBlocks as modelLegacyToBlocks,clone as modelClone,uid as modelUid,parsePipeLines,duplicateLesson as modelDuplicateLesson} from './authoring/lesson-model.js';
import {E_LEAP_LAYOUT_IDS} from './authoring/layout-registry.js';
import {TEACHING_COMBOS,createTeachingCombo,comboStep,activeComboBlocks,setComboStep} from './authoring/teaching-combo-registry.js';
import {CONTENT_SLOT_SCHEMAS,readTemplateSlots,applyMappedContent} from './authoring/content-mapper.js';
import {variantOptions,setVisualVariant} from './authoring/visual-variants.js';
import {makeLifeU12AcceptanceFixture,LIFE_U12_FIXTURE_ID} from './authoring/pilot-life-u12.js';
import {learnerBlockReady} from './authoring/learner-preview-policy.js';
import {LEARNING_ARC,phaseForScreen,lessonArcSummary} from './authoring/learning-arc.js';
import {CERTIFIED_TEMPLATES,TEMPLATE_TOKENS,makeCertifiedTemplate,changeCertifiedVariant,validateCertifiedTemplate,applyCertifiedTemplate,draftSourceFromScreen,certifiedLayoutSignature,certifiedSourceSignature} from './authoring/certified-templates.js';
import {validateStudioLessonFile} from './authoring/studio-lesson-file.js';
import {wireModelAnswers} from './authoring/model-answer-reveal.js';
import {fitPresentationContent} from './authoring/presentation-fit.js';
import {renderCertifiedVisual,renderCertifiedEditor,coverDataFromBlocks,renderPartCover,COVER_STYLES,PART_COVER_STYLES} from './authoring/certified-template-render.js';
import {evaluateCertifiedGates,certifiedGroupStatus,projectionReviewValid,recordProjectionReview} from './authoring/certification-gates.js';
import {showTemplateReviewGallery,acceptedLayoutVariants} from './authoring/template-review-gallery.js';
import {showMethodReviewGallery} from './authoring/method-review-gallery.js';
import {createMethodTemplateScreen,renderMethodTemplateCanvas,renderMethodTemplateProperties,changeMethodStep} from './authoring/method-template-builder.js';
import {METHOD_COMBOS} from './authoring/method-combo-catalog.js';
import {syncCoverMetadata,unlinkCoverSlot} from './authoring/cover-metadata-sync.js';
import {FUNCTION_SLIDES,createFunctionalSlide,renderFunctionalSlide,renderFunctionalSlideProps, mapFunctionalDraft,applyFunctionalContent,verifyFunctionalImageReference} from './authoring/functional-slide-library.js';
import {mountLayoutEditor,resetLayout,layoutSnapshot,createLayoutHistory,saveLayoutPreset,listLayoutPresets,applyLayoutPreset,setRegionBorder,borderForRegion,isTextLayoutRegion,textStyleForRegion,setRegionTextStyle,LAYOUT_TEXT_FONTS} from './authoring/visual-layout-editor.js';

import {loadWorkspaceIndex,mountWorkspacePanel} from './authoring/workspace-panel.mjs';
import {destinationFromLessonShell,sameDestination,loadDestinationCatalog} from './authoring/course-destination.js';

const root=document.getElementById('studio');
let workspaceExpanded=false;
const workspaceSelection={};
let verifiedUser=null, signedInRole=null;
try{
  const response=await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store'});
  if(response.ok){const data=await response.json();signedInRole=data?.user?.role;if(['admin','teacher'].includes(data?.user?.role))verifiedUser=data.user;}
}catch(_){}
const ctx=new ELeapRuntimeContext({role:verifiedUser?.role||'guest'});
const teacherPermissions=[...(Array.isArray(verifiedUser?.permissions)?verifiedUser.permissions:[]),...(Array.isArray(verifiedUser?.capabilities)?verifiedUser.capabilities:[]),...(Array.isArray(verifiedUser?.grants)?verifiedUser.grants:[])];
const canOpenStudio=verifiedUser?.role==='admin'||(verifiedUser?.role==='teacher'&&teacherPermissions.some(p=>['content:edit','content:manage','studio:edit'].includes(typeof p==='string'?p:p?.id||p?.name)));

const qs=new URLSearchParams(location.search);
const source=qs.get('source')||'';
const requestedServerDraft=qs.get('serverDraft');
const publishedCourseShell=qs.get('publishedCourse');
const requestedLessonShell=/^[a-z0-9-]{6,80}$/.test(qs.get('lessonShell')||'')?qs.get('lessonShell'):null;
let courseDestination=null;
let openedServerDraftId=null,openedServerRevision=0;
const esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));
const clone=modelClone;
const uid=modelUid;
const DEFAULT_THEME=E_LEAP_THEME_DEFAULT;
const THEMES=E_LEAP_THEME_PRESETS;
const LIBRARY=E_LEAP_AUTHORING_LIBRARY;
const saveService=new ELeapAuthoringSaveService();
let draftSkillFilter='',serverDraftIndex=[],savingDraft=false,pendingSave=false,adaptiveFocus='Reading',adaptivePlan=null;
let pdfAiFile=null,pdfAiExtracted=null,pdfAiBusy=false,pdfAiStart=1,pdfAiEnd=8,pdfAiRights=false,pdfAiConsent=false,pdfAiCapability=null,pdfAiMessage='Select a PDF and lesson pages; PDF bytes stay in your browser.';
let pdfAiExpectedPassages=0,pdfAiSourceGate=null,pdfAiBatchRanges='',pdfAiBatchPlan=null,pdfAiBatchMessage='Plan a small batch by page ranges.';
let nativeBrief='',nativeRange='',nativeDuration='',nativeCovers='';
let chatgptIncludeSource=false,chatgptResponseText='',chatgptApprovalChecks={source:false,media:false,activities:false},chatgptApprovalNote='',chatgptMessage='Send a lesson request to ChatGPT; paste its structured JSON reply here.';
let lesson=null, selectedScreen=0, selectedBlock=0, dirty=false, previewRole='teacher', autosaveTimer=null;
const jigsawPreviewAccounts=new Map(); // Teacher-only UI filter; NOT an authorized learner assignment.
const u6SourceByScreen=new Map(),u6AnswersByScreen=new Map(),u6AccountByScreen=new Map(),u6SourceErrors=new Map(); // Private teacher preview; never serialized to lesson.
const u6AutoLoadRequested=new Set(); // One staff-only attempt per screen; manual retry remains available.
let pendingInstructionReview=null,previousInstructionUndo=null,workbenchStatus='';
let draftKey='';
let layoutEditMode=false,layoutGuidesVisible=true,selectedLayoutRegion=null;
let propertiesVisible=true; // UI-only: hiding the editor pane never changes lesson data.
const DRAFT_INDEX_KEY='e-leap-studio-draft-index-v1',LAST_DRAFT_KEY='e-leap-studio-last-draft-id-v1';
const layoutHistory=createLayoutHistory();
const refinementHistory=createRefinementHistory();
function canRefine(){return canOpenStudio&&['teacher','admin'].includes(previewRole)&&lesson.status==='draft'&&!savingDraft&&!pendingSave&&!pdfAiBusy;}
function refineDesign(kind,value){
 if(!canRefine()){status('Open an editable draft and finish saving first.');render();return false;}
 const screen=currentScreen(),p=previewRefinement(screen,kind,value);
 if(!p.ok){render();status(p.reason);return false;}
 if(!confirm(`Change design: ${p.beforeLabel} → ${p.afterLabel}? Content and answers stay unchanged.${p.clearsOverrides?' Custom layout adjustments will be reset (Undo restores them).':''}`)){render();return false;}
 const r=refinementHistory.apply(lesson,screen,p);if(!r.ok){status(r.reason);return false;}
 layoutHistory.clear(currentScreen());lesson.screens[selectedScreen]=r.screen;selectedLayoutRegion=null;markDirty();render();return true;
}
const certifiedQuestionIndex=new Map(),certifiedAnswers=new Set(),certifiedResponses=new Map();

if(publishedCourseShell!==null){
  try{
    const record=await saveService.request('/api/authoring/publish-course?shellId='+encodeURIComponent(publishedCourseShell));
    if(signedInRole==='student'&&record.lesson?.screens?.length){
      mountCourseLearner(root,record.lesson,saveService.request.bind(saveService),publishedCourseShell,{version:record.version,versionReceipt:record.versionReceipt});
    }else{
    if(!verifiedUser||!record.lesson?.screens?.length)throw Error('Course lesson is unavailable.');
    lesson=record.lesson;
    previewRole=verifiedUser.role;
    renderPublishedCourse();
    }
  }catch(error){
    root.innerHTML=`<section class="studio-denied"><h1>Course lesson unavailable</h1><p>${esc(error.message)}</p><a href="../index.html">Back to Courses</a></section>`;
  }
}else if(!canOpenStudio){
  const next=encodeURIComponent(location.pathname+location.search);
  root.innerHTML=`<section class="studio-denied"><div class="studio-kicker">E-LEAP Studio</div><h1>${verifiedUser?'Studio permission required':'Sign in to E-LEAP'}</h1><p>${verifiedUser?'Your account is signed in but does not have the Studio content-edit grant. An administrator can assign this permission.':'Sign in with an Administrator account or an authorized Teacher account.'}</p>${!verifiedUser?`<a class="studio-btn primary" href="../signin.html?next=${next}">Sign in</a>`:''}<p><a href="../index.html">Back to Platform</a></p></section>`;
}else if(qs.get('view')==='methods'){
  showMethodReviewGallery(root,{backUrl:'./index.html?view=gallery'});
}else if(qs.get('view')==='gallery'){
  showTemplateReviewGallery(root,{backUrl:'./index.html?view=builder'});
}else if(qs.get('view')==='foundation'){
  mountFoundationLab(root,{role:verifiedUser?.role||'teacher'});
}else{
  if(requestedServerDraft!==null){
    try{
      const record=await saveService.loadDraft(requestedServerDraft);
      if(record.draft?.id!==requestedServerDraft||!Array.isArray(record.draft.screens)||!Number.isSafeInteger(record.revision))throw Error('Invalid server draft.');
      lesson=record.draft;
      openedServerDraftId=lesson.id;
      openedServerRevision=record.revision;
      selectedScreen=Math.max(0,Math.min(lesson.screens.length-1,(Number(qs.get('slide'))||1)-1));
      if(!Number.isInteger(selectedScreen))selectedScreen=0;
    }catch{
      root.innerHTML='<section class="studio-denied"><h1>Could not open saved server draft</h1><p>Check your Studio account and try again.</p><a href="./">Back to Studio</a></section>';
    }
  }else lesson=await loadLesson();
  if(lesson){
    // Reopen the last locally saved Studio draft only for an ordinary Studio entry.
    // Explicit source, pilot and imported review flows always keep their own identity.
    if(!openedServerDraftId&&!requestedLessonShell&&!source&&!qs.get('pilot')&&!qs.get('fresh')&&!qs.get('importFoundation')&&!qs.get('localReview')){
      try{const last=localStorage.getItem(LAST_DRAFT_KEY);
        const raw=last&&localStorage.getItem('e-leap-studio-v1:'+last);
        const restored=raw?JSON.parse(raw):null;
        if(restored?.id===last&&Array.isArray(restored.screens))lesson=restored;
      }catch(_){}
    }
    ensureSchema();
    const localReviewId=/^[a-zA-Z0-9_-]{1,120}$/.test(qs.get('localReview')||'')?qs.get('localReview'):null;
    draftKey=openedServerDraftId?`e-leap-studio-server-copy:${openedServerDraftId}`:`e-leap-studio-v1:${source||localReviewId||lesson.id||'new'}`;
    const saved=localStorage.getItem(draftKey);
    if(saved && !openedServerDraftId && !qs.get('fresh')){try{const loaded=JSON.parse(saved);if(localReviewId&&(loaded?.id!==localReviewId||!loaded?.screens?.some(s=>s.sourceReviewDraft)))throw Error('Invalid local review draft');lesson=loaded;ensureSchema();if(localReviewId){const index=lesson.screens.findIndex(s=>s.sourceReviewDraft);if(index>=0){selectedScreen=index;selectedBlock=0;}}}catch{}}
    if(!openedServerDraftId&&qs.get('importFoundation')==='1'){
      const raw=sessionStorage.getItem('e-leap-source-review-import-v1');
      try{
        if(!raw)throw Error('No pending Reading review');
        const pending=JSON.parse(raw);
        if(pending?.schemaVersion!=='e-leap-source-review-import-v1'||typeof pending.text!=='string'||pending.text.length>128000||Date.now()-pending.createdAt>10*60*1000)
          throw Error('Expired or invalid Reading review');
        const output=sourceIntakeToStudioReviewScreen(pending.text,{sourcePages:pending.sourcePages||[]});
        if(!output.ok)throw Error('Source requires review: '+output.issues.join('; '));
        if(lesson.status!=='draft')throw Error('Only draft lessons may be modified');
        if(confirm('Insert unverified Reading activity after the current slide? Its original questions will be review-only; publication remains blocked.')){
          lesson.screens.splice(selectedScreen+1,0,output.screen);
          selectedScreen++;selectedBlock=0;
          draftKey='e-leap-studio-v1:'+lesson.id;
          history.replaceState(null,'','./index.html?localReview='+encodeURIComponent(lesson.id));
          markDirty();
          sessionStorage.removeItem('e-leap-source-review-import-v1');
        }
      }catch(error){console.warn('Foundation import rejected:',error.message);}
    }
    if(requestedLessonShell&&!source&&!localReviewId){
      if(!await openLessonShellDestination(requestedLessonShell))lesson=null;
    }else{
      render();
      if(!source&&!localReviewId)refreshServerDrafts();
    }
    if(lesson){
    getPdfAiCapability().then(value=>{pdfAiCapability=value;render();}).catch(()=>{pdfAiCapability={configured:false,reason:'AI connection unavailable'};render();});
    restoreDocumentMedia();
    if(lesson.resourceBank)rehydrateResourceBank(lesson.resourceBank).then(()=>render()).catch(()=>status('Local resource assets unavailable; re-import Resource ZIP.'));
    }
  }
}

async function loadLesson(){
  if(qs.get('pilot')==='life-u12')return makeLifeU12AcceptanceFixture();
  if(source){
    try{const r=await fetch(source,{cache:'no-store'});if(r.ok)return await r.json();}catch{}
  }
  return modelCreateLesson();
}
function ensureSchema(){lesson=normaliseCourseIdentity(modelEnsureLessonSchema(lesson));}
function legacyToBlocks(s){return modelLegacyToBlocks(s);}
function newScreen(stage='New slide',title='New slide'){return modelCreateScreen(stage,title);}
function newBlock(type){return modelCreateBlock(type);}
function normaliseActivity(a={},type){return modelNormaliseActivity(a,type);}
function defaultPrompt(type){return defaultActivityPrompt(type);}
function currentScreen(){return lesson.screens[selectedScreen]}
function currentBlock(){return currentScreen().blocks[selectedBlock]||activeComboBlocks(currentScreen())[0]||currentScreen().blocks[0]}
function readDraftIndex(){try{const rows=JSON.parse(localStorage.getItem(DRAFT_INDEX_KEY)||'[]');return Array.isArray(rows)?rows.filter(x=>x&&typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(x.id)).slice(0,30):[]}catch{return []}}
function snapshotDraft(){
  if(!lesson?.id||!draftKey)return;
  localStorage.setItem(draftKey,JSON.stringify(lesson));
  // Source-review drafts stay browser-local and are not mixed into ordinary lesson switching.
  if(draftKey.startsWith('e-leap-studio-server-copy:')||source||lesson.resourceBank||lesson.screens?.some(x=>x.sourceReviewDraft))return;
  const list=readDraftIndex().filter(x=>x.id!==lesson.id);
  list.unshift({id:lesson.id,title:String(lesson.title||'New Lesson').slice(0,90),course:lesson.courseLabel||'',courseProfileId:lesson.courseProfileId||''});
  localStorage.setItem(DRAFT_INDEX_KEY,JSON.stringify(list.slice(0,30)));
  localStorage.setItem(LAST_DRAFT_KEY,lesson.id);
}
function restoreDocumentMedia(){
 const active=lesson;
 if(!hasLocalDocumentMedia(active))return;
 loadDocumentAssets(verifiedUser.id||verifiedUser.user_id,active).then(()=>{
   if(lesson===active)render();
 }).catch(()=>status('Imported media could not be reopened from this device.'));
}
function markDirty(){dirty=true;status('Unsaved changes');clearTimeout(autosaveTimer);autosaveTimer=setTimeout(saveDraft,700)}
/* Opened from Courses -> Lesson: reopen this teacher's server draft for exactly
 * this (course, lesson) pair, or start a new draft bound to it. Never matches on
 * the lesson number alone across courses. */
async function openLessonShellDestination(shellId){
 try{
  const profile=courseProfileById(COURSE_PROFILES.find(p=>String(shellId).startsWith(p.shellId+'-u'))?.id);
  const dest=destinationFromLessonShell(shellId,await loadWorkspaceIndex(),profile?.progression==='shell-tree'?await loadDestinationCatalog():null);
  courseDestination=dest;
  if(openedServerDraftId){
   if(!sameDestination(lesson,dest))throw Error('This draft belongs to a different course lesson.');
   render();return true;
  }
  const drafts=await saveService.listDrafts().catch(()=>[]);
  serverDraftIndex=drafts;
  // The server copy is authoritative; a browser copy is only used when the server has none.
  const match=drafts.find(d=>d.id===lesson.id&&sameDestination(d,dest))||drafts.find(d=>sameDestination(d,dest));
  if(!match&&sameDestination(lesson,dest)){render();return true;}
  if(match){location.replace('./?serverDraft='+encodeURIComponent(match.id)+'&lessonShell='+encodeURIComponent(shellId));return false;}
  if(!startCourseDraft({id:dest.courseProfileId,chosen:dest.lesson,ask:dirty}))throw Error('Could not start the requested lesson.');
  status('New draft for '+dest.courseLabel+' · '+dest.lessonNumber+'. Save to keep it on the server.');
  return true;
 }catch(error){
  root.innerHTML='<section class="studio-denied"><h1>Could not open Courses lesson</h1><p>'+esc(error.message)+'</p><a href="../index.html">Back to Courses</a></section>';
  return false;
 }
}
function startCourseDraft({id,chosen,skill,ask=true}){
  if(!canOpenStudio||source||qs.get('localReview')||qs.get('importFoundation')||lesson.resourceBank||lesson.screens?.some(s=>s.sourceReviewDraft)||!courseIsSelectable(id)||savingDraft||pendingSave||pdfAiBusy){status('Finish the current review or save before starting another lesson.');return false;}
  if(id==='advanced-skills'?!skill||chosen:!chosen||skill)return false;
  if(skill&&!ADVANCED_SKILL_PATHS.some(x=>x.id===skill))return false;
  if(ask&&!confirm('Create a separate draft? The current draft will be preserved locally.'))return false;
  try{snapshotDraft()}catch(e){status('Cannot preserve current draft: '+e.message);return false;}
  clearTimeout(autosaveTimer);
  const next=createCourseDraft(id,modelCreateLesson);
  if(chosen){next.lessonNumber=chosen.id;next.title=chosen.unitTitle;next.courseLessonKey=chosen.key;}
  if(skill){next.advancedSkillId=skill;next.courseLibraryShellId=skill;}
  lesson=next;adaptivePlan=null;pdfAiFile=null;pdfAiExtracted=null;pdfAiSourceGate=null;pdfAiBatchPlan=null;pdfAiRights=false;pdfAiConsent=false;chatgptIncludeSource=false;chatgptApprovalNote='';chatgptResponseText='';chatgptApprovalChecks={source:false,media:false,activities:false};openedServerDraftId=null;openedServerRevision=0;selectedScreen=selectedBlock=0;draftKey=`e-leap-studio-v1:${lesson.id}`;
  workspaceExpanded=false;markDirty();render();return true;
}
async function refreshServerDrafts(){
 try{serverDraftIndex=await saveService.listDrafts();render();}
 catch(error){status('Server draft list unavailable; local drafts remain accessible.');}
}
async function saveDraft(){
 try{snapshotDraft()}catch(error){dirty=true;status('Local save failed: '+error.message);return}
 if(hasLocalDocumentMedia(lesson)){
  dirty=false;status('Draft and imported media saved on this device');return;
 }
 if(lesson.resourceBank||lesson.screens?.some(s=>s.sourceReviewDraft||s.resourceStage)){
  dirty=false;status('Restricted source review saved on this device only');return;
 }
 if(savingDraft){pendingSave=true;return}
 savingDraft=true;
 const record=lesson,revKey='e-leap-studio-server-revision:'+record.id;
 const openedCopy=draftKey===`e-leap-studio-server-copy:${record.id}`;
 const expectedRevision=openedCopy?openedServerRevision:Number(localStorage.getItem(revKey)||0);
 try{
  status('Saving draft to Preview server…');
  const result=await saveService.saveDraft(record,{expectedRevision});
  if(result.mode==='server'){
   if(openedCopy)openedServerRevision=result.revision;
   else localStorage.setItem(revKey,String(result.revision));
   dirty=lesson.id===record.id?false:dirty;
   status('Saved on Preview server · revision '+result.revision);
  }else status('Saved locally only');
 }catch(error){
  dirty=true;status(error?.code==='VERSION_CONFLICT'?
   'Server conflict: local draft preserved. Reopen the latest server revision first.':
   'Local draft preserved; server save failed: '+String(error?.message||'offline'));
 }finally{
  savingDraft=false;
  if(pendingSave){pendingSave=false;saveDraft();}
 }
}
let coursePublishPending=false;
function courseSlotForLesson(){
 // Slot id = <course shell root>-uNN-lNN, derived from the Course Profile registry; no course or unit is named here.
 const profile=courseProfileById(lesson.courseProfileId);
 const m=/^U(\d{1,2})\.(\d{1,2})$/.exec(String(lesson.lessonNumber||''));
 if(!profile||!['coursebook','skill-area'].includes(profile.kind)||!profile.shellId||!m)return false;
 const shellId=`${profile.shellId}-u${m[1].padStart(2,'0')}-l${m[2].padStart(2,'0')}`;
 const grants=teacherPermissions.map(p=>typeof p==='string'?p:p?.id||p?.name);
 const canPublish=verifiedUser?.role==='admin'||(verifiedUser?.role==='teacher'&&(
  grants.includes('studio:publish:all')||(profile.kind==='skill-area'&&grants.includes('studio:publish:skills'))||
  (profile.id==='objective-first-b2'&&grants.includes('studio:publish:b2'))));
 return canPublish?shellId:false;
}
async function publishCourseDraft(){
 const shellId=courseSlotForLesson();
 if(!shellId)return false;
 if(coursePublishPending)return true;
 if(dirty||savingDraft||pendingSave){status('Finish saving the current draft before publishing.');return true;}
 const draftId=lesson.id;
 const revision=draftKey===`e-leap-studio-server-copy:${draftId}`
  ?openedServerRevision:Number(localStorage.getItem('e-leap-studio-server-revision:'+draftId));
 if(!Number.isSafeInteger(revision)||revision<1){status('Save the draft to Preview before publishing.');return true;}
 const where=courseProfileById(lesson.courseProfileId)?.kind==='skill-area'?lesson.courseLabel+' → '+lesson.title+' ('+shellId+')':lesson.courseLabel+' → Unit '+String(lesson.lessonNumber).replace(/^U(\d+)\..*/,'$1')+' → '+lesson.lessonNumber;
 if(!window.confirm('Publish to '+where+'?'))return true;
 coursePublishPending=true;
 try{
  status('Publishing the saved revision to '+lesson.courseLabel+'…');
  await saveService.publishCourse({draftId,revision,shellId});
  if(lesson.id===draftId)status(lesson.courseLabel+' publication saved.');
 }catch(error){
  if(lesson.id===draftId)status('Publish failed: '+error.message);
 }finally{coursePublishPending=false;}
 return true;
}
function status(msg){const e=document.querySelector('[data-studio-status]');if(e)e.textContent=msg}

let presentationReturnRole='teacher';
function renderPresentationNavigation(index,total){
 return `<nav class="studio-presentation-nav" aria-label="Presentation navigation"><button type="button" class="studio-btn" data-presentation-move="-1" ${index===0?'disabled':''}>Previous</button><span class="studio-presentation-count" aria-live="polite">Slide ${index+1} / ${total}</span><button type="button" class="studio-btn primary" data-presentation-move="1" ${index>=total-1?'disabled':''}>Next</button><button type="button" class="studio-btn" data-exit-presentation>Exit Presentation</button></nav>`;
}
function render(){
  if(lesson.screens?.[0]&&syncCoverMetadata(lesson.screens[0],lesson,{initial:true})&&!draftKey.startsWith('e-leap-studio-server-copy:'))markDirty();
  const s=currentScreen(); if(selectedBlock>=s.blocks.length)selectedBlock=Math.max(0,s.blocks.length-1);
  if(s.combo&&!activeComboBlocks(s).includes(s.blocks[selectedBlock]))selectedBlock=Math.max(0,s.blocks.indexOf(activeComboBlocks(s)[0]));
  root.innerHTML=`<section class="studio-shell ${previewRole==='presentation'?'studio-presentation':''}">
    <header class="studio-topbar">
      <div class="studio-brand"><div class="studio-logo">E</div><div><b>E-LEAP Authoring Studio</b><small data-studio-status>${dirty?'Unsaved changes':'Draft ready'}</small></div></div>
      <div class="studio-top-actions">
        <a class="studio-btn primary" href="./index.html?view=gallery" target="_blank" rel="noopener">Template Gallery & Review</a><a class="studio-btn" href="./index.html?view=foundation" target="_blank" rel="noopener">Foundation Lab</a><a class="studio-btn" href="./index.html?view=methods" target="_blank" rel="noopener">Teaching Combo Library</a><button class="studio-btn" data-open-template-gallery>Choose Template</button><button type="button" class="studio-btn" data-import-document>Import PDF / PPTX</button><label class="studio-btn" style="cursor:pointer">Import Resource Pack<input type="file" accept=".zip" data-import-resource style="display:none"></label><a class="studio-btn" href="../index.html">← Platform</a><a class="studio-btn" href="?pilot=life-u12" title="Open the canonical LIFE Unit 12 acceptance draft">LIFE U12 pilot</a><select class="studio-btn" data-open-draft aria-label="Open a saved Studio draft"><option value="">Open saved draft…</option>${[...new Map([...readDraftIndex(),...serverDraftIndex.map(d=>({...d,course:d.courseProfileId}))].map(d=>[d.id,d])).values()].filter(d=>(!lesson.courseProfileId||(d.courseProfileId||d.course)===lesson.courseProfileId)&&lessonHasSkill(d,draftSkillFilter)).map(d=>`<option value="${esc(d.id)}">${esc(d.course||d.courseProfileId)} · ${esc(d.title)}</option>`).join('')}</select><select class="studio-btn" data-draft-skill-filter aria-label="Filter saved drafts by skill"><option value="">All skills</option>${SKILL_TAGS.map(k=>`<option value="${k}" ${draftSkillFilter===k?'selected':''}>${k}</option>`).join('')}</select><button class="studio-btn" data-new>New lesson</button><button class="studio-btn" data-duplicate-lesson>Duplicate</button>${verifiedUser?.role==='admin'&&openedServerDraftId?'<button class="studio-btn" data-handover-teacher title="Create a copy owned by a Teacher; this draft stays unchanged">Copy to Teacher…</button>':''}<button class="studio-btn" data-toggle-properties aria-pressed="${propertiesVisible?'true':'false'}">${propertiesVisible?'Hide properties':'Show properties'}</button><button class="studio-btn" data-quality>Quality check</button><button class="studio-btn" data-export>Export JSON</button><button class="studio-btn" data-save>Save draft</button><button class="studio-btn primary" data-publish>${verifiedUser?.role==='admin'||courseSlotForLesson()?'Publish candidate':'Request publish'}</button>
      </div>
    </header>
    <details class="studio-workspaces" style="padding:8px 12px" ${workspaceExpanded?'open':''}><summary>Course Workspaces</summary><div data-workspace-host></div></details>
    <div class="studio-layout ${propertiesVisible?'':'properties-collapsed'}">
      <aside class="studio-left"><div class="studio-pane-head"><div><h2>Lesson</h2><small data-studio-destination>${esc(lesson.courseLabel||'No course')} · ${esc(lesson.lessonNumber||'—')} · ${esc(lesson.title||'')}</small></div></div><div class="studio-arc-strip" aria-label="Lesson learning arc">${LEARNING_ARC.map(p=>`<span title="${esc(p.purpose)}" class="${phaseForScreen(s)===p.id?'active':''}">${esc(p.label)}</span>`).join('')}</div><div class="slide-list">${lesson.screens.map((x,i)=>slideItem(x,i)).join('')}</div><div class="left-footer"><button class="studio-btn primary" data-add-slide style="width:100%">+ Add slide</button></div></aside>
      <main class="studio-center">${previewRole==='presentation'?renderPresentationNavigation(selectedScreen,lesson.screens.length):''}<div class="canvas-toolbar"><div class="studio-preview-modes"><b style="font-size:13px">Preview as</b>${['teacher','admin','student','guest','presentation'].map(r=>`<button class="studio-btn ${previewRole===r?'primary':''}" data-preview-role="${r}" ${r==='presentation'&&['student','guest'].includes(previewRole)?'disabled':''}>${cap(r)}</button>`).join('')}</div><div class="studio-layout-tools">
 <button type="button" class="studio-btn ${layoutEditMode?'primary':''}" data-layout-toggle ${['student','guest','presentation'].includes(previewRole)?'disabled':''}>${layoutEditMode?'Finish layout':'Edit layout'}</button>
 ${layoutEditMode?`<button type="button" class="studio-btn" data-layout-guides>${layoutGuidesVisible?'Hide guides':'Show guides'}</button><label class="studio-border-control">Box border <select data-layout-border><option value="default">Template default</option><option value="none">No border</option><option value="solid">Solid border</option><option value="dashed">Dashed border</option></select></label>`:''}
 ${layoutEditMode&&selectedLayoutRegion&&isTextLayoutRegion(selectedLayoutRegion)?`<div class="studio-text-toolbar">
 <label>Font <select data-layout-text-font><option value="">Default</option>${LAYOUT_TEXT_FONTS.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('')}</select></label>
 <label>Size <input type="number" data-layout-text-size min="14" max="100" step="1" placeholder="Default"></label>
 <label>Colour <input type="color" data-layout-text-color value="#ffffff"></label>
 <label>Align <select data-layout-text-align><option value="">Default</option><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
 <button type="button" class="studio-btn" data-layout-text-reset>Reset text</button>
 </div>`:''}
 ${layoutEditMode?'<button type="button" class="studio-btn" data-layout-undo>Undo</button><button type="button" class="studio-btn" data-layout-redo>Redo</button><button type="button" class="studio-btn" data-layout-reset>Reset layout</button><button type="button" class="studio-btn" data-layout-save-preset>Save as My Template</button>':''}${layoutEditMode&&listLayoutPresets(localStorage,s).length?'<select class="studio-layout-presets" data-layout-preset-select><option value="">My Templates…</option>'+listLayoutPresets(localStorage,s).map(name=>'<option value="'+esc(name)+'">'+esc(name)+'</option>').join('')+'</select>':''}
 ${canRefine()?'<button type="button" class="studio-btn" data-refinement-undo>Undo design change</button>':''}<span class="status">${esc(s.stage)} · Slide ${selectedScreen+1}/${lesson.screens.length}</span></div></div>${s.resourceStage||s.sourceReviewDraft||s.methodDraft?'':renderStudioControlDock(previewRole)}${renderCanvas(s)}</main>
      <aside class="studio-right"><div class="studio-pane-head"><div><h2>Properties</h2><small>${currentBlock()?cap(typeLabel(currentBlock().type)):'Slide'}</small></div></div><div class="properties"><button type="button" class="studio-btn" data-refresh-content>Refresh slide preview</button>${renderProperties()}</div></aside>
    </div>
    ${renderAddDialog()}${renderQualityPanel()}
  </section>`;
  applyB2U41VisualPolish();
  wire();
  wireStudioControlDock(root,previewRole);
  wireCourseWorkspaces();
  wireModelAnswers(root);
  fitPresentationContent(root,previewRole,lesson.decorTheme);document.fonts?.ready?.then(()=>fitPresentationContent(root,previewRole,lesson.decorTheme));
}
// Scoped, reversible visual projection: no saved lesson data is rewritten.
function isB2U41(){return lesson.courseProfileId==='objective-first-b2'&&lesson.lessonNumber==='U4.1';}
function renderB2U41ActivityLayout(screen){
  const active=comboStep(screen);
  const stage=String(screen.stage||'');
  const target=/reading|speaking|writing/i.test(stage);
  if(screen.sourceReviewDraft||(screen.pictureReveal&&screen.pictureReveal.step===active?.id))return null;
  const visible=screen.blocks.map((b,i)=>({b,html:renderBlock(b,i)})).filter(x=>x.html);
  if(!target){
    const tasks=visible.filter(x=>!['text','image','audio','video'].includes(x.b.type));
    const media=visible.filter(x=>x.b.type==='image');
    const text=visible.filter(x=>x.b.type==='text');
    const grid=(items,kind)=>'<div class="b2-short-grid b2-short-'+kind+'">'+items.map(x=>x.html).join('')+'</div>';
    if(stage==='Review'&&tasks.length){
      const exit=screen.title==='Exit ticket';
      if(exit){
        const recall=[],reflect=[];let group=recall;
        for(const item of visible){if(item.b.type==='text'&&/^Apply\s*&\s*reflect/i.test(item.b.content?.text||''))group=reflect;group.push(item);}
        return '<div class="b2-focus-grid">'+grid(recall,'recall')+grid(reflect,'reflect')+'</div>';
      }
      return text.map(x=>x.html).join('')+grid(tasks,'recall');
    }
    if(['Opener','Vocabulary'].includes(stage)&&media.length===1&&tasks.length){
      return '<div class="b2-focus-grid b2-photo-task"><section class="b2-focus-panel b2-photo-source" aria-label="Photograph">'+media[0].html+'</section><section class="b2-focus-panel b2-focus-task" aria-label="Learning tasks">'+visible.filter(x=>x!==media[0]).map(x=>x.html).join('')+'</section></div>';
    }
    if(stage==='Vocabulary'&&tasks.length>1&&!media.length){
      return text.map(x=>x.html).join('')+grid(tasks,'vocabulary');
    }
    return null;
  }
  const passage=x=>x.b.type==='text'&&/^[A-E]\s*·\s*[^\n]+\n/.test(String(x.b.content?.text||''));
  const reading=/reading/i.test(stage);
  const home=screen.sharedPedagogy?.experts&&active?.id==='tab-3';
  const source=visible.filter(x=>reading?passage(x):['text','image','audio','video'].includes(x.b.type));
  if(reading&&!source.length&&!home)source.push(...visible.filter(x=>x.b.type==='text'));
  const sourceSet=new Set(source);
  const tasks=visible.filter(x=>!sourceSet.has(x));
  const section=(items,label,kind)=>'<section class="b2-focus-panel b2-focus-'+kind+'" aria-label="'+esc(label)+'" tabindex="0"><h2 class="b2-panel-title">'+esc(label)+'</h2>'+items.map(x=>x.html).join('')+'</section>';
  const headings=reading?['Read the source','Work with the text']:/speaking/i.test(stage)?['Language bank','Prepare your response']:['Task & language support','Your work'];
  if(home)return '<div class="b2-home-notes">'+visible.map(x=>x.html).join('')+'</div>';
  if(!source.length||!tasks.length)return null;
  return '<div class="b2-focus-grid">'+section(source,headings[0],'source')+section(tasks,headings[1],'task')+'</div>';
}
function applyB2U41VisualPolish(){
  const shell=root.querySelector('.studio-shell');
  if(!shell||!isB2U41())return;
  shell.classList.add('b2-u41-polish');
  shell.dataset.lessonSlide=String(selectedScreen+1);
  const canvas=shell.querySelector('.lesson-canvas');
  const active=comboStep(currentScreen());
  const nav=canvas?.querySelector('.combo-step-nav');
  if(nav&&active?.instruction&&!layoutEditMode){
    const note=document.createElement('p');note.className='b2-step-instruction';note.textContent=active.instruction;nav.after(note);
  }
  if(document.getElementById('b2-u41-visual-polish'))return;
  const style=document.createElement('style');
  style.id='b2-u41-visual-polish';
  style.textContent=`
.b2-u41-polish .lesson-canvas{--canvas-accent:#246b42;--canvas-text:#193e2b;--canvas-bg:#f7fbf7;border-color:#c9e0d0}
.b2-u41-polish .canvas-hero{background:#174b30;color:#fff;padding:clamp(15px,2vw,28px) clamp(18px,3vw,40px);border:0}
.b2-u41-polish .canvas-hero .canvas-kicker{color:#b8e5c6}
.b2-u41-polish .canvas-hero .canvas-title{color:#fff;line-height:1.12}
.b2-u41-polish .canvas-hero .canvas-instruction{color:#e8f7ed}
.b2-u41-polish .canvas-body{padding:clamp(12px,2vw,26px);background:#f7fbf7}
.b2-u41-polish .block{min-width:0;padding:8px;margin-bottom:8px}
.b2-u41-polish .activity-card{background:white;border:1px solid #cfe3d5;border-radius:12px;padding:clamp(10px,1.4vw,18px)}
.b2-u41-polish .activity-prompt{line-height:1.3;color:#193e2b}
.b2-u41-polish .studio-asset{margin:0}
.b2-u41-polish .studio-asset img{max-width:100%;max-height:46vh;object-fit:contain;border-radius:12px}
.b2-u41-polish .local-answer-box{min-width:0}
.b2-u41-polish .local-answer-box :is(input:not([type=checkbox]),select,textarea){max-width:100%;min-width:0}
.b2-u41-polish .local-preview-item{min-width:0}

.b2-u41-polish .studio-text-role{overflow-wrap:anywhere;line-height:1.45}
.b2-u41-polish .aud-reading-regions{gap:16px;min-width:0}
.b2-u41-polish .aud-reading-region{min-width:0;scrollbar-gutter:stable}
.b2-u41-polish .aud-compact-grid{gap:12px}
.b2-u41-polish .b2-step-instruction{margin:8px 0 14px;padding:10px 14px;border-left:4px solid #287c49;background:#e9f4ed;line-height:1.4}
.b2-u41-polish .b2-short-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
.b2-u41-polish .b2-short-grid .block[data-slot="passage"]{grid-column:1/-1}
.b2-u41-polish .b2-short-grid .block{margin:0;padding:3px}
.b2-u41-polish .b2-short-grid .activity-card{padding:12px}
.b2-u41-polish .b2-short-grid .activity-prompt{margin-bottom:7px}
.b2-u41-polish .b2-short-grid .interaction-row{margin-top:8px}
.b2-u41-polish .b2-short-reflect,.b2-u41-polish .b2-short-recall:has(.block[data-slot="passage"]){grid-template-columns:1fr}
.b2-u41-polish .b2-short-reflect textarea{width:100%;min-height:85px}
.b2-u41-polish .b2-photo-task{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.b2-u41-polish .b2-photo-source{display:grid;align-content:center;min-height:220px}
.b2-u41-polish .b2-photo-source .studio-asset img{width:100%;max-height:48vh}
.b2-u41-polish .picture-reveal-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.b2-u41-polish .picture-choice{min-width:0;padding:8px;border-radius:10px}
.b2-u41-polish .picture-choice img{width:100%;height:clamp(80px,15vh,160px);object-fit:contain}
.b2-u41-polish .picture-choice[aria-pressed="true"]{outline:3px solid #287c49;outline-offset:-3px;background:#e3f2e7}
@media(max-width:800px){.b2-u41-polish .b2-short-grid,.b2-u41-polish .b2-photo-task{grid-template-columns:1fr}.b2-u41-polish .picture-reveal-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.b2-u41-polish .b2-focus-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start;grid-column:1/-1}
.b2-u41-polish .b2-focus-panel{min-width:0;background:white;border:1px solid #cfe3d5;border-radius:14px;padding:12px;max-height:55vh;overflow:auto;scrollbar-gutter:stable}
.b2-u41-polish .b2-panel-title{font-size:1em;position:sticky;top:-12px;z-index:2;background:#edf6ef;color:#174b30;padding:10px;margin:-12px -12px 10px;border-bottom:1px solid #cfe3d5}
.b2-u41-polish .b2-focus-source .studio-text-role{font-size:var(--eleap-type-passage);line-height:var(--eleap-lh-passage)}
.b2-u41-polish .b2-focus-task textarea{width:100%;min-height:100px;resize:vertical}
.b2-u41-polish[data-lesson-slide="11"] .b2-focus-task textarea{min-height:170px}
.b2-u41-polish .b2-home-notes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.b2-u41-polish .b2-home-notes .block[data-slot="passage"]{grid-column:1/-1}
.b2-u41-polish .jigsaw-assignment-picker{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.b2-u41-polish .jigsaw-assignment-picker [aria-pressed="true"]{background:#174b30;color:white;border-color:#174b30}
.b2-u41-polish .local-preview-evidence,.b2-u41-polish .local-preview-why{padding:8px 12px;background:#f1f7f2;border-left:3px solid #80a88e;overflow-wrap:anywhere}
@media(max-width:800px){.b2-u41-polish .b2-focus-grid,.b2-u41-polish .b2-home-notes{grid-template-columns:1fr}.b2-u41-polish .b2-focus-panel{max-height:none}}
.b2-u41-polish[data-lesson-slide="1"] .layout-hero .canvas-body{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);align-items:center}
.b2-u41-polish[data-lesson-slide="1"] .block[data-slot="passage"]{container-type:inline-size}
.b2-u41-polish[data-lesson-slide="1"] .studio-text-role{font-weight:650;line-height:1.4}
.b2-u41-polish[data-lesson-slide="1"] .studio-text-role.role-body{font-size:clamp(16px,3.4cqw,26px)}
.b2-u41-polish[data-lesson-slide="1"] .studio-text-role.role-body::first-line{font-size:min(23px,3.15cqw);font-weight:750}
.b2-u41-polish[data-lesson-slide="2"] .cert-aim-card{border-color:#c5ddcd;border-top-color:#21643e;background:#fff}
.b2-u41-polish[data-lesson-slide="2"] .cert-aim-card li{line-height:1.35}
.b2-u41-polish[data-lesson-slide="2"] .cert-aim-card h2{color:#174b30}
.b2-u41-polish[data-lesson-slide="13"] .canvas-body{text-align:center}
.b2-u41-polish[data-lesson-slide="13"] .studio-asset img{max-height:38vh}
@media(max-width:800px){.b2-u41-polish[data-lesson-slide="1"] .layout-hero .canvas-body{display:block}}
`;
  document.head.append(style);
}
function wireCourseWorkspaces(){
  if(!canOpenStudio)return;
  const host=root.querySelector('[data-workspace-host]');if(!host)return;
  const panel=host.parentElement;panel.ontoggle=()=>{workspaceExpanded=panel.open;if(panel.open)load()};
  let started=false;
  function load(){if(started)return;started=true;host.textContent='Loading course map…';
    loadWorkspaceIndex().then(index=>{if(!host.isConnected)return;mountWorkspacePanel(host,index,{
      activeId:resolveCourseProfile(lesson)?.id,activeLesson:lesson.lessonNumber,selection:workspaceSelection,
      registry:{...E_LEAP_ACTIVITY_TYPES,...TEACHING_COMBOS,...METHOD_COMBOS,...FUNCTION_SLIDES},
      canCreate:id=>!source&&!qs.get('localReview')&&!qs.get('importFoundation')&&!lesson.resourceBank&&!lesson.screens?.some(s=>s.sourceReviewDraft)&&courseIsSelectable(id),
      onCreate:({id,lesson:chosen,skill})=>{
        if(chosen){try{chosen=index.lesson(id,chosen.key)}catch(e){return;}}
        startCourseDraft({id,chosen,skill});
      }
    })}).catch(e=>{started=false;if(host.isConnected)host.textContent='Course map unavailable. Close and reopen to retry.'});
  }if(panel.open)load();
}
function slideItem(s,i){return `<button class="slide-item ${i===selectedScreen?'active':''}" data-slide="${i}"><span class="slide-thumb">${i+1}</span><span class="slide-title"><b>${esc(s.title||'Untitled')}</b><small>${esc(s.stage||'Slide')}</small></span><span class="slide-more">⋮</span></button>`}
function renderPublishedCourse(){
 const screen=currentScreen();
 root.innerHTML=`<main class="studio-center"><div class="canvas-toolbar">
  <a class="studio-btn" href="../index.html">Back to Courses</a>
  <strong>${esc(lesson.lessonNumber)} · ${esc(lesson.title)}</strong>
  <button class="studio-btn" data-course-nav="-1" ${selectedScreen===0?'disabled':''}>Previous</button>
  <span>Slide ${selectedScreen+1}/${lesson.screens.length}</span>
  <button class="studio-btn" data-course-nav="1" ${selectedScreen===lesson.screens.length-1?'disabled':''}>Next</button>
  </div>${renderStudioControlDock(previewRole)}${renderCanvas(screen)}</main>`;
 root.querySelectorAll('[contenteditable]').forEach(field=>field.removeAttribute('contenteditable'));
 root.querySelectorAll('[data-open-library]').forEach(button=>button.remove());
 root.querySelectorAll('[data-course-nav]').forEach(button=>button.onclick=()=>{
  selectedScreen+=Number(button.dataset.courseNav);renderPublishedCourse();
 });
 root.querySelectorAll('[data-local-interaction]').forEach(host=>{
  const block=screen.blocks[Number(host.closest('[data-block]')?.dataset.block)];
  if(block&&interactiveSupported(block))wireInteractivePreview(host,block,previewRole);
 });
 root.querySelectorAll('[data-picture-reveal]').forEach(host=>wirePictureReveal(host,screen,previewRole));
 root.querySelectorAll('[data-combo-step]').forEach(button=>button.onclick=()=>{
  if(setComboStep(screen,button.dataset.comboStep))renderPublishedCourse();
 });
 wirePedagogy(root,screen,previewRole,renderPublishedCourse);
 wireStudioControlDock(root,previewRole);
 wireModelAnswers(root);
 fitPresentationContent(root,previewRole,lesson.decorTheme);
}
function renderCanvas(s){
 if(s.sourceReviewDraft&&['student','guest','presentation'].includes(previewRole))return '<div class="canvas-wrap"><section class="lesson-canvas"><p class="studio-no-content">This source activity is awaiting teacher review and is not available to learners.</p></section></div>';
 if(s.resourceStage)return renderResourceStage(s,lesson.resourceBank,previewRole);if(s.functionalDraft)return renderFunctionalSlide(s,previewRole);if(s.methodDraft)return renderMethodTemplateCanvas(s,previewRole,u6SourceByScreen.get(s.id)||null,u6AnswersByScreen.get(s.id+':'+(u6AccountByScreen.get(s.id)||'A'))||{},u6AccountByScreen.get(s.id)||'A',u6SourceErrors.get(s.id)||'');if(!s.certifiedTemplate&&s.templateId==='section-divider'){const pc=renderPartCover(s,previewRole);if(pc)return pc;}if(!s.certifiedTemplate&&s.templateId==='lesson-cover'){const cd=coverDataFromBlocks(s,lesson);if(cd)return renderCertifiedVisual({...s,certifiedTemplate:cd},previewRole,0,false,'');}if(s.certifiedTemplate)return renderCertifiedVisual(s,previewRole,certifiedQuestionIndex.get(s.id)||0,certifiedAnswers.has(s.id),certifiedResponses.get(s.id+':'+(certifiedQuestionIndex.get(s.id)||0))||'');const t=lesson.theme;return `<div class="canvas-wrap" style="${auditoriumVariables()};--canvas-font:${cssFont(t.fontFamily)};--canvas-title-size:${Number(t.titleSize)||36}px;--canvas-body-size:${Number(t.bodySize)||18}px;--canvas-text:${safeColor(t.textColor,'#173f38')};--canvas-accent:${safeColor(t.accentColor,'#0d7d6d')};--canvas-bg:${safeColor(t.backgroundColor,'#fff')}"><div class="preview-strip"><b>${cap(previewRole)} preview</b><span>${esc(t.preset)} · ${esc(t.fontFamily)}</span></div><section class="lesson-canvas ${previewRole==='presentation'?'auditorium-preview':''} layout-${esc(s.layout||'standard')} template-${esc(s.templateId||'custom')} variant-${esc(s.visualVariant||'default')} preview-${esc(previewRole)}"><header class="canvas-hero"><div class="canvas-kicker">${esc(s.stage||'')}</div><h1 class="canvas-title" contenteditable="${!['student','guest','presentation'].includes(previewRole)}" data-edit="screen-title">${esc(s.title||'')}</h1><p class="canvas-instruction" contenteditable="${!['student','guest','presentation'].includes(previewRole)}" data-edit="screen-instruction">${esc(s.instruction||'')}</p></header><div class="canvas-body">${renderComboSteps(s)}${renderPedagogy(s,previewRole)}${(isB2U41()&&!layoutEditMode?renderB2U41ActivityLayout(s):null)??(previewRole==='presentation'&&!s.sourceReviewDraft?renderReadingRegions(s,renderBlock,renderRoleReviewBlocks):renderRoleReviewBlocks(s))}${['student','guest','presentation'].includes(previewRole)&&!s.blocks.some(b=>(!b.comboStep||b.comboStep===comboStep(s)?.id)&&learnerBlockReady(b))?'<p class="studio-no-content">This activity is not yet available.</p>':''}${['student','guest','presentation'].includes(previewRole)?'':'<div class="add-block"><button class="studio-btn primary" data-open-library>+ Add content / activity</button></div>'}</div></section></div>`}
function renderRoleReviewBlocks(s){
 const pictures=activePictureGroup(s);
 if(pictures&&!s.sourceReviewDraft){const hidden=new Set(pictures.flatMap(p=>[p.modelId,p.imageId]));return s.blocks.map((b,i)=>hidden.has(b.id)?'':renderBlock(b,i)).join('')+renderPictureReveal(s,previewRole);}
 if(!s.sourceReviewDraft||s.sourceReviewDraft.jigsawGroupSize!==3)
  return s.blocks.map((b,i)=>renderBlock(b,i)).join('');
 // A/B/C selection exists only in Teacher/Admin review. This display
 // projection never grants real Student access or changes the source draft.
 const role=jigsawPreviewAccounts.get(s.id)||'A';
 const projected=projectJigsawRoleForReview(s,{role,step:comboStep(s)?.id});
 if(!projected.ok)return '<p class="studio-no-content">Source review is incomplete.</p>';
 const visible=new Set(projected.screen.blocks.map(b=>b.id));
 return s.blocks.map((b,i)=>visible.has(b.id)?renderBlock(b,i):'').join('');
}
function renderComboSteps(s){if(!s.combo?.steps?.length)return '';return `<nav class="combo-step-nav" aria-label="Learning steps">${s.combo.steps.map((step,i)=>`<button type="button" data-combo-step="${esc(step.id)}" class="combo-step-button ${comboStep(s)?.id===step.id?'active':''}" aria-current="${comboStep(s)?.id===step.id?'step':'false'}"><small>${i+1}</small>${esc(step.label)}</button>`).join('')}</nav>${s.sourceReviewDraft&&['assigned','expert'].includes(s.combo.activeStep)?'<div class="jigsaw-assignment-picker"><strong>Review Student A / B / C · not live learner access</strong> '+['A','B','C'].map(label=>'<button type="button" class="studio-btn" data-jigsaw-select="'+label+'" aria-pressed="'+(label===(jigsawPreviewAccounts.get(s.id)||'A')?'true':'false')+'">'+label+'</button>').join('')+'</div>':''}`}
/* Support text (language bank, model answer, headings) belongs with the task, never in the reading column. */
function slotForBlock(b){return ['image','video','audio'].includes(b.type)?'media':b.type==='vocabulary'?'word-list':b.type==='grammar-note'?'grammar':b.type==='text'?(['language-bank','model-answer','heading','instruction'].includes(b.content?.role)?'activity':'passage'):'activity'}
function renderBlock(b,i){if(!pedagogyVisible(currentScreen(),b,previewRole))return '';if(b.audience==='teacher'||b.audience==='internal')return '';if(b.jigsawAssignment&&['assigned','expert'].includes(comboStep(currentScreen())?.id)&&b.jigsawAssignment!==(jigsawPreviewAccounts.get(currentScreen().id)||'A'))return '';if(b.comboStep&&comboStep(currentScreen())?.id!==b.comboStep)return '';if(!learnerBlockReady(b)&&['student','guest','presentation'].includes(previewRole)&&!(previewRole==='presentation'&&['image','audio'].includes(b.type)))return '';return `<section class="block ${i===selectedBlock?'selected':''}" data-slot="${slotForBlock(b)}" data-block="${i}">${blockPreview(b)}</section>`}
function allowedMediaUrl(src){const s=String(src||'').trim();return (/^https:\/\/[^\s"'<>]+$/i.test(s)||/^(?:\/(?!\/)|\.\.?\/)[^\s"'<>]+$/.test(s))?s:''}
function blockPreview(b){
  const mediaSrc=allowedMediaUrl(b.content?.src)||documentMediaUrl(b.content?.assetId);
  const visibleLabels=!(['student','guest','presentation'].includes(previewRole));
  if(b.type==='text')return `<div class="studio-text-role role-${esc(b.content?.role||'body')}" contenteditable="${!['student','guest','presentation'].includes(previewRole)}" data-edit="block-text">${esc(b.content?.text||'')}</div>`;
  if(b.type==='image'&&['student','guest','presentation'].includes(previewRole)&&!b.content?.src&&!b.content?.assetId)return `<figure class="media-reserved media-reserved--image" aria-label="Photo to be added"><span class="media-reserved-tag">PHOTO</span><figcaption>${esc(b.content?.alt||b.content?.caption||'Photo to be added')}</figcaption></figure>`;
  if(b.type==='image'&&mediaSrc)return `<div class="block-label" ${visibleLabels?'':'hidden'}>Image</div><figure class="studio-asset"><img loading="lazy" src="${esc(mediaSrc)}" alt="${esc(neutralPhoto(currentScreen(),b)?'Selected animal photograph':b.content?.alt||'')}"/><figcaption>${esc(neutralPhoto(currentScreen(),b)?'':b.content?.caption||'')}</figcaption></figure>`;
  if(b.type==='image')return `<div class="block-label" ${visibleLabels?'':'hidden'}>Image</div><div class="media-placeholder"><div><strong>▧ ${esc(b.content?.caption||'Image')}</strong>${b.content?.src?esc(b.content.src):(b.content?.assetId?`Asset: ${esc(b.content.assetId)}`:'Choose an image from Media Library or paste a media path.')}</div></div>`;
  if(b.type==='audio'&&['student','guest','presentation'].includes(previewRole)&&!b.content?.src&&!b.content?.assetId)return `<div class="media-reserved media-reserved--audio" aria-label="Audio to be attached"><span class="media-reserved-play">▶</span><span>${esc(b.content?.label||'Listen')}${b.sourceTrack?' · Track '+esc(String(b.sourceTrack)):''}<small>audio file to be attached</small></span></div>`;
  if(b.type==='audio'&&mediaSrc)return `<div class="block-label" ${visibleLabels?'':'hidden'}>Audio</div><audio controls preload="none" src="${esc(mediaSrc)}"></audio>`;
  if(b.type==='audio')return `<div class="block-label" ${visibleLabels?'':'hidden'}>Audio</div><div class="media-placeholder"><div><strong>♪ ${esc(b.content?.label||'Audio')}</strong>${b.content?.src?esc(b.content.src):(b.content?.assetId?`Asset: ${esc(b.content.assetId)}`:'Add audio source')}</div></div>`;
  if(b.type==='video'&&['student','guest','presentation'].includes(previewRole)&&!b.content?.src&&!b.content?.assetId)return '<div class="media-placeholder">Video unavailable</div>';
  if(b.type==='video'&&mediaSrc)return `<div class="block-label" ${visibleLabels?'':'hidden'}>Video</div><video controls preload="none" src="${esc(mediaSrc)}"></video>`;
  if(b.type==='video')return `<div class="block-label" ${visibleLabels?'':'hidden'}>Video</div><div class="media-placeholder"><div><strong>▶ ${esc(b.content?.label||'Video')}</strong>${b.content?.src?esc(b.content.src):(b.content?.assetId?`Asset: ${esc(b.content.assetId)}`:'Add video source')}</div></div>`;
  if(b.type==='vocabulary')return `<div class="block-label" ${visibleLabels?'':'hidden'}>Vocabulary</div><div class="activity-card">${(b.content?.items||[]).map(x=>`<p><b>${esc(x.word)}</b> — ${esc(x.meaning)} <small>${esc(x.example||'')}</small></p>`).join('')}</div>`;
  if(b.type==='grammar-note')return `<div class="block-label" ${visibleLabels?'':'hidden'}>Grammar note</div><div class="activity-card"><h3>${esc(b.content?.rule||'Rule')}</h3><p><b>${esc(b.content?.form||'')}</b></p>${(b.content?.examples||[]).map(x=>`<p>${esc(x)}</p>`).join('')}</div>`;
  const a=b.activity||{};return `<div class="block-label" ${visibleLabels?'':'hidden'}>${esc(typeLabel(b.type))}</div><div class="activity-card"><div class="activity-prompt">${esc(a.prompt||'')}</div>${!currentScreen().sourceReviewDraft&&interactiveSupported(b)?`${['listening','video-question'].includes(b.type)&&allowedMediaUrl(a.media?.src)?(b.type==='listening'?`<audio controls preload="none" src="${esc(allowedMediaUrl(a.media.src))}"></audio>`:`<video controls preload="none" src="${esc(allowedMediaUrl(a.media.src))}"></video>`):''}${renderInteractivePreview(b,previewRole)}`:activityDemo(b.type,a)}${visibleLabels&&(currentScreen().sourceReviewDraft||!interactiveSupported(b))?`<div class="interaction-row">${controlChips(b.type,a).map(x=>`<span class="${x.on?'on':''}">${esc(x.label)}</span>`).join('')}</div>`:''}</div>`;
}
function activityDemo(type,a){
  if(['mcq','multi-select','true-false','poll','listening','video-question'].includes(type))return `${['listening','video-question'].includes(type)&&allowedMediaUrl(a.media?.src)?(type==='listening'?`<audio controls preload="none" src="${esc(allowedMediaUrl(a.media.src))}"></audio>`:`<video controls preload="none" src="${esc(allowedMediaUrl(a.media.src))}"></video>`):''}<div class="option-list">${(a.options||[]).map(o=>`<div class="option-demo"><i>${esc(o.id||'')}</i><span>${esc(o.label||'')}</span></div>`).join('')}</div>`;
  if(type==='fill')return (a.items||[]).map(x=>{
    const e=a.evidenceByItem?.[x.id],authorised=['teacher','admin','presentation'].includes(previewRole);
    return `<div class="evidence-question"><div class="option-demo">${esc(x.prompt||'')} <b>[ answer ]</b></div>${e&&authorised?`<div class="evidence-actions"><button type="button" class="studio-btn" data-evidence-quote="${esc(e.quote)}">Evidence</button><button type="button" class="studio-btn" data-evidence-why="${esc(e.why)}">Why?</button></div>`:''}</div>`;
   }).join('')+`<div class="studio-evidence-note" aria-live="polite" hidden></div>`;
  if(type==='matching')return '<div class="option-list">'+(a.pairs||[]).map(x=>{
    const e=a.evidenceByItem?.[x.id],authorised=['teacher','admin','presentation'].includes(previewRole);
    return '<div class="evidence-question"><div class="option-demo"><b>'+esc(x.left)+'</b><span>↔ '+(authorised?esc(x.right):'?')+'</span></div>'+
      (e&&authorised?'<div class="evidence-actions"><button type="button" class="studio-btn" data-evidence-quote="'+esc(e.quote)+'">Evidence</button><button type="button" class="studio-btn" data-evidence-why="'+esc(e.why)+'">Why?</button></div>':'')+'</div>';
   }).join('')+'</div><div class="studio-evidence-note" aria-live="polite" hidden></div>';
  if(type==='ordering')return `<div class="option-list">${(a.items||[]).map((x,i)=>`<div class="option-demo"><i>${i+1}</i>${esc(x.text)}</div>`).join('')}</div>`;
  if(type==='categorising')return `<div class="option-list">${(a.categories||[]).map(c=>`<div class="option-demo"><b>${esc(c)}</b></div>`).join('')}</div>`;
  if(['writing','discussion'].includes(type))return `<div class="media-placeholder">${esc(a.placeholder||'Type response…')}</div>`;
  if(type==='speaking-record')return `<div class="media-placeholder"><div><strong>● Record response</strong>Maximum ${Number(a.maxSeconds)||120} seconds</div></div>`;
  if(['click-reveal','flashcards'].includes(type))return `<div class="option-list">${(a.items||[]).map(x=>`<div class="option-demo"><b>${esc(x.question||'')}</b><span>→ ${previewRole==='student'?'Hidden until allowed':esc(x.answer||'')}</span></div>`).join('')}</div>`;
  return `<div class="media-placeholder">Activity preview</div>`;
}
function controlChips(type,a){const objective=['mcq','multi-select','true-false','fill','matching','ordering','categorising','listening','video-question'].includes(type);const productive=['writing','discussion','speaking-record'].includes(type);const role=previewRole==='presentation'?'teacher':previewRole;const model=controlModelForRole({role,presentation:previewRole==='presentation',capabilities:{check:objective,reset:true,reveal:objective||Boolean(a?.modelAnswer||a?.answerKey),submit:objective||productive,score:objective}});return model.map(c=>({label:c.label,on:c.enabled}));}
function renderCertifiedGatePanel(screen){
 const data=screen.certifiedTemplate;if(!data)return '';
 const items=evaluateCertifiedGates(screen);
 const outcome=certifiedGroupStatus(screen);
 return '<section class="property-section cert-qa-panel"><h3>Template QA · '+esc(outcome)+'</h3>'+
 items.map(item=>'<div class="cert-qa-item"><strong>'+esc(item.label)+'</strong><span class="cert-qa-status '+esc(item.status)+'">'+esc(item.status)+'</span><p>'+esc(item.note)+'</p></div>').join('')+
 (!projectionReviewValid(data)&&canOpenStudio?'<button type="button" class="studio-btn" data-certify-review-projection>Record projection review</button><p class="helper">After checking this slide at 1920×1080 and 1366×768: no clipping, readable text, all six aims visible. Any later edit clears this record.</p>':'')+
 '</section>';
}
function renderCertifiedProperties(){const s=currentScreen();if(s.certifiedTemplate){
 const isU5= s.certifiedTemplate.family==='cover'&&/^u5\.1$/i.test(String(lesson.lessonNumber||'').trim())&&/objective\s*pet\s*b1/i.test(String(lesson.courseLabel||''));
 const curated=isU5?'<section class="property-section"><h3>Recommended bright photos · U5.1</h3><p class="helper">Choose a brighter real photograph. Colourful airport travellers (Pexels free-to-use) or yellow tram + green bus (WordPress CC0).</p><div class="studio-photo-options"><button type="button" class="studio-btn primary" data-u51-photo-choice="airport">Use colourful airport photo</button><button type="button" class="studio-btn" data-u51-photo-choice="tram">Use yellow tram + green bus</button><button type="button" class="studio-btn" data-u51-cover-image>Use original airport photo</button></div><p class="helper">Replaces only this Cover photo. Text, other slides and answer keys remain untouched.</p></section>':'';
 return curated+renderCertifiedEditor(s)+renderCertifiedGatePanel(s);
}const styleList=s.templateId==='lesson-cover'?COVER_STYLES:s.templateId==='section-divider'?PART_COVER_STYLES:null;const stylePicker=styleList?'<section class="property-section"><h3>Cover style</h3><p class="helper">Pick the layout that suits the photo. Only the look changes, not the content.</p><div class="studio-photo-options">'+styleList.map(x=>'<button type="button" class="studio-btn '+((s.coverStyle||styleList[0].id)===x.id?'primary':'')+'" data-cover-style="'+x.id+'" title="'+x.hint+'">'+x.label+'</button>').join('')+'</div></section>':'';const family=({'lesson-cover':'cover','lesson-aims':'aims','lead-in':'opener'})[s.templateId];return stylePicker+(family?'<section class="property-section"><h3>Certified template</h3><button class="studio-btn primary" data-certify-current="'+family+'">Convert slide to certified '+family+' template</button><p class="helper">Existing source blocks are preserved. Complete the fixed template slots before publishing.</p></section>':'');}
function renderSourceAiWorkbenchProperties(){
 const screen=currentScreen(),steps=screen.combo?.steps||[];
 const active=comboStep(screen),pending=pendingInstructionReview?.screenId===screen.id?pendingInstructionReview:null;
 const canUndo=previousInstructionUndo?.screenId===screen.id;
 return '<section class="property-section" data-source-workbench><h3>Teaching Method Review · M2</h3>'+
  '<p class="helper">Select a class size and activity time to check whether Jigsaw fits this source. Deterministic rule check — no AI model call.</p>'+
  '<label style="display:inline-block;margin-right:10px">Learners <input data-workbench-learners type="number" min="1" max="120" value="6" style="width:75px"></label>'+
  '<label>Minutes <input data-workbench-minutes type="number" min="5" max="120" value="30" style="width:75px"></label>'+
  '<p><button type="button" class="studio-btn" data-workbench-method>Evaluate method</button></p>'+
  '<h3>Instruction Assistant Review · M4</h3>'+
  '<p class="helper">Manual proposal test. Choose ONE step, preview the change and explicitly approve. Source text, questions and answers are not edited.</p>'+
  '<label>Step <select data-workbench-step>'+steps.map(st=>'<option value="'+esc(st.id)+'" '+(st.id===active?.id?'selected':'')+'>'+esc(st.label)+'</option>').join('')+'</select></label>'+
  '<label style="display:block;margin-top:8px">Proposed instruction <textarea data-workbench-instruction rows="4" style="width:100%" maxlength="2000" placeholder="Write a clearer instruction for the selected step."></textarea></label>'+
  '<p><button type="button" class="studio-btn" data-workbench-preview>Preview change</button></p>'+
  (pending?'<div class="quality-item warn"><b>Before:</b> '+esc(pending.before)+'<p><b>After:</b> '+esc(pending.after)+'</p>'+
   '<button type="button" class="studio-btn primary" data-workbench-approve>Approve change</button> '+
   '<button type="button" class="studio-btn" data-workbench-reject>Reject</button></div>':'')+
  (canUndo?'<p><button type="button" class="studio-btn" data-workbench-undo>Undo last approved change</button></p>':'')+
  (workbenchStatus?'<p role="status">'+esc(workbenchStatus)+'</p>':'')+
  '<p class="helper">Review draft only. No provider API, server approval, submission or publication.</p></section>';
}
function renderSourceNativeReviewProperties(){
 const screen=currentScreen();
 const blocks=(screen.blocks||[]).filter(b=>b.type==='discussion'&&['answer','complete'].includes(b.comboStep));
 if(!blocks.length)return '';
 return '<section class="property-section"><h3>Original textbook tasks · Shared activity test</h3>'+
  '<p class="helper">Review both tasks independently using the existing E-LEAP response component. No verified answer, Score, Submit, server save or publication is available.</p>'+
  blocks.map((b,i)=>'<div class="studio-native-review-item"><h4>Reading task '+(i+1)+'</h4><div data-source-native-review="'+i+'"></div></div>').join('')+'</section>';
}
function renderProperties(){if(currentScreen().sourceReviewDraft)return lessonProps()+slideProps()+blockProps()+renderSourceAiWorkbenchProperties()+renderSourceNativeReviewProperties();if(currentScreen().resourceStage)return lessonProps()+renderResourceProperties(currentScreen(),lesson.resourceBank);return currentScreen().functionalDraft?`${lessonProps()}${slideProps()}${renderFunctionalSlideProps(currentScreen())}`:currentScreen().methodDraft?`${lessonProps()}${renderMethodTemplateProperties(currentScreen())}`:`${lessonProps()}${slideProps()}${renderCertifiedProperties()}${currentScreen().certifiedTemplate?'':renderContentMapper()+blockProps()}`}
function renderContentMapper(){
  const s=currentScreen(),schema=CONTENT_SLOT_SCHEMAS[s.templateId];if(!schema)return '';
  const existing=readTemplateSlots(s);
  const fields=Object.entries(schema.slots).map(([key,slot])=>{
    const v=esc(existing[key]||'');
    return `<div class="studio-field"><label>${esc(slot.label)}</label>${['textarea','rows'].includes(slot.kind)?`<textarea data-map-key="${esc(key)}" maxlength="${slot.max}">${v}</textarea>`:`<input type="text" data-map-key="${esc(key)}" maxlength="${slot.max}" value="${v}">`}</div>`;
  }).join('');
  return `<section class="property-section studio-mapper"><h3>Fill template · ${esc(schema.label)}</h3>${fields}<button class="studio-btn primary" type="button" data-apply-mapping>Apply to slide</button><p class="helper">Teacher notes are edited separately and never inserted into learner content.</p></section>`;
}
function lessonProps(){
 const t=lesson.theme,active=resolveCourseProfile(lesson);
 const buttons=COURSE_PROFILES.filter(p=>p.kind==='coursebook'&&p.progression!=='shell-tree').map(p=>
  `<button type="button" class="studio-btn studio-course-choice ${active?.id===p.id?'primary':''}" data-select-course="${esc(p.id)}" ${p.availability==='planned'?'disabled aria-disabled="true" title="Course profile reserved for future textbook"':''}>${esc(p.label)}${p.availability==='planned'?'<small>Coming soon</small>':'<small>New separate draft</small>'}</button>`).join('');
 const skillButtons=COURSE_PROFILES.filter(p=>p.kind==='skills').map(p=>`<button type="button" class="studio-btn studio-course-choice ${active?.id===p.id?'primary':''}" data-select-course="${esc(p.id)}"> ${esc(p.label)}<small>New separate draft</small></button>`).join('');
 // ESP, Advanced Skills and Skills Lab lessons are bound to a Courses lesson shell: start there.
 const treeLinks=COURSE_PROFILES.filter(p=>p.progression==='shell-tree'&&p.availability==='active').map(p=>`<a class="studio-btn studio-course-choice ${active?.id===p.id?'primary':''}" href="../index.html" title="Open Courses → ${esc(p.label)} → lesson → Author in Studio">${esc(p.label)}<small>Start from its Courses lesson</small></a>`).join('');
 const tags=lesson.skillTags||{},secondary=tags.secondary||[];
 const tagFields=`<div class="studio-field"><label for="skill-primary">Primary skill (filter only)</label><select id="skill-primary" data-skill-primary><option value="">—</option>${SKILL_TAGS.map(k=>`<option value="${k}" ${tags.primary===k?'selected':''}>${k}</option>`).join('')}</select></div><fieldset class="studio-field" data-skill-secondary><legend>Secondary skills (up to 3)</legend>${SKILL_TAGS.map(k=>`<label><input type="checkbox" value="${k}" ${secondary.includes(k)?'checked':''} ${tags.primary===k?'disabled':''}> ${k}</label>`).join(' ')}</fieldset><p class="helper">Skill tags filter lessons; they never change where the lesson is published.</p>`;
 const skillPath=active?.kind==='skills'?`<div class="studio-field"><label for="advanced-skill-path">Advanced Skills branch</label><select id="advanced-skill-path" data-skill-path><option value="">Select a skill</option>${ADVANCED_SKILL_PATHS.map(p=>`<option value="${esc(p.id)}" ${lesson.advancedSkillId===p.id?'selected':''}>${esc(p.label)}</option>`).join('')}</select></div>`:'';
 return `<section class="property-section"><h3>Lesson</h3>
 <div class="studio-course-selector"><b>Textbook Library · Start a new lesson</b><div class="studio-course-options">${buttons}</div></div>
 <div class="studio-course-selector studio-skills-selector"><b>Specialised Skills</b><div class="studio-course-options">${skillButtons}</div></div>
 <div class="studio-course-selector studio-tree-selector"><b>ESP · Advanced Skills · Skills Lab</b><div class="studio-course-options">${treeLinks}</div></div>
 <div class="token-note">Each choice creates a separate draft after confirmation. Your current lesson is never renamed or replaced.</div>
 <div class="studio-field"><label>Current library</label><input value="${esc(active?.label||lesson.courseLabel||'Unmapped legacy course')}" readonly aria-readonly="true"></div>
 ${skillPath}
 ${tagFields}
 <div class="studio-course-selector studio-chatgpt-bridge" aria-label="ChatGPT-assisted authoring">
  <b>ChatGPT-Assisted Authoring</b>
  <p class="helper">Use the ChatGPT subscription you already have. No paid API connection: copy a review request, work with ChatGPT, then import its JSON reply.</p>
  <label><input type="checkbox" data-chatgpt-source ${chatgptIncludeSource?'checked':''}> Include extracted PDF text in ChatGPT request (only if permitted)</label>
  <div class="studio-course-options">
   <button type="button" class="studio-btn" data-chatgpt-send>Send to AI Review · Copy</button>
   <button type="button" class="studio-btn" data-chatgpt-download>Download review JSON</button>
  <label>Complete lesson brief<textarea data-native-brief rows="3" placeholder="Scope, sections and teaching requirements">${esc(nativeBrief)}</textarea></label>
  <label>PDF page range<input data-native-range value="${esc(nativeRange)}" placeholder="47-51"></label>
  <label>Lesson duration (minutes)<input data-native-duration type="number" min="1" max="720" value="${esc(nativeDuration)}"></label>
  <label>Number of covers<input data-native-covers type="number" min="1" max="12" value="${esc(nativeCovers)}"></label>
  <button type="button" class="studio-btn primary" data-native-request>Download complete lesson request</button>
  </div>
  <label>Import AI Lesson · Paste ChatGPT response JSON
   <textarea data-chatgpt-response rows="4" placeholder="Paste the complete JSON object returned by ChatGPT…">${esc(chatgptResponseText)}</textarea>
  </label>
  <div class="studio-course-options">
   <button type="button" class="studio-btn primary" data-chatgpt-import>Import AI Lesson</button>
   <label class="studio-btn" style="cursor:pointer">Import complete lesson package<input type="file" data-native-lesson-file accept=".json,application/json" style="display:none"></label>
   <label class="studio-btn" style="cursor:pointer" title="A full Studio lesson file (all slides, steps and activities) for the lesson this draft is bound to">Import Studio lesson file<input type="file" data-studio-lesson-file accept=".json,application/json" style="display:none"></label>
   <label class="studio-btn" style="cursor:pointer">Choose response JSON<input type="file" data-chatgpt-file accept=".json,application/json" style="display:none"></label>
  </div>
  ${lesson.assistedAuthoring?.reviews?`<div class="token-note">
   <b>Revision ${Number(lesson.assistedAuthoring.revision)||0} · ${esc(lesson.assistedAuthoring.status||'Teacher review required')}</b>
   ${['academic','visual','critical'].map(role=>{
     const r=lesson.assistedAuthoring.reviews[role]||{};
     return `<p class="helper"><b>${role.toUpperCase()}</b> · ${esc((r.findings||[]).join('; ').slice(0,1200))} ${r.issues?.length?'<b>Issues:</b> '+esc(r.issues.join('; ').slice(0,1200)):''}</p>`;
   }).join('')}
   <p class="helper">Missing media: ${esc((lesson.assistedAuthoring.reviews.critical?.missingMedia||[]).join('; ').slice(0,1200))||'None recorded; verification still required'}</p>
  </div>
  <label><input type="checkbox" data-chatgpt-approve-source ${chatgptApprovalChecks.source?'checked':''}> I verified the original textbook and all source references</label>
  <label><input type="checkbox" data-chatgpt-approve-media ${chatgptApprovalChecks.media?'checked':''}> I checked all images, audio and missing media</label>
  <label><input type="checkbox" data-chatgpt-approve-activities ${chatgptApprovalChecks.activities?'checked':''}> I checked exercises, role controls and learner instructions</label>
  <label>Teacher review notes <textarea rows="2" data-chatgpt-note placeholder="Specific corrections and observations…">${esc(chatgptApprovalNote)}</textarea></label>
  <div class="studio-course-options">
   <button type="button" class="studio-btn" data-chatgpt-approve>Approve for Preview only</button>
   <button type="button" class="studio-btn" data-chatgpt-revert ${!lesson.assistedAuthoring.history?.length?'disabled':''}>Restore previous revision</button>
  </div>
  `:''}
  <p class="helper" role="status">${esc(chatgptMessage)}</p>
 </div>
 <div class="studio-course-selector studio-pdf-ai" role="group" aria-label="PDF to AI Lesson Builder">
  <b>PDF → AI Lesson Builder</b>
  <p class="helper">Select pages for ONE lesson (maximum 12). Text is extracted locally; scanned pages may need OCR. No automatic publication.</p>
  <label>Textbook PDF <input type="file" accept=".pdf,application/pdf" data-pdf-ai-file></label>
  <p class="helper">${pdfAiFile?esc(pdfAiFile.name):'No PDF selected'}</p>
  <div class="field-row"><label>From page <input type="number" min="1" value="${pdfAiStart}" data-pdf-ai-start></label>
  <label>To page <input type="number" min="1" value="${pdfAiEnd}" data-pdf-ai-end></label></div>
  <label>Separate reading passages expected (0 = not specified) <input type="number" min="0" max="6" data-pdf-ai-passages value="${pdfAiExpectedPassages}"></label>
  <button class="studio-btn" type="button" data-pdf-ai-extract ${pdfAiBusy?'disabled':''}>1 · Extract & check PDF</button>
  ${pdfAiExtracted?`<p class="helper">${pdfAiExtracted.pages.length} pages · ${pdfAiExtracted.pages.reduce((n,p)=>n+p.text.length,0)} characters. ${esc(pdfAiExtracted.warnings.join(' '))}</p>`:''}
  ${pdfAiSourceGate&&!pdfAiSourceGate.ok?`<p class="helper" role="alert">SOURCE INCOMPLETE: ${esc(pdfAiSourceGate.errors.join('; '))}</p>`:''}
  <label><input type="checkbox" data-pdf-ai-rights ${pdfAiRights?'checked':''}> I have permission to use this learning material.</label>
  <label><input type="checkbox" data-pdf-ai-consent ${pdfAiConsent?'checked':''}> I agree to send extracted page text to the configured AI service.</label>
  <p class="helper">AI connection: ${pdfAiCapability?.configured?'Configured':esc(pdfAiCapability?.reason||'Checking...')}</p>
  <button class="studio-btn primary" type="button" data-pdf-ai-generate ${pdfAiBusy||!pdfAiExtracted||pdfAiSourceGate?.ok!==true||pdfAiCapability?.configured!==true?'disabled':''}>2 · Generate three-AI lesson draft</button>
  <div class="studio-course-selector"><b>Batch · multiple lessons from one PDF</b>
  <label>Lesson page ranges (e.g. 1-4; 5-8) <input type="text" data-pdf-ai-batch-ranges value="${esc(pdfAiBatchRanges)}" placeholder="1-4; 5-8"></label>
  <button class="studio-btn" type="button" data-pdf-ai-batch-plan>Plan batch · maximum 3 lessons</button>
  ${pdfAiBatchPlan?.ok?`<p class="helper">${pdfAiBatchPlan.jobs.map(j=>`Lesson ${j.index}: PDF pages ${j.startPage}–${j.endPage}`).join(' · ')}. Each output is saved as a separate local review draft.</p>`:''}
  <button class="studio-btn primary" type="button" data-pdf-ai-batch-run ${pdfAiBusy||!pdfAiBatchPlan?.ok||pdfAiCapability?.configured!==true?'disabled':''}>Generate approved batch</button>
  <p class="helper" role="status">${esc(pdfAiBatchMessage)}</p></div>
  <p class="helper" role="status">${esc(pdfAiMessage)}</p>
  ${lesson.pdfAiReview?`<div class="token-note">AI-generated draft requires textbook verification and teacher approval. Issues: ${esc([...(lesson.pdfAiReview.issues||[]),...(lesson.pdfAiReview.missingMedia||[])].join('; ')||'No reviewer issues recorded; source and media checks remain mandatory.')}</div>`:''}
 </div>
 <div class="studio-course-selector"><b>Teaching method recommendations</b>
 <label>Lesson focus <select data-adaptive-focus>${['Reading','Listening','Speaking','Writing','Grammar','Vocabulary'].map(k=>`<option value="${k}" ${adaptiveFocus===k?'selected':''}>${k}</option>`).join('')}</select></label>
 <label>Task type <select data-adaptive-kind>${[['','General'],['facts','Find facts'],['inference','Inference'],['sections','Independent reading sections'],['sequence','Sequence events'],['roles','Role-play'],['gap','Information gap'],['genre','Genre writing'],['discovery','Discover rules']].map(([k,v])=>`<option value="${k}" ${adaptivePlan?.taskKind===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>Minutes <input type="number" min="1" max="180" data-adaptive-minutes value="${adaptivePlan?.minutes??''}"></label><label>Learners <input type="number" min="1" max="200" data-adaptive-learners value="${adaptivePlan?.learnerCount??''}"></label>
 <button class="studio-btn" type="button" data-adaptive-plan>Recommend activities</button>
 ${adaptivePlan?.profileId===lesson.courseProfileId&&adaptivePlan?.lessonId===lesson.id&&adaptivePlan?.focus===adaptiveFocus?`<div class="helper">${adaptivePlan.suggestions.map(x=>`<p><b>${esc(x.label)}</b> · ${esc(x.steps.map(s=>s.label).join(' → '))}<br>${esc(x.blockers.join(' · ')||'Review required')}</p>`).join('')}</div>`:''}
 </div>
 ${active?.preferredMethods?.length?`<div class="helper">Methods to consider (subject to textbook analysis): ${esc(active.preferredMethods.join(' · '))}</div>`:''}
 ${field('Lesson title','lesson.title',lesson.title)}
 <div class="studio-field"><label>Course (managed by Course Profile)</label><input value="${esc(lesson.courseLabel||'')}" readonly aria-readonly="true"></div>
 ${(lesson.courseLessonKey?`<div class="studio-field"><label>Lesson no.</label><input value="${esc(lesson.lessonNumber||'')}" readonly title="Bound to ${esc(lesson.courseLessonKey)}. Start a new draft from the course map to change destination."></div>`:field('Lesson no.','lesson.lessonNumber',lesson.lessonNumber||''))}</section><section class="property-section"><h3>Theme & typography</h3>${select('Theme preset','theme.preset',t.preset,Object.keys(THEMES))}${select('Font','theme.fontFamily',t.fontFamily,E_LEAP_ALLOWED_FONTS)}${select('Use as','lesson.deliveryPolicy',lesson.deliveryPolicy?.id||'practice',Object.keys(E_LEAP_DELIVERY_POLICIES))}<div class="field-row">${numField('Title size','theme.titleSize',t.titleSize,28,52)}${numField('Body size','theme.bodySize',t.bodySize,14,26)}</div><div class="field-row">${colorField('Text','theme.textColor',t.textColor)}${colorField('Accent','theme.accentColor',t.accentColor)}</div>${colorField('Background','theme.backgroundColor',t.backgroundColor)}<div class="token-note">Default styling is inherited by every slide. Use overrides only when necessary so lessons stay consistent.</div></section>`}
function slideProps(){const s=currentScreen();return `<section class="property-section"><h3>Current slide</h3>${select('Teaching phase','screen.learningPhase',phaseForScreen(s),LEARNING_ARC.map(p=>p.id))}${field('Stage','screen.stage',s.stage||'')}${field('Title','screen.title',s.title||'')}${area(s.combo?'Instruction for current step':'Instruction for learners','screen.instruction',s.instruction||'')}${area('Teacher notes (not shown to learners)','screen.teacherNotes',s.teacherNotes||'')}${variantOptions(s.templateId)?select('Visual design','screen.visualVariant',s.visualVariant||Object.keys(variantOptions(s.templateId))[0],Object.keys(variantOptions(s.templateId))):select('Layout','screen.layout',s.layout||'standard',E_LEAP_LAYOUT_IDS)}<div class="studio-inline-actions"><button class="studio-btn" data-slide-up ${selectedScreen===0?'disabled':''}>↑</button><button class="studio-btn" data-slide-down ${selectedScreen===lesson.screens.length-1?'disabled':''}>↓</button><button class="studio-btn" data-duplicate-slide>Duplicate</button><button class="studio-btn danger" data-delete-slide ${lesson.screens.length===1?'disabled':''}>Delete</button></div></section>`}
function blockProps(){const b=currentBlock();if(!b)return '';const active=activeComboBlocks(currentScreen());let body=`<section class="property-section"><h3>Selected block</h3>${currentScreen().sourceReviewDraft?'':`<label>Content block <select data-edit-block>${currentScreen().blocks.map((x,i)=>active.includes(x)?`<option value="${i}" ${i===selectedBlock?'selected':''}>${i+1}. ${esc(typeLabel(x.type))} · ${esc(String(x.activity?.prompt||x.content?.caption||x.content?.text||'').slice(0,70))}</option>`:'').join('')}</select></label>`}<div class="helper">${esc(typeLabel(b.type))}</div>`;
  if(b.type==='text')body+=area('Text','block.content.text',b.content?.text||'')+select('Text role','block.content.role',b.content?.role||'body',['institution','faculty','eyebrow','display','h1','h2','instruction','body','answer','caption']);
  else if(b.type==='image')body+=field('Media Asset ID','block.content.assetId',b.content?.assetId||'')+field('Media path / URL','block.content.src',b.content?.src||'')+field('Alt text','block.content.alt',b.content?.alt||'')+field('Caption','block.content.caption',b.content?.caption||'')+select('Fit','block.content.fit',b.content?.fit||'contain',['contain','cover']);
  else if(b.type==='audio')body+=field('Media Asset ID','block.content.assetId',b.content?.assetId||'')+field('Audio path / URL','block.content.src',b.content?.src||'')+field('Label','block.content.label',b.content?.label||'')+area('Transcript (optional)','block.content.transcript',b.content?.transcript||'');
  else if(b.type==='video')body+=field('Media Asset ID','block.content.assetId',b.content?.assetId||'')+field('Video path / URL','block.content.src',b.content?.src||'')+field('Label','block.content.label',b.content?.label||'')+field('Poster path (optional)','block.content.poster',b.content?.poster||'')+field('Caption','block.content.caption',b.content?.caption||'');
  else if(b.type==='vocabulary')body+=area('Items: word | meaning | example','block.vocabulary', (b.content?.items||[]).map(x=>`${x.word} | ${x.meaning} | ${x.example||''}`).join('\n'));
  else if(b.type==='grammar-note')body+=field('Rule','block.content.rule',b.content?.rule||'')+field('Form','block.content.form',b.content?.form||'')+area('Examples (one per line)','block.grammarExamples',(b.content?.examples||[]).join('\n'));
  else body+=activityProps(b);
  body+=`<div class="studio-block-actions"><button class="studio-btn" data-block-up ${selectedBlock===0?'disabled':''}>↑</button><button class="studio-btn" data-block-down ${selectedBlock===currentScreen().blocks.length-1?'disabled':''}>↓</button><button class="studio-btn" data-duplicate-block>Duplicate</button><button class="studio-btn danger" data-delete-block ${currentScreen().blocks.length===1?'disabled':''}>Delete</button></div></section>`;return body;}
function activityProps(b){const a=b.activity||{};let out=numField('Points','activity.points',a.points||1,0,100);
  if(hasObjectiveEditor(b)&&!currentScreen().sourceReviewDraft&&(lesson.assistedAuthoring||a.evidenceByItem))out+=renderObjectiveEditor(b);else{out+=area('Prompt','activity.prompt',a.prompt||'');
  if(['mcq','multi-select','true-false','poll','listening','video-question'].includes(b.type))out+=area('Options: ID | Label','activity.options',(a.options||[]).map(o=>`${o.id} | ${o.label}`).join('\n'))+(b.type!=='poll'?field('Correct answer IDs','activity.answerKey',(a.answerKey||[]).join(', ')):'');
  if(b.type==='fill')out+=area('Items: prompt | accepted answer(s separated by ;)','activity.fillItems',(a.items||[]).map(x=>`${x.prompt} | ${(x.answers||[]).join('; ')}`).join('\n'));
  if(b.type==='matching')out+=area('Pairs: left | right','activity.pairs',(a.pairs||[]).map(x=>`${x.left} | ${x.right}`).join('\n'));
  if(b.type==='ordering')out+=area('Correct order (one item per line)','activity.orderItems',(a.items||[]).map(x=>x.text).join('\n'));
  if(b.type==='categorising')out+=area('Categories (one per line)','activity.categories',(a.categories||[]).join('\n'))+area('Items: item | category','activity.categoryItems',(a.items||[]).map(x=>`${x.text} | ${x.category}`).join('\n'));
  }
  if(['writing','discussion','speaking-record'].includes(b.type))out+=`<div class="studio-field"><label>Assessment</label><select data-path="activity.assessment"><option value="" ${!a.assessment?'selected':''}>Default (${b.type==='discussion'?'not graded':'graded'})</option><option value="graded" ${a.assessment==='graded'?'selected':''}>Graded · needs rubric</option><option value="ungraded" ${a.assessment==='ungraded'?'selected':''}>Not graded · no rubric</option></select></div>`;
  if(['writing','discussion'].includes(b.type))out+=field('Placeholder','activity.placeholder',a.placeholder||'')+area('Rubric / teacher criteria','activity.rubric',a.rubric||'')+area('Model answer (optional)','activity.modelAnswer',a.modelAnswer||'');
  if(b.type==='speaking-record')out+=numField('Max seconds','activity.maxSeconds',a.maxSeconds||120,15,600)+area('Rubric / teacher criteria','activity.rubric',a.rubric||'');
  if(['listening','video-question'].includes(b.type))out+=field('Media Asset ID','activity.media.assetId',a.media?.assetId||'')+field(b.type==='listening'?'Audio path / URL':'Video path / URL','activity.media.src',a.media?.src||'');
  if(['click-reveal','flashcards'].includes(b.type))out+=area('Cards: prompt | answer','activity.revealItems',(a.items||[]).map(x=>`${x.question||''} | ${x.answer||''}`).join('\n'));
  out+=`<div class="helper">Controls are inherited from the activity type. Objective activities automatically use Check · Reset · Submit · Score; productive activities use Reset · Submit · Review.</div>`;return out;}
function field(label,path,val){return `<div class="studio-field"><label>${esc(label)}</label><input data-path="${esc(path)}" value="${esc(val??'')}"></div>`}
function numField(label,path,val,min,max){return `<div class="studio-field"><label>${esc(label)}</label><input type="number" min="${min}" max="${max}" data-path="${esc(path)}" value="${Number(val)||0}"></div>`}
function colorField(label,path,val){return `<div class="studio-field"><label>${esc(label)}</label><input type="color" data-path="${esc(path)}" value="${safeColor(val,'#000000')}"></div>`}
function area(label,path,val){return `<div class="studio-field"><label>${esc(label)}</label><textarea data-path="${esc(path)}">${esc(val??'')}</textarea></div>`}
function select(label,path,val,opts){return `<div class="studio-field"><label>${esc(label)}</label><select data-path="${esc(path)}">${opts.map(o=>`<option value="${esc(o)}" ${String(o)===String(val)?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`}
function renderAddDialog(){return `<div class="add-panel" data-add-panel><div class="add-dialog"><div class="add-dialog-head"><div><h2>Add content or activity</h2><small>Choose a reusable E-LEAP block. Behavior comes from the shared engine.</small></div><button class="studio-btn" data-close-library>Close</button></div><div class="activity-library"><section class="library-group"><h3>Certified slide templates</h3><div class="library-grid">${Object.entries(CERTIFIED_TEMPLATES).map(([id,t])=>`<button class="library-card" data-add-certified="${id}"><div class="library-icon">▣</div><b>${esc(t.label)}</b><small>${acceptedLayoutVariants(id).length?esc(acceptedLayoutVariants(id).map(v=>t.variants.find(x=>x.id===v)?.label||v).join(' · ')):'Use draft layout · Review optional'}</small></button>`).join('')}</div></section><section class="library-group"><h3>Lesson Cover / Consolidation / Thank You</h3><div class="library-grid">${Object.entries(FUNCTION_SLIDES).map(([key,t])=>`<button class="library-card" data-add-functional="${key}"><div class="library-icon">▣</div><b>${esc(t.label)}</b><small>${esc(t.description)}</small></button>`).join('')}</div></section><section class="library-group"><h3>Teaching combos · Warm-up / Lead-in first</h3><div class="library-grid">${['Warm-up / Lead-in','Vocabulary','Grammar','Listening','Reading','Speaking','Writing'].map(group=>Object.entries(METHOD_COMBOS).filter(([,m])=>m.group===group).map(([key,t])=>`<button class="library-card" data-add-combo="${key}"><div class="library-icon">◈</div><b>${esc(t.label)}</b><small>${esc(t.description)} · Structure only</small></button>`).join('')).join('')}</div></section><section class="library-group"><h3>Other activity templates · Draft</h3><div class="library-grid">${Object.entries(E_LEAP_SMART_TEMPLATES).filter(([key])=>!['cover','aims','leadin'].includes(key)).map(([key,t])=>`<button class="library-card" data-add-template="${key}"><div class="library-icon">✦</div><b>${esc(t.label)}</b><small>${esc(t.description)}</small></button>`).join('')}</div></section>${Object.entries(LIBRARY).map(([group,items])=>`<section class="library-group"><h3>${esc(group)}</h3><div class="library-grid">${items.map(([type,icon,label,desc])=>`<button class="library-card" data-add-type="${type}"><div class="library-icon">${icon}</div><b>${esc(label)}</b><small>${esc(desc)}</small></button>`).join('')}</div></section>`).join('')}</div></div></div>`}
/* Studio Quality Check = the server publish gate (lessonGateIssues) + course identity.
 * Removed: an always-on 'Publishing is disabled' error and an AI-review error that fired for
 * lessons with no AI involvement; neither existed on the server, so Studio said 'blocked' for
 * every lesson. */
function runQuality(){const issues=lessonGateIssues(lesson);for(const msg of validateCourseIdentity(lesson))issues.push(['error',msg]);if(lesson.resourceBank){issues.push(['error','Resource Bank assembly is a Preview draft. Publish requires complete source, audio Evidence, image and role-control QA.']);if(lesson.resourceBank.quality?.audioEvidence!=='VERIFIED')issues.push(['error','Audio Evidence segments are not verified; do not publish.']);}return issues;}
function renderQualityPanel(){const issues=runQuality();const good=issues.filter(x=>x[0]==='error').length===0;return `<aside class="quality-panel" data-quality-panel><div class="quality-head"><b>Quality check</b><button class="studio-btn ghost" data-close-quality>×</button></div><div class="quality-body">${good?'<div class="quality-item ok">No blocking issues. Lesson can be staged for publishing.</div>':''}${issues.map(([k,m])=>`<div class="quality-item ${k}">${esc(m)}</div>`).join('')||'<div class="quality-item ok">All checks passed.</div>'}</div></aside>`}
function revealEvidence(quote){
  const textNode=document.querySelector('.lesson-canvas.template-reading-task .studio-text-role.role-body');
  if(!textNode)return false;
  textNode.querySelectorAll('mark.studio-evidence-highlight').forEach(mark=>mark.replaceWith(document.createTextNode(mark.textContent)));
  textNode.normalize();
  const target=Array.from(textNode.childNodes).find(n=>n.nodeType===3&&n.textContent.includes(quote));
  if(!target)return false;
  const i=target.textContent.indexOf(quote),range=document.createRange();
  range.setStart(target,i);range.setEnd(target,i+quote.length);
  const mark=document.createElement('mark');mark.className='studio-evidence-highlight';
  range.surroundContents(mark);mark.scrollIntoView({behavior:'smooth',block:'nearest'});
  return true;
}

async function importStudioLessonFile(file){
 if(!file||file.size>12000000)throw Error('Choose a Studio lesson file under 12 MB.');
 const target=lesson;
 if(target.status!=='draft'||target.resourceBank)throw Error('Open an ordinary editable lesson draft.');
 const result=validateStudioLessonFile(JSON.parse(await file.text()),target);
 if(!result.ok)throw Error(result.reason);
 if(!confirm('Replace the active '+target.lessonNumber+' draft with '+result.lesson.screens.length+' slides from this file? The current draft is kept locally.'))return;
 snapshotDraft();
 lesson={...target,title:result.lesson.title||target.title,theme:result.lesson.theme||target.theme,screens:result.lesson.screens,deliveryPolicy:result.lesson.deliveryPolicy||target.deliveryPolicy,decorTheme:result.lesson.decorTheme||target.decorTheme};
 selectedScreen=selectedBlock=0;ensureSchema();markDirty();render();status('Imported '+lesson.screens.length+' slides into '+target.lessonNumber+'.');
}

async function importNativeLessonPackage(file){
 if(!file||file.size>12000000)throw Error('Choose a lesson JSON package under 12 MB.');
 const target=lesson;
 if(target.status!=='draft'||target.resourceBank||target.screens?.some(x=>x.sourceReviewDraft||x.resourceStage))throw Error('Open an ordinary editable lesson draft.');
 const fingerprint=JSON.stringify(target);
 let pkg=JSON.parse(await file.text());
 if(pkg.schema==='eleap-native-lesson-package-v1'&&pkg.courseProfileId===target.courseProfileId&&String(pkg.lessonNumber).toLowerCase()===String(target.lessonNumber).toLowerCase()&&pkg.screens?.some(s=>s.blocks?.some(b=>(b.type==='audio'&&b.content?.track!=null)||(b.type==='listening'&&b.activity?.media?.track!=null)))){
   const response=await fetch('/api/studio-media',{credentials:'same-origin',cache:'no-store'});
   const data=await response.json();
   if(!response.ok||!data.ok||!Array.isArray(data.files))throw Error('Media library unavailable.');
   pkg=bindTrackReferences(pkg,data.files);
 }
 const title=validateNativePackage(pkg,target);
 const sourcePackageReview=nativeSourceReview(pkg);
 let expectedPlan=null;try{expectedPlan=JSON.parse(localStorage.getItem('e-leap-native-plan:'+target.id)||'null');}catch{}
 const authoringPlan=validateNativeAuthoringMetadata(pkg,expectedPlan);
 if(!pkg.courseProfileId&&!confirm('Legacy package: confirm this belongs to '+target.courseLabel+'.'))return;
 if(pkg.schema!=='eleap-native-lesson-package-v1'||String(pkg.lessonNumber).toLowerCase()!==String(target.lessonNumber).toLowerCase())throw Error('This package does not match the active lesson number.');
 if(!Array.isArray(pkg.screens)||!pkg.screens.length||pkg.screens.length>80||!Array.isArray(pkg.assets)||pkg.assets.length>40)throw Error('Invalid package size.');
 const limit=(v,n)=>{if(typeof v!=='string'||v.length>n)throw Error('Invalid text content.');return v;};
 const nonempty=(v,n)=>{const t=limit(v,n);if(!t.trim())throw Error('Empty teaching content.');return t;};
 const arr=(v,n)=>{if(!Array.isArray(v)||!v.length||v.length>n)throw Error('Invalid activity data.');return v;};
 const allowed=new Set(['text','image','mcq','multi-select','fill','matching','discussion','writing','audio','video','listening','video-question','true-false','ordering','categorising','poll']);
 const media=new Map();
 for(const a of pkg.assets){
   if(!/^document:[0-9a-f-]{36}$/.test(a.id)||media.has(a.id)||a.type!=='image/jpeg'||!/^[-a-zA-Z0-9_]+\.jpg$/.test(a.name)||typeof a.base64!=='string'||a.base64.length>2000000)throw Error('Invalid packaged image.');
   const bytes=Uint8Array.from(atob(a.base64),c=>c.charCodeAt(0));
   if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw Error('Invalid JPEG image.');
   media.set(a.id,{id:a.id,name:a.name,type:a.type,blob:new Blob([bytes],{type:a.type})});
 }
 const screens=pkg.screens.map(raw=>{
   const out=modelCreateScreen(nonempty(raw.stage,100),nonempty(raw.title,140));
   out.instruction=raw.functional?limit(raw.instruction||'',500):nonempty(raw.instruction,500);
   if(!E_LEAP_LAYOUT_IDS.includes(raw.layout))throw Error('Unknown layout.');
   out.layout=raw.layout;if(Number.isInteger(raw.sourcePage)&&raw.sourcePage>0)out.sourcePage=raw.sourcePage;if(typeof raw.sourceEvidence==='string')out.sourceEvidence=limit(raw.sourceEvidence,500);if(authoringPlan){out.sectionId=raw.sectionId;out.minutes=raw.minutes;}
   out.blocks=(raw.functional&&raw.blocks.length===0?[]:arr(raw.blocks,80)).map(b=>{
     if(!allowed.has(b.type))throw Error('Unsupported block type.');
     const z=modelCreateBlock(b.type);
     if(b.type==='text'){z.content.text=nonempty(b.content?.text,10000);z.content.role=['body','eyebrow','display','heading'].includes(b.content?.role)?b.content.role:'body';}
     else if(b.type==='image'){
       if(!media.has(b.content?.assetId)&&!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(b.content?.assetId||''))throw Error('Missing packaged or private image.');
       Object.assign(z.content,{assetId:b.content.assetId,src:'',alt:nonempty(b.content.alt,200),caption:limit(b.content.caption||'',400),fit:'contain'});
     }else if(['audio','video'].includes(b.type)){
       Object.assign(z.content,{assetId:b.content.assetId,src:'',label:nonempty(b.content.label||b.type,200),transcript:limit(b.content.transcript||'',20000)});
     }else{
       const a=b.activity||{}, t=z.activity;
       t.prompt=nonempty(a.prompt,1000);
       if(['mcq','multi-select','true-false','listening','video-question','poll'].includes(b.type)){
         t.options=arr(a.options,12).map(o=>({id:nonempty(o.id,20),label:nonempty(o.label,500)}));
         if(new Set(t.options.map(o=>o.id)).size!==t.options.length)throw Error('Duplicate option ID.');
         if(b.type==='poll'){delete t.answerKey;t.points=0;}else t.answerKey=arr(a.answerKey,12).map(k=>nonempty(k,20));
         if(b.type!=='poll'&&(t.answerKey.some(k=>!t.options.some(o=>o.id===k))||(['mcq','true-false','listening','video-question'].includes(b.type)&&t.answerKey.length!==1)))throw Error('Invalid answer key.');
         if(a.evidenceByItem?.choice){const e=a.evidenceByItem.choice;t.evidenceByItem={choice:{quote:limit(e.quote||'',500),why:nonempty(e.why,700)}};}
         if(['listening','video-question'].includes(b.type))t.media={assetId:a.media.assetId,src:'',kind:b.type==='listening'?'audio':'video'};
       }else if(b.type==='fill'){
         t.items=arr(a.items,16).map(x=>({id:nonempty(x.id,20),prompt:nonempty(x.prompt,1800),answers:arr(x.answers,10).map(y=>nonempty(y,300))}));
         if(a.evidenceByItem){t.evidenceByItem={};for(const x of t.items){const e=a.evidenceByItem[x.id];if(e)t.evidenceByItem[x.id]={quote:limit(e.quote||'',500),why:nonempty(e.why,700)};}}
       }else if(b.type==='ordering'){t.items=arr(a.items,30).map(x=>({id:nonempty(x.id,20),text:nonempty(x.text,1000)}));t.answerKey=[...a.answerKey];if(a.evidenceByItem){t.evidenceByItem={};for(const id of t.answerKey.map((_,i)=>String(i))){const e=a.evidenceByItem[id];if(e)t.evidenceByItem[id]={quote:limit(e.quote||'',500),why:nonempty(e.why,700)};}}
       }else if(b.type==='categorising'){t.categories=[...a.categories];t.items=arr(a.items,30).map(x=>({id:nonempty(x.id,20),text:nonempty(x.text,1000),category:x.category}));if(a.evidenceByItem){t.evidenceByItem={};for(const x of t.items){const e=a.evidenceByItem[x.id];if(e)t.evidenceByItem[x.id]={quote:limit(e.quote||'',500),why:nonempty(e.why,700)};}}
       }else if(b.type==='matching'){
         t.pairs=arr(a.pairs,16).map(x=>({id:nonempty(x.id,20),left:nonempty(x.left,500),right:nonempty(x.right,500)}));if(a.evidenceByItem){t.evidenceByItem={};for(const x of t.pairs){const e=a.evidenceByItem[x.id];if(e)t.evidenceByItem[x.id]={quote:limit(e.quote||'',500),why:nonempty(e.why,700)};}}
       }else{t.modelAnswer=limit(a.modelAnswer||'',3000);t.rubric=limit(a.rubric||'',1000);}
     }
     if(b.comboStep)z.comboStep=nonempty(b.comboStep,40);
     return z;
   });
   if(raw.functional){out.functionalDraft=mapFunctionalDraft(raw.functional);out.templateId='functional-slide';}
   if(raw.composite){out.combo=createComposite(raw);out.instruction=out.combo.steps[0].instruction;}
   if(raw.comboId){const base=createTeachingCombo(raw.comboId)[0];if(!base)throw Error('Unknown teaching combo.');out.combo=base.combo;out.templateId=base.templateId;for(const step of out.combo.steps){if(!out.blocks.some(b=>b.comboStep===step.id))throw Error('Empty teaching step: '+step.label);if(raw.stepInstructions?.[step.id])step.instruction=nonempty(raw.stepInstructions[step.id],500);}if(out.blocks.some(b=>b.comboStep&&!out.combo.steps.some(x=>x.id===b.comboStep)))throw Error('Unknown teaching step.');out.instruction=out.combo.steps[0].instruction;}
   if(raw.certified){const c=makeCertifiedTemplate(raw.certified.family);if(!c)throw Error('Unknown certified family.');const spec=CERTIFIED_TEMPLATES[c.family];if(!spec.variants.some(v=>v.id===raw.certified.variant))throw Error('Unknown certified variant.');c.variant=raw.certified.variant;for(const [k,slot] of Object.entries(spec.slots)){if(k==='imageSrc')continue;c.values[k]=limit(raw.certified.values?.[k]||'',slot.limit);if(spec.required.includes(k)&&!c.values[k].trim())throw Error('Missing certified slot: '+k);}if(spec.required.includes('imageSrc')&&!out.blocks.some(b=>b.type==='image'))throw Error('Certified image missing.');if(spec.required.includes('imageSrc')&&!c.values.imageAlt?.trim())throw Error('Certified image alt missing.');out.certifiedTemplate=c;out.templateId=spec.templateId;const issues=validateCertifiedTemplate(c,{draft:true});if(issues.length)throw Error(issues.join('; '));}
   if(raw.pictureReveal)out.pictureReveal=mapPictureReveal(raw,out);
   if(raw.sharedPedagogy)out.sharedPedagogy=mapSharedPedagogy(raw,out);
   return out;
 });
 for(const id of media.keys())if(!screens.some(sc=>sc.blocks.some(b=>b.type==='image'&&b.content.assetId===id)))media.delete(id);
 await resolvePrivateMedia(screens);
 if(lesson!==target||JSON.stringify(target)!==fingerprint)throw Error('Active draft changed.');
 if(!confirm('Replace the active '+target.lessonNumber+' draft with '+screens.length+' populated slides? The previous revision will be retained.'))return;
 if(media.size){
   const {persistDocumentMedia}=await import('./authoring/document-library.js');
   const oldIds=[...media.keys()],items=[...media.values()];
   await persistDocumentMedia(items,null);
   const resolved=new Map(oldIds.map((id,i)=>[id,items[i].id]));
   for(const screen of screens)for(const b of screen.blocks)if(b.type==='image'&&resolved.has(b.content.assetId)){
     const id=resolved.get(b.content.assetId);
     if(!/^[0-9a-f-]{36}$/.test(id||''))throw Error('Private image upload not confirmed.');
     b.content.assetId=id;b.content.src='/api/studio-media?document=1&open='+encodeURIComponent(id);
   }
 }
 for(const sc of screens)if(sc.functionalDraft){const img=sc.blocks.find(b=>b.type==='image');if(img){sc.functionalDraft.values.image=img.content.src;sc.functionalDraft.values.imageAlt=img.content.alt;}}
 for(const sc of screens)if(sc.certifiedTemplate){const c=sc.certifiedTemplate;if(c.family!=='aims')c.values.imageSrc=sc.blocks.find(b=>b.type==='image')?.content.src||'';const issues=validateCertifiedTemplate(c,{draft:true}).filter(x=>!x.includes('loaded and verified'));if(issues.length)throw Error(issues.join('; '));}
 if(lesson!==target||JSON.stringify(target)!==fingerprint)throw Error('Active draft changed. No lesson content replaced.');
 const previous={title:target.title,theme:modelClone(target.theme),screens:modelClone(target.screens),assistedAuthoring:modelClone({...target.assistedAuthoring,history:[]})};
 const history=(target.assistedAuthoring?.history||[]).slice(-2);history.push({revision:Number(target.assistedAuthoring?.revision||0),snapshot:previous});
 snapshotDraft();
 lesson={...target,title,screens,authoringPlan,theme:pkg.designProfile==='objective-b2'&&target.courseProfileId==='objective-first-b2'?{...target.theme,preset:'Objective First B2',fontFamily:'Poppins',titleSize:48,bodySize:26,textColor:'#203c18',accentColor:'#527a28',backgroundColor:'#F5F9EC'}:target.theme,assistedAuthoring:{schema:'e-leap-chatgpt-revision-v1',revision:Number(target.assistedAuthoring?.revision||0)+1,status:'teacher-review-required',teacherApproved:false,sourceVerified:false,history,sourcePackageReview,reviews:sourcePackageReview?.reports||{academic:{findings:['Source-based lesson package imported.'],issues:['Teacher must verify source wording and keys.',...(sourcePackageReview?.notes||[])]},visual:{findings:['Editable native layouts and verified private image references.'],issues:['Inspect slide fit and all media.']},critical:{findings:['Previous revision retained.'],issues:['Live interaction and role QA pending.'],missingMedia:[]}}}};
 chatgptApprovalChecks={source:false,media:false,activities:false};chatgptApprovalNote='';
 selectedScreen=selectedBlock=0;ensureSchema();markDirty();render();
}

function wire(){
 wirePedagogy(root,currentScreen(),previewRole,render);
 document.querySelectorAll('[data-picture-reveal]').forEach(host=>wirePictureReveal(host,currentScreen(),previewRole));
 document.querySelectorAll('[data-local-interaction]').forEach(host=>{const b=currentScreen().blocks[Number(host.closest('[data-block]')?.dataset.block)];if(b&&interactiveSupported(b))wireInteractivePreview(host,b,previewRole);});
 document.querySelector('[data-refinement-undo]')?.addEventListener('click',()=>{if(!canRefine())return;const r=refinementHistory.undo(lesson,currentScreen());if(!r.ok){status(r.reason);return;}layoutHistory.clear(currentScreen());lesson.screens[selectedScreen]=r.screen;selectedLayoutRegion=null;markDirty();render();});
  document.querySelector('[data-studio-lesson-file]')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{await importStudioLessonFile(file);}catch(error){status('Studio lesson import failed: '+error.message);}finally{e.target.value='';}});
  document.querySelector('[data-native-lesson-file]')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{await importNativeLessonPackage(file);}catch(error){status('Lesson package import failed: '+error.message);}finally{e.target.value='';}});
  document.querySelector('[data-import-document]')?.addEventListener('click',()=>{
    const target=lesson;
    if(target.status!=='draft'||target.resourceBank||target.screens.some(screen=>screen.sourceReviewDraft||screen.resourceStage)){
      status('Open an editable lesson draft before importing a document.');
      return;
    }
    openDocumentImport({
      owner:verifiedUser.id||verifiedUser.user_id,
      getRemainingSlides:()=>lesson===target?100-target.screens.length:0,
      insert:screens=>{
        lesson.screens.splice(selectedScreen+1,0,...screens);
        selectedScreen++;
        selectedBlock=0;
        markDirty();
        render();
      }
    });
  });
  const workbenchRoot=document.querySelector('[data-source-workbench]');
  if(workbenchRoot){
    workbenchRoot.querySelector('[data-workbench-method]')?.addEventListener('click',()=>{
      const learners=Number(workbenchRoot.querySelector('[data-workbench-learners]')?.value);
      const minutes=Number(workbenchRoot.querySelector('[data-workbench-minutes]')?.value);
      const verdict=recommendTeachingMethod({screen:currentScreen(),learnerCount:learners,minutes});
      workbenchStatus=verdict.ok?'Recommended: '+verdict.label+'. '+verdict.findings.join(' ')+' '+verdict.warnings.join(' '):
        'Method rejected: '+verdict.warnings.join(' ');
      render();
    });
    workbenchRoot.querySelector('[data-workbench-preview]')?.addEventListener('click',async()=>{
      try{
        const screen=currentScreen();
        const hash=await fingerprintReviewSource(screen);
        const outcome=previewStepInstructionEdit({
          draft:lesson,screenId:screen.id,stepId:workbenchRoot.querySelector('[data-workbench-step]')?.value,
          instruction:workbenchRoot.querySelector('[data-workbench-instruction]')?.value,sourceManifestHash:hash
        });
        if(!outcome.ok){pendingInstructionReview=null;workbenchStatus='Proposal rejected: '+outcome.errors.join('; ');}
        else {pendingInstructionReview=outcome;workbenchStatus='Review the before/after text. Nothing has changed in the lesson.';}
      }catch(e){pendingInstructionReview=null;workbenchStatus='Preview error: '+e.message;}
      render();
    });
    workbenchRoot.querySelector('[data-workbench-approve]')?.addEventListener('click',async()=>{
      if(!pendingInstructionReview)return;
      try{
        const hash=await fingerprintReviewSource(currentScreen());
        const outcome=acceptStepInstructionEdit(pendingInstructionReview,lesson,{approved:true,currentSourceManifestHash:hash});
        if(!outcome.ok){workbenchStatus='Approval blocked: '+outcome.errors.join('; ');pendingInstructionReview=null;}
        else {
          lesson=outcome.lesson;previousInstructionUndo=outcome.undo;pendingInstructionReview=null;
          workbenchStatus='Approved locally for this draft. Only the selected step instruction changed.';
          markDirty();
        }
      }catch(e){workbenchStatus='Approval error: '+e.message;pendingInstructionReview=null;}
      render();
    });
    workbenchRoot.querySelector('[data-workbench-reject]')?.addEventListener('click',()=>{
      pendingInstructionReview=null;workbenchStatus='Proposal rejected. Draft unchanged.';render();
    });
    workbenchRoot.querySelector('[data-workbench-undo]')?.addEventListener('click',async()=>{
      if(!previousInstructionUndo)return;
      try{
        const hash=await fingerprintReviewSource(currentScreen());
        const outcome=undoStepInstructionEdit(previousInstructionUndo,lesson,{currentSourceManifestHash:hash});
        if(!outcome.ok)workbenchStatus='Undo blocked: '+outcome.errors.join('; ');
        else {lesson=outcome.lesson;workbenchStatus='Approved step instruction reverted locally.';markDirty();}
      }catch(e){workbenchStatus='Undo error: '+e.message;}
      previousInstructionUndo=null;pendingInstructionReview=null;render();
    });
  }
  const nativeReviewBlocks=(currentScreen()?.blocks||[]).filter(b=>b.type==='discussion'&&['answer','complete'].includes(b.comboStep));
  if(currentScreen()?.sourceReviewDraft){
    nativeReviewBlocks.forEach((block,i)=>{
      const node=document.querySelector('[data-source-native-review="'+i+'"]');
      if(!node)return;
      const activity={
        id:block.activity?.id||block.id,
        type:'type',
        title:'Reading task '+(i+1)+' · Teacher review only',
        prompt:esc(block.activity?.prompt||'Explain your answer.'),
        placeholder:'Type a draft response…'
      };
      const player=new ELeapNativeActivity({
        root:node,activity,events:null,resourceId:'studio-review-'+lesson.id,
        studentId:null,sessionId:null,context:{role:'teacher',mode:'review',reviewOnly:true}
      });
      player.mount().catch(error=>{node.textContent='Shared activity preview unavailable: '+error.message;});
    });
  }
  wireResourceStage({screen:currentScreen(),pack:lesson.resourceBank,role:previewRole,render,onModified:markDirty});
  document.querySelector('[data-import-resource]')?.addEventListener('change',async e=>{
   const file=e.target.files?.[0];if(!file)return;
   status('Checking Resource Pack and importing local assets…');
   try{
    const pack=await importResourceZip(file);
    if(!confirm('Assemble '+pack.title+' from '+pack.screens.length+' source-mapped stages? Your current lesson will be backed up locally.')){status('Import cancelled. Existing lesson preserved.');return;}
    localStorage.setItem(draftKey+':pre-import-backup',JSON.stringify(lesson));
    lesson=modelEnsureLessonSchema(modelCreateLesson({title:pack.title,courseLabel:pack.course,lessonNumber:pack.lessonNumber,resourceBank:pack,screens:createResourceScreens(pack)}));
    selectedScreen=selectedBlock=0;selectedLayoutRegion=null;layoutEditMode=false;
    draftKey='e-leap-studio-v1:'+lesson.id;
    markDirty();render();status('Resource Pack assembled. Local assets ready; QA required before Publish.');
   }catch(error){status('Resource Pack import failed: '+error.message)}
  });
  const designCanvas=document.querySelector('.studio-center .lesson-canvas');
  mountLayoutEditor(designCanvas,currentScreen(),{
   enabled:layoutEditMode&&!['student','guest','presentation'].includes(previewRole),
   onChange:(before)=>{layoutHistory.change(currentScreen(),before);markDirty();status('Layout adjusted. Draft autosaved.');},
   onSelection:({id,label})=>{
    selectedLayoutRegion=id;
    const control=document.querySelector('[data-layout-border]');
    if(control)control.value=borderForRegion(currentScreen(),id);
    const toolbar=document.querySelector('.studio-layout-tools');
    if(toolbar){const old=toolbar.querySelector('.studio-text-toolbar');if(old)old.remove();if(isTextLayoutRegion(id)){
      const tx=document.createElement('div');tx.className='studio-text-toolbar';
      tx.innerHTML='<label>Font <select data-layout-text-font><option value="">Default</option>'+LAYOUT_TEXT_FONTS.map(name=>'<option value="'+esc(name)+'">'+esc(name)+'</option>').join('')+'</select></label><label>Size <input data-layout-text-size type="number" min="14" max="100" placeholder="Default"></label><label>Colour <input data-layout-text-color type="color" value="#ffffff"></label><label>Align <select data-layout-text-align><option value="">Default</option><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label><button type="button" class="studio-btn" data-layout-text-reset>Reset text</button>';
      toolbar.appendChild(tx);wireTextToolbar();
    }}
    status('Selected: '+label+' · drag to move, corner to resize, or change Border');
   }
  });
  function wireTextToolbar(){
   if(!selectedLayoutRegion||!isTextLayoutRegion(selectedLayoutRegion))return;
   const style=textStyleForRegion(currentScreen(),selectedLayoutRegion);
   const mapping={fontFamily:'[data-layout-text-font]',fontSize:'[data-layout-text-size]',color:'[data-layout-text-color]',textAlign:'[data-layout-text-align]'};
   for(const [key,selector] of Object.entries(mapping)){
    const el=document.querySelector(selector);if(!el)continue;
    if(style[key]!==undefined&&style[key]!==null)el.value=style[key];
    el.addEventListener('change',()=>{
     if(!selectedLayoutRegion||!isTextLayoutRegion(selectedLayoutRegion))return;
     const before=layoutSnapshot(currentScreen()),next={...textStyleForRegion(currentScreen(),selectedLayoutRegion)};
     const value=el.value;
     if(!value){delete next[key];}
     else if(key==='fontSize'){
      const n=Number(value);if(!Number.isFinite(n)||n<14||n>100){status('Font size must be 14–100 px.');return;}next[key]=n;
     }else next[key]=value;
     if(setRegionTextStyle(currentScreen(),selectedLayoutRegion,next)){layoutHistory.change(currentScreen(),before);markDirty();render();}
    });
   }
   document.querySelector('[data-layout-text-reset]')?.addEventListener('click',()=>{
    const before=layoutSnapshot(currentScreen());
    if(setRegionTextStyle(currentScreen(),selectedLayoutRegion,{})){layoutHistory.change(currentScreen(),before);markDirty();render();}
   });
  }
  wireTextToolbar();
  designCanvas?.classList.toggle('layout-guides-hidden',!layoutGuidesVisible);
  const borderControl=document.querySelector('[data-layout-border]');
  if(borderControl){
   const selectedNode=selectedLayoutRegion?designCanvas?.querySelector('[data-layout-region="'+selectedLayoutRegion+'"]'):null;
   borderControl.value=selectedNode?borderForRegion(currentScreen(),selectedLayoutRegion):'default';
  }
  document.querySelector('[data-layout-guides]')?.addEventListener('click',()=>{
   layoutGuidesVisible=!layoutGuidesVisible;
   designCanvas?.classList.toggle('layout-guides-hidden',!layoutGuidesVisible);
   const button=document.querySelector('[data-layout-guides]');
   if(button)button.textContent=layoutGuidesVisible?'Hide guides':'Show guides';
  });
  document.querySelector('[data-layout-border]')?.addEventListener('change',event=>{
   if(!selectedLayoutRegion||!layoutEditMode){status('Click a box first, then choose its border.');event.target.value='default';return;}
   const node=designCanvas?.querySelector('[data-layout-region="'+selectedLayoutRegion+'"]');
   if(!node){status('Select a box on the current slide first.');return;}
   const before=layoutSnapshot(currentScreen());
   if(!setRegionBorder(currentScreen(),selectedLayoutRegion,event.target.value))return;
   layoutHistory.change(currentScreen(),before);
   markDirty();render();
  });
  document.querySelector('[data-layout-toggle]')?.addEventListener('click',()=>{if(['student','guest','presentation'].includes(previewRole))return;layoutEditMode=!layoutEditMode;render()});
  document.querySelector('[data-layout-undo]')?.addEventListener('click',()=>{if(layoutHistory.undo(currentScreen())){markDirty();render();}});
  document.querySelector('[data-layout-redo]')?.addEventListener('click',()=>{if(layoutHistory.redo(currentScreen())){markDirty();render();}});
  document.querySelector('[data-layout-reset]')?.addEventListener('click',()=>{layoutHistory.change(currentScreen(),layoutSnapshot(currentScreen()));resetLayout(currentScreen());markDirty();render()});
  document.querySelector('[data-layout-save-preset]')?.addEventListener('click',()=>{
   const name=prompt('Name your visual template (positions and sizes only):');
   if(!name)return;
   if(saveLayoutPreset(localStorage,currentScreen(),name)){status('Saved My Template: '+name);render();}
   else status('Move or resize at least one region before saving a template.');
  });
  document.querySelector('[data-layout-preset-select]')?.addEventListener('change',e=>{
   const name=e.target.value;if(!name)return;
   const before=layoutSnapshot(currentScreen());
   if(applyLayoutPreset(localStorage,currentScreen(),name)){layoutHistory.change(currentScreen(),before);markDirty();render();}
  });

  const currentCertified=currentScreen().certifiedTemplate;
  if(currentCertified){
    const img=document.querySelector('.certified-canvas .cert-photo');
    if(img){
      const src=currentCertified.values.imageSrc;
      const record=loaded=>{
        if(currentScreen().certifiedTemplate!==currentCertified||currentCertified.values.imageSrc!==src)return;
        const was=currentCertified.mediaCheck?.loaded===true&&currentCertified.mediaCheck?.src===src;
        currentCertified.mediaCheck={src,loaded:Boolean(loaded)};
        if(!was&&loaded){markDirty();status('Image loaded. Quality check can validate this source.');}
        if(!loaded)status('Image failed to load. Replace the image before Publish.');
      };
      img.addEventListener('load',()=>record(img.naturalWidth>0));
      img.addEventListener('error',()=>record(false));
      if(img.complete)record(img.naturalWidth>0);
    }
    document.querySelector('[data-certify-review-projection]')?.addEventListener('click',()=>{
      const data=currentScreen().certifiedTemplate;
      if(!confirm('Record that you checked this slide on a projector-size screen (1920×1080 and 1366×768): readable, nothing clipped, all content visible?'))return;
      const result=recordProjectionReview(data,{role:verifiedUser?.role,userId:verifiedUser?.user_id||verifiedUser?.id});
      if(!result.ok){status(result.error);return;}
      currentScreen().certifiedTemplate=result.data;markDirty();render();
    });
    document.querySelector('[data-certify-review-source]')?.addEventListener('click',()=>{
      const data=currentScreen().certifiedTemplate;
      if(!data?.sourceReview?.required)return;
      const confirmed=confirm('Confirm every textbook activity and key idea is represented in the certified slots? Content omitted from the learner slide will not be displayed.');
      if(!confirmed)return;
      data.sourceReview={required:true,approved:true,contentSignature:JSON.stringify(data.values),sourceSignature:certifiedSourceSignature(currentScreen().blocks)};
      markDirty();render();
    });
    const visual=document.querySelector('.certified-canvas');
    if(visual){
      requestAnimationFrame(()=>{
        if(!visual.isConnected)return;
        const parts=visual.querySelectorAll('.cert-aim-card,.cert-opener-task,.cert-cover-identity,.cert-cover-content,.cert-aim-card ol,.cert-target');
        const nodes=[visual,...parts];
        const overflow=nodes.some(el=>el.scrollHeight>el.clientHeight+3||el.scrollWidth>el.clientWidth+3);
        // Layout sign-off is tied to the exact design and content; switching
        // variants or editing text invalidates the previous check automatically.
        const signature=certifiedLayoutSignature(currentCertified);
        const last=currentCertified.layoutReview;
        const changed=last?.signature!==signature||last?.passed!==!overflow;
        currentCertified.layoutReview={signature,passed:!overflow,checkedAt:new Date().toISOString()};
        if(changed)markDirty();
        if(overflow){visual.dataset.visualOverflow='true';status('Layout overflow detected: shorten content or choose another design.');}
      });
    }
  }
  document.querySelector('[data-toggle-properties]')?.addEventListener('click',()=>{propertiesVisible=!propertiesVisible;render()});
  document.querySelector('[data-open-template-gallery]')?.addEventListener('click',()=>document.querySelector('[data-add-panel]')?.classList.add('open'));
  document.querySelectorAll('[data-add-certified]').forEach(b=>b.onclick=()=>{
    const family=b.dataset.addCertified;
    const reviewed=acceptedLayoutVariants(family); // Review is advisory for drafting, never a publish permission.
    const templateId=CERTIFIED_TEMPLATES[family]?.templateId;if(!templateId)return;
    // A cover is always the first slide. Converting a matching slide keeps its source.
    // Adding an unrelated family creates only one new slide.
    const same=currentScreen().templateId===templateId;
    const index=family==='cover'?0:same?selectedScreen:-1;
    const original=index>=0?lesson.screens[index]:modelCreateScreen(family==='aims'?'Aims':'Opener','');
    const data=original.certifiedTemplate?.family===family?clone(original.certifiedTemplate):(draftSourceFromScreen(original,family)||makeCertifiedTemplate(family));
    if(family==='cover')syncCoverMetadata({certifiedTemplate:data},lesson,{initial:true});
    if(reviewed.length&&!reviewed.includes(data.variant))data.variant=reviewed[0];
    const result=applyCertifiedTemplate(original,data);if(!result.ok)return;
    if(index>=0){lesson.screens[index]=result.screen;selectedScreen=index;}
    else {lesson.screens.splice(selectedScreen+1,0,result.screen);selectedScreen++;}
    selectedBlock=0;markDirty();render();
  });
  document.querySelectorAll('[data-certify-current]').forEach(b=>b.onclick=()=>{
    const data=draftSourceFromScreen(currentScreen(),b.dataset.certifyCurrent);
    const result=applyCertifiedTemplate(currentScreen(),data);if(!result.ok)return;
    lesson.screens[selectedScreen]=result.screen;markDirty();render();
  });
  document.querySelectorAll('[data-cover-style]').forEach(b=>b.onclick=()=>{currentScreen().coverStyle=b.dataset.coverStyle;markDirty();render();});
  document.querySelectorAll('[data-certified-variant]').forEach(b=>b.onclick=()=>{
    refineDesign('certified',b.dataset.certifiedVariant);
  });
  document.querySelectorAll('[data-u51-photo-choice]').forEach(b=>b.addEventListener('click',()=>{
    const data=currentScreen()?.certifiedTemplate;if(data?.family!=='cover')return;
    const choices={
      airport:{src:'https://images.pexels.com/photos/30871445/pexels-photo-30871445.jpeg?auto=compress&cs=tinysrgb&w=1800',alt:'Colourful modern airport corridor with travellers and luggage',creator:'Robert Nagy',license:'Pexels License · Free to use',source:'https://www.pexels.com/photo/colorful-airport-corridor-with-travelers-walking-30871445/'},
      tram:{src:'https://pd.w.org/2025/03/60067dd2e8c52f4b9.90246267-2048x1365.jpg',alt:'Bright yellow tram and green bus on a city street with pedestrians',creator:'Nilo Velez',license:'CC0 1.0',source:'https://wordpress.org/photos/photo/60067dd2e8/'}
    };
    const chosen=choices[b.dataset.u51PhotoChoice];if(!chosen)return;
    data.values.imageSrc=chosen.src;data.values.imageAlt=chosen.alt;
    if(b.dataset.u51PhotoChoice==='tram')data.variant='split-editorial';
    data.imageCredit={creator:chosen.creator,license:chosen.license,source:chosen.source};
    data.mediaCheck=null;data.layoutReview=null;
    if(data.sourceReview?.required){data.sourceReview.approved=false;data.sourceReview.contentSignature='';}
    markDirty();render();status('Bright transport photo selected. Save draft; verify the image loads on Cover.');
  }));
  document.querySelectorAll('[data-u51-cover-image]').forEach(b=>b.addEventListener('click',()=>{
    const screen=currentScreen(),data=screen?.certifiedTemplate;
    if(data?.family!=='cover')return;
    data.values.imageSrc='https://upload.wikimedia.org/wikipedia/commons/9/94/Ninoy_Aquino_International_Airport_Terminal_1%2C_01.jpg';
    data.values.imageAlt='Passengers checking in luggage at Ninoy Aquino International Airport Terminal 1';
    data.imageCredit={creator:'Aliceinthealice',license:'CC0 1.0',source:'https://commons.wikimedia.org/wiki/File:Ninoy_Aquino_International_Airport_Terminal_1,_01.jpg'};
    data.mediaCheck=null;
    data.layoutReview=null;
    if(data.sourceReview?.required){data.sourceReview.approved=false;data.sourceReview.contentSignature='';}
    markDirty();render();status('Airport photo added to Cover. Save draft and check image loading in preview.');
  }));
  document.querySelectorAll('[data-certified-image-jump]').forEach(b=>b.addEventListener('click',()=>{
    const input=document.querySelector('[data-certified-slot="imageSrc"]');
    if(!input){status('Select a certified Cover or Opener to add a photo.');return;}
    input.scrollIntoView({behavior:'smooth',block:'center'});
    input.focus();
    status('Paste a licensed HTTPS image URL or an existing image path into the highlighted Image Source field.');
  }));
  document.querySelectorAll('[data-certified-slot]').forEach(el=>el.addEventListener('change',()=>{
    const data=currentScreen().certifiedTemplate;
    const key=el.dataset.certifiedSlot;
    data.values[key]=el.value;
    unlinkCoverSlot(currentScreen(),key);
    if(key==='imageSrc')data.mediaCheck=null;
    if(data.sourceReview?.required){data.sourceReview.approved=false;data.sourceReview.contentSignature='';}
    markDirty();render();
  }));
  document.querySelector('[data-certified-response]')?.addEventListener('input',e=>{const s=currentScreen();certifiedResponses.set(s.id+':'+(certifiedQuestionIndex.get(s.id)||0),e.target.value)});
  document.querySelector('[data-certified-reset]')?.addEventListener('click',()=>{const id=currentScreen().id;certifiedResponses.delete(id+':'+(certifiedQuestionIndex.get(id)||0));certifiedAnswers.delete(id);render()});
  document.querySelectorAll('[data-certified-question]').forEach(b=>b.onclick=()=>{
    const key=currentScreen().id;
    certifiedQuestionIndex.set(key,Number(b.dataset.certifiedQuestion));certifiedAnswers.delete(key);render();
  });
  document.querySelector('[data-certified-reveal]')?.addEventListener('click',()=>{
    if(!['teacher','admin','presentation'].includes(previewRole))return;
    const key=currentScreen().id;certifiedAnswers.has(key)?certifiedAnswers.delete(key):certifiedAnswers.add(key);render();
  });
  document.querySelectorAll('[data-jigsaw-select]').forEach(b=>b.onclick=()=>{
    if(!currentScreen().sourceReviewDraft||!['teacher','admin'].includes(previewRole))return;
    const account=b.dataset.jigsawSelect;
    if(!['A','B','C'].includes(account))return;
    jigsawPreviewAccounts.set(currentScreen().id,account);
    render();
  });
  document.querySelectorAll('[data-combo-step]').forEach(b=>b.onclick=()=>{if(!setComboStep(currentScreen(),b.dataset.comboStep))return;const blocks=activeComboBlocks(currentScreen());selectedBlock=Math.max(0,currentScreen().blocks.indexOf(blocks[0]));markDirty();render()});
  document.querySelectorAll('[data-evidence-quote]').forEach(button=>button.addEventListener('click',()=>{
    const ok=revealEvidence(button.dataset.evidenceQuote);
    const note=document.querySelector('.studio-evidence-note');
    if(note){note.hidden=false;note.textContent=ok?'Evidence highlighted in the reading.':'Evidence source not found; review the reading text.';}
  }));
  document.querySelectorAll('[data-evidence-why]').forEach(button=>button.addEventListener('click',()=>{
    const note=document.querySelector('.studio-evidence-note');if(note){note.hidden=false;note.textContent=button.dataset.evidenceWhy;}
  }));
  document.querySelectorAll('[data-slide]').forEach(b=>b.onclick=()=>{selectedScreen=+b.dataset.slide;selectedBlock=0;selectedLayoutRegion=null;render()});
  document.querySelectorAll('[data-block]').forEach(b=>b.onclick=e=>{if(e.target.closest('[contenteditable],[data-evidence-quote],[data-evidence-why],[data-local-interaction],audio,video'))return;selectedBlock=+b.dataset.block;render()});
  document.querySelectorAll('[data-preview-role]').forEach(b=>b.onclick=()=>{if(b.dataset.previewRole==='presentation'&&previewRole!=='presentation'){if(!['teacher','admin'].includes(previewRole))return;presentationReturnRole=previewRole;}previewRole=b.dataset.previewRole;certifiedAnswers.clear();render()});
  document.querySelectorAll('[data-presentation-move]').forEach(b=>b.onclick=()=>{if(previewRole!=='presentation')return;const next=selectedScreen+Number(b.dataset.presentationMove);if(!Number.isInteger(next)||next<0||next>=lesson.screens.length)return;selectedScreen=next;selectedBlock=0;selectedLayoutRegion=null;render();root.querySelector(`[data-presentation-move="${b.dataset.presentationMove}"]:not(:disabled)`)?.focus();});
  document.querySelector('[data-exit-presentation]')?.addEventListener('click',()=>{if(previewRole!=='presentation')return;previewRole=presentationReturnRole;certifiedAnswers.clear();render();root.querySelector('[data-preview-role="presentation"]')?.focus();});
  document.querySelector('[data-open-library]')?.addEventListener('click',()=>document.querySelector('[data-add-panel]').classList.add('open'));
  document.querySelector('[data-close-library]')?.addEventListener('click',()=>document.querySelector('[data-add-panel]').classList.remove('open'));
  document.querySelectorAll('[data-add-type]').forEach(b=>b.onclick=()=>{const next=newBlock(b.dataset.addType);if(currentScreen().combo)next.comboStep=comboStep(currentScreen()).id;currentScreen().blocks.splice(selectedBlock+1,0,next);selectedBlock++;markDirty();render()});
  document.querySelector('[data-apply-mapping]')?.addEventListener('click',()=>{
    const values={};document.querySelectorAll('[data-map-key]').forEach(el=>values[el.dataset.mapKey]=el.value);
    const result=applyMappedContent(currentScreen(),values);
    if(!result.ok){status(result.errors.join(' '));return;}
    lesson.screens[selectedScreen]=result.screen;markDirty();render();status('Template content updated');
  });
  document.querySelectorAll('[data-add-functional]').forEach(b=>b.onclick=()=>{const screen=createFunctionalSlide(b.dataset.addFunctional);if(!screen)return;lesson.screens.splice(selectedScreen+1,0,screen);selectedScreen++;selectedBlock=0;markDirty();render()});
  root.querySelector('[data-refresh-content]')?.addEventListener('click',()=>{if(['teacher','admin'].includes(previewRole))render();});
  root.querySelector('[data-edit-block]')?.addEventListener('change',e=>{
   const i=Number(e.target.value);if(!['teacher','admin'].includes(previewRole)||!activeComboBlocks(currentScreen()).includes(currentScreen().blocks[i]))return;
   selectedBlock=i;render();
  });
  root.querySelector('[data-objective-apply]')?.addEventListener('click',()=>{
   if(!canOpenStudio||!['teacher','admin'].includes(previewRole)||lesson.status!=='draft'||currentScreen().sourceReviewDraft)return;
   try{const fields=Object.fromEntries([...root.querySelectorAll('[data-objective-field]')].map(el=>[el.dataset.objectiveField,el.value]));
    if(applyObjectiveContent(currentBlock(),fields)){invalidateImportedReview();markDirty();render();status('Question updated');}
   }catch(error){root.querySelector('[data-objective-message]').textContent=error.message;}
  });
  document.querySelector('[data-functional-apply]')?.addEventListener('click',async()=>{
   if(!canOpenStudio||!['teacher','admin'].includes(previewRole)||lesson.status!=='draft')return;
   try{const target=lesson,screen=currentScreen(),fingerprint=JSON.stringify(screen.functionalDraft);const values=Object.fromEntries([...root.querySelectorAll('[data-functional-value]')].map(el=>[el.dataset.functionalValue,el.value]));
    if(values.image!==undefined&&values.image.trim()!==String(screen.functionalDraft.values.image||''))await verifyFunctionalImageReference(values.image.trim());
    if(lesson!==target||currentScreen()!==screen||JSON.stringify(screen.functionalDraft)!==fingerprint)throw Error('Slide changed; apply again to the current slide.');
    if(applyFunctionalContent(screen,values)){invalidateImportedReview();markDirty();render();status('Functional slide updated');}
   }catch(error){const note=root.querySelector('[data-functional-message]');if(note)note.textContent=error.message;else status(error.message);}
  });
  document.querySelectorAll('[data-functional-variant]').forEach(b=>b.onclick=()=>{const draft=currentScreen().functionalDraft;if(!draft||!FUNCTION_SLIDES[draft.type]?.variants.includes(b.dataset.functionalVariant))return;draft.variant=b.dataset.functionalVariant;markDirty();render()});
  document.querySelectorAll('[data-add-combo]').forEach(b=>b.onclick=()=>{const screen=createMethodTemplateScreen(b.dataset.addCombo);if(!screen){status('Method template is not available for review.');return;}lesson.screens.splice(selectedScreen+1,0,screen);selectedScreen++;selectedBlock=0;markDirty();render()});
  document.querySelectorAll('[data-method-draft-step]').forEach(b=>b.onclick=()=>{if(changeMethodStep(currentScreen(),b.dataset.methodDraftStep))render()});
  document.querySelector('[data-u6-load-source]')?.addEventListener('click',async ()=>{
    const screenId=currentScreen().id;
    const assignmentId=document.querySelector('[data-u6-assignment-id]')?.value?.trim()||'';
    const button=document.querySelector('[data-u6-load-source]');if(button)button.disabled=true;
    u6SourceErrors.delete(screenId);
    try{const material=await fetchU6TeacherSource(assignmentId);
      u6SourceByScreen.set(screenId,{...material,__reviewAssignmentId:assignmentId});
      u6AccountByScreen.set(screenId,'A');
      for(const k of [...u6AnswersByScreen.keys()])if(k.startsWith(screenId+':'))u6AnswersByScreen.delete(k);
      if(currentScreen().id===screenId)render();
    }catch(error){u6SourceErrors.set(screenId,String(error?.message||'Could not load source.'));
      if(currentScreen().id===screenId)render();
    }
  });
  // For the U6 QA lesson, load original source and photographs automatically in Teacher/Admin preview.
  // The authenticated API retains the class authorization boundary. Never auto-fetch for learner roles.
  if(['teacher','admin'].includes(previewRole)&&currentScreen()?.methodDraft?.methodId==='master-u6-reading-six-step'){
    const id=currentScreen().id;
    const loadButton=document.querySelector('[data-u6-load-source]');
    if(loadButton&&!u6AutoLoadRequested.has(id)){
      u6AutoLoadRequested.add(id);
      loadButton.click();
    }
  }
  document.querySelectorAll('[data-u6-review-account]').forEach(b=>b.addEventListener('click',()=>{
    u6AccountByScreen.set(currentScreen().id,b.dataset.u6ReviewAccount);render();
  }));
  document.querySelectorAll('[data-u6-review-answer]').forEach(field=>field.addEventListener('input',()=>{
    const screenId=currentScreen().id;
    const key=screenId+':'+(u6AccountByScreen.get(screenId)||'A');
    const answers=u6AnswersByScreen.get(key)||{};
    answers[field.dataset.u6ReviewAnswer]=field.value;
    u6AnswersByScreen.set(key,answers);
  }));
  document.querySelectorAll('[data-add-template]').forEach(b=>b.onclick=()=>{const s=createSmartTemplate(b.dataset.addTemplate);if(!s)return;lesson.screens.splice(selectedScreen+1,0,s);selectedScreen++;selectedBlock=0;markDirty();render()});
  document.querySelectorAll('[data-select-course]').forEach(button=>button.addEventListener('click',()=>{
    const id=button.dataset.selectCourse;
    if(!courseIsSelectable(id))return;
    const profile=COURSE_PROFILES.find(p=>p.id===id);
    if(!profile||!confirm('Start a NEW '+profile.label+' lesson? Your current lesson will remain a separate saved draft.'))return;
    try{snapshotDraft()}catch(e){status('Cannot preserve current draft: '+e.message);return;}
    lesson=createCourseDraft(id,modelCreateLesson);
    selectedScreen=selectedBlock=0;draftKey=`e-leap-studio-v1:${lesson.id}`;
    markDirty();render();
  }));
  document.querySelector('[data-draft-skill-filter]')?.addEventListener('change',e=>{draftSkillFilter=SKILL_TAGS.includes(e.target.value)?e.target.value:'';render();});
  document.querySelector('[data-skill-primary]')?.addEventListener('change',e=>{
    const primary=SKILL_TAGS.includes(e.target.value)?e.target.value:null;
    lesson.skillTags={primary,secondary:(lesson.skillTags?.secondary||[]).filter(x=>x!==primary)};markDirty();render();
  });
  document.querySelectorAll('[data-skill-secondary] input').forEach(box=>box.addEventListener('change',()=>{
    const picked=[...document.querySelectorAll('[data-skill-secondary] input:checked')].map(x=>x.value).filter(x=>SKILL_TAGS.includes(x));
    if(picked.length>3){box.checked=false;status('Choose up to three secondary skills.');return;}
    lesson.skillTags={primary:lesson.skillTags?.primary||null,secondary:picked};markDirty();render();
  }));
  document.querySelector('[data-handover-teacher]')?.addEventListener('click',async()=>{
    if(dirty||savingDraft){status('Save the draft first.');return;}
    const email=prompt('Teacher email (must have Studio access). A new draft owned by this Teacher is created; this draft and its history stay unchanged.');
    if(!email)return;
    try{
      const r=await fetch('/api/authoring/lessons',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'copy-to-teacher',draftId:openedServerDraftId,teacherEmail:email.trim()})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(d.error||('Copy failed ('+r.status+')'));
      status('Copied to Teacher as draft '+d.draftId+' (from revision '+d.copiedFrom.revision+'). The Teacher opens it from "Open saved draft".');
    }catch(e){status(e.message);}
  });
  document.querySelector('[data-skill-path]')?.addEventListener('change',e=>{
    if(resolveCourseProfile(lesson)?.kind!=='skills')return;
    const id=e.target.value;
    if(id&&!ADVANCED_SKILL_PATHS.some(x=>x.id===id))return;
    lesson.advancedSkillId=id||null;lesson.courseLibraryShellId=id||'advanced-skills';markDirty();render();
  });
  document.querySelector('[data-open-draft]')?.addEventListener('change',async e=>{
    const id=e.target.value;if(!id||id===lesson.id)return;
    try{
      snapshotDraft();
      const raw=localStorage.getItem('e-leap-studio-v1:'+id);
      const local=raw?JSON.parse(raw):null;
      let loaded=local;
      if(!hasLocalDocumentMedia(local)&&serverDraftIndex.some(d=>d.id===id)){
        const item=await saveService.loadDraft(id);
        loaded=item.draft;
        localStorage.setItem('e-leap-studio-server-revision:'+id,String(item.revision));
      }
      if(!loaded||loaded.id!==id||!Array.isArray(loaded.screens))throw Error('Saved draft unavailable.');
      lesson=normaliseCourseIdentity(modelEnsureLessonSchema(loaded));
      draftKey=`e-leap-studio-v1:${id}`;selectedScreen=selectedBlock=0;restoreDocumentMedia();
      localStorage.setItem(LAST_DRAFT_KEY,id);render();
    }catch(error){status('Cannot open draft: '+error.message)}
  });
  document.querySelector('[data-chatgpt-source]')?.addEventListener('change',e=>{chatgptIncludeSource=e.target.checked;});
  document.querySelector('[data-chatgpt-response]')?.addEventListener('input',e=>{chatgptResponseText=e.target.value;});
  document.querySelector('[data-chatgpt-note]')?.addEventListener('input',e=>{chatgptApprovalNote=e.target.value;});
  for(const [key,selector] of [['source','[data-chatgpt-approve-source]'],['media','[data-chatgpt-approve-media]'],['activities','[data-chatgpt-approve-activities]']]){
    document.querySelector(selector)?.addEventListener('change',e=>{chatgptApprovalChecks[key]=e.target.checked;});
  }
  async function sendChatGPTReview(download=false){
    try{
      const id=modelUid('review'); // Fresh ID invalidates earlier responses for this draft.
      const req=createReviewRequest(lesson,{
        requestId:id,includeSource:chatgptIncludeSource,
        sourcePages:pdfAiExtracted?.pages||[]
      });
      // Only explicit teacher action exports source. Original PDF and resource ZIP are never included.
      localStorage.setItem('e-leap-chatgpt-review-request:'+lesson.id,JSON.stringify(req));
      lesson.assistedAuthoring={...(lesson.assistedAuthoring||{}),pendingReviewId:id};
      snapshotDraft();
      const serialized=JSON.stringify(req,null,2);
      if(download){
        const blob=new Blob([serialized],{type:'application/json'});
        const a=document.createElement('a'),url=URL.createObjectURL(blob);
        a.href=url;a.download='eleap-review-'+lesson.id+'.json';a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
        chatgptMessage='Review request downloaded. Upload the JSON into ChatGPT for the three-role review.';
      }else{
        if(!navigator.clipboard?.writeText)throw Error('Browser clipboard unavailable. Use Download request JSON.');
        await navigator.clipboard.writeText(serialized);
        chatgptMessage='Review request copied. Paste it into ChatGPT and ask for one JSON reply matching responseContract.';
      }
    }catch(error){chatgptMessage='Review export failed: '+String(error?.message||error)}
    render();
  }
  document.querySelector('[data-native-brief]')?.addEventListener('input',e=>{nativeBrief=e.target.value;});
  document.querySelector('[data-native-range]')?.addEventListener('input',e=>{nativeRange=e.target.value;});
  document.querySelector('[data-native-duration]')?.addEventListener('input',e=>{nativeDuration=e.target.value;});
  document.querySelector('[data-native-covers]')?.addEventListener('input',e=>{nativeCovers=e.target.value;});
  document.querySelector('[data-native-request]')?.addEventListener('click',async()=>{
   try{
    const target=lesson;
    const response=await fetch('/api/studio-media',{credentials:'same-origin',cache:'no-store'});
    const data=await response.json();
    if(!response.ok||!data.ok||!Array.isArray(data.files))throw Error('Media library unavailable.');
    if(target!==lesson)throw Error('Active draft changed.');
    const combos=Object.entries(TEACHING_COMBOS).map(([id,spec])=>({id,label:spec.label,steps:createTeachingCombo(id)[0]?.combo?.steps?.map(x=>x.id)||[]}));
    const request=createNativeLessonRequest(lesson,{brief:nativeBrief,includeSource:chatgptIncludeSource,layouts:E_LEAP_LAYOUT_IDS,combos,files:data.files,functionalTemplates:Object.entries(FUNCTION_SLIDES).map(([type,spec])=>({type,variants:spec.variants,slots:spec.slots})),requestId:modelUid('native'),sourceRange:nativeRange,durationMinutes:Number(nativeDuration),coverCount:Number(nativeCovers)});
    localStorage.setItem('e-leap-native-plan:'+lesson.id,JSON.stringify(request.authoring));
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(request,null,2)],{type:'application/json'}));
    a.href=url;a.download='eleap-native-request-'+lesson.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    chatgptMessage='Complete lesson request downloaded. Import the returned native package.';
   }catch(error){chatgptMessage='Complete request failed: '+error.message;}
   render();
  });
  document.querySelector('[data-chatgpt-send]')?.addEventListener('click',()=>sendChatGPTReview(false));
  document.querySelector('[data-chatgpt-download]')?.addEventListener('click',()=>sendChatGPTReview(true));
  document.querySelector('[data-chatgpt-file]')?.addEventListener('change',async event=>{
    const file=event.target.files?.[0];if(!file)return;
    if(file.size>350000||(!file.name.toLowerCase().endsWith('.json')&&file.type!=='application/json')){
      chatgptMessage='Only JSON responses of up to 350 KB can be imported.';render();return;
    }
    try{chatgptResponseText=await file.text();chatgptMessage='JSON loaded. Select Import AI Lesson to validate and preview.';}
    catch(error){chatgptMessage='Cannot read response JSON: '+error.message}
    render();
  });
  document.querySelector('[data-chatgpt-import]')?.addEventListener('click',()=>{
    try{
      const raw=chatgptResponseText.trim();
      if(!raw||raw.length>350000)throw Error('Paste one structured JSON response under 350 KB.');
      const requestRaw=localStorage.getItem('e-leap-chatgpt-review-request:'+lesson.id);
      if(!requestRaw)throw Error('Review request missing on this device. Export the review request first.');
      const request=JSON.parse(requestRaw);
      const response=JSON.parse(raw);
      const issues=validateChatGPTResponse(response,request);
      if(issues.length)throw Error(issues.slice(0,8).join('; '));
      const draft=importChatGPTResponse(lesson,response,request,{
        createScreen:modelCreateScreen,createBlock:modelCreateBlock});
      if(!draft.ok)throw Error(draft.issues.join('; '));
      if(!confirm('Replace this draft’s slide contents with the imported ChatGPT revision? Original revision will be kept for restoration.'))return;
      snapshotDraft();lesson=draft.lesson;selectedScreen=selectedBlock=0;
      chatgptResponseText='';chatgptApprovalChecks={source:false,media:false,activities:false};chatgptApprovalNote='';
      chatgptMessage='Imported revision '+draft.revision+'. Review all three AI reports, original textbook and media. Publishing stays blocked.';
      markDirty();render();
    }catch(error){chatgptMessage='Import rejected: '+String(error?.message||error);render();}
  });
  document.querySelector('[data-chatgpt-revert]')?.addEventListener('click',()=>{
    const restored=revertChatGPTRevision(lesson);
    if(!restored.ok){chatgptMessage=restored.issues.join('; ');render();return;}
    if(!confirm('Restore the previous lesson revision?'))return;
    snapshotDraft();lesson=restored.lesson;selectedScreen=selectedBlock=0;
    chatgptMessage='Previous revision restored. Teacher approval must be repeated.';
    markDirty();render();
  });
  document.querySelector('[data-chatgpt-approve]')?.addEventListener('click',()=>{
    try{
      const approved=recordTeacherReview(lesson,{
       verifiedSource:chatgptApprovalChecks.source,verifiedMedia:chatgptApprovalChecks.media,
       verifiedActivities:chatgptApprovalChecks.activities,comment:chatgptApprovalNote.trim()});
      lesson=approved;chatgptMessage='Teacher review recorded for Preview only. Final Publish remains disabled pending runtime QA.';
      markDirty();render();
    }catch(error){chatgptMessage='Approval not recorded: '+error.message;render();}
  });
  document.querySelector('[data-pdf-ai-file]')?.addEventListener('change',e=>{
    pdfAiFile=e.target.files?.[0]||null;pdfAiExtracted=null;pdfAiSourceGate=null;pdfAiBatchPlan=null;
    pdfAiMessage=pdfAiFile?'PDF selected. Choose lesson pages and extract text.':'No PDF selected.';render();
  });
  document.querySelector('[data-pdf-ai-start]')?.addEventListener('change',e=>{pdfAiStart=Number(e.target.value);pdfAiExtracted=null;});
  document.querySelector('[data-pdf-ai-end]')?.addEventListener('change',e=>{pdfAiEnd=Number(e.target.value);pdfAiExtracted=null;});
  document.querySelector('[data-pdf-ai-passages]')?.addEventListener('change',e=>{pdfAiExpectedPassages=Number(e.target.value)||0;pdfAiSourceGate=null;pdfAiExtracted=null;});
  document.querySelector('[data-pdf-ai-rights]')?.addEventListener('change',e=>{pdfAiRights=e.target.checked;});
  document.querySelector('[data-pdf-ai-consent]')?.addEventListener('change',e=>{pdfAiConsent=e.target.checked;});
  document.querySelector('[data-pdf-ai-extract]')?.addEventListener('click',async()=>{
    if(pdfAiBusy)return;
    if(!pdfAiFile){pdfAiMessage='Select a PDF file first.';render();return;}
    pdfAiBusy=true;pdfAiMessage='Extracting PDF text in your browser…';render();
    try{pdfAiExtracted=await inspectPdfLesson(pdfAiFile,{startPage:pdfAiStart,endPage:pdfAiEnd});
      pdfAiSourceGate=assessExtractedSource(pdfAiExtracted.pages,{expectedPassages:pdfAiExpectedPassages});
      pdfAiMessage=pdfAiSourceGate.ok?'PDF text extracted. Teacher must verify all passages, images, and tasks.':'Source incomplete. Fix page selection or OCR before generation.';}
    catch(error){pdfAiExtracted=null;pdfAiSourceGate=null;pdfAiMessage=String(error?.message||'PDF extraction failed');}
    finally{pdfAiBusy=false;render();}
  });
  document.querySelector('[data-pdf-ai-generate]')?.addEventListener('click',async()=>{
    if(pdfAiBusy||!pdfAiExtracted||pdfAiSourceGate?.ok!==true||pdfAiCapability?.configured!==true)return;
    if(!pdfAiRights||!pdfAiConsent){pdfAiMessage='Please confirm material rights and AI transmission consent.';render();return;}
    if(!resolveCourseProfile(lesson)||!courseIsSelectable(lesson.courseProfileId)){pdfAiMessage='Select an active textbook or skills library.';render();return;}
    pdfAiBusy=true;pdfAiMessage='Running Academic → Visual → Critical Review AI (Preview only)…';render();
    try{
      const output=await requestPdfAiLesson({pages:pdfAiExtracted.pages,courseProfileId:lesson.courseProfileId,
        focus:adaptiveFocus,rightsConfirmed:pdfAiRights,aiTransmissionConsent:pdfAiConsent});
      const next=toUnverifiedLessonDraft(output,lesson.courseProfileId,{
        pdfName:pdfAiFile?.name,sourcePages:pdfAiExtracted.pages.map(x=>x.page)});
      if(!confirm('AI has created an unverified draft. Save the existing lesson and open this new draft?'))return;
      snapshotDraft();lesson=next;draftKey='e-leap-studio-v1:'+lesson.id;selectedScreen=selectedBlock=0;
      pdfAiMessage='AI draft created. Review original exercises, citations, images, and audio before any use.';
      markDirty();
    }catch(error){pdfAiMessage=String(error?.message||'AI generation failed safely');}
    finally{pdfAiBusy=false;render();}
  });
  document.querySelector('[data-pdf-ai-batch-ranges]')?.addEventListener('input',e=>{
    pdfAiBatchRanges=e.target.value;pdfAiBatchPlan=null;
  });
  document.querySelector('[data-pdf-ai-batch-plan]')?.addEventListener('click',()=>{
    pdfAiBatchPlan=parseLessonRanges(pdfAiBatchRanges,{maxJobs:3,maxPagesPerJob:12});
    pdfAiBatchMessage=pdfAiBatchPlan.ok?'Review ranges and source pages before confirming a paid run.':
      pdfAiBatchPlan.errors.join('; ');
    render();
  });
  document.querySelector('[data-pdf-ai-batch-run]')?.addEventListener('click',async()=>{
    if(pdfAiBusy||!pdfAiFile)return;
    const gate=validateBatchForPaidRun(pdfAiBatchPlan,{
      confirmed:pdfAiRights&&pdfAiConsent,providerConfigured:pdfAiCapability?.configured===true,
      budgetVerified:pdfAiCapability?.budgetVerified===true
    });
    if(!gate.allowed){pdfAiBatchMessage=gate.errors.join('; ');render();return;}
    if(pdfAiBatchPlan.jobs.length>(pdfAiCapability?.dailyLimit||1)){
      pdfAiBatchMessage='This batch exceeds the Preview daily AI request cap. Use fewer lessons.';render();return;
    }
    if(!confirm('Run '+pdfAiBatchPlan.jobs.length+' lessons using the configured AI Gateway budget? AI charges may apply.'))return;
    pdfAiBusy=true;pdfAiBatchMessage='Beginning batch. Completed lessons will require teacher review.';render();
    const current=lesson,currentKey=draftKey;
    try{
      const output=await runLessonBatch(pdfAiBatchPlan,{
        extract:async job=>{
          const scan=await inspectPdfLesson(pdfAiFile,{startPage:job.startPage,endPage:job.endPage});
          const gate=assessExtractedSource(scan.pages);
          if(!gate.ok)throw Error(gate.errors.join('; '));
          return scan;
        },
        generate:async job=>{
          const result=await requestPdfAiLesson({
            pages:job.pages,courseProfileId:current.courseProfileId,focus:adaptiveFocus,
            rightsConfirmed:pdfAiRights,aiTransmissionConsent:pdfAiConsent
          });
          const draft=toUnverifiedLessonDraft(result,current.courseProfileId,{
            pdfName:pdfAiFile.name,sourcePages:job.pages.map(p=>p.page)});
          lesson=draft;draftKey='e-leap-studio-v1:'+draft.id;
          snapshotDraft();
          lesson=current;draftKey=currentKey;
          return result;
        },
        onUpdate:({job,status})=>{pdfAiBatchMessage='Lesson '+job.index+': '+status;}
      });
      pdfAiBatchMessage=output.completed+' review drafts saved locally. '+
        (output.halted?'Batch stopped at first failure. ':'')+'Open saved draft to review source and media.';
    }catch(error){pdfAiBatchMessage='Batch halted: '+String(error?.message||error)}
    finally{lesson=current;draftKey=currentKey;pdfAiBusy=false;render();}
  });
  document.querySelector('[data-adaptive-focus]')?.addEventListener('change',e=>{adaptiveFocus=e.target.value;adaptivePlan=null;render();});
  document.querySelector('[data-adaptive-plan]')?.addEventListener('click',()=>{
    const taskKind=document.querySelector('[data-adaptive-kind]')?.value||'';
    const minutes=Number(document.querySelector('[data-adaptive-minutes]')?.value)||null;
    const learnerCount=Number(document.querySelector('[data-adaptive-learners]')?.value)||null;
    adaptivePlan={...suggestCoursePlan({courseProfileId:lesson.courseProfileId,focus:adaptiveFocus,taskKind,minutes,learnerCount,source:sourceFromNativeDraft(lesson,adaptiveFocus)}),taskKind,minutes,learnerCount,lessonId:lesson.id};
    render();
  });
  document.querySelectorAll('[data-path]').forEach(el=>el.addEventListener('input',()=>{if(!['teacher','admin'].includes(previewRole))return;if(['screen.layout','screen.visualVariant'].includes(el.dataset.path)){refineDesign(el.dataset.path==='screen.layout'?'layout':'variant',el.value);return;}applyPath(el.dataset.path,el.type==='number'?Number(el.value):el.value);invalidateImportedReview();markDirty();renderSoft()}));
  document.querySelectorAll('[contenteditable="true"][data-edit]').forEach(el=>{const initial=el.textContent;el.addEventListener('blur',()=>{if(!['teacher','admin'].includes(previewRole)||!el.isConnected||el.textContent===initial)return;const key=el.dataset.edit;if(key==='screen-title')currentScreen().title=el.textContent.trim();if(key==='screen-instruction')applyPath('screen.instruction',el.textContent.trim());if(key==='block-text'){const b=currentScreen().blocks[Number(el.closest('[data-block]')?.dataset.block)];if(b?.type==='text')b.content.text=el.textContent.trim();}invalidateImportedReview();markDirty();});});
  document.querySelector('[data-add-slide]')?.addEventListener('click',()=>{lesson.screens.splice(selectedScreen+1,0,newScreen());selectedScreen++;selectedBlock=0;markDirty();render()});
  document.querySelector('[data-duplicate-slide]')?.addEventListener('click',()=>{const c=clone(currentScreen());c.id=uid('screen');c.blocks.forEach(b=>{b.id=uid('block');if(b.activity)b.activity.id=uid('activity')});lesson.screens.splice(selectedScreen+1,0,c);selectedScreen++;markDirty();render()});
  document.querySelector('[data-delete-slide]')?.addEventListener('click',()=>{if(lesson.screens.length<=1)return;lesson.screens.splice(selectedScreen,1);selectedScreen=Math.max(0,selectedScreen-1);selectedBlock=0;markDirty();render()});
  document.querySelector('[data-slide-up]')?.addEventListener('click',()=>move(lesson.screens,selectedScreen,-1,()=>selectedScreen--));
  document.querySelector('[data-slide-down]')?.addEventListener('click',()=>move(lesson.screens,selectedScreen,1,()=>selectedScreen++));
  document.querySelector('[data-duplicate-block]')?.addEventListener('click',()=>{const c=clone(currentBlock());c.id=uid('block');if(c.activity)c.activity.id=uid('activity');currentScreen().blocks.splice(selectedBlock+1,0,c);selectedBlock++;markDirty();render()});
  document.querySelector('[data-delete-block]')?.addEventListener('click',()=>{if(currentScreen().blocks.length<=1)return;currentScreen().blocks.splice(selectedBlock,1);selectedBlock=Math.max(0,selectedBlock-1);markDirty();render()});
  document.querySelector('[data-block-up]')?.addEventListener('click',()=>move(currentScreen().blocks,selectedBlock,-1,()=>selectedBlock--));
  document.querySelector('[data-block-down]')?.addEventListener('click',()=>move(currentScreen().blocks,selectedBlock,1,()=>selectedBlock++));
  document.querySelector('[data-save]')?.addEventListener('click',saveDraft);
  document.querySelector('[data-export]')?.addEventListener('click',exportJSON);
  document.querySelector('[data-quality]')?.addEventListener('click',()=>document.querySelector('[data-quality-panel]').classList.add('open'));
  document.querySelector('[data-close-quality]')?.addEventListener('click',()=>document.querySelector('[data-quality-panel]').classList.remove('open'));
  document.querySelector('[data-publish]')?.addEventListener('click',async()=>{if(await publishCourseDraft())return;const blocking=runQuality().filter(x=>x[0]==='error');status(blocking.length?`Fix ${blocking.length} blocking issue(s) before publish`:(verifiedUser?.role==='admin'?'Publishing candidate…':'Publish request staged for review'));if(blocking.length){document.querySelector('[data-quality-panel]').classList.add('open')}else if(verifiedUser?.role==='admin'){saveService.publish(lesson).then(()=>status('Server acknowledged publication request. Verify the published version before sharing.')).catch(error=>{status('Publish failed: '+error.message);document.querySelector('[data-quality-panel]')?.classList.add('open')})}});
  document.querySelector('[data-new]')?.addEventListener('click',()=>{
    const profile=resolveCourseProfile(lesson);
    if(!profile||!courseIsSelectable(profile.id)){status('Choose a valid Course Profile to create a new lesson.');return;}
    if(!confirm('Start a NEW '+profile.label+' lesson? Your current draft remains saved locally.'))return;
    try{snapshotDraft()}catch(e){status('Cannot preserve current draft: '+e.message);return;}
    lesson=createCourseDraft(profile.id,modelCreateLesson);
    selectedScreen=selectedBlock=0;draftKey=`e-leap-studio-v1:${lesson.id}`;markDirty();render();
  });
  document.querySelector('[data-duplicate-lesson]')?.addEventListener('click',()=>{lesson=modelDuplicateLesson(lesson);draftKey=`e-leap-studio-v1:${lesson.id}`;markDirty();render()});
}
function invalidateImportedReview(){
 const r=lesson.assistedAuthoring;if(r){r.teacherApproved=false;r.sourceVerified=false;r.status='teacher-review-required';}
}
function renderSoft(){/* Inputs remain active; full render happens on structural actions or blur. */}
function move(arr,index,delta,after){const to=index+delta;if(to<0||to>=arr.length)return;[arr[index],arr[to]]=[arr[to],arr[index]];after();markDirty();render()}
function applyPath(path,value){
  if(path==='theme.preset'){lesson.theme=applyThemePreset(lesson.theme,value);render();return}
  if(path==='screen.visualVariant'){const result=setVisualVariant(currentScreen(),value);if(result.ok){lesson.screens[selectedScreen]=result.screen;render()}return}
  if(path==='lesson.deliveryPolicy'){lesson.deliveryPolicy=normaliseDeliveryPolicy({id:value});render();return}
  const b=currentBlock(),a=b?.activity;
  if(path==='lesson.title')lesson.title=value;else if(path==='lesson.courseLabel')return;else if(path==='lesson.lessonNumber'){if(lesson.courseLessonKey)return;lesson.lessonNumber=value;}
  if(['lesson.title','lesson.lessonNumber'].includes(path)&&lesson.screens?.[0])syncCoverMetadata(lesson.screens[0],lesson,{initial:true});
  if(path.startsWith('theme.'))lesson.theme[path.split('.')[1]]=value;else if(path==='screen.stage')currentScreen().stage=value;else if(path==='screen.learningPhase')currentScreen().learningPhase=value;else if(path==='screen.title')currentScreen().title=value;else if(path==='screen.instruction'){const s=currentScreen(),step=comboStep(s);s.instruction=value;if(step&&!s.sourceReviewDraft)step.instruction=value;}else if(path==='screen.teacherNotes')currentScreen().teacherNotes=value;else if(path==='screen.layout')currentScreen().layout=value;
  else if(path==='block.content.text')b.content.text=value;else if(path==='block.content.role')b.content.role=value;else if(path.startsWith('block.content.'))b.content[path.split('.')[2]]=value;
  else if(path==='block.vocabulary')b.content.items=parseLines(value,3).map(x=>({word:x[0],meaning:x[1],example:x[2]}));else if(path==='block.grammarExamples')b.content.examples=value.split('\n').map(x=>x.trim()).filter(Boolean);
  else if(path==='activity.assessment'){if(['graded','ungraded'].includes(value))a.assessment=value;else delete a.assessment;}else if(path==='activity.prompt')a.prompt=value;else if(path==='activity.points')a.points=Number(value)||0;else if(path==='activity.placeholder')a.placeholder=value;else if(path==='activity.rubric')a.rubric=value;else if(path==='activity.modelAnswer')a.modelAnswer=value;else if(path==='activity.maxSeconds')a.maxSeconds=Number(value)||120;
  else if(path==='activity.options')a.options=parseLines(value,2).map((x,i)=>({id:x[0]||String.fromCharCode(65+i),label:x[1]||x[0]}));else if(path==='activity.answerKey')a.answerKey=value.split(',').map(x=>x.trim()).filter(Boolean);
  else if(path==='activity.fillItems')a.items=parseLines(value,2).map((x,i)=>({id:String(i+1),prompt:x[0],answers:(x[1]||'').split(';').map(y=>y.trim()).filter(Boolean)}));else if(path==='activity.pairs')a.pairs=parseLines(value,2).map((x,i)=>({id:String(i+1),left:x[0],right:x[1]}));
  else if(path==='activity.orderItems'){a.items=value.split('\n').map((x,i)=>({id:String(i+1),text:x.trim()})).filter(x=>x.text);a.answerKey=a.items.map(x=>x.id)}else if(path==='activity.categories')a.categories=value.split('\n').map(x=>x.trim()).filter(Boolean);else if(path==='activity.categoryItems')a.items=parseLines(value,2).map((x,i)=>({id:String(i+1),text:x[0],category:x[1]}));
  else if(path==='activity.media.assetId'){a.media=a.media||{};a.media.assetId=value||null}else if(path==='activity.media.src'){a.media=a.media||{};a.media.src=value}else if(path==='activity.revealItems')a.items=parseLines(value,2).map(x=>({question:x[0],answer:x[1]}));
}
function parseLines(value,n){return parsePipeLines(value,n)}
function exportJSON(){const blob=new Blob([JSON.stringify(lesson,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${(lesson.lessonNumber||'lesson').replace(/[^a-z0-9._-]+/gi,'-')}-lesson.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
function typeLabel(type){return E_LEAP_ACTIVITY_TYPES[type]?.label||({'text':'Text','image':'Image','audio':'Audio','video':'Video','vocabulary':'Vocabulary','grammar-note':'Grammar note'}[type]||type)}
function cap(s){return String(s||'').replace(/(^|[-_ ])\w/g,m=>m.toUpperCase())}
function safeColor(v,f){return /^#[0-9a-f]{6}$/i.test(String(v||''))?v:f}
function cssFont(v){return /[^a-zA-Z0-9 -]/.test(String(v||''))?'Poppins,Inter,sans-serif':`"${v}",Poppins,Inter,sans-serif`}
