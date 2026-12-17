// Release version. Two parts:
//  - the `v62-…` prefix: bumped by hand when the precache list changes;
//  - CIDMAP_RELEASE: stamped automatically on EVERY Netlify deploy by
//    /scripts/stamp-release.mjs (commit + deploy id). The byte change makes
//    installed PWAs fetch, install and activate the new worker on each
//    deployment — even when nobody bumped a version by hand — which then
//    purges every older cidmap-cache-* entry (old HTML, JS, CSS, visuals).
// The same stamp is written into /src/shared/cache-lifecycle.js.
const CIDMAP_RELEASE = 'dev';
const SW_VERSION = `v64-release-cache-first-${CIDMAP_RELEASE}`;
const CACHE_NAME = `cidmap-cache-${SW_VERSION}`;
const DOCUMENT_NETWORK_TIMEOUT_MS = 3500;
const NETWORK_TIMEOUT_MS = 1400;
// HTML and JS are network-first; slow networks fall back to the cache.
// The versioned stylesheet is served from the cache at once and refreshed in
// the background (stale-while-revalidate): it is never downloaded again on
// the critical path, and stays available offline.
const CODE_NETWORK_TIMEOUT_MS = 3000;
// The install step runs in the background (the open app keeps working), so it
// can afford to wait for the full stylesheet on a slow mobile network.
const INSTALL_NETWORK_TIMEOUT_MS = 20000;
const CODE_PATH = /\.(?:css|mjs|js|html?)$/i;
const APP_CSS = '/src/styles/app.css?v=unified-v16-history-fullwidth';

// The current shell, styles, fonts, and images are precached. The remaining
// scripts are cached as they are requested and are also warmed here where
// possible. A failed optional request must never prevent worker installation.
const URLS_TO_CACHE = [...new Set([
  '/', '/index.html', '/pwa.htm', '/manifest.json', APP_CSS,
  '/src/shared/css-guard.js?css-guard-v1',
  '/src/shared/fonts/archivo-black-latin.woff2',
  '/src/shared/fonts/archivo-black-latin-ext.woff2',
  '/src/shared/fonts/audiowide-latin.woff2',
  '/src/shared/fonts/audiowide-latin-ext.woff2',
  '/src/shared/fonts/noto-sans-latin.woff2',
  '/src/shared/fonts/noto-sans-latin-ext.woff2',
  '/src/styles/auth-frame.css?v=unified-v2-clean', '/src/auth/auth.html',
  '/src/shared/images/squirrel-red-mask.png',
  '/src/shared/images/squirrel-croix-192.png',
  '/src/shared/images/squirrel-croix-512.png',
  '/src/shared/images/croix-canonical.png',
  '/src/shared/images/redCross-610x601.png',
  '/src/shared/images/app-icon-192.png',
  '/src/shared/images/app-icon-512.png',
  '/sfx/like-confirmation.wav', '/sfx/unlock-success.wav',
  '/src/shared/cache-lifecycle.js?cache-lifecycle-v54-auto-release',
  '/src/shared/translation.js?language-session-v5',
  '/src/shared/persistent-cache.js?persistent-cache-v41-cycle',
  '/src/shared/network-policy.js?network-policy-v1',
  '/src/shared/display-settings.js?display-settings-v1',
  '/src/shared/component-runtime.js?component-runtime-v41-persistent-paint',
  '/src/shared/international-phone.js?dial-codes-v2-iso-profile',
  '/src/shared/scroll-stability.js?scroll-stability-v4',
  '/src/shared/like-sound.js?like-sound-v1',
  '/src/croix/cross-responsive.js', '/src/croix/cross-date-fit.js',
  '/src/croix/draggableCross.js', '/src/matrice/displayResults.js',
  '/src/services/site-config.js?anticipation-v2',
  '/src/services/public-social-links.js',
  '/src/services/public-offers.js?offers-cumulative-v4-renew',
  '/src/services/promo-banners.js',
  '/src/services/resultat-aide.js?result-rectangle-v26-i18n',
  '/src/services/history-access.js?history-v4-cache-stable',
  '/src/shared/currency-mode.js', '/src/shared/content-control.js',
  '/src/shared/daily-illustrations.js?anticipation-v3-cross-theme',
  '/src/shared/splash-squirrel.js?squirrel-v4',
  '/src/croix/downloadCross.js', '/src/shared/security.js',
  '/src/auth/user-stats.js', '/src/auth/supabase-config.js',
  '/src/shared/pwa-register.js?pwa-update-v7-idle-swap', '/src/services/supabaseClient.js',
  '/src/services/social-repository.js',
  '/src/services/subscription-union.js?subscription-union-v1',
  '/src/shared/programme-sync.js?programme-sync-v2-elapsed',
  '/src/services/feature-access.js?feature-access-session-v5-stable',
  '/src/services/access-actions.js?access-actions-timeline-v3',
  '/src/services/early-access-ui.js?anticipation-v2',
  '/src/shared/unlock-feedback.js', '/src/auth/message-repository.js',
  '/src/auth/admin-architecture.js', '/src/auth/admin-config.js',
  '/src/auth/admin-dashboard.js?v=functions-dashboard-v1',
  '/src/auth/auth.js', '/src/services/paystack-payment.js',
  '/src/services/paystack-return.js',
  '/src/auth/account-service.js?auth-flow-v5-session-status',
  '/src/notifications/notification-repository.js',
  '/src/notifications/notification-center.js', '/src/auth/header-sync.js',
  '/src/auth/referral-system.js', '/src/shared/balance-panel.js',
  '/src/auth/profile-native.js?account-route-v6-share-i18n',
  '/src/shared/social-auth-gate.js', '/src/shared/header-polish.js',
  '/src/croix/redCrossService.js?cross-geometry-scale-v3-reset',
  '/src/shared/i18n.js',
  '/src/shared/app-controllers.js?navigation-v5-scroll-fix',
  '/src/shared/schedule.js', '/src/croix/redCross.js',
  '/src/shared/render-readiness.js?nav-shell-v23',
  '/src/shared/route-persistence.js?route-persistence-v3-result-route',
  '/src/shared/view-transition.js', '/src/shared/dedicated-view-shell.js',
  '/src/shared/categories-view.js?navigation-v13-calculator-visible',
  '/src/shared/anticipation-view.js?anticipation-v19-timeline',
  '/src/shared/croix-section.js?history-local-first-v7-date-reset',
  '/src/shared/publication-history-view.js?publication-history-v13-fullwidth',
  '/src/shared/affichageSecurise.js',
  '/src/tableaux/tableaux-view.js?tableaux-unified-v13-entry-refresh',
  '/src/croix/image-scanner.js',
  '/src/modules/croix-nationale/CroixNationaleView.js',
  '/src/modules/boules-rejetees/BoulesRejeteesView.js',
  '/src/modules/matrices-plurijetees/MatricesView.js',
  '/src/calculatrice/matrix-text-parser.js',
  '/src/shared/facebook-feed.js?feed-v5-accent-inline-more',
  '/src/shared/smart-country-filter.js?stable-toggle-v2',
  '/src/shared/bootstrap.js?nav-shell-v24-route-fix',
  '/src/shared/isolated-components.js?isolated-components-v1',
  '/src/croix/red-cross-stability.js', '/src/shared/first-paint-shell.js',
  '/src/matrice/matrice-calculation.js?local-first-v2',
  '/src/services/dechiffrement-api.js?calculator-v5-timeout-plus',
  '/src/calculatrice/calculatrice.js?calculator-v13-local-first-dedupe',
  // Statically imported ES modules. A single missing dependency makes the
  // whole module graph fail offline (feed, cross, history, tableaux…), which
  // left the installed app on its skeletons.
  '/src/croix/cross-day-styles.js', '/src/services/secureProgrammeApi.js',
  '/src/shared/history-cache.js?history-cache-v40',
  '/src/services/history-api.js?history-api-v1',
  '/src/tableaux/tableau-contract.js',
  '/src/tableaux/tableau-contract.js?tableau-contract-v2',
  '/src/tableaux/tableau-component.js',
  '/components/tableaux/ViewBalsa.js', '/components/tableaux/ViewProgramRunner.js',
  '/components/tableaux/ViewIntuition.js', '/components/tableaux/ViewLNB.js',
  '/components/tableaux/ViewOracle.js', '/components/tableaux/ViewStandBy.js',
  '/components/tableaux/ViewUniverselle.js',
  '/src/croix/croix-controller.js', '/src/croix/redCrossService.js',
  '/src/rejetes/rejected-controller.js?stable-inline-v4',
  '/src/matrice/matrice-controller.js', '/src/matrice/matrice-view.js?local-first-v4',
  '/src/auth/account-view.js', '/src/auth/account-view.js?share-i18n-v1',
  '/src/auth/account-page.js', '/src/auth/admin-service.js',
  '/src/auth/admin-dashboard-view.js?display-settings-v1',
  '/src/auth/admin-result-import.js',
  // Imported by other modules (not by index.html): needed offline too.
  '/src/auth/account-service.js',
  '/src/auth/account-page.js?v=admin-dashboard-v4',
  '/src/shared/tableau-history-cache-paint.js?tableau-history-cache-paint-v1',
  '/src/backend-server/methods/program-clock.js',
  '/src/backend-server/methods/boulesRejeteesMethod.js',
  '/src/shared/privacy-policy.css',
  '/locales/fr.json', '/locales/en.json', '/locales/es.json',
  '/locales/pt.json', '/locales/ar.json'
])];

// Third-party front-end libraries loaded from CDNs. They are versioned and
// immutable, so they are served cache-first; without them offline, the
// Supabase SDK import failed and the dependent modules never rendered.
const CDN_HOSTS = new Set(['cdn.jsdelivr.net', 'cdnjs.cloudflare.com']);
const CDN_URLS_TO_CACHE = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',
  'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'
];
const CDN_NETWORK_TIMEOUT_MS = 8000;

// Publication images (daily illustrations, banners) are public Supabase
// Storage files. They are kept in a dedicated, size-capped cache that
// survives releases (it never holds code), so they open instantly offline.
const IMAGE_CACHE_NAME = 'cidmap-images-v1';
// Cache-First data mirror written by the pages (/src/shared/persistent-cache.js):
// the last valid publication of each 16:00 UTC cycle. It holds no code, so a
// new deployment must never delete it (offline data survives the update).
const DATA_CACHE_NAME = 'cidmap-data-v1';
const KEPT_CACHE_NAMES = new Set([IMAGE_CACHE_NAME, DATA_CACHE_NAME]);
const IMAGE_CACHE_MAX_ENTRIES = 80;
function isRemotePublicImage(request) {
  const url = new URL(request.url);
  return url.hostname.endsWith('.supabase.co')
    && url.pathname.startsWith('/storage/v1/object/public/')
    && (request.destination === 'image' || /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(url.pathname));
}

async function trimImageCache(cache) {
  try {
    const keys = await cache.keys();
    const excess = keys.length - IMAGE_CACHE_MAX_ENTRIES;
    for (let index = 0; index < excess; index += 1) await cache.delete(keys[index]);
  } catch (_) {}
}

async function respondFromRemoteImage(event) {
  const request = event.request;
  const cache = await caches.open(IMAGE_CACHE_NAME);
  const cached = await cache.match(request.url, { ignoreVary: true });
  const refresh = (async () => {
    // A CORS copy is readable and small to store (no opaque padding).
    const response = await fetch(new Request(request.url, { mode: 'cors', credentials: 'omit' }),
      { signal: AbortSignal.timeout ? AbortSignal.timeout(CDN_NETWORK_TIMEOUT_MS) : undefined });
    if (isCacheableResponse(response)) {
      await cache.put(request.url, response.clone());
      await trimImageCache(cache);
    }
    return response;
  })();
  if (cached) {
    event.waitUntil(refresh.catch(() => {}));
    return cached;
  }
  try {
    const response = await refresh;
    if (response && response.ok) return response;
  } catch (_) {}
  try { return await fetch(request); } catch (_) { return offlineAsset(request); }
}

const SHELL_URLS = ['/', '/index.html', APP_CSS];

async function fetchWithTimeout(request, options = {}, timeoutMs = NETWORK_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function sameOriginRequest(request) {
  return new URL(request.url).origin === self.location.origin;
}

function isCdnRequest(request) {
  return CDN_HOSTS.has(new URL(request.url).hostname);
}

async function warmCdnUrl(cache, url, depth = 0) {
  const request = new Request(url, { mode: 'cors', credentials: 'omit' });
  let response = await cache.match(request, { ignoreVary: true });
  if (!response) {
    try {
      response = await fetch(request);
      if (!isCacheableResponse(response)) return;
      await cache.put(request, response.clone());
    } catch (_) {
      return;
    }
  }
  // jsDelivr "+esm" bundles import further "/npm/…/+esm" modules: warm them
  // too so the SDK module graph is complete offline.
  if (depth > 3 || !/\/\+esm$/.test(new URL(url).pathname)) return;
  let text = '';
  try { text = await response.clone().text(); } catch (_) { return; }
  const nested = [...new Set((text.match(/["'](\/npm\/[^"']+)["']/g) || [])
    .map((match) => new URL(match.slice(1, -1), url).href))];
  await Promise.all(nested.map((nestedUrl) => warmCdnUrl(cache, nestedUrl, depth + 1)));
}

async function respondFromCdn(event) {
  const request = event.request;
  const cache = await caches.open(CACHE_NAME);
  const cached = await matchAcrossCaches(request, { ignoreVary: true });
  if (cached) return cached;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CDN_NETWORK_TIMEOUT_MS);
  try {
    const response = await fetch(request, { signal: controller.signal });
    if (isCacheableResponse(response)) {
      event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
    }
    return response;
  } catch (_) {
    // A network error (not an empty stub) lets dynamic imports reject cleanly.
    return Response.error();
  } finally {
    clearTimeout(timer);
  }
}

function isCacheableResponse(response) {
  return Boolean(response && response.ok && response.type !== 'opaque');
}

async function matchAcrossCaches(request, options = {}) {
  const current = await caches.open(CACHE_NAME);
  let response = await current.match(request, options);
  if (response) return response;
  const names = (await caches.keys()).filter((name) => name !== CACHE_NAME && name !== DATA_CACHE_NAME);
  for (const name of names) {
    try {
      response = await (await caches.open(name)).match(request, options);
      if (response) return response;
    } catch (_) {}
  }
  return undefined;
}

/*
 * Release-consistent cache.
 * Every response this worker downloads itself is stored with the release id
 * of the worker (X-Cidmap-Release). An index.html is only tagged when its
 * own <meta name="cidmap-release"> matches: a page from a newer deployment
 * is never mixed into this release. Copies inherited from an older cache keep
 * their old tag, so they are never served cache-first.
 * Tagged files are served from the cache immediately: the installed app opens
 * without waiting for the network, even on a weak connection. A new
 * deployment changes this file (stamped release id), which installs a new
 * worker, refreshes every file and reloads the page once.
 */
const RELEASE_HEADER = 'X-Cidmap-Release';
// Local development ('dev') never serves code cache-first: edits must show.
const RELEASE_CACHE_FIRST = CIDMAP_RELEASE !== 'dev';
// Set when the network returned an index.html of another deployment: code is
// then read network-first (previous behaviour) until the new worker takes over.
let releaseMismatch = false;

function isCurrentRelease(response) {
  return Boolean(RELEASE_CACHE_FIRST && response
    && response.headers.get(RELEASE_HEADER) === CIDMAP_RELEASE);
}

async function htmlRelease(response) {
  try {
    const text = await response.clone().text();
    return (text.match(/<meta name="cidmap-release" content="([^"]*)"/) || [])[1] || '';
  } catch (_) {
    return '';
  }
}

function isHtmlResponse(response) {
  return /text\/html/i.test(response?.headers?.get('Content-Type') || '');
}

async function taggedResponse(response) {
  // A newer deployment is online: what the network returns now may belong
  // to it, so it is stored untagged (never served cache-first here).
  if (releaseMismatch) return response.clone();
  if (isHtmlResponse(response)) {
    const release = await htmlRelease(response);
    if (release !== CIDMAP_RELEASE) {
      if (release) noteReleaseMismatch();
      return response.clone();
    }
  }
  const headers = new Headers(response.headers);
  headers.set(RELEASE_HEADER, CIDMAP_RELEASE);
  const body = await response.clone().arrayBuffer();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function noteReleaseMismatch() {
  if (releaseMismatch) return;
  releaseMismatch = true;
  // A newer deployment is online: fetch its worker now.
  self.registration.update().catch(() => {});
}

async function saveResponse(cache, request, response) {
  if (isCacheableResponse(response)) {
    try { await cache.put(request, await taggedResponse(response)); } catch (_) {}
  }
  return response;
}

async function seedFromPreviousCaches(cache, url) {
  const request = new Request(new URL(url, self.location.origin).href);
  let response = await cache.match(request);
  if (response) return response;
  response = await matchAcrossCaches(request);
  // Query-string revisions can change while the pathname stays the same.
  // Never for code: an older stylesheet/script stored under the new release
  // URL would be served as if it were current (deformed layout after an
  // update). Code is downloaded fresh by warmUrl() instead.
  const isCode = CODE_PATH.test(new URL(request.url).pathname)
    && !['/', '/index.html'].includes(new URL(request.url).pathname);
  if (!response && !isCode) response = await matchAcrossCaches(request, { ignoreSearch: true });
  if (response) {
    try { await cache.put(request, response.clone()); } catch (_) {}
  }
  return response;
}

async function warmUrl(cache, url) {
  const request = new Request(new URL(url, self.location.origin).href, { cache: 'reload' });
  try {
    const response = await fetchWithTimeout(request, {}, INSTALL_NETWORK_TIMEOUT_MS);
    if (isCacheableResponse(response)) await saveResponse(cache, request, response);
  } catch (_) {
    // Offline or a slow origin: keep the previous version, if any.
  }
}

/* Old revisions of the current code (another ?v= query, css-guard ?retry=
 * copies) are deleted so an outdated stylesheet or component can never be
 * served, even as an offline fallback. */
const CURRENT_CODE_URLS = new Map();
URLS_TO_CACHE.forEach((path) => {
  const url = new URL(path, self.location.origin);
  if (!/\.(?:css|mjs|js)$/i.test(url.pathname)) return;
  if (!CURRENT_CODE_URLS.has(url.pathname)) CURRENT_CODE_URLS.set(url.pathname, new Set());
  CURRENT_CODE_URLS.get(url.pathname).add(url.search);
});

async function purgeSupersededEntries() {
  try {
    const cache = await caches.open(CACHE_NAME);
    const keys = await cache.keys();
    await Promise.all(keys.map((request) => {
      const url = new URL(request.url);
      if (url.origin !== self.location.origin) return null;
      const stale = url.searchParams.has('retry')
        || (CURRENT_CODE_URLS.has(url.pathname) && !CURRENT_CODE_URLS.get(url.pathname).has(url.search));
      return stale ? cache.delete(request) : null;
    }));
  } catch (_) {}
}

/* css-guard retries add ?retry=<time>; they all share one cache entry. */
function stylesheetCacheKey(request) {
  const url = new URL(request.url);
  url.searchParams.delete('retry');
  return new Request(url.href);
}

async function respondToStylesheet(event, cache) {
  const request = event.request;
  const key = stylesheetCacheKey(request);
  const forceNetwork = new URL(request.url).searchParams.has('retry');
  const refresh = async () => {
    const response = await fetchWithTimeout(key, { cache: 'no-cache' }, CODE_NETWORK_TIMEOUT_MS);
    if (isCacheableResponse(response)) await saveResponse(cache, key, response.clone());
    return response;
  };
  const cached = forceNetwork ? undefined : await cache.match(key);
  if (cached) {
    event.waitUntil(refresh().catch(() => {}));
    return cached;
  }
  try {
    const response = await refresh();
    if (isCacheableResponse(response)) return response;
  } catch (_) {}
  return (await matchAcrossCaches(key)) || offlineAsset(request);
}

/* Pages ask the worker to keep every same-origin file a visited section
 * used (scripts, styles, fonts, images, locales), including those loaded
 * before this worker controlled the page. */
const WARMABLE_PATH = /\.(?:css|mjs|js|json|avif|gif|jpe?g|png|svg|webp|woff2?|wav|html?)$/i;
async function warmVisitedUrls(urls) {
  if (!Array.isArray(urls) || !urls.length) return;
  const cache = await caches.open(CACHE_NAME);
  const unique = [...new Set(urls.slice(0, 300))];
  for (const raw of unique) {
    let url;
    try { url = new URL(String(raw), self.location.origin); } catch (_) { continue; }
    if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')
      || url.pathname.startsWith('/.netlify/') || !WARMABLE_PATH.test(url.pathname)
      || url.searchParams.has('retry')) continue;
    const request = new Request(url.href);
    if (await cache.match(request)) continue;
    try {
      const response = await fetchWithTimeout(request, { cache: 'no-cache' }, CODE_NETWORK_TIMEOUT_MS);
      await saveResponse(cache, request, response);
    } catch (_) {}
  }
}

async function purgeOldCaches() {
  const names = await caches.keys();
  // Copy the offline shell into the new cache first (no-op when the install
  // already refreshed it), then delete every older cache: no stale HTML, JS
  // or CSS from a previous release can be served by the installed app.
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(SHELL_URLS.map((url) => seedFromPreviousCaches(cache, url).catch(() => {})));
  await Promise.all(names
    .filter((name) => name !== CACHE_NAME && !KEPT_CACHE_NAMES.has(name))
    .map((name) => caches.delete(name)));
  await purgeSupersededEntries();
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Copy old offline resources first so a deployment never starts from an
    // empty cache. Network refreshes are bounded and non-fatal.
    await Promise.all(SHELL_URLS.map((url) => seedFromPreviousCaches(cache, url)));
    await Promise.all(URLS_TO_CACHE.map((url) => seedFromPreviousCaches(cache, url)));
    await Promise.all(CDN_URLS_TO_CACHE.map(async (url) => {
      const previous = await matchAcrossCaches(new Request(url), { ignoreVary: true });
      if (previous) { try { await cache.put(new Request(url), previous.clone()); } catch (_) {} }
    }));
    await Promise.all([
      ...URLS_TO_CACHE.map((url) => warmUrl(cache, url)),
      ...CDN_URLS_TO_CACHE.map((url) => warmCdnUrl(cache, url).catch(() => {}))
    ]);
    // Without the release stylesheet the new version would paint unstyled:
    // fail this install instead. The current version keeps running and the
    // next background update check simply tries again.
    if (!(await cache.match(APP_CSS))) throw new Error('Cidmap: feuille de style de la version indisponible.');
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    if (self.registration.navigationPreload) {
      try { await self.registration.navigationPreload.enable(); } catch (_) {}
    }
    await purgeOldCaches();
    await self.clients.claim();
    // Tell open windows a new release controls them (clean reload there).
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    windows.forEach((client) => client.postMessage({ type: 'CIDMAP_SW_ACTIVATED', version: SW_VERSION }));
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'CIDMAP_PURGE_OLD_CACHES') {
    event.waitUntil(purgeOldCaches());
  }
  if (event.data?.type === 'CIDMAP_WARM_URLS') {
    event.waitUntil(warmVisitedUrls(event.data.urls).catch(() => {}));
  }
  if (event.data?.type === 'CIDMAP_SKIP_WAITING') {
    event.waitUntil(self.skipWaiting());
  }
  if (event.data?.type === 'CIDMAP_CHECK_UPDATE') {
    event.waitUntil(self.registration.update().catch(() => {}));
  }
  if (event.data?.type === 'CIDMAP_GET_VERSION') {
    event.source?.postMessage?.({ type: 'CIDMAP_SW_VERSION', version: SW_VERSION });
  }
});

/* Documents are network-first: an installed app always opens the latest
 * index.html (and therefore the latest versioned assets). The cached copy
 * is only used offline or when the network is too slow. */
const SHELL_DOCUMENT_PATHS = new Set(['/', '/index.html']);
function shellDocumentKey() {
  return new Request(new URL('/index.html', self.location.origin).href);
}

/* Background check of the shell served from the cache: same release ->
 * the copy is refreshed; another release -> the new worker is fetched (the
 * page then reloads once on the new version, see pwa-register.js). */
async function revalidateShellDocument(event, cache) {
  let response = null;
  try { response = await event.preloadResponse; } catch (_) { response = null; }
  try {
    if (!response) {
      response = await fetchWithTimeout(shellDocumentKey(), { cache: 'no-store' }, INSTALL_NETWORK_TIMEOUT_MS);
    }
  } catch (_) {
    return;
  }
  if (!isCacheableResponse(response) || !isHtmlResponse(response)) return;
  const release = await htmlRelease(response);
  if (release === CIDMAP_RELEASE) {
    await saveResponse(cache, shellDocumentKey(), response);
  } else if (release) {
    noteReleaseMismatch();
  }
}

async function respondToDocument(event, cache) {
  const request = event.request;
  const path = new URL(request.url).pathname;
  if (RELEASE_CACHE_FIRST && !releaseMismatch && SHELL_DOCUMENT_PATHS.has(path)) {
    const shell = await cache.match(shellDocumentKey());
    if (isCurrentRelease(shell)) {
      event.waitUntil(revalidateShellDocument(event, cache).catch(() => {}));
      return shell;
    }
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOCUMENT_NETWORK_TIMEOUT_MS);
  try {
    const preloaded = await event.preloadResponse;
    const response = preloaded || await fetch(request, { cache: 'no-store', signal: controller.signal });
    if (isCacheableResponse(response)) {
      const copy = response.clone();
      event.waitUntil((async () => {
        try {
          await saveResponse(cache, request, copy);
          if (SHELL_DOCUMENT_PATHS.has(path)) await saveResponse(cache, shellDocumentKey(), copy);
        } catch (_) {}
      })());
      return response;
    }
    if (response && response.status < 500) return response;
  } catch (_) {
    // Offline or slow network: fall back to the stored shell below.
  } finally {
    clearTimeout(timer);
  }
  const cached = await matchAcrossCaches(request)
    || await matchAcrossCaches(new Request(new URL('/index.html', self.location.origin)));
  return cached || offlineDocument();
}

function offlineDocument() {
  return new Response(
    '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cidmap hors connexion</title><body><main><h1>Cidmap</h1><p>Connexion indisponible. Réessayez lorsque le réseau sera rétabli.</p></main></body></html>',
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

function offlineAsset(request) {
  const destination = request.destination;
  if (destination === 'style' || /\.css$/i.test(new URL(request.url).pathname)) {
    return new Response('/* Cidmap: feuille de style hors connexion indisponible. */', {
      status: 200, headers: { 'Content-Type': 'text/css; charset=utf-8' }
    });
  }
  if (destination === 'script' || /\.(?:mjs|js)$/i.test(new URL(request.url).pathname)) {
    return new Response('/* Cidmap: script hors connexion indisponible. */', {
      status: 200, headers: { 'Content-Type': 'text/javascript; charset=utf-8' }
    });
  }
  // A transparent image is preferable to a broken-image icon/frame.
  if (destination === 'image' || /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(new URL(request.url).pathname)) {
    return new Response(
      Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII='), (c) => c.charCodeAt(0)),
      { status: 200, headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' } }
    );
  }
  return new Response('Ressource Cidmap indisponible hors connexion.', {
    status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (!sameOriginRequest(request)) {
    if (isCdnRequest(request)) event.respondWith(respondFromCdn(event));
    else if (isRemotePublicImage(request)) event.respondWith(respondFromRemoteImage(event));
    return;
  }
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/')) return;

  const isDocument = request.mode === 'navigate'
    || request.destination === 'document'
    || url.pathname === '/' || /\.(?:html?|htm)$/i.test(url.pathname);
  const isStaticAsset = isDocument || ['style', 'script', 'image', 'font'].includes(request.destination)
    || /\.(?:css|mjs|js|avif|gif|jpe?g|png|svg|webp|woff2?|ttf|otf)$/i.test(url.pathname)
    || /^\/locales\/[a-z-]+\.json$/i.test(url.pathname);
  // Application data and other dynamic requests are left to the page/backend;
  // only the shell and static front-end assets belong in this cache.
  if (!isStaticAsset) return;

  // JS and locale files: network-first so an installed app never keeps an
  // outdated component once a deployment is online (CSS: see above).
  const isCode = request.destination === 'style' || request.destination === 'script'
    || /\.(?:css|mjs|js)$/i.test(url.pathname)
    || /^\/locales\/[a-z-]+\.json$/i.test(url.pathname);

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (isDocument) return respondToDocument(event, cache);
    if (request.destination === 'style' || /\.css$/i.test(url.pathname)) {
      return respondToStylesheet(event, cache);
    }

    if (isCode) {
      // Same release as the page: answer at once from the cache.
      if (!releaseMismatch) {
        const current = await cache.match(request);
        if (isCurrentRelease(current)) return current;
      }
      try {
        // 'no-cache' revalidates with the server (304 when unchanged), so the
        // network-first path stays light.
        const response = await fetchWithTimeout(request, { cache: 'no-cache' }, CODE_NETWORK_TIMEOUT_MS);
        if (isCacheableResponse(response)) {
          event.waitUntil(saveResponse(cache, request, response.clone()).catch(() => {}));
          return response;
        }
        if (response && response.status < 500 && response.status !== 404) return response;
      } catch (_) {
        // Offline or slow network: answer from the cache below.
      }
      const cachedCode = await matchAcrossCaches(request)
        || await matchAcrossCaches(request, { ignoreSearch: true });
      return cachedCode || offlineAsset(request);
    }

    // Images and fonts: cache-first (stable files), refreshed in background.
    const cached = await matchAcrossCaches(request);
    const versioned = url.search.length > 1;
    const refresh = () => fetchWithTimeout(request, { cache: 'no-cache' })
      .then((response) => saveResponse(cache, request, response));

    if (cached) {
      if (!versioned) event.waitUntil(refresh().catch(() => {}));
      return cached;
    }

    try {
      const response = await refresh();
      if (response) return response;
    } catch (_) {}

    // Offline only: an older revision of the same file beats nothing.
    const older = await matchAcrossCaches(request, { ignoreSearch: true });
    return older || offlineAsset(request);
  })());
});
