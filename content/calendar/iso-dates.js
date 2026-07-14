/**
 * Proton Tweaks — Calendar: ISO 8601 date display
 *
 * Rewrites displayed dates to YYYY-MM-DD. Conservative by design:
 * - Only <time> elements whose OWN text/title/datetime carries a complete
 *   day + month-name + year. Nothing is inferred from surrounding context
 *   (a week header row spanning a month boundary would otherwise get
 *   wrong dates — worse than no rewrite).
 * - The ISO string is formatted from the parsed integers directly. Date /
 *   toISOString are banned here: the UTC round-trip shifts the date by one
 *   day for UTC+ users.
 * - Fail-safe: if fewer than 60% of date-candidate elements parse, the
 *   locale is unknown → rewrite nothing (logged once).
 */

(() => {
  'use strict';

  const pt = window.__pt;

  // FR + EN month names and abbreviations, lowercase, diacritics stripped.
  const MONTHS = new Map(Object.entries({
    janvier: 1, janv: 1, january: 1, jan: 1,
    fevrier: 2, fevr: 2, fev: 2, february: 2, feb: 2,
    mars: 3, march: 3, mar: 3,
    avril: 4, avr: 4, april: 4, apr: 4,
    mai: 5, may: 5,
    juin: 6, june: 6, jun: 6,
    juillet: 7, juil: 7, july: 7, jul: 7,
    aout: 8, aou: 8, august: 8, aug: 8,
    septembre: 9, sept: 9, september: 9, sep: 9,
    octobre: 10, oct: 10, october: 10,
    novembre: 11, nov: 11, november: 11,
    decembre: 12, dec: 12, december: 12,
  }));

  // "11 juillet 2026", "samedi 11 juillet 2026 à 3:13 PM", "July 11, 2026"
  const DAY_FIRST = /(\d{1,2})(?:er)?\s+([a-z]{3,9})\.?\s+(\d{4})/;
  const MONTH_FIRST = /([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/;

  const normalize = (s) =>
    s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const pad = (n) => String(n).padStart(2, '0');

  /** @returns {string|null} "YYYY-MM-DD" if str carries a full date */
  function parseToIso(str) {
    if (!str) return null;
    const s = normalize(str);

    let day, monthName, year;
    let m = DAY_FIRST.exec(s);
    if (m) {
      [, day, monthName, year] = m;
    } else {
      m = MONTH_FIRST.exec(s);
      if (!m) return null;
      [, monthName, day, year] = m;
    }

    const month = MONTHS.get(monthName);
    const d = parseInt(day, 10);
    if (!month || d < 1 || d > 31) return null;
    return `${year}-${pad(month)}-${pad(d)}`;
  }

  /** A candidate carries a 4-digit year AND a month name. Hour labels
   *  ("09:00") and machine timestamps ("2026-07-11T09:00:00Z", whose T/Z
   *  would pass a naive has-a-letter test) must not pollute the fail-safe
   *  denominator. */
  function hasMonthName(str) {
    const tokens = normalize(str).match(/[a-z]{3,9}/g);
    return tokens !== null && tokens.some((t) => MONTHS.has(t));
  }

  function candidateSource(el) {
    for (const src of [el.getAttribute('title'), el.getAttribute('datetime'), el.textContent]) {
      if (src && /\d{4}/.test(src) && hasMonthName(src)) return src;
    }
    return null;
  }

  let enabled = false;
  let localeWarned = false;

  function sweep() {
    if (!enabled || !pt.alive()) return;

    const candidates = [];
    document.querySelectorAll('time').forEach((el) => {
      const src = candidateSource(el);
      if (src) candidates.push({ el, src });
    });
    if (candidates.length === 0) return;

    const parsed = candidates
      .map(({ el, src }) => ({ el, iso: parseToIso(src) }))
      .filter(({ iso }) => iso !== null);

    if (parsed.length / candidates.length < 0.6) {
      if (!localeWarned) {
        localeWarned = true;
        console.info('[Proton Tweaks] ISO dates: unrecognized locale, leaving dates untouched.');
      }
      return;
    }

    for (const { el, iso } of parsed) {
      // Content-based idempotence: React text-only re-renders revert
      // textContent while attributes survive — always compare the text.
      if (el.textContent === iso) continue;
      if (!el.hasAttribute('data-pt-orig')) {
        el.setAttribute('data-pt-orig', el.textContent);
      }
      if (!el.getAttribute('title')) el.setAttribute('title', el.textContent);
      el.textContent = iso;
    }
  }

  function enable() {
    if (enabled) return;
    enabled = true;
    sweep();
    pt.observe(sweep);
  }

  function disable() {
    if (!enabled) return;
    enabled = false;
    pt.unobserve(sweep);
    document.querySelectorAll('time[data-pt-orig]').forEach((el) => {
      el.textContent = el.getAttribute('data-pt-orig');
      el.removeAttribute('data-pt-orig');
    });
  }

  pt.get((prefs) => {
    if (prefs.calendarIsoDates) enable();
  });
  pt.onChange('calendarIsoDates', (value) => {
    if (value) enable();
    else disable();
  });
})();
