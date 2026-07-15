/**
 * Proton Tweaks — Calendar: highlight today's whole cell (month view)
 *
 * Proton marks today with a thin ring around the day number only — invisible
 * when scanning the grid. This tints today's full background column instead
 * (rounded, inset, --interaction-norm at 11%) and drops the native ring.
 *
 * The background columns ([data-testid="calendar-month-view:day-cell"]) are
 * empty layout divs with no date attribute. The day-number buttons live in a
 * parallel 7-child row inside the same week container, pixel-aligned with the
 * columns — so today's column is the one sharing the index of the
 * [aria-current="date"] button (verified live 2026-07-15). React re-renders
 * and month navigation are handled by re-sweeping on DOM churn.
 */

(() => {
  'use strict';

  const pt = window.__pt;

  const STYLE_ID = 'pt-today-cell';
  const MARK = 'pt-today-cell';
  // Scoped to the month grid: the mini-calendar also uses aria-current="date".
  const TODAY_BTN = '.calendar-daygrid button.calendar-monthgrid-day[aria-current="date"]';
  const CELL = '[data-testid="calendar-month-view:day-cell"]';

  const CSS = `
.calendar-daygrid-column.${MARK} {
  position: relative;
}
.calendar-daygrid-column.${MARK}::after {
  content: '';
  position: absolute;
  inset: 3px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--interaction-norm) 11%, transparent);
}
.calendar-monthgrid-day[aria-current="date"] .calendar-monthgrid-day-number {
  border: 0;
}`;

  let enabled = false;

  function todayCell() {
    const btn = document.querySelector(TODAY_BTN);
    if (!btn) return null; // other month, or week/day view
    const index = [...btn.parentElement.children].indexOf(btn);
    let week = btn.parentElement;
    while (week && !week.querySelector(':scope > .calendar-daygrid-columns')) {
      week = week.parentElement;
    }
    return week?.querySelectorAll(CELL)[index] ?? null;
  }

  function sweep() {
    if (!enabled || !pt.alive()) return;
    const cell = todayCell();
    document.querySelectorAll(`.${MARK}`).forEach((el) => {
      if (el !== cell) el.classList.remove(MARK);
    });
    if (cell) cell.classList.add(MARK);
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
    document.querySelectorAll(`.${MARK}`).forEach((el) => el.classList.remove(MARK));
  }

  pt.get((prefs) => {
    if (prefs.calendarTodayCell) enable();
  });
  pt.onChange('calendarTodayCell', (value) => {
    if (value) enable();
    else disable();
  });
})();
