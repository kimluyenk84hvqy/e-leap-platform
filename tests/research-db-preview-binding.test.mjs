import test from 'node:test';
import assert from 'node:assert/strict';
import {researchDatabaseVariable, isBoundToExpectedPreviewDatabase} from '../server/_research-db.js';

const GOOD='postgresql://u:p@ep-square-term-b35ucjfc-pooler.example.neon.tech/neondb';
const OTHER='postgresql://u:p@ep-other.example.neon.tech/neondb';

test('Preview prefers its dedicated database over the integration variable',()=>{
  assert.equal(researchDatabaseVariable({
    VERCEL_ENV:'preview', ELEAP_PREVIEW_DATABASE_URL:GOOD, RESEARCH_DB_URL_DATABASE_URL:OTHER
  }),'ELEAP_PREVIEW_DATABASE_URL');
});

test('Production ignores the Preview database variable',()=>{
  assert.equal(researchDatabaseVariable({
    VERCEL_ENV:'production', ELEAP_PREVIEW_DATABASE_URL:GOOD, DATABASE_URL:OTHER
  }),'DATABASE_URL');
});

test('Legacy variable order is preserved without a Preview override',()=>{
  assert.equal(researchDatabaseVariable({
    VERCEL_ENV:'preview', RESEARCH_DB_URL_DATABASE_URL:GOOD, DATABASE_URL:OTHER
  }),'RESEARCH_DB_URL_DATABASE_URL');
});

test('Binding rejects an override that points to a different Neon endpoint',t=>{
  const original={VERCEL_ENV:process.env.VERCEL_ENV,ELEAP_PREVIEW_DATABASE_URL:process.env.ELEAP_PREVIEW_DATABASE_URL};
  t.after(()=>{
    for(const [key,value] of Object.entries(original)){
      if(value===undefined)delete process.env[key];
      else process.env[key]=value;
    }
  });
  process.env.VERCEL_ENV='preview';
  process.env.ELEAP_PREVIEW_DATABASE_URL=OTHER;
  assert.equal(isBoundToExpectedPreviewDatabase(),false);
  process.env.ELEAP_PREVIEW_DATABASE_URL=GOOD;
  assert.equal(isBoundToExpectedPreviewDatabase(),true);
});
