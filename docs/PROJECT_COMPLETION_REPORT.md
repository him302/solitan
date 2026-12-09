# Soliton — Project Completion Report

**Date:** 2026-12-09
**Scope:** the "Final fixes & deployment preparation" checklist, audited item by item against the code and the local machine.

Most of the checklist was already done in earlier commits. This report says what was already done, what changed now, and what only the founder can do.

---

## 1. Already done before this session (verified in code)

| Item | Where |
|---|---|
| Single account per email (`User.email @unique`, no `@@unique([email, role])`) | `apps/api/prisma/schema.prisma` |
| Customers cannot log in with a password (OTP only); generic `Invalid credentials` | `apps/api/src/modules/auth/auth.service.ts` |
| No internal error text or stack traces leak in production | `apps/api/src/common/errors/all-exceptions.filter.ts` |
| Refresh tokens stored in Postgres for every role, revocable | `PrismaRefreshTokenRepository`, `auth.module.ts` |
| Admin refresh token in an httpOnly cookie | `apps/admin-web` route handlers |
| OTP in Redis with TTL (in-memory fallback if Redis is down) | `otp/redis-otp-store.ts` |
| Seed fails loudly on PostGIS errors (no silent `try/catch`) | `apps/api/prisma/seed.ts` |
| `geography(Point,4326)` column + GIST index | migration `20261102000000_postgis_geom` |
| Admin web is admin-only (dashboard, salons, complaints, reviews, payments) | `apps/admin-web/app` |
| One mobile app for all roles; `salon-mobile` retired | commit `5847c92` |
| Appointment slots in Asia/Kolkata | commit `ffe17e7` |

## 2. Fixed in this session

| Problem | Fix |
|---|---|
| `apps/customer-mobile/.env` had a corrupted UTF-16 line (written by PowerShell `>>`), and the working value was hard-coded to `10.0.2.2`, which a **physical phone cannot reach** | `src/env.ts` now works out the API address itself: explicit `EXPO_PUBLIC_API_BASE_URL` → the dev machine IP that Metro serves the QR code from → `10.0.2.2` on the Android emulator → `localhost`. `.env` was rebuilt from the new `.env.example`. 7 new tests in `src/env.spec.ts`. |
| `app.config.ts` set `extra.apiBaseUrl` to `localhost` by default, which overrode every other choice | Now set only when the env var is set |
| `metro.config.js` block list used `\/`, which never matches Windows paths, so it blocked nothing; manual `watchFolders` duplicated what Expo does by itself | Replaced with Expo's default monorepo config plus a block list that works on Windows and POSIX |
| Leftover `apps/salon-mobile/` folder (untracked build output) | Deleted |
| Root cause of the migration errors found (see 3.1) | Diagnosed; needs the founder step below |

**Checks run:** typecheck passes; mobile 36/36 tests (29 existing + 7 new); API 306 passed, 18 skipped (the skipped ones need a PostGIS database).

## 3. Founder tasks (cannot be done from code)

### 3.1 Install PostGIS — blocks discovery and 4 migrations ⚠️

The local database is a native **Windows PostgreSQL 17** without PostGIS. Every PostGIS migration has failed since October with `extension "postgis" is not available`. Because of that, these migrations are **not applied**: `postgis_geom`, `staff_on_shift`, `walkin_and_delay`, `business_category`. Nearby search, staff shifts, walk-ins and business categories will fail against this database until this is fixed.

Pick one (both free):

**Option A — add PostGIS to the existing PostgreSQL 17**
1. Start menu → *Application Stack Builder* → choose PostgreSQL 17 → *Spatial Extensions* → *PostGIS 3.x for PostgreSQL 17* → install.
2. Then run, from `apps/api`:
   ```powershell
   npx prisma migrate resolve --rolled-back 20261102000000_postgis_geom
   npx prisma migrate deploy
   pnpm db:seed
   ```

**Option B — use the Docker database** (`infra/docker-compose.yml`, Postgres + PostGIS + Redis)
1. Start Docker Desktop. It is installed but not running.
2. Stop the Windows PostgreSQL service, or change the port, so port 5432 is free.
3. `docker compose -f infra/docker-compose.yml up -d`, then `npx prisma migrate deploy` and `pnpm db:seed` in `apps/api`.

Afterwards, test nearby search: open the app, allow location, and check that seeded salons appear.

### 3.2 Expo SDK decision — likely cause of the QR code crashes ⚠️

`node_modules` does **not** match the committed lockfile. The lockfile is consistently SDK 57 (`expo 57.0.26`, RN 0.86.3). What is installed is a mix: `expo 58.0.23` and `expo-router 58` on top of SDK 57's React Native 0.86.3. SDK 58 needs RN 0.88. Expo Go can crash or ignore code changes with a mixed install like this. The founder decides which SDK to use (see the open question in the session). Then:
- **SDK 57:** `pnpm install --frozen-lockfile` resets `node_modules` to match the lockfile. Works only if your Expo Go supports SDK 57; otherwise use a development build (`eas build --profile development`, free tier).
- **SDK 58:** `npx expo install --fix` in `apps/customer-mobile`. This upgrades RN to 0.88, gesture-handler to 3.x, Jest 30 and TS 6, then everything must be re-tested.

### 3.3 Running the app on a phone
1. Start the API (`pnpm --filter api start:dev`, about 50 s to boot).
2. `pnpm --filter customer-mobile exec expo start --clear`.
3. Phone on the **same Wi-Fi** as the PC → scan the QR code. The API address is picked up automatically.
4. If Windows Firewall asks, allow Node.js on **private** networks. The phone must reach ports 8081 and 3000.
5. Make a small text change and confirm it appears on the phone.

### 3.4 Accounts and test data
- After seeding, check the customer (OTP), owner and staff logins in the app, and admin login on http://localhost:3001.
- Confirm the business policy: customers use OTP only, no password.

### 3.5 Before launch
- Branding, icons, privacy policy and terms text.
- Play Console account, signing key and store listing (see `docs/ANDROID_BUILD.md`).
- Production hosting choice: must stay within the ₹0 policy unless you approve otherwise.

## 4. Cost audit

No paid service, API or SDK was added. PostGIS, Docker Desktop, Expo Go and the EAS free tier are free.
