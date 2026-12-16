/*
 * Stamps a unique release id into the Service Worker on every Netlify deploy.
 *
 * Browsers only install a new Service Worker when the bytes of
 * /service-worker.js change. Stamping the deploy's commit + deploy id makes
 * every deployment produce a new worker automatically, so installed PWAs pick
 * up the new HTML, JS, CSS and visuals (and purge the old caches) without
 * anyone having to bump a version by hand or reinstall the app.
 *
 * The same id is written into /src/shared/cache-lifecycle.js, whose cache
 * name must equal the worker's.
 *
 * This script never fails the build: when it cannot stamp, the files keep
 * their committed version and the deployment proceeds normally.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS = ['service-worker.js', 'src/shared/cache-lifecycle.js'];
const PATTERN = /const CIDMAP_RELEASE = '[^']*';/;

function releaseId() {
  const commit = String(process.env.COMMIT_REF || '').slice(0, 10);
  const deploy = String(process.env.DEPLOY_ID || process.env.BUILD_ID || '').slice(-8);
  const raw = [commit, deploy].filter(Boolean).join('-') || Date.now().toString(36);
  return raw.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40) || 'release';
}

try {
  const id = releaseId();
  for (const relative of TARGETS) {
    const file = path.join(root, relative);
    const source = await readFile(file, 'utf8');
    if (!PATTERN.test(source)) {
      console.warn(`[stamp-release] marker not found in ${relative}, left unchanged`);
      continue;
    }
    await writeFile(file, source.replace(PATTERN, `const CIDMAP_RELEASE = '${id}';`));
    console.log(`[stamp-release] ${relative} -> ${id}`);
  }
} catch (error) {
  console.warn('[stamp-release] skipped:', error?.message || error);
}
