# Utrzymanie strony na serwerze uczelnianym (Docker)

Docelowo strona działa jako `docker compose` (aplikacja + PostgreSQL) na serwerze uczelni.
Poniżej minimum, które warto ustawić raz i potem tylko pilnować.

## 1. Pierwsze uruchomienie

1. Na serwerze: `git clone` repozytorium do np. `/srv/iron-warriors`.
2. Utwórz plik `.env` obok `docker-compose.yml` (nie commituj go):

   ```env
   POSTGRES_PASSWORD=<openssl rand -hex 24>
   BETTER_AUTH_SECRET=<openssl rand -base64 48>
   BETTER_AUTH_URL=https://ironwarriors.p.lodz.pl   # dokładny publiczny adres strony
   ADMIN_EMAIL=...
   ADMIN_PASSWORD=<min. 12 znaków, tylko na pierwsze uruchomienie>
   ```

   W produkcji aplikacja **nie wystartuje** z pustym, domyślnym lub krótszym niż 32 znaki sekretem.
   Docker czyta wyłącznie `.env` obok `docker-compose.yml`; `.env.local` służy tylko do pracy lokalnej.
3. `docker compose up -d --build`. Migracje i seed (tylko pustej bazy) uruchamiają się same,
   a potem idempotentny bootstrap admina z `ADMIN_*`.
4. Sprawdź, czy admin powstał: `docker compose logs app | grep accounts`. Po pierwszym logowaniu
   włącz 2FA i usuń `ADMIN_PASSWORD` (a najlepiej całe `ADMIN_*`) z `.env` — konto zostaje w bazie,
   a kolejne starty pominą bootstrap.

Kolejne konta dodawaj w panelu (**Administracja → Konta i role**). Opis ról, resetu haseł
i 2FA znajduje się w [KONTA-I-ROLE.md](KONTA-I-ROLE.md). Rejestracja w przeglądarce jest
wyłączona, a CLI służy do bootstrapu, automatyzacji i odzyskiwania dostępu:

```bash
docker compose exec -T app node scripts/create-account.mjs \
  --email jan@example.com --name "Jan Kowalski" --role editor --password-stdin
```

Reset hasła istniejącego konta: dodaj `--update-password`. Podgląd wszystkich opcji:
`docker compose exec app node scripts/create-account.mjs --help`.

> Nie używaj `docker compose down -v` — usuwa wolumeny z bazą i zdjęciami. Zwykłe
> `docker compose down` oraz przebudowa obrazu zachowują treść dodaną w panelu.

## 2. HTTPS i reverse proxy

Aplikacja słucha tylko na `127.0.0.1:3000`. Z internetu ruch musi iść przez proxy z HTTPS.
Jeśli uczelnia nie daje własnego proxy, najprościej Caddy (sam pobiera certyfikat Let's Encrypt):

```caddyfile
# /etc/caddy/Caddyfile
ironwarriors.p.lodz.pl {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000
}
```

Ważne dla limitu logowania: proxy musi **nadpisywać** `X-Forwarded-For` adresem klienta.
Caddy robi to domyślnie. W nginx ustaw `proxy_set_header X-Forwarded-For $remote_addr;`
albo zostaw `$proxy_add_x_forwarded_for` i dodaj do `.env` `TRUSTED_PROXIES=<adres proxy>`.
Port 3000 nie może być otwarty na zewnątrz (firewall/`ufw`), bo wtedy nagłówek da się podrobić.

Wydajność: `encode zstd gzip` kompresuje HTML, CSS i JS. Nagłówki cache ustawia sama aplikacja
(`/_next/static` na rok, `/images` na tydzień, zdjęcia z panelu na rok, bo mają unikalne nazwy),
proxy tylko je przekazuje. Przy nginx włącz `gzip on;` (lub moduł brotli) i warto dodać cache
dla plików statycznych, żeby nie przechodziły przez Node:

```nginx
proxy_cache_path /var/cache/nginx/iw levels=1:2 keys_zone=iw:10m max_size=1g inactive=30d;

location ~ ^/(_next/static|_next/image|images)/ {
    proxy_cache iw;
    proxy_cache_valid 200 30d;
    proxy_pass http://127.0.0.1:3000;
}
```

Wolumen `iw-app-cache` (docker-compose.yml) przechowuje zoptymalizowane obrazy i cache danych
między restartami. Można go bezpiecznie wyczyścić (`docker volume rm`), odbuduje się sam.

Jeśli proxy uczelni jest na innej maszynie, zmień w `docker-compose.yml` `127.0.0.1:3000` na adres
wewnętrzny i ustaw `TRUSTED_PROXIES` na adres tego proxy.

## 3. Aktualizacja strony (nowa wersja kodu)

```bash
cd /srv/iron-warriors
./backup.sh                     # zawsze kopia przed aktualizacją (sekcja 4)
git pull --ff-only
docker compose up -d --build    # przebudowa obrazu, migracje przy starcie
docker compose logs -f app      # sprawdź, czy wstało bez błędów
```

Wycofanie: `git checkout <poprzedni-commit> && docker compose up -d --build`, a gdy migracja
zepsuła dane, odtworzenie bazy z kopii (sekcja 4).

Wygodniej później: CI na GitHubie buduje obraz i wypycha go do GHCR, a serwer robi tylko
`docker compose pull && docker compose up -d`. Warto, gdy aktualizacje będą częste.

## 4. Kopie zapasowe

Do kopiowania są dwie rzeczy: baza PostgreSQL i wolumen `iw-app-uploads` (zdjęcia wgrane w CMS).

`/srv/iron-warriors/backup.sh`:

```bash
#!/bin/sh
set -eu
cd /srv/iron-warriors
DIR=/srv/backups/iron-warriors
STAMP=$(date +%F_%H%M)
mkdir -p "$DIR"
docker compose exec -T postgres pg_dump -U iw_user -Fc ironwarriors > "$DIR/db_$STAMP.dump"
docker run --rm -v iron-warriors_iw-app-uploads:/data:ro -v "$DIR":/out alpine \
  tar czf "/out/uploads_$STAMP.tar.gz" -C /data .
# Rotacja: 14 dni
find "$DIR" -type f -mtime +14 -delete
```

Cron (codziennie 3:30): `30 3 * * * /srv/iron-warriors/backup.sh >> /var/log/iw-backup.log 2>&1`

- Nazwę wolumenu sprawdź przez `docker volume ls` (prefiks to nazwa katalogu projektu).
- Kopie trzymaj też **poza tym serwerem** (np. `rclone` na dysk uczelniany / OneDrive), inaczej awaria dysku zabierze wszystko.
- Raz na semestr przetestuj odtworzenie:
  `docker compose exec -T postgres pg_restore -U iw_user -d ironwarriors --clean --if-exists < db_….dump`

## 5. Aktualizacje zależności i obrazów

- **Dependabot** (darmowy, wbudowany w GitHub): plik `.github/dependabot.yml` z ekosystemami
  `npm`, `docker` i `github-actions`, raz w tygodniu, grupowanie drobnych aktualizacji.
  CI sprawdza każdy PR (typecheck, lint, testy, build), więc wystarczy przejrzeć i zmergować.
- Poprawki bezpieczeństwa: `pnpm audit --prod` raz w miesiącu albo po alercie z GitHuba
  (zakładka *Security → Dependabot alerts*, włącz w ustawieniach repo).
- Obrazy bazowe: `node:24-alpine` i `postgres:17-alpine` dostają łatki przy każdym
  `docker compose build --pull` (dodaj `--pull` do aktualizacji raz w miesiącu).
  Zmiana wersji głównej Postgresa (17 → 18) wymaga dumpa i odtworzenia, nie samej podmiany obrazu.
- System serwera aktualizuje dział IT uczelni; upewnij się, kto za to odpowiada.

## 6. Logi i monitoring

- Logi: `docker compose logs --since 1h app`. Ogranicz rozmiar, dodając do usług w compose:
  `logging: { driver: json-file, options: { max-size: "10m", max-file: "5" } }`.
- Dostępność: darmowy monitor HTTP (UptimeRobot, Better Stack lub Uptime Kuma na serwerze)
  sprawdzający stronę główną co 5 minut, z powiadomieniem e-mail.
- Miejsce na dysku: kopie i obrazy Dockera rosną. Raz w miesiącu `docker system prune` i `df -h`.
- Konta CMS: przy odejściu osoby z zespołu usuń jej konto w *Ustawienia → Konta*.
- Wszyscy administratorzy powinni mieć włączone 2FA (widać to na liście kont).

## Panel tylko przez VPN

Panel jest pod `/admin` (logowanie `/admin/login`, krótko `/login`). Ścieżki panelu i API
logowania (`/api/auth/`) wpuszczaj na serwerze tylko z sieci VPN: gotowy fragment konfiguracji
nginx jest w `deploy/nginx-panel-vpn.conf` (uzupełnij adres sieci VPN). Strona publiczna
i obrazy (`/api/media`, `/api/uploads`, `/api/video-poster`) zostają dostępne dla wszystkich.

## Logowanie kontem Microsoft (SSO)

1. W Entra ID: *App registrations → New registration*, konto tylko z tej organizacji.
   Redirect URI (Web): `https://<domena>/api/auth/callback/microsoft-entra-id`.
2. *App roles*: dodaj role o wartościach `cms.admin` i `cms.editor` (albo własne, wtedy ustaw
   `SSO_ADMIN_ROLES` / `SSO_EDITOR_ROLES`). W *Enterprise applications → Users and groups*
   przypisz role osobom lub grupom. Te same role mogą obsługiwać inne aplikacje wewnętrzne.
3. *Certificates & secrets*: utwórz sekret klienta.
4. W `.env` na serwerze ustaw `SSO_MICROSOFT_TENANT_ID`, `SSO_MICROSOFT_CLIENT_ID`,
   `SSO_MICROSOFT_CLIENT_SECRET` (zob. `.env.example`) i zrestartuj kontener.

Na stronie logowania pojawi się przycisk „Zaloguj kontem Microsoft”. Rola w panelu jest brana
z claimu `roles` przy każdym logowaniu; konto bez roli lub spoza domeny `ironwarriors.eu` nie
wejdzie. Istniejące konto z tym samym adresem e-mail zostanie połączone z kontem Microsoft.
Logowanie hasłem działa dalej (konto awaryjne administratora).

## Wersje językowe (PL, EN, DE)

Strona ma wersje `/` (polska), `/en/…` i `/de/…` z przełącznikiem w menu. Treści pisze się
tylko po polsku. Po każdym zapisie w panelu nowe i zmienione teksty są tłumaczone
automatycznie i zapisywane w tabeli `translations`; strona czyta je z bazy.

- Klucz usługi tłumaczeń w `.env`: `DEEPL_API_KEY` (DeepL, darmowy plan ma limit
  znaków na miesiąc) albo `AZURE_TRANSLATOR_KEY` + `AZURE_TRANSLATOR_REGION`. Bez klucza
  tłumaczenia wpisuje się ręcznie.
- Panel → **Tłumaczenia**: lista wszystkich tekstów, poprawki ręczne (automat ich nie
  nadpisze), „Przywróć automatyczne” i „Przetłumacz brakujące teraz”.
- Brak tłumaczenia = na stronie widać tekst polski.
- Nie są tłumaczone: imiona i nazwiska (Osoby), nazwy partnerów, adresy, linki i pliki.
- Wyłączenie języka: usuń go z `LOCALES` w `lib/i18n/config.ts` i z wyrażeń w
  `rewrites()` w `next.config.mjs` (lista `en|de`).
- Nowy stały napis w komponencie strony: dopisz go do `UI_TEXTS` w `lib/i18n/ui.ts`.

### Tłumaczenia w repozytorium (`db/translations.json`)

Gotowe tłumaczenia trzymamy też w repozytorium, żeby każda nowa baza (lokalna, testowa,
na serwerze) miała je od razu, bez klucza DeepL i bez ponownego płacenia za te same teksty.

- Przy każdym starcie kontenera i przy `pnpm db:migrate` `scripts/import-translations.mjs` wczytuje plik do bazy.
  Dodaje brakujące tłumaczenia, a automatyczne w bazie zastępuje tylko ręcznymi z pliku.
  Poprawek zrobionych w panelu danej bazy nie nadpisuje.
- DeepL/Azure tłumaczy przy starcie już tylko teksty, których nie ma ani w bazie, ani w pliku.
- Po dodaniu lub poprawieniu tłumaczeń (panel, DeepL) zapisz je do pliku i zrób commit:

  ```sh
  # z komputera z Node (baza z .env / .env.local, np. lokalny Docker na porcie 55432)
  pnpm translations:export

  # albo na serwerze, gdzie jest tylko Docker (sh/bash)
  docker compose exec -T app node scripts/export-translations.mjs - > db/translations.json
  ```

  Na Windowsie używaj `pnpm translations:export`, a nie przekierowania `>` w PowerShell 5.1
  (zapisuje plik w UTF-16).

  Plik jest posortowany, więc `git diff` pokazuje tylko nowe i zmienione teksty.
  Tłumaczenia, które są w pliku, a których nie ma w danej bazie, zostają w pliku.
