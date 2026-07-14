/**
 * Proton Tweaks — Mail: select next message
 *
 * After archiving, trashing, spamming or snoozing the selected email,
 * Proton Mail jumps back to the top of the list. This script keeps your
 * position by selecting the email that now occupies the same row.
 *
 * Mechanism (inspired by sudotom/proton_mail_auto_select_next_message):
 * - Capture-phase click/keydown listeners intercept actions before Proton's
 *   virtualised list removes the row from the DOM.
 * - The selected row's index and element are recorded, then a
 *   MutationObserver waits for that element to leave the DOM (with a
 *   timeout fallback) before clicking the row now at the same index.
 */

(() => {
  'use strict';

  const pt = window.__pt;

  // ---------------------------------------------------------------------
  // Configuration
  // ---------------------------------------------------------------------

  /** data-testid values of buttons that remove/move the current email. */
  const ACTION_TEST_IDS = new Set([
    // Toolbar (top of the list / message view)
    'toolbar:movetotrash',
    'toolbar:movetoarchive',
    'toolbar:movetospam',

    // Expanded message header
    'message-header-expanded:move-to-trash',

    // "More" dropdown in the message view
    'message-view-more-dropdown:archive',
    'message-view-more-dropdown:move-to-spam',

    // Snooze quick options ("custom" opens a date picker, so it is excluded)
    'snooze-duration-tomorrow',
    'snooze-duration-later',
    'snooze-duration-nextweek',
  ]);

  /** Proton's built-in single-key shortcuts: archive, trash, spam. */
  const ACTION_KEYS = new Set(['a', 't', 's']);

  /** Give up waiting for the DOM to update after this long (action failed,
   *  confirmation dialog shown, network error, ...). */
  const OBSERVER_TIMEOUT_MS = 1200;

  const ITEM_SELECTOR = '[data-shortcut-target="item-container"]';
  const SELECTED_ATTR = 'data-shortcut-target-selected';

  // ---------------------------------------------------------------------
  // Feature flag
  // ---------------------------------------------------------------------

  let enabled = true;

  pt.get((prefs) => {
    enabled = prefs.nextMessage;
  });
  pt.onChange('nextMessage', (value) => {
    enabled = value;
    if (!value) cancelPending();
  });

  // ---------------------------------------------------------------------
  // Selection helpers
  // ---------------------------------------------------------------------

  function getItems() {
    return document.querySelectorAll(ITEM_SELECTOR);
  }

  /** @returns {{ index: number, element: Element } | null} */
  function getSelected() {
    const items = getItems();
    for (let i = 0; i < items.length; i++) {
      if (items[i].getAttribute(SELECTED_ATTR) === 'true') {
        return { index: i, element: items[i] };
      }
    }
    return null;
  }

  /** Clicks the row at `index`, clamped to the list (deleting the last
   *  email selects the new last one). */
  function selectItemAtIndex(index) {
    const items = getItems();
    if (items.length === 0) return;
    items[Math.min(index, items.length - 1)].click();
  }

  // ---------------------------------------------------------------------
  // Core: wait for the acted-on row to leave the DOM, then re-select
  // ---------------------------------------------------------------------

  let pending = null; // { observer, timer } of the in-flight action, if any

  function cancelPending() {
    if (!pending) return;
    pending.observer.disconnect();
    clearTimeout(pending.timer);
    pending = null;
  }

  function triggerAction() {
    if (!enabled || !pt.alive()) return;

    const selected = getSelected();
    // Nothing selected → Proton itself does nothing; so do we.
    if (!selected) return;

    cancelPending();

    const { index, element } = selected;

    const finish = () => {
      cancelPending();
      if (!enabled) return;
      // One frame so Proton finishes rendering the reflowed list.
      requestAnimationFrame(() => selectItemAtIndex(index));
    };

    const observer = new MutationObserver(() => {
      if (!pt.alive()) {
        cancelPending();
        return;
      }
      // The virtualised list removed our row → the action went through.
      if (!element.isConnected || element.getAttribute(SELECTED_ATTR) !== 'true') {
        finish();
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [SELECTED_ATTR],
    });

    // Fallback: action never materialised (failed request, dialog, ...).
    const timer = setTimeout(cancelPending, OBSERVER_TIMEOUT_MS);

    pending = { observer, timer };
  }

  // ---------------------------------------------------------------------
  // Event interception
  // ---------------------------------------------------------------------

  function handleClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    // Action buttons carry a data-testid somewhere in their ancestry.
    const testIdEl = target.closest('[data-testid]');
    if (testIdEl && ACTION_TEST_IDS.has(testIdEl.getAttribute('data-testid'))) {
      triggerAction();
      return;
    }

    // Hover action buttons carry no testid and their .sr-only labels are
    // localized, so match any button in their container: false positives
    // are free — if the row never leaves the DOM, the timeout cancels.
    if (target.closest('.item-hover-action-buttons') && target.closest('button')) {
      triggerAction();
    }
  }

  function isEditable(el) {
    if (!(el instanceof Element)) return false;
    return (
      el.tagName === 'INPUT' ||
      el.tagName === 'TEXTAREA' ||
      el.isContentEditable ||
      el.closest('[contenteditable="true"]') !== null
    );
  }

  function handleKeydown(event) {
    // Plain single-key shortcuts only — Ctrl+A must stay "select all".
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Synthetic keydown events (Proton dispatches some) can lack `key`.
    if (typeof event.key !== 'string') return;
    if (isEditable(event.target)) return;
    if (ACTION_KEYS.has(event.key.toLowerCase())) {
      triggerAction();
    }
  }

  // Capture phase: run before Proton mutates the list.
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeydown, true);
})();
