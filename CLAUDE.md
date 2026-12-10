# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev     # next dev
npm run build   # next build
npm run lint    # eslint
```

No test suite is configured. Next.js is 16.x with breaking changes from older versions — read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code (see AGENTS.md).

## What this is

TTS (Teknofest Takım Takip Sistemi): a Turkish-language app for ISUBÜ Teknofest teams. Role hierarchy: **admin → advisor (danışman) → captain (kaptan) → member (üye)**. Admin (`/admin`) creates advisor accounts, teams, and assigns advisors to teams; advisors (`/danisman`, own account + password) manage everything inside their assigned, non-archived teams except team settings (title/archive/delete/advisor assignment); captains log in (team + per-team password, mostly from phones) at `/` → `/kaptan` for weekly attendance, notes, members and tasks; members (`/uye`) report task progress. UI strings, comments, and the README are in Turkish; keep that convention. README.md has the full security model and deployment (Vercel + Cloudflare R2) details.

## Architecture

- **No SQL database.** All state is JSON documents in a private Cloudflare R2 bucket (`src/lib/r2.ts`): `tts/db.json` (teams, members, sessions, tasks, advisors, activity), `tts/admin-sessions.json`, `tts/login-failures.json`, `tts/password-resets.json`, `tts/signing-secret.json`. `src/lib/db.ts` exposes `readDb` / `mutateDb` etc. on top of a generic `mutate()` that does read → apply fn → conditional write (ETag / If-Match) and retries on `PreconditionFailedError`. Always change data through `mutateDb`-style helpers, with mutation callbacks that are safe to re-run on retry.
- **Local dev fallback:** if `R2_ACCOUNT_ID` is unset and `NODE_ENV !== "production"`, data goes to `.data/` instead. Production requires R2.
- **Mutations** are plain functions over a `Database` object in `src/lib/mutations.ts` (e.g. `saveSessionIn(db, input, by)`), shared by the server actions in `src/app/actions/{admin,advisor,captain,member,auth}.ts`. Advisor/captain/member actions record changes with `logActivity(db, …)` inside the same `mutateDb` callback (`db.activity`, capped at 1000). Validation failures throw `UserError`, surfaced as `FormState` (`src/lib/forms.ts`). `src/lib/stats.ts` derives attendance stats; shapes live in `src/lib/types.ts`.
- **Auth (`src/lib/auth.ts`)**: separate JWT cookies (HS256 via `jose`, different audiences): admin (`tts_admin`, scoped to `/admin`, server-side session record in R2, expires after `ADMIN_SESSION_MINUTES`), advisor (`tts_danisman`, scoped to `/danisman`, 30 days, embeds the advisor's `passwordVersion`), captain (`tts_kaptan`, long-lived) and member (`tts_uye`). Captain sessions embed the team's `passwordVersion`; changing the password or archiving the team invalidates them. The captain's team id always comes from the signed session, never from client input. Signing key is `SESSION_SECRET` or, if empty, a random key auto-created in R2. Pages/actions gate via `requireAdmin()` / `requireAdvisor()` / `requireAdvisorTeam(id)` (404 for teams not assigned to the advisor) / `requireCaptain()` / `requireMember()`. Advisor actions (`src/app/actions/advisor.ts`) take team/member/task ids from the client, so each one re-checks ownership inside `mutateDb` via `ownTeam()`.
- **Brute-force protection** (`src/lib/ratelimit.ts`): per-IP lockout persisted in R2, using `x-vercel-forwarded-for` (then `x-forwarded-for`).
- **Shared team UI:** the team "shell" (header + tabs Özet · Üyeler · Görevler · Yoklama · Ayarlar/Şifreler, plus member and week detail pages) lives in `src/components/team/*` and is role-agnostic: it receives a `TeamScope` (`src/lib/team-scope.ts`: URL base, CSV link, bundle of server actions). Admin wires it in `src/app/admin/(panel)/takimlar/[id]/scope.ts`, advisor in `src/app/danisman/(panel)/takim/[id]/scope.ts` (both `React.cache`d loaders so layout + page read the DB once).
- **Routes:** `src/app/page.tsx` (captain login), `src/app/kaptan/*`, `src/app/uye/*`, `src/app/danisman/giris` + `src/app/danisman/(panel)/*` (advisor area), `src/app/admin/giris` and `src/app/admin/(panel)/*` (genel bakış = advisor-centric overview, danışmanlar, takımlar, görevler, oturumlar). CSV export: `src/app/{admin,danisman}/csv/[id]/route.ts` → `src/lib/csv.ts` (Excel formula-injection escaping). Security headers and `no-store` for `/admin`, `/danisman`, `/kaptan`, `/uye` are set in `next.config.ts`.
- Env vars are documented in `.env.example`.
