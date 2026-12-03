# Własne kategorie v0.1.7 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Użytkownik dodaje i usuwa własne kategorie; usunięcie kategorii z wpisami ją archiwizuje, historia i statystyki dalej ją pokazują.

**Architecture:** Czyste funkcje kategorii w nowym bloku `// <categories-core>` … `// </categories-core>` w `app/index.html` (test w Node wycina blok, jak przy `stats-core`). Stała `CATEGORIES` zamienia się w `DEFAULT_CATEGORIES`; stan to `let categories`, zapisywany przez `store` pod `moj_czas_categories_v1`. Render-funkcje czytają kategorie tylko przez helpery z bloku.

**Tech Stack:** Vanilla JS w jednym pliku HTML; testy `node:test`, bez `package.json`.

**Spec:** `docs/superpowers/specs/2026-12-03-categories-v0.1.7-design.md`

## Global Constraints

- Wszystko w `app/index.html`, bez zależności. Nowy plik testów: `tests/categories.test.mjs` (CI już uruchamia `tests/*.test.mjs`).
- Klucz `moj_czas_categories_v1`, kształt `[{id, name, icon, color, archived?}]`. Domyślne `id`: `dziecko`, `budowa`, `dom`, `praca`, `inne` (nazwy, ikony, kolory jak dziś w `CATEGORIES`, bez `span2`).
- Model wpisów i istniejące klucze bez zmian. Dostęp tylko przez `store`.
- Nie ruszać `const DEMO = false;` ani `const APP_VERSION = 'dev';`.
- Każde wstawienie `name`/`icon` kategorii do `innerHTML` idzie przez `escapeHtml`.
- Teksty UI: przycisk `⚙️` (title `Kategorie`), nagłówek panelu `Kategorie`, przycisk `Dodaj kategorię`, potwierdzenie `Usunąć kategorię „<nazwa>”?` z dopiskiem `Wpisy zostaną w historii i statystykach.` gdy kategoria ma wpisy, fallback `❓ Nieznana` w kolorze `#9CA3AF`.
- Czytelne na 360 px w obu motywach.

## Review Focus

1. Usunięcie ostatniej aktywnej kategorii zostawiłoby pusty licznik i formularz bez opcji → 🗑️ nieaktywne, gdy aktywna jest tylko jedna (decyzja wykonawcza; test w Task 1: `canDelete`).
2. Filtr statystyk ustawiony na kategorię, która potem zostaje całkowicie usunięta → filtr wraca do `all` (Task 3).
3. Formularz „Dodaj ręcznie” ma dziś na sztywno `'dziecko'` → domyślnie pierwsza aktywna (Task 2).
4. Dwie kategorie dodane w tej samej milisekundzie / nazwa identyczna z zarchiwizowaną → różne `id` (test w Task 1).
5. Uszkodzony JSON, pusta tablica, `[null]` albo same zarchiwizowane pod `moj_czas_categories_v1` → aplikacja startuje z co najmniej jedną aktywną kategorią, zarchiwizowane zostają (test w Task 1).

---

### Task 1: Rdzeń kategorii + testy

**Files:**
- Modify: `app/index.html` — nowy blok `// <categories-core>` … `// </categories-core>` w miejscu obecnej stałej `CATEGORIES` (`:754-760`)
- Create: `tests/categories.test.mjs` (harness jak `tests/stats.test.mjs:7-15`, wycina `categories-core`)

**Interfaces (Produces, wszystko w bloku, bez DOM):**
- `DEFAULT_CATEGORIES: Array<{id,name,icon,color}>`
- `UNKNOWN_CATEGORY = {id: '', name: 'Nieznana', icon: '❓', color: '#9CA3AF'}`
- `CATEGORY_COLORS: string[]` — 10 kolorów: 5 obecnych + `#EF4444`, `#06B6D4`, `#84CC16`, `#F97316`, `#64748B`
- `escapeHtml(s: string) → string` — `& < > " '`
- `loadCategories(raw: string|null) → Array` — z tablicy zostają elementy ze stringowym `id`; pusto / błąd parsowania → kopie (`.map(c => ({...c}))`) `DEFAULT_CATEGORIES`; brak aktywnej → kopie domyślnych + zapisane o `id` spoza domyślnych
- `activeCategories(cats) → Array` — bez `archived`
- `catById(cats, id) → cat` — także zarchiwizowane; brak → `{...UNKNOWN_CATEGORY, id}`
- `newCategoryId(cats, now: number) → string` — `'c-' + now.toString(36)`, z sufiksem `-2`, `-3`… gdy zajęte
- `canDelete(cats, id, activeSession) → boolean` — `false` gdy `activeSession?.category === id` albo gdy to jedyna aktywna
- `deleteCategory(cats, entries, id) → Array` — nowa tablica; z wpisami → `archived: true`, bez wpisów → usunięta
- `statsCategories(cats, ids: Iterable<string>) → Array` — aktywne + `catById` dla pozostałych `ids`, bez duplikatów, w kolejności listy, nieznane na końcu

- [ ] **Step 1: Testy (FAIL)** — `tests/categories.test.mjs`:
  - `loadCategories(null)`, `loadCategories('xx')`, `loadCategories('[]')` → `id`-y `['dziecko','budowa','dom','praca','inne']`; wynik nie jest tym samym obiektem co `DEFAULT_CATEGORIES`.
  - `loadCategories(JSON.stringify([{id:'a',name:'A',icon:'x',color:'#000'}]))` → długość 1; `loadCategories('[null]')` → domyślne.
  - `loadCategories(JSON.stringify([{id:'x',name:'X',icon:'x',color:'#000',archived:true}]))` → 5 domyślnych + zarchiwizowana `x` (długość 6).
  - `catById(cats, 'inne').name === 'Inne'`; zarchiwizowana jest znajdowana; `catById(cats, 'zzz')` → `{name:'Nieznana', icon:'❓', id:'zzz'}`.
  - `newCategoryId([{id:'c-'+(5).toString(36)}], 5) === 'c-5-2'`; z pustą listą → `'c-5'`.
  - `deleteCategory`: z wpisem `{category:'praca'}` → `praca` ma `archived: true`, długość bez zmian; bez wpisów → `praca` usunięta; wejście niezmienione.
  - `canDelete`: `false` dla kategorii z aktywną sesją; `false` gdy aktywna zostaje jedna (pozostałe `archived`); `true` w zwykłym przypadku.
  - `statsCategories(cats z 'budowa' archived, ['budowa','zzz'])` → `id`-y `['dziecko','budowa','dom','praca','inne','zzz']`; bez `ids` → bez `budowa`.
  - `escapeHtml('<b a="1">&\'')` → `'&lt;b a=&quot;1&quot;&gt;&amp;&#39;'`.
- [ ] **Step 2:** `TZ=Europe/Warsaw node --test tests/` → nowe testy FAIL, stats PASS.
- [ ] **Step 3:** Zaimplementuj blok. Do Task 2 zostaw pod blokiem tymczasowe `const CATEGORIES = DEFAULT_CATEGORIES;` (siatka chwilowo bez `span-2`).
- [ ] **Step 4:** `TZ=Europe/Warsaw node --test tests/` → wszystko PASS.
- [ ] **Step 5: Commit** `Kategorie: rdzeń (ładowanie, archiwizacja, id) z testami`

### Task 2: Aplikacja czyta kategorie ze stanu

**Files:** Modify: `app/index.html` (init `:900-963`, `renderTimerUI :1055`, `renderCategories :1065-1105`, `renderStats :1116-1214`, `renderHistory :1237`, modal `:1265-1290`, init `:1324`), `CLAUDE.md`

**Interfaces:**
- Consumes: wszystko z Task 1.
- Produces: `let categories`, `const CATEGORIES_KEY = 'moj_czas_categories_v1'`, `saveCategories()` (zapis przez `store`), `fillCategorySelect(selectedId)`.

- [ ] **Step 1:** Init: `categories = loadCategories(store.getItem(CATEGORIES_KEY))`, a gdy klucza nie było → od razu `saveCategories()`. Usuń `CATEGORIES`.
- [ ] **Step 2:** Licznik: `activeCategories(categories)`; `span-2` na ostatnim kafelku, gdy liczba nieparzysta. `renderTimerUI`, historia, „top” w słupkach: `catById`. Dla `totals` w `renderCategories` użyj `(totals[x] || 0)` przy dodawaniu sesji. „Dzisiaj” i procenty kafelków liczone od całego dzisiejszego czasu (także zarchiwizowanych), więc przy archiwalnym czasie dziś procenty sumują się poniżej 100% — świadomie.
- [ ] **Step 3:** `renderStats`: jedna lista `cats = statsCategories(categories, [...ids z catTotals > 0, ...ids z prevTotals > 0, statsFilter])` (pomiń `'all'`), używana przez donut, legendę, pigułki i słupki; kafelek „Łącznie” przez `catById`.
- [ ] **Step 4:** `fillCategorySelect(selectedId)`: opcje = aktywne + `catById(selectedId)`, jeśli nie ma go wśród aktywnych; wybrana `selectedId`. `openManualModal` → `fillCategorySelect(activeCategories(categories)[0].id)`, `openEditModal` → `fillCategorySelect(e.category)`. Usuń statyczne wypełnianie z `:1324`.
- [ ] **Step 5:** `escapeHtml` przy każdym `name`/`icon` w `innerHTML` (siatka, historia, legenda, pigułki, kafelek, szczegół słupka, `<option>`) oraz przy `e.note` w historii (`:1243`, przy okazji). Etykieta aktywnej sesji ustawiana przez `textContent` nie wymaga escapowania.
- [ ] **Step 6:** `CLAUDE.md`: klucz `moj_czas_categories_v1` w liście kluczy (sekcja „Never break user data on phones”) z dopiskiem, że wpis wskazuje kategorię przez `id`, więc `id` nie wolno zmieniać ani ponownie używać; w opisie testów dopisz blok `// <categories-core>`.
- [ ] **Step 7: Weryfikacja:** testy PASS. `python3 -m http.server 8000 -d app`, w Playwright: (a) czysty `localStorage` + wpisy v0.1.6 (`moj_czas_entries_v1` z kategoriami `praca`, `inne`) → po starcie istnieje `moj_czas_categories_v1` z 5 kategoriami, historia i statystyki jak przed zmianą, 5 kafelków, „Inne” na całą szerokość; (b) wpis z `category:'zzz'` → w historii `❓ Nieznana`.
- [ ] **Step 8: Commit** `Kategorie: aplikacja czyta listę z store (migracja bez zmian we wpisach)`

### Task 3: Panel „Kategorie” i eksport

**Files:** Modify: `app/index.html` (nagłówek `:625-629`, nowy modal obok `#entryModal :714`, CSS przy `.form-group :605`, eksport `:1335`)

**Interfaces:** Consumes: Task 1 + `categories`, `saveCategories()`, `renderAll()`.

- [ ] **Step 1:** Markup: przycisk `⚙️` `#categoriesBtn` przed `💾`; modal `#categoriesModal` (ten sam `modal-backdrop`/`modal-sheet`): nagłówek `Kategorie` + ✕, `#categoryList`, pole `#newCatName` (wymagane, `maxlength="24"`), `#newCatIcon` (`maxlength="16"`, emoji ZWJ), placeholder `🙂`), `#newCatColors` (10 kółek z `CATEGORY_COLORS`, zaznaczone pierwsze), przycisk `Dodaj kategorię`.
- [ ] **Step 2:** `renderCategoryList()`: wiersz na aktywną kategorię (ikona, nazwa, 🗑️ `disabled` gdy `!canDelete(...)`). Wywoływane przy otwarciu panelu i po każdej zmianie.
- [ ] **Step 3:** Dodawanie: pusta nazwa (po `trim`) → nic nie zapisuje, pole dostaje fokus; pusta ikona → `🏷️`. `{id: newCategoryId(categories, Date.now()), name, icon, color}` na koniec listy → `saveCategories(); renderAll(); renderCategoryList()`, wyczyść pola.
- [ ] **Step 4:** Usuwanie: `confirm(...)` z tekstem z Global Constraints → `categories = deleteCategory(categories, entries, id)`; jeśli `statsFilter` nie ma już w `categories` → `'all'`; zapis + render.
- [ ] **Step 5:** Eksport: `JSON.stringify({ entries, categories }, null, 2)`.
- [ ] **Step 6: Weryfikacja (Playwright, `app/` i `_site/demo/`):** dodanie „Sport 🏃” → kafelek na liczniku, opcja w „Dodaj ręcznie”, po zapisaniu wpisu pigułka i legenda w statystykach; usunięcie „Sport” z wpisem → znika z licznika i formularza nowego wpisu, zostaje w historii i statystykach, edycja tego wpisu pokazuje „Sport” w selekcie; usunięcie „Budowa” bez wpisów (czysty start) → znika całkowicie; 🗑️ aktywnej sesji nieaktywne; nazwa `<b>x</b>` wyświetla się dosłownie; 6 i 7 kategorii — siatka bez dziur; 360 px, oba motywy. W demo po przeładowaniu kategorie wracają do 5 domyślnych.
- [ ] **Step 7: Commit** `Kategorie: panel dodawania i usuwania, eksport z kategoriami`

### Task 4: Strona, zrzuty, PR

- [ ] **Step 1:** `.github/scripts/assemble-site.sh`, zrzuty Playwright z `/demo/` (390×780, jasny motyw, Noto Color Emoji): odśwież wszystkie `site/img/1-*.png`…`6-*.png` (⚙️ w nagłówku) i dodaj `site/img/7-kategorie.png` (otwarty panel). `site/index.html`: nowy krok `7. Własne kategorie` — „⚙️ dodaje kategorie z własną ikoną i kolorem. Usunięta kategoria zostaje w historii i statystykach.”; `:47` zmień na „Stoper na żywo dla 5 domyślnych kategorii i dowolnej liczby własnych”.
- [ ] **Step 2:** `TZ=Europe/Warsaw node --test tests/` → PASS; `grep -c "const DEMO = false;" app/index.html` → `1`; `grep -c "const APP_VERSION = 'dev';" app/index.html` → `1`.
- [ ] **Step 3: Commit** `Strona: krok o własnych kategoriach i nowe zrzuty`
- [ ] **Step 4:** Push `feature/categories-v0.1.7`, PR do `main` z `Closes #5`, opis + zrzut panelu. `tests` zielone, podgląd `…/pr-preview/pr-<n>/demo/` działa (panel otwiera się). Merge tylko po akceptacji właściciela (squash).
