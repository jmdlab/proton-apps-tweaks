# Live DOM recon — 2026-07-14 (mail.proton.me + calendar.proton.me, FR locale, dark theme)

Verified in the user's authenticated session. Locale is French → **never match on visible text; use data-testid/classes only.**

## Mail

### List rows
- Row: `[data-shortcut-target="item-container"]`, wrapper `.item-container-wrapper.relative`. Virtualized list — rows recycle, use MutationObserver.
- **Sender**: `span[data-testid="message-column:sender-address"]` — visible text = display name, `title` attribute = **real email address**. (Feature: sender-real-address hooks here.)
- Date: `time[data-testid="item-date-simple"]` — text "juil. 11", `title`/`datetime` = full localized string ("samedi 11 juillet 2026 à 3:13 PM"), NOT ISO.
- Row height ~73.6px (comfortable density).

### Message view
- Body renders in `iframe[data-testid="content-iframe"]` with `sandbox="allow-same-origin allow-popups ..."` — **same-origin, contentDocument accessible**. Body computed font-size: 14px, no max-width. A `<style>` tag already exists inside.
- Content container: `[data-testid="message-content:body"]`, classes `message-content relative bg-norm ...`.
- Expanded header **already shows the real sender address** (`.message-recipient-item-address.ml-1.color-primary`, visible). → sender-address feature is list-only.
- Header action testids seen: `message-header-expanded:mark-as-unread`, `:move-to-trash`, `:folder-dropdown`, `recipients:sender`, `recipient-address`, `message-show-details`.

### Layout / wide-screen
- **Native column resize now exists**: `.resize-area-container` + `button.resize-area-button.cursor-col-resize`; list column width = inline `width` on `.resizable-wrapper`.
- No max-width constraint found on `.view-column-detail` / `.content-container` in split view on 2538px viewport.
- → "wide-screen" feature must NOT duplicate native resize. Remaining levers: list density (row padding), message-content comfortable max-width toggle (opposite need: some want narrower prose on ultrawide), full-width in row layout (unverified).

## Calendar

### Month view structure
```
main[data-testid="calendar-view:events-area"]
└ div.flex-1.overflow-auto.h-full.is-month-view      ← scroll container (ALREADY overflow:auto)
  └ div.calendar-daygrid.flex.flex-column.relative.h-full
     ├ div.calendar-daygrid-days            (8 kids: weeknumber spacer + 7 day headers)
     └ div.flex.flex-1
        ├ div.calendar-daygrid-weeknumber-width   (N kids = per-week number cells — WEEK NUMBERS ARE NATIVE)
        └ div.calendar-daygrid-rows               (N kids = week rows)
```
- Day cells: `[data-testid="calendar-month-view:day-cell"]` = empty layout columns (`.calendar-daygrid-column`).
- Events: `li/div.calendar-dayeventcell` **absolutely positioned** (h-custom/w-custom/top-custom/left-custom CSS vars) inside `.calendar-daygrid-row` per week.
- Overflow: hidden events are **NOT in the DOM**. Proton renders a "N de plus" cell instead: `span[data-testid="calendar-view:more-events-collapsed"]` inside a `.calendar-dayeventcell`.

### Un-truncate experiment (PROVEN)
- Injecting `min-height: 220px` on `.calendar-daygrid-row` + `window.dispatchEvent(new Event('resize'))` → Proton re-measures and re-renders: **before 40 events + 22 "more" → after 74 events + 0 "more"**.
- BUT naive CSS misaligns the grid (weeknumber column and day-number headers don't stretch with event rows). Correct approach: stretch week rows AND weeknumber cells in sync; let `.calendar-daygrid` grow (`height:auto; min-height:100%`) inside the already-scrollable `.is-month-view`; dispatch `resize` after style toggle. **Must iterate live.**
- Week numbers: already native (mini-calendar + month grid) — do not build.

### Dates (ISO feature)
- Mail + Calendar use `<time>` elements with localized text; titles are localized strings, not ISO. Rewriting to ISO requires parsing localized month names (FR/EN map) or computing from surrounding context. Prefer `<time>` elements: rewrite textContent, keep a `data-pt-original` attr, MutationObserver for churn.
- Calendar surfaces: day headers ("lun. 30"), event popover date lines, top-bar "juillet 2026" (leave the month title alone).

### Today marker (2026-07-15, month view)
- Native marker: `button.calendar-monthgrid-day[aria-current="date"]` (day-number
  row), inner `span.calendar-monthgrid-day-number` with `border: 0.8px solid`
  primary + primary text — text-only look, easy to miss. **Scope the selector to
  `.calendar-daygrid`: the mini-calendar also uses `aria-current="date"`.**
- Week row structure (direct children, in paint order):
  `.calendar-daygrid-columns` (7 background cells, `pointer-events-none`,
  `[data-testid="calendar-month-view:day-cell"]`, NO date attribute) →
  `div.flex` (7 day-number buttons) → `.calendar-daygrid-row` (events).
  Button index N is pixel-aligned with column index N (verified: x 1158.56 vs
  1158.90, w 294.26 vs 294.38) → index-match to find today's column.
- Theming vars available on `:root`: `--interaction-norm` #6d4aff,
  `--primary` #8a6eff (dark), `--background-norm/-weak/-strong`. `color-mix()`
  OK (Chromium ≥ 111 required by the extension anyway).
- Time format: am/pm vs 24h is a **native account setting**
  (account.proton.me → Langue et heure → Format de l'heure) — never an
  extension feature. Set to 24h for this user on 2026-07-15.

## Cross-cutting
- App locale: French for this user — all detection must be attribute/structure-based.
- `data-testid` is stable-ish but Proton ships weekly; every feature must fail silent + be individually toggleable.
- storage.sync prefs pattern + popup toggles already in place (next-message feature).
