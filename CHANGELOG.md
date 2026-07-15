# Changelog

All notable changes to Proton Tweaks are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/) · Versioning: [SemVer](https://semver.org/).

## [1.1.0] — 2026-07-15

### Proton Calendar
- **Highlight today**: month view tints today's entire cell (rounded, inset,
  `--interaction-norm` at 11%) instead of Proton's thin ring around the day
  number alone — the ring is removed. The background column is located by
  index-matching the `[aria-current="date"]` day-number button inside the same
  week row (the columns themselves carry no date attribute). On by default,
  toggleable from the popup.

## [1.0.0] — 2026-07-14

First public release.

### Proton Mail
- **Select next message**: keeps your place in the list after archive, trash,
  spam or snooze — MutationObserver-based timing, modifier-key filtering,
  locale-independent triggers.
- **Reading size**: 100–150% slider scaling the rendered message body. Runs in
  a `"world": "MAIN"` content script (the message iframe is sandboxed without
  `allow-scripts`, which blocks both content-script injection and
  isolated-world `contentDocument` access), driven via a
  `data-pt-reading-scale` attribute on `<html>`.
- **Compact list**: tighter rows (16px → 8px vertical padding).
- **Real sender address**: shows ` ‹address›` next to the display name in list
  rows, rendered via CSS `attr()` — no DOM nodes injected into React-managed
  rows.
- **Hide conversation count**: strips the aria-hidden "[N]" subject prefix
  (screen-reader text untouched).

### Proton Calendar
- **Show all events**: month view renders every event instead of "N more"
  pills, up to a configurable week height (`--pt-week-h`, 15rem default); the
  grid scrolls vertically.
- **ISO 8601 dates** (opt-in): rewrites displayed full dates to `YYYY-MM-DD`
  (FR/EN locales), original kept as tooltip.

### Architecture
- Feature-per-module content scripts, individually toggleable from the popup
  (`chrome.storage.sync`, applies live).
- Shared runtime (`content/lib/prefs.js`): preference reads, live pref
  changes, one rAF-debounced DOM observer for all features.
- Fail-silent contract: selector rot never breaks other features; disable
  paths fully clean up; orphaned contexts (extension reload) exit quietly.
