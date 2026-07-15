'use strict';

const DEFAULTS = {
  nextMessage: true,
  readingFontScale: 100,
  compactList: false,
  hideThreadCount: false,
  showSenderAddress: true,
  calendarShowAll: true,
  calendarIsoDates: false,
  calendarTodayCell: true,
};

const inputs = document.querySelectorAll('[data-pref]');

function displayValue(input) {
  if (input.type !== 'range') return;
  const output = document.querySelector(`output[for="${input.id}"]`);
  if (output) output.textContent = `${input.valueAsNumber}%`;
}

function persist(input) {
  const value = input.type === 'checkbox' ? input.checked : input.valueAsNumber;
  chrome.storage.sync.set({ [input.dataset.pref]: value }, () => {
    if (chrome.runtime.lastError) {
      console.warn('Proton Tweaks: could not save preference', chrome.runtime.lastError);
    }
  });
}

chrome.storage.sync.get(DEFAULTS, (prefs) => {
  if (chrome.runtime.lastError) {
    console.warn('Proton Tweaks: could not read preferences', chrome.runtime.lastError);
  }
  for (const input of inputs) {
    const value = prefs[input.dataset.pref];
    if (input.type === 'checkbox') input.checked = value;
    else input.value = value;
    displayValue(input);
  }
});

for (const input of inputs) {
  if (input.type === 'range') {
    // Debounced persist while dragging (quota-safe: trailing writes only,
    // storage.sync throttles at ~120 writes/min) — relying on 'change'
    // alone loses the value when the popup closes on drag release.
    let timer = 0;
    input.addEventListener('input', () => {
      displayValue(input);
      clearTimeout(timer);
      timer = setTimeout(() => persist(input), 150);
    });
    input.addEventListener('change', () => {
      clearTimeout(timer);
      persist(input);
    });
  } else {
    input.addEventListener('change', () => persist(input));
  }
}
