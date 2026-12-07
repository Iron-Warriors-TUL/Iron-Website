<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


# Project Guidelines & Token Optimization Rules

## 1. Context & File Reading
- **Targeted Exploration:** Never read entire large files (>200 lines) unless strictly required. Always use `grep` / symbol search first to locate relevant code, then read specific line ranges (`offset` and `limit`).
- **Scope Discipline:** Only inspect and modify files directly related to the current task. Do not explore unrelated modules or directories.
- **Ignore Heavy Files:** Never read lockfiles (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `Cargo.lock`), build artifacts (`dist/`, `build/`, `.next/`), logs, or large static data files.

## 2. Execution & Loop Prevention
- **Strict Retry Limit:** Maximum **3 attempts** to fix any compilation, linting, or test error. If the issue persists after 3 attempts, STOP immediately, explain the root cause, and ask the user for guidance.
- **Minimal Command Output:** When running tests, builds, or linters, suppress verbose logs and capture only errors (e.g., use `--silent`, `--quiet`, or pipe through `tail -n 50`). Never dump full stack traces or hundreds of log lines into context.
- **Plan Before Editing:** Before making multi-file changes, briefly outline the exact files to be modified and the intended changes.

## 3. Communication & Output
- **Be Concise:** Do not repeat existing code or print full modified files in responses. Summarize changes in brief bullet points.
- **No Unnecessary Chatter:** Skip introductory filler and closing summaries. Focus strictly on execution and technical facts.

## 4. Project Architecture & Commands
- **Tech Stack:** TypeScript, Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, PostgreSQL 17 (`pg`), better-auth (TOTP 2FA), Vercel Blob (opcjonalnie). pnpm 12 (`npx pnpm@12.3.4 …` gdy brak corepack). Docker + docker-compose na serwerze uczelnianym.
- **Directory Structure:** `app/[lang]/` – strona publiczna (pl/en/de, `lib/i18n/`; polski bez prefiksu w adresie); `app/admin/` – panel CMS (server actions w `actions.ts`); `app/api/` – trasy (media, uploads, video-poster, auth); `components/site/` i `components/admin/` – UI; `lib/` – logika (treści, cache, auth, walidacja); `db/` – migracje SQL; `scripts/` – migracje, seed, zakładanie kont; `tests/` – testy jednostkowe; `proxy.ts` + `lib/csp.ts` – CSP: panel ze ścisłym nonce, strona publiczna ze stałą polityką (ISR).
- **Dev:** `docker start iron-website-postgres-1` (baza na 127.0.0.1:55432), `pnpm db:migrate`, `pnpm dev` (http://localhost:3000).
- **Build Command:** `pnpm build`
- **Check Commands:** `pnpm typecheck`, `pnpm lint`
- **Test Command:** `pnpm test`
- **Bezpieczeństwo stron publicznych:** strona publiczna ma `script-src 'unsafe-inline'` (wymóg ISR, decyzja z 2026-12-07). Dlatego w `app/[lang]/` i `components/site/` nie używaj `dangerouslySetInnerHTML` ani nie wstawiaj surowego HTML z CMS bez sanitizacji; nie dodawaj formularzy ani treści od odwiedzających bez przeglądu bezpieczeństwa.
- **Uwaga:** `next dev` nadpisuje blok między znacznikami `nextjs-agent-rules`, dlatego własne zasady trzymaj poza nim.
