# Własne kategorie v0.1.7: dodawanie i usuwanie

Milestone v0.1.7, issue #5. Jeden PR z gałęzi `feature/categories-v0.1.7`, squash-merge.

## Po co
Właściciel chce **dopasować kategorie do siebie**; aplikacji mogą używać też inne osoby, więc zarządzanie kategoriami musi być zrozumiałe bez instrukcji.

## Cele
- Dodawanie kategorii: nazwa, ikona (emoji), kolor z palety.
- Usuwanie z potwierdzeniem. Kategoria z wpisami → `archived: true` (znika z licznika i formularza nowego wpisu, zostaje w historii i statystykach). Kategoria bez wpisów → usunięta całkowicie.
- Aktualizacja z v0.1.5/v0.1.6 zachowuje całą historię i 5 domyślnych kategorii.

## Poza zakresem
Edycja nazwy/ikony/koloru istniejącej kategorii, zmiana kolejności, osobny widok przywracania zarchiwizowanych, import.

## Anty-cele
- Utrata lub ciche przepięcie historii (dziś `CATEGORIES.find(...) || CATEGORIES[0]` w `renderHistory()` podstawia „Dziecko”).
- Zapis kategorii w trybie demo.
- Wstrzyknięcie HTML przez nazwę/ikonę kategorii.

## Ograniczenia
- Wszystko w `app/index.html`, czysty JS, bez zależności. Dostęp tylko przez `store`.
- Model wpisów `{id, category, date, startTs, durationSec, note}` bez zmian; istniejące klucze `localStorage` bez zmian.
- Nie ruszać `const DEMO = false;` ani `const APP_VERSION = 'dev';`.
- Czytelne na 360 px w obu motywach.

## Podejścia
1. **Pełna lista kategorii w `store` z flagą `archived`** *(wybrane)*: jedno źródło prawdy, zgodne z issue.
2. Domyślne w kodzie + w `store` tylko własne i ukryte `id`: dwa źródła prawdy, usunięcie domyślnej wymaga osobnej listy ukrytych.
3. Odtwarzanie zarchiwizowanych z wpisów: niemożliwe, wpis ma tylko `id` kategorii.

## Projekt
**Dane.** Klucz `moj_czas_categories_v1`: `[{id, name, icon, color, archived?}]`. Brak klucza (świeża instalacja, aktualizacja, demo) → zapis 5 obecnych kategorii z tymi samymi `id` (`dziecko`, `budowa`, `dom`, `praca`, `inne`); `span2` znika z danych. Nowe `id` generowane, unikalne względem całej listy (łącznie z zarchiwizowanymi).

**Dostęp.** Stała `CATEGORIES` zostaje tylko jako zestaw domyślny. W kodzie `let categories` oraz:
- `activeCategories()`: bez zarchiwizowanych. Używane przez licznik, formularz nowego wpisu, filtry statystyk.
- `catById(id)`: szuka w całej liście; dla nieznanego `id` zwraca `{name: 'Nieznana', icon: '❓', color: szary}`. Używane przez historię, aktywną sesję i wszystkie elementy statystyk.
- Statystyki (donut, legenda, słupki, „top”, filtry) pokazują kategorie aktywne oraz zarchiwizowane, które mają czas w danym widoku.

**UI.** Przycisk ⚙️ w nagłówku otwiera panel „Kategorie” (bottom sheet, ten sam wzorzec co formularz „Dodaj ręcznie”):
- lista kategorii aktywnych: ikona, nazwa, 🗑️;
- formularz: nazwa (wymagana), ikona (pole tekstowe, emoji z klawiatury telefonu), paleta 10 kolorów bez kolorów już zajętych przez inne kategorie (też zarchiwizowane, bo są w statystykach; gdy zajęte wszystkie, cała paleta), „Dodaj kategorię”.
- 🗑️ → `confirm()`. Przy kategorii z aktywną sesją stopera albo przy ostatniej aktywnej 🗑️ jest przygaszone, a dotknięcie pokazuje powód.
- Nazwa aktywnej kategorii (bez względu na wielkość liter i spacje) → komunikat, nic się nie dodaje. Nazwa zarchiwizowanej → ta kategoria wraca (to samo `id`, ikona, kolor i historia), zamiast powstawać druga o tej samej nazwie.

**Siatka licznika.** Przy nieparzystej liczbie aktywnych kategorii ostatni kafelek ma `span-2`.

**Formularz wpisu.** `<select>` generowany przy każdym otwarciu: aktywne kategorie plus kategoria edytowanego wpisu, jeśli jest zarchiwizowana.

**Eksport `💾`.** `{entries, categories}` zamiast samej tablicy wpisów.

**Escapowanie.** Nazwa i ikona kategorii escapowane przy każdym wstawieniu do `innerHTML`.

**Dokumentacja.** `CLAUDE.md`: nowy klucz `moj_czas_categories_v1` w sekcji „Never break user data on phones”.

## Dla wykonawcy
Kształt helperów, sposób generowania `id`, konkretna paleta, które funkcje trafiają do testowalnego bloku i jak je testować, układ CSS panelu.
