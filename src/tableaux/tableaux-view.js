import { loadLNB } from '../../components/tableaux/ViewLNB.js';
import { loadBalsa } from '../../components/tableaux/ViewBalsa.js';
import { loadOracle } from '../../components/tableaux/ViewOracle.js';
import { loadIntuition } from '../../components/tableaux/ViewIntuition.js';
import { loadUniverselle } from '../../components/tableaux/ViewUniverselle.js';
import { loadStandBy } from '../../components/tableaux/ViewStandBy.js';
import { loadCreatedPrograms } from '../../components/tableaux/ViewProgramRunner.js';
import { createTableauComponent } from './tableau-component.js';
import {
  SECURE_DISPLAY
} from '../shared/affichageSecurise.js';
import {
  TABLEAU_DEFINITIONS,
  normalizeTableauFeatureKey,
  normalizeTableauPlanId
} from './tableau-contract.js?tableau-contract-v2';

/*
 * Tableaux view
 *
 * DISPLAY FREEZE v1: this controller owns data and mounting only. Do not
 * change the approved key/cross/satellite grid structure here.
 *
 * The imported table screen is mounted here as a native Cidmap view. Its
 * The presentation stays local to this view while the imported calculation
 * modules are isolated under ./calculations.
 */

(() => {
  const VIEW_ID = 'tableauxViewContainer';
  const BUTTON_ID = 'tableauxBtn';
  const VALID_NUMBER_TABLE_SELECTORS = [
    '.valid-numbers-table',
    '.oracle-valid-numbers',
    '.lnb-valid-numbers'
  ];
  const TABLEAUX_LUCKY_NUMBER_CELL_SELECTOR = VALID_NUMBER_TABLE_SELECTORS
    .map((selector) => `#${VIEW_ID} ${selector} td.lucky-number`)
    .join(', ');
  const SHARED_LUCKY_NUMBER_COLOR = '#FFD700';
  const SHARED_LUCKY_NUMBER_BACKGROUND = 'rgba(255, 215, 0, 0.06)';
  // One visual contract for every protected prediction value.
  const LOCKED_KEY_VALUE = SECURE_DISPLAY.format('key');
  const LOCKED_VALUE = SECURE_DISPLAY.format('table');
  const LOCKED_CROSS = SECURE_DISPLAY.cross;
  const PLANS = TABLEAU_DEFINITIONS
    .filter(({ id }) => id !== 'standby')
    .map(({ id }) => ({ id }));
  const PORTFOLIO_ACCESS = {
    universal: 'tableaux-universelle',
    intuition: 'tableaux-intuition',
    oracle: 'tableaux-oracle',
    lnb: 'tableaux-lnb',
    balsa: 'tableaux-balsa',
    standby: 'tableaux-standby',
    created: 'tableaux-created'
  };
  const PORTFOLIO_LABELS = {
    universal: 'Universelle',
    intuition: 'Intuition',
    oracle: 'Oracle',
    lnb: 'LNB',
    balsa: 'Balsa Plus',
    standby: 'Stand-by',
    created: 'Programmes personnalisés'
  };
  const PORTFOLIO_SELECTORS = {
    universal: '.portfolio-universal',
    intuition: '.portfolio-intuition',
    oracle: '.portfolio-oracle',
    lnb: '.portfolio-lnb',
    balsa: '.portfolio-manual',
    standby: '.portfolio-standby',
    created: '#createdProgramPortfolios'
  };
  const TABLEAUX_PROGRAMS = [
    ...TABLEAU_DEFINITIONS,
    { id: 'created', featureKey: 'tableaux-created', label: 'Programmes personnalisés' }
  ];
  /*
   * Each entry is a real UI boundary. The shared access snapshot is used
   * only to authorize the request; the request, state and history action
   * belong to this component instance.
   */
  const TABLEAU_COMPONENT_DEFINITIONS = Object.freeze([
    {
      id: 'universal',
      featureKey: 'tableaux-universelle',
      label: 'Universelle',
      selector: '.portfolio-universal'
    },
    {
      id: 'intuition',
      featureKey: 'tableaux-intuition',
      label: 'Intuition',
      selector: '.portfolio-intuition'
    },
    {
      id: 'oracle',
      featureKey: 'tableaux-oracle',
      label: 'Oracle',
      selector: '.portfolio-oracle'
    },
    {
      id: 'lnb',
      featureKey: 'tableaux-lnb',
      label: 'LNB',
      selector: '.portfolio-lnb'
    },
    {
      id: 'balsa',
      featureKey: 'tableaux-balsa',
      label: 'Balsa Plus',
      selector: '.portfolio-manual'
    },
    {
      id: 'standby',
      featureKey: 'tableaux-standby',
      label: 'Stand-by',
      selector: '.portfolio-standby'
    },
    {
      id: 'createdPrograms',
      featureKey: 'tableaux-created',
      label: 'Programmes créés',
      selector: '#createdProgramPortfolios'
    }
  ]);
  const TABLEAUX_CATALOGUE_MODES = Object.freeze({
    INDIVIDUAL: 'individual',
    COLLECTIVE: 'collective'
  });
  /*
   * The subscription surface follows the Tableau currently represented by
   * the collective offer. These are presentation tokens only: the offer,
   * price and entitlement still come exclusively from the database response.
   */
  const TABLEAUX_THEME_PRESETS = Object.freeze({
    blue: Object.freeze({
      key: 'blue',
      accent: '#0066CC',
      accentStrong: '#004A99',
      tint: 'rgba(0, 102, 204, .16)',
      tintStrong: 'rgba(0, 102, 204, .24)',
      ink: '#10233F',
      contrast: '#FFFFFF'
    }),
    yellow: Object.freeze({
      key: 'yellow',
      accent: '#FFD700',
      accentStrong: '#D5A900',
      tint: 'rgba(255, 215, 0, .18)',
      tintStrong: 'rgba(255, 215, 0, .28)',
      ink: '#201B00',
      contrast: '#201B00'
    }),
    violet: Object.freeze({
      key: 'violet',
      accent: '#4A0066',
      accentStrong: '#9932CC',
      tint: 'rgba(74, 0, 102, .16)',
      tintStrong: 'rgba(74, 0, 102, .25)',
      ink: '#321042',
      contrast: '#FFFFFF'
    }),
    dark: Object.freeze({
      key: 'dark',
      accent: '#000000',
      accentStrong: '#000000',
      tint: 'rgba(0, 0, 0, .14)',
      tintStrong: 'rgba(0, 0, 0, .22)',
      ink: '#17171A',
      contrast: '#FFFFFF'
    }),
    burgundy: Object.freeze({
      key: 'burgundy',
      accent: '#4A0000',
      accentStrong: '#2F0000',
      tint: 'rgba(74, 0, 0, .15)',
      tintStrong: 'rgba(74, 0, 0, .23)',
      ink: '#3A1111',
      contrast: '#FFFFFF'
    })
  });
  const TABLEAUX_THEME_BY_FEATURE = Object.freeze({
    'tableaux-universelle': 'burgundy',
    'tableaux-universal': 'burgundy',
    'tableaux-intuition': 'violet',
    'tableaux-oracle': 'dark',
    // LNB keeps its blue programme surface; only its value typography follows
    // the Oracle numeric treatment.
    'tableaux-lnb': 'blue',
    'tableaux-balsa': 'yellow',
    'tableaux-standby': 'yellow'
  });
  const BUILT_IN_PROGRAM_KEYS = new Set([
    'universal',
    'universelle',
    'intuition',
    'oracle',
    'lnb',
    'balsa',
    'balsa-plus',
    'standby',
    'stand-by',
    'robot'
  ]);
  let tableauxPreloadPromise = null;
  let mountPromise = null;
  let currentDate = new Date();
  let currentPrograms = null;
  let currentAccessState = null;
  let viewportSyncFrame = 0;
  let viewportSyncBound = false;
  let priorityFeatureKey = '';
  const tableauComponents = new Map();

  const get = (id) => document.getElementById(id);

  /*
   * A published plan carries at least one non-zero digit in its key, code,
   * satellites, NAP or cross. A plan made only of empty/zero placeholders
   * ("000000" / "00") is a masked or not-yet-available answer: it must never
   * be treated as a complete publication nor overwrite real values.
   */
  function planHasRealValues(plan) {
    if (!plan || typeof plan !== 'object') return false;
    try {
      return /[1-9]/.test(JSON.stringify([
        plan.key, plan.code, plan.filter, plan.addition,
        plan.satellites, plan.nap, plan.cross, plan.rows
      ]));
    } catch (_) {
      return false;
    }
  }
  function standbyHasRealValues(standby) {
    return Array.isArray(standby?.rows)
      && standby.rows.some((row) => /[1-9]/.test(String(row?.nap2 ?? '') + String(row?.permutation ?? '')));
  }

  function ensureTableauComponents() {
    const view = get(VIEW_ID);
    if (!view) return tableauComponents;
    TABLEAU_COMPONENT_DEFINITIONS.forEach((definition) => {
      let host = view.querySelector(definition.selector);
      if (!host && definition.id === 'createdPrograms') {
        /*
         * Keep administrator-created programmes an autonomous loading slot
         * even before the first response tells us whether any custom card
         * exists. The renderer may remove this slot after an empty response.
         */
        host = document.createElement('section');
        host.id = 'createdProgramPortfolios';
        host.className = 'created-program-portfolios';
        host.innerHTML = '<h2>Programmes créés</h2>';
        view.appendChild(host);
      }
      if (!host) return;
      let component = tableauComponents.get(definition.id);
      if (!component) {
        component = createTableauComponent({
          ...definition,
          onData: (payload, context) => {
            paintIsolatedTableauPayload(definition.id, payload, context);
          },
          onError: (error, context) => {
            console.warn(
              `Tableau ${definition.label} indisponible`,
              error,
              context
            );
          }
        });
        tableauComponents.set(definition.id, component);
      }
      component.mount(host);
    });
    window.cidTableauComponents = tableauComponents;
    return tableauComponents;
  }

  function tableauComponent(id) {
    return ensureTableauComponents().get(id) || null;
  }

  function setTableauComponentAccess(featureKey, allowed) {
    const component = TABLEAU_COMPONENT_DEFINITIONS.find((definition) => (
      definition.featureKey === normalizeTableauxFeature(featureKey)
    ));
    if (!component) return;
    tableauComponent(component.id)?.setAccess(allowed);
  }

  /*
   * Paint only the component whose request just settled. The final aggregate
   * render remains as a reconciliation pass for shared date/grid metadata,
   * but it is no longer the first useful paint of every card.
   */
  function paintIsolatedTableauPayload(id, payload) {
    if (!payload) return;
    const planId = id === 'balsa' ? 'balsa' : id;
    if (['universal', 'intuition', 'oracle', 'lnb', 'balsa'].includes(planId)) {
      // A zero-only answer is reconciled by the aggregate render (which
      // keeps the last real copy); it never repaints a card with 000000.
      if (!planHasRealValues(payload)) return;
      const plan = { ...(payload || {}), id: planId };
      renderPlans([plan]);
      if (planId === 'universal') {
        renderSatellites(plan);
      } else if (planId === 'intuition') {
        renderSatelliteTable('.intuition-cross-satellites', plan);
        renderNap(plan, ['intuitionNap1a', 'intuitionNap1b'], 'intuitionNap2');
      } else if (planId === 'oracle') {
        renderSatelliteTable('.oracle-satellites', plan);
        renderNap(plan, ['oracleNap1'], 'oracleNap2');
      } else if (planId === 'balsa') {
        renderSatelliteTable('#manualSatellites', plan);
        renderNap(plan, ['intuitionKeyNap1a', 'intuitionKeyNap1b'], 'intuitionKeyNap2');
        renderManualProgram(plan);
      } else if (planId === 'lnb') {
        renderSatelliteTable('.lnb-satellites', plan);
        renderNap(plan, ['lnbNap1'], 'lnbNap2');
      }
      return;
    }
    if (id === 'standby') {
      if (!standbyHasRealValues(payload)) return;
      renderStandby(payload);
      return;
    }
    if (id === 'createdPrograms') {
      renderCreatedPrograms(Array.isArray(payload) ? payload : []);
      ensureTableauComponents();
    }
  }
  /*
   * The role boundary is set only after the current Supabase session has
   * been checked by resolveTableauxAdminAccess(). Account/profile hints are
   * not used to paint one account's private values into another account's
   * view.
   */
  const isVerifiedTableauxAdmin = () => (
    document.body.classList.contains('tableaux-admin')
  );
  const pad = (value) => String(value).padStart(2, '0');
  const dateToIso = (date) => {
    const year = date.getUTCFullYear();
    const month = pad(date.getUTCMonth() + 1);
    const day = pad(date.getUTCDate());
    return `${year}-${month}-${day}`;
  };
  const uiLocale = () => String(
    window.cidTranslation?.current?.()
      || localStorage.getItem('cid_i18n_locale')
      || localStorage.getItem('userLang')
      || 'fr'
  ).replace('_', '-');
  const uiTranslate = (key, fallback = key) => (
    window.cidTranslation?.t?.(key, fallback) || fallback
  );
  const formatDate = (date) => new Intl.DateTimeFormat(uiLocale(), {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    timeZone: 'Africa/Abidjan'
  }).format(date);
  const parseDate = (value) => {
    const date = new Date(`${value}T12:00:00.000Z`);
    return Number.isNaN(date.getTime()) ? new Date() : date;
  };
  const formatAccessAmount = (value) => Math.max(
    0,
    Math.trunc(Number(value) || 0)
  ).toLocaleString(uiLocale());
  const accessCurrencyLabel = (currency, plural = true) => {
    if (currency === 'stars') {
      return uiTranslate(
        plural ? 'balance.starPlural' : 'balance.starSingular',
        plural ? 'étoiles' : 'étoile'
      );
    }
    return uiTranslate(
      plural ? 'balance.tokenPlural' : 'balance.tokenSingular',
      plural ? 'jetons' : 'jeton'
    );
  };
  const valueOrLocked = (value, fallback = LOCKED_VALUE) => (
    value === undefined || value === null || String(value).trim() === ''
      ? fallback
      : String(value)
  );
  const escapeAccessHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
  let activeUnlockConfirmation = null;

  /*
   * Show the debit details before calling the access action. The action that
   * spends the balance is deliberately only invoked after this promise
   * resolves to true.
   */
  function requestTableauxUnlockConfirmation({
    label,
    rule,
    access,
    featureKey,
    trigger
  }) {
    if (activeUnlockConfirmation) activeUnlockConfirmation(false);

    const currency = rule?.unlock_currency === 'stars' ? 'stars' : 'tokens';
    const required = Math.max(0, Math.trunc(Number(
      currency === 'stars' ? rule?.required_stars : rule?.required_tokens
    ) || 0));
    const current = Math.max(0, Math.trunc(Number(access?.[currency]) || 0));
    const remaining = current - required;
    const renewal = renewalDates(access, featureKey, rule);
    const durationDays = renewal.durationDays;
    const currencyText = accessCurrencyLabel(currency, required !== 1);
    const durationText = `${durationDays} jour${durationDays === 1 ? '' : 's'}`;
    const missing = Math.max(0, required - current);
    const enoughBalance = current >= required;
    const remainingText = `${formatAccessAmount(Math.max(0, remaining))} ${
      accessCurrencyLabel(currency, remaining !== 1)
    }`;
    const missingText = `${formatAccessAmount(missing)} ${
      accessCurrencyLabel(currency, missing !== 1)
    }`;
    const validityStart = renewal.currentExpiry
      ? accessExpiryLabel(renewal.currentExpiry)
      : 'à partir de la confirmation';
    const validityEnd = accessExpiryLabel(renewal.nextExpiry);
    const actionSelector = enoughBalance
      ? 'data-tableaux-unlock-confirm'
      : 'data-tableaux-unlock-buy';
    const shortageTitle = currency === 'tokens'
      ? 'Jetons insuffisants'
      : 'Solde insuffisant';
    const actionLabel = enoughBalance
      ? 'Confirmer / Débloquer le tableau'
      : `Acheter ${missingText}`;

    return new Promise((resolve) => {
      let settled = false;
      const modal = document.createElement('div');
      modal.className = [
        'modal-overlay',
        'cid-payment-overlay',
        'cid-unlock-confirmation',
        'open',
        enoughBalance ? 'is-balance-sufficient' : 'is-balance-insufficient'
      ].join(' ');
      modal.setAttribute('role', 'presentation');
      modal.setAttribute(
        'aria-label',
        enoughBalance ? 'Confirmation du déblocage' : 'Solde insuffisant'
      );
      const theme = tableauThemeForFeature(access, featureKey);
      modal.dataset.tableauxTheme = theme.key;
      Object.entries({
        '--tableaux-subscription-accent': theme.accent,
        '--tableaux-subscription-accent-strong': theme.accentStrong,
        '--tableaux-subscription-tint': theme.tint,
        '--tableaux-subscription-tint-strong': theme.tintStrong,
        '--tableaux-subscription-ink': theme.ink,
        '--tableaux-subscription-contrast': theme.contrast
      }).forEach(([property, value]) => modal.style.setProperty(property, value));
      modal.innerHTML = `
        <section class="cid-unlock-confirmation__card"
                 role="dialog"
                 aria-modal="true"
                 aria-labelledby="cidUnlockConfirmationTitle">
          <span class="cid-unlock-confirmation__eyebrow">${
            enoughBalance ? 'Sécurité du déblocage' : shortageTitle
          }</span>
          <h2 id="cidUnlockConfirmationTitle">${
            enoughBalance ? 'Confirmer le déblocage' : shortageTitle
          }</h2>
          <p>${
            enoughBalance
              ? `Vérifiez les détails avant de débloquer ce tableau. Aucun ${currencyText} ne sera retiré sans votre validation.`
              : `Votre solde ne permet pas encore de débloquer ce tableau. Il vous manque ${missingText}. Achetez les jetons nécessaires pour continuer.`
          }</p>
          <div class="cid-unlock-confirmation__included">
            <strong>Détails de l’accès</strong>
            <ul>
              <li>Tableau : <b>${escapeAccessHtml(label)}</b></li>
              <li>Accès pendant <b>${escapeAccessHtml(durationText)}</b></li>
              ${renewal.currentExpiry
                ? `<li>Accès actuel jusqu’au : <b>${escapeAccessHtml(accessExpiryLabel(renewal.currentExpiry))}</b></li>`
                : ''}
              <li>Début de validité : <b>${escapeAccessHtml(validityStart)}</b></li>
              <li>Fin prévue : <b>${escapeAccessHtml(validityEnd)}</b></li>
            </ul>
            <small>${renewal.currentExpiry
              ? 'Les jours restants sont conservés et la nouvelle durée est ajoutée à la date actuelle.'
              : 'Ce déblocage concerne uniquement ce tableau et commence après votre confirmation.'}</small>
          </div>
          <dl class="cid-unlock-confirmation__summary">
            <div>
              <dt>Prix du tableau</dt>
              <dd>${formatAccessAmount(required)} ${currencyText}</dd>
            </div>
            <div>
              <dt>Solde actuel</dt>
              <dd>${formatAccessAmount(current)} ${accessCurrencyLabel(currency, current !== 1)}</dd>
            </div>
            <div class="${enoughBalance ? 'is-total' : 'is-insufficient'}">
              <dt>${enoughBalance ? 'Solde après le déblocage' : 'Jetons manquants'}</dt>
              <dd>${escapeAccessHtml(enoughBalance ? remainingText : missingText)}</dd>
            </div>
          </dl>
          <div class="cid-unlock-confirmation__actions">
            <button type="button"
                    class="tableaux-button tableaux-button--secondary"
                    data-tableaux-unlock-cancel>Annuler</button>
            <button type="button"
                    class="tableaux-button tableaux-button--primary cid-buy-button"
                    ${actionSelector}>
              ${escapeAccessHtml(actionLabel)}
            </button>
          </div>
        </section>`;

      const cancelButton = modal.querySelector('[data-tableaux-unlock-cancel]');
      const actionButton = modal.querySelector(`[${actionSelector}]`);

      const settle = (result) => {
        if (settled) return;
        settled = true;
        activeUnlockConfirmation = null;
        document.removeEventListener('keydown', onKeyDown);
        modal.remove();
        trigger?.focus?.({ preventScroll: true });
        resolve(result);
      };
      const onKeyDown = (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          settle({ confirmed: false, cancelled: true });
        }
      };

      cancelButton?.addEventListener('click', () => (
        settle({ confirmed: false, cancelled: true })
      ));
      actionButton?.addEventListener('click', () => (
        settle(enoughBalance
          ? { confirmed: true }
          : { buyTokens: true, missing, currency })
      ));
      modal.addEventListener('click', (event) => {
        if (event.target === modal) {
          settle({ confirmed: false, cancelled: true });
        }
      });
      document.addEventListener('keydown', onKeyDown);
      document.body.appendChild(modal);
      activeUnlockConfirmation = settle;
      cancelButton?.focus({ preventScroll: true });
    });
  }

  /*
   * Tableaux is a fixed scroll surface. Calling scrollIntoView() on a fixed
   * element during the first mobile paint makes the browser resolve the
   * document position before the visual viewport is stable; the header can
   * then appear to jump away and an empty strip is left below the page.
   *
   * Keep the surface anchored to the actual visible viewport instead. The
   * inline values deliberately win over the legacy dynamically-loaded
   * Tableaux styles, while the CSS file provides a 100dvh fallback.
   */
  function syncTableauxViewport({ resetScroll = false } = {}) {
    const view = get(VIEW_ID);
    if (!view || view.hidden) return;

    const viewport = window.visualViewport;
    const viewportHeight = Math.max(
      1,
      Math.round(viewport?.height || window.innerHeight || document.documentElement.clientHeight || 1)
    );
    const header = document.querySelector('.site-header');
    const headerBottom = header
      ? Math.max(0, Math.ceil(header.getBoundingClientRect().bottom))
      : 0;
    const top = Math.min(viewportHeight, headerBottom);
    const height = Math.max(1, viewportHeight - top);
    const nextTop = `${top}px`;
    const nextHeight = `${height}px`;
    const unchanged = view.style.getPropertyValue('--cid-tableaux-viewport-top') === nextTop
      && view.style.getPropertyValue('--cid-tableaux-viewport-height') === nextHeight;

    if (unchanged) {
      if (resetScroll) view.scrollTop = 0;
      return;
    }

    view.style.setProperty('--cid-tableaux-viewport-top', nextTop);
    view.style.setProperty('--cid-tableaux-viewport-height', nextHeight);
    view.style.setProperty('top', nextTop, 'important');
    view.style.setProperty('bottom', 'auto', 'important');
    view.style.setProperty('height', nextHeight, 'important');
    view.style.setProperty('min-height', '0px', 'important');
    view.style.setProperty('max-height', nextHeight, 'important');
    view.style.setProperty('overflow-x', 'hidden', 'important');
    view.style.setProperty('overflow-y', 'auto', 'important');

    if (resetScroll) view.scrollTop = 0;
  }

  function scheduleTableauxViewportSync({ resetScroll = false, settle = false } = {}) {
    const raf = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : (callback) => window.setTimeout(callback, 0);
    const cancelRaf = typeof cancelAnimationFrame === 'function'
      ? cancelAnimationFrame
      : clearTimeout;
    if (viewportSyncFrame) cancelRaf(viewportSyncFrame);
    const sync = () => {
      viewportSyncFrame = 0;
      syncTableauxViewport({ resetScroll });
      if (settle) {
        raf(() => syncTableauxViewport({ resetScroll }));
      }
    };
    viewportSyncFrame = raf(sync);
  }

  /*
   * Tableaux scroll guard.
   *
   * Access revalidation (window focus, visibility, account/entitlement
   * events) re-locks the cards for a moment: the LNB satellite rows collapse
   * to one masked row and the cards are re-ordered, then the verified render
   * restores them. While the visitor sits at the bottom (blue LNB card) that
   * transient shrink made the browser clamp the scroll position, so the view
   * jumped back up to Balsa Plus and stayed there.
   *
   * The guard remembers the position the visitor actually scrolled to and,
   * when the position moves without any gesture or intentional scroll,
   * restores it. A bottom spacer temporarily keeps the scroll extent while
   * the content is shorter; it shrinks as soon as the content grows back or
   * the visitor scrolls up.
   */
  const SCROLL_GUARD_JUMP_PX = 24;
  const SCROLL_GUARD_GESTURE_MS = 1200;
  const SCROLL_GUARD_MOMENTUM_MS = 260;
  const SCROLL_GUARD_RESTORE_MS = 1600;
  const SCROLL_GUARD_RELEASE_MS = 8000;
  const tableauxScrollGuard = {
    view: null,
    floor: null,
    anchor: 0,
    gestureUntil: 0,
    programmaticUntil: 0,
    lastUserScrollAt: 0,
    restoreUntil: 0,
    restoreFrame: 0,
    releaseTimer: 0,
    restoring: false
  };

  function markTableauxProgrammaticScroll(durationMs = 2000) {
    tableauxScrollGuard.programmaticUntil = Date.now() + durationMs;
    tableauxScrollGuard.restoreUntil = 0;
  }

  function resetTableauxScrollGuard() {
    tableauxScrollGuard.anchor = 0;
    tableauxScrollGuard.restoreUntil = 0;
    markTableauxProgrammaticScroll();
    setTableauxScrollFloor(0);
  }

  function tableauxScrollFloor() {
    const { view } = tableauxScrollGuard;
    if (!view) return null;
    let floor = tableauxScrollGuard.floor;
    if (!floor || floor.parentNode !== view) {
      floor = view.querySelector(':scope > .cid-tableaux-scroll-floor')
        || document.createElement('div');
      floor.className = 'cid-tableaux-scroll-floor';
      floor.setAttribute('aria-hidden', 'true');
      floor.style.cssText = 'display:block;height:0;margin:0;padding:0;'
        + 'border:0;pointer-events:none;flex:none;';
      tableauxScrollGuard.floor = floor;
    }
    // Keep the spacer after every card (re-renders append into the stack).
    if (floor.parentNode !== view || view.lastElementChild !== floor) {
      view.appendChild(floor);
    }
    return floor;
  }

  function tableauxScrollFloorHeight() {
    const floor = tableauxScrollGuard.floor;
    return floor && floor.parentNode === tableauxScrollGuard.view
      ? (parseFloat(floor.style.height) || 0)
      : 0;
  }

  function setTableauxScrollFloor(height) {
    const next = Math.max(0, Math.ceil(height));
    if (!next) {
      // No spacer in the layout at all when it is not needed (no grid gap).
      tableauxScrollGuard.floor?.remove();
      return;
    }
    const floor = tableauxScrollFloor();
    if (floor) floor.style.height = `${next}px`;
  }

  /* Natural scroll extent of the cards, without the temporary spacer. */
  function tableauxNaturalMaxScroll() {
    const { view } = tableauxScrollGuard;
    if (!view) return 0;
    return Math.max(0, view.scrollHeight - tableauxScrollFloorHeight() - view.clientHeight);
  }

  /* Never keep more spacer than needed to reach the remembered position. */
  function trimTableauxScrollFloor() {
    const current = tableauxScrollFloorHeight();
    if (!current) return;
    const { view } = tableauxScrollGuard;
    const needed = Math.max(0, Math.max(view.scrollTop, tableauxScrollGuard.anchor)
      - tableauxNaturalMaxScroll());
    if (needed < current) setTableauxScrollFloor(needed);
  }

  function restoreTableauxScroll() {
    const guard = tableauxScrollGuard;
    const { view } = guard;
    guard.restoreFrame = 0;
    if (!view || view.hidden || Date.now() > guard.restoreUntil) {
      trimTableauxScrollFloor();
      // If the cards stay shorter (e.g. access really changed), release the
      // spacer later instead of leaving blank space below the last card.
      window.clearTimeout(guard.releaseTimer);
      if (tableauxScrollFloorHeight()) {
        guard.releaseTimer = window.setTimeout(() => {
          if (Date.now() < guard.restoreUntil) return;
          markTableauxProgrammaticScroll(400);
          setTableauxScrollFloor(0);
        }, SCROLL_GUARD_RELEASE_MS);
      }
      return;
    }
    const deficit = guard.anchor - tableauxNaturalMaxScroll();
    if (deficit > tableauxScrollFloorHeight()) setTableauxScrollFloor(deficit);
    if (Math.abs(view.scrollTop - guard.anchor) > 1) {
      guard.restoring = true;
      view.scrollTop = guard.anchor;
      guard.restoring = false;
    }
    guard.restoreFrame = requestAnimationFrame(restoreTableauxScroll);
  }

  function scheduleTableauxScrollRestore() {
    const guard = tableauxScrollGuard;
    guard.restoreUntil = Date.now() + SCROLL_GUARD_RESTORE_MS;
    if (!guard.restoreFrame) {
      guard.restoreFrame = requestAnimationFrame(restoreTableauxScroll);
    }
  }

  function installTableauxScrollGuard() {
    const view = get(VIEW_ID);
    const guard = tableauxScrollGuard;
    if (!view || guard.view === view) return;
    guard.view = view;
    const gesture = () => {
      guard.gestureUntil = Date.now() + SCROLL_GUARD_GESTURE_MS;
      guard.restoreUntil = 0;
    };
    ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown']
      .forEach((type) => view.addEventListener(type, gesture, { passive: true, capture: true }));
    // iOS momentum continues after the finger leaves the screen.
    view.addEventListener('touchend', gesture, { passive: true, capture: true });
    view.addEventListener('scroll', () => {
      if (guard.restoring || view.hidden) return;
      const now = Date.now();
      const top = view.scrollTop;
      const userDriven = now < guard.gestureUntil
        || now - guard.lastUserScrollAt < SCROLL_GUARD_MOMENTUM_MS;
      if (userDriven || now < guard.programmaticUntil) {
        if (userDriven) guard.lastUserScrollAt = now;
        guard.anchor = top;
        guard.restoreUntil = 0;
        trimTableauxScrollFloor();
        return;
      }
      // A move to the very top is an explicit route/catalogue reset.
      if (top <= 1) {
        guard.anchor = 0;
        setTableauxScrollFloor(0);
        return;
      }
      if (guard.anchor - top > SCROLL_GUARD_JUMP_PX) {
        scheduleTableauxScrollRestore();
        return;
      }
      guard.anchor = top;
    }, { passive: true });
    // Content grew back (verified render): drop the spacer that is no longer needed.
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        if (!tableauxScrollFloorHeight()) return;
        if (Date.now() < guard.restoreUntil) return;
        trimTableauxScrollFloor();
      });
      observer.observe(view);
      const watchStack = () => {
        Array.from(view.children).forEach((child) => {
          if (child !== guard.floor) observer.observe(child);
        });
      };
      watchStack();
      new MutationObserver(watchStack).observe(view, { childList: true });
    }
  }

  function bindTableauxViewportSync() {
    installTableauxScrollGuard();
    if (viewportSyncBound) return;
    viewportSyncBound = true;
    const schedule = () => {
      if (document.body.classList.contains('tableaux-active')) {
        scheduleTableauxViewportSync();
      }
    };
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('orientationchange', schedule, { passive: true });
    window.visualViewport?.addEventListener('resize', schedule, { passive: true });
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(schedule);
      document.querySelector('.site-header') && observer.observe(
        document.querySelector('.site-header')
      );
    }
  }

  function setTableauxAdminAccess(isAdmin) {
    document.body.classList.toggle('tableaux-admin', Boolean(isAdmin));
    if (!isAdmin) {
      const status = get(VIEW_ID)?.querySelector('#tableauxRemoteStatus');
      if (status) {
        status.hidden = true;
        status.textContent = '';
        status.dataset.state = 'ready';
      }
    }
  }

  /*
   * The administrator role is checked once per account and per session
   * (auth check + protected function). Anticipé, Tableaux and every resume
   * used to repeat both round trips before painting, which delayed the cards
   * on a weak mobile connection. The answer is reused for the same account
   * and re-read after an account change, a reconnection or an admin update.
   */
  let adminAccessMemo = { userId: null, promise: null };
  function forgetTableauxAdminAccess() {
    adminAccessMemo = { userId: null, promise: null };
  }
  function resolveTableauxAdminAccess() {
    const userId = String(window.cidAuthCurrentUserId || '');
    if (adminAccessMemo.promise && adminAccessMemo.userId === userId) {
      return adminAccessMemo.promise.then((allowed) => {
        if (String(window.cidAuthCurrentUserId || '') === userId) {
          window.cidIsAdmin = allowed === true;
          setTableauxAdminAccess(allowed === true);
        }
        return allowed === true;
      });
    }
    const offlineAtStart = navigator.onLine === false;
    const promise = resolveTableauxAdminAccessLive();
    adminAccessMemo = { userId, promise };
    promise.then((allowed) => {
      // A negative answer read offline is not kept: retry when online.
      if ((offlineAtStart || navigator.onLine === false) && allowed !== true
        && adminAccessMemo.promise === promise) forgetTableauxAdminAccess();
    }, () => {
      if (adminAccessMemo.promise === promise) forgetTableauxAdminAccess();
    });
    return promise;
  }
  window.addEventListener('online', forgetTableauxAdminAccess);
  window.addEventListener('cid:admin-access-updated', forgetTableauxAdminAccess);
  // localStorage was evicted and the Cache Storage mirror restored it after
  // the first paint: show the restored copy instead of the 00 mould.
  window.addEventListener('cid:data-cache-restored', () => {
    const view = get(VIEW_ID);
    if (view?.dataset.mounted !== 'true' || view.dataset.tableauxLocalPaint) return;
    try { paintFromDevice(); } catch (_) {}
  });

  async function resolveTableauxAdminAccessLive() {
    const expectedUserId = String(window.cidAuthCurrentUserId || '');
    /*
     * The account administrator is authenticated by Supabase. Confirm the
     * Supabase role through the protected admin function as well; otherwise
     * the server can return the real Balsa payload and this local display
     * boundary can still repaint it as 0-3-2-0.
     */
    try {
      const bridge = await Promise.resolve(window.cidSupabaseReady);
      const client = bridge?.client;
      if (client?.auth?.getUser && client?.functions?.invoke) {
        const { data: userData, error: userError } =
          await client.auth.getUser();
        if (!userError && userData?.user?.id) {
          const { data, error } = await client.functions.invoke(
            'admin-method-control',
            { body: { action: 'list-access' } }
          );
          if (!error && data?.ok === true
            && String(window.cidAuthCurrentUserId || userData.user.id) === String(userData.user.id)
            && String(window.cidAuthCurrentUserId || '') === expectedUserId) {
            window.cidIsAdmin = true;
            setTableauxAdminAccess(true);
            return true;
          }

          /*
           * Do not fall back to a browser-side user_roles query. The Edge
           * Function is the single authorization boundary and the client
           * must not read the authorization table directly.
           */
        }
      }
    } catch (error) {
      console.warn('Rôle administrateur Supabase indisponible', error);
    }

    /*
     * Do not use the Websim creator/owner identity as a fallback here.
     * Several Supabase accounts can use the same Build tab; treating the
     * Websim owner as the current administrator would make a test account
     * inherit the previous administrator's private cards and hide its
     * purchase buttons.
     */
    window.cidIsAdmin = false;
    setTableauxAdminAccess(false);
    return false;
  }

  /*
   * Tableaux styles live in the single application stylesheet, scoped to
   * `.cid-tableaux-scope`. Nothing is injected or removed at navigation time,
   * so entering or leaving the route can never block loading or scrolling.
   * Kept as resolved no-ops for Anticipé/history callers.
   */
  function ensureOriginalStyles() {
    return Promise.resolve();
  }

  function removeOriginalStyles() {}

  /*
   * The prediction shell is deliberately synchronous. It is the canonical
   * first paint for every visitor; remote data is an optional hydration pass,
   * never a prerequisite for mounting the UI.
   */
  function skeletonCombinationMarkup() {
    return `<div class="satellite-combination">
      <span class="satellite-number">${LOCKED_VALUE}</span>
      <span class="satellite-operator">+</span>
      <span class="satellite-number">${LOCKED_VALUE}</span>
    </div>`;
  }

  function skeletonCrossMarkup(containerClass, title, siteUrl) {
    return `<div class="container${containerClass ? ` ${containerClass}` : ''}">
      <div class="date">${LOCKED_VALUE}</div>
      <div class="title-text">${title}</div>
      <div class="cross">
        <div class="cross-line cross-line-vertical"></div>
        <div class="cross-line cross-line-horizontal"></div>
        <div class="cross-number cross-number-1" data-cross-position="top">${LOCKED_CROSS.top}</div>
        <div class="cross-number cross-number-2" data-cross-position="bottom">${LOCKED_CROSS.bottom}</div>
        <div class="cross-number cross-number-3" data-cross-position="right">${LOCKED_CROSS.right}</div>
        <div class="cross-number cross-number-6" data-cross-position="left">${LOCKED_CROSS.left}</div>
      </div>
      <div class="site-url">${siteUrl}</div>
    </div>`;
  }

  function skeletonSatelliteTableMarkup({
    tableClass,
    tableId = '',
    title,
    keyTitle,
    napIds
  }) {
    const [nap1a, nap1b, nap2] = napIds;
    return `<div class="table-container satellites-table-container">
      <table class="color-table ${tableClass}"${tableId ? ` id="${tableId}"` : ''}>
        <tr><th colspan="3"><div class="table-date">${LOCKED_VALUE}</div>${title}</th></tr>
        <tr><td>Satellite</td><td>Combinaison 1</td><td>Combinaison 2</td></tr>
        <tr>
            <td>${LOCKED_VALUE}</td>
          <td>${skeletonCombinationMarkup()}</td>
          <td>${skeletonCombinationMarkup()}</td>
        </tr>
        <tr><th colspan="3">${keyTitle}</th></tr>
        <tr>
          <td><div class="nap-cell"><div class="nap-label">NAP1</div><div class="nap-value" id="${nap1a}">${LOCKED_VALUE}</div></div></td>
          <td><div class="nap-cell"><div class="nap-label">NAP1</div><div class="nap-value" id="${nap1b}">${LOCKED_VALUE}</div></div></td>
          <td><div class="nap-cell"><div class="nap-label">NAP2</div><div class="nap-value" id="${nap2}">${LOCKED_VALUE}</div></div></td>
        </tr>
      </table>
      <div class="site-url table-signature">www.cidmap.com</div>
    </div>`;
  }

  function skeletonPortfolioMarkup({
    id,
    containerClass = '',
    title,
    siteUrl,
    table
  }) {
    const featureKey = PORTFOLIO_ACCESS[id] || `tableaux-${id}`;
    return `<div id="tableau-${id}"
                 class="portfolio-${id}"
                 data-tableaux-route="${featureKey}"
                 data-tableaux-feature="${featureKey}">
      <div class="container${containerClass ? ` ${containerClass}` : ''}">
        <div class="date">${LOCKED_VALUE}</div>
        <div class="title-text">${title}</div>
        <div class="key-container"><div class="key-label">la clé:</div><div class="numbers">${LOCKED_KEY_VALUE}</div></div>
        <div class="order-container"><div class="order-label">ordre:</div><div class="numbers">${LOCKED_KEY_VALUE}</div></div>
        <div class="key-info"><p><span>Code:</span> <strong>${LOCKED_VALUE}</strong> | <span>Filtre:</span> <strong>${LOCKED_VALUE}</strong> | <span>addition:</span> <strong>${LOCKED_VALUE}</strong></p></div>
        <div class="site-url key-signature">${siteUrl}</div>
      </div>
      ${skeletonCrossMarkup(containerClass, `croix ${title.replace(/^CLÉ /i, '')}`, siteUrl)}
      ${skeletonSatelliteTableMarkup(table)}
    </div>`;
  }

  function buildTableauxSkeletonMarkup() {
    return `
      <div id="tableauxRemoteStatus" class="tableaux-remote-status" role="status" aria-live="polite"></div>
      ${skeletonPortfolioMarkup({
        id: 'universal',
        title: 'CLÉ UNIVERSELLE',
        siteUrl: 'www.cidmap.com',
        table: {
          tableClass: 'universal-satellites',
          tableId: 'universalSatellites',
          title: 'SATELLITES CROIX UNIVERSELLE',
          keyTitle: 'CLÉ UNIVERSELLE',
          napIds: ['universalNap1a', 'universalNap1b', 'universalNap2']
        }
      })}
      ${skeletonPortfolioMarkup({
        id: 'intuition',
        containerClass: 'intuition',
        title: 'CLÉ INTUITION',
        siteUrl: 'www.cidmap.com',
        table: {
          tableClass: 'intuition-cross-satellites',
          tableId: 'intuitionCrossSatellites',
          title: 'SATELLITES CROIX INTUITION',
          keyTitle: 'CLÉ INTUITION',
          napIds: ['intuitionNap1a', 'intuitionNap1b', 'intuitionNap2']
        }
      })}
      ${skeletonPortfolioMarkup({
        id: 'oracle',
        containerClass: 'oracle',
        title: 'CLÉ ORACLE',
        siteUrl: 'www.cidmap.com',
        table: {
          tableClass: 'oracle-satellites',
          title: 'SATELLITES CROIX ORACLE',
          keyTitle: 'CLÉ ORACLE',
          napIds: ['oracleNap1', 'oracleNap1b', 'oracleNap2']
        }
      })}
      ${skeletonPortfolioMarkup({
        id: 'manual',
        containerClass: 'manual',
        title: 'CLÉ BALSA PLUS',
        siteUrl: 'www.cidmap.com',
        table: {
          tableClass: 'manual-satellites',
          tableId: 'manualSatellites',
          title: 'SATELLITES CROIX BALSA PLUS',
          keyTitle: 'CLÉ BALSA PLUS',
          napIds: ['intuitionKeyNap1a', 'intuitionKeyNap1b', 'intuitionKeyNap2']
        }
      })}
      ${skeletonPortfolioMarkup({
        id: 'lnb',
        containerClass: 'lnb',
        title: 'CLÉ LNB',
        siteUrl: 'www.cidmap.com',
        table: {
          tableClass: 'lnb-satellites',
          title: 'SATELLITES CROIX LNB',
          keyTitle: 'CLÉ LNB',
          napIds: ['lnbNap1', 'lnbNap1b', 'lnbNap2']
        }
      })}
      <div id="tableau-standby"
           class="portfolio-standby"
           data-tableaux-route="tableaux-standby"
           data-tableaux-feature="tableaux-standby">
        <div class="table-container" id="standbyContainer">
          <table class="color-table standby-week-table">
            <thead><tr><th colspan="3"><div class="table-date" id="standbyWeekDate">${LOCKED_VALUE}</div>STAND-BY DE LA SEMAINE</th></tr>
            <tr><th>Pays</th><th>NAP2</th><th>Permutation</th></tr></thead>
            <tbody id="standbyRows"><tr><td class="standby-country-cell">Pays</td><td class="nap2-cell">${LOCKED_VALUE}</td><td class="perm-cell">${LOCKED_VALUE}</td></tr></tbody>
            <tfoot><tr><td colspan="3" id="standbyNextCell">Prochain tirage Stand-by : <span id="standbyNextDate">${LOCKED_VALUE}</span></td></tr></tfoot>
          </table>
          <div class="site-url table-signature">www.cidmap.com</div>
        </div>
      </div>`;
  }

  /*
   * Warm the Tableaux styles while the startup loader is still visible.
   * Stylesheets are fetched into the browser cache instead of being attached
   * to the document here: the Tableaux CSS contains global selectors and must
   * only be active while the Tableaux view is selected.
   */
  function preloadTableauxView() {
    // Styles are already part of the application stylesheet.
    if (!tableauxPreloadPromise) tableauxPreloadPromise = Promise.resolve(null);
    return tableauxPreloadPromise;
  }

  function setViewVisibility(visible) {
    const view = get(VIEW_ID);
    if (!view) return;
    if (visible && !view.dataset.mounted && !view.firstElementChild) {
      /*
       * Paint the complete local mould immediately. The network and the
       * legacy stylesheet may arrive later, but the route already owns its
       * final card geometry and never collapses to a one-line blank state.
       */
      view.innerHTML = buildTableauxSkeletonMarkup();
      view.dataset.tableauxMountState = 'loading';
      view.setAttribute('aria-busy', 'true');
      paintFromDevice();
    }
    view.hidden = !visible;
    view.style.display = visible ? 'block' : 'none';
    view.setAttribute('aria-hidden', String(!visible));
  }

  function hideOtherViews() {
    window.rejectedController?.leave?.();
    window.hideMatriceView?.();
    window.hideAnticipationView?.();
    ['topBanner', 'redCross', 'redCrossClone', 'categoriesView',
      'countryButtons', 'matrixCalculatorPanel', 'results', 'profileViewContainer',
      'croixViewContainer', 'anticipationViewContainer']
      .forEach((id) => {
        const element = get(id);
        if (!element) return;
        element.style.display = 'none';
        element.hidden = true;
        element.setAttribute('aria-hidden', 'true');
      });
    ['currentDateTime', 'nextAvailableTime', 'nextDay', 'drawNumber']
      .forEach((id) => { const element = get(id); if (element) element.style.display = 'none'; });
    window.scrollTo(0, 0);
    get(VIEW_ID)?.scrollTo?.({ top: 0, left: 0, behavior: 'auto' });
  }

  function markButtonActive() {
    document.querySelectorAll('.category-item.active, .plant-btn.active')
      .forEach((item) => {
        item.classList.remove('active');
        item.removeAttribute('aria-current');
        if (item.closest('.category-bar')) item.setAttribute('aria-pressed', 'false');
      });
    document.querySelectorAll(`#${BUTTON_ID}`).forEach((button) => {
      button.classList.add('active');
      button.setAttribute('aria-current', 'page');
      button.setAttribute('aria-pressed', 'true');
    });
  }

  function getPortfolio(plan) {
    const portfolioId = normalizeTableauPlanId(plan?.id) === 'balsa'
      ? 'manual'
      : normalizeTableauPlanId(plan?.id);
    return get(VIEW_ID)?.querySelector(`.portfolio-${portfolioId}`) || null;
  }

  function removeDuplicateOfficialPortfolios(view) {
    if (!view) return;
    Object.values(PORTFOLIO_SELECTORS).forEach((selector) => {
      const matches = Array.from(view.querySelectorAll(`:scope > ${selector}`));
      matches.slice(1).forEach((duplicate) => duplicate.remove());
    });
  }

  function removeDuplicateOracleKeyRows(view) {
    const oracle = view?.querySelector('.portfolio-oracle');
    const table = oracle?.querySelector('table.oracle-satellites');
    if (!table) return;

    const rows = Array.from(table.querySelectorAll('tr'));
    const keyRows = rows.filter((row) => (
      row.querySelector('th[colspan="3"]')
      && row.textContent.trim().replace(/\s+/g, ' ').toUpperCase() === 'CLÉ ORACLE'
    ));
    keyRows.slice(1).forEach((row) => row.remove());
  }

  function normalizeTableauxFeature(value) {
    const raw = value && typeof value === 'object'
      ? value.feature_key || value.featureKey || value.key || value.slug
      : value;
    return normalizeTableauFeatureKey(raw);
  }

  function tableauxViewUi() {
    const view = get(VIEW_ID);
    if (!view) return null;
    view.querySelector('#tableauxSectionsOverview')?.remove();
    view.querySelector('#tableauxSectionDetail')?.remove();
    removeDuplicateOfficialPortfolios(view);
    removeDuplicateOracleKeyRows(view);

    let header = view.querySelector('#tableauxPageHeader');
    if (!header) {
      header = document.createElement('header');
      header.id = 'tableauxPageHeader';
      header.className = 'tableaux-page-header';
      view.insertBefore(header, view.firstElementChild);
    }
    let stack = view.querySelector('#tableauxProgramStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'tableauxProgramStack';
      stack.className = 'tableaux-program-stack';
      header.after(stack);
    }

    // Every schema remains mounted in one continuous page. No offer/detail
    // layer is inserted between the fixed shell and the individual cards.
    const portfolios = [];
    const seen = new Set();
    Object.values(PORTFOLIO_SELECTORS).forEach((selector) => {
      // Only the official top-level portfolios belong to this collector.
      // Descendant templates inside “Programmes personnalisés” must not be
      // reparented into the official stack.
      view.querySelectorAll(`:scope > ${selector}`).forEach((portfolio) => {
        if (seen.has(portfolio)) return;
        seen.add(portfolio);
        portfolios.push(portfolio);
      });
    });
    portfolios.forEach((portfolio) => stack.appendChild(portfolio));
    return { view, header, stack };
  }

  function catalogueModeLabel(mode) {
    return mode === TABLEAUX_CATALOGUE_MODES.COLLECTIVE
      ? 'Catalogue collectif'
      : 'Catalogue individuel';
  }

  function setPortfolioCatalogueVisibility(portfolio, visible, mode) {
    if (!portfolio) return;
    portfolio.hidden = !visible;
    portfolio.setAttribute('aria-hidden', String(!visible));
    portfolio.dataset.tableauxCatalogueMode = visible ? mode : '';
    /*
     * The legacy stylesheet has several highly-specific display rules for
     * the portfolio cards. The explicit hidden attribute is reinforced by a
     * data marker so the active catalogue remains unambiguous to both CSS
     * and assistive technology while switching tabs.
     */
    portfolio.toggleAttribute('data-tableaux-catalogue-visible', visible);
  }

  function activeSubscriptionForAccess(access) {
    const subscription = access?.subscription;
    if (!subscription || subscription.status !== 'active') return null;
    if (subscription.started_at
      && Date.parse(subscription.started_at) > Date.now()) return null;
    if (subscription.expires_at) {
      const expiresAt = Date.parse(subscription.expires_at);
      if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
    }
    return subscription;
  }

  function configuredTableauEntries(access) {
    const entries = new Map();
    const add = (featureKey, displayName = '', theme = null) => {
      const key = normalizeTableauxFeature(featureKey);
      if (!key.startsWith('tableaux-')) return;
      const cleanName = String(displayName || '').trim();
      const current = entries.get(key);
      if (!current || (!current.displayName && cleanName)) {
        entries.set(key, {
          featureKey: key,
          displayName: cleanName,
          theme: theme && typeof theme === 'object' ? theme : null
        });
      } else if (current && !current.theme && theme && typeof theme === 'object') {
        current.theme = theme;
      }
    };

    /*
     * The feature rules are the authoritative names for Tableaux. Grid
     * assignments are merged only to cover wildcard offers and installations
     * where a plan was configured before its individual rule was created.
     */
    (Array.isArray(access?.rules) ? access.rules : []).forEach((rule) => {
      add(
        rule?.feature_key || rule?.featureKey,
        rule?.display_name,
        rule?.theme
      );
    });
    (Array.isArray(access?.gridAssignments) ? access.gridAssignments : [])
      .filter((assignment) => assignment?.enabled !== false)
      .forEach((assignment) => {
        const key = String(assignment?.grid_key || '').trim();
        if (key) {
          add(
            key.startsWith('tableaux-') ? key : `tableaux-${key}`,
            assignment.display_name,
            assignment.theme
          );
        }
      });
    (Array.isArray(access?.plans) ? access.plans : []).forEach((plan) => {
      (Array.isArray(plan?.features) ? plan.features : []).forEach((feature) => {
        const normalized = normalizeTableauxFeature(feature);
        if (normalized !== 'tableaux') {
          add(normalized, '', feature?.theme || plan?.theme);
        }
      });
    });
    return Array.from(entries.values()).sort((left, right) => (
      left.displayName.localeCompare(right.displayName, uiLocale(), { sensitivity: 'base' })
      || left.featureKey.localeCompare(right.featureKey)
    ));
  }

  function validThemeColor(value) {
    const color = String(value || '').trim();
    return /^#[0-9a-f]{6}$/i.test(color) ? color : '';
  }

  function themeFromConfiguredEntry(access, featureKey) {
    const normalized = normalizeTableauxFeature(featureKey);
    const entry = configuredTableauEntries(access)
      .find((item) => item.featureKey === normalized);
    const custom = entry?.theme;
    if (!custom || typeof custom !== 'object') return null;
    const accent = validThemeColor(custom.accent || custom.primary || custom.color);
    const background = validThemeColor(custom.background || custom.surface);
    const text = validThemeColor(custom.text || custom.foreground);
    if (!accent && !background && !text) return null;
    const customAccent = accent || background || TABLEAUX_THEME_PRESETS.blue.accent;
    return {
      ...(TABLEAUX_THEME_PRESETS.blue),
      key: 'custom',
      accent: customAccent,
      accentStrong: accent || background || TABLEAUX_THEME_PRESETS.blue.accentStrong,
      tint: `color-mix(in srgb, ${customAccent} 16%, transparent)`,
      tintStrong: `color-mix(in srgb, ${customAccent} 26%, transparent)`,
      ink: text || TABLEAUX_THEME_PRESETS.blue.ink,
      contrast: text || TABLEAUX_THEME_PRESETS.blue.contrast
    };
  }

  function tableauThemeForFeature(access, featureKey) {
    const configured = themeFromConfiguredEntry(access, featureKey);
    if (configured) return configured;
    const key = normalizeTableauxFeature(featureKey);
    return TABLEAUX_THEME_PRESETS[
      TABLEAUX_THEME_BY_FEATURE[key] || 'blue'
    ];
  }

  function applyPortfolioSurfaceTheme(portfolio, access) {
    if (!portfolio) return null;
    const theme = tableauThemeForFeature(access, featureKeyForPortfolio(portfolio));
    portfolio.dataset.tableauxTheme = theme.key;
    Object.entries({
      '--tableaux-panel-color': theme.accent,
      '--tableaux-panel-color-strong': theme.accentStrong,
      '--tableaux-panel-tint': theme.tint,
      '--tableaux-panel-tint-strong': theme.tintStrong,
      '--tableaux-panel-ink': theme.ink,
      '--tableaux-panel-contrast': theme.contrast,
      '--tableaux-action-color': theme.accent,
      '--tableaux-action-color-strong': theme.accentStrong,
      '--tableaux-action-contrast': theme.contrast,
      // Publication card outline: identifies the module at a glance
      // (bright yellow uses its stronger tone to stay visible on white).
      '--tableaux-post-border': theme.key === 'yellow' ? theme.accentStrong : theme.accent
    }).forEach(([property, value]) => {
      portfolio.style.setProperty(property, value);
    });
    return theme;
  }

  function activePlanSlugs(access) {
    const union = window.cidSubscriptionUnion;
    if (union) return new Set(union.validPlans(access).map((entry) => entry.slug));
    const subscription = activeSubscriptionForAccess(access);
    return new Set(subscription?.plan_slug ? [String(subscription.plan_slug).toLowerCase()] : []);
  }

  function isPlanActive(access, plan) {
    // Several plans can be active together; each one is checked by itself.
    return activePlanSlugs(access).has(String(plan?.slug || '').toLowerCase());
  }

  function collectivePlansForAccess(access) {
    const activeSlugs = activePlanSlugs(access);
    const plans = (Array.isArray(access?.plans) ? access.plans : []).filter((plan) => (
      (plan?.enabled !== false
        || activeSlugs.has(String(plan?.slug || '').toLowerCase()))
      &&
      Array.isArray(plan?.features)
      && plan.features.some((feature) => (
        normalizeTableauxFeature(feature) === 'tableaux'
        || normalizeTableauxFeature(feature).startsWith('tableaux-')
      ))
    ));
    return plans.slice().sort((left, right) => (
      Number(isPlanActive(access, right)) - Number(isPlanActive(access, left))
      || (Number(left?.sort_order ?? left?.position ?? 0)
        - Number(right?.sort_order ?? right?.position ?? 0))
      || String(left?.display_name || left?.slug || '').localeCompare(
        String(right?.display_name || right?.slug || ''),
        uiLocale(),
        { sensitivity: 'base' }
      )
    ));
  }

  function portfolioInCatalogue(portfolio, access, mode, selectedPlan = null) {
    const featureKey = featureKeyForPortfolio(portfolio);
    if (!featureKey) return false;
    // Removed from the main Tableaux page by an administrator.
    if (!displayAllowsFeature(featureKey)) return false;
    if (mode === TABLEAUX_CATALOGUE_MODES.COLLECTIVE) {
      return Boolean(
        selectedPlan && tableauxPlanIncludesFeature(selectedPlan, featureKey)
      );
    }
    const source = tableauAccessSource(access, featureKey);
    return source.individualConfigured;
  }

  function renderTableauxSections(access) {
    const ui = tableauxViewUi();
    if (!ui) return;
    currentAccessState = access;
    ui.view.dataset.tableauxMode = 'all';
    const collectivePlans = collectivePlansForAccess(access);
    const configuredModes = {
      individual: Object.values(PORTFOLIO_SELECTORS).some((selector) => (
        Array.from(ui.view.querySelectorAll(selector)).some((portfolio) => (
          portfolioInCatalogue(portfolio, access, 'individual')
        ))
      )),
      collective: collectivePlans.length > 0
    };
    const currentMode = ui.view.dataset.tableauxCatalogueMode;
    /*
     * Once the visitor has chosen a tab, keep that tab even when its
     * catalogue is empty. Falling back to the other catalogue would make an
     * individual click appear to show collective content (and vice versa).
     * Only the first render chooses a default mode.
     */
    const mode = Object.values(TABLEAUX_CATALOGUE_MODES).includes(currentMode)
      ? currentMode
      : TABLEAUX_CATALOGUE_MODES.INDIVIDUAL;
    ui.view.dataset.tableauxCatalogueMode = mode;
    const activeFeature = normalizeTableauxFeature(
      ui.view.dataset.tableauxActiveFeature || ''
    );
    const selectedPlan = mode === TABLEAUX_CATALOGUE_MODES.COLLECTIVE
      ? (
        (activeFeature
          && collectivePlans.find((plan) => (
            tableauxPlanIncludesFeature(plan, activeFeature)
          )))
        || collectivePlans.find((plan) => (
          String(plan.slug) === String(ui.view.dataset.tableauxCollectivePlan || '')
        ))
        || collectivePlans[0]
        || null
      )
      : null;
    const verifiedFeatures = Array.isArray(access?.__serverVerifiedTableaux)
      ? new Set(access.__serverVerifiedTableaux)
      : null;
    const portfolioSelector = [
      '.portfolio-universal',
      '.portfolio-intuition',
      '.portfolio-oracle',
      '.portfolio-manual',
      '.portfolio-lnb',
      '.portfolio-standby',
      '#createdProgramPortfolios'
    ].join(', ');
    const portfolios = Array.from(ui.stack.children)
      .filter((portfolio) => (
        portfolio.matches?.(portfolioSelector)
        && portfolioInCatalogue(portfolio, access, mode, selectedPlan)
      ));
    const allPortfolios = Array.from(ui.stack.children)
      .filter((portfolio) => portfolio.matches?.(portfolioSelector));
    ui.stack.querySelector('.tableaux-catalogue-empty')?.remove();
    allPortfolios.forEach((portfolio) => {
      const visible = portfolioInCatalogue(
        portfolio,
        access,
        mode,
        selectedPlan
      );
      setPortfolioCatalogueVisibility(portfolio, visible, mode);
      applyPortfolioSurfaceTheme(portfolio, access);
    });
    if (!portfolios.length) {
      // Without any known catalogue yet (very first visit, still loading),
      // say so instead of announcing an empty catalogue for one instant.
      ui.stack.insertAdjacentHTML(
        'beforeend',
        `<p class="tableaux-catalogue-empty"
            data-tableaux-empty-mode="${mode}"
            role="status">
          ${access ? 'Aucun Tableau n’est configuré dans ce catalogue.' : 'Chargement des Tableaux…'}
        </p>`
      );
    }
    const unlocked = portfolios.filter((portfolio) => (
      canAccessTableauxFeature(
        featureKeyForPortfolio(portfolio),
        access,
        verifiedFeatures
      )
    ));
    const locked = portfolios.filter((portfolio) => !unlocked.includes(portfolio));
    /*
     * Keep every configured Tableau in the document. Hiding locked cards
     * behind a secondary "Découvrir" action makes the purchase control
     * disappear exactly when a visitor changes account or loses an
     * entitlement. Each locked card must remain visible with its current
     * access/purchase state.
     */
    const showAll = true;
    const priority = unlocked.filter((portfolio) => (
      featureKeyForPortfolio(portfolio) === priorityFeatureKey
    ));
    const unlockedWithoutPriority = unlocked.filter((portfolio) => (
      !priority.includes(portfolio)
    ));
    [...priority, ...unlockedWithoutPriority, ...locked].forEach((portfolio) => {
      ui.stack.appendChild(portfolio);
      const isLocked = locked.includes(portfolio);
      setPortfolioCatalogueVisibility(
        portfolio,
        !isLocked || showAll,
        mode
      );
    });
    ui.header.innerHTML = `
      <span class="tableaux-sections-eyebrow">${unlocked.length
        ? `Vos tableaux — ${catalogueModeLabel(mode)}`
        : catalogueModeLabel(mode)}</span>
      <h1 id="tableauxSectionsTitle">Tableaux</h1>
      <nav class="tableaux-catalogue-nav" aria-label="Catalogue des Tableaux">
        <button type="button"
                class="tableaux-catalogue-tab${mode === TABLEAUX_CATALOGUE_MODES.INDIVIDUAL ? ' is-active' : ''}"
                data-tableaux-catalogue="${TABLEAUX_CATALOGUE_MODES.INDIVIDUAL}"
                aria-pressed="${mode === TABLEAUX_CATALOGUE_MODES.INDIVIDUAL}">
          Catalogue individuel
        </button>
        <button type="button"
                class="tableaux-catalogue-tab${mode === TABLEAUX_CATALOGUE_MODES.COLLECTIVE ? ' is-active' : ''}"
                data-tableaux-catalogue="${TABLEAUX_CATALOGUE_MODES.COLLECTIVE}"
                aria-pressed="${mode === TABLEAUX_CATALOGUE_MODES.COLLECTIVE}">
          Catalogue collectif
        </button>
      </nav>
      ${mode === TABLEAUX_CATALOGUE_MODES.COLLECTIVE
        ? `<div class="tableaux-collective-offers"
                data-tableaux-public-offers
                data-tableaux-catalogue-only="${TABLEAUX_CATALOGUE_MODES.COLLECTIVE}"
                aria-label="Abonnements collectifs"></div>`
        : ''}
      <p class="tableaux-catalogue-caption">${unlocked.length
        ? 'Les accès actifs apparaissent en premier. Les autres restent visibles avec leur mode d’accès.'
        : 'Les Tableaux configurés dans ce catalogue restent visibles avec leur bouton d’accès.'}</p>`;
    const collectiveOffers = ui.header.querySelector('[data-tableaux-public-offers]');
    if (collectiveOffers) {
      const activeFeature = normalizeTableauxFeature(
        ui.view.dataset.tableauxActiveFeature || ''
      );
      collectiveOffers.dataset.tableauxOnly = 'true';
      if (activeFeature) collectiveOffers.dataset.selectedFeature = activeFeature;
      if (typeof window.cidRenderPublicOffersFromAccess === 'function') {
        window.cidRenderPublicOffersFromAccess(access, collectiveOffers, {
          tableauxOnly: true,
          selectedFeature: activeFeature
        });
      } else {
        window.cidRenderPublicOffers?.(collectiveOffers, {
          tableauxOnly: true,
          selectedFeature: activeFeature
        });
      }
    }
    ui.header.querySelectorAll('[data-tableaux-catalogue]').forEach((button) => {
      button.addEventListener('click', () => {
        const nextMode = button.dataset.tableauxCatalogue;
        if (!nextMode || nextMode === ui.view.dataset.tableauxCatalogueMode) return;
        if (!Object.values(TABLEAUX_CATALOGUE_MODES).includes(nextMode)) return;
        ui.view.dataset.tableauxCatalogueMode = nextMode;
        ui.view.dataset.tableauxActiveFeature = '';
        delete ui.view.dataset.tableauxCollectivePlan;
        ui.view.scrollTop = 0;
        renderTableauxSections(currentAccessState);
        refreshOnEntry();
      });
    });
    allPortfolios.forEach((portfolio) => {
      if (!portfolioInCatalogue(portfolio, access, mode, selectedPlan)) return;
      renderPortfolioAccessBadge(
        portfolio,
        canAccessTableauxFeature(
          featureKeyForPortfolio(portfolio),
          access,
          verifiedFeatures
        ),
        PORTFOLIO_LABELS[
          Object.keys(PORTFOLIO_SELECTORS).find((id) => (
            portfolio.matches(PORTFOLIO_SELECTORS[id])
          ))
        ] || featureKeyForPortfolio(portfolio)
      );
    });
    ui.stack.querySelectorAll(
      '.portfolio-universal, .portfolio-intuition, .portfolio-oracle, ' +
      '.portfolio-manual, .portfolio-lnb, .portfolio-standby, ' +
      '#createdProgramPortfolios'
    ).forEach((portfolio) => {
      portfolio.dataset.tableauxProgram = portfolio.dataset.tableauxProgram
        || featureKeyForPortfolio(portfolio)?.replace('tableaux-', '')
        || '';
    });
  }

  function renderPlans(plans) {
    plans.forEach((plan) => {
      const portfolio = getPortfolio(plan);
      if (!portfolio) return;
      const containers = portfolio.querySelectorAll(':scope > .container');
      const keyCard = containers[0];
      const crossCard = containers[1];
      if (!keyCard) return;

      const date = formatDate(currentDate);
      keyCard.querySelectorAll('.date').forEach((element) => { element.textContent = date; });
      const key = keyCard.querySelector('.key-container .numbers');
      const order = keyCard.querySelector('.order-container .numbers');
      if (key) key.textContent = valueOrLocked(plan.key, LOCKED_KEY_VALUE);
      if (order) order.textContent = valueOrLocked(plan.order, LOCKED_KEY_VALUE);

      const infoValues = keyCard.querySelectorAll('.key-info strong');
      // The public payload intentionally contains no magicRule or calculation
      // trace. The table only renders the validated code returned by the
      // server.
      const universalCode = valueOrLocked(plan.code);
      [universalCode, plan.filter, plan.addition].forEach((value, index) => {
        if (infoValues[index]) {
          infoValues[index].textContent = valueOrLocked(value);
        }
      });

      if (crossCard) {
        crossCard.querySelectorAll('.date').forEach((element) => { element.textContent = date; });
        const cross = crossCard.querySelector('.cross');
        if (!cross) return;
        const values = {
          '.cross-number-1': valueOrLocked(plan.cross?.top, LOCKED_CROSS.top),
          '.cross-number-2': valueOrLocked(plan.cross?.bottom, LOCKED_CROSS.bottom),
          '.cross-number-3': valueOrLocked(plan.cross?.right, LOCKED_CROSS.right),
          '.cross-number-6': valueOrLocked(plan.cross?.left, LOCKED_CROSS.left)
        };
        Object.entries(values).forEach(([selector, value]) => {
          const element = cross.querySelector(selector);
          if (!element) return;
          element.textContent = value;
          element.classList.toggle(
            'balsa-white-digit',
            String(value).trim() === '4'
              || String(value).trim() === '6'
          );
        });
        cross.querySelectorAll('.cross-base-numbers, .cross-base-number')
          .forEach((element) => element.remove());
      }
    });
  }

  function tableauxRule(featureKey, access = currentAccessState) {
    const key = normalizeTableauxFeature(featureKey);
    const configured = access?.rules?.find((rule) => (
      normalizeTableauxFeature(rule?.feature_key || rule?.featureKey) === key
    ));
    if (configured) return configured;
    const program = TABLEAUX_PROGRAMS.find((item) => item.featureKey === key);
    const fallback = window.cidSiteConfig?.lockFor?.({
      type: 'tableaux',
      key: program?.id || key
    });
    return fallback || {
      feature_key: key,
      display_name: program?.label || key.replace(/^tableaux-/, ''),
      unlock_currency: 'tokens',
      required_tokens: 1,
      required_stars: 0,
      enabled: true
    };
  }

  function tableauxPlanIncludesFeature(plan, featureKey) {
    const key = normalizeTableauxFeature(featureKey);
    const features = Array.isArray(plan?.features)
      ? plan.features.map(normalizeTableauxFeature)
      : [];
    return features.includes(key) || (
      features.includes('tableaux')
      && key.startsWith('tableaux-')
    );
  }

  function tableauAccessSource(access, featureKey) {
    const key = normalizeTableauxFeature(featureKey);
    const configuredRule = access?.rules?.find((item) => (
      normalizeTableauxFeature(item?.feature_key || item?.featureKey) === key
    )) || null;
    const rule = configuredRule || tableauxRule(key, access);
    const required = Math.max(
      Number(rule?.required_tokens) || 0,
      Number(rule?.required_stars) || 0
    );
    const individualConfigured = Boolean(
      configuredRule && !configuredRule.plan_slug
    );
    const collectiveConfigured = (Array.isArray(access?.plans) ? access.plans : [])
      .some((plan) => tableauxPlanIncludesFeature(plan, key));
    const collectivePlans = (Array.isArray(access?.plans) ? access.plans : [])
      .filter((plan) => tableauxPlanIncludesFeature(plan, key));
    const individualActive = Boolean(
      access?.featureUnlocks?.some((unlock) => (
        normalizeTableauxFeature(unlock?.feature_key || unlock?.featureKey) === key
        && (!unlock.expires_at || Date.parse(unlock.expires_at) > Date.now())
      ))
    );
    // Cumulative plans: every valid plan covering this Tableau counts.
    const coveringPlanNames = window.cidSubscriptionUnion?.planNames?.(access, key) || [];
    const collectiveActive = coveringPlanNames.length > 0;

    let label = 'Accès requis';
    const activePlanName = coveringPlanNames.join(' + ');
    const configuredPlanNames = collectivePlans
      .map((plan) => plan.display_name || plan.slug)
      .filter(Boolean)
      .join(' · ');
    if (individualActive && collectiveActive) {
      label = 'Individuel + abonnement';
    } else if (individualActive) {
      label = 'Déblocage individuel';
    } else if (collectiveActive) {
      label = 'Abonnement collectif';
    } else if (!individualConfigured && !collectiveConfigured) {
      label = 'Accès libre';
    } else if (individualConfigured && collectiveConfigured) {
      label = 'Individuel ou abonnement';
    } else if (collectiveConfigured) {
      label = 'Abonnement collectif';
    } else if (individualConfigured) {
      label = 'Déblocage individuel';
    }

    return {
      label,
      individualActive,
      collectiveActive,
      individualConfigured,
      collectiveConfigured,
      planName: activePlanName || configuredPlanNames
    };
  }

  function isFreeTableauxFeature(featureKey, access) {
    if (!access) return false;
    const key = normalizeTableauxFeature(featureKey);
    const rule = access?.rules?.find((item) => (
      normalizeTableauxFeature(item?.feature_key || item?.featureKey) === key
    ));
    const plans = Array.isArray(access?.plans) ? access.plans : [];
    const configuredInOffer = plans.some((plan) =>
      tableauxPlanIncludesFeature(plan, key)
    );
    if (!rule && !configuredInOffer) return true;
    return Boolean(
      rule
      && rule.enabled !== false
      && !rule.plan_slug
      && Number(rule.required_stars || 0) <= 0
      && Number(rule.required_tokens || 0) <= 0
      && !configuredInOffer
    );
  }

  function canAccessTableauxFeature(featureKey, access, verifiedFeatures = null) {
    if (isVerifiedTableauxAdmin()) return true;
    const key = normalizeTableauxFeature(featureKey);
    /*
     * The RPC preflight is an extra server check, not a replacement for the
     * freshly loaded entitlement snapshot. During a session refresh Supabase
     * can legitimately answer with an empty set (for example while the RPC
     * schema cache is catching up) even though subscription-access has just
     * confirmed an individual unlock. Treating that transient empty set as a
     * revocation leaves the card active-but-masked and prevents its protected
     * function from ever being called. The Edge Function still performs the
     * authoritative check before returning any values.
     */
    /*
     * Do not hide an explicit local entitlement based on a stale preflight
     * set. The following protected function call is still mandatory and is
     * the final authority; if it rejects the request it returns masked data.
     */
    if (isFreeTableauxFeature(key, access)) return true;
    const individuallyUnlocked = Boolean(access?.featureUnlocks?.some((unlock) => (
      normalizeTableauxFeature(unlock?.feature_key || unlock?.featureKey) === key
      && (!unlock.expires_at || Date.parse(unlock.expires_at) > Date.now())
    )));
    if (individuallyUnlocked) return true;
    // Union of every active, non-expired plan (vip002 + premium001…).
    return Boolean(window.cidSubscriptionUnion?.coveringPlans?.(access, key)?.length);
  }

  async function verifyTableauxAccessSet() {
    const keys = TABLEAUX_PROGRAMS.map((program) => program.featureKey);
    const checks = await Promise.all(keys.map(async (key) => (
      [key, await window.cidFeatureAccess?.verifyTableauxAccess?.(key)]
    )));
    return new Set(checks.filter(([, allowed]) => allowed).map(([key]) => key));
  }

  function accessGrantSignature(access) {
    // Unlocks AND every valid plan: activating or prolonging any plan
    // repaints the cards immediately.
    const plans = (window.cidSubscriptionUnion?.validPlans?.(access) || [])
      .map((entry) => `plan:${entry.slug}:${entry.subscription.expires_at || ''}`);
    return (access?.featureUnlocks || [])
      .map((unlock) => `${unlock.feature_key}:${unlock.expires_at || ''}`)
      .concat(plans)
      .sort()
      .join('|');
  }

  function tableauAccessExpiry(access, featureKey) {
    if (!access || isVerifiedTableauxAdmin()) return null;
    const key = normalizeTableauxFeature(featureKey);
    const dates = [];
    const grants = (access.featureUnlocks || []).filter((unlock) => (
      normalizeTableauxFeature(unlock?.feature_key || unlock?.featureKey) === key
      && (!unlock.expires_at || Date.parse(unlock.expires_at) > Date.now())
    ));
    if (grants.some((grant) => !grant.expires_at)) return null;
    grants.forEach((grant) => dates.push(grant.expires_at));

    // Each covering plan keeps its own end date; the latest one wins.
    for (const entry of window.cidSubscriptionUnion?.coveringPlans?.(access, key) || []) {
      if (!entry.subscription.expires_at) return null;
      dates.push(entry.subscription.expires_at);
    }
    return dates
      .filter(Boolean)
      .sort((left, right) => Date.parse(right) - Date.parse(left))[0] || null;
  }

  function accessExpiryLabel(value) {
    const timestamp = Date.parse(value || '');
    if (!Number.isFinite(timestamp)) return '';
    return new Intl.DateTimeFormat(uiLocale(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Africa/Abidjan'
    }).format(new Date(timestamp));
  }

  function remainingAccessDays(value) {
    const timestamp = Date.parse(value || '');
    if (!Number.isFinite(timestamp)) return null;
    return Math.max(0, Math.ceil((timestamp - Date.now()) / 86400000));
  }

  function renewalDates(access, featureKey, rule) {
    const durationDays = Math.max(
      1,
      Math.trunc(Number(rule?.duration_days) || 30)
    );
    const currentExpiry = tableauAccessExpiry(access, featureKey);
    const start = currentExpiry && Date.parse(currentExpiry) > Date.now()
      ? new Date(currentExpiry)
      : new Date();
    start.setUTCDate(start.getUTCDate() + durationDays);
    return {
      durationDays,
      currentExpiry,
      nextExpiry: start.toISOString()
    };
  }

  function markAccessElement(element, allowed, label) {
    if (!element) return;
    element.hidden = false;
    element.setAttribute('aria-hidden', 'false');
    element.setAttribute('aria-disabled', String(!allowed));
    element.classList.toggle('tableaux-access-locked', !allowed);
    element.dataset.tableauxAccessState = allowed ? 'available' : 'locked';
    element.title = allowed
      ? `${label} — schéma débloqué`
      : `${label} — schéma verrouillé`;
  }

  const TABLEAU_BUY_ICON = '<svg class="tableaux-post-action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="m12 7.2 1.4 2.9 3.2.4-2.3 2.2.6 3.1L12 14.3l-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z" fill="currentColor"/></svg>';
  const TABLEAU_VERIFIED_BADGE = '<svg class="cid-fb-verified tableaux-post-verified" viewBox="0 0 24 24" width="18" height="18" role="img" aria-label="Page vérifiée" focusable="false"><title>Page vérifiée</title><path d="M12 1.8 14.2 3l2.5-.3 1.2 2.2 2.2 1.2-.3 2.5 1.2 2.2-1.2 2.2.3 2.5-2.2 1.2-1.2 2.2-2.5-.3-2.2 1.2-2.2-1.2-2.5.3-1.2-2.2-2.2-1.2.3-2.5-1.2-2.2 1.2-2.2-.3-2.5 2.2-1.2L9.8 3z" fill="#1877F2"/><path d="M7.4 12.1l3.2 3.2 6.1-6.1" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function tableauPostDateLabel(portfolio) {
    const cardDate = String(
      portfolio.querySelector(':scope > .container .date, .table-date')?.textContent || ''
    ).trim();
    if (cardDate && cardDate !== LOCKED_VALUE && /\p{L}/u.test(cardDate)) {
      return cardDate;
    }
    return new Intl.DateTimeFormat(uiLocale(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Africa/Abidjan'
    }).format(new Date());
  }

  function tableauPostElapsedLabel() {
    // Programmes are published daily at 16:00 UTC (same label as History).
    const clock = window.cidProgrammeClock;
    if (clock?.elapsedLabel) return clock.elapsedLabel(clock.lastBoundaryMs());
    const now = new Date();
    const published = new Date(Date.UTC(
      now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 16
    ));
    if (published > now) published.setUTCDate(published.getUTCDate() - 1);
    const minutes = Math.max(0, Math.floor((now - published) / 60000));
    if (minutes < 5) return 'il y a quelques instants';
    if (minutes < 60) return `il y a ${minutes} min`;
    return `il y a ${Math.floor(minutes / 60)} h`;
  }

  function buildTableauPostHeader(portfolio) {
    const header = document.createElement('header');
    header.className = 'cid-fb-post-header tableaux-post-header';
    const avatar = window.__cidBrandAvatarSrc || '/src/shared/images/squirrel-croix-192.png';
    header.innerHTML = `
      <div class="cid-fb-avatar tableaux-post-avatar">
        <img data-cid-brand-avatar src="${escapeAccessHtml(avatar)}" alt="Photo de profil Cidmap" width="44" height="44" decoding="async">
      </div>
      <div class="cid-fb-author tableaux-post-author">
        <div class="cid-fb-author-line">
          <span class="cid-fb-page-name">Cidmap</span>
          ${TABLEAU_VERIFIED_BADGE}
        </div>
        <div class="cid-fb-time tableaux-post-time"></div>
      </div>`;
    header.querySelector('.tableaux-post-time').textContent = `${
      tableauPostElapsedLabel()
    } · ${tableauPostDateLabel(portfolio)} · 🌐`;
    return header;
  }

  function renderPortfolioAccessBadge(portfolio, allowed, label) {
    let badge = portfolio.querySelector(':scope > .tableaux-access-badge');
    if (!badge) {
      // Keep the status banner out of the div type used by the key/cross
      // cards. The Tableaux layout uses first-of-type/nth-of-type for those
      // two cards, so a div badge would shift their grid positions.
      badge = document.createElement('aside');
      badge.className = 'tableaux-access-badge';
      badge.setAttribute('role', 'status');
    }
    badge.classList.toggle('is-locked', !allowed);
    // The history button lives in the action row of the badge. Keep the same
    // node across re-renders so its listener and label are preserved.
    const historyButton = portfolio.querySelector('.tableaux-history-button');
    badge.replaceChildren();
    badge.appendChild(buildTableauPostHeader(portfolio));
    const actions = document.createElement('div');
    actions.className = 'tableaux-post-actions';
    const status = document.createElement('span');
    const featureKey = featureKeyForPortfolio(portfolio);
    const rule = tableauxRule(featureKey);
    const currency = rule?.unlock_currency === 'stars' ? 'étoiles' : 'jetons';
    const required = rule?.unlock_currency === 'stars'
      ? Math.max(0, Number(rule?.required_stars) || 0)
      : Math.max(0, Number(rule?.required_tokens) || 0);
    const isPaid = required > 0;
    const accessSource = tableauAccessSource(currentAccessState, featureKey);
    const catalogueMode = get(VIEW_ID)?.dataset.tableauxCatalogueMode || 'individual';
    const collectiveCatalogue = catalogueMode === TABLEAUX_CATALOGUE_MODES.COLLECTIVE;
    const modeAccessLabel = collectiveCatalogue
      ? accessSource.label
      : accessSource.individualActive
        ? 'Déblocage individuel actif'
        : 'Achat individuel';
    const individualPurchasePending = Boolean(
      accessSource.individualConfigured && !accessSource.individualActive
    );
    const expiry = allowed
      ? tableauAccessExpiry(currentAccessState, featureKey)
      : null;
    const daysRemaining = remainingAccessDays(expiry);
    status.className = 'tableaux-access-status';
    status.innerHTML = allowed
      ? `<strong>✓ ${escapeAccessHtml(label)} · Actif</strong>
         <small class="tableaux-access-source">Mode d’accès : ${escapeAccessHtml(modeAccessLabel)}</small>
         <small>${expiry
         ? `Expire le ${escapeAccessHtml(accessExpiryLabel(expiry))} · ${daysRemaining} jour${daysRemaining === 1 ? '' : 's'} restant${daysRemaining === 1 ? '' : 's'}`
           : isPaid
             ? 'Accès sans date de fin'
             : individualPurchasePending
               ? `Prix : ${formatAccessAmount(required)} ${escapeAccessHtml(currency)}`
               : 'Accès libre'}</small>`
        : isPaid
        ? `<strong>🔒 ${escapeAccessHtml(label)} · ${required} ${currency}</strong>
           <small class="tableaux-access-source">Mode d’accès : ${escapeAccessHtml(modeAccessLabel)}</small>`
        : individualPurchasePending
        ? `<strong>🔒 ${escapeAccessHtml(label)} · Achat individuel</strong>
           <small class="tableaux-access-source">Mode d’accès : ${escapeAccessHtml(modeAccessLabel)} · Prix : ${formatAccessAmount(required)} ${escapeAccessHtml(currency)}</small>`
        : `<strong>🔓 ${escapeAccessHtml(label)} · Accès libre</strong>
           <small class="tableaux-access-source">Mode d’accès : ${escapeAccessHtml(modeAccessLabel)}</small>`;
    badge.appendChild(status);
    badge.appendChild(actions);
    if (historyButton) actions.appendChild(historyButton);
    const modes = document.createElement('div');
    modes.className = 'tableaux-access-modes';
    const individualMode = document.createElement('div');
    individualMode.className = 'tableaux-access-mode tableaux-access-mode--individual';
    individualMode.innerHTML = `
      <strong>Individuel</strong>
      <small>${accessSource.individualActive
        ? 'Actif pour ce compte'
        : accessSource.individualConfigured
          ? 'Déblocage propre à l’utilisateur'
          : 'Non configuré'}</small>`;
    const collectiveMode = document.createElement('div');
    collectiveMode.className = 'tableaux-access-mode tableaux-access-mode--collective';
    collectiveMode.innerHTML = `
      <strong>Abonnement collectif</strong>
      <small>${accessSource.collectiveActive
        ? `Actif${accessSource.planName ? ` · ${escapeAccessHtml(accessSource.planName)}` : ''}`
        : accessSource.collectiveConfigured
          ? `Disponible${accessSource.planName ? ` · ${escapeAccessHtml(accessSource.planName)}` : ''}`
          : 'Non configuré'}</small>`;
    // Individual catalogue: the purchase action sits directly in the action
    // row next to Historique, without the repeated « Individuel » text.
    void individualMode;
    if (collectiveCatalogue && accessSource.collectiveConfigured) {
      modes.appendChild(collectiveMode);
    }
    if (modes.childElementCount) badge.appendChild(modes);

    /*
     * `allowed` can come from a collective subscription while the individual
     * grant is still absent. The action label must follow the exact source
     * being displayed: Acheter for a missing individual grant, Prolonger
     * when that grant is active. Never turn a collective entitlement into a
     * disabled “Actif” purchase button.
     */
    const individualIsActive = Boolean(accessSource.individualActive);
    /*
     * An individual catalogue card is an individual sales surface. Keep its
     * purchase action present even when the same feature also belongs to a
     * collective plan; the collective offer is intentionally available only
     * from the separate Catalogue collectif tab.
     */
    const showIndividualPurchase = !collectiveCatalogue
      && accessSource.individualConfigured;
    if (collectiveCatalogue) {
      if (accessSource.collectiveConfigured && !accessSource.collectiveActive) {
        const collectiveButton = document.createElement('button');
        collectiveButton.type = 'button';
        collectiveButton.className = 'tableaux-button tableaux-button--secondary tableaux-subscription-button';
        collectiveButton.textContent = 'Voir les abonnements';
        collectiveButton.addEventListener('click', () => {
          const view = get(VIEW_ID);
          if (!view) return;
          view.dataset.tableauxCatalogueMode = 'collective';
          view.dataset.tableauxActiveFeature = featureKey;
          markTableauxProgrammaticScroll();
          view.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
          renderTableauxSections(currentAccessState);
        });
        collectiveMode.appendChild(collectiveButton);
      } else if (accessSource.collectiveActive) {
        /*
         * An active collective subscription is renewed from here: the
         * action reads « Prolonger » and extends only that plan's period.
         */
        const coveringPlan = (
          window.cidSubscriptionUnion?.coveringPlans?.(currentAccessState, featureKey) || []
        )[0];
        const planSlug = String(coveringPlan?.slug || '');
        if (planSlug) {
          const renewButton = document.createElement('button');
          renewButton.type = 'button';
          renewButton.className = 'tableaux-button tableaux-button--secondary tableaux-subscription-button tableaux-subscription-renew';
          renewButton.textContent = 'Prolonger';
          renewButton.setAttribute('aria-label', `Prolonger l’abonnement ${accessSource.planName || ''}`.trim());
          renewButton.addEventListener('click', async (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (renewButton.disabled) return;
            renewButton.disabled = true;
            renewButton.setAttribute('aria-busy', 'true');
            try {
              const result = await window.cidPurchaseSubscriptionPlan?.(planSlug, {
                isRenewal: true
              });
              if (result && !result.ok && !result.cancelled
                && !result.requiresAuth && !result.insufficientBalance && !result.pending) {
                window.alert(result.error || 'Prolongation impossible.');
              }
            } finally {
              if (renewButton.isConnected) {
                renewButton.disabled = false;
                renewButton.removeAttribute('aria-busy');
              }
            }
          });
          collectiveMode.appendChild(renewButton);
        }
      }
      return portfolio.insertBefore(badge, portfolio.firstElementChild);
    }
    if (!showIndividualPurchase) {
      return portfolio.insertBefore(badge, portfolio.firstElementChild);
    }

    const unlock = document.createElement('button');
    unlock.type = 'button';
    unlock.className = [
      'tableaux-button',
      'tableaux-button--primary',
      'tableaux-schema-unlock',
      'cid-buy-button'
    ].join(' ');
    const actionLabel = individualIsActive ? 'Prolonger' : 'Acheter';
    // Compact action: only the word « Acheter »; the price and duration are
    // shown in the confirmation step and kept in the accessible label.
    unlock.innerHTML = `${TABLEAU_BUY_ICON}<span>${actionLabel}</span>`;
    unlock.dataset.accessAction = individualIsActive ? 'renew' : 'buy';
    unlock.disabled = false;
    unlock.setAttribute(
      'aria-label',
      `${actionLabel} du tableau ${label} — coût ${formatAccessAmount(required)} ${currency}`
    );
    unlock.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (unlock.dataset.confirming === 'true') return;
      unlock.dataset.confirming = 'true';
      unlock.disabled = true;
      unlock.setAttribute('aria-busy', 'true');

      try {
        /*
         * Read the balance immediately before displaying the confirmation so
         * the numbers shown to the visitor are not an old page snapshot.
         * This is read-only; no debit happens in this step.
         */
        const refreshedAccess = await Promise.resolve(
          window.cidFeatureAccess?.refresh?.()
        ).catch(() => null);
        const access = refreshedAccess && typeof refreshedAccess === 'object'
          ? refreshedAccess
          : currentAccessState || {};
        if (refreshedAccess && typeof refreshedAccess === 'object') {
          currentAccessState = refreshedAccess;
        }
        const liveRule = tableauxRule(featureKey, access);
        const decision = await requestTableauxUnlockConfirmation({
          label,
          rule: liveRule,
          access,
          featureKey,
          trigger: unlock
        });
        if (decision?.buyTokens) {
          const currency = liveRule?.unlock_currency === 'stars'
            ? 'stars'
            : 'tokens';
          const missing = Math.max(
            1,
            Math.trunc(Number(decision.missing) || 0)
          );
          window.cidOpenBalancePanel?.({
            currency,
            quantity: missing,
            requiredTokens: currency === 'tokens'
              ? Number(liveRule?.required_tokens) || 0
              : undefined,
            currentTokens: currency === 'tokens'
              ? Number(access?.tokens) || 0
              : undefined,
            requiredStars: currency === 'stars'
              ? Number(liveRule?.required_stars) || 0
              : undefined,
            currentStars: currency === 'stars'
              ? Number(access?.stars) || 0
              : undefined,
            planSlug: featureKey,
            planName: label,
            durationDays: Number(liveRule?.duration_days) || 30,
            returnToTableaux: true,
            sectionId: featureKey,
            notice: `Il vous manque ${formatAccessAmount(missing)} ${
              accessCurrencyLabel(currency, missing !== 1)
            } pour débloquer ce tableau.`,
            noticeKind: 'error'
          });
          return;
        }
        if (!decision?.confirmed) return;

        const result = await Promise.resolve(window.cidUnlockFeature?.(featureKey, {
          label,
          requiredStars: Number(liveRule?.required_stars) || 0,
          requiredTokens: Number(liveRule?.required_tokens) || 0
        }));
        if (!result?.ok) return;
        /*
         * The Tableau itself is now unlocked. Do not immediately open a
         * second debit/confirmation for anticipation: that makes a successful
         * purchase look like it failed and leaves the visitor unsure which
         * access was granted. The success card now offers anticipation as an
         * explicit, secondary action.
         */
      } finally {
        unlock.disabled = false;
        unlock.removeAttribute('aria-busy');
        delete unlock.dataset.confirming;
      }
    });
    actions.insertBefore(unlock, actions.firstChild);
    // Keep the access status before the programme cards. It belongs to the
    // section header, not on top of a key/cross card where it can hide the
    // date and the programme title.
    portfolio.insertBefore(badge, portfolio.firstElementChild);
  }

  function featureKeyForPortfolio(portfolio) {
    const owner = portfolio?.closest?.(
      '.portfolio-universal, .portfolio-intuition, .portfolio-oracle, ' +
      '.portfolio-manual, .portfolio-lnb, .portfolio-standby, ' +
      '.created-program-portfolios'
    ) || portfolio;
    const match = Object.entries(PORTFOLIO_SELECTORS)
      .find(([, selector]) => owner?.matches?.(selector));
    return match ? PORTFOLIO_ACCESS[match[0]] : owner?.dataset?.tableauxAccess;
  }

  function protectedPortfolioElements(portfolio) {
    if (!portfolio) return [];
    if (portfolio.matches('.created-program-portfolios')) {
      return Array.from(portfolio.querySelectorAll(':scope > .created-program-grid > .created-program-card'));
    }
    if (portfolio.matches('.portfolio-standby')) {
      return Array.from(portfolio.querySelectorAll(':scope > .table-container'));
    }
    const keyAndCross = Array.from(portfolio.querySelectorAll(':scope > .container'))
      .slice(0, 2);
    const resultTables = Array.from(
      portfolio.querySelectorAll(':scope > .table-container')
    );
    return [...keyAndCross, ...resultTables];
  }

  function maskValue(element, replacement = LOCKED_VALUE) {
    if (!element) return;
    // Only the sensitive value is replaced with a fixed-format mask (keys,
    // branches, satellites and NAP values never expose a numeric placeholder).
    // The component keeps its original colour
    // theme and formatting classes, so a locked card looks exactly like its
    // unlocked twin (yellow digits on a black cross, etc.) without revealing
    // the real values.
    const nextText = replacement || LOCKED_VALUE;
    if (element.textContent !== nextText) element.textContent = nextText;
    if (!element.classList.contains('cid-tableaux-masked-value')) {
      element.classList.add('cid-tableaux-masked-value');
    }
    if (element.hasAttribute('data-number')) element.removeAttribute('data-number');
  }

  function crossPositionFor(element) {
    if (element?.dataset?.crossPosition) return element.dataset.crossPosition;
    if (element?.classList?.contains('cross-number-1')) return 'top';
    if (element?.classList?.contains('cross-number-2')) return 'bottom';
    if (element?.classList?.contains('cross-number-3')) return 'right';
    if (element?.classList?.contains('cross-number-6')) return 'left';
    return '';
  }

  const MASKED_SATELLITE_ROW_CLASS = 'cid-tableaux-masked-row';

  function maskedCombinationCell() {
    return '<td><div class="satellite-combination">'
      + `<span class="satellite-number cid-tableaux-masked-value">${LOCKED_VALUE}</span>`
      + '<span class="satellite-operator">+</span>'
      + `<span class="satellite-number cid-tableaux-masked-value">${LOCKED_VALUE}</span>`
      + '</div></td>';
  }

  /*
   * For a locked subscription card the satellite table holds no server data,
   * so it would otherwise stay bare. Generate masked preview rows
   * (masked values in the satellite column and combinations) so the
   * visitor sees exactly the grid structure they will get after subscribing,
   * in the active theme's colours. Rows are marked for later removal.
   */
  function ensureMaskedSatelliteRows(portfolio) {
    if (!portfolio) return;
    const tables = portfolio.querySelectorAll(
      'table.universal-satellites, table.intuition-cross-satellites, ' +
      'table.oracle-satellites, table.manual-satellites, table.lnb-satellites'
    );
    tables.forEach((table) => {
      const rows = Array.from(table.querySelectorAll('tr'));
      const footerIndex = rows.findIndex((row, i) =>
        i >= 2 && row.querySelector('th[colspan]')
      );
      const end = footerIndex === -1 ? rows.length : footerIndex;
      const dataRows = rows.slice(2, end)
        .filter((row) => !row.classList.contains(MASKED_SATELLITE_ROW_CLASS));
      // A locked satellite surface is intentionally condensed to exactly one
      // stable preview row. Never retain legacy template rows or append a
      // second layer over them.
      dataRows.forEach((row) => row.remove());
      if (table.querySelector(`.${MASKED_SATELLITE_ROW_CLASS}`)) return;
      const row = table.insertRow(2);
      row.className = MASKED_SATELLITE_ROW_CLASS;
      row.innerHTML = [
        `<td class="cid-tableaux-masked-value">${LOCKED_VALUE}</td>`,
        maskedCombinationCell(),
        maskedCombinationCell()
      ].join('');
    });
  }

  function ensureMaskedStandbyRow(portfolio) {
    const table = portfolio?.querySelector?.('table.standby-week-table');
    const tbody = table?.querySelector('tbody');
    if (!tbody) return;
    if (tbody.querySelector(`tr.${MASKED_SATELLITE_ROW_CLASS}`)
      && tbody.children.length === 1) return;
    tbody.replaceChildren();
    const row = document.createElement('tr');
    row.className = MASKED_SATELLITE_ROW_CLASS;
    row.innerHTML = `
      <td class="standby-country-cell">Pays</td>
      <td class="nap2-cell cid-tableaux-masked-value">${LOCKED_VALUE}</td>
      <td class="perm-cell cid-tableaux-masked-value">${LOCKED_VALUE}</td>`;
    tbody.appendChild(row);
  }

  function restorePortfolioValues(portfolio) {
    if (!portfolio) return;
    portfolio.querySelectorAll(`.${MASKED_SATELLITE_ROW_CLASS}`).forEach((row) => row.remove());
    // Never restore values from a browser-side cache. An unlock is followed
    // by a fresh verified database render; until then only the zero shell is
    // allowed to remain visible.
    portfolio.querySelectorAll('.cid-tableaux-masked-value').forEach((element) => {
      element.classList.remove('cid-tableaux-masked-value');
    });
    portfolio.querySelectorAll('[data-cid-locked-extra]').forEach((element) => {
      element.hidden = false;
      element.removeAttribute('data-cid-locked-extra');
    });
  }

  /*
   * Keep labels, dates and the card mould visible. Only programme results are
   * replaced by stable zero placeholders, so a locked card stays perfectly
   * readable and keeps the same dimensions as the unlocked card.
   */
  function maskPortfolioValues(portfolio) {
    if (!portfolio) return;
    portfolio.querySelectorAll('.key-container .numbers, .order-container .numbers')
      .forEach((element) => maskValue(element, LOCKED_KEY_VALUE));
    portfolio.querySelectorAll('.key-info strong').forEach((element) => maskValue(element, LOCKED_VALUE));
    // The four cross branches are fixed positions, each with one and only one
    // zero placeholder. This keeps the total number of visible zero glyphs at
    // four per cross.
    portfolio.querySelectorAll('.cross-number').forEach((element) => {
      maskValue(element, LOCKED_CROSS[crossPositionFor(element)] || '0');
    });
    // A cross has exactly four visible branches. Remove legacy base overlays
    // so their zeros cannot duplicate or overlap a branch.
    portfolio.querySelectorAll('.cross-base-numbers, .cross-base-number')
      .forEach((element) => element.remove());
    portfolio.querySelectorAll('.satellite-number').forEach((element) => maskValue(element, LOCKED_VALUE));
    portfolio.querySelectorAll('.created-program-key')
      .forEach((element) => maskValue(element, LOCKED_VALUE));
    portfolio.querySelectorAll('.created-program-cross b')
      .forEach((element) => maskValue(element, LOCKED_CROSS.top));
    portfolio.querySelectorAll('.satellite-combination').forEach((combination) => {
      const row = combination.closest('tr');
      const firstCell = row?.querySelector('td:first-child');
      if (firstCell) maskValue(firstCell, LOCKED_VALUE);
      combination.querySelectorAll('.satellite-number')
        .forEach((element) => maskValue(element, LOCKED_VALUE));
    });
    portfolio.querySelectorAll('.nap-value').forEach((element) => {
      maskValue(element, LOCKED_VALUE);
    });
    // A locked satellite table must never stay empty. If the plan
    // data was never loaded, generate masked preview rows so the visitor sees
    // the exact schema structure it will get.
    ensureMaskedSatelliteRows(portfolio);
    // A locked programme keeps the complete 1..90 grid visible as a stable
    // card, but its date-selected values must not reveal the real result
    // before the visitor unlocks the containing offer.
    portfolio.querySelectorAll('.valid-numbers-table tr.numbers-row td')
      .forEach((element) => maskValue(element, LOCKED_VALUE));
    portfolio.querySelectorAll('.standby-week-table tbody td').forEach((element) => {
      if (!element.classList.contains('standby-country-cell')) {
        maskValue(element, LOCKED_VALUE);
      }
    });
    if (portfolio.matches('.portfolio-standby') || portfolio.querySelector('.standby-week-table')) {
      ensureMaskedStandbyRow(portfolio);
    }
    portfolio.querySelectorAll('.created-program-satellites').forEach((satellites) => {
      // Custom programmes use one stable satellite preview while locked. The
      // complete list is rebuilt by renderCreatedPrograms after unlocking.
      const values = Array.from(satellites.querySelectorAll('.satellite-number'));
      values.forEach((element, index) => {
        if (index === 0) maskValue(element, LOCKED_VALUE);
        else {
          element.hidden = true;
          element.dataset.cidLockedExtra = 'true';
        }
      });
      if (!values.length) {
        const value = document.createElement('span');
        value.className = 'satellite-number cid-tableaux-masked-value';
        value.textContent = LOCKED_VALUE;
        satellites.appendChild(value);
      }
    });
  }

  function applyTableauxAccess(access, verifiedFeatures = null) {
    const view = get(VIEW_ID);
    if (!view) return;
    currentAccessState = access;
    ensureTableauComponents();
    Object.entries(PORTFOLIO_ACCESS).forEach(([portfolioId, featureKey]) => {
      const portfolio = view.querySelector(PORTFOLIO_SELECTORS[portfolioId]);
      if (!portfolio) return;
      const allowed = canAccessTableauxFeature(featureKey, access, verifiedFeatures);
      setTableauComponentAccess(featureKey, allowed);
      portfolio.classList.remove('tableaux-access-locked');
      portfolio.removeAttribute('aria-disabled');
      portfolio.dataset.tableauxAccessState = allowed ? 'available' : 'locked';
      protectedPortfolioElements(portfolio).forEach((surface) => {
        restorePortfolioValues(surface);
        markAccessElement(surface, allowed, PORTFOLIO_LABELS[portfolioId]);
        if (!allowed) maskPortfolioValues(surface);
      });
    });
    view.querySelectorAll('[data-tableaux-access]').forEach((element) => {
      const allowed = canAccessTableauxFeature(
        element.dataset.tableauxAccess,
        access,
        verifiedFeatures
      );
      const label = element.dataset.tableauxLabel || element.textContent.trim();
      markAccessElement(element, allowed, label);
      restorePortfolioValues(element);
      if (!allowed) maskPortfolioValues(element);
    });
    renderTableauxSections(access);
  }

  function maskVisiblePortfolioValues() {
    const view = get(VIEW_ID);
    if (!view) return;
    // Masked values must be repainted by the next local read.
    delete view.dataset.tableauxLocalPaint;
    Object.values(PORTFOLIO_SELECTORS).forEach((selector) => {
      const portfolio = view.querySelector(selector);
      if (!portfolio || portfolio.hidden) return;
      protectedPortfolioElements(portfolio).forEach(maskPortfolioValues);
    });
    const created = view.querySelector('#createdProgramPortfolios');
    if (created && !created.hidden) {
      protectedPortfolioElements(created).forEach(maskPortfolioValues);
    }
  }

  /*
   * The observer is the last display boundary for late legacy renderers.
   * It keeps the locked shell authoritative after a focus change, hydration
   * response, or in-document tab transition.
   */
  function enforceLockedDisplayContract() {
    const view = get(VIEW_ID);
    if (!view) return;
    view.querySelectorAll('.cross-base-numbers, .cross-base-number')
      .forEach((element) => element.remove());
    Object.entries(PORTFOLIO_SELECTORS).forEach(([portfolioId, selector]) => {
      const portfolio = view.querySelector(selector);
      if (!portfolio) return;
      if (!canAccessTableauxFeature(PORTFOLIO_ACCESS[portfolioId], currentAccessState)) {
        protectedPortfolioElements(portfolio).forEach(maskPortfolioValues);
      }
    });
  }

  let lockedContractObserver = null;
  let lockedContractCheckQueued = false;
  function installLockedDisplayGuard() {
    const view = get(VIEW_ID);
    if (!view || lockedContractObserver) return;
    lockedContractObserver = new MutationObserver(() => {
      if (lockedContractCheckQueued) return;
      lockedContractCheckQueued = true;
      Promise.resolve().then(() => {
        lockedContractCheckQueued = false;
        enforceLockedDisplayContract();
      });
    });
    lockedContractObserver.observe(view, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  /*
   * A protected function can legitimately return 401/403, so a failed
   * programme response must never leave the previous day's real values in the
   * DOM. Reapply the current entitlement after every remote batch; if the
   * catalogue says the feature is protected, the visible card is always a
   * sharp `00` preview.
   */
  function maskUnavailablePrograms(programs) {
    const view = get(VIEW_ID);
    if (!view || !programs) return;
    ['universal', 'intuition', 'oracle', 'balsa', 'lnb'].forEach((planId) => {
      if (programs.plans?.[planId]) return;
      const portfolio = getPortfolio({ id: planId });
      protectedPortfolioElements(portfolio).forEach(maskPortfolioValues);
    });
    if (programs.standby) return;
    const standby = view.querySelector('.portfolio-standby');
    protectedPortfolioElements(standby).forEach(maskPortfolioValues);
  }

  function renderSatellites(plan) {
    renderSatelliteTable('#universalSatellites', plan);
    renderNap(plan, ['universalNap1a', 'universalNap1b'], 'universalNap2');
  }

  function renderNap(plan, nap1Ids = [], nap2Id) {
    const nap = plan?.nap;
    const nap1 = Array.isArray(nap?.nap1) ? nap.nap1 : [];
    nap1Ids.forEach((id, index) => {
      const element = get(id);
      if (element) {
        const value = nap1[index];
        element.textContent = valueOrLocked(value);
      }
    });
    const nap2 = get(nap2Id);
    const nap2Values = Array.isArray(nap?.nap2) ? nap.nap2 : [];
    if (nap2) {
      const value = (nap2Values || [])
        .filter((entry) => entry !== undefined && entry !== null && String(entry).trim())
        .join(' ');
      nap2.textContent = valueOrLocked(value);
    }
  }

  function renderSatelliteTable(selector, plan) {
    const table = get(VIEW_ID)?.querySelector(selector);
    if (!table) return;
    const rows = Array.from(table.querySelectorAll('tr'));
    const footerIndex = rows.findIndex((row, index) =>
      index >= 2 && row.querySelector('th[colspan]')
    );
    rows.slice(2, footerIndex === -1 ? rows.length : footerIndex)
      .forEach((row) => row.remove());
    (plan?.satellites || []).forEach((satellite, index) => {
      const row = table.insertRow(2 + index);
      row.innerHTML = `
        <td>${pad(satellite.value ?? 0)}</td>
        <td>${formatCombination(satellite.combinations?.[0])}</td>
        <td>${formatCombination(satellite.combinations?.[1])}</td>
      `;
    });
    if (!plan || !(plan.satellites || []).length) {
      const row = table.insertRow(2);
      row.innerHTML = `
        <td>${LOCKED_VALUE}</td>
        <td>${formatCombination(null)}</td>
        <td>${formatCombination(null)}</td>`;
    }
  }

  function formatCombination(combination) {
    if (!Array.isArray(combination) || !combination.length) {
      return `<div class="satellite-combination">
        <span class="satellite-number">${LOCKED_VALUE}</span>
        <span class="satellite-operator">+</span>
        <span class="satellite-number">${LOCKED_VALUE}</span>
      </div>`;
    }
    const operator = combination.operator || '+';
    const numbers = combination.map((part) => (
      `<span class="satellite-number${part?.yellow ? ' yellow-text' : ''}">${pad(part?.value ?? part)}</span>`
    ));
    return `<div class="satellite-combination">${numbers.join(`<span class="satellite-operator">${operator}</span>`)}</div>`;
  }

  function setSharedLuckyNumberCell(cell, number, luckyNumbers, palette = {}) {
    cell.textContent = String(number);
    cell.dataset.number = String(number);
    cell.classList.remove(
      'lucky-number',
      'highlighted',
      'method-1',
      'method-2',
      'method-3',
      'method-4',
      'method-5',
      'trend-27',
      'trend-51',
      'invalid',
      'valid'
    );
    cell.style.removeProperty('color');
    cell.style.removeProperty('background');
    cell.style.removeProperty('font-weight');
    cell.style.removeProperty('transform');
    cell.style.removeProperty('transition');

    const isLucky = luckyNumbers.has(number);
    cell.classList.toggle('lucky-number', isLucky);
    cell.toggleAttribute('data-lucky-number', isLucky);
    // The date protocol is shared by every grid. Balsa Plus is intentionally
    // kept separate from the common valid-number grids used by the other
    // Tableaux programmes.
    if (isLucky) {
      cell.style.setProperty(
        'color',
        palette.color || SHARED_LUCKY_NUMBER_COLOR,
        'important'
      );
      cell.style.setProperty(
        'background',
        palette.background || SHARED_LUCKY_NUMBER_BACKGROUND,
        'important'
      );
      cell.style.setProperty('font-weight', '800', 'important');
    }
  }

  /*
   * The valid-number grid is administrator-managed configuration stored in
   * the secure database (module "tableaux"). When the database carries no
   * row, the grid renders its administrator-managed empty state instead of a
   * hardcoded 1..90 list.
   */
  function validNumberGrid() {
    return window.cidSiteConfig?.grid?.('tableaux') || null;
  }

  function ensureValidNumbersGrid(table) {
    const header = table.querySelector('tr:first-child');
    if (!header) return [];

    table.querySelectorAll('tr.numbers-row').forEach((row) => row.remove());
    table.querySelectorAll('tr.cid-grid-empty-row').forEach((row) => row.remove());

    const grid = validNumberGrid();
    if (!grid) {
      const emptyRow = document.createElement('tr');
      emptyRow.className = 'cid-grid-empty-row';
      const cell = document.createElement('td');
      cell.colSpan = 10;
      cell.textContent = 'Grille de numéros en cours de configuration par l’administrateur.';
      emptyRow.appendChild(cell);
      header.after(emptyRow);
      table.dataset.gridManaged = 'false';
      return [];
    }
    table.dataset.gridManaged = 'true';
    table.dataset.gridMin = String(grid.min);
    table.dataset.gridMax = String(grid.max);

    const fragment = document.createDocumentFragment();
    const width = 10;
    const first = Math.max(1, grid.min);
    const last = Math.max(first, grid.max);
    let number = first;
    while (number <= last) {
      const row = document.createElement('tr');
      row.className = 'numbers-row';
      for (let column = 0; column < width && number <= last; column += 1, number += 1) {
        const cell = document.createElement('td');
        cell.textContent = String(number);
        row.appendChild(cell);
      }
      fragment.appendChild(row);
    }
    if (!fragment.childNodes.length) {
      const emptyRow = document.createElement('tr');
      emptyRow.className = 'cid-grid-empty-row';
      const cell = document.createElement('td');
      cell.colSpan = 10;
      cell.textContent = 'Grille de numéros en cours de configuration par l’administrateur.';
      emptyRow.appendChild(cell);
      fragment.appendChild(emptyRow);
    }
    header.after(fragment);
    return Array.from(table.querySelectorAll('tr.numbers-row td'));
  }

  /*
   * Each 1..90 grid is painted from the common lucky-number phase.
   * `validNumbers` remains separate: it is an input for the key calculation,
   * while the common `luckyNumbers` from the date are shown in every grid.
   */
  /*
   * Keep every configured grid mounted. Locked values are masked by the
   * server response and the access pass below; the renderer must never
   * remove a table as a substitute for access control.
   */
  function renderLuckyNumberTables() {}

  function renderProgramDetails(programs) {
    const view = get(VIEW_ID);
    /*
     * Reconcile each programme independently. A failed/slow request must not
     * turn a previously painted card into a locked-looking zero card while
     * its siblings are still refreshing. Only a portfolio with a fresh
     * payload is restored and repainted; every other portfolio keeps its
     * last validated DOM as the visual double buffer.
     */
    currentPrograms = programs;
    const errors = new Set(
      (Array.isArray(programs?.errors) ? programs.errors : [])
        .map((error) => String(error?.key || ''))
    );
    const freshPlan = (id) => (
      programs?.plans?.[id] && !errors.has(id)
        ? programs.plans[id]
        : null
    );
    const plans = PLANS
      .map(({ id }) => freshPlan(id))
      .filter(Boolean);
    plans.forEach((plan) => {
      const portfolio = getPortfolio(plan);
      if (portfolio) restorePortfolioValues(portfolio);
    });
    renderPlans(plans);
    const universal = freshPlan('universal');
    const intuition = freshPlan('intuition');
    const oracle = freshPlan('oracle');
    const balsa = freshPlan('balsa');
    const lnb = freshPlan('lnb');
    if (universal) renderSatellites(universal);
    if (intuition) {
      renderSatelliteTable('.intuition-cross-satellites', intuition);
      renderNap(intuition, ['intuitionNap1a', 'intuitionNap1b'], 'intuitionNap2');
    }
    if (oracle) {
      renderSatelliteTable('.oracle-satellites', oracle);
      renderNap(oracle, ['oracleNap1'], 'oracleNap2');
    }
    if (balsa) {
      renderSatelliteTable('#manualSatellites', balsa);
      renderNap(balsa, ['intuitionKeyNap1a', 'intuitionKeyNap1b'], 'intuitionKeyNap2');
      renderManualProgram(balsa);
    }
    if (lnb) {
      renderSatelliteTable('.lnb-satellites', lnb);
      renderNap(lnb, ['lnbNap1'], 'lnbNap2');
    }

    if (plans.length) renderLuckyNumberTables(programs);
    if (balsa) renderManualProgram(balsa);
    if (programs?.standby && !errors.has('standby')) {
      const standby = get(VIEW_ID)?.querySelector('.portfolio-standby');
      if (standby) restorePortfolioValues(standby);
      renderStandby(programs.standby);
    }
    if (Array.isArray(programs?.createdPrograms) && !errors.has('createdPrograms')) {
      renderCreatedPrograms(programs.createdPrograms);
    }
    // A programme refresh can replace masked nodes with fresh server data.
    // Apply the last known access synchronously before the network refresh
    // below, then reconcile it with the newest catalogue response.
    /*
     * Keep the entitlement that was verified immediately before this
     * response. Clearing it here used to make the MutationObserver re-mask
     * the freshly rendered payload while the second access read was pending.
     */
    if (window.cidFeatureAccess?.has && currentAccessState) {
      applyTableauxAccess(currentAccessState);
    }
    (window.cidFeatureAccess?.load?.() || Promise.resolve(null))
      .then((access) => {
        applyTableauxAccess(access);
        maskUnavailablePrograms(programs);
      })
      .catch(() => {});
  }

  function renderManualProgram(program) {
    const view = get(VIEW_ID);
    if (!view || !program) return;
    const portfolio = view.querySelector('.portfolio-manual');
    if (!portfolio) return;
    const values = {
      manualKey: valueOrLocked(program.key, LOCKED_KEY_VALUE),
      manualOrder: valueOrLocked(program.order, LOCKED_KEY_VALUE)
    };
    const key = portfolio.querySelector('.key-container .numbers');
    const order = portfolio.querySelector('.order-container .numbers');
    if (key) key.textContent = values.manualKey;
    if (order) order.textContent = values.manualOrder;
    const infoValues = portfolio.querySelectorAll('.key-info strong');
    [program.code, program.filter, program.addition].forEach((value, index) => {
      if (infoValues[index]) infoValues[index].textContent = valueOrLocked(value);
    });
    const cross = view.querySelector('.portfolio-manual .container.manual .cross');
    if (cross) {
      const crossValues = {
        '.cross-number-1': valueOrLocked(program.cross?.top, LOCKED_CROSS.top),
        '.cross-number-2': valueOrLocked(program.cross?.bottom, LOCKED_CROSS.bottom),
        '.cross-number-3': valueOrLocked(program.cross?.right, LOCKED_CROSS.right),
        '.cross-number-6': valueOrLocked(program.cross?.left, LOCKED_CROSS.left)
      };
      Object.entries(crossValues).forEach(([selector, value]) => {
        const element = cross.querySelector(selector);
        if (!element) return;
        element.textContent = value;
        element.classList.toggle(
          'balsa-white-digit',
          String(value).trim() === '4'
            || String(value).trim() === '6'
        );
      });
      cross.querySelectorAll('.cross-base-numbers, .cross-base-number')
        .forEach((element) => element.remove());
    }
  }

  function renderStandby(standby) {
    const table = get(VIEW_ID)?.querySelector('#standbyContainer table');
    if (!table || !standby) return;
    const tbody = table.querySelector('#standbyRows');
    if (tbody) {
      tbody.innerHTML = '';
      standby.rows.forEach((rowData) => {
        const row = document.createElement('tr');
        [
          rowData.countryDisplay || rowData.country,
          rowData.nap2,
          rowData.permutation
        ]
          .forEach((value, index) => {
            const cell = document.createElement('td');
            cell.className = [
              'standby-country-cell',
              'nap2-cell',
              'perm-cell'
            ][index];
            cell.textContent = valueOrLocked(value);
            row.appendChild(cell);
          });
        tbody.appendChild(row);
      });
    }
    const next = get('standbyNextDate');
    if (next) next.textContent = standby.nextDate
      ? new Date(standby.nextDate).toLocaleDateString(uiLocale(), {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      })
      : LOCKED_VALUE;
  }

  function createdVisualTemplate(program) {
    const raw = String(program?.visualTemplate || program?.sourceTemplate || 'universelle')
      .trim().toLowerCase();
    return raw === 'balsa' ? 'manual' : ({
      universelle: 'universal',
      intuition: 'intuition',
      oracle: 'oracle',
      lnb: 'lnb',
      standby: 'standby',
      'stand-by': 'standby',
      robot: 'universal'
    }[raw] || (raw === 'balsa-plus' ? 'manual' : 'universal'));
  }

  function createdProgramLabel(program) {
    const configuredName = String(
      program?.displayName || program?.name || program?.id || ''
    ).trim();
    return configuredName
      .replace(/^satellites?\s+croix\s+/i, '')
      .replace(/^croix\s+/i, '')
      .replace(/^clé\s+/i, '')
      .trim()
      .toLocaleUpperCase(uiLocale()) || 'PROGRAMME';
  }

  /*
   * Administrator-created programmes are true visual duplicates of the
   * selected official Tableau. Only their name, palette and server payload
   * differ. Keeping the official DOM here prevents the live view and the
   * historical clone from developing separate typography or table layouts.
   */
  function renderCreatedSatelliteTable(table, program) {
    if (!table || table.classList.contains('standby-week-table')) return;
    const rows = Array.from(table.querySelectorAll('tr'));
    const footerIndex = rows.findIndex((row, index) => (
      index >= 2 && row.querySelector('th[colspan]')
    ));
    const template = rows[2]?.cloneNode(true);
    if (!template) return;
    rows.slice(2, footerIndex === -1 ? rows.length : footerIndex)
      .forEach((row) => row.remove());
    const satellites = Array.isArray(program?.satellites) && program.satellites.length
      ? program.satellites
      : [null];
    const footer = Array.from(table.querySelectorAll('tr'))
      .find((row, index) => index >= 2 && row.querySelector('th[colspan]'));
    satellites.forEach((satellite) => {
      const row = template.cloneNode(true);
      const cells = row.children;
      if (cells[0]) cells[0].textContent = pad(satellite?.value ?? 0);
      if (cells[1]) cells[1].innerHTML = formatCombination(
        satellite?.combinations?.[0]
      );
      if (cells[2]) cells[2].innerHTML = formatCombination(
        satellite?.combinations?.[1]
      );
      table.tBodies[0]?.insertBefore(row, footer || null);
    });
    const nap = program?.nap || {};
    const napValues = [
      Array.isArray(nap.nap1) ? nap.nap1[0] : null,
      Array.isArray(nap.nap1) ? nap.nap1[1] : null,
      Array.isArray(nap.nap2) ? nap.nap2.join(' ') : null
    ];
    table.querySelectorAll('.nap-value').forEach((element, index) => {
      element.textContent = valueOrLocked(napValues[index]);
    });
  }

  function renderCreatedStandbyTable(table, program) {
    if (!table?.classList.contains('standby-week-table')) return;
    const tbody = table.querySelector('tbody');
    if (!tbody) return;
    const template = tbody.querySelector('tr')?.cloneNode(true);
    if (!template) return;
    tbody.replaceChildren();
    const rows = Array.isArray(program?.rows) && program.rows.length
      ? program.rows
      : [null];
    rows.forEach((item) => {
      const row = template.cloneNode(true);
      const cells = row.children;
      if (cells[0]) cells[0].textContent = item?.countryDisplay
        || item?.country
        || 'Pays';
      if (cells[1]) cells[1].textContent = valueOrLocked(item?.nap2);
      if (cells[2]) cells[2].textContent = valueOrLocked(item?.permutation);
      tbody.appendChild(row);
    });
  }

  function renderCreatedProgramTemplate(card, program) {
    const template = createdVisualTemplate(program);
    const sourceSelector = PORTFOLIO_SELECTORS[template]
      || PORTFOLIO_SELECTORS.universal;
    const source = get(VIEW_ID)?.querySelector(`:scope > ${sourceSelector}`);
    if (!source) return;

    const clone = source.cloneNode(true);
    clone.hidden = false;
    clone.removeAttribute('hidden');
    clone.removeAttribute('id');
    clone.classList.remove('tableaux-access-locked');
    clone.removeAttribute('aria-disabled');
    clone.classList.add(
      'created-program-template',
      `created-template-${template}`
    );
    clone.dataset.createdTemplate = template;
    clone.dataset.createdPortfolioClone = 'true';
    clone.removeAttribute('data-tableaux-route');
    clone.removeAttribute('data-tableaux-feature');
    clone.removeAttribute('data-tableaux-access');
    clone.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
    clone.querySelectorAll(
      '.tableaux-access-badge, .tableaux-history-button, [data-tableaux-access]'
    ).forEach((element) => element.remove());
    clone.querySelectorAll('.tableaux-access-locked').forEach((element) => {
      element.classList.remove('tableaux-access-locked');
      element.removeAttribute('aria-disabled');
    });

    const label = createdProgramLabel(program);
    const title = `CLÉ ${label}`;
    clone.querySelectorAll('.date, .table-date').forEach((element) => {
      element.textContent = formatDate(currentDate);
    });
    clone.querySelectorAll('.title-text').forEach((element, index) => {
      element.textContent = index === 1
        ? `CROIX ${title.replace(/^CLÉ /, '')}`
        : title;
    });
    clone.querySelectorAll('.key-container .numbers').forEach((element) => {
      element.textContent = valueOrLocked(program.key, LOCKED_KEY_VALUE);
    });
    clone.querySelectorAll('.order-container .numbers').forEach((element) => {
      element.textContent = valueOrLocked(program.order, LOCKED_KEY_VALUE);
    });
    clone.querySelectorAll('.key-info strong').forEach((element, index) => {
      element.textContent = valueOrLocked([
        program.code,
        program.filter,
        program.addition
      ][index]);
    });
    const cross = program.cross || {};
    [
      ['.cross-number-1', cross.top, LOCKED_CROSS.top],
      ['.cross-number-2', cross.bottom, LOCKED_CROSS.bottom],
      ['.cross-number-3', cross.right, LOCKED_CROSS.right],
      ['.cross-number-6', cross.left, LOCKED_CROSS.left]
    ].forEach(([selector, value, fallback]) => {
      clone.querySelectorAll(selector).forEach((element) => {
        element.textContent = valueOrLocked(value, fallback);
      });
    });
    clone.querySelectorAll('.cross-base-numbers, .cross-base-number')
      .forEach((element) => element.remove());
    clone.querySelectorAll(
      '.universal-satellites, .intuition-cross-satellites, ' +
      '.oracle-satellites, .manual-satellites, .lnb-satellites'
    ).forEach((table) => renderCreatedSatelliteTable(table, program));
    clone.querySelectorAll('.standby-week-table').forEach((table) => {
      renderCreatedStandbyTable(table, program);
    });
    clone.querySelectorAll('th[colspan]').forEach((header, index) => {
      const date = header.querySelector('.table-date');
      const text = template === 'standby'
        ? `STAND-BY ${label}`
        : index === 0
        ? `SATELLITES CROIX ${label}`
        : title;
      header.replaceChildren(
        ...(date ? [date] : []),
        document.createTextNode(text)
      );
    });
    card.appendChild(clone);
  }

  function renderCreatedPrograms(programs = []) {
    const view = get(VIEW_ID);
    if (!view) return;
    const seenProgramKeys = new Set();
    const customPrograms = (Array.isArray(programs) ? programs : []).filter((program) => {
      const key = String(program?.id || program?.programKey || program?.program_key || '')
        .trim()
        .toLowerCase()
        .replace(/^tableaux[-_]/, '');
      const displayName = String(program?.displayName || program?.name || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-');
      const displayBaseName = displayName.replace(
        /^(?:clé|croix|satellites-croix)-/,
        ''
      );
      const builtInName = BUILT_IN_PROGRAM_KEYS.has(displayName)
        || BUILT_IN_PROGRAM_KEYS.has(displayBaseName);
      if (
        !key
        || BUILT_IN_PROGRAM_KEYS.has(key)
        || builtInName
        || seenProgramKeys.has(key)
      ) return false;
      seenProgramKeys.add(key);
      return true;
    });
    let container = view.querySelector('#createdProgramPortfolios');
    if (!customPrograms.length) {
      container?.remove();
      return;
    }
    if (!container) {
      container = document.createElement('section');
      container.id = 'createdProgramPortfolios';
      container.className = 'created-program-portfolios';
      view.appendChild(container);
    }
    container.dataset.tableauxAccess = 'tableaux-created';
    container.dataset.tableauxLabel = 'Programmes créés';
    container.replaceChildren();
    const title = document.createElement('h2');
    title.textContent = 'Programmes créés';
    container.appendChild(title);
    const grid = document.createElement('div');
    grid.className = 'created-program-grid';
    customPrograms.forEach((program) => {
      const card = document.createElement('article');
      card.id = `created-program-${program.id}`;
      card.className = 'created-program-card';
      card.dataset.cidFeatureKey = `tableaux-${String(program.id || '').toLowerCase()}`;
      const theme = program.theme || {};
      const color = /^#[0-9a-f]{6}$/i.test(String(theme.background || ''))
        ? theme.background
        : '#0F3B29';
      const accent = /^#[0-9a-f]{6}$/i.test(String(theme.accent || ''))
        ? theme.accent
        : '#FFD700';
      const text = /^#[0-9a-f]{6}$/i.test(String(theme.text || ''))
        ? theme.text
        : '#FFFFFF';
      card.style.setProperty('--created-program-bg', color);
      card.style.setProperty('--created-program-accent', accent);
      card.style.setProperty('--created-program-text', text);

      /*
       * A created programme is a clone of a Tableau, not a second admin
       * dashboard. Its selected name is painted into the cloned Tableau
       * headings below; function names, schedules and control versions stay
       * out of the visitor-facing component.
       */
      renderCreatedProgramTemplate(card, program);
      grid.appendChild(card);
    });
    container.appendChild(grid);
    window.cidEarlyAccessUi?.refresh?.();
  }

  /*
   * Keep the public view limited to display data.  The Edge Functions may
   * carry diagnostic fields for the administrator, but none of those fields
   * belong in the visitor's in-memory state or the rendered DOM.
   */
  function publicPlanPayload(plan) {
    if (!plan || typeof plan !== 'object') return null;
    return {
      id: normalizeTableauPlanId(plan.id),
      date: plan.date,
      key: plan.key,
      order: plan.order,
      code: plan.code,
      filter: plan.filter,
      addition: plan.addition,
      cross: plan.cross,
      satellites: Array.isArray(plan.satellites) ? plan.satellites : [],
      nap: plan.nap,
      luckyNumbers: Array.isArray(plan.luckyNumbers) ? plan.luckyNumbers : []
    };
  }

  function publicCreatedProgramPayload(program) {
    if (!program || typeof program !== 'object') return null;
    return {
      id: program.id,
      displayName: program.displayName,
      theme: program.theme,
      sourceTemplate: program.sourceTemplate,
      visualTemplate: program.visualTemplate || program.sourceTemplate,
      key: program.key,
      order: program.order,
      code: program.code,
      filter: program.filter,
      addition: program.addition,
      cross: program.cross,
      satellites: Array.isArray(program.satellites) ? program.satellites : [],
      nap: program.nap,
      rows: Array.isArray(program.rows) ? program.rows : [],
      luckyNumbers: Array.isArray(program.luckyNumbers) ? program.luckyNumbers : []
    };
  }

  function publicProgramsPayload(date, values) {
    const standby = values.standby && typeof values.standby === 'object'
      ? {
          date: values.standby.date,
          weekDate: values.standby.weekDate,
          rows: Array.isArray(values.standby.rows)
            ? values.standby.rows.map((row) => ({
                country: row.country,
                countryDisplay: row.countryDisplay,
                sourcePrograms: Array.isArray(row.sourcePrograms)
                  ? row.sourcePrograms.map(String)
                  : [],
                nap2: row.nap2,
                permutation: row.permutation
              }))
            : [],
          nextDate: values.standby.nextDate,
          followingDate: values.standby.followingDate
        }
      : null;
    const plans = Object.fromEntries(
      Object.entries(values.plans || {})
        .map(([id, plan]) => {
          const publicPlan = publicPlanPayload({
            ...(plan || {}),
            id: plan?.id || id
          });
          return [normalizeTableauPlanId(id), publicPlan];
        })
        .filter(([, plan]) => plan)
    );
    const firstPlanWithLuckyNumbers = Object.values(plans)
      .find((plan) => Array.isArray(plan?.luckyNumbers) && plan.luckyNumbers.length);
    return {
      date,
      plans,
      luckyNumbers: plans.universal?.luckyNumbers
        || firstPlanWithLuckyNumbers?.luckyNumbers
        || [],
      standby,
      createdPrograms: (Array.isArray(values.createdPrograms) ? values.createdPrograms : [])
        .map(publicCreatedProgramPayload)
        .filter(Boolean),
      errors: Array.isArray(values.errors)
        ? values.errors.map(({ key, label, message }) => ({ key, label, message }))
        : []
    };
  }

  function setRemoteStatus(message, state = 'loading') {
    const status = get(VIEW_ID)?.querySelector('#tableauxRemoteStatus');
    if (!status) return;
    /*
     * There is intentionally no page-level loading indicator anymore.
     * Diagnostics remain available as data attributes for administrators,
     * while visible progress belongs to each autonomous Tableau component.
     */
    status.textContent = '';
    status.dataset.state = state;
    status.dataset.message = message || '';
    status.hidden = true;
  }

  const REMOTE_REQUESTS = [
    { key: 'universal', label: 'Universelle', load: loadUniverselle },
    { key: 'intuition', label: 'Intuition', load: loadIntuition },
    { key: 'oracle', label: 'Oracle', load: loadOracle },
    { key: 'lnb', label: 'LNB', load: loadLNB },
    { key: 'balsa', label: 'Balsa Plus', load: loadBalsa },
    { key: 'standby', label: 'Stand-by', load: loadStandBy },
    { key: 'createdPrograms', label: 'Programmes personnalisés', load: loadCreatedPrograms }
  ];

  function remoteErrorMessage(error) {
    const message = error?.message || error?.name || 'réponse indisponible';
    return String(message).replace(/\s+/g, ' ').trim().slice(0, 180);
  }

  function isRateLimitError(error) {
    return /rate\s*limit|too many requests|retry after|\b429\b/i
      .test(remoteErrorMessage(error));
  }

  async function loadWithRetry(load, selectedDate) {
    try {
      return await load(selectedDate);
    } catch (firstError) {
      // A rate-limited Edge Function explicitly asks the caller to wait.
      // Retrying immediately would extend the lockout and create more
      // incomplete cards.
      if (isRateLimitError(firstError)) throw firstError;
      // Edge Functions can fail briefly while a daily row is being created.
      // One bounded retry avoids presenting a transient failure as missing
      // programme data while keeping the page responsive.
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      try {
        return await load(selectedDate);
      } catch (secondError) {
        secondError.firstError = firstError;
        throw secondError;
      }
    }
  }

  /*
   * Durable offline snapshot of the current programme (no explicit date).
   * It is written only after a fully successful hydration and is never
   * expired: when the network is absent or unstable, the last complete
   * snapshot is painted instead of an empty or "00" state. It stores the
   * verified entitlement set so the same masking rules apply offline.
   * Stored under the visitor's identity via the shared persistent cache.
   */
  const PROGRAMS_SNAPSHOT_NAME = 'tableaux-programs-snapshot';
  const PROGRAMS_SNAPSHOT_VERSION = 1;

  function snapshotIdentity() {
    /*
     * The live id is only known once Supabase restored the session. Before
     * that, reuse the account recorded on this device so a returning
     * subscriber reads their own snapshot at once (never another account's:
     * an explicit disconnection always falls back to the visitor scope).
     */
    const live = String(window.cidAuthCurrentUserId || '').trim();
    if (live) return live;
    const status = window.cidFeatureAccess?.sessionStatus?.();
    if (status?.status === 'disconnected') return 'visitor';
    return String(
      window.__cidInitialSessionHint?.user?.id
      || (status?.status === 'connected' ? status.userId : '')
      || 'visitor'
    ).trim() || 'visitor';
  }

  let paintedIdentity = '';

  function displayAllowsFeature(featureKey) {
    return window.cidDisplaySettings?.tableauVisible?.(featureKey, 'tableaux') !== false;
  }

  /* Access known on this device: live state, else the stored ledger. */
  function seededAccess() {
    return currentAccessState || window.cidFeatureAccess?.state?.() || null;
  }

  const PLAN_FEATURES = Object.freeze({
    universal: 'tableaux-universelle',
    intuition: 'tableaux-intuition',
    oracle: 'tableaux-oracle',
    lnb: 'tableaux-lnb',
    balsa: 'tableaux-balsa'
  });

  /*
   * Local-first read. The stored payload is restricted to the Tableaux that
   * were verified when it was written AND that are still valid now
   * (subscription / unlock expiry is re-checked on every read), so an
   * expired subscription never repaints paid values from localStorage.
   */
  function readLocalSnapshot(access) {
    const cached = window.cidPersistentCache?.read?.(
      PROGRAMS_SNAPSHOT_NAME,
      snapshotIdentity(),
      Infinity
    );
    const value = cached?.value;
    if (!value || value.version !== PROGRAMS_SNAPSHOT_VERSION || !value.payload || !access) return null;
    const stored = new Set(value.features || []);
    const allowed = TABLEAUX_PROGRAMS
      .map((program) => program.featureKey)
      .filter((key) => canAccessTableauxFeature(key, access) && displayAllowsFeature(key));
    const usable = new Set(allowed.filter((key) => stored.has(key)));
    if (!usable.size) return null;
    const plans = {};
    Object.entries(value.payload.plans || {}).forEach(([id, plan]) => {
      if (usable.has(PLAN_FEATURES[id])) plans[id] = plan;
    });
    const realFor = (key) => {
      if (key === 'tableaux-standby') return standbyHasRealValues(value.payload.standby);
      if (key === 'tableaux-created') return Array.isArray(value.payload.createdPrograms);
      const id = Object.keys(PLAN_FEATURES).find((planId) => PLAN_FEATURES[planId] === key);
      return id ? planHasRealValues(value.payload.plans?.[id]) : true;
    };
    return {
      savedAt: Number(cached.savedAt) || 0,
      // Every Tableau the visitor can open now is already on the device,
      // with real published values (never a frozen 000000 placeholder).
      complete: allowed.every((key) => usable.has(key) && realFor(key)),
      features: [...usable],
      payload: {
        ...value.payload,
        plans,
        standby: usable.has('tableaux-standby') ? value.payload.standby : null,
        createdPrograms: usable.has('tableaux-created') ? value.payload.createdPrograms || [] : [],
        errors: [],
        date: parseDate(value.payload.date)
      }
    };
  }

  let lastLocalPaintKey = '';
  function paintLocalSnapshot(snapshot) {
    if (!snapshot) return false;
    // The same stored copy is painted once (first click → mount → render).
    const paintKey = `${snapshotIdentity()}|${snapshot.savedAt}|${snapshot.features.sort().join(',')}`;
    const view = get(VIEW_ID);
    if (paintKey === lastLocalPaintKey && view?.dataset.tableauxLocalPaint === paintKey) return true;
    lastLocalPaintKey = paintKey;
    if (view) view.dataset.tableauxLocalPaint = paintKey;
    if (snapshot.payload.date instanceof Date && !Number.isNaN(snapshot.payload.date.getTime())) {
      currentDate = snapshot.payload.date;
    }
    renderProgramDetails(snapshot.payload);
    maskUnavailablePrograms(snapshot.payload);
    get(VIEW_ID)?.querySelectorAll('.date, .table-date').forEach((element) => {
      element.textContent = formatDate(currentDate);
    });
    return true;
  }

  /*
   * Synchronous first paint shared by the first click and later mounts:
   * header + catalogue + local values come from the device in one frame,
   * so the bare default mould is never shown before the real layout.
   */
  function paintFromDevice() {
    paintedIdentity = snapshotIdentity();
    const access = seededAccess();
    if (access) currentAccessState = access;
    tableauxViewUi();
    applyTableauxAccess(access);
    const snapshot = readLocalSnapshot(access);
    paintLocalSnapshot(snapshot);
    return snapshot;
  }

  const featureSignature = (features) => [...new Set(features || [])].sort().join(',');

  /*
   * A snapshot is only readable while the verified entitlement set is the
   * same as when it was written. Any change of access discards it.
   */
  function readProgramsSnapshot() {
    const cached = window.cidPersistentCache?.read?.(
      PROGRAMS_SNAPSHOT_NAME,
      snapshotIdentity(),
      Infinity
    );
    const value = cached?.value;
    if (!value || value.version !== PROGRAMS_SNAPSHOT_VERSION || !value.payload) return null;
    const currentFeatures = currentAccessState?.__serverVerifiedTableaux || [];
    if (featureSignature(value.features) !== featureSignature(currentFeatures)) return null;
    return {
      savedAt: Number(cached.savedAt) || 0,
      payload: {
        ...value.payload,
        date: parseDate(value.payload.date)
      }
    };
  }

  /*
   * Publications change only at the 16:00 Africa/Abidjan (UTC) boundary. A
   * complete snapshot saved after the latest boundary is therefore the
   * current publication: it is painted without any new database request.
   */
  /*
   * Déchiffrement avancé — numbers of the Tableaux covered by an ACTIVE
   * subscription (a plan covering the Tableau, or the complete plan, or a
   * non-expired individual unlock). Free/unpaid Tableaux and expired plans
   * are excluded. The local snapshot is read first; the network is used
   * only when the stored copy is missing, stale or incomplete. Online, the
   * server preflight (user_can_access_tableau) must also confirm each key.
   */
  const DECHIFFREMENT_SOURCES = Object.freeze([
    ...TABLEAU_DEFINITIONS.map((definition) => ({
      id: definition.id,
      featureKey: definition.featureKey,
      label: definition.label
    })),
    { id: 'created', featureKey: 'tableaux-created', label: 'Programmes personnalisés' }
  ]);

  /*
   * Raw numbers only: every 1–2 digit group (longer groups split by two)
   * between 1 and 90. Operators such as "+" are simply ignored.
   */
  function numbersFromValue(value, out, depth = 0) {
    if (value === null || value === undefined || depth > 4) return;
    if (Array.isArray(value)) {
      value.forEach((entry) => numbersFromValue(entry, out, depth + 1));
      return;
    }
    if (typeof value === 'object') {
      numbersFromValue(value.value, out, depth + 1);
      return;
    }
    (String(value).match(/\d+/g) || []).forEach((token) => {
      (token.match(/\d{1,2}/g) || []).forEach((chunk) => {
        const number = Number(chunk);
        if (number >= 1 && number <= 90) out.add(number);
      });
    });
  }

  // Satellites, their combinations, NAP 1 and NAP 2 of one Tableau.
  function planNumbersForDechiffrement(plan) {
    const out = new Set();
    if (!plan || typeof plan !== 'object') return out;
    (Array.isArray(plan.satellites) ? plan.satellites : []).forEach((satellite) => {
      numbersFromValue(satellite?.value, out);
      (Array.isArray(satellite?.combinations) ? satellite.combinations : [])
        .forEach((combination) => numbersFromValue(combination, out));
    });
    numbersFromValue(plan.nap?.nap1, out);
    numbersFromValue(plan.nap?.nap2, out);
    return out;
  }

  function subscribedTableauKeys(access) {
    if (isVerifiedTableauxAdmin()) {
      return new Set(DECHIFFREMENT_SOURCES.map((source) => source.featureKey));
    }
    const now = Date.now();
    const keys = new Set();
    DECHIFFREMENT_SOURCES.forEach(({ featureKey }) => {
      const key = normalizeTableauxFeature(featureKey);
      const plans = window.cidSubscriptionUnion?.coveringPlans?.(access, key) || [];
      const unlocked = (access?.featureUnlocks || []).some((unlock) => (
        normalizeTableauxFeature(unlock?.feature_key || unlock?.featureKey) === key
        && (!unlock.expires_at || Date.parse(unlock.expires_at) > now)
      ));
      if (plans.length || unlocked) keys.add(featureKey);
    });
    return keys;
  }

  async function tableauxNumbersForDechiffrement({ selected = null, listOnly = false } = {}) {
    const offline = navigator.onLine === false;
    const live = offline || listOnly
      ? null
      : await Promise.resolve(window.cidFeatureAccess?.refresh?.()).catch(() => null);
    const access = live && typeof live === 'object' ? live : seededAccess();
    if (!access) {
      return { ok: false, offline, error: 'Accès aux abonnements indisponible.', sources: [], numbers: [] };
    }
    let allowed = subscribedTableauKeys(access);
    if (!offline && !listOnly && allowed.size && !isVerifiedTableauxAdmin()) {
      const verified = await verifyTableauxAccessSet().catch(() => null);
      if (verified) allowed = new Set([...allowed].filter((key) => verified.has(key)));
    }
    const wanted = selected
      ? new Set([...selected].filter((key) => allowed.has(key)))
      : allowed;
    const sources = DECHIFFREMENT_SOURCES.map((source) => ({
      ...source,
      allowed: allowed.has(source.featureKey),
      plans: window.cidSubscriptionUnion?.planNames?.(access, source.featureKey) || []
    }));
    if (listOnly || !wanted.size) {
      return { ok: true, offline, sources, numbers: [], perSource: {}, stale: false };
    }

    const local = readLocalSnapshot(access);
    let payload = local?.payload || null;
    let stale = false;
    const localHasAll = Boolean(local)
      && [...wanted].every((key) => local.features.includes(key));
    if (!localHasAll || !isSnapshotCurrent(local)) {
      if (offline) {
        stale = Boolean(payload);
      } else {
        try {
          const verified = new Set(wanted);
          payload = await loadRemotePrograms(null, access, verified, { isolated: true });
        } catch (_) {
          stale = Boolean(payload);
        }
      }
    }
    if (!payload) {
      return {
        ok: false,
        offline,
        sources,
        numbers: [],
        error: offline
          ? 'Hors ligne : aucun tableau enregistré sur cet appareil.'
          : 'Les tableaux sont momentanément indisponibles.'
      };
    }

    const perSource = {};
    const union = new Set();
    DECHIFFREMENT_SOURCES.forEach(({ id, featureKey }) => {
      // Strict guard: a Tableau not covered by an active subscription is
      // never read, even if an older payload still contains it.
      if (!wanted.has(featureKey)) return;
      const found = new Set();
      if (id === 'standby') {
        (payload.standby?.rows || []).forEach((row) => {
          numbersFromValue([row?.nap2, row?.permutation], found);
        });
      } else if (id === 'created') {
        (payload.createdPrograms || []).forEach((program) => {
          planNumbersForDechiffrement(program).forEach((number) => found.add(number));
        });
      } else {
        planNumbersForDechiffrement(payload.plans?.[id]).forEach((number) => found.add(number));
      }
      if (!found.size) return;
      perSource[featureKey] = [...found].sort((a, b) => a - b);
      found.forEach((number) => union.add(number));
    });
    return {
      ok: true,
      offline,
      stale,
      sources,
      perSource,
      numbers: [...union].sort((a, b) => a - b)
    };
  }

  function isSnapshotCurrent(snapshot) {
    if (!snapshot?.savedAt || snapshot.payload?.errors?.length) return false;
    // Shared 16:00 UTC cycle clock (TTL until the next boundary).
    if (window.cidCycle?.isCurrent) return window.cidCycle.isCurrent(snapshot.savedAt);
    const now = new Date();
    let boundary = Date.UTC(
      now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 16, 0, 0, 0
    );
    if (now.getTime() < boundary) boundary -= 24 * 60 * 60 * 1000;
    return snapshot.savedAt >= boundary;
  }

  function snapshotHasRealValues(snapshot) {
    const payload = snapshot?.payload;
    if (!payload) return false;
    const plans = Object.values(payload.plans || {}).filter(Boolean);
    return plans.every(planHasRealValues)
      && (!payload.standby || standbyHasRealValues(payload.standby));
  }

  /*
   * 16:00 UTC cycle, FIFO history: the publication read for the current
   * programme date is also stored as entry 0 of the nine-date history, so
   * the archive prefetch does not request the same day a second time. At
   * the next boundary it simply slides down one position (the oldest date
   * is pruned locally by programme-sync.js); past dates are never re-read.
   */
  function currentProgrammeIso() {
    return String(window.cidProgrammeClock?.programmeDateIso?.() || '').slice(0, 10);
  }

  function programmesHaveFeature(programs, featureKey) {
    if (featureKey === 'tableaux-standby') return standbyHasRealValues(programs?.standby);
    if (featureKey === 'tableaux-created') return Array.isArray(programs?.createdPrograms);
    const id = Object.keys(PLAN_FEATURES).find((planId) => PLAN_FEATURES[planId] === featureKey);
    return id ? planHasRealValues(programs?.plans?.[id]) : false;
  }

  function mirrorCurrentIntoHistory(programs, features) {
    const history = window.cidHistoryCache;
    if (!history?.write || !programs || programs.errors?.length) return;
    const iso = programs.date instanceof Date
      ? dateToIso(programs.date)
      : String(programs.date || '').slice(0, 10);
    if (!iso || iso !== currentProgrammeIso()) return;
    const payload = { ...programs, date: iso };
    [...new Set(features || [])].forEach((featureKey) => {
      if (!programmesHaveFeature(programs, featureKey)) return;
      const key = history.key({ kind: 'tableaux', date: iso, featureKey });
      if (history.read(key)?.current) return;
      history.write(key, payload);
    });
  }

  function writeProgramsSnapshot(programs) {
    if (!window.cidPersistentCache?.write) return;
    mirrorCurrentIntoHistory(programs, currentAccessState?.__serverVerifiedTableaux || []);
    window.cidPersistentCache.write(
      PROGRAMS_SNAPSHOT_NAME,
      snapshotIdentity(),
      {
        version: PROGRAMS_SNAPSHOT_VERSION,
        features: [...new Set(currentAccessState?.__serverVerifiedTableaux || [])],
        payload: {
          ...programs,
          date: programs.date instanceof Date ? dateToIso(programs.date) : programs.date
        }
      }
    );
  }

  /*
   * A partial network failure must not replace a previously complete value
   * with an empty one. Only the keys that failed take their value from the
   * snapshot; keys that succeeded keep the fresh server value.
   */
  function mergeWithSnapshot(programs, snapshot) {
    if (!snapshot?.payload || !programs) return programs;
    const sameDate = (() => {
      const a = programs.date instanceof Date ? dateToIso(programs.date) : String(programs.date || '').slice(0, 10);
      const b = snapshot.payload.date instanceof Date ? dateToIso(snapshot.payload.date) : String(snapshot.payload.date || '').slice(0, 10);
      return Boolean(a) && a === b;
    })();
    const failed = new Set((programs.errors || []).map((error) => error.key));
    // Same publication date: a zero-only fresh plan (masked or transient
    // answer) keeps the real copy already validated on this device. Access
    // masking is still applied afterwards by applyTableauxAccess().
    const emptied = sameDate
      ? Object.entries(snapshot.payload.plans || {})
        .filter(([id, plan]) => planHasRealValues(plan) && !planHasRealValues(programs.plans?.[id]))
        .map(([id]) => id)
      : [];
    if (!failed.size && !emptied.length) return programs;
    const plans = { ...(programs.plans || {}) };
    Object.entries(snapshot.payload.plans || {}).forEach(([id, plan]) => {
      if ((failed.has(id) && !plans[id]) || emptied.includes(id)) plans[id] = plan;
    });
    const standby = failed.has('standby')
      ? snapshot.payload.standby || programs.standby
      : programs.standby;
    const createdPrograms = failed.has('createdPrograms')
      ? snapshot.payload.createdPrograms || []
      : programs.createdPrograms;
    return publicProgramsPayload(programs.date, {
      plans,
      standby,
      createdPrograms,
      errors: programs.errors
    });
  }

  async function loadRemotePrograms(
    date = null,
    access = currentAccessState,
    verifiedFeatures = null,
    { isolated = false } = {}
  ) {
    const selectedDate = date ? dateToIso(date) : undefined;
    const allowedProgramIds = new Set(
      TABLEAUX_PROGRAMS
        // A Tableau removed from the page by an administrator is not fetched.
        .filter((program) => isolated || displayAllowsFeature(program.featureKey))
        .filter((program) => canAccessTableauxFeature(program.featureKey, access, verifiedFeatures)
          || isVerifiedTableauxAdmin())
        .map((program) => program.id)
    );
    const requests = REMOTE_REQUESTS.filter((request) => (
      request.key === 'createdPrograms'
        ? allowedProgramIds.has('created')
        : allowedProgramIds.has(request.key)
    ));
    const authorizedLoad = async (request) => {
      const featureKey = request.key === 'createdPrograms'
        ? 'tableaux-created'
        : `tableaux-${request.key}`;
      if (isVerifiedTableauxAdmin()) {
        return loadWithRetry(request.load, selectedDate);
      }
      const verified = await window.cidFeatureAccess?.verifyTableauxAccess?.(featureKey);
      /*
       * Do not turn a failed/empty browser preflight into a false "no data"
       * state. A current individual unlock is enough to make the request; the
       * protected Edge Function checks the same entitlement again and will
       * return a masked payload if it is no longer valid.
       */
      const locallyAllowed = canAccessTableauxFeature(featureKey, access);
      if (verified !== true && !locallyAllowed) {
        throw new Error(`Accès serveur refusé pour ${featureKey}.`);
      }
      return loadWithRetry(request.load, selectedDate);
    };
    /*
     * Each programme computes the same date method at the start of its own
     * server execution. Every request is handed to its own component
     * controller, which paints loading/ready/error locally. The aggregate is
     * retained only as a compatibility snapshot for shared metadata.
     */
    const results = await Promise.allSettled(
      requests.map((request) => {
        const loader = () => authorizedLoad(request);
        // Archive, prefetch and Anticipé reads return data only; they must
        // never repaint the live Tableaux components with another date.
        if (isolated) return loader();
        const component = tableauComponent(request.key);
        if (!component) return loader();
        return component.load(loader, {
          requestKey: selectedDate || 'current',
          metadata: { programmeDate: selectedDate || '' }
        });
      })
    );
    const values = new Map();
    const errors = [];
    results.forEach((result, index) => {
      const request = requests[index];
      if (result.status === 'rejected') {
        errors.push({
          key: request.key,
          label: request.label,
          message: remoteErrorMessage(result.reason)
        });
        console.warn(`Programme distant indisponible (${request.label})`, result.reason);
      } else {
        values.set(request.key, result.value);
      }
    });
    const valueAt = (key) => values.get(key) || null;
    const plans = {
      universal: valueAt('universal'),
      intuition: valueAt('intuition'),
      oracle: valueAt('oracle'),
      lnb: valueAt('lnb'),
      balsa: valueAt('balsa')
    };
    const serverDate = Object.values(plans)
      .map((plan) => plan?.date)
      .find((value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')))
      || valueAt('standby')?.weekDate
      || (selectedDate || dateToIso(new Date()));
    return publicProgramsPayload(parseDate(serverDate), {
      plans,
      standby: valueAt('standby'),
      createdPrograms: valueAt('createdPrograms') || [],
      errors
    });
  }

  function finishRender(view) {
    if (!view) return;
    delete view.dataset.tableauxRefreshing;
    view.setAttribute('aria-busy', 'false');
  }

  async function render(date = null, { force = false } = {}) {
    // An explicit date is reserved for the historical date picker. For the
    // current programme, leave the field absent so every Edge Function uses
    // its server-side Africa/Abidjan 16:00 boundary.
    if (date) currentDate = date;
    const view = get(VIEW_ID);
    if (view) {
      view.dataset.tableauxRefreshing = 'true';
      view.setAttribute('aria-busy', 'true');
    }
    /*
     * localStorage first. When every Tableau the visitor may open now is
     * already stored for the current publication (or the device is
     * offline), it is painted and no programme function is called. The
     * subscription/unlock expiry dates are re-checked on that read.
     */
    const localAccess = date ? null : seededAccess();
    const localSnapshot = date ? null : readLocalSnapshot(localAccess);
    if (localSnapshot) {
      if (localAccess) applyTableauxAccess(localAccess);
      paintLocalSnapshot(localSnapshot);
    }
    const offline = navigator.onLine === false;
    if (localSnapshot && (offline || (!force && localSnapshot.complete && isSnapshotCurrent(localSnapshot)))) {
      setRemoteStatus(offline ? 'Hors ligne : dernières données enregistrées affichées.' : '', offline ? 'error' : 'ready');
      const status = get(VIEW_ID)?.querySelector('#tableauxRemoteStatus');
      if (status && !offline) status.hidden = true;
      finishRender(view);
      // Quiet entitlement revalidation; a changed grant repaints through
      // the cid:feature-access-changed listener.
      // Navigation reuse: no request while the access answer is recent.
      if (!offline) window.cidFeatureAccess?.load?.()?.catch?.(() => {});
      return;
    }
    if (!localSnapshot) setRemoteStatus('Calcul en cours', 'loading');
    // Refresh the entitlement before requesting programme data. A recent
    // live answer (< 2 min) is reused instead of a new request.
    try {
      const featureAccess = window.cidFeatureAccess;
      const access = await (featureAccess?.fresh
        ? featureAccess.fresh(2 * 60 * 1000)
        : featureAccess?.refresh?.());
      // A failed refresh keeps the last known access: the cards never
      // disappear for one network hiccup (the functions still decide).
      if (access) currentAccessState = access;
      const verifiedFeatures = await verifyTableauxAccessSet();
      applyTableauxAccess(currentAccessState, verifiedFeatures);
      currentAccessState = {
        ...(currentAccessState || {}),
        __serverVerifiedTableaux: [...verifiedFeatures]
      };
      renderTableauxSections(currentAccessState);
    } catch (error) {
      if (currentAccessState) applyTableauxAccess(currentAccessState);
      console.warn('Actualisation des accès Tableaux indisponible', error);
    }
    const snapshot = date ? null : readProgramsSnapshot();
    if (snapshot && !localSnapshot) {
      if (snapshot.payload.date instanceof Date) currentDate = snapshot.payload.date;
      renderProgramDetails(snapshot.payload);
      maskUnavailablePrograms(snapshot.payload);
    }
    if (snapshot && ((!force && isSnapshotCurrent(snapshot) && snapshotHasRealValues(snapshot))
      || navigator.onLine === false)) {
      setRemoteStatus(
        navigator.onLine === false
          ? 'Hors ligne : dernières données enregistrées affichées.'
          : '',
        navigator.onLine === false ? 'error' : 'ready'
      );
      const status = get(VIEW_ID)?.querySelector('#tableauxRemoteStatus');
      if (status && navigator.onLine !== false) status.hidden = true;
      get(VIEW_ID)?.querySelectorAll('.date, .table-date').forEach((element) => {
        element.textContent = formatDate(currentDate);
      });
      finishRender(view);
      return;
    }
    let programs = null;
    // Last valid copy already on screen (same entitlement set, or the
    // device copy restricted to what is still valid now).
    const fallbackSnapshot = snapshot || localSnapshot;
    try {
      const verifiedFeatures = new Set(currentAccessState?.__serverVerifiedTableaux || []);
      const fresh = await loadRemotePrograms(date, currentAccessState, verifiedFeatures);
      // A failed or slow key never replaces its cached value with 00.
      programs = mergeWithSnapshot(fresh, fallbackSnapshot);
      if (!date && !fresh?.errors?.length) writeProgramsSnapshot(programs);
      if (programs?.date instanceof Date && !Number.isNaN(programs.date.getTime())) {
        currentDate = programs.date;
      }
      renderProgramDetails(programs);
      maskUnavailablePrograms(programs);
      if (programs.errors?.length) {
        const labels = programs.errors.map((error) => error.label).join(', ');
        setRemoteStatus(
          `Données indisponibles pour : ${labels}. Vérifiez la connexion Supabase.`,
          'error'
        );
      }
    } catch (error) {
      // With a painted snapshot, keep it on screen: offline is not an empty state.
      setRemoteStatus(
        fallbackSnapshot
          ? 'Hors ligne : dernières données enregistrées affichées.'
          : 'Calcul indisponible. Vérifiez la connexion Supabase.',
        'error'
      );
      console.warn('Calcul serveur des tableaux impossible', error);
      if (view) {
        delete view.dataset.tableauxRefreshing;
        view.setAttribute('aria-busy', 'false');
      }
      return;
    }
    if (!programs?.errors?.length) {
      setRemoteStatus('', 'ready');
      const status = get(VIEW_ID)?.querySelector('#tableauxRemoteStatus');
      if (status) status.hidden = true;
    }
    get(VIEW_ID)?.querySelectorAll('.date, .table-date').forEach((element) => {
      element.textContent = formatDate(currentDate);
    });
    const picker = get('datePicker');
    if (picker && picker.value !== dateToIso(currentDate)) {
      picker.value = dateToIso(currentDate);
    }
    if (view) {
      delete view.dataset.tableauxRefreshing;
      view.setAttribute('aria-busy', 'false');
    }
  }

  /*
   * Every entry into Tableaux (menu click, re-click, catalogue/Tableau
   * switch, back navigation) asks the server for the latest publication.
   * The device copy is painted first; offline, it stays on screen. Calls
   * made in quick succession share one request.
   */
  let entryRefresh = null;
  let entryRefreshAt = 0;
  function refreshOnEntry() {
    const now = Date.now();
    if (entryRefresh && now - entryRefreshAt < 4000) return entryRefresh;
    entryRefreshAt = now;
    entryRefresh = render(null, { force: navigator.onLine !== false })
      .catch((error) => {
        console.warn('Rechargement des Tableaux indisponible', error);
      })
      .finally(() => {
        entryRefresh = null;
      });
    return entryRefresh;
  }

  function mount({ force = false } = {}) {
    const view = get(VIEW_ID);
    if (!view || view.dataset.mounted === 'true') {
      if (!view) return Promise.resolve();
      if (mountPromise) return mountPromise;
      return force ? refreshOnEntry() : render();
    }
    view.dataset.layoutFreeze = 'v1';
    if (mountPromise) return mountPromise;
    // Paint the complete zero-valued shell synchronously. Authentication and
    // remote calculations can only hydrate this DOM; they can never replace
    // it with a blank or error screen.
    if (!view.querySelector('[data-tableaux-route]')) {
      view.innerHTML = buildTableauxSkeletonMarkup();
    }
    view.dataset.mounted = 'true';
    view.dataset.tableauxMountState = 'ready';
    view.setAttribute('aria-busy', 'true');
    installLockedDisplayGuard();
    // Device data first (access ledger + stored programmes); the network
    // only hydrates this layout afterwards.
    paintFromDevice();
    view.querySelectorAll(
      '.portfolio-universal, .portfolio-intuition, .portfolio-oracle, ' +
      '.portfolio-manual, .portfolio-lnb, .portfolio-standby'
    ).forEach((element) => {
      element.dataset.layoutFreeze = 'v1';
    });
    view.querySelectorAll('.date, .table-date').forEach((element) => {
      element.textContent = formatDate(currentDate);
    });
    view.style.visibility = 'visible';
    if (!view.dataset.dateHandlerBound) {
      get('datePicker')?.addEventListener('change', (event) => {
        const nextDate = parseDate(event.target.value);
        render(nextDate);
      });
      view.dataset.dateHandlerBound = 'true';
    }
    mountPromise = Promise.resolve(resolveTableauxAdminAccess())
      .catch(() => false)
      .then(() => (force ? refreshOnEntry() : render()))
      .catch((error) => {
      // The device copy stays on screen when hydration is unavailable.
      console.warn('Hydratation serveur des tableaux indisponible', error);
    }).finally(() => {
      mountPromise = null;
    });
    return mountPromise;
  }

  function focusTableauFeature(featureKey, { priority = false } = {}) {
    const view = get(VIEW_ID);
    const key = normalizeTableauxFeature(featureKey);
    if (!view || !key) return;
    const portfolio = Array.from(view.querySelectorAll('[data-tableaux-route]'))
      .find((candidate) => candidate.dataset.tableauxRoute === key)
      || Object.values(PORTFOLIO_SELECTORS)
        .map((selector) => view.querySelector(selector))
        .find((candidate) => (
          candidate && featureKeyForPortfolio(candidate) === key
        ));
    if (!portfolio || portfolio.hidden) return;
    /*
     * The Tableaux host is the scroll owner. `scrollIntoView()` also walks
     * the document ancestors and can move the fixed application shell on
     * mobile, so keep the navigation inside this one surface.
     */
    const top = priority
      ? 0
      : Math.max(0, portfolio.offsetTop - 12);
    markTableauxProgrammaticScroll();
    view.scrollTo({ top, left: 0, behavior: 'smooth' });
    const purchase = portfolio.querySelector(
      '.tableaux-schema-unlock, [data-tableaux-purchase]'
    );
    purchase?.focus?.({ preventScroll: true });
  }

  async function showTableauxView({
    updateHistory = true,
    catalogueMode = '',
    activeFeature = ''
  } = {}) {
    const currentSection = new URLSearchParams(window.location.search).get('section');
    const routedFeature = normalizeTableauxFeature(
      activeFeature
      || (currentSection === 'tableaux'
        ? new URLSearchParams(window.location.search).get('tableau')
        : '')
    );
    window.cidResetScrollLock?.({ closeModals: true, resetSurfaces: true });
    try { window.cidStartViewTransition?.('Tableaux'); } catch (_) {}
    window.cidNotifications?.close?.({ fromHistory: true });
    window.cidShowDedicatedView?.({
      id: 'tableaux',
      title: 'Tableaux',
      onBack: () => window.showCategoriesView?.()
    });
    hideOtherViews();
    markButtonActive();
    document.body.classList.remove('accueil-active', 'categories-active', 'calculator-active',
      'rejected-active', 'matrice-active', 'archive-active', 'croix-active');
    document.body.classList.add('tableaux-active');
    window.__activeTab = 'tableaux';
    window.__currentCategory = 'tableaux';
    window.cidRoutePersistence?.remember('tableaux');
    const targetView = get(VIEW_ID);
    if (targetView) {
      if (Object.values(TABLEAUX_CATALOGUE_MODES).includes(catalogueMode)) {
        targetView.dataset.tableauxCatalogueMode = catalogueMode;
      }
      if (routedFeature) {
        targetView.dataset.tableauxActiveFeature = routedFeature;
      } else {
        delete targetView.dataset.tableauxActiveFeature;
      }
    }
    setViewVisibility(true);
    bindTableauxViewportSync();
    syncTableauxViewport({ resetScroll: true });
    resetTableauxScrollGuard();
    if (updateHistory) {
      const url = new URL(window.location.href);
      url.searchParams.set('section', 'tableaux');
      if (routedFeature) {
        url.searchParams.set('tableau', routedFeature.replace(/^tableaux-/, ''));
      } else {
        url.searchParams.delete('tableau');
      }
      history.pushState({ view: 'tableaux' }, '', url.toString());
    }
    return ensureOriginalStyles().then(() => {
      // Dynamic legacy styles can change the header metrics. Re-read after
      // they are attached, then settle once more after the first DOM paint.
      syncTableauxViewport({ resetScroll: true });
      return mount({ force: true });
    }).then(() => {
      if (routedFeature) {
        window.requestAnimationFrame(() => focusTableauFeature(routedFeature));
      }
    }).finally(() => {
      scheduleTableauxViewportSync({
        resetScroll: !routedFeature,
        settle: true
      });
      if (!routedFeature) {
        get(VIEW_ID)?.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }
      window.cidEarlyAccessUi?.refresh?.();
      try { window.cidFinishViewTransition?.(); } catch (_) {}
    });
  }

  function leaveTableauxView() {
    const view = get(VIEW_ID);
    if (!view || view.hidden) return;
    setViewVisibility(false);
    document.body.classList.remove('tableaux-active');
    if (document.body.dataset.cidDedicatedView === 'tableaux') {
      window.cidHideDedicatedView?.();
    }
    document.querySelectorAll(`#${BUTTON_ID}`).forEach((button) => {
      button.classList.remove('active');
      button.removeAttribute('aria-current');
      button.setAttribute('aria-pressed', 'false');
    });
    // Keep the legacy Tableaux CSS scoped to its section. The files were
    // warmed during startup, so adding them again on a later visit is
    // synchronous from the visitor's point of view and never shows a loader.
    removeOriginalStyles();
  }

  function init() {
    if (window.__tableauxViewInitialized) return;
    window.__tableauxViewInitialized = true;
    window.addEventListener('cid:admin-access', (event) => {
      setTableauxAdminAccess(event.detail?.isAdmin === true);
    });
    /*
     * A Tableaux view can stay mounted while the visitor changes account.
     * Clear both admin and entitlement state immediately, then revalidate the
     * new identity before allowing any protected values or buttons to return.
     */
    window.addEventListener('cid:auth-sync', (event) => {
      /*
       * Same account as the data already painted from this device (session
       * restored on reopen): keep the stable layout and revalidate quietly.
       */
      const syncedUserId = String(event.detail?.id || event.detail?.uid || '').trim();
      if (syncedUserId && syncedUserId === paintedIdentity) {
        if (document.body.classList.contains('tableaux-active')) {
          Promise.resolve(resolveTableauxAdminAccess())
            .catch(() => false)
            .then(() => render())
            .catch(() => {});
        }
        return;
      }
      window.cidIsAdmin = false;
      setTableauxAdminAccess(false);
      const catalogueSnapshot = currentAccessState
        || window.cidSiteConfig?.state?.()
        || null;
      const publicCatalogue = catalogueSnapshot
        ? {
          ...catalogueSnapshot,
          subscription: null,
          activePlan: null,
          expiresAt: null,
          featureUnlocks: [],
          earlyAccessUnlocks: [],
          earlyAccessGrants: [],
          stars: 0,
          tokens: 0
        }
        : null;
      currentAccessState = publicCatalogue;
      const tableauxView = get(VIEW_ID);
      if (tableauxView) {
        delete tableauxView.dataset.tableauxCollectivePlan;
        delete tableauxView.dataset.tableauxActiveFeature;
      }
      applyTableauxAccess(null);
      maskVisiblePortfolioValues();
      if (document.body.classList.contains('tableaux-active') && publicCatalogue) {
        renderTableauxSections(publicCatalogue);
      }
      if (!document.body.classList.contains('tableaux-active')) return;
      const userId = String(event.detail?.id || '');
      Promise.resolve(resolveTableauxAdminAccess())
        .catch(() => false)
        .then(() => {
          if (String(window.cidAuthCurrentUserId || '') !== userId) return;
          return render();
        })
        .catch(() => {});
    });
    // Returning to the foreground starts from the locked shell until the
    // subscription is verified again by the database.
    /*
     * Returning to the foreground keeps the painted Tableaux (stable
     * domains, no flash to the locked shell). Expiry dates are re-checked
     * locally at once; the stored publication is replaced only once the
     * 16:00 boundary has passed (render() decides from localStorage).
     */
    /*
     * Global network policy: resuming the app is local only (expiry dates
     * re-checked on the stored access, no request). New programmes are only
     * fetched at the 16:00 UTC boundary — programme-sync.js dispatches
     * cid:programme-boundary on resume when the boundary passed while the
     * app was asleep, which runs the single refresh below.
     */
    let lastResumeAt = 0;
    const revalidateBeforePaint = () => {
      if (document.visibilityState === 'hidden') return;
      if (!document.body.classList.contains('tableaux-active')) return;
      const now = Date.now();
      if (now - lastResumeAt < 1500) return;
      lastResumeAt = now;
      const access = seededAccess();
      if (access) applyTableauxAccess(access);
    };
    document.addEventListener('visibilitychange', revalidateBeforePaint);
    window.addEventListener('focus', revalidateBeforePaint);
    window.addEventListener('cid:feature-access-changed', (event) => {
      const access = event.detail || null;
      const grantChanged = accessGrantSignature(currentAccessState)
        !== accessGrantSignature(access);
      applyTableauxAccess(access);
      // An entitlement refresh can unlock a card while an older payload is
      // still in memory. Keep that payload masked until the fresh, authorised
      // response has been painted.
      if (grantChanged && access && currentPrograms
        && document.body.classList.contains('tableaux-active')) {
        maskVisiblePortfolioValues();
        render().catch(() => {});
      }
    });
    window.addEventListener('cid:subscription-unlocked', (event) => {
      const access = event.detail?.access || null;
      if (!access) return;
      const selectedFeature = normalizeTableauxFeature(
        get(VIEW_ID)?.dataset.tableauxActiveFeature || ''
      );
      if (selectedFeature) priorityFeatureKey = selectedFeature;
      currentAccessState = access;
      applyTableauxAccess(access);
      maskVisiblePortfolioValues();
      renderTableauxSections(access);
      // Locked programmes are intentionally not fetched. Once the purchase
      // succeeds, fetch the newly authorised result set so the dedicated
      // section shows real values instead of an empty masked preview.
      if (document.body.classList.contains('tableaux-active')) {
        render(null, { force: true })
          .then(() => {
            if (selectedFeature) {
              window.requestAnimationFrame(() => {
                focusTableauFeature(selectedFeature, { priority: true });
              });
            }
          })
          .catch(() => {});
      }
    });
    window.addEventListener('cid:feature-unlocked', (event) => {
      const access = event.detail?.access || null;
      if (!access || !document.body.classList.contains('tableaux-active')) return;
      const unlockedFeature = normalizeTableauxFeature(
        event.detail?.featureKey || ''
      );
      if (unlockedFeature) priorityFeatureKey = unlockedFeature;
      currentAccessState = access;
      applyTableauxAccess(access);
      // Only the newly unlocked function is requested on the next render;
      // every other card stays masked and keeps its own unlock button.
      render(null, { force: true })
        .then(() => {
          if (unlockedFeature) {
            window.requestAnimationFrame(() => {
              focusTableauFeature(unlockedFeature, { priority: true });
            });
          }
        })
        .catch(() => {});
    });
    /*
     * Early access changes the requested programme date, not the underlying
     * schema entitlement. Refresh explicitly so Universelle switches to the
     * following day's canonical row immediately after the token debit.
     */
    window.cidRefreshTableaux = () => {
      if (document.body.classList.contains('tableaux-active')) {
        render(null, { force: true }).catch(() => {});
      }
    };
    // New programmes exist only after the 16:00 UTC generation: refresh
    // the open Tableaux once at that boundary instead of polling. A closed
    // view repaints from its snapshot check (isSnapshotCurrent) on next show.
    window.addEventListener('cid:programme-boundary', () => {
      window.cidRefreshTableaux?.();
    });
    /*
     * Anticipé reads only after the entitlement layer has confirmed the
     * matching early-access grant. The remote loaders still enforce their
     * own server-side access rules and return validated public payloads.
     */
    /*
     * True when the in-memory bundle really carries the requested Tableau.
     * The live view may have been painted while that Tableau was still
     * locked (subscription bought today): its plan is then empty and must
     * be fetched again instead of being archived as today's 00 card.
     */
    const bundleHasFeature = (programs, featureKey) => {
      const key = normalizeTableauxFeature(featureKey || '');
      if (!key) return true;
      if (key === 'tableaux-standby') {
        return Array.isArray(programs?.standby?.rows) && programs.standby.rows.length > 0;
      }
      if (key === 'tableaux-created') return Array.isArray(programs?.createdPrograms);
      const plan = programs?.plans?.[normalizeTableauPlanId(key)] || null;
      const filled = (item) => item !== null && item !== undefined && String(item).trim() !== '';
      return Boolean(plan) && (filled(plan.key) || filled(plan.code)
        || (Array.isArray(plan.satellites) && plan.satellites.length > 0));
    };
    window.cidFetchTableauxForDate = async (value, featureKey = '') => {
      const dateKey = String(value || '').slice(0, 10);
      const currentDateKey = currentPrograms?.date instanceof Date
        ? dateToIso(currentPrograms.date)
        : String(currentPrograms?.date || '').slice(0, 10);
      /*
       * The first history card is today's publication. Reuse the exact
       * payload that is already painted in Tableaux when its date matches,
       * so the archive cannot show a second Balsa/jaune calculation for the
       * same day after a refresh or a cache race.
       */
      if (
        currentPrograms
        && dateKey
        && dateKey === currentDateKey
        && !document.body.classList.contains('anticipation-active')
        && bundleHasFeature(currentPrograms, featureKey)
      ) {
        return currentPrograms;
      }
      const isCurrentProgramme = Boolean(dateKey)
        && dateKey === currentProgrammeIso()
        && !document.body.classList.contains('anticipation-active');
      /*
       * Today's publication already stored on the device for this 16:00 UTC
       * cycle (Tableaux view opened earlier): reused, no second request.
       */
      if (isCurrentProgramme) {
        const local = readLocalSnapshot(seededAccess());
        const localIso = local?.payload?.date instanceof Date ? dateToIso(local.payload.date) : '';
        const wantedKey = normalizeTableauxFeature(featureKey || '');
        if (local && isSnapshotCurrent(local) && localIso === dateKey
          && (!wantedKey || local.features.includes(wantedKey))
          && bundleHasFeature(local.payload, featureKey)) {
          return local.payload;
        }
      }
      const date = parseDate(dateKey);
      // One live access read covers the whole nine-date sync.
      const featureAccess = window.cidFeatureAccess;
      const access = await (featureAccess?.fresh
        ? featureAccess.fresh(60 * 1000)
        : featureAccess?.refresh?.());
      const verifiedFeatures = await verifyTableauxAccessSet();
      const programs = await loadRemotePrograms(date, access || null, verifiedFeatures, { isolated: true });
      /*
       * The single read of the new publication also seeds the Tableaux
       * view's own copy, so opening Tableaux afterwards in the same cycle
       * paints it without another request.
       */
      if (isCurrentProgramme && programs && !programs.errors?.length
        && window.cidPersistentCache?.write) {
        const features = [...verifiedFeatures].filter((key) => programmesHaveFeature(programs, key));
        if (features.length) {
          window.cidPersistentCache.write(PROGRAMS_SNAPSHOT_NAME, snapshotIdentity(), {
            version: PROGRAMS_SNAPSHOT_VERSION,
            features,
            payload: {
              ...programs,
              date: programs.date instanceof Date ? dateToIso(programs.date) : programs.date
            }
          });
        }
      }
      return programs;
    };
    window.addEventListener('cid:early-access-unlocked', (event) => {
      if (event.detail?.featureKey !== 'tableaux-universelle'
        || !document.body.classList.contains('tableaux-active')) return;
      window.cidRefreshTableaux();
    });
    window.addEventListener('cid:admin-access-updated', () => {
      if (!document.body.classList.contains('tableaux-active')) return;
      render(null, { force: true }).catch(() => {});
    });
    // Administrator display choices (Tableaux removed from this page).
    window.addEventListener('cid:display-settings-changed', () => {
      if (!get(VIEW_ID)?.dataset.mounted) return;
      renderTableauxSections(currentAccessState);
    });
    window.addEventListener('cid:site-config-loaded', () => {
      if (!document.body.classList.contains('tableaux-active')) return;
      render();
    });
    window.addEventListener('cid:language-change', () => {
      if (!document.body.classList.contains('tableaux-active')) return;
      render();
    });
    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest(`#${BUTTON_ID}`);
      if (!button) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (document.body.classList.contains('tableaux-active') &&
          !get(VIEW_ID)?.hidden) {
        markTableauxProgrammaticScroll();
        scheduleTableauxViewportSync({ resetScroll: true, settle: true });
        get(VIEW_ID)?.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
        refreshOnEntry();
        return;
      }
      showTableauxView();
    }, true);
    document.addEventListener('dateChanged', (event) => {
      const date = event.detail instanceof Date ? event.detail : null;
      if (date && !get(VIEW_ID)?.hidden) render(date);
    });
    document.addEventListener('click', (event) => {
      const target = event.target;
      const numberButton = target instanceof Element
        ? target.closest(TABLEAUX_LUCKY_NUMBER_CELL_SELECTOR)
        : null;
      if (!numberButton) return;
      const number = Number(numberButton.dataset.number || numberButton.textContent);
      if (!Number.isInteger(number) || number < 1 || number > 90) return;
      document.dispatchEvent(new CustomEvent('validNumberClicked', {
        detail: { number, date: currentDate }
      }));
      numberButton.classList.add('highlighted');
      window.setTimeout(() => numberButton.classList.remove('highlighted'), 800);
    });
    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const portfolio = target.closest(
        '#tableauxViewContainer .tableaux-access-locked'
      );
      if (!portfolio || target.closest('.tableaux-access-badge')) return;
      const featureKey = featureKeyForPortfolio(portfolio);
      if (!featureKey) return;
      event.preventDefault();
      event.stopPropagation();
      window.cidFeatureAccess?.require(featureKey);
    }, true);
    window.addEventListener('popstate', (event) => {
      if (event.state?.view === 'tableaux' ||
          new URLSearchParams(window.location.search).get('section') === 'tableaux') {
        showTableauxView({ updateHistory: false });
      }
    });
    window.showTableauxView = showTableauxView;
    window.hideTableauxView = leaveTableauxView;
    /*
     * Anticipé uses the same server-backed interpretation of Tableau
     * entitlements. Exposing this read-only classifier prevents the two
     * routes from disagreeing about individual versus collective access.
     */
    window.cidTableauxAccessSource = tableauAccessSource;
    window.cidTableauxNumbersForDechiffrement = tableauxNumbersForDechiffrement;
    // Anticipé reuses the exact same Tableaux DOM mould. Prepare the hidden
    // shell on demand when a visitor opens an anticipated Tableau directly,
    // without navigating away from the Anticipé route.
    window.cidEnsureTableauxStyles = ensureOriginalStyles;
    window.cidReleaseTableauxStyles = removeOriginalStyles;
    window.cidEnsureTableauxAdminAccess = resolveTableauxAdminAccess;
    window.cidEnsureTableauxMounted = () => ensureOriginalStyles().then(() => {
      // `mount()` paints the canonical shell synchronously before starting
      // remote hydration. Anticipé only needs that DOM/CSS mould in order to
      // render its own validated payload. Return the mount promise so the
      // verified role boundary is ready before an anticipated request is
      // authorized; the request itself still carries its explicit date.
      return mount();
    });
    window.preloadTableauxView = preloadTableauxView;
    bindTableauxViewportSync();
    const selectedDate = get('datePicker')?.value;
    if (selectedDate) currentDate = parseDate(selectedDate);
    // Warm the static Tableaux resources during startup. The remote
    // calculations start only when the visitor opens this view.
    preloadTableauxView();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
