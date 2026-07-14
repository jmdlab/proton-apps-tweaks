/**
 * Proton Tweaks — Calendar: show all events in month view
 *
 * Proton clips month cells to what fits and renders a "N more" pill instead
 * of the hidden events — which are NOT in the DOM. Giving the week rows a
 * min-height and dispatching a window resize makes Proton re-measure and
 * render them (proven live: 40 events + 22 "more" → 74 events + 0 "more").
 *
 * Termination contract (swarm delta): never dispatch when nothing is
 * collapsed, re-dispatch only while the collapsed count strictly decreases,
 * hard cap of 2 attempts per context, reset on toggle or view change.
 */

(() => {
  'use strict';

  const pt = window.__pt;

  const STYLE_ID = 'pt-untruncate';
  const MONTH_VIEW = '.is-month-view';
  const COLLAPSED = `${MONTH_VIEW} [data-testid="calendar-view:more-events-collapsed"]`;

  const CSS = `
${MONTH_VIEW} .calendar-daygrid {
  height: auto !important;
  min-height: 100%;
}
${MONTH_VIEW} .calendar-daygrid-rows > * {
  min-height: var(--pt-week-h, 15rem) !important;
}
${MONTH_VIEW} .calendar-daygrid-weeknumber-width > * {
  min-height: var(--pt-week-h, 15rem) !important;
}`;

  let enabled = false;
  let lastCount = Infinity;
  let attempts = 0;

  function collapsedCount() {
    return document.querySelectorAll(COLLAPSED).length;
  }

  function resetCounters() {
    lastCount = Infinity;
    attempts = 0;
  }

  function dispatchResize() {
    // After the style is attached and painted, make Proton re-measure.
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }

  function sweep() {
    if (!enabled || !pt.alive()) return;
    if (!document.querySelector(MONTH_VIEW)) return; // week/day views: leave alone

    const count = collapsedCount();
    if (count === 0) {
      resetCounters();
      return;
    }
    if (count > lastCount) {
      // More collapsed than before → new context (month navigation, denser
      // week scrolled in). Start a fresh attempt budget.
      resetCounters();
    }
    if (attempts >= 2) return; // capacity of --pt-week-h reached: degrade silently

    if (count < lastCount) {
      lastCount = count;
      attempts += 1;
      dispatchResize();
    }
  }

  function enable() {
    if (enabled) return;
    enabled = true;
    resetCounters();
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    dispatchResize();
    pt.observe(sweep);
  }

  function disable() {
    if (!enabled) return;
    enabled = false;
    pt.unobserve(sweep);
    document.getElementById(STYLE_ID)?.remove();
    resetCounters();
    dispatchResize(); // let Proton reflow back to its own layout
  }

  pt.get((prefs) => {
    if (prefs.calendarShowAll) enable();
  });
  pt.onChange('calendarShowAll', (value) => {
    if (value) enable();
    else disable();
  });
})();
