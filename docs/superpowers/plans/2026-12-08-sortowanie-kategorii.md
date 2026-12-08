# Kategorie sortowane po czasie Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Licznik i Statystyki pokazują kategorie od największego czasu; w Statystykach kategorie bez czasu są na końcu i wyszarzone.

**Architecture:** Jedna czysta funkcja `sortByTime` w bloku `// <categories-core>` (testowana w Node), używana przez `renderCategories` i `renderStats`. Licznik zapamiętuje kolejność z ostatniego pełnego rysowania w zmiennej modułu; ticker stopera rysuje według niej zamiast sortować.

**Tech Stack:** Vanilla JS/CSS w `app/index.html`; testy `node:test` (Node 22, bez `package.json`); Playwright do weryfikacji i zrzutów.

**Spec:** `docs/superpowers/specs/2026-12-08-sortowanie-kategorii-design.md`

## Global Constraints

- Wszystko w `app/index.html`, bez zależności. Dostęp do danych tylko przez `store`.
- Klucze `localStorage` oraz kształt wpisu i kategorii bez zmian.
- Nie ruszać `const DEMO = false;` ani `const APP_VERSION = 'dev';`.
- Czytelne na 360 px w obu motywach.
- Bez zmian: Historia, wybór kategorii w ręcznym wpisie (`fillCategoryChips`), lista w Menu → Kategorie (`renderCategoryList`).
- Numery linii są ze stanu `ae74b83`; po edycjach szukaj po nazwie.
- Testy: `TZ=Europe/Warsaw node --test tests/*.test.mjs` zielone po każdym zadaniu.
- Commit na zadanie, opis po polsku, stopka:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` i `Claude-Session: https://claude.ai/code/session_01Uqd5yFQBfGk73WHxX1XZgF`. Push tylko na `feature/sortowanie-kategorii`; nigdy merge.

## Review Focus

1. Trwająca sesja wyprzedza inną kategorię → karty nie zamieniają się przy tyknięciach, zamieniają się po pauzie (weryfikacja w Task 2).
2. Nieparzysta liczba kategorii → szeroka jest pierwsza karta, także gdy po pauzie zmieni się lider (weryfikacja w Task 2).
3. Filtr ustawiony na kategorii bez czasu → wiersz zostaje wyszarzony i widocznie zaznaczony (weryfikacja w Task 3).
4. Remisy i same zera → kolejność wejścia, czyli kolejność dodania (test w Task 1).
5. Zarchiwizowana kategoria z czasem w okresie → staje w rankingu według czasu, nie za aktywnymi (test w Task 1).

---

### Task 1: `sortByTime` w categories-core

**Files:**
- Modify: `app/index.html` (koniec bloku `// <categories-core>`, przed `// </categories-core>` `:1035`)
- Test: `tests/categories.test.mjs` (lista eksportów harnessu `:10-15`)

**Interfaces:**
- Produces: `sortByTime(cats: Category[], totals: {[id]: number}) → Category[]`: nowa tablica, malejąco po `totals[c.id] || 0`, stabilnie; wejście bez mutacji.

- [ ] **Step 1: Write the failing tests** (dodaj `sortByTime` do zwracanego obiektu harnessu)

```js
test('sortByTime: malejąco po czasie, remisy i zera w kolejności wejścia, bez mutacji', () => {
  const cats = defs();
  assert.deepEqual(ids(sortByTime(cats, { praca: 300, dom: 600, budowa: 300 })), ['dom', 'budowa', 'praca', 'dziecko', 'inne']);
  assert.deepEqual(ids(sortByTime(cats, {})), DEF_IDS);
  assert.deepEqual(ids(cats), DEF_IDS);
});
test('sortByTime: zarchiwizowana z czasem staje według czasu', () => {
  const cats = defs().concat({ id: 'x', name: 'Stara', icon: '📦', color: '#64748B', archived: true });
  assert.deepEqual(ids(sortByTime(cats, { x: 900, praca: 60 })), ['x', 'praca', 'dziecko', 'budowa', 'dom', 'inne']);
});
```

- [ ] **Step 2: Run** `TZ=Europe/Warsaw node --test tests/*.test.mjs` → FAIL (`sortByTime is not a function`).
- [ ] **Step 3: Implement `sortByTime(cats, totals)`** w `<categories-core>`, z jednolinijkowym komentarzem po polsku jak sąsiednie funkcje. `Array.prototype.sort` jest stabilny; sortuj kopię.
- [ ] **Step 4: Run** testy → wszystkie PASS.
- [ ] **Step 5: Commit** `Kategorie: sortByTime (malejąco po czasie, stabilnie)`.

### Task 2: Licznik — ranking, stała kolejność przy tyknięciach, szeroka pierwsza karta

**Files:**
- Modify: `app/index.html`: `renderCategories` `:1526-1562`, klasa `span-2` `:1545`, ticker `:2061`

**Interfaces:**
- Consumes: `sortByTime` (Task 1).
- Produces: `renderCategories(keepOrder = false)`; zmienna modułu `let gridOrder = []` (id kart z ostatniego rysowania).

- [ ] **Step 1: Implement.**
  - Bez `keepOrder`: `cats = sortByTime(activeCategories(categories), totals)` (`totals` już zawiera trwającą sesję).
  - Z `keepOrder`: aktywne kategorie w kolejności `gridOrder`; id spoza `gridOrder` na końcu.
  - Po wyborze kolejności: `gridOrder = cats.map(c => c.id)`.
  - `span-2`: `i === 0 && cats.length % 2`.
  - Ticker woła `renderCategories(true)`. Pozostałe wywołania (`togglePause`, `renderAll`) bez zmian, więc sortują.
- [ ] **Step 2: Run** testy → PASS.
- [ ] **Step 3: Verify w przeglądarce.** `python3 -m http.server 8766 -d app`; Playwright 360×740 na `http://localhost:8766/`. Przed `reload` wyczyść `localStorage` i zapisz w `moj_czas_entries_v1` trzy dzisiejsze wpisy (`date` = dziś, `startTs` = dziś 00:01): `praca` 7200 s, `dziecko` 3600 s, `budowa` 1800 s. Odczytuj kolejność jako `[...document.querySelectorAll('.cat-card .cat-name')].map(e => e.textContent)`.
  - Po wczytaniu: `Praca, Dziecko, Budowa, Domowe sprawy, Inne`; tylko pierwsza karta ma `span-2`.
  - Kliknij „Domowe sprawy”, potem `page.evaluate(() => { activeSession.lastResumeTs -= 3 * 3600 * 1000; })`, odczekaj 1500 ms. Kolejność bez zmian, a karta „Domowe sprawy” pokazuje `3h 0m`.
  - Kliknij `#pauseResumeBtn`: `Domowe sprawy, Praca, Dziecko, Budowa, Inne`; `span-2` ma „Domowe sprawy”.
- [ ] **Step 4: Commit** `Licznik: kategorie od największego czasu, bez przeskakiwania przy tyknięciach`.

### Task 3: Statystyki — ranking i wyszarzone kategorie bez czasu

**Files:**
- Modify: `app/index.html`: `const cats = statsCategories(...)` `:1590`, legenda `:1644-1645`, CSS `.legend-row` `:497-521` i `.dot` `:529`

**Interfaces:**
- Consumes: `sortByTime` (Task 1).

- [ ] **Step 1: Implement.**
  - `cats = sortByTime(statsCategories(...), catTotals)`. Ta sama tablica steruje legendą, kołem i słupkami, więc kolejność jest wszędzie wspólna.
  - Wiersz z `sec === 0` dostaje klasę `zero`.
  - Kropka bierze kolor z `--c` wiersza (`.dot { background: var(--c) }`, bez inline `background`).
  - `.legend-row.zero { color: var(--on-surface-muted); }`
  - `.legend-row.zero .dot { background: none; box-shadow: inset 0 0 0 2px var(--c); }`
  - Zaznaczenie `[aria-pressed="true"]` (tło i obrys) działa też na wierszu `zero`.
- [ ] **Step 2: Run** testy → PASS.
- [ ] **Step 3: Verify w przeglądarce.** Te same dane co w Task 2 Step 3, bez sesji, zakładka Statystyki, zakres Dzień.
  - Legenda: `Praca, Dziecko, Budowa, Domowe sprawy, Inne`. Dwa ostatnie wiersze mają klasę `zero`, a `getComputedStyle(row).color` jest równy kolorowi `--on-surface-muted`.
  - Pierwszy `span` w każdym niepustym `.bar-stack` ma tło `rgb(79, 70, 229)` (Praca), czyli leży na dole słupka.
  - Kliknij wiersz „Domowe sprawy”: `aria-pressed="true"`, klasa `zero` zostaje, a środek koła pokazuje `0m`.
  - Zrzut w jasnym i ciemnym motywie; obejrzyj, czy pierścienie są widoczne.
- [ ] **Step 4: Commit** `Statystyki: kategorie od największego czasu, bez czasu wyszarzone na końcu`.

### Task 4: Zrzuty, push, PR

**Files:**
- Modify: `site/img/1-licznik.png`, `site/img/2-stoper.png`, `site/img/3-statystyki.png`, `site/img/6-ciemny.png`

- [ ] **Step 1: Zrzuty.** `.github/scripts/assemble-site.sh && python3 -m http.server 8000 -d _site`; Playwright, `/demo/`, 390×780, czcionka Noto Color Emoji (`fc-list | grep -i "Noto Color Emoji"`). Ujęcia jak dotąd: `1-licznik` bez sesji, `2-stoper` w trakcie sesji, `3-statystyki` zakres Dzień, `6-ciemny` Licznik w ciemnym motywie. Obejrzyj każdy zrzut. Nie commituj `_site/`.
- [ ] **Step 2: Commit** `Zrzuty po sortowaniu kategorii`.
- [ ] **Step 3: Push i PR.** `git push -u origin feature/sortowanie-kategorii`; `gh pr create` do `main`, tytuł `Kategorie sortowane po czasie (Licznik i Statystyki)`, opis po polsku z linkiem do specu i stopką z atrybucją sesji. Nie scalaj.
