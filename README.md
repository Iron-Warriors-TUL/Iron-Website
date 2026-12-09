<div align="center">

<img src="public/images/logo-iron-warriors-svg.svg" alt="Iron Warriors Logo" width="160"/>

### Rekordziści Polski w jeździe na kropelkę benzyny

[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-C5F74F?style=flat-square&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![better-auth](https://img.shields.io/badge/better--auth-2FA-111111?style=flat-square)](https://www.better-auth.com/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)
[![License: GPL-2.0](https://img.shields.io/badge/License-GPL--2.0--or--later-blue?style=flat-square)](LICENSE)

**Iron Warriors** to studenckie koło naukowe Politechniki Łódzkiej, które buduje superoszczędne bolidy Eco Arrow (Rekord Polski: 837 km/l benzyny i 2267 km/l w kategorii elektrycznej). To repozytorium zawiera nową stronę zespołu razem z własnym panelem CMS, w którym da się edytować całą treść witryny.

[Strona zespołu](https://ironwarriors.p.lodz.pl) · [Instrukcja uruchomienia](SETUP.md) · [Utrzymanie](MAINTENANCE.md)

</div>

## Co się zmieniło względem `main`

Ta sekcja jest dla administratora: opisuje wszystkie zmiany z tej gałęzi w porównaniu z `main` (29 commitów, ok. 170 plików). Szczegóły techniczne optymalizacji są w [optimalizations.md](optimalizations.md).

### ⚠️ Najważniejsze przy wdrożeniu

- **Panel jest teraz pod `/admin`** (logowanie: `/admin/login`). Stary adres `/iw-panel-7k2q` przestał działać, a `/login` przekierowuje na `/admin/login`. Zaktualizuj zakładki.
- **Nowe migracje bazy `010`–`017`** (folder `db/`). Uruchamiają się same przy `docker compose up`; lokalnie: `corepack pnpm db:migrate`. Poprawiają treść zapisaną już w CMS (logotypy, linki, tła, statystyki), więc nie trzeba niczego przeklikiwać ręcznie.
- **Nowe zmienne w `.env`** (wszystkie opcjonalne, opis w `.env.example`):
  - `SSO_MICROSOFT_TENANT_ID`, `SSO_MICROSOFT_CLIENT_ID`, `SSO_MICROSOFT_CLIENT_SECRET` – logowanie kontem Microsoft; puste = tylko e-mail i hasło,
  - `SSO_ALLOWED_EMAIL_DOMAINS`, `SSO_ADMIN_ROLES`, `SSO_EDITOR_ROLES` – domeny i mapowanie ról (domyślnie `ironwarriors.eu`, `admin`/`cms.admin`, `editor`/`cms.editor`),
  - `DEEPL_API_KEY` albo `AZURE_TRANSLATOR_KEY` + `AZURE_TRANSLATOR_REGION` – automatyczne tłumaczenie na EN/DE,
  - `IW_SKIP_STARTUP_TRANSLATIONS=1` – wyłącza tłumaczenie przy starcie serwera,
  - `YTDLP_PATH`, `FFMPEG_PATH`, `VIDEO_POSTERS=off` – postery filmów (w obrazie Dockera wszystko jest już zainstalowane).
- **Nowy wolumen cache Next.js `iw-app-cache` w `docker-compose.yml`.** Przechowuje zoptymalizowane zdjęcia, postery filmów i wygenerowane strony między restartami. Nie usuwaj go przy aktualizacjach (`docker compose down` bez `-v`).
- **Build w Dockerze nie potrzebuje już bazy.** Strony generują się przy pierwszym wejściu, a potem są serwowane z cache.
- **Opcjonalnie: panel tylko przez VPN.** Gotowy fragment konfiguracji nginx jest w `deploy/nginx-panel-vpn.conf` (trzeba wpisać adres sieci VPN w miejscu `TODO`). Z internetu `/admin`, `/login` i `/api/auth` zwracają wtedy 404.

### 🚀 Wydajność

- Strony publiczne są statyczne (ISR): gotowy HTML i dane z bazy trafiają do cache, więc zwykłe wejście na stronę nie robi żadnych zapytań do bazy (wcześniej 5–13).
- Cache odświeża się sam co 5 minut, a po każdym zapisie w panelu od razu (`lib/cms-cache.ts`).
- Pomiar strony głównej przy pierwszym wejściu: telefon 1,56 MB → 0,66 MB i LCP 1,9 s → 0,9 s; komputer 1,69 MB → 1,0 MB i LCP 2,9 s → 0,7 s.
- Wszystkie zdjęcia, także te z CMS, przechodzą przez optymalizator `next/image`: format WebP, jakość 85, rozmiary do 3072 px dopasowane do ekranu, cache 30 dni.
- Zdjęcia w `public/images` są w oryginalnej jakości (wcześniejsze przekodowanie do q82 cofnięte, bo zdjęcia były widocznie przekompresowane). Odwiedzający i tak dostają lżejsze warianty WebP.
- Zdjęcia wgrywane w panelu są automatycznie zmniejszane do maks. 3072 px.
- Karuzela ładuje tylko bieżący slajd i sąsiednie; priorytet ładowania ma tylko pierwszy blok strony.
- Filmy YouTube:
  - osadzane z `youtube-nocookie.com` (bez ciasteczek śledzących),
  - filmy w tle ładują się dopiero po wczytaniu strony, film w sekcji „Dołącz do nas!” dopiero przy zbliżeniu do niej,
  - zanim film ruszy, widać jego pierwszą klatkę, którą serwer sam wycina (yt-dlp + ffmpeg, z uwzględnieniem sekundy startu z CMS); działa też dla filmów dodanych później w panelu,
  - przy trybie oszczędzania danych zostaje sam obraz.
- Font Exo serwowany razem ze stroną przez `next/font` (`lib/fonts.ts`), bez osobnego zapytania do Google Fonts.

### 🔒 Bezpieczeństwo

- Logowanie do panelu kontem Microsoft (Entra ID, OAuth2/OIDC) – gotowe, wystarczy uzupełnić `.env`:
  - rola w panelu (administrator/edytor) pochodzi z ról aplikacji nadanych w Entra ID i jest odświeżana przy każdym logowaniu,
  - konto bez pasującej roli albo spoza dozwolonej domeny nie wejdzie,
  - logowanie e-mailem i hasłem (z 2FA) zostaje jako zapasowe,
  - Redirect URI do wpisania w Entra ID: `<BETTER_AUTH_URL>/api/auth/callback/microsoft-entra-id`; instrukcja w [MAINTENANCE.md](MAINTENANCE.md).
- Polityka CSP rozdzielona (`lib/csp.ts`, `proxy.ts`): strona publiczna ma stałą politykę (warunek statycznych stron z cache), panel dalej dostaje nonce przy każdym żądaniu. Kompromis opisany w `AGENTS.md`.
- `yt-dlp` w obrazie Dockera ma przypiętą wersję i sprawdzaną sumę SHA-256.
- `ffmpeg` przy wycinaniu klatek może łączyć się tylko przez https.
- Optymalizator zdjęć przyjmuje tylko lokalne foldery ze zdjęciami i trasy mediów.
- Usunięty link do `nordynski-rent.pl` – domena serwuje teraz stronę kasyna online. Kafelek partnera został, ale bez linku.

### 🌍 Wersje językowe EN i DE

- Strona działa po angielsku (`/en/...`) i niemiecku (`/de/...`). Polska wersja zostaje pod dotychczasowymi adresami bez prefiksu; `/pl/...` przekierowuje na adres bez prefiksu. Wszystkie stare maski adresów (`zespol-*`, `partnerzy-*`, `projekty-*`) działają w każdym języku.
- Przełącznik języka w nagłówku: przycisk z globusem i kodem języka, po kliknięciu lista z flagami. Na telefonie jest obok przycisku menu.
- Treść z CMS tłumaczona akapit po akapicie i trzymana w nowej tabeli tłumaczeń. Adresy, zdjęcia, identyfikatory i nazwy własne nie są tłumaczone; brakujące tłumaczenie = tekst po polsku.
- Przy każdym starcie serwer tłumaczy (DeepL, najdokładniejszy model, formalny niemiecki) tylko teksty, które nie mają jeszcze tłumaczenia. Istniejących, także poprawionych ręcznie, nie nadpisuje.
- Stały słownik DeepL: „bolid” to zawsze *vehicle* / *Fahrzeug*; etykiety różniące się tylko liczbami (np. „Zespół 2025/2026” i „Zespół 2023/2024”) mają jedno spójne tłumaczenie.
- Nowa strona w panelu **Tłumaczenia** (`/admin/tlumaczenia`):
  - ręczna poprawka dowolnego tłumaczenia (automat jej nie nadpisze), reset do automatu, „przetłumacz teraz”,
  - licznik brakujących tłumaczeń (baner i plakietka w menu),
  - przegląd propozycji DeepL dla nowych tekstów w edytowalnych polach: zapisz jedną, zaakceptuj wszystkie albo pomiń.
- Zapis w panelu nie tłumaczy już niczego w tle – nowe teksty czekają na przegląd w „Tłumaczeniach”.
- Znaczniki `hreflang` w stronach i w `sitemap.xml`, osobna strona 404 dla nieznanych adresów.
- Bez klucza DeepL/Azure strona działa normalnie, a tłumaczenia można wpisać ręcznie.

### 🎨 Strona – poprawki z listy uwag

**Ogólne**
- Szerszy nagłówek, więcej miejsca między logo a menu (mieści się jeszcze jedna pozycja).
- Kursor „rączki” na wszystkich klikalnych elementach, lupa (zoom-in) na zdjęciach w galeriach.
- Galeria ze zdjęciami otwiera się w lightboxie: strzałki, Esc, licznik zdjęć.
- Animacja pojawiania się treści przy przewijaniu zrobiona w CSS; naprawiony błąd, przez który tekst „O nas” na stronie głównej bywał niewidoczny.
- Strony otwarte z kotwicą (`#...`) przewijają się do niej po załadowaniu.
- Wyłączony wskaźnik deweloperski Next.js.

**Strona główna**
- „Nasze rekordy”: zostały tylko dwa rekordy, wyśrodkowane; usunięte liczniki członków zespołu i bolidów (migracja `017` usuwa je też z treści zapisanej w panelu).
- Kolumny rekordów dopasowane do treści, żeby długie wyniki się mieściły; jeden nagłówek „Nasze rekordy”.

**Bolidy**
- Lista bolidów: nazwa pojawia się raz (zamiast trzy razy), zdjęcie na przemian z lewej i prawej strony na komputerze, jak na starej stronie.
- Zdjęcie główne bolidu przylega bezpośrednio do nagłówka strony.
- „Najlepszy wynik” wyświetlany w linii nagłówka „Osiągnięcia”, po prawej.
- Zawody na Silesia Ring w 2025 i 2026 przemianowane na „Shell Eco-marathon Europe & Africa”.
- Cienka ramka wokół flag, żeby polska flaga nie zlewała się z tłem.

**Zespół**
- Jedno tło na dział: wiersze bez tytułu należą do działu powyżej i dzielą jego tło.
- Liderzy mają tło ze zdjęciem całego zespołu, działy z sezonu 2022–2023 dostały brakujące tła.
- Naprawione tło Działu Mechanicznego (plik był ucięty i na dole sekcji był biały pas); nowa nazwa pliku `dzial-mechaniczny-tlo.jpg`, żeby nie wyświetlała się stara kopia z cache (migracja `015`).
- Mniej pustego miejsca nad nagłówkiem „ZESPÓŁ”.
- Ekran ładowania nie pojawia się przy skokach do działów (`#dzial`) na tej samej stronie.

**Projekty**
- Nowe logotypy bez białego tła: SKNTI z ciemnym tekstem (biały był niewidoczny), Samorząd Studencki, Łódź Akademicka / Centrum OPUS (migracja `010`).
- Strony kategorii projektów mają przyklejoną, klikalną oś lat: kolumna obok listy na komputerze, pasek pod nagłówkiem na telefonie; bieżący rok podświetla się przy przewijaniu.

**Partnerzy**
- Kafelki z logo lekko unoszą się przy najechaniu i przy fokusie z klawiatury.
- Tło strony ostre (zdjęcie 2560 px zamiast 1024 px) i nie rozciąga się na całą długą sekcję.
- Usunięty pusty pas 120 px nad CTA (razem z jego polem w CMS).
- Poprawione logotypy: Fundacja PŁ w wersji poziomej, ministerstwo w 1024 px, Młodzi w Łodzi i OiZ PŁ w lepszej jakości (migracja `011`).
- igus, Strefa Drukarek i Tor Łódź miały logotypy innych partnerów – teraz mają własne (migracja `012`).

**Zostań partnerem / Kontakt**
- Broszura sponsorska przeniesiona z WordPressa do repozytorium (`public/docs/oferta-sponsorska-iron-warriors.pdf`).
- Na stronie „Zostań partnerem” broszura wyświetla się jako strony w kolejności czytania (okładka pierwsza), z przewijaniem i powiększaniem; PDF dalej można pobrać (migracja `013`).
- Przycisk oferty na stronie „Kontakt” prowadzi do podglądu broszury (`/zostan-partnerem#oferta-sponsorska`) zamiast do PDF-a; link dalej można zmienić w bloku (migracja `016`).

### 🛠️ Panel CMS

- Adres `/admin` (zob. wyżej) i nowa strona **Tłumaczenia**.
- Edytor bolidu: usunięte osobne pole „Najlepszy wynik”, które dla bolidów z blokami nic nie zmieniało. Wynik ustawia się w bloku „Osiągnięcia”, a kolumna w bazie uzupełnia się z niego przy zapisie.
- Po każdym zapisie strona publiczna odświeża się od razu.

### 🐛 Naprawione błędy

- 404 na wszystkich podstronach dynamicznych (bolidy, zespoły, partnerzy, projekty, blog, strony własne) w buildzie produkcyjnym, we wszystkich językach.
- Błąd hydratacji na stronie głównej (animacja zmieniała HTML przed załadowaniem Reacta).
- Niewidoczny tekst „O nas” na stronie głównej.
- Ucięte tło Działu Mechanicznego.

### 📄 Dokumentacja i testy

- Zaktualizowane `SETUP.md`, `MAINTENANCE.md` (SSO, VPN, wolumen cache), `KONTA-I-ROLE.md`, `DEPLOY-RENDER.md`, `AGENTS.md`; nowy `optimalizations.md` z pomiarami.
- Nowe testy: `tests/csp.test.ts`, `tests/sso.test.ts`, `tests/i18n.test.ts`, `tests/i18n-consistency.test.ts`.

---

## Szybki start

Lokalne środowisko pełnoprawne: PostgreSQL w Dockerze, better-auth i panel CMS do edycji całej strony.

> 👉 **Kompletna instrukcja uruchomienia na nowym komputerze: [SETUP.md](SETUP.md).** Wdrożenie i utrzymanie na serwerze (Docker, HTTPS, kopie zapasowe, aktualizacje): [MAINTENANCE.md](MAINTENANCE.md).

Krótka wersja (zakładając, że kontener `iw-postgres` już istnieje):

| Krok | Komenda / działanie |
|---|---|
| **1. Docker** | Upewnij się, że **Docker Desktop jest uruchomiony** |
| **2. Baza** | `corepack pnpm db:up` (port `55432`) |
| **3. Schemat i dane** | `corepack pnpm db:migrate && corepack pnpm db:seed` |
| **4. Aplikacja** | `corepack pnpm dev` → http://localhost:3000 |

> **Błąd `ECONNREFUSED ...:55432`** oznacza, że Docker Desktop nie działa albo kontener bazy zniknął.

---

## Uruchomienie całego środowiska w Dockerze

```bash
docker compose up --build
```

| Usługa | Adres |
|---|---|
| **Aplikacja** | http://localhost:3000 |
| **PostgreSQL** | port `55432` |

Docker Compose sam utworzy bazę, zastosuje migracje i dane startowe. Kolejne restarty nie nadpisują treści dodanej w panelu (`scripts/seed-if-empty.mjs`).

Zatrzymanie i usunięcie kontenerów:

```bash
docker compose down        # zachowuje wolumeny z bazą i uploadami
```

> **Uwaga:** nie używaj `docker compose down -v`, bo usuwa całą treść i zdjęcia.

---

## Panel administratora

| | |
|---|---|
| **Adres** | http://localhost:3000/admin/login |
| **Pierwsze konto** | `ADMIN_EMAIL`, `ADMIN_PASSWORD` (min. 12 znaków) i opcjonalnie `ADMIN_NAME` z pliku `.env` obok `docker-compose.yml` (nie `.env.local`) |
| **Bootstrap** | Idempotentny, więc po pierwszym uruchomieniu możesz usunąć `ADMIN_PASSWORD` z `.env`. Konto zostanie w bazie |
| **Rejestracja** | Zablokowana w przeglądarce |
| **Kolejne konta** | Najwygodniej w panelu: **Administracja → Konta i role**. Role, reset haseł i 2FA opisuje [KONTA-I-ROLE.md](KONTA-I-ROLE.md) |

CLI pozostaje do bootstrapu i automatyzacji:

```bash
docker compose exec -T app node scripts/create-account.mjs \
  --email jan@example.com --name "Jan Kowalski" --role editor --password-stdin
```

---

## Panel CMS: edycja całej strony

| Sekcja | Co robi |
|---|---|
| **Treść strony** | 17 obszarów (strona główna, nagłówek, stopka, CTA, bolidy, rekrutacja, kontakt, zostań partnerem, ustawienia itd.). Wybierasz obszar, potem wpis, i dostajesz formularz z etykietami i jednym przyciskiem „Zapisz treść”. Każdy wpis można przywrócić do wartości domyślnych, a w obszarach wielowpisowych jest „Dodaj i edytuj”. |
| **Nawigacja (navbar)** | Etykiety, linki, rodzic, kolejność i przycisk CTA. Zmiany pojawiają się na wszystkich stronach. |
| **Osoby** | Biblioteka 121 kart (imię, zdjęcie, portret). Zmiana osoby aktualizuje ją we wszystkich składach, bez edytowania każdego roku osobno. |
| **Konta i role** | Administrator dodaje i usuwa konta, zmienia role oraz resetuje hasła i 2FA. Zasady i zabezpieczenia: [KONTA-I-ROLE.md](KONTA-I-ROLE.md). |

### Elementy powtarzalne

Są zdefiniowane raz, a pozostałe miejsca tylko się do nich odwołują:

| Źródło | Gdzie jest używane |
|---|---|
| **Osoby** | `Zespoły – sekcje` (64 sekcje, 221 odwołań) i `Zespoły – roczniki` |
| **Katalog partnerów** (42 karty) | `Partnerzy – grupy` i `Partnerzy – roczniki` |
| **Ustawienia strony** | Link do oferty sponsorskiej (`sponsorPdf`) na `Kontakt` i `Zostań partnerem` |

> **Treść z fallbackiem.** Domyślne treści żyją w `lib/content-registry.ts`. Baza nie musi być seedowana treścią: brak wpisu w `site_content` oznacza automatyczny fallback do wersji 1:1 z oryginalnej strony. Zmiana zapisuje tylko nadpisany wpis.

---

## Strony publiczne

Nawigacja i treści odwzorowują `https://ironwarriors.p.lodz.pl`:

| Adres | Co zawiera |
|---|---|
| `/` | Strona główna: hero, „O nas”, „O nas w liczbach” / „Nasze Rekordy”, „Nasze bolidy”, CTA |
| `/bolidy`, `/bolidy/[slug]` | 4 bolidy z pełnymi specyfikacjami i galeriami |
| `/zespol-2025-2026` … `/zespol-2022-2023` | Składy zespołów z czterech sezonów |
| `/projekty`, `/projekty-mnisw`, `/projekty-rada-kol`, `/projekty-fundacja-pl`, `/projekty-miasto-lodz` | 25 projektów w 4 kategoriach |
| `/partnerzy-2026` … `/partnerzy-2023` | Logo partnerów wg roku |
| `/kontakt` | Dane kontaktowe, zdjęcie i tekst oferty sponsorskiej, edytowalne w „Treść strony → Kontakt” |
| `/dolacz-do-nas`, `/zostan-partnerem`, `/blog` | Rekrutacja, oferta dla partnerów, blog |
| `/en/...`, `/de/...` | Te same strony po angielsku i niemiecku (tłumaczenia w panelu: **Tłumaczenia**) |

> **Adresy URL są identyczne jak w źródle.** Adresy z myślnikiem (`zespol-*`, `partnerzy-*`, `projekty-*`) to maski z `next.config.mjs` prowadzące do tras `zespol/[year]`, `partnerzy/[year]` i `projekty/[slug]`.

Zdjęcia pobrane z oryginalnej strony znajdują się w `public/images/`. Źródło nie publikuje wpisów bloga, ale `/blog` i dwa przykładowe wpisy zostały zachowane, aby CMS był w pełni funkcjonalny.

---

## Uploady

| Tryb | Gdzie trafiają pliki | Jak są serwowane |
|---|---|---|
| **Bez `BLOB_READ_WRITE_TOKEN`** (lokalnie) | `public/uploads/` | Dynamicznie pod `/api/uploads/...` |
| **Z tokenem Vercel Blob** (produkcja) | Prywatny bucket | Przez `/api/media` |

---

## Kontrola jakości

```bash
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test
corepack pnpm build
```

> Strony publiczne są statyczne (ISR): gotowy HTML i dane z bazy trafiają do cache Next.js (`lib/cms-cache.ts`). Panel CMS unieważnia go po każdym zapisie, a dodatkowo odświeża się on sam co 5 minut. CSP strony publicznej jest stała (bez nonce), panel dostaje nonce per żądanie (`lib/csp.ts`, `proxy.ts`). Build w Dockerze nie łączy się z bazą: strony powstają przy pierwszym żądaniu (`scripts/drop-build-prerender.mjs`).

---

## Dokumentacja

| Dokument | Zawartość |
|---|---|
| [SETUP.md](SETUP.md) | Kompletna instrukcja uruchomienia na nowym komputerze |
| [MAINTENANCE.md](MAINTENANCE.md) | Wdrożenie i utrzymanie na serwerze: Docker, HTTPS, kopie zapasowe, aktualizacje |
| [KONTA-I-ROLE.md](KONTA-I-ROLE.md) | Konta, role, reset haseł i 2FA w panelu |

---

<div align="center">

Zbudowane przez **Iron Warriors**, Politechnika Łódzka

[Strona zespołu](https://ironwarriors.p.lodz.pl) · Licencja [GPL-2.0-or-later](LICENSE)

</div>
