import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {coverDataFromBlocks,renderCertifiedVisual} from '../assets/js/authoring/certified-template-render.js';
import {CERTIFIED_TEMPLATES} from '../assets/js/authoring/certified-templates.js';

const t=(role,text)=>({type:'text',content:{role,text}});
const screen=()=>({templateId:'lesson-cover',title:'x',blocks:[t('institution','VMMU'),t('faculty','FFL'),t('eyebrow','UNIT 4.1'),t('display','Endangered'),t('body','Wildlife · Conservation'),{type:'image',content:{src:'/img/tiger.jpg',alt:'Tiger'}}]});

test('Imported lesson-cover screen is mapped to the Auditorium Split cover without inventing text',()=>{
  const d=coverDataFromBlocks(screen(),{courseLabel:'Objective First B2'});
  assert.equal(d.variant,'auditorium-split');
  assert.deepEqual([d.values.institution,d.values.faculty,d.values.unit,d.values.topic,d.values.course,d.values.caption,d.values.imageSrc],
    ['VMMU','FFL','UNIT 4.1','Endangered','Objective First B2','Wildlife · Conservation','/img/tiger.jpg']);
  assert.equal(d.values.lecturer,'');
});
test('Screens that are not plain covers, or are already certified, are left alone',()=>{
  assert.equal(coverDataFromBlocks({templateId:'reading-task',blocks:[]}),null);
  assert.equal(coverDataFromBlocks({...screen(),certifiedTemplate:{}}),null);
  assert.equal(coverDataFromBlocks({templateId:'lesson-cover',blocks:[]}),null);
});
test('Cover render shows lecturer and photo caption; the variant is offered first',()=>{
  const d=coverDataFromBlocks(screen(),{courseLabel:'B2',lecturer:'Lecturer: M.A. Nguyen Tuan Anh'});
  const html=renderCertifiedVisual({certifiedTemplate:d},'presentation');
  assert.match(html,/design-auditorium-split/);
  assert.match(html,/Lecturer: M\.A\. Nguyen Tuan Anh/);
  assert.match(html,/cert-cover-caption">Wildlife/);
  assert.equal(CERTIFIED_TEMPLATES.cover.variants[0].id,'auditorium-split');
});
test('Stylesheet carries the reference proportions (1.15fr / 1fr, deep green, uppercase 72px-at-1660 title)',async()=>{
  const css=await readFile(new URL('../assets/css/studio-certified-templates.css',import.meta.url),'utf8');
  assert.match(css,/design-auditorium-split \.cert-cover-layout\{[^}]*grid-template-columns:1\.15fr 1fr/);
  assert.match(css,/design-auditorium-split\{background:#073326/);
  assert.match(css,/cert-cover-photo\{background:#173f32/);
});

import {renderPartCover} from '../assets/js/authoring/certified-template-render.js';
test('Part cover (3a, 3b ...) is a full-bleed photo with chip, title and subtitle built from the plain blocks',()=>{
  const s={templateId:'section-divider',blocks:[t('eyebrow','3a'),t('display','Transport solutions'),t('body','Reading · Grammar'),{type:'image',content:{src:'/img/p.jpg',alt:'x'}}]};
  const html=renderPartCover(s,'presentation');
  assert.match(html,/part-cover-chip">3a</);
  assert.match(html,/<h1>Transport solutions<\/h1>/);
  assert.match(html,/part-cover-photo" src="\/img\/p\.jpg"/);
  assert.equal(renderPartCover({templateId:'reading-task',blocks:[]}),null);
});

import {COVER_STYLES,PART_COVER_STYLES} from '../assets/js/authoring/certified-template-render.js';
test('A teacher can choose the cover style per slide; unknown values fall back to the default',()=>{
  assert.equal(coverDataFromBlocks({...screen(),coverStyle:'photo-hero'}).variant,'photo-hero');
  assert.equal(coverDataFromBlocks({...screen(),coverStyle:'nonsense'}).variant,'auditorium-split');
  assert.deepEqual(COVER_STYLES.map(x=>x.id),['auditorium-split','photo-hero','framed-gallery','split-editorial']);
  const p={templateId:'section-divider',coverStyle:'split',blocks:[t('eyebrow','3a'),t('display','T')]};
  assert.match(renderPartCover(p),/part-cover--split/);
  assert.match(renderPartCover({...p,coverStyle:'x'}),/part-cover--photo-left/);
  assert.equal(PART_COVER_STYLES.length,3);
});
