# Kategorie sortowane po czasie (Licznik i Statystyki)

Jeden PR z gałęzi `feature/sortowanie-kategorii`, squash-merge.

## Po co
Użytkownik chce **od razu widzieć, na co idzie czas, bez porównywania wszystkich liczb**. Kolejność ma sama nieść informację: pierwsza kategoria = najwięcej czasu.

## Cele
- **Licznik**: karty od największego dzisiejszego czasu (tej samej liczby, którą pokazuje karta). Kategorie z 0 dziś na końcu, w kolejności dodania; rano (wszystkie 0) układ jak dotąd.
- **Licznik, stoper chodzi**: kolejność nie zmienia się co sekundę. Liczona od nowa przy pauzie, zatrzymaniu, zmianie kategorii, zapisie/edycji i wejściu na zakładkę.
- **Licznik, nieparzysta liczba kategorii**: szeroka (na 2 kolumny) jest pierwsza karta, nie ostatnia.
- **Statystyki**: kolejność od największego czasu w oglądanym okresie, wspólna dla legendy, wykresu kołowego (od godziny 12 zgodnie z ruchem wskazówek) i słupków (największa na dole słupka). Kategorie z 0 w okresie na samym końcu i **wyszarzone**: nazwa i czas w `--on-surface-muted`, kropka jako pusty pierścień w kolorze kategorii. Wiersz dalej klikalny (filtr), strzałka trendu zostaje.

## Poza zakresem
Historia (już chronologiczna), wybór kategorii w ręcznym wpisie i lista w Menu → Kategorie (tam się wybiera, nie czyta czasu; stała kolejność pomaga trafić palcem). Ręczne przestawianie kategorii.

## Anty-cele
- Karty przeskakujące pod palcem, gdy stoper chodzi.
- Kolejność sprzeczna z liczbami na kartach (np. pierwsza „0m”, druga „2h”).
- Jakakolwiek zmiana modelu danych albo kluczy `localStorage`.

## Ograniczenia
Wszystko w `app/index.html`, bez zależności. Czytelne na 360 px w obu motywach. Nie ruszać `const DEMO = false;` ani `const APP_VERSION = 'dev';`.

## Podejścia
Wspólne: czysta funkcja w `<categories-core>` sortująca kategorie malejąco po `totals[id] || 0`, stabilnie (remisy zachowują kolejność wejścia), z testami w `tests/categories.test.mjs`. Używana przez Licznik i Statystyki.

1. **Zapamiętana kolejność** *(wybrane)*: `renderCategories` zapamiętuje kolejność id z ostatniego pełnego rysowania; ticker stopera rysuje według niej zamiast sortować. Kilka linii.
2. Ticker zmienia tylko tekst na kartach, bez przebudowy siatki: wymaga aktualizacji procentów i pasków na wszystkich kartach (udział każdej spada, gdy rośnie suma dnia), więc więcej kodu. Ma sens dopiero po #40 (pasek dnia usuwa procenty z kart).

Odrzucone: sortowanie po dłuższym okresie (kolejność przeczyłaby liczbom na kartach); ręczne przestawianie (nie odpowiada na cel).

## Dla wykonawcy
- Nazwa funkcji sortującej i sposób przekazania „nie sortuj” z tickera.
- Statystyki: posortować wynik `statsCategories(...)` po `catTotals`; kategorie z 0 zachowują dotychczasową kolejność (aktywne, zarchiwizowane, nieznane).
- Po zmianie odświeżyć zrzuty w `site/img/` (`1-licznik`, `2-stoper`, `3-statystyki`, `6-ciemny`).
