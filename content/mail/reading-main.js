/**
 * Proton Tweaks — Mail: reading size, MAIN-world side.
 *
 * Proton's message iframe is sandboxed WITHOUT allow-scripts: Chromium
 * neither injects content scripts into it nor lets the isolated world reach
 * its contentDocument. The page (MAIN) world CAN — so this script, declared
 * with "world": "MAIN", owns the iframe styling.
 *
 * It has no chrome.* access. The isolated world (reading.js) mirrors the
 * preference onto <html data-pt-reading-scale>; both worlds share the DOM,
 * and an attribute observer picks up changes instantly.
 */

(() => {
  'use strict';

  const SCALE_ATTR = 'data-pt-reading-scale';
  const STYLE_ID = 'pt-reading';
  const IFRAME_SELECTOR =
    '[data-testid="message-content:body"] iframe[data-testid="content-iframe"]';

  let scale = 100;
  let active = false; // false once every iframe is clean at scale 100

  function readScale() {
    const raw = document.documentElement.getAttribute(SCALE_ATTR);
    const value = parseInt(raw || '100', 10);
    scale = Number.isFinite(value) && value >= 100 && value <= 200 ? value : 100;
    active = true; // force one full sweep after any change
  }

  function notifyResize(frame) {
    try {
      frame.contentWindow?.dispatchEvent(new Event('resize'));
    } catch {
      /* frame tearing down */
    }
  }

  function applyToFrame(frame) {
    let doc;
    try {
      doc = frame.contentDocument;
    } catch {
      return;
    }
    if (!doc || !doc.body) return;

    const existing = doc.getElementById(STYLE_ID);
    let changed = false;

    if (scale === 100) {
      if (existing) {
        existing.remove();
        changed = true;
      }
      if (doc.body.style.zoom) {
        doc.body.style.removeProperty('zoom');
        changed = true;
      }
      if (changed) notifyResize(frame);
      return;
    }

    const factor = scale / 100;
    const css = `@media screen { body { zoom: ${factor} !important; overflow-x: auto !important; } }`;

    let style = existing;
    if (!style) {
      style = doc.createElement('style');
      style.id = STYLE_ID;
      (doc.head || doc.documentElement).appendChild(style);
      changed = true;
    }
    if (style.textContent !== css) {
      style.textContent = css;
      changed = true;
    }

    const applied = parseFloat(doc.defaultView.getComputedStyle(doc.body).zoom || '1');
    if (Math.abs(applied - factor) > 0.01) {
      doc.body.style.setProperty('zoom', String(factor));
      changed = true;
    }

    if (changed) notifyResize(frame);
  }

  function sweep() {
    if (scale === 100 && !active) return; // nothing applied, nothing to undo
    document.querySelectorAll(IFRAME_SELECTOR).forEach(applyToFrame);
    if (scale === 100) active = false; // all cleaned up until next change
  }

  let rafId = 0;
  const observer = new MutationObserver((mutations) => {
    if (mutations.some((m) => m.type === 'attributes')) readScale();
    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        sweep();
      });
    }
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [SCALE_ATTR],
  });

  readScale();
  sweep();
})();
