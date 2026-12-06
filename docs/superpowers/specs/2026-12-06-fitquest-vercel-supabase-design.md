# FitQuest — Deploy ke Vercel + Database Supabase

Tanggal: 2026-12-06
Status: Draft untuk persetujuan (revisi 2 — signed upload + AI aktif)

## 1. Intent & why

Menyiapkan FitQuest (monorepo npm workspaces: `frontend` Vite+React, `backend` Express+Prisma) agar **siap di-deploy sebagai satu project di Vercel**, dengan **database PostgreSQL di Supabase**. Tujuan: aplikasi berjalan penuh di production (auth cookie, CRUD, upload gambar, seed data referensi) tanpa server Node yang dikelola manual.

## 2. Goals

- Satu project Vercel melayani frontend statis **dan** API di **satu domain** (same-origin) → cookie auth (`httpOnly`, `sameSite=lax`) langsung bekerja, tanpa CORS tambahan.
- Database di Supabase Postgres via Prisma: **pooler** untuk runtime serverless, **direct/session** untuk migrasi.
- Upload gambar Food Scanner: **browser upload langsung ke Supabase Storage via signed upload URL** (tidak lewat Vercel → tidak kena batas body 4.5 MB).
- Fitur AI **aktif di production**; user mengisi gateway + API key + model vision.
- Skema + seed dapat dipasang ke Supabase dengan perintah jelas.
- Dev lokal tetap jalan (`npm run dev`): Vite proxy + `tsx` + storage lokal (multipart).

## 3. Non-goals / anti-goals

- Tidak membuat project Supabase/Vercel otomatis (butuh akun/token user). Kita siapkan konfigurasi + langkah; eksekusi CLI bisa dibantu bila user memberi akses.
- Tidak memigrasikan data lama (DB saat ini dev/kosong).
- Tidak mengimplementasikan Google OAuth / email reset production (tetap placeholder).
- Tidak menambah realtime/websocket/queue/worker.
- Anti-goal: jangan commit rahasia (`.env`, JWT secret, service role key, connection string).

## 4. Constraints (temuan dari kode)

- `frontend/src/lib/api.ts` pakai path relatif `BASE = '/api/v1'` → cocok same-origin.
- Router pakai `createBrowserRouter` → butuh SPA fallback rewrite ke `index.html`.
- Auth cookie (`auth/routes.ts`): `sameSite:'lax'`, `secure: env.COOKIE_SECURE`. Production: `COOKIE_SECURE=true`.
- `app.ts` menyajikan `/uploads` dari disk lokal + import `env` yang `process.exit(1)` bila env wajib kosong.
- `integrations/storage/local.ts`: hanya driver lokal. `storeImage()` tulis disk; Food Scanner `/analyze` **membaca ulang file dari disk** (`fs.readFile`) → abstraksi storage butuh operasi **baca**.
- Food Scanner `/upload` saat ini menolak lebih dulu bila `AI_API_KEY` kosong (sebelum menyimpan) — akan dipisah: upload tidak bergantung AI.
- `express-rate-limit` in-memory per instance → di serverless tidak terdistribusi (keterbatasan diterima).
- Prisma `provider="postgresql"`, belum ada `migrations/`, selama ini `db push`.
- Upload FE: `useUploadFoodScan` (FormData → `/nutrition/scanner/upload`) lalu `useAnalyzeFoodScan` (`/analyze`). Akan diubah ke alur signed upload.
- Repo belum `git init`; `node_modules` belum ada.

## 5. Approaches (dipertimbangkan)

- **A. Semua di Vercel, satu domain (dipilih).** Frontend statis + Express sebagai serverless function; `/api/*` rewrite ke function; Supabase DB + Storage. Trade-off: penyesuaian backend untuk serverless, cold start, batas durasi fungsi, rate-limit in-memory. Untung: satu deploy, cookie same-origin, tanpa CORS.
- **B. Frontend Vercel, backend Railway/Render.** Ditolak: dua platform, cookie cross-site (`sameSite=none; secure`), CORS, biaya terpisah; user minta semuanya di Vercel.

## 6. Desain (the how)

### 6.1 Struktur deploy Vercel

- Root project = root repo.
- `api/index.js` (ESM) entry serverless:

  ```js
  import { createApp } from '../backend/dist/app.js';
  export default createApp();
  ```

  (Express app adalah fungsi `(req,res)` → sah sebagai default export Vercel.)
- `api/package.json`: `{ "type": "module" }` (backend `dist` juga ESM karena `backend/package.json` `"type":"module"`).
- Backend dikompilasi `tsc` → `backend/dist` (existing). Function mengimpor hasil build, bukan TS source.
- `vercel.json` (root):

  ```json
  {
    "buildCommand": "npm run db:generate -w backend && npm run build",
    "outputDirectory": "frontend/dist",
    "installCommand": "npm install",
    "functions": {
      "api/index.js": {
        "maxDuration": 60,
        "includeFiles": [
          "node_modules/.prisma/**",
          "node_modules/@prisma/client/**",
          "node_modules/@prisma/engines/**"
        ]
      }
    },
    "rewrites": [
      { "source": "/api/v1/(.*)", "destination": "/api/index" },
      { "source": "/(.*)", "destination": "/index.html" }
    ]
  }
  ```

- `npm run build` (root) = build backend (tsc) + frontend (vite). `db:generate` dijalankan sebelum build agar Prisma Client ada.
- `/uploads` statis tidak dipakai di production (Supabase Storage); route lama tetap untuk dev.

**Verifikasi deploy pertama:** apakah `@vercel/nft` ikut membundel Prisma engine. Bila error "Query engine not found", sesuaikan `includeFiles` (root vs `backend/node_modules`). Ini titik cek pertama.

### 6.2 Prisma + Supabase

```prisma
generator client {
  provider      = "prisma-client-js"
  binaryTargets = ["native", "rhel-openssl-3.0.x"]
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

- `DATABASE_URL` = **Transaction pooler** (port `6543`) + `?pgbouncer=true&connection_limit=1` (runtime serverless).
- `DIRECT_URL` = **Session pooler** (port `5432`) atau direct host `db.<ref>.supabase.co:5432` (untuk migrate/seed). Di lokal `.env`: set `DIRECT_URL` = `DATABASE_URL` lokal.

  > Catatan: karena schema memakai `directUrl`, env `DIRECT_URL` **wajib ada** juga di lokal (samakan dengan `DATABASE_URL`) agar `db push`/migrate tidak gagal.

- Migration awal (tanpa koneksi): `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` → `backend/prisma/migrations/0001_init/migration.sql` + `migration_lock.toml`.
- Terapkan: `npm run db:deploy -w backend` (`prisma migrate deploy`, pakai `DIRECT_URL`).
- Seed: `npm run db:seed -w backend` dengan env diarahkan ke Supabase.
- Tambah script backend `"db:deploy": "prisma migrate deploy"`.

### 6.3 Storage + alur signed upload (Supabase Storage)

**Dependency & env:** `@supabase/supabase-js` (backend). Env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (default `fitquest`).

**Abstraksi** `backend/src/integrations/storage/`:
- `index.ts` — dispatcher berdasarkan `STORAGE_DRIVER` (`local` | `supabase`).
- `local.ts` — tetap: `storeImage()` (multipart), `readImage(key)`, `toDataUrl()`.
- `supabase.ts` — service-role client:
  - `createSignedUpload(meta, userId)` → `{ key, path, signedUrl, token, publicUrl }`:
    - `key/path = food-scans/<userId>/<uuid>.<ext>`
    - `supabase.storage.from(bucket).createSignedUploadUrl(path)`
    - `publicUrl = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl`
  - `readImage(key)` → `Buffer` via `storage.download(key)`.
  - `toDataUrl()` sama.

**Endpoint backend** (`modules/food-scanner/routes.ts`):
- `GET /nutrition/scanner/upload-mode` (auth) → `{ mode: 'signed' | 'multipart' }` (dari `STORAGE_DRIVER`). Dipakai FE memilih alur.
- `POST /nutrition/scanner/upload-url` (auth, **tanpa** cek AI) body `{ filename, contentType, size }`:
  - Validasi mime (`image/jpeg|png|webp|heic`) & `size ≤ 8 MB` (validasi deklarasi; bucket juga dibatasi).
  - `createSignedUpload()`; buat `FoodScanRecord` status `pending`, `imageKey=path`, `imageUrl=publicUrl`.
  - Return `{ scanId, path, signedUrl, token, publicUrl }`.
- `POST /nutrition/scanner/upload` (multipart) — **hanya mode lokal/dev**; perilaku lama (tetap ada).
- `POST /nutrition/scanner/analyze`:
  - Hapus gate AI dari upload (sudah tidak ada di upload-url).
  - Ganti `fs.readFile` → `readImage(record.imageKey)` (driver-aware) → `toDataUrl()` → `analyzeFoodImage()`.
  - Tetap return `AI_UNAVAILABLE` bila `AI_API_KEY` kosong (hanya di analyze).
- `/confirm` tidak berubah.

**Frontend:**
- `hooks/queries.ts`:
  - `useUploadFoodScan` → cek `upload-mode`:
    - `signed`: `POST /nutrition/scanner/upload-url` → lalu `fetch(signedUrl, { method:'PUT', headers:{ 'Content-Type': file.type }, body: file })` (langsung ke Supabase, bypass Vercel) → return `{ scanId, imageUrl }`.
    - `multipart`: alur FormData lama ke `/upload`.
  - Cache mode (react-query / module promise) agar tidak query tiap upload.
- `FoodScannerPage.tsx`: alur `handleFile` tetap (upload → analyze); hanya `useUploadFoodScan` yang berubah.
- **CORS Supabase Storage:** pastikan origin Vercel diizinkan untuk `PUT` (setelan CORS/bucket). Bila browser upload dapat CORS error, atur allowed origin di Supabase Storage.

**Bucket:** buat bucket `fitquest` (user via dashboard), **public read** agar `imageUrl` bisa ditampilkan; upload lewat signed URL (service role, key tetap di server). Batas ukuran bucket ≥ 8 MB.

### 6.4 Auth & cookie

- Production: `NODE_ENV=production`, `FRONTEND_URL=https://<app>.vercel.app`, `COOKIE_SECURE=true`.
- Same-origin via rewrite → `sameSite=lax` aman. Tidak ada perubahan kode auth.

### 6.5 Env untuk Vercel (production)

Wajib: `NODE_ENV=production`, `FRONTEND_URL`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` (acak panjang, user isi), `COOKIE_SECURE=true`, `APP_TIMEZONE=Asia/Jakarta`, `STORAGE_DRIVER=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`.
AI (user isi): `AI_GATEWAY_URL` (publik, OpenAI-compatible), `AI_API_KEY`, `AI_MODEL_TEXT`, `AI_MODEL_VISION` (**harus model yang mendukung gambar**), `AI_TIMEOUT_MS`, `AI_MAX_TOKENS`.
Opsional: `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
Tidak dipakai: `PORT`, `STORAGE_LOCAL_DIR`.

**Scoping env (call):** variabel production hanya di-scope ke **Production** di Vercel. Preview tidak memakai DB/bucket production; preview gagal cepat (atau pakai Supabase branch terpisah di masa depan).

### 6.6 Keamanan Supabase (call)

- App hanya mengakses DB lewat Prisma (service/owner role) — tidak memakai Supabase Data API/PostgREST.
- Default: **Data API tidak dipakai/dimatikan**. Tambahan defense-in-depth: migration `0002_rls` meng-`ENABLE ROW LEVEL SECURITY` pada seluruh tabel `public` (tanpa policy → deny-all untuk role anon/authenticated). Owner/Prisma tetap bisa (bypass RLS). Tidak mengganggu app.

### 6.7 File yang berubah / ditambah

- Tambah: `vercel.json`, `api/index.js`, `api/package.json`, `.gitignore`, `docs/DEPLOY.md`, `backend/prisma/migrations/0001_init/migration.sql`, `backend/prisma/migrations/0002_rls/migration.sql`, `backend/prisma/migrations/migration_lock.toml`, `backend/src/integrations/storage/index.ts`, `backend/src/integrations/storage/supabase.ts`.
- Ubah: `backend/prisma/schema.prisma` (binaryTargets, directUrl), `backend/package.json` (dep `@supabase/supabase-js`, script `db:deploy`), `backend/.env.example` (DIRECT_URL, Supabase storage, AI vision), `backend/src/config/env.ts` (var Supabase), `backend/src/integrations/storage/local.ts` (+`readImage`), `backend/src/modules/food-scanner/routes.ts` (upload-mode, upload-url, readImage, gate AI pindah ke analyze), `frontend/src/hooks/queries.ts` (signed upload), `frontend/src/features/food-scanner/FoodScannerPage.tsx` (bila perlu), root `package.json` (script bantu bila perlu).
- `git init` + commit awal.

## 7. Keputusan user

- Pendekatan **A** (semua di Vercel, satu domain).
- DB **Supabase Postgres**.
- Upload gambar → **signed upload langsung browser → Supabase Storage**.
- **AI aktif** di production; user isi gateway/key/model vision.

## 8. Yang ditinggalkan ke builder (calls)

- Bucket public read (default) — sudah dipilih; signed URL hanya untuk upload.
- Detail header PUT signed upload (`Content-Type`, opsional `x-upsert`) — verifikasi saat implementasi.
- `includeFiles` Prisma engine final — verifikasi deploy pertama.
- Format/teks `docs/DEPLOY.md`.
- Migration RLS deny-all (default disertakan).

## 9. Definition of Done

1. `npm install` root sukses; `prisma generate` jalan.
2. `npm run build` sukses (backend `dist` + frontend `dist`).
3. Deploy Vercel sukses; `GET /api/v1/health` → `{ success:true }`.
4. Register/login berfungsi (cookie set, `/auth/me` OK) di domain Vercel.
5. Seed tampil (fitness focuses / exercises).
6. Scanner end-to-end: `upload-url` → PUT ke Supabase Storage → `/analyze` (AI) membaca buffer dari storage.
7. `.env`/rahasia tidak ter-commit; `.env` ter-ignore.
