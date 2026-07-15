/**
 * Proton Tweaks — shared runtime (loaded before every feature script).
 *
 * Exposes window.__pt:
 * - defaults: all preference keys with defaults
 * - get(cb): read all prefs
 * - onChange(key, cb): live pref updates (storage.sync)
 * - observe(handler) / unobserve(handler): one shared, rAF-debounced
 *   MutationObserver on document.body for all features
 * - alive(): false once the extension context is gone (extension reloaded)
 */

(() => {
  'use strict';

  if (window.__pt) return;

  const DEFAULTS = {
    nextMessage: true,
    readingFontScale: 100,
    compactList: false,
    hideThreadCount: false,
    showSenderAddress: true,
    calendarShowAll: true,
    calendarIsoDates: false,
    calendarTodayCell: true,
  };

  const alive = () => Boolean(chrome.runtime?.id);

  // --- pref change fan-out -------------------------------------------------
  const prefListeners = new Map(); // key -> Set<cb>

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const [key, change] of Object.entries(changes)) {
      const set = prefListeners.get(key);
      if (set) set.forEach((cb) => cb(change.newValue));
    }
  });

  // --- shared DOM observer -------------------------------------------------
  const handlers = new Set();
  let observer = null;
  let rafId = 0;

  function tick() {
    rafId = 0;
    if (!alive()) {
      if (observer) observer.disconnect();
      observer = null;
      return;
    }
    handlers.forEach((h) => {
      try {
        h();
      } catch {
        // Feature selectors rot independently; one failure must not kill the rest.
      }
    });
  }

  function ensureObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(() => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  window.__pt = {
    defaults: DEFAULTS,
    alive,
    get(cb) {
      chrome.storage.sync.get(DEFAULTS, cb);
    },
    onChange(key, cb) {
      if (!prefListeners.has(key)) prefListeners.set(key, new Set());
      prefListeners.get(key).add(cb);
    },
    observe(handler) {
      handlers.add(handler);
      ensureObserver();
    },
    unobserve(handler) {
      handlers.delete(handler);
      if (handlers.size === 0 && observer) {
        observer.disconnect();
        observer = null;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
  };
})();
