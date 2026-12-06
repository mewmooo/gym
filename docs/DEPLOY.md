# FitQuest — Panduan Deploy ke Vercel + Supabase

Panduan ini mengubah repo FitQuest menjadi satu project Vercel (frontend statis + API
serverless) dengan database & storage di Supabase.

> Jangan commit `.env` atau rahasia apa pun. Semua nilai rahasia diisi lewat dashboard
> Vercel / environment shell, bukan di repo.

---

## 1. Buat project Supabase + connection string

1. Buat project baru di <https://supabase.com/dashboard>.
2. Buka **Project Settings → Database → Connection string**. Ambil dua nilai:
   - **Transaction pooler** (port `6543`) → untuk runtime serverless:
     ```
     postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1
     ```
   - **Session pooler** (port `5432`) — atau **Direct connection** `db.<ref>.supabase.co:5432`
     bila IPv6 tersedia → untuk migrasi/seed:
     ```
     postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
     ```
3. Simpan sebagai:
   - `DATABASE_URL` = string **6543** (dengan `?pgbouncer=true&connection_limit=1`).
   - `DIRECT_URL` = string **5432** / direct.

> Prisma memakai `DIRECT_URL` untuk `migrate`/seed dan `DATABASE_URL` untuk query runtime.

---

## 2. Siapkan Supabase Storage

1. **Storage → New bucket**: nama `fitquest`, centang **Public bucket** (agar `imageUrl` bisa
   ditampilkan). Atur batas ukuran file **tepat 8 MB** dan batasi **allowed MIME types** ke
   `image/jpeg,image/png,image/webp,image/heic` (signed upload hanya memvalidasi nilai yang
   dideklarasikan klien, jadi batas bucket inilah yang menegakkan ukuran/tipe sebenarnya).
2. Browser akan `PUT` langsung ke signed URL. Jika upload dari browser kena error CORS,
   tambahkan origin Vercel (`https://<app>.vercel.app`) ke daftar **allowed origins** pada
   pengaturan Storage/CORS project. Method yang diizinkan: `PUT`, `GET`, `HEAD`.

---

## 3. Pasang skema + seed ke Supabase (jalankan lokal, sekali)

Dari root repo (PowerShell), arahkan env ke Supabase lalu jalankan migrasi:

```powershell
$env:DATABASE_URL = "postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
$env:DIRECT_URL   = "postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"

npm run db:deploy
```

Lalu seed data referensi (fitness focuses, exercises, achievements, food items, dll.).
Untuk seed, pakai koneksi **direct** agar aman:

```powershell
$env:DATABASE_URL = $env:DIRECT_URL
npm run db:seed -w backend
```

Verifikasi di Supabase Table Editor: tabel seperti `users`, `exercises`,
`fitness_focuses` sudah ada dan berisi data seed.

> `npm run db:deploy` menjalankan `prisma migrate deploy` (memakai `DIRECT_URL`).
> Migrasi `0002_rls` mengaktifkan RLS deny-all pada tabel `public`; app tetap bisa
> karena Prisma memakai role owner.

---

## 4. Import repo ke Vercel

1. Push repo ke GitHub.
2. Di Vercel: **Add New → Project**, import repo tersebut.
3. **Root Directory**: `./` (root repo).
4. **Framework Preset**: `Other` — biarkan `vercel.json` mengatur build/output/rewrite.
5. Belum klik Deploy sebelum env diisi (langkah 5).

`vercel.json` sudah mengatur:
- `buildCommand`: `npm run db:generate -w backend && npm run build`
- `outputDirectory`: `frontend/dist`
- Fungsi `api/index.js` (maxDuration 60) + bundling Prisma engine
- Rewrite `/api/v1/*` → function, sisanya → SPA `index.html`

---

## 5. Environment Variables (scope: Production)

Isi di **Vercel → Project → Settings → Environment Variables**, pilih environment
**Production** saja (preview jangan memakai DB/bucket production).

| Variable | Nilai |
| --- | --- |
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | `https://<app>.vercel.app` |
| `DATABASE_URL` | connection string pooler **6543** |
| `DIRECT_URL` | connection string **5432** / direct |
| `JWT_SECRET` | string acak panjang (buat sendiri, jangan dibagikan) |
| `JWT_ACCESS_TTL` | `900` |
| `JWT_REFRESH_TTL` | `2592000` |
| `COOKIE_SECURE` | `true` |
| `APP_TIMEZONE` | `Asia/Jakarta` |
| `STORAGE_DRIVER` | `supabase` |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key (rahasia, server-only) |
| `SUPABASE_STORAGE_BUCKET` | `fitquest` |
| `AI_GATEWAY_URL` | URL gateway OpenAI-compatible yang publik (bukan localhost) |
| `AI_API_KEY` | API key gateway AI |
| `AI_MODEL_TEXT` | model teks, mis. `deep_seek` |
| `AI_MODEL_VISION` | model yang **mendukung gambar** |
| `AI_TIMEOUT_MS` | `45000` (harus **< maxDuration 60s** agar sempat balas `AI_UNAVAILABLE`, bukan 504) |

Opsional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Google Sign-In masih placeholder),
`AI_TIMEOUT_MS`, `AI_MAX_TOKENS`.

> `PORT` dan `STORAGE_LOCAL_DIR` tidak dipakai di Vercel.

Deploy ulang setelah env terisi (**Redeploy**).

---

## 6. Verifikasi

1. Health: buka `https://<app>.vercel.app/api/v1/health` → `{ "success": true, ... }`.
2. Register akun baru, lalu login; pastikan cookie tersimpan dan `/api/v1/auth/me` OK.
3. Buka halaman onboarding/fitness focus — data seed tampil.
4. Food Scanner: upload foto (termasuk > 4.5 MB). Alur:
   `GET /nutrition/scanner/upload-mode` → `signed` → `POST /nutrition/scanner/upload-url`
   → browser `PUT` ke Supabase Storage → `POST /nutrition/scanner/analyze` (AI).
5. Cek objek gambar muncul di bucket `fitquest/food-scans/<userId>/`.

---

## 7. Troubleshooting

| Gejala | Solusi |
| --- | --- |
| `Query engine not found` / Prisma error saat function jalan | Sesuaikan `functions["api/index.js"].includeFiles` di `vercel.json` agar mencakup `node_modules/.prisma/**` dan `node_modules/@prisma/client/**`; redeploy. |
| Upload browser gagal (CORS/403) | Tambahkan origin Vercel ke allowed origins Storage; pastikan bucket public & batas ukuran ≥ 8 MB; pastikan `SUPABASE_SERVICE_ROLE_KEY` benar. |
| `P1001` / koneksi DB gagal dari function | Pastikan memakai pooler **6543** dengan `?pgbouncer=true&connection_limit=1`, bukan port 5432. |
| Migrasi gagal | Pastikan `DIRECT_URL` mengarah ke session/direct (5432), bukan pooler 6543. |
| `/analyze` mengembalikan `AI_UNAVAILABLE` | `AI_API_KEY` kosong/salah, atau `AI_MODEL_VISION` tidak mendukung gambar. |
| Cookie tidak tersimpan / login tidak persisten | Pastikan akses via domain `https` Vercel dan `COOKIE_SECURE=true`; frontend & API harus satu domain (rewrite). |
| Prisma "Environment variable not found: DIRECT_URL" | Tambahkan `DIRECT_URL` (samakan dengan `DATABASE_URL` untuk lokal) di environment yang dipakai. |
