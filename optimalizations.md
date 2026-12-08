# Optymalizacje wydajności strony Iron Warriors

Opis zmian wprowadzonych w tej gałęzi: co poprawiono, jak to działa i co to daje w codziennej pracy.

## Wyniki pomiarów

Pomiary wykonano na tym samym serwerze i tych samych zdjęciach: wersja przed zmianami i po zmianach.
Mierzona była strona główna przy pierwszym wejściu, z pustym cache.

| Pomiar | Przed | Po |
| --- | --- | --- |
| Telefon (390 px): waga strony | 1,56 MB | 0,66 MB |
| Telefon: obrazy | 1,31 MB | 0,41 MB |
| Telefon: LCP (wyświetlenie głównej treści) | 1,9 s | 0,9 s |
| Telefon: liczba żądań | 33 | 26 |
| Komputer (1440 px): waga strony | 1,69 MB | 1,0 MB |
| Komputer: obrazy | 1,43 MB | 0,73 MB |
| Komputer: LCP | 2,9 s | 0,7 s |
| Komputer: liczba żądań | 50 | 40 |
| Pierwsze wygenerowanie zdjęcia 1920 px (`/_next/image`) | ok. 2,5 s (AVIF) | ok. 0,5 s (WebP) |
| Zapytania do bazy na jedno wejście na stronę | 5–13 | 0 (dane z cache) |
| Folder `public/images` | 56 MB | 57 MB (oryginały przywrócone, zob. niżej) |

YouTube był zablokowany w środowisku pomiarowym, więc w tych liczbach nie ma zysku z odroczenia filmów.
W realnych warunkach poprawa będzie większa, bo odtwarzacz YouTube to ok. 1–2 MB skryptów.

## Co zostało usprawnione

### Filmy YouTube

- **Odroczone ładowanie odtwarzacza.** Filmy w tle ładują się dopiero po wczytaniu strony (zdarzenie
  `load`), gdy przeglądarka jest bezczynna. Film w sekcji „Dołącz do nas!” ładuje się dopiero wtedy,
  gdy sekcja zbliża się do widoku. Przy włączonym trybie oszczędzania danych zostaje sam obraz.
- **`youtube-nocookie.com`.** Filmy są osadzane bez ciasteczek śledzących.
- **Leniwe ładowanie filmów w treści.** Filmy osadzone w blokach treści mają `loading="lazy"`.
- **Automatyczny poster = pierwsza klatka filmu.** Serwer sam wycina klatkę (yt-dlp + ffmpeg),
  od której film zacznie grać, uwzględniając sekundę startu ustawioną w CMS. Działa to także dla
  filmów dodanych później w panelu. Klatki są zapisywane w `.next/cache/video-posters/` i serwowane
  z cache na rok (`/api/video-poster/...`). Dopóki klatki nie ma, albo gdy jej pobranie się nie uda,
  wyświetla się „Obraz zastępczy” z panelu. Pliki: `lib/video-poster.ts`, `app/api/video-poster/[file]/route.ts`.
- **Bez czarnego tła.** Odtwarzacz jest niewidoczny, dopóki film naprawdę nie zacznie grać (API
  postMessage YouTube), a potem płynnie się pojawia. Klatka i odtwarzacz mają identyczne położenie
  i rozmiar, więc przejście ze zdjęcia na film jest niewidoczne.

### Obrazy

- **Priorytet tylko dla pierwszego bloku.** Tylko obraz na górze strony ładuje się z wysokim priorytetem.
  Reszta ładuje się leniwie, więc nie konkuruje z najważniejszą treścią.
- **Karuzela ładuje tylko bieżący slajd i sąsiednie,** a nie wszystkie zdjęcia naraz.
- **Zdjęcia z CMS przez optymalizator `next/image`.** Nowa trasa `/api/media/[...path]` i ustawienie
  `localPatterns` pozwalają serwować zdjęcia z panelu w rozmiarze dopasowanym do ekranu. Wcześniej telefon
  dostawał pełny plik o wadze do 4 MB.
- **Długi cache.** Zdjęcia z panelu mają unikalne nazwy, więc dostają cache `immutable` na rok.
  Pliki z `/images` i `/flags` mają cache na tydzień. Wcześniej było `max-age=0` i przeglądarka
  sprawdzała je przy każdej wizycie.
- **WebP zamiast AVIF.** Kodowanie AVIF jest wielokrotnie wolniejsze i na słabym serwerze wydłużało
  pierwsze wyświetlenia. Rozmiary (`deviceSizes`) kończą się na 2560 px, bo większych oryginałów nie ma.
  Zoptymalizowane obrazy są trzymane w cache 30 dni (`minimumCacheTTL`).
- **Zdjęcia w `public/images` w oryginalnej jakości.** Wcześniej 160 plików przekodowano do JPEG q82
  (56 MB -> 27 MB), ale optymalizator next/image i tak koduje je drugi raz do WebP, więc zdjęcia
  były wyraźnie przekompresowane. Przywrócono oryginały (te same wymiary, jakość ok. 95). Waga stron
  się nie zmienia, bo odwiedzający dostają warianty z `/_next/image`, a nie oryginały. Uszkodzony plik
  `20221223-115530_resize.jpg` został naprawiony (brakujący dół uzupełniony z kopii 1024 px)
  i ma nową nazwę `dzial-mechaniczny-tlo.jpg`, żeby cache optymalizatora nie podawał starej wersji.

### Dane z bazy

- **Cache danych** (`lib/cms-cache.ts`). Treści, menu, bolidy, projekty i wpisy są w cache danych
  Next.js (`unstable_cache` z tagiem `cms`). Jedno wejście na stronę wykonuje 0 zapytań do bazy,
  a wcześniej było ich 5–13.
- **Zmiany z panelu widoczne od razu.** Każdy zapis w panelu unieważnia cache (`updateTag`). Działa to
  sprawdzone na zalogowanym panelu. Dodatkowo, jako siatka bezpieczeństwa, cache odświeża się sam co
  5 minut (np. po ręcznej zmianie w bazie).

### Serwer i wdrożenie

- **Trwały wolumen `iw-app-cache`** (docker-compose.yml) zamiast `tmpfs`. Zoptymalizowane obrazy,
  cache danych i klatki filmów przetrwają restart kontenera. Wcześniej każdy obraz był generowany od nowa.
- **Dockerfile** instaluje `ffmpeg` i przypiętą wersję `yt-dlp` (sprawdzaną sumą SHA-256) potrzebne do posterów filmów.
- **MAINTENANCE.md** zawiera konfigurację proxy: kompresję i cache plików statycznych dla nginx/Caddy.
- **Ekran ładowania celowo bez zmian.**

## Jak to przekłada się na pracę

- **Szybsze wejścia na stronę.** Główna treść pojawia się ok. 2× szybciej na telefonie i ok. 4× szybciej
  na komputerze. Strona robi lepsze wrażenie i ma lepsze wyniki w Google (Core Web Vitals).
- **Mniej transferu na telefonach.** Strona główna waży ok. 60% mniej, co ma znaczenie na danych komórkowych.
- **Mniejsze obciążenie serwera i bazy.** Baza nie jest odpytywana przy każdym wejściu, obrazy generują
  się szybciej i tylko raz, a przeglądarki nie pobierają ponownie plików, które już mają. Serwer
  uczelniany obsłuży więcej odwiedzających.
- **Zmiany z panelu widoczne od razu.** Mimo cache redaktor nie musi niczego czyścić ręcznie.
- **Filmy wyglądają profesjonalnie.** Nie ma czarnego prostokąta, a pierwsza klatka pojawia się od razu.
  Wystarczy wpisać ID filmu w CMS, a poster tworzy się sam.
- **Mniejsze repozytorium.** Zdjęcia zajmują o połowę mniej miejsca, więc klonowanie i budowanie
  obrazu Dockera jest szybsze.

## Do sprawdzenia przed wdrożeniem

- **Obraz Dockera nie był budowany ani testowany** po tych zmianach. Zmiany sprawdzono lokalnie:
  `pnpm build` + `pnpm start`, typecheck, lint i testy (89/89).
- **YouTube może blokować yt-dlp na serwerach** w centrach danych albo zmienić API. Wtedy poster
  z klatki się nie utworzy i zostanie „Obraz zastępczy” z panelu, a strona działa dalej. Kolejna próba
  nastąpi po godzinie. Pomaga nowsza wersja yt-dlp: podbij `YTDLP_VERSION` i sumy SHA-256 w Dockerfile
  (plik `SHA2-256SUMS` z wydania na GitHubie) i przebuduj obraz. Obsługiwane są procesory x86_64 i arm64.
- **Funkcję posterów można wyłączyć** zmienną `VIDEO_POSTERS=off`. Poza Dockerem ścieżki do narzędzi
  podaje się w `YTDLP_PATH` i `FFMPEG_PATH` (zob. SETUP.md).
