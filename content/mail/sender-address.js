/**
 * Proton Tweaks — Mail: show the sender's real address
 *
 * List rows only show the (spoofable) display name; the real address sits
 * in the `title` attribute of the sender span. This feature surfaces it as
 * ` ‹address›` after the name.
 *
 * Implementation constraint (swarm delta): never insert sibling nodes into
 * virtualized React rows — a `data-pt-addr` attribute is set on the sender
 * span and a top-document stylesheet renders it via ::after/attr(). The
 * attribute doubles as the idempotence marker, and attr() renders as plain
 * text, so there is no injection surface.
 */

(() => {
  'use strict';

  const pt = window.__pt;

  const SENDER_SELECTOR = 'span[data-testid="message-column:sender-address"]';
  const STYLE_ID = 'pt-sender-addr';

  const CSS = `
${SENDER_SELECTOR}[data-pt-addr]::after {
  content: " ‹" attr(data-pt-addr) "›";
  opacity: 0.65;
  font-size: 0.85em;
  font-weight: 400;
  direction: ltr;
  unicode-bidi: isolate;
}`;

  let enabled = false;

  function sweep() {
    if (!enabled) return;
    document.querySelectorAll(SENDER_SELECTOR).forEach((el) => {
      const address = el.getAttribute('title') || '';
      const name = el.textContent.trim();
      // Verified live: every row carries two sender spans (one is a bare UI
      // element without title), and a title is always a SINGLE address.
      // Guard per-span: a real address has an @ and no separators — titles
      // packing several addresses (Envoyés) contain commas or spaces.
      const wanted =
        address.includes('@') &&
        !/[,;\s]/.test(address) &&
        address !== name;

      if (wanted) {
        // Recycled rows keep our attribute but change title — resync.
        if (el.getAttribute('data-pt-addr') !== address) {
          el.setAttribute('data-pt-addr', address);
        }
      } else if (el.hasAttribute('data-pt-addr')) {
        el.removeAttribute('data-pt-addr');
      }
    });
  }

  function enable() {
    if (enabled) return;
    enabled = true;
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    sweep();
    pt.observe(sweep);
  }

  function disable() {
    if (!enabled) return;
    enabled = false;
    pt.unobserve(sweep);
    document.getElementById(STYLE_ID)?.remove();
    document.querySelectorAll(`${SENDER_SELECTOR}[data-pt-addr]`).forEach((el) => {
      el.removeAttribute('data-pt-addr');
    });
  }

  pt.get((prefs) => {
    if (prefs.showSenderAddress) enable();
  });
  pt.onChange('showSenderAddress', (value) => {
    if (value) enable();
    else disable();
  });
})();
