/*
 * Public Supabase configuration boundary.
 *
 * Access rules, plans, balances, prices and payment settings are read from
 * the `subscription-access` Edge Function. The browser never reads the old
 * D1 compatibility endpoint. Empty database domains stay empty so the UI can
 * show an administrator-managed state instead of inventing a price or an
 * entitlement.
 *
 * Global network policy: the configuration catalogue (plans, access rules,
 * languages/localization, star & token prices, payment settings, locks,
 * grids, illustrations) is kept in localStorage per account and per locale
 * for the current 16:00 UTC cycle. `load()` paints that copy without any
 * request, so navigating between sections never re-reads it. `refresh()` /
 * `load({ force: true })` is the explicit live read (administrator change,
 * purchase). The account-specific part of the answer (balance,
 * subscriptions) is never stored here.
 */
(function initSiteConfig() {
  'use strict';

  let cache = null;
  let pending = null;
  let cacheEpoch = 0;

  function normalize(list) {
    return Array.isArray(list) ? list : [];
  }

  function requestedLocale() {
    return String(
      window.cidTranslation?.current?.()
        || localStorage.getItem('cid_i18n_locale')
        || navigator.language
        || 'fr'
    ).trim();
  }

  function country(countryCode) {
    const code = String(countryCode || '').trim().toUpperCase();
    return code || 'DEFAULT';
  }

  function specificity(row) {
    let score = 0;
    if (row.target_type === 'category') score -= 1;
    if (row.target_key) score += 2;
    if (row.country_code && row.country_code !== 'DEFAULT' && row.country_code !== '') score += 1;
    return score;
  }

  const STORE_NAME = 'site-config';

  function storeIdentity() {
    return String(window.cidAuthCurrentUserId || '').trim() || 'visitor';
  }

  // The saved language is known synchronously at startup, before the
  // translation layer switches from its default.
  function storeLocale() {
    let saved = '';
    try { saved = localStorage.getItem('cid_i18n_locale') || ''; } catch (_) {}
    return saved || requestedLocale();
  }

  function storeName(locale = storeLocale()) {
    // Primary language only (fr-FR / fr → fr) so the same catalogue is found
    // before and after the translation layer settles the locale.
    const language = String(locale || 'fr').trim().toLowerCase().split(/[-_]/)[0] || 'fr';
    return `${STORE_NAME}:${storeIdentity()}:${language}`;
  }

  function readStored() {
    const value = window.cidNetworkPolicy?.config?.read?.(storeName());
    return value && typeof value === 'object' && Array.isArray(value.plans) ? value : null;
  }

  function writeStored(nextCache) {
    // The account part of the answer stays in memory only.
    const { __access, __requestStartedAt, ...catalogue } = nextCache;
    window.cidNetworkPolicy?.config?.write?.(storeName(), catalogue);
  }

  function publish(nextCache) {
    cache = nextCache;
    window.dispatchEvent(new CustomEvent('cid:site-config-loaded', { detail: { ...cache } }));
    return cache;
  }

  /*
   * Optional read-only presentation route. When the deployment does not
   * serve it (404), it is not requested again during this browser session:
   * a missing route must not add a request to every access read.
   */
  const PLATFORM_MISSING_KEY = 'cidmap:platform-config-missing';
  function platformConfigRequest() {
    try {
      if (sessionStorage.getItem(PLATFORM_MISSING_KEY) === '1') return Promise.resolve(null);
    } catch (_) {}
    return fetch('/api/config/platform', {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    })
      .then((response) => {
        if (response.status === 404) {
          try { sessionStorage.setItem(PLATFORM_MISSING_KEY, '1'); } catch (_) {}
          return null;
        }
        if (!response.ok) return null;
        const type = response.headers.get('Content-Type') || '';
        return /json/i.test(type) ? response.json() : null;
      })
      .catch(() => null);
  }

  async function requestRemote(requestEpoch = cacheEpoch) {
    if (pending) return pending;
    let request;
    const requestStartedAt = Date.now();
    request = (async () => {
      const bridge = await window.cidSupabaseReady;
      if (!bridge?.client?.functions?.invoke) return null;
      const [{ data, error }, platformConfig] = await Promise.all([
        bridge.client.functions.invoke(
          'subscription-access',
          { body: { action: 'state', localeCode: requestedLocale() } }
        ),
        platformConfigRequest()
      ]);
      if (error || !data?.ok) return null;
      if (requestEpoch !== cacheEpoch) return cache;
      const access = data.access || {};
      const publicConfig = platformConfig?.ok ? platformConfig : {};
      const nextCache = {
        plans: normalize(access.plans),
        plansAll: normalize(access.plans),
        starPrices: normalize(access.starPrices),
        tokenPrices: normalize(access.tokenPrices),
        paymentSettings: access.settings || null,
        localization: access.localization || null,
        localeCode: access.localization?.selectedLocale
          || access.localization?.defaultLocale
          || requestedLocale(),
        // These public presentation domains are served by the existing
        // read-only platform-config route. In particular, the real
        // date/weekday illustration catalogue must also be available to the
        // Anticipé route; an empty object leaves future cards on their
        // structural placeholder instead of the configured image.
        banners: normalize(publicConfig.banners || access.banners),
        grids: publicConfig.grids && typeof publicConfig.grids === 'object'
          ? publicConfig.grids
          : {},
        gridAssignments: normalize(publicConfig.gridAssignments),
        commentRules: {},
        locks: normalize(publicConfig.locks),
        dailyIllustrations: publicConfig.dailyIllustrations
          && typeof publicConfig.dailyIllustrations === 'object'
          ? publicConfig.dailyIllustrations
          : {},
        accessRules: normalize(access.rules),
        earlyAccessRules: normalize(access.earlyAccessRules),
        updatedAt: Date.now(),
        /*
         * The same `subscription-access` answer also carries the account
         * state. feature-access reuses it (when this request started after
         * its own read began) instead of invoking the function a second
         * time: one round trip instead of two on a weak connection.
         */
        __access: data.access || null,
        __requestStartedAt: requestStartedAt
      };
      writeStored(nextCache);
      cacheName = storeName();
      return publish(nextCache);
    })().catch(() => null).finally(() => {
      if (pending === request) pending = null;
    });
    pending = request;
    return pending;
  }

  let cacheName = '';

  async function load({ force = false } = {}) {
    if (force) return requestRemote();
    // 1. Same account + locale already in memory for this cycle.
    const name = storeName();
    if (cache && cacheName === name && window.cidCycle?.isCurrent?.(cache.updatedAt) !== false) {
      return cache;
    }
    // 2. localStorage copy of the current 16:00 UTC cycle: no request.
    const stored = readStored();
    if (stored) {
      cacheName = name;
      return publish({ ...stored });
    }
    // 3. Nothing valid on this device: one live read.
    return requestRemote();
  }

  function refresh() {
    return requestRemote();
  }

  function plans() {
    return cache ? normalize(cache.plans) : [];
  }

  function starPrice(countryCode) {
    const code = country(countryCode);
    const rows = cache ? normalize(cache.starPrices) : [];
    return rows.find((row) => String(row.country_code || '').toUpperCase() === code)
      || rows.find((row) => String(row.country_code || '').toUpperCase() === 'DEFAULT')
      || null;
  }

  function tokenPrice(packId) {
    const id = String(packId || '').trim().toLowerCase();
    const rows = cache ? normalize(cache.tokenPrices) : [];
    return rows.find((row) => String(row.pack_id || '').trim().toLowerCase() === id)
      || null;
  }

  function paymentSettings() {
    return cache ? cache.paymentSettings : null;
  }

  function currencyMode() {
    const mode = String(cache?.paymentSettings?.currency_mode || '').trim().toLowerCase();
    return ['stars', 'tokens', 'both'].includes(mode) ? mode : '';
  }

  function commentRule(key) {
    if (!cache?.commentRules) return null;
    return cache.commentRules[String(key || '').trim()] || null;
  }

  /*
   * État effectif des commentaires pour une publication.
   * La règle la plus précise l'emporte : publication (draw) > catégorie > global.
   * Sans aucune règle, les commentaires sont désactivés. L'administrateur
   * principal doit les activer explicitement pour une surface donnée.
   */
  function commentsEnabled(drawId, type) {
    const rules = cache?.commentRules || {};
    const global = rules.global;
    const draw = drawId ? rules[String(drawId).trim()] : null;
    const category = type ? rules[String(type).trim().toLowerCase()] : null;
    const effective = draw || category || global;
    return effective ? effective.comments_enabled === true : false;
  }

  function locks() {
    return cache ? normalize(cache.locks) : [];
  }

  function lockFor({ type, key, countryCode }) {
    const rows = locks();
    const targetType = String(type || '').trim().toLowerCase();
    const targetKey = String(key || '').trim();
    const country = String(countryCode || '').trim().toUpperCase();
    const matchesType = (row) => row.target_type === targetType || row.target_type === 'category';
    const matchesKey = (row) => !row.target_key || row.target_key === targetKey
      || (row.target_type === 'category' && row.target_key === targetType);
    const matchesCountry = (row) => !row.country_code
      || row.country_code === country
      || row.country_code === 'DEFAULT';
    const active = rows.filter((row) => Number(row.enabled) !== 0 && matchesType(row) && matchesKey(row) && matchesCountry(row));
    if (!active.length) return null;
    // La règle la plus précise (cible précise, pays précis) primerait ;
    // on retourne la première applicable triée par spécificité décroissante.
    return active.sort((a, b) => specificity(b) - specificity(a))[0] || null;
  }

  function banners(placement) {
    const rows = cache ? normalize(cache.banners) : [];
    if (!placement) return rows;
    const key = String(placement).toLowerCase();
    return rows.filter((banner) => String(banner.placement || '').toLowerCase() === key);
  }

  function grid(module) {
    const key = String(module || '').trim();
    if (!cache || !key) return null;
    const row = cache.grids[key];
    if (!row || row.enabled === false) return null;
    return { min: Number(row.min) || 1, max: Number(row.max) || 90 };
  }

  function dailyIllustrations(kind) {
    const key = String(kind || '').trim();
    if (!cache || !key) return [];
    const rows = cache.dailyIllustrations[key];
    return rows ? normalize(rows) : [];
  }

  window.cidSiteConfig = Object.freeze({
    load,
    refresh,
    plans,
    starPrice,
    tokenPrice,
    paymentSettings,
    localization: () => (cache ? cache.localization : null),
    currencyMode,
    commentRule,
    commentsEnabled,
    locks,
    lockFor,
    banners,
    grid,
    gridAssignments: () => (cache ? normalize(cache.gridAssignments) : []),
    dailyIllustrations,
    state: () => (cache ? { ...cache } : null)
  });

  window.addEventListener('cid:admin-config-updated', () => {
    window.cidNetworkPolicy?.config?.clear?.();
    refresh().catch(() => {});
  });
  // The catalogue is returned by the same authenticated boundary as
  // subscription access. Do not keep another account's in-memory answer
  // after a sign-out / sign-in: switch to the new account's stored copy
  // (or one live read when this device has none).
  window.addEventListener('cid:auth-sync', () => {
    cache = null;
    cacheName = '';
    cacheEpoch += 1;
    pending = null;
    load().catch(() => {});
  });
  /*
   * No polling and no focus/visibility re-read: the stored catalogue expires
   * with the 16:00 UTC cycle, and the next load() after the boundary reads
   * it once.
   */
})();
