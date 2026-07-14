/**
 * Proton Tweaks — Mail: reading comfort, isolated-world side.
 *
 * - readingFontScale (100–150%): the message iframe is sandboxed without
 *   allow-scripts, so only the MAIN world can style it (reading-main.js).
 *   This side owns the preference and mirrors it onto
 *   <html data-pt-reading-scale>, which the MAIN world observes.
 * - compactList: tightens the vertical padding of message list rows
 *   (16px → 8px, ≈ -22% row height).
 */

(() => {
  'use strict';

  const pt = window.__pt;

  const SCALE_ATTR = 'data-pt-reading-scale';
  const COMPACT_STYLE_ID = 'pt-compact';

  const COMPACT_CSS = `
[data-shortcut-target="item-container"] {
  padding-block: 8px !important;
}`;

  function setScale(value) {
    if (value === 100) {
      // MAIN world sweeps its styles away on attribute removal too.
      document.documentElement.setAttribute(SCALE_ATTR, '100');
    } else {
      document.documentElement.setAttribute(SCALE_ATTR, String(value));
    }
  }

  function applyCompact(compact) {
    const existing = document.getElementById(COMPACT_STYLE_ID);
    if (compact && !existing) {
      const style = document.createElement('style');
      style.id = COMPACT_STYLE_ID;
      style.textContent = COMPACT_CSS;
      document.head.appendChild(style);
    } else if (!compact && existing) {
      existing.remove();
    }
  }

  pt.get((prefs) => {
    setScale(prefs.readingFontScale);
    applyCompact(prefs.compactList);
  });

  pt.onChange('readingFontScale', setScale);
  pt.onChange('compactList', applyCompact);
})();
