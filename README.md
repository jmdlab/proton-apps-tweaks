# Proton Tweaks

<p align="center">
  <img src="assets/popup.png" width="440" alt="Proton Tweaks popup — feature toggles for Proton Mail and Calendar" />
</p>

Quality-of-life fixes for Proton apps, packaged as a Manifest V3 browser
extension for Brave (or any Chromium browser). Unofficial — not affiliated
with Proton AG.

## Features

All features are individually toggleable from the popup
(`chrome.storage.sync`, applies live — no page reload).

### Mail — Select next message

After you archive, trash, spam or snooze an email, Proton Mail jumps back to
the top of the list. This feature keeps your place by selecting the email that
now occupies the same row. Works with toolbar buttons, hover action buttons,
keyboard shortcuts (`A`/`T`/`S`), expanded-header and "More" dropdown actions,
and snooze quick options.

Mechanism inspired by
[sudotom/proton_mail_auto_select_next_message](https://github.com/sudotom/proton_mail_auto_select_next_message)
(a Tampermonkey userscript), rebuilt with: a `MutationObserver` that waits for
the acted-on row to actually leave the DOM (1.2 s fallback) instead of a fixed
delay; modifier-key filtering (`Ctrl+A` stays select-all); no-op when nothing
is selected; locale-independent hover-button detection.

### Mail — Reading size (100–150%)

Scales the rendered message body via CSS `zoom` — reliable even against
emails full of inline font sizes. The message iframe is sandboxed without
`allow-scripts`, which blocks both content-script injection and isolated-world
`contentDocument` access — so a `"world": "MAIN"` content script does the
styling, driven by the isolated world via a `data-pt-reading-scale` attribute
on `<html>`. Compose is untouched. Re-applies when a message re-renders
(e.g. "load remote images").

### Mail — Compact list

Tightens list-row vertical padding (16px → 8px, ≈ −22% row height).

### Mail — Hide conversation count

Strips the "[N]" messages-in-conversation prefix from subjects in the list.
The visible span is `aria-hidden` with an sr-only sibling, so screen readers
keep the information.

### Mail — Real sender address

List rows only show the (spoofable) display name. This renders the actual
address — ` ‹address›` — next to the name, straight from the row's `title`
attribute, via a CSS `attr()` pseudo-element (no DOM nodes injected into
React's virtualized rows, no injection surface). Anti-phishing at a glance.

### Calendar — Show all events (month view)

Proton clips month cells and renders "N more" instead of the hidden events.
This gives week rows a real min-height (`--pt-week-h`, default 15rem) and
triggers Proton's own re-measure, so every event renders; the grid scrolls
vertically. Verified live: 22 "N more" pills → 0, 40 → 74 events rendered.

### Calendar — Highlight today

Proton marks today with a thin ring around the day number — easy to miss when
scanning the month grid. This tints today's entire cell (rounded, inset,
Proton's own accent color at 11% opacity, so it follows your theme) and drops
the ring. The empty background columns carry no date attribute, so today's
column is found by index-matching the `aria-current="date"` day-number button
within the same week row; re-applied on React re-renders and month navigation.

### Calendar — ISO 8601 dates (opt-in)

Rewrites displayed full dates ("mar., 7 juil. 2026") to `2026-07-07`.
Conservative: only `<time>` elements carrying a complete day+month+year of
their own (FR/EN month names), hour labels untouched, original kept as
tooltip, formatted from parsed integers (no `Date` UTC round-trip), and a
fail-safe disables rewriting entirely on unrecognized locales.

## Install

### **[⬇️ Download the latest release](https://github.com/jmdlab/proton-apps-tweaks/releases/latest/download/proton-apps-tweaks.zip)**

1. Unzip the download
2. Open `brave://extensions` (or `chrome://extensions`), enable **Developer mode** (top right)
3. **Load unpacked** → select the unzipped folder

Refresh your Proton tabs — done. Works on Brave, Chrome, Edge and any
Chromium-based browser (≥ 111). Pin the icon for quick access to the toggles.

> Chromium blocks one-click extension installs outside the Chrome Web Store
> by design; a store listing may come later.

## Development

Clone, edit, **Load unpacked** on the repo folder, hit ↻ on the extension
card after changes, refresh the Proton tab. `powershell -File scripts\pack.ps1`
builds the release/store ZIP into `dist/` (bump `version` in `manifest.json`
first).

## Structure

```
manifest.json               MV3 manifest — one content_scripts block per Proton app
content/
  lib/prefs.js              Shared: prefs + one rAF-debounced body observer (window.__pt)
  mail/next-message.js      Select next message after archive/trash/spam/snooze
  mail/reading.js           Reading-size pref bridge + compact list (isolated world)
  mail/reading-main.js      Reading size: styles the sandboxed message iframe (MAIN world)
  mail/sender-address.js    Real sender address in list rows
  mail/thread-count.js      Hide the "[N]" conversation count in subjects
  calendar/untruncate.js    Show all events in month view
  calendar/iso-dates.js     ISO 8601 date display
  calendar/today-cell.js    Highlight today's whole cell in month view
popup/                      Feature toggles + reading-size slider (storage.sync)
icons/
scripts/pack.ps1            Build the store ZIP into dist/ (git-ignored)
docs/                       Audit trail: live-DOM recon (recon.md), plan + review deltas (plan.md)
```

Adding a feature: drop a new script under `content/<app>/`, list it in the
matching `content_scripts` block after `content/lib/prefs.js`, gate it on a
new `chrome.storage.sync` key via `__pt.get/onChange`, and add a control row
in `popup/popup.html`.

Feature contract (enforced across the codebase): fail silent when selectors
rot; disable path removes styles/attributes, disconnects observers and cancels
timers; every observer tick bails when `chrome.runtime.id` is gone (orphaned
context after an extension reload); never match on visible text (the UI is
localized); never insert sibling DOM nodes into React-managed lists.

## Caveats

- Relies on Proton's `data-testid` attributes and DOM structure — a Proton UI
  update can silently break a feature until selectors are refreshed.
- Smoke-tested live on `mail.proton.me` (split view, FR locale, conversation
  mode) and `calendar.proton.me` (month view) on 2026-07-14.
- "Show all events": days needing more than `--pt-week-h` still collapse
  (silent degradation by design — no re-render loops).

## Privacy

No data collection of any kind — no network requests, no analytics, one
`storage` permission for your own preferences. See [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE). Proton Tweaks is an independent project, not affiliated with
or endorsed by Proton AG. "Proton", "Proton Mail" and "Proton Calendar" are
trademarks of Proton AG, used here only to describe compatibility.
