/*
 * Admin-controlled display settings (Tableaux, Accueil).
 *
 * Source of truth: the single existing row of `homepage_display_settings`
 * (public read, admin write through the `admin_save_display_settings` RPC).
 * Its `sections` jsonb array holds plain string tokens:
 *   - "cross" | "rejected" | "matrix"   home publication shown on Accueil
 *   - "home:configured"                 the plain home tokens are authoritative
 *   - "tableaux:off:<feature_key>"      Tableau removed from the Tableaux page
 *   - "accueil:on:<feature_key>"        Tableau shortcut shown on Accueil
 *
 * localStorage first: the last known settings are applied synchronously at
 * startup. Global network policy: the stored copy is valid for the current
 * 16:00 UTC cycle (re-read once after the boundary, or at once after an
 * administrator saves). No focus / visibility re-read. The page never waits
 * for it.
 */
(function installCidDisplaySettings() {
  'use strict';

  const STORAGE_KEY = 'cidmap:display-settings:v1';
  // Upper bound; the 16:00 UTC cycle normally expires the copy first.
  const REVALIDATE_AFTER_MS = 24 * 60 * 60 * 1000;
  const HOME_TYPES = ['cross', 'rejected', 'matrix'];
  const HOME_LABELS = { cross: 'Croix nationale', rejected: 'Boules rejetées', matrix: 'Matrice' };
  const TABLEAUX = Object.freeze([
    { featureKey: 'tableaux-universelle', label: 'Universelle' },
    { featureKey: 'tableaux-intuition', label: 'Intuition' },
    { featureKey: 'tableaux-oracle', label: 'Oracle' },
    { featureKey: 'tableaux-lnb', label: 'LNB' },
    { featureKey: 'tableaux-balsa', label: 'Balsa Plus' },
    { featureKey: 'tableaux-standby', label: 'Stand-by' },
    { featureKey: 'tableaux-created', label: 'Programmes personnalisés' }
  ]);

  let sections = null;
  let savedAt = 0;
  let pending = null;

  function readStored() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (value && Array.isArray(value.sections)) {
        sections = value.sections.map(String);
        savedAt = Number(value.savedAt) || 0;
      }
    } catch (_) {}
  }

  function store(next) {
    sections = Array.isArray(next) ? next.map(String) : [];
    savedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ sections, savedAt }));
    } catch (_) {}
  }

  const has = (token) => Array.isArray(sections) && sections.includes(token);

  function homeSectionVisible(type) {
    if (!Array.isArray(sections)) return true;
    const plain = sections.filter((token) => HOME_TYPES.includes(token));
    if (!has('home:configured') && !plain.length) return true;
    return plain.includes(type);
  }

  function tableauVisible(featureKey, placement = 'tableaux') {
    const key = String(featureKey || '').trim().toLowerCase();
    if (!key) return true;
    if (placement === 'accueil') return has(`accueil:on:${key}`);
    return !has(`tableaux:off:${key}`);
  }

  function snapshot() {
    return {
      home: Object.fromEntries(HOME_TYPES.map((type) => [type, homeSectionVisible(type)])),
      tableaux: TABLEAUX.map((item) => ({
        ...item,
        tableaux: tableauVisible(item.featureKey, 'tableaux'),
        accueil: tableauVisible(item.featureKey, 'accueil')
      }))
    };
  }

  /* ---------- Accueil: hidden publications and Tableau shortcuts ---------- */

  function applyHomeStyle() {
    let style = document.getElementById('cidDisplaySettingsStyle');
    const rules = HOME_TYPES
      .filter((type) => !homeSectionVisible(type))
      .map((type) => `#cid-home-feed .cid-fb-post[data-post-type="${type}"]{display:none!important}`)
      .join('');
    if (!rules) { style?.remove(); return; }
    if (!style) {
      style = document.createElement('style');
      style.id = 'cidDisplaySettingsStyle';
      document.head.appendChild(style);
    }
    if (style.textContent !== rules) style.textContent = rules;
  }

  function applyHomeShortcuts() {
    const results = document.getElementById('results');
    if (!results) return;
    const featured = TABLEAUX.filter((item) => tableauVisible(item.featureKey, 'accueil')
      && tableauVisible(item.featureKey, 'tableaux'));
    let strip = document.getElementById('cidHomeTableauxShortcuts');
    if (!featured.length) { strip?.remove(); return; }
    if (!strip) {
      strip = document.createElement('nav');
      strip.id = 'cidHomeTableauxShortcuts';
      strip.className = 'cid-home-tableaux-shortcuts';
      strip.setAttribute('aria-label', 'Tableaux à la une');
      strip.addEventListener('click', (event) => {
        const target = event.target instanceof Element
          ? event.target.closest('[data-cid-tableau-shortcut]')
          : null;
        if (!target) return;
        event.preventDefault();
        window.showTableauxView?.({ activeFeature: target.dataset.cidTableauShortcut });
      });
    }
    const signature = featured.map((item) => item.featureKey).join(',');
    if (strip.dataset.signature !== signature) {
      strip.dataset.signature = signature;
      strip.innerHTML = `<span class="cid-home-tableaux-shortcuts__label">Tableaux</span>${
        featured.map((item) => `<button type="button" class="cid-home-tableaux-shortcuts__chip" data-cid-tableau-shortcut="${item.featureKey}">${item.label}</button>`).join('')
      }`;
    }
    const feed = document.getElementById('cid-home-feed');
    if (feed && feed.parentElement === results) {
      if (strip.nextElementSibling !== feed) feed.before(strip);
    } else if (strip.parentElement !== results) {
      results.prepend(strip);
    }
  }

  function applyAll() {
    applyHomeStyle();
    applyHomeShortcuts();
  }

  function publish() {
    applyAll();
    window.dispatchEvent(new CustomEvent('cid:display-settings-changed', { detail: snapshot() }));
  }

  /* ---------- Supabase read / admin write ---------- */

  async function client() {
    const bridge = await (window.cidSupabaseReady || new Promise((resolve) => {
      window.addEventListener('cid:supabase-ready', (event) => resolve(event.detail?.bridge), { once: true });
    }));
    return bridge?.client || null;
  }

  function revalidate({ force = false } = {}) {
    const currentCycle = window.cidCycle?.isCurrent
      ? window.cidCycle.isCurrent(savedAt)
      : Date.now() - savedAt < REVALIDATE_AFTER_MS;
    if (!force && sections && currentCycle && Date.now() - savedAt < REVALIDATE_AFTER_MS) {
      return Promise.resolve(snapshot());
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(snapshot());
    if (pending) return pending;
    pending = (async () => {
      const supabase = await client();
      if (!supabase?.from) return snapshot();
      const { data, error } = await supabase
        .from('homepage_display_settings')
        .select('sections')
        .eq('id', 1)
        .maybeSingle();
      if (error) return snapshot();
      const next = Array.isArray(data?.sections) ? data.sections.map(String) : [];
      const changed = JSON.stringify(next) !== JSON.stringify(sections);
      store(next);
      if (changed) publish();
      return snapshot();
    })().catch(() => snapshot()).finally(() => { pending = null; });
    return pending;
  }

  /* settings: { home: {cross: bool,…}, tableaux: [{featureKey, tableaux, accueil}] } */
  async function save(settings = {}) {
    const tokens = ['home:configured'];
    HOME_TYPES.forEach((type) => {
      if (settings.home?.[type] !== false) tokens.push(type);
    });
    (Array.isArray(settings.tableaux) ? settings.tableaux : []).forEach((item) => {
      const key = String(item?.featureKey || '').trim().toLowerCase();
      if (!/^tableaux-[a-z0-9_-]+$/.test(key)) return;
      if (item.tableaux === false) tokens.push(`tableaux:off:${key}`);
      if (item.accueil === true) tokens.push(`accueil:on:${key}`);
    });
    const supabase = await client();
    if (!supabase?.rpc) throw new Error('Le service Supabase est indisponible.');
    const { data, error } = await supabase.rpc('admin_save_display_settings', {
      target_sections: tokens
    });
    if (error || data?.ok === false) {
      throw new Error(/administrateur/i.test(String(error?.message || ''))
        ? 'Accès administrateur requis.'
        : (error?.message || 'La configuration d’affichage n’a pas pu être enregistrée.'));
    }
    store(Array.isArray(data?.sections) ? data.sections : tokens);
    publish();
    return snapshot();
  }

  readStored();
  // Hidden Accueil publications never paint for one frame.
  if (document.head) applyHomeStyle();
  window.cidDisplaySettings = Object.freeze({
    HOME_TYPES,
    HOME_LABELS,
    TABLEAUX,
    homeSectionVisible,
    tableauVisible,
    state: snapshot,
    refresh: () => revalidate({ force: true }),
    revalidate,
    save
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyAll, { once: true });
  } else {
    applyAll();
  }
  window.addEventListener('cid:feed-rendered', applyHomeShortcuts);
  window.addEventListener('cid:home-view-restored', applyHomeShortcuts);
  window.addEventListener('online', () => { revalidate().catch(() => {}); });
  window.setTimeout(() => { revalidate().catch(() => {}); }, 0);
})();
