# ⏱️ Mój Czas

Prosta aplikacja na Androida do mierzenia, na co idzie Twój czas. Jedno dotknięcie uruchamia stoper, a statystyki pokazują dzień i tydzień w pigułce.

**[Strona i demo do przeklikania](https://michkam89.github.io/my-time/)**: demo nic nie zapisuje, a odświeżenie przywraca przykładowe dane.

## Funkcje
- Stoper na żywo dla 5 kategorii: Dziecko, Budowa, Domowe sprawy, Praca, Inne
- Pauza, wznowienie i notatka do sesji
- Statystyki: dzień, tydzień, miesiąc, rok (kalendarzowo lub kroczący), wykres kołowy, rozkład godzinowy i słupkowy, filtr z legendy
- Historia: edycja i usuwanie po dotknięciu wpisu, ręczne dodawanie
- Menu ⋯: kategorie, motyw (systemowy/jasny/ciemny), kopia zapasowa JSON (eksport i import)
- Dane tylko na telefonie (`localStorage`)
- Działa offline

## Walkthrough

| 1. Licznik | 2. Stoper | 3. Statystyki |
|---|---|---|
| ![](site/img/1-licznik.png) | ![](site/img/2-stoper.png) | ![](site/img/3-statystyki.png) |
| Dotknij kategorię, żeby zacząć; obok widać „Dzisiaj: …”. | Dotknij kategorię, żeby zacząć. Dotknięcie innej zapisuje bieżącą sesję. | Dzień / Tydzień / Miesiąc / Rok, ‹ › okresy, filtr z legendy. |

| 4. Historia | 5. Ręczny wpis | 6. Tryb ciemny |
|---|---|---|
| ![](site/img/4-historia.png) | ![](site/img/5-reczny-wpis.png) | ![](site/img/6-ciemny.png) |
| Sesje po dniach; dotknij wpis, żeby edytować lub usunąć. | Dopisz zapomnianą aktywność. | Menu ⋯: motyw, eksport i import JSON. |

## Instalacja
**[⬇️ Pobierz najnowszą wersję (APK)](https://github.com/michkam89/my-time/releases/latest/download/MojCzas.apk)** · [wszystkie wersje](https://github.com/michkam89/my-time/releases)

Proof of concept: każdy push na `main` publikuje nowe wydanie `v<seria>.<numer>`. Aktualizację instaluj na poprzednią wersję, bez odinstalowywania, inaczej stracisz historię. Szczegóły w [INSTRUKCJA_INSTALACJI.md](INSTRUKCJA_INSTALACJI.md).

## Struktura
- `app/`: aplikacja (jeden plik `index.html` + PWA), z której Capacitor buduje APK
- `site/`: strona GitHub Pages. Workflow `pages.yml` dokłada do niej kopię `app/` jako `/demo` w trybie bez zapisu (`DEMO = true`)
- `.github/workflows/`: `build-apk.yml` (APK → GitHub Release) i `pages.yml` (deploy strony)
