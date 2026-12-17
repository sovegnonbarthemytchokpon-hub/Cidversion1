/*
 * Global frontend network policy (classic script, loaded before every
 * Supabase consumer).
 *
 * 1. Social / secondary actions (likes, shares, comments, counters,
 *    notifications, referral state…): localStorage is read first. Supabase is
 *    only contacted when
 *      - the user really clicked the related action (a trusted click marks an
 *        "intent" for the publication / scope under the pointer, and every
 *        mutation marks one explicitly), or
 *      - nothing is stored yet on this device (one single seed read, then the
 *        stored value is reused).
 *    No timer, focus, visibility or realtime event may trigger a read.
 *
 * 2. Session & configuration: the `/auth/v1/user` answer is kept in
 *    localStorage per account (see `authUser` below, used by the Supabase
 *    client's fetch). Configuration catalogues use `config` (one entry per
 *    16:00 UTC cycle).
 *
 * 3. Tableaux keep their own 16:00 UTC cycle (programme-sync.js /
 *    persistent-cache.js): one request for the new publication, the nine
 *    history entries slide locally (FIFO).
 */
(function installCidNetworkPolicy() {
  'use strict';

  const SOCIAL_PREFIX = 'cidmap:social-cache:v1:';
  const SOCIAL_INDEX_KEY = 'cidmap:social-cache:v1:__index';
  const SOCIAL_MAX_ENTRIES = 240;
  const CONFIG_PREFIX = 'cidmap:config-cache:v1:';
  const AUTH_USER_KEY = 'cidmap:auth-user:v1';
  // The validated user object is reused for this long before Supabase is
  // asked again (sign-out, account update and account switch clear it).
  const AUTH_USER_MAX_AGE_MS = 12 * 60 * 60 * 1000;
  const INTENT_MS = 10 * 1000;
  const DAY_MS = 24 * 60 * 60 * 1000;

  /* ------------------------------------------------------------------ */
  /* Storage helpers                                                     */
  /* ------------------------------------------------------------------ */

  function readJson(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function remove(key) {
    try { localStorage.removeItem(key); } catch (_) {}
  }

  function cycleStart(nowMs = Date.now()) {
    if (window.cidCycle?.start) return window.cidCycle.start(nowMs);
    const now = new Date(nowMs);
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 16, 0, 0, 0);
    return nowMs >= today ? today : today - DAY_MS;
  }

  /* ------------------------------------------------------------------ */
  /* User intent                                                         */
  /* ------------------------------------------------------------------ */

  const intents = new Map();
  let anyIntentAt = 0;
  // Monotonic order of intents and network reads (Date.now() can be equal).
  let sequence = 0;

  function normalizeScope(scope) {
    return String(scope ?? '').trim();
  }

  function markIntent(scope, durationMs = INTENT_MS) {
    const key = normalizeScope(scope);
    if (!key) return;
    const now = Date.now();
    sequence += 1;
    intents.set(key, { at: sequence, until: now + Math.max(1000, Number(durationMs) || INTENT_MS) });
  }

  // Sequence number of the live intent on `scope` (0 when none).
  function intentAt(scope) {
    const key = normalizeScope(scope);
    if (!key) return 0;
    const intent = intents.get(key);
    if (!intent) return 0;
    if (intent.until < Date.now()) {
      intents.delete(key);
      return 0;
    }
    return intent.at;
  }

  function hasIntent(scope) {
    return intentAt(scope) > 0;
  }

  /*
   * A trusted click on an actionable control inside a publication marks an
   * intent for that publication (data-post-id / data-croix-post-id) and for
   * any explicit data-network-intent scope on the way up. Programmatic
   * clicks (element.click() in code) are ignored.
   */
  const ACTIONABLE = 'button, a, [role="button"], summary, label, input, [data-network-intent]';
  function onTrustedInteraction(event) {
    if (!event.isTrusted) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const control = target.closest(ACTIONABLE);
    if (!control) return;
    anyIntentAt = Date.now();
    let node = control;
    while (node && node !== document.documentElement) {
      const scopes = [
        node.getAttribute?.('data-network-intent'),
        node.dataset?.postId,
        node.dataset?.croixPostId,
        node.dataset?.commentId
      ];
      scopes.forEach((scope) => { if (scope) markIntent(scope); });
      node = node.parentElement;
    }
  }
  document.addEventListener('click', onTrustedInteraction, true);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') onTrustedInteraction(event);
  }, true);

  /* ------------------------------------------------------------------ */
  /* Social cache (localStorage first, network on intent only)          */
  /* ------------------------------------------------------------------ */

  function socialKey(store, key, identity) {
    return `${SOCIAL_PREFIX}${store}:${identity || 'visitor'}:${key}`;
  }

  function touchIndex(fullKey) {
    const index = readJson(SOCIAL_INDEX_KEY);
    const list = Array.isArray(index) ? index.filter((item) => item !== fullKey) : [];
    list.unshift(fullKey);
    const removed = list.splice(SOCIAL_MAX_ENTRIES);
    removed.forEach(remove);
    writeJson(SOCIAL_INDEX_KEY, list);
  }

  function socialPeek(store, key, identity) {
    const entry = readJson(socialKey(store, key, identity));
    return entry && typeof entry === 'object' && 'value' in entry ? entry : null;
  }

  function socialPut(store, key, identity, value) {
    const fullKey = socialKey(store, key, identity);
    if (writeJson(fullKey, { value, savedAt: Date.now() })) touchIndex(fullKey);
    return value;
  }

  function socialInvalidate(store, key, identity) {
    remove(socialKey(store, key, identity));
  }

  const inflight = new Map();
  const networkReadAt = new Map();

  /*
   * cachedRead({ store, key, identity, intent, fetcher, seed = true })
   *  - stored value and no user intent on `intent` (a scope or a list of
 *    scopes, defaults to key):
   *    returned at once, Supabase is not contacted;
   *  - user intent, or nothing stored and seed allowed: one shared request
   *    whose answer replaces the stored value;
   *  - failed request: the stored value is returned when there is one.
   */
  async function cachedRead({
    store,
    key,
    identity = 'visitor',
    intent,
    fetcher,
    seed = true,
    cycleBound = false,
    fallback
  } = {}) {
    const scope = Array.isArray(intent)
      ? intent.map(normalizeScope).filter(Boolean)
      : normalizeScope(intent ?? key);
    const entry = socialPeek(store, key, identity);
    const flightKey = socialKey(store, key, identity);
    // One click = one read: an intent already answered for this entry does
    // not trigger a second request when the same view repaints.
    const answeredAt = networkReadAt.get(flightKey) || 0;
    const wanted = [].concat(scope).some((item) => intentAt(item) > answeredAt);
    // cycleBound entries (settings, not counters) are re-read once per
    // 16:00 UTC cycle; counters stay until the user acts on them.
    const usable = entry && !(cycleBound && Number(entry.savedAt) < cycleStart());
    if (usable && !wanted) return entry.value;
    if (!usable && !seed && !wanted) return entry ? entry.value : fallback;
    if (navigator.onLine === false || typeof fetcher !== 'function') {
      return entry ? entry.value : fallback;
    }
    if (inflight.has(flightKey)) return inflight.get(flightKey);
    sequence += 1;
    networkReadAt.set(flightKey, sequence);
    const request = Promise.resolve()
      .then(fetcher)
      .then((value) => socialPut(store, key, identity, value))
      .catch((error) => {
        if (entry) return entry.value;
        throw error;
      })
      .finally(() => inflight.delete(flightKey));
    inflight.set(flightKey, request);
    return request;
  }

  function clearSocialFor(identity) {
    const id = String(identity || '').trim();
    if (!id) return;
    try {
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index);
        if (key && key.startsWith(SOCIAL_PREFIX) && key.includes(`:${id}:`)) {
          localStorage.removeItem(key);
        }
      }
    } catch (_) {}
  }

  /* ------------------------------------------------------------------ */
  /* Configuration cache (one entry per 16:00 UTC cycle)                */
  /* ------------------------------------------------------------------ */

  function configRead(name, { maxAgeMs = DAY_MS, cycleBound = true } = {}) {
    const entry = readJson(`${CONFIG_PREFIX}${name}`);
    if (!entry || typeof entry !== 'object' || !('value' in entry)) return null;
    const savedAt = Number(entry.savedAt) || 0;
    const now = Date.now();
    if (now - savedAt > maxAgeMs || savedAt > now + 60 * 1000) return null;
    if (cycleBound && savedAt < cycleStart(now)) return null;
    return entry.value;
  }

  function configWrite(name, value) {
    writeJson(`${CONFIG_PREFIX}${name}`, { value, savedAt: Date.now() });
    return value;
  }

  function configClear(name) {
    if (name) {
      remove(`${CONFIG_PREFIX}${name}`);
      return;
    }
    try {
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index);
        if (key && key.startsWith(CONFIG_PREFIX)) localStorage.removeItem(key);
      }
    } catch (_) {}
  }

  /* ------------------------------------------------------------------ */
  /* /auth/v1/user cache                                                 */
  /* ------------------------------------------------------------------ */

  // Reads `sub` from the bearer JWT (payload only, no verification: the
  // value is only used to pick the cached entry of the same account).
  function subjectOf(authorization) {
    const token = String(authorization || '').replace(/^Bearer\s+/i, '').trim();
    const part = token.split('.')[1];
    if (!part) return '';
    try {
      const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
      const payload = JSON.parse(json);
      return String(payload?.sub || '').trim();
    } catch (_) {
      return '';
    }
  }

  const authUser = Object.freeze({
    read(subject) {
      const entry = readJson(AUTH_USER_KEY);
      if (!entry || !subject || entry.sub !== subject || !entry.body) return null;
      const age = Date.now() - Number(entry.savedAt || 0);
      if (age < 0 || age > AUTH_USER_MAX_AGE_MS) return null;
      return entry.body;
    },
    write(subject, body) {
      if (!subject || !body) return;
      writeJson(AUTH_USER_KEY, { sub: subject, body, savedAt: Date.now() });
    },
    clear() {
      remove(AUTH_USER_KEY);
    },
    subjectOf
  });

  /*
   * fetch wrapper handed to the Supabase client (global.fetch). Only
   * `GET /auth/v1/user` is served from localStorage; every other request goes
   * to the network unchanged. Any write on the user or a logout clears it.
   */
  function createSupabaseFetch(baseUrl) {
    const base = String(baseUrl || '').replace(/\/+$/, '');
    const userEndpoint = `${base}/auth/v1/user`;
    return async function cidSupabaseFetch(input, init = {}) {
      const nativeFetch = window.fetch.bind(window);
      let url = '';
      let method = 'GET';
      let headers = null;
      try {
        if (typeof input === 'string' || input instanceof URL) {
          url = String(input);
        } else if (input && typeof input.url === 'string') {
          url = input.url;
          method = input.method || method;
          headers = input.headers;
        }
        method = String(init?.method || method || 'GET').toUpperCase();
        headers = new Headers(init?.headers || headers || {});
      } catch (_) {
        return nativeFetch(input, init);
      }
      const path = url.split('?')[0];
      if (path === userEndpoint) {
        const subject = subjectOf(headers.get('Authorization'));
        if (method !== 'GET') {
          authUser.clear();
          return nativeFetch(input, init);
        }
        const cached = authUser.read(subject);
        if (cached) {
          return new Response(cached, {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'X-Cid-Cache': 'local' }
          });
        }
        const response = await nativeFetch(input, init);
        if (response.ok && subject) {
          response.clone().text().then((body) => {
            try {
              const parsed = JSON.parse(body);
              if (parsed?.id === subject) authUser.write(subject, body);
            } catch (_) {}
          }).catch(() => {});
        } else if (response.status === 401 || response.status === 403) {
          authUser.clear();
        }
        return response;
      }
      if (path.startsWith(`${base}/auth/v1/logout`)) authUser.clear();
      return nativeFetch(input, init);
    };
  }

  // Explicit sign-out (persistent-cache.js resetForLogout): the account's
  // stored user, counters and notifications leave the device.
  window.addEventListener('cid:explicit-logout', (event) => {
    authUser.clear();
    clearSocialFor(event?.detail?.userId);
  });

  window.cidNetworkPolicy = Object.freeze({
    markIntent,
    hasIntent,
    lastInteractionAt: () => anyIntentAt,
    social: Object.freeze({
      read: cachedRead,
      peek: socialPeek,
      put: socialPut,
      invalidate: socialInvalidate,
      clearFor: clearSocialFor
    }),
    config: Object.freeze({
      read: configRead,
      write: configWrite,
      clear: configClear
    }),
    authUser,
    createSupabaseFetch
  });
})();
