# Pasek dnia w Liczniku Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Licznik pokazuje pod nagłówkiem oś 0–24 h z dzisiejszymi wpisami („Linijka”), sumę dnia i kafelki bez pasków postępu; karta stopera jest widoczna tylko w trakcie sesji.

**Architecture:** Czysta funkcja `daySegments` w bloku `// <stats-core>` (testowana w Node) wylicza odcinki jako ułamki doby. `renderCategories` liczy sumy istniejącym `sumByCat` i rysuje pasek jako elementy pozycjonowane w procentach; trwająca sesja wchodzi do obu jako dodatkowy wpis. Ticker rysuje też raz na minutę bez sesji, żeby znacznik „teraz” się przesuwał.

**Tech Stack:** Vanilla JS/CSS w `app/index.html`; testy `node:test` (Node 22, bez `package.json`); Playwright do weryfikacji i zrzutów.

**Spec:** `docs/superpowers/specs/2026-12-16-pasek-dnia-design.md`

## Global Constraints

- Wszystko w `app/index.html`, bez zależności. Dostęp do danych tylko przez `store`.
- Klucze `localStorage` oraz kształt wpisu i kategorii bez zmian.
- Nie ruszać `const DEMO = false;` ani `const APP_VERSION = 'dev';`.
- Czytelne na 360 px w obu motywach; kolory tylko z istniejących zmiennych motywu i koloru kategorii.
- Bez zmian: nagłówek (data zostaje w `todayDateLabel`), Statystyki, Historia. Pasek nie reaguje na dotyk.
- Numery linii są ze stanu `1a6ac29`; po edycjach szukaj po nazwie.
- Testy: `TZ=Europe/Warsaw node --test tests/*.test.mjs` zielone po każdym zadaniu.
- Commit na zadanie, opis po polsku, stopka `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Push tylko na `feature/pasek-dnia`; nigdy merge.

## Review Focus

1. Aplikacja otwarta bez sesji → znacznik „teraz” i jego godzina przesuwają się najpóźniej po minucie (weryfikacja w Task 2).
2. Wpis zaczęty wczoraj i kończący się dziś → odcinek od 0:00, a suma dnia, kafelek i Statystyki → Dzień pokazują tę samą część (test w Task 1, weryfikacja w Task 2).
3. Tuż po północy i tuż przed nią → plakietka godziny nie wychodzi poza pasek, strona nie przewija się w poziomie (weryfikacja w Task 2).
4. Wpis krótszy niż minuta albo sesja tuż po starcie → odcinek widoczny, 2 px (weryfikacja w Task 2).
5. Dzień zmiany czasu (25 h) → odcinek z południa nie jest przesunięty poza swoją rzeczywistą część doby (test w Task 1).

---

### Task 1: `daySegments` w stats-core

**Files:**
- Modify: `app/index.html` (blok `// <stats-core>`, po `sumByCat`, ok. linii 1283)
- Test: `tests/stats.test.mjs`

**Interfaces:**
- Produces: `daySegments(entries, now) -> [{category, from, to}]`. `now` to `Date`. Doba to `[startOfDay(now), addDays(startOfDay(now), 1))`. Każdy wpis przycięty do `[początek doby, min(koniec doby, now)]`; `from`/`to` to ułamki 0–1 rzeczywistej długości doby; wpisy bez części wspólnej pominięte; wynik posortowany rosnąco po `startTs`.

- [ ] **Step 1: Write the failing tests** (dodaj `daySegments` do destrukturyzacji i do zwracanego obiektu harnessu)

```js
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const en = (category, start, durationSec) => ({ category, startTs: +d(start), durationSec });

test('daySegments: ułamki doby, przycięcie do północy i do teraz, kolejność po startTs', () => {
  const segs = daySegments([
    en('praca', '2026-12-16T14:00', 3600),   // trwa: przycięty do 14:32
    en('dom', '2026-12-15T10:00', 3600),     // cały wczoraj: pominięty
    en('dziecko', '2026-12-16T06:00', 3600),
    en('praca', '2026-12-15T23:30', 4200),   // wczoraj 23:30 – dziś 0:40
  ], d('2026-12-16T14:32'));
  assert.deepEqual(segs.map(s => s.category), ['praca', 'dziecko', 'praca']);
  near(segs[0].from, 0); near(segs[0].to, 40 / 1440);
  near(segs[1].from, 6 / 24); near(segs[1].to, 7 / 24);
  near(segs[2].from, 14 / 24); near(segs[2].to, 872 / 1440);
});
test('daySegments: przycięcie do teraz na granicach doby', () => {
  const [s] = daySegments([en('praca', '2026-12-16T23:00', 7200)], d('2026-12-17T00:00'));
  assert.equal(s, undefined); // 17.12 o 0:00: wpis kończy się dopiero o 1:00, ale teraz = początek doby
  const [t] = daySegments([en('praca', '2026-12-16T23:00', 7200)], d('2026-12-16T23:59:59'));
  near(t.from, 23 / 24); assert.ok(t.to < 1);
});
test('daySegments: doba 25 h przy zmianie czasu', () => {
  const [s] = daySegments([en('praca', '2026-10-25T12:00', 3600)], d('2026-10-25T23:00'));
  near(s.from, 13 / 25); near(s.to, 14 / 25);
});
```

- [ ] **Step 2: Run** `TZ=Europe/Warsaw node --test tests/*.test.mjs` → FAIL (`daySegments is not a function`).
- [ ] **Step 3: Implement `daySegments(entries, now)`** w `<stats-core>` zaraz po `sumByCat`, z jednolinijkowym komentarzem po polsku jak sąsiednie funkcje. Użyj `startOfDay` i `addDays`; sortuj kopię.
- [ ] **Step 4: Run** testy → wszystkie PASS.
- [ ] **Step 5: Commit** `Statystyki: daySegments (odcinki dnia jako ułamki doby)`.

### Task 2: Licznik — pasek dnia, suma, kafelki bez pasków, karta stopera tylko w sesji

**Files:**
- Modify: `app/index.html` — CSS karty stopera (`:113-158`), CSS kafelków (`:309-328`), HTML `#tab-timer` (`:785-802`), `renderTimerUI` (`:1502`), `renderCategories` (`:1538`), ticker (`:2079`)

**Interfaces:**
- Consumes: `daySegments(entries, now)` z Task 1; istniejące `sumByCat(entries, start, end, now)`, `startOfDay`, `addDays`, `fmtDuration`, `catById`, `getActiveElapsedSec`.
- Produces: elementy `#dayTotal`, `#dayBar`, `#dayHint`; klasy `.day-seg`, `.day-now`, `.day-now-label` (używane w weryfikacji i przy zrzutach w Task 3).

- [ ] **Step 1: HTML.** W `#tab-timer` przed `#timerCard` dodaj:

```html
<div class="day-row"><span>Dziś</span><span id="dayTotal">0m</span></div>
<div class="day-bar" id="dayBar" role="img"></div>
<div class="day-hint" id="dayHint">Dotknij kategorię, żeby zacząć mierzyć</div>
```

Z `#timerCard` usuń klasę `collapsed`, `#todayTotalBadge` i atrybut `inert` z `#timerBody`; dodaj `hidden`.

- [ ] **Step 2: CSS.** Usuń reguły `.timer-card.collapsed…`, `.progress-track`, `.progress-fill` oraz przejście `grid-template-rows` w `.timer-body` z jego `@media (prefers-reduced-motion)`. Dodaj `.cat-time { min-height: 17px; }` (równe kafelki bez czasu). Pasek, wartości z zatwierdzonej makiety:

| Element | Styl |
| --- | --- |
| `.day-row` | flex, `space-between`, `align-items: baseline`, padding `0 2px`; lewy napis 13 px `--on-surface-muted`; `#dayTotal` 15 px, 700, `tabular-nums` |
| `.day-bar` | `position: relative`, wysokość 64 px, margines `0 2px 12px` |
| oś | `top: 42px`, wysokość 1.5 px, tło `--on-surface-muted`, `opacity: .55`, od lewej do prawej krawędzi |
| kreski godzin | 25 sztuk (0–24), `top: 43px`, 1 px × 4 px, `--on-surface-muted`, `opacity: .55`; co 6 h wysokość 7 px i `opacity: .9` |
| `.day-seg` | `top: 22px`, wysokość 20 px, `border-radius: 4px 4px 0 0`, `min-width: 2px`, tło = kolor kategorii |
| `.day-now` | `top: 16px`, 2 px × 27 px, `margin-left: -1px`, tło `--on-surface` |
| `.day-now-label` | `top: 0`, 11 px, 700, `tabular-nums`, padding `1px 6px`, `border-radius: 6px`, tło `--on-surface`, kolor `--inverse-primary`, `transform: translateX(-50%)`, `left: clamp(20px, X%, calc(100% - 20px))` |
| podpisy 0, 6, 12, 18, 24 | `top: 51px`, 11 px, `--on-surface-muted`, `tabular-nums`, wyśrodkowane na kresce; „0” wyrównane do lewej krawędzi, „24” do prawej |
| `.day-hint` | 13 px, `--on-surface-muted`, padding `0 2px 12px` |

- [ ] **Step 3: `renderCategories`.**
  - `now = new Date()`, `dayStart = startOfDay(now)`, `dayEnd = addDays(dayStart, 1)`.
  - `all` = `entries` plus, gdy jest `activeSession`, wpis `{ category: activeSession.category, startTs: activeSession.startedAt, durationSec: getActiveElapsedSec() }`.
  - `totals` = zera dla aktywnych kategorii nadpisane wynikiem `sumByCat(all, dayStart, dayEnd, now)`; zastępuje filtr `e.date === today` i warunek na datę startu sesji.
  - `#dayTotal` = `fmtDuration(sumAll)`. `#dayHint.hidden = sumAll > 0 || !!activeSession`.
  - `#dayBar.innerHTML` = oś, kreski, podpisy, `daySegments(all, now)` jako `.day-seg` (`left` = `from`, `width` = `to - from`, w %; kolor z `catById(categories, s.category).color`), `.day-now` i `.day-now-label` w pozycji `(now - dayStart) / (dayEnd - dayStart)` z godziną `HH:MM`.
  - `aria-label` paska: `Dziś ${fmtDuration(sumAll)}: ${nazwa} ${fmtDuration(sek)}, …` dla kategorii z czasem > 0 w kolejności kafelków; gdy `sumAll === 0`: `Dziś brak pomiarów`.
  - Kafelek: `.cat-time` = `sec > 0 ? fmtDuration(sec) : ''`; usuń `pct` i `progress-track`.

- [ ] **Step 4: `renderTimerUI`.** `card.hidden = !activeSession`; usuń obsługę `collapsed`, `body.inert` i tekst podpowiedzi w `#activeCatLabel` (jest teraz w `#dayHint`).

- [ ] **Step 5: Ticker.** Rysuj pasek także bez sesji, raz na minutę:

```js
let tickMinute = -1;
setInterval(() => {
  const running = activeSession && !activeSession.paused;
  const minute = new Date().getMinutes();
  if (running) renderTimerUI();
  if (running || minute !== tickMinute) renderCategories(true);
  tickMinute = minute;
}, 1000);
```

- [ ] **Step 6: Run** testy → PASS. `grep -n 'collapsed\|todayTotalBadge\|progress-' app/index.html` → brak wyników.

- [ ] **Step 7: Verify w przeglądarce.** `python3 -m http.server 8766 -d app`; Playwright 360×740 na `http://localhost:8766/`, po 02:00 czasu lokalnego. Wyczyść `localStorage`, zapisz w `moj_czas_entries_v1` (pola `id`, `category`, `date`, `startTs`, `durationSec`, `note`) i przeładuj: `praca` wczoraj 23:30 / 4200 s (`date` = wczoraj), `dziecko` dziś 00:45 / 1800 s, `praca` dziś 01:20 / 1200 s, `dom` dziś 01:50 / 20 s.
  - `#dayTotal` = `1h 30m`; 4 elementy `.day-seg`; pierwszy ma `left: 0%`; odcinek `dom` ma szerokość 2 px (`getBoundingClientRect().width`).
  - Kafelki: `Praca` `1h 0m`, `Dziecko` `30m`, `Domowe sprawy` `0m`; pozostałe z pustym `.cat-time`; żadnego `%` w `#categoryGrid`.
  - `#timerCard` i `#dayHint` niewidoczne. Statystyki → Dzień, kalendarzowo: suma `1h 30m`.
  - `document.documentElement.scrollWidth === 360`.
  - Kliknij kafelek `Inne`: `#timerCard` widoczna między paskiem a kafelkami, 5 `.day-seg`, ostatni dotyka `.day-now`; po 3 s kolejność kafelków bez zmian.
  - Zakończ sesję, odczekaj do zmiany minuty bez sesji: tekst `.day-now-label` zmienia się sam.
  - Pusty `localStorage`: 0 `.day-seg`, `#dayHint` widoczna, oś i `.day-now` widoczne, `aria-label` = `Dziś brak pomiarów`.
  - Plakietka przy krawędziach: `page.clock.setFixedTime` na dziś 00:01 i 23:59, przeładuj; `.day-now-label` mieści się w `#dayBar` (`getBoundingClientRect`), `scrollWidth === 360`.
  - Ciemny motyw (`moj_czas_theme_v1` = `dark`): obejrzyj zrzut; oś, podpisy, plakietka i odcinki czytelne.

- [ ] **Step 8: Commit** `Licznik: pasek dnia zamiast pasków na kafelkach, karta stopera tylko w sesji`.

### Task 3: Zrzuty, push, PR

**Files:**
- Modify: `site/img/1-licznik.png`, `site/img/2-stoper.png`, `site/img/6-ciemny.png`

- [ ] **Step 1: Zrzuty.** `.github/scripts/assemble-site.sh && python3 -m http.server 8000 -d _site`; Playwright, `/demo/`, 390×780, czcionka Noto Color Emoji (`fc-list | grep -i "Noto Color Emoji"`). Ujęcia jak dotąd: `1-licznik` bez sesji, `2-stoper` w trakcie sesji, `6-ciemny` Licznik w ciemnym motywie. Obejrzyj każdy zrzut. Nie commituj `_site/`.
- [ ] **Step 2: Commit** `Zrzuty po pasku dnia`.
- [ ] **Step 3: Push i PR.** `git push -u origin feature/pasek-dnia`; `gh pr create` do `main`, tytuł `Licznik: pasek dnia (oś 0–24 h z dzisiejszymi wpisami)`, opis po polsku z `Closes #40`, linkiem do specu i stopką `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Nie scalaj.
