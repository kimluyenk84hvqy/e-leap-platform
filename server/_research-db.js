import { neon } from '@neondatabase/serverless';

let sqlClient = null;

const connectionKeys = [
  'RESEARCH_DB_URL_DATABASE_URL',
  'RESEARCH_DB_URL_POSTGRES_URL',
  'RESEARCH_DB_URL',
  'DATABASE_URL',
  'POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'NEON_DATABASE_URL'
];

export function researchDatabaseVariable(env = process.env) {
  if (env.VERCEL_ENV === 'preview' && env.ELEAP_PREVIEW_DATABASE_URL) {
    return 'ELEAP_PREVIEW_DATABASE_URL';
  }
  return connectionKeys.find(key => env[key]) ?? null;
}

function getConnectionString() {
  const key = researchDatabaseVariable();
  return key ? process.env[key] : null;
}

export function getResearchDb() {
  const connectionString = getConnectionString();

  if (!connectionString) {
    throw new Error('Missing E-LEAP research database connection URL');
  }

  if (!sqlClient) {
    sqlClient = neon(connectionString);
  }

  return sqlClient;
}

// Preview-only endpoint attestation. Returns a boolean; never exposes credentials
// or the hostname. The checked variable follows precisely getResearchDb() selection.
export function isBoundToExpectedPreviewDatabase(){
  if(process.env.VERCEL_ENV!=='preview')return null;
  try{
    const host=new URL(getConnectionString()).hostname.toLowerCase();
    // Unique to Neon branch br-holy-surf-b3fhwfih, including read-write,
    // pooled and Neon compute-binding host variants.
    const expected = process.env.ELEAP_PREVIEW_EXPECTED_ENDPOINT || 'ep-square-term-b35ucjfc';
    if (!/^ep-[a-z0-9-]+$/.test(expected)) return false;
    return (host.startsWith(expected + '-') || host.startsWith(expected + '.')) &&
      host.endsWith('.neon.tech');
  }catch{return false;}
}

export function researchDbAvailable() {
  return Boolean(getConnectionString());
}
