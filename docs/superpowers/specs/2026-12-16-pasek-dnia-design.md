# Licznik: pasek dnia (issue #40)

Jeden PR z gałęzi `feature/pasek-dnia`, squash-merge.

## Po co
Paski postępu i procenty na kafelkach mylą: gdy dziś była używana jedna kategoria, pokazuje 100%, a reszta „0m (0%)”. Zwinięta karta stopera wygląda jak pole tekstowe. Użytkownik ma **jednym spojrzeniem widzieć, jak ułożył się dzień**: kiedy co mierzył i ile razem.

## Cele
- **Pasek dnia** pod nagłówkiem, nad kafelkami, w wariancie „Linijka” (wybrany z makiety, opis niżej).
- **Trwająca sesja** jest odcinkiem rosnącym co tyknięcie stopera, od `startedAt` przez czas, który upłynął (wstrzymana sesja nie rośnie; tak samo wpis wygląda potem w Historii).
- **Suma dnia** nad paskiem zastępuje `todayTotalBadge`.
- **Karta stopera tylko w trakcie sesji**; bez sesji jej nie ma. Pojawia się między paskiem a kafelkami.
- **Pusty dzień**: oś, podziałka i znacznik „teraz” są widoczne; pod osią podpowiedź „Dotknij kategorię, żeby zacząć mierzyć”. Podpowiedź znika, gdy dziś jest jakikolwiek czas.
- **Kafelki**: bez paska postępu i procentów; czas tylko gdy > 0.
- **Północ**: pasek, suma dnia i kafelki liczą część wpisu mieszczącą się w dzisiejszej dobie (jak Statystyki → Dzień od PR #42), a nie wpisy z `e.date === today`. Wpis 23:30–0:40 z wczoraj daje dziś 40 min od 0:00.

## Wygląd „Linijka”
```
Dziś                          6h 20m
                    ┌─────┐
                    │14:32│
        ▄ ▄▄▄▄ ▄ ▄  │
├┴┴┴┴┴┼┴┴┴┴┴┼┴┴┴┴┴┼┴┴┴┴┴┤
0     6     12    18    24
```
- Bez toru i ramki: pozioma kreska osi, pod nią kreski co godzinę (dłuższe co 6 h) i podpisy 0, 6, 12, 18, 24.
- Wpisy to klocki o wysokości ok. 20 px stojące na osi, w kolorze kategorii, zaokrąglone u góry, minimalna szerokość 2 px. Nakładające się wpisy rysowane w kolejności `startTs`.
- „Teraz”: pionowa kreska w `--on-surface` z plakietką aktualnej godziny (`HH:MM`) nad nią; plakietka nie wychodzi poza krawędzie paska tuż po północy i tuż przed nią.
- Kolory osi i podpisów z istniejących zmiennych motywu; czytelne w obu motywach na 360 px.
- `role="img"`, `aria-label` z podsumowaniem: suma dnia i czasy kategorii z czasem > 0.
- Bez animacji poza samym wzrostem odcinka.

## Poza zakresem
Dotknięcie paska (podgląd wpisu, przejście do Historii). Przybliżanie osi do godzin aktywności. Zmiany w Statystykach i Historii.

## Anty-cele
- Pasek, który w pustym dniu wygląda jak pole tekstowe.
- Suma nad paskiem różna od sumy kafelków albo od Statystyki → Dzień (kalendarzowo).
- Zmiana modelu danych albo kluczy `localStorage`.

## Ograniczenia
Wszystko w `app/index.html`, bez zależności. Nie ruszać `const DEMO = false;` ani `const APP_VERSION = 'dev';`. Dostęp do danych tylko przez `store`.

## Podejścia
Wspólne: czysta funkcja w `<stats-core>` zwracająca odcinki dnia (kategoria, początek i koniec jako ułamek doby), przycięte do doby i do „teraz”, posortowane po `startTs`; testy w `tests/stats.test.mjs`. Sumy dnia z istniejącego `sumByCat(entries, początekDnia, koniecDnia, now)`. Trwająca sesja wchodzi do obu jako dodatkowy wpis `{category, startTs: startedAt, durationSec: upłynęło}`. Odcinki to elementy pozycjonowane w procentach (`left`, `width`).

1. **Rysowanie całości co tyknięcie** *(wybrane)*: pasek rysowany w `renderCategories`, które ticker już woła z `keepOrder`. Najmniej kodu, nic nowego w tickerze.
2. Ticker zmienia tylko tekst aktywnego kafelka, sumę i szerokość aktywnego odcinka: teraz wykonalne (nie ma procentów) i pozwoliłoby usunąć `gridOrder`, ale wymaga osobnej ścieżki aktualizacji. Osobna zmiana, jeśli przebudowa siatki okaże się problemem.

Odrzucone: SVG albo canvas (więcej kodu niż kilka `<span>`); gradient CSS (brak minimalnej szerokości i nakładania).

## Moje decyzje (do sprawdzenia)
- Data zostaje w nagłówku jak dziś (jest wspólny dla wszystkich zakładek). W makiecie była w wierszu nad paskiem; w aplikacji ten wiersz to „Dziś” po lewej i suma po prawej.
- W dniu zmiany czasu (23 h albo 25 h) pozycje liczone względem rzeczywistej długości doby; podpisy osi bez zmian.

## Dla wykonawcy
- Nazwa i dokładny kształt wyniku funkcji odcinków; struktura HTML/CSS paska.
- Usunąć nieużywane po zmianie style i kod (`progress-track`, `progress-fill`, stan `collapsed` karty stopera, `todayTotalBadge`).
- Po zmianie odświeżyć zrzuty w `site/img/` (`1-licznik`, `2-stoper`, `6-ciemny`).
