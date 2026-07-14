/**
 * Proton Tweaks — Mail: hide the conversation message count
 *
 * List rows prefix the subject with "[N]" (messages in the conversation).
 * The visible span is aria-hidden with an sr-only sibling carrying the same
 * information, so hiding it is invisible to screen readers.
 */

(() => {
  'use strict';

  const pt = window.__pt;

  const STYLE_ID = 'pt-thread-count';

  const CSS = `
.item-subject > span.shrink-0[aria-hidden="true"]:first-child {
  display: none !important;
}`;

  function apply(hidden) {
    const existing = document.getElementById(STYLE_ID);
    if (hidden && !existing) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    } else if (!hidden && existing) {
      existing.remove();
    }
  }

  pt.get((prefs) => apply(prefs.hideThreadCount));
  pt.onChange('hideThreadCount', apply);
})();
