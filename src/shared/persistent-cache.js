/*
 * Small offline-first cache boundary.
 *
 * This is deliberately dependency-free so classic scripts and ES modules can
 * share the same cache. It is a paint cache only: Supabase/API responses
 * remain authoritative and every consumer revalidates in the background.
 *
 * Cache-First architecture (frontend only)
 * ----------------------------------------
 *  - window.cidCycle: the single 16:00 UTC publication clock. Every stored
 *    entry is stamped with the cycle it belongs to and expires at the next
 *    16:00 UTC boundary (TTL computed on the device, no network needed).
 *  - window.cidPersistentCache: synchronous localStorage envelopes (read
 *    before any fetch so the first frame paints the last valid data).
 *  - window.cidCycleCache: per-cycle FIFO queue + single-flight fetch. Before
 *    16:00 UTC a current entry is served without any request; after the
 *    boundary (or when nothing is stored) exactly one request is made. Empty
 *    responses are remembered so a missing publication never causes a
 *    request loop. A failed request keeps the last valid entry on screen.
 *  - Cache Storage mirror (cidmap-data-v1): every validated envelope is also
 *    copied into Cache Storage in the background. When the browser evicted
 *    localStorage (iOS storage pressure, Android "clear data" of the WebView
 *    store only…) the envelopes are restored from it at startup.
 *  - Data is only wiped on an explicit sign-out (resetForLogout).
 */
(function installCidPersistentCache() {
  'use strict';

  const VERSION = 2;
  const PREFIX = 'cidmap:persistent-cache:v40:';
  const DAY_MS = 24 * 60 * 60 * 1000;
  const BOUNDARY_HOUR_UTC = 16;

  /* ------------------------------------------------------------------ */
  /* 16:00 UTC cycle clock                                               */
  /* ------------------------------------------------------------------ */

  // Start (epoch ms) of the publication cycle containing `nowMs`.
  function cycleStart(nowMs = Date.now()) {
    const now = new Date(nowMs);
    const today = Date.UTC(
      now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(),
      BOUNDARY_HOUR_UTC, 0, 0, 0
    );
    return nowMs >= today ? today : today - DAY_MS;
  }

  // Expiry of the cycle containing `nowMs`: the next 16:00 UTC boundary.
  function cycleEnd(nowMs = Date.now()) {
    return cycleStart(nowMs) + DAY_MS;
  }

  // Stable id of a cycle (ISO timestamp of its 16:00 UTC start).
  function cycleId(nowMs = Date.now()) {
    return new Date(cycleStart(nowMs)).toISOString();
  }

  // True while a value saved at `savedAt` still belongs to the live cycle.
  function isCurrentCycle(savedAt, nowMs = Date.now()) {
    const saved = Number(savedAt);
    return Number.isFinite(saved) && saved >= cycleStart(nowMs) && saved <= nowMs + 60 * 1000;
  }

  const cycle = Object.freeze({
    boundaryHourUtc: BOUNDARY_HOUR_UTC,
    start: cycleStart,
    end: cycleEnd,
    expiresAt: cycleEnd,
    id: cycleId,
    isCurrent: isCurrentCycle
  });
  window.cidCycle = cycle;

  /* ------------------------------------------------------------------ */
  /* Cache Storage mirror                                                */
  /* ------------------------------------------------------------------ */

  const DATA_CACHE_NAME = 'cidmap-data-v1';
  const MIRROR_PATH = '/__cidmap-data__/';
  const MIRROR_MAX_AGE_MS = 10 * DAY_MS;
  // Only application paint caches are mirrored (never auth tokens).
  const MIRRORED_PREFIXES = [
    PREFIX,
    'cidmap:history-payload:v40:',
    'cidmap:component-cache:v40:'
  ];
  const pendingMirror = new Map();
  let mirrorTimer = 0;

  const cacheStorageAvailable = () => {
    try { return typeof caches !== 'undefined' && window.isSecureContext !== false; } catch (_) { return false; }
  };
  const mirrorable = (key) => MIRRORED_PREFIXES.some((prefix) => String(key || '').startsWith(prefix));
  const mirrorUrl = (key) => new URL(MIRROR_PATH + encodeURIComponent(key), location.origin).href;

  function flushMirror() {
    mirrorTimer = 0;
    if (!pendingMirror.size || !cacheStorageAvailable()) { pendingMirror.clear(); return; }
    const batch = [...pendingMirror.entries()];
    pendingMirror.clear();
    caches.open(DATA_CACHE_NAME).then((store) => Promise.all(batch.map(([key, raw]) => {
      const url = mirrorUrl(key);
      if (raw === null) return store.delete(url).catch(() => false);
      return store.put(url, new Response(raw, {
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      })).catch(() => {});
    }))).catch(() => {});
  }

  function scheduleMirror() {
    if (mirrorTimer) return;
    const run = () => flushMirror();
    mirrorTimer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(run, { timeout: 2500 });
      } else {
        run();
      }
    }, 400);
  }

  // Copy (or delete) one localStorage key into Cache Storage, off the paint path.
  function mirror(key) {
    if (!mirrorable(key)) return;
    let raw = null;
    try { raw = localStorage.getItem(key); } catch (_) { raw = null; }
    pendingMirror.set(key, raw);
    scheduleMirror();
  }

  function mirrorRemove(key) {
    if (!mirrorable(key)) return;
    pendingMirror.set(key, null);
    scheduleMirror();
  }

  /*
   * Startup restore: copy back every mirrored envelope missing from
   * localStorage. It never overwrites a local value (the device copy is
   * always the newest one) and never waits on the network.
   */
  async function restoreFromCacheStorage() {
    if (!cacheStorageAvailable()) return 0;
    try {
      if (!(await caches.has(DATA_CACHE_NAME))) return 0;
      const store = await caches.open(DATA_CACHE_NAME);
      const requests = await store.keys();
      let restored = 0;
      for (const request of requests) {
        const path = new URL(request.url).pathname;
        if (!path.startsWith(MIRROR_PATH)) continue;
        const key = decodeURIComponent(path.slice(MIRROR_PATH.length));
        if (!mirrorable(key)) continue;
        let present = true;
        try { present = localStorage.getItem(key) !== null; } catch (_) { present = true; }
        if (present) continue;
        const response = await store.match(request);
        const raw = response ? await response.text() : '';
        if (!raw) continue;
        try {
          const savedAt = Number(JSON.parse(raw)?.savedAt) || 0;
          // Copies older than the nine-day history window are dropped.
          if (Date.now() - savedAt > MIRROR_MAX_AGE_MS) {
            await store.delete(request).catch(() => false);
            continue;
          }
          localStorage.setItem(key, raw);
          restored += 1;
        } catch (_) {
          // Quota or corrupted copy: keep the remaining restores going.
        }
      }
      if (restored) {
        window.dispatchEvent(new CustomEvent('cid:data-cache-restored', { detail: { restored } }));
      }
      return restored;
    } catch (_) {
      return 0;
    }
  }

  /* ------------------------------------------------------------------ */
  /* localStorage envelopes                                              */
  /* ------------------------------------------------------------------ */

  function safeIdentity(value = 'visitor') {
    const normalized = String(value || 'visitor').trim();
    return normalized.replace(/[^A-Za-z0-9._:@-]/g, '_').slice(0, 140) || 'visitor';
  }

  function storageKey(name, identity = 'visitor') {
    return `${PREFIX}${safeIdentity(identity)}:${String(name || 'data').trim()}`;
  }

  /*
   * FIFO eviction when the storage quota is reached: the oldest paint
   * entries leave first, so the newest cycle can always be stored.
   */
  function evictOldest(count = 6) {
    const candidates = [];
    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        // Entitlement records (ledger, activations) are never evicted.
        if (!mirrorable(key) || /(?:ledger|activations|clock)/.test(key)) continue;
        let savedAt = 0;
        try { savedAt = Number(JSON.parse(localStorage.getItem(key) || '{}')?.savedAt) || 0; } catch (_) {}
        candidates.push([key, savedAt]);
      }
    } catch (_) {
      return 0;
    }
    candidates.sort((left, right) => left[1] - right[1]);
    const victims = candidates.slice(0, count);
    victims.forEach(([key]) => {
      try { localStorage.removeItem(key); } catch (_) {}
      mirrorRemove(key);
    });
    return victims.length;
  }

  // setItem with one FIFO eviction retry on quota errors, then mirrored.
  function setRaw(key, raw) {
    try {
      localStorage.setItem(key, raw);
    } catch (_) {
      if (!evictOldest()) return false;
      try { localStorage.setItem(key, raw); } catch (__) { return false; }
    }
    mirror(key);
    return true;
  }

  function read(name, identity = 'visitor', maxAgeMs = Infinity) {
    try {
      const raw = localStorage.getItem(storageKey(name, identity));
      if (!raw) return null;
      const payload = JSON.parse(raw);
      if (!payload || payload.version !== VERSION || !payload.savedAt) return null;
      const savedAt = Number(payload.savedAt);
      const age = Date.now() - savedAt;
      if (!Number.isFinite(age) || age > maxAgeMs) return null;
      const expiresAt = Number(payload.expiresAt) || cycleEnd(savedAt);
      return {
        value: payload.value,
        savedAt,
        age,
        cycle: payload.cycle || cycleId(savedAt),
        expiresAt,
        // Valid until the next 16:00 UTC boundary after it was saved.
        current: Date.now() < expiresAt && isCurrentCycle(savedAt),
        stale: age > Math.min(maxAgeMs, 15 * 60 * 1000)
      };
    } catch (_) {
      return null;
    }
  }

  function write(name, identity, value) {
    const now = Date.now();
    try {
      return setRaw(storageKey(name, identity), JSON.stringify({
        version: VERSION,
        savedAt: now,
        cycle: cycleId(now),
        expiresAt: cycleEnd(now),
        value
      }));
    } catch (_) {
      // Quota/private browsing errors must never block the live request.
      return false;
    }
  }

  function remove(name, identity = 'visitor') {
    const key = storageKey(name, identity);
    try { localStorage.removeItem(key); } catch (_) {}
    mirrorRemove(key);
  }

  function clearPrefix(prefix) {
    try {
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index);
        if (key?.startsWith(prefix)) {
          localStorage.removeItem(key);
          mirrorRemove(key);
        }
      }
    } catch (_) {}
  }

  function clearIdentity(identity) {
    clearPrefix(`${PREFIX}${safeIdentity(identity)}:`);
  }

  async function identity() {
    const known = String(window.cidAuthCurrentUserId || '').trim();
    if (known) return known;
    try {
      const bridge = await Promise.resolve(window.cidSupabaseReady);
      const result = await bridge?.auth?.getSession?.();
      return String(result?.data?.session?.user?.id || 'visitor').trim() || 'visitor';
    } catch (_) {
      return 'visitor';
    }
  }

  window.cidPersistentCache = Object.freeze({
    version: VERSION,
    read,
    write,
    remove,
    clearIdentity,
    identity,
    key: storageKey
  });

  /* ------------------------------------------------------------------ */
  /* Cycle cache: FIFO queue, single-flight fetch, empty memo            */
  /* ------------------------------------------------------------------ */

  const QUEUE_VERSION = 1;
  const QUEUE_DEPTH = 3;
  // An empty answer is remembered for the cycle, but re-asked at most every
  // 15 min so a publication generated a little after 16:00 still appears.
  const EMPTY_RETRY_MS = 15 * 60 * 1000;
  const inflight = new Map();

  const queueName = (name) => `cycle:${String(name || 'data').trim()}`;

  function readQueue(name, identity = 'visitor') {
    const stored = read(queueName(name), identity, Infinity)?.value;
    if (!stored || stored.version !== QUEUE_VERSION || !Array.isArray(stored.entries)) return [];
    return stored.entries.filter((entry) => entry && Number.isFinite(Number(entry.savedAt)));
  }

  function writeQueue(name, identity, entries) {
    return write(queueName(name), identity, {
      version: QUEUE_VERSION,
      entries: entries.slice(0, QUEUE_DEPTH)
    });
  }

  /*
   * Push one entry for the live cycle. Same cycle -> the head is replaced;
   * new cycle -> it becomes the head and the oldest cycle leaves (FIFO).
   * An empty answer never evicts the last valid value.
   */
  function putCycle(name, identity, value, { empty = false } = {}) {
    const now = Date.now();
    const entry = {
      cycle: cycleId(now),
      savedAt: now,
      expiresAt: cycleEnd(now),
      empty: Boolean(empty),
      value: empty ? null : value
    };
    const queue = readQueue(name, identity);
    // An empty memo keeps a valid value of the same cycle right behind it.
    const sameCycleValid = empty
      ? queue.find((item) => item.cycle === entry.cycle && !item.empty)
      : null;
    const olderCycles = queue.filter((item) => item.cycle !== entry.cycle);
    writeQueue(name, identity, [
      entry,
      ...(sameCycleValid ? [sameCycleValid] : []),
      ...olderCycles
    ]);
    return entry;
  }

  // Newest stored entry of any cycle that carries a real value.
  function lastValid(name, identity = 'visitor') {
    return readQueue(name, identity).find((item) => !item.empty) || null;
  }

  function peek(name, identity = 'visitor') {
    const queue = readQueue(name, identity);
    const head = queue[0] || null;
    const now = Date.now();
    const valid = queue.find((item) => !item.empty) || null;
    return {
      head,
      lastValid: valid,
      queue,
      current: Boolean(head && now < Number(head.expiresAt) && isCurrentCycle(head.savedAt, now)),
      emptyMemo: Boolean(head?.empty && now - Number(head.savedAt) < EMPTY_RETRY_MS
        && now < Number(head.expiresAt))
    };
  }

  const defaultIsEmpty = (value) => (
    value === null || value === undefined
    || (Array.isArray(value) && value.length === 0)
    || (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0)
  );

  /*
   * Cache-first fetch bound to the 16:00 UTC cycle.
   *   - current entry (or a fresh empty memo): returned, no request;
   *   - otherwise one shared request (concurrent callers join it);
   *   - network failure: the last valid entry is returned (never a blank);
   *   - empty answer: remembered; the previous valid value stays available.
   * Resolves { value, source, empty, cycle, expiresAt, savedAt }.
   * source: 'cache' | 'network' | 'stale' | 'empty'.
   */
  function fetchCycle(name, {
    identity: who = 'visitor',
    fetcher,
    isEmpty = defaultIsEmpty,
    force = false,
    keepLastValid = true
  } = {}) {
    const state = peek(name, who);
    const describe = (entry, source) => ({
      value: entry ? entry.value : null,
      source,
      empty: Boolean(entry?.empty) || !entry,
      cycle: entry?.cycle || cycleId(),
      expiresAt: Number(entry?.expiresAt) || cycleEnd(),
      savedAt: Number(entry?.savedAt) || 0
    });
    if (!force && state.current && state.head && !state.head.empty) {
      return Promise.resolve(describe(state.head, 'cache'));
    }
    if (!force && state.emptyMemo) {
      const fallback = keepLastValid ? state.lastValid : null;
      return Promise.resolve(fallback ? describe(fallback, 'stale') : describe(state.head, 'empty'));
    }
    if (typeof fetcher !== 'function' || navigator.onLine === false) {
      const fallback = state.lastValid;
      return Promise.resolve(fallback ? describe(fallback, 'stale') : describe(null, 'empty'));
    }
    const flightKey = `${safeIdentity(who)}|${name}`;
    if (inflight.has(flightKey)) return inflight.get(flightKey);
    const request = Promise.resolve()
      .then(fetcher)
      .then((value) => {
        if (isEmpty(value)) {
          putCycle(name, who, null, { empty: true });
          const fallback = keepLastValid ? lastValid(name, who) : null;
          return fallback ? describe(fallback, 'stale') : describe(null, 'empty');
        }
        return describe(putCycle(name, who, value), 'network');
      }, (error) => {
        const fallback = lastValid(name, who);
        if (fallback) return { ...describe(fallback, 'stale'), error };
        throw error;
      })
      .finally(() => { inflight.delete(flightKey); });
    inflight.set(flightKey, request);
    return request;
  }

  /*
   * Explicit sign-out only: removes the account's paint caches (localStorage
   * and Cache Storage mirror) and records the disconnected state, so the
   * next paint shows the locked 00 mould instead of the former account data.
   */
  function resetForLogout(userId = window.cidAuthCurrentUserId) {
    const id = safeIdentity(userId || '');
    if (id && id !== 'visitor') {
      clearPrefix(`${PREFIX}${id}:`);
      clearPrefix(`cidmap:history-payload:v40:${id}:`);
      clearPrefix(`cidmap:component-cache:v40:${id}:`);
    }
    inflight.clear();
    try {
      localStorage.setItem('cidmap:session-status:v1', JSON.stringify({
        status: 'disconnected', userId: '', email: '', plans: [], unlocks: [],
        explicit: true, updatedAt: new Date().toISOString()
      }));
    } catch (_) {}
    try {
      window.dispatchEvent(new CustomEvent('cid:explicit-logout', { detail: { userId: id } }));
    } catch (_) {}
  }

  window.cidCycleCache = Object.freeze({
    dataCacheName: DATA_CACHE_NAME,
    queueDepth: QUEUE_DEPTH,
    peek,
    put: putCycle,
    lastValid,
    fetch: fetchCycle,
    mirror,
    restore: restoreFromCacheStorage,
    resetForLogout
  });

  // Restore evicted envelopes as soon as possible, without blocking paint.
  void restoreFromCacheStorage();
})();
