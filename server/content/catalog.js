/* Server view of the Courses tree: static catalogs + acceptance-only test shells
 * (verified Preview only) + the stored overlay that Teachers/Admins edit. */
import {isBoundToExpectedPreviewDatabase} from '../_research-db.js';
import {mergeShells,applyShellOverlay} from '../../assets/js/authoring/destination-catalog.js';
import baseShells from '../../data/shells.json' with {type:'json'};
import courseShells from '../../data/course-shells.json' with {type:'json'};
import acceptanceShells from '../../data/acceptance/esp-test-shells.json' with {type:'json'};

/* Test content (ESP "TEST" units/lessons) exists only on the verified Preview deployment. */
export function acceptanceEnabled(env=process.env){
  return env.VERCEL_ENV==='preview'&&isBoundToExpectedPreviewDatabase()===true;
}
export function staticShells(acceptance=acceptanceEnabled()){
  return mergeShells(baseShells.shells,courseShells.shells,acceptance?acceptanceShells.shells:[]);
}
export async function ensureShellStore(sql){
  await sql`CREATE TABLE IF NOT EXISTS platform_shell_state (
    scope TEXT PRIMARY KEY,
    shells JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_by UUID,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
}
export async function loadOverlay(sql){
  const rows=await sql`SELECT shells,updated_at::text AS version FROM platform_shell_state WHERE scope='global' LIMIT 1`;
  // version = exact timestamp text, used for optimistic concurrency on writes.
  return {shells:Array.isArray(rows[0]?.shells)?rows[0].shells:[],updatedAt:rows[0]?.version||null};
}
/* Overlay entries replace or extend static shells field by field (same rule as the browser). */
export const applyOverlay=applyShellOverlay;
export function fullCatalog(overlay,acceptance=acceptanceEnabled()){
  return applyOverlay(staticShells(acceptance),overlay);
}
