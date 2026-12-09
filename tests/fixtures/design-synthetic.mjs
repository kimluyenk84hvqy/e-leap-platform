/* Synthetic lesson design (invented content, no book text) that passes every check. */
const A=(id,o)=>({id,title:id,bookRefs:[],skill:'reading',phase:'while',objective:'o',content:'c',method:'m',procedure:'p',interaction:'pairs',output:'out',assessment:'key check',minutes:10,outcomes:['LO1'],
  detail:{languageGuidance:{patterns:['I think the main idea is ...','The writer says ...'],vocab:['bridge','river']},modelAnswer:'I think the main idea is that the bridge crosses the river. The writer says it is old.',
    instruction:'Read the text and match each paragraph with a heading.',keys:[{item:1,answer:'B',source:'answer key p.10'}],ccq:[]},...o});
export function goodDesign(){
  const acts=[A('Pre',{kind:'pretest',minutes:3,skill:'integrated',phase:null}),A('Aims',{kind:'aims',minutes:3}),
    A('R1',{phase:'pre',bookRefs:['E1'],minutes:20}),A('R2',{phase:'while',bookRefs:['E2'],minutes:40}),A('R3',{phase:'post',bookRefs:['E3'],minutes:40}),
    A('G1',{skill:'grammar',phase:null,bookRefs:['E4'],minutes:30,detail:{languageGuidance:{patterns:['If it rains, we stay in.'],vocab:['rain','stay']},modelAnswer:'If it rains, we stay in the house.',instruction:'Complete the sentences with the correct form.',keys:[{item:1,answer:'rains',source:'answer key p.11'}],ccq:['Is the rain certain?']}}),
    A('Post',{kind:'posttest',minutes:2,skill:'integrated',phase:null}),A('HW',{kind:'homework',minutes:2})];
  const tot=acts.reduce((s,a)=>s+a.minutes,0); acts[3].minutes+=180-tot;
  return {schema:'eleap-lesson-design-v1',config:{profile:'bg-180',totalMinutes:180,prePost:{required:true,preMinutes:3,postMinutes:2,source:'lesson'},requiredKinds:['aims','homework']},
    analysis:{inventory:['E1','E2','E3','E4'].map(id=>({id,skill:'reading',page:10,purpose:'x'}))},
    outcomes:[{id:'LO1',text:'Identify the main idea of each paragraph.',criteria:'3 of 4 headings matched',domain:'S'},{id:'LO2',text:'Use if-clauses to describe plans.',criteria:'4 of 5 sentences correct',domain:'K'},{id:'LO3',text:'Share ideas politely with a partner.',criteria:'Uses two polite phrases',domain:'A'}],
    methods:[{content:'reading',method:'jigsaw',organisation:'groups of 4',reason:'information gap'}],
    activities:acts.map(a=>(a.id==='R1'||a.id==='G1')?{...a,outcomes:['LO1','LO2','LO3']}:a),
    materials:{worksheets:[{activityId:'R1',text:'1. Match the paragraph with a heading.'}]},
    assessment:{pre:{skills:['reading'],items:5},post:{skills:['reading'],items:5},rubrics:[]},
    review:{answers:Object.fromEntries(['q1','q2','q3','q4','q5','q6','q7','q8','q9'].map(q=>[q,{ok:true}]))},
    storyboard:acts.map(a=>({activityId:a.id,visuals:[{name:'p',source:'own',licence:'CC0'}],interactive:true,reveal:['hint','answer']})),
    qa:{checks:['buttons','speaker-notes','dry-run'].map(id=>({id,ok:true}))},gates:{}};
}
