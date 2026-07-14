# Plan — Proton Tweaks v0.2.0 : 5 nouveaux features (Mail 2/3/5, Calendar 1/3)

Basé sur `recon.md` (DOM live vérifié le 2026-07-14). Scope figé après validation swarm.

## EXPAND — intent & acceptance criteria

| # | Feature | Acceptance (observable) | Risque principal |
|---|---------|------------------------|------------------|
| M2 | Taille de lecture des messages | Slider dans le popup (100→150%) ; le corps du message affiché change de taille immédiatement, y compris en vue conversation (plusieurs messages) ; la compose n'est PAS affectée | contenu dans iframe ; ré-application à chaque message ouvert |
| M3 | Densité de liste (recast de "wide-screen") | Toggle « Compact list » : lignes de la liste plus denses (~-25% hauteur) ; le resize natif des colonnes n'est pas dupliqué ni cassé | recon : pas de max-width à supprimer, resize natif existe → le feature honnête restant = densité |
| M5 | Adresse réelle de l'expéditeur | Dans la liste, chaque ligne montre `Display Name ‹addr@domain›` en atténué ; pas de doublon si le nom affiché EST l'adresse ; survit au recyclage des rows virtualisées | liste virtualisée ; dossier Envoyés (destinataires ≠ expéditeur) |
| C1 | Voir tous les événements (mois) | Toggle : plus aucun « N de plus » en vue mois ; la grille scrolle verticalement ; numéros de semaine et numéros de jour restent alignés ; navigation mois suivant OK | Proton ne rend PAS les événements masqués — il faut agrandir les cellules PUIS déclencher une re-mesure (resize event) ; alignement multi-colonnes (prouvé fragile en recon) |
| C3 | Dates ISO 8601 | Toggle : les dates affichées dans Calendar (headers de colonnes vue semaine, popover d'événement) apparaissent en YYYY-MM-DD ; l'original reste en tooltip | parsing de dates localisées (FR ici) ; churn DOM |

Non-scope explicite : numéros de semaine (natifs, cf. recon), resize colonnes Mail (natif), modification des données/du contenu envoyé.

## Architecture

```
content/
  lib/prefs.js              (nouveau) helper partagé : lecture prefs + onChange, injecté avant chaque feature
  mail/next-message.js      (déplacé depuis content/next-message.js, inchangé fonctionnellement)
  mail/reading.js           M2 + M3 : font scale (iframe) + densité liste (CSS top doc)
  mail/sender-address.js    M5
  calendar/untruncate.js    C1
  calendar/iso-dates.js     C3
popup/                      sections Mail / Calendar : 4 toggles + 1 slider
manifest.json               2 blocs content_scripts (mail, calendar), version 0.2.0
```

### lib/prefs.js
Expose `window.__pt = { get(defaults, cb), onChange(key, cb) }` sur `chrome.storage.sync`. Pas de module ES (content scripts classiques), pas de build step. Chaque feature reste un IIFE autonome qui fail-silent si ses sélecteurs ne matchent plus.

### Clés de préférences (storage.sync)
| clé | type | défaut |
|-----|------|--------|
| nextMessage | bool | true |
| readingFontScale | number (100–150, pas 10) | 100 |
| compactList | bool | false |
| showSenderAddress | bool | true |
| calendarShowAll | bool | true |
| calendarIsoDates | bool | false (locale-sensible → opt-in) |

## Détail par fichier

### content/mail/reading.js (M2 + M3)
- **Font scale** : observer (MutationObserver, childList+subtree sur body, debounce rAF) détecte chaque `iframe[data-testid="content-iframe"]` ; injecte/actualise `<style id="pt-reading">` dans `contentDocument` : `body { zoom: <scale/100> !important }`. `zoom` (Chromium-only, OK pour extension Chromium) scale texte inline-stylé + images de façon cohérente, là où `font-size` serait écrasé par les styles inline des emails. Scale=100 → retire le style. Ré-application si l'iframe recharge (load event + observer).
- **Densité** : `<style id="pt-compact">` dans le document top : réduit paddings verticaux de `.item-container-wrapper` / éléments internes de row (valeurs exactes itérées en live). Toggle → add/remove du style.

### content/mail/sender-address.js (M5)
- Observer sur le conteneur de liste (fallback : document.body), debounce rAF.
- Pour chaque `span[data-testid="message-column:sender-address"]` : lire `title` (adresse réelle) ; si `title` && `title !== textContent.trim()` && pas déjà synchronisé (`dataset.ptAddr === title`), injecter/mettre à jour un `<span class="pt-sender-addr">` sibling avec l'adresse. Si title === texte → retirer notre span. Style : muté, taille -1, ellipsis, `direction:ltr`.
- Idempotent par comparaison `dataset.ptAddr` (gère le recyclage des rows). Toggle off → retire tous les spans.

### content/calendar/untruncate.js (C1)
- `<style id="pt-untruncate">` : 
  - `.is-month-view .calendar-daygrid { height: auto !important; min-height: 100%; }`
  - `.is-month-view .calendar-daygrid-rows > * { min-height: var(--pt-week-h, 13rem) !important; }`
  - `.is-month-view .calendar-daygrid-weeknumber-width > * { min-height: var(--pt-week-h, 13rem) !important; }` (alignement prouvé nécessaire en recon)
  - valeurs affinées en live obligatoirement (recon a montré un désalignement avec le CSS naïf)
- Après add/remove du style : `window.dispatchEvent(new Event('resize'))` → Proton re-mesure et rend les événements manquants (mécanisme prouvé : 40+22"more" → 74+0).
- Changement de mois : Proton re-rend dans des cellules déjà grandes → pas d'action ; filet de sécurité : re-dispatch resize débouncé si le style est actif et que `calendar-view:more-events-collapsed` réapparaît.

### content/calendar/iso-dates.js (C3)
- Cibles v1 : éléments `<time>` du document Calendar dont le texte est une date courte, + lignes de date des popovers si `<time>`.
- Parseur : map mois FR + EN (janvier/january, abréviations) ; regex sur `title`/`datetime`/texte pour extraire (jour, mois, année) ; si année absente, ne pas toucher. Réécrit `textContent` en `YYYY-MM-DD`, conserve l'original dans `title` (tooltip) et `data-pt-orig` pour restauration au toggle off.
- MutationObserver débouncé (300ms) ; marqueur `data-pt-iso` pour idempotence.
- Fail-safe : si < 60% des `<time>` parsables → ne rien réécrire (locale inconnue), log console une fois.

### popup/
- Sections « Mail » / « Calendar ». Rows toggle réutilisant le pattern existant + un row slider (`input[type=range]` 100–150, step 10, valeur affichée en `tabular-nums`). Wiring générique : `input[data-pref]` → storage.sync.
- popup.js généralisé (checkbox → checked, range → valueAsNumber).

### manifest.json
- v0.2.0 ; bloc mail : `content/lib/prefs.js` + 3 scripts mail ; bloc calendar : `content/lib/prefs.js` + 2 scripts calendar. `run_at: document_idle`. Pas de nouvelle permission (storage suffit). PAS de `all_frames` (on atteint l'iframe par contentDocument depuis le top frame — même origine, prouvé en recon).

## VERIFY (adapté : pas de tsc/eslint ici — projet JS pur sans build)
1. `node --check` sur chaque .js ; manifest JSON valide.
2. **Smoke test live** (browser tools) : injection de chaque feature dans la page réelle (shim chrome.storage) ; captures avant/après :
   - M2 : zoom visible sur message ouvert ; compose intacte
   - M5 : adresses visibles dans la liste, pas de doublons après scroll
   - C1 : 0 « de plus » en vue mois réduite, alignement OK (screenshot)
   - C3 : dates réécrites en ISO dans les surfaces ciblées
3. `scripts/pack.ps1` → zip OK.
4. L'utilisateur recharge l'extension (↻) pour le test final en conditions réelles.

## Deltas obligatoires (swarm 2026-07-14, verdict green-with-deltas)

1. **M5** : pas de span sibling (risque crash React sur rows virtualisées). JS pose `data-pt-addr` sur le span sender ; une stylesheet top-doc rend l'adresse via `::after { content: " ‹" attr(data-pt-addr) "›" }`. Guards : title sans `,`/`;`, un seul span sender par row (Envoyés/Brouillons). Toggle off = remove stylesheet + strip attrs. Smoke test inclut Envoyés + Brouillons.
2. **C1** : terminaison du filet resize — (a) bail si pas `.is-month-view` ; (b) jamais de dispatch si 0 collapsed ; (c) re-dispatch seulement si le count a strictement décru, cap 2 tentatives, reset au toggle/navigation ; (d) dispatch dans rAF après attach du style. Acceptance : « aucun “N de plus” jusqu'à la capacité de `--pt-week-h` ; au-delà, dégradation silencieuse sans boucle ».
3. **M2** : (1) dispatch resize sur `contentWindow` après chaque inject/update/remove ; (2) MutationObserver par iframe (WeakSet) pour ré-appliquer après réécritures in-place (« Charger les images distantes ») ; (3) détection scoped à `[data-testid="message-content:body"]` ; (4) `@media screen` + `overflow-x:auto` ; fallback CSSOM `body.style.zoom` si le `<style>` est neutralisé (CSP).
4. **C3** : réécrire uniquement les éléments dont le PROPRE text/title/datetime contient jour+mois+année complets ; interdiction d'inférer depuis la barre de titre ; format ISO calculé depuis les entiers parsés (`Date`/`toISOString` interdits — décalage UTC) ; idempotence par contenu (`textContent === iso`) ; fail-safe 60% sur les seuls candidats-dates.
5. **Popup slider** : preview sur `input`, persist sur `change` (quota storage.sync ~120 writes/min) ; `chrome.runtime.lastError` vérifié dans chaque callback.
6. **M3** : vérifier en live si la vue row a un max-width (recon ne couvrait que split view) ; si oui, le vrai wide-screen s'ajoute à la densité. Vérifier le positionnement du virtualizer avant de promettre -25% de hauteur.
7. **next-message.js** : suppression du match texte anglais `HOVER_BUTTON_TEXTS` (jamais fonctionnel en UI FR) → tout clic bouton dans `.item-hover-action-buttons` déclenche (les faux positifs sont gratuits : timeout 1200ms).
8. **Lifecycle transversal** : chaque disable déconnecte ses observers et annule ses timers ; chaque callback débouncé relit son flag ; chaque tick commence par `if (!chrome.runtime?.id) { disconnect; return; }` (contexte orphelin après reload d'extension).

Nice-to-have retenu : observer body partagé dans `lib/prefs.js` (`__pt.observe/unobserve`) au lieu de 3 observers parallèles.

## Trade-offs rejetés
- `all_frames: true` + script dédié iframe : plus « propre » mais l'iframe est srcdoc/same-origin → contentDocument suffit, moins de surface.
- Réécriture ISO généralisée à Mail : reporté (v0.3) — surfaces nombreuses, risque de casse, l'utilisateur a demandé Calendar.
- Wide-screen « suppression de max-width » : abandonné — le recon prouve que ça n'existe plus (resize natif) ; remplacé par densité compacte, honnête et utile.
- Slider de hauteur de semaine (C1) : reporté ; var CSS `--pt-week-h` prête pour ça.
