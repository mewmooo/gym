# Audit Kepatuhan — FitQuest Agent Handoff v1.0

**Tanggal:** 6 Desember 2026
**Ruang lingkup:** seluruh aplikasi (backend `backend/`, frontend `frontend/`) terhadap
`FitQuest_Agent_Handoff_v1.0.md`.
**Status keseluruhan:** **Partial** — alur utama sudah berjalan, tetapi beberapa
persyaratan kontrak/QA belum dipenuhi. Dokumen ini tidak mengklaim Done untuk item
yang belum diuji.

Metode: pembacaan kode per modul, penelusuran route, pengecekan schema Prisma,
uji manual API, unit test baru, dan smoke test UI yang sudah ada (`verify-final.mjs`,
`verify-redesign.mjs`).

---

## 1. Perubahan yang dilakukan pada sesi ini

| # | Perubahan | File |
|---|---|---|
| 1 | **Error envelope** kini selalu memuat `request_id` (Zod, ApiError, error tak terduga) sesuai §6. | `backend/src/middleware/error-handler.ts` |
| 2 | **Idempotency generik** untuk create/confirm/complete: reserve → execute → simpan respons; replay mengembalikan respons yang sama; body berbeda → `409 SYNC_CONFLICT`. | `backend/src/middleware/idempotency.ts` |
| 3 | Tabel `api_idempotency_keys` + relasi user, TTL 24 jam dengan pembersihan best-effort. | `backend/prisma/schema.prisma` |
| 4 | Idempotency dipasang di: `POST /workouts/sessions`, `POST /session-exercises/:id/sets`, `POST /sessions/:id/finish`, `POST /programs/:id/approve`, `POST /nutrition/logs`, `POST /nutrition/targets/apply/:id`, `POST /nutrition/scanner/confirm`. | `backend/src/modules/{workout,nutrition,food-scanner}/routes.ts` |
| 5 | **XP ledger** diberi unique `(userId, sourceType, sourceId)`; replay tidak memberi reward ganda (TR-10). | `backend/prisma/schema.prisma`, `backend/src/services/xp.ts` |
| 6 | Frontend mengirim `Idempotency-Key` pada setiap POST/PUT/PATCH/DELETE dan mempertahankan key yang sama saat retry setelah refresh token. | `frontend/src/lib/api.ts` |
| 7 | **Test harness** Vitest: 14 unit test (timezone, XP/level, recovery, fingerprint idempotency, error envelope). | `backend/src/**/*.test.ts` |
| 8 | **OpenAPI core subset** (auth, workout, nutrition, scanner, error envelope, Idempotency-Key). | `backend/openapi.yaml` |

Verifikasi perubahan:

```bash
cd backend && npm test        # 14/14 passed
cd backend && npx tsc --noEmit
cd frontend && npx tsc --noEmit
```

Uji manual idempotency (POST `/nutrition/logs` dua kali dengan key sama):
respons kedua mengembalikan `log.id` yang sama; body berbeda menghasilkan
`409 SYNC_CONFLICT` dengan `request_id`. Sudah dijalankan dan lulus.

---

## 2. Matriks per bagian handoff

### §0 Instruksi wajib

| Butir | Status | Bukti / catatan |
|---|---|---|
| Baca dokumen & repo sebelum mengubah | Done | Audit ini |
| Jangan mengarang keputusan produk | Partial | Asumsi dicatat di §6 dokumen ini |
| Kerja vertikal & inkremental | Partial | Alur utama ada; beberapa alur belum punya test |
| Jangan hapus data tanpa migrasi | Done | Perubahan schema aditif (`api_idempotency_keys`, unique index XP); tidak ada penghapusan data |
| Output AI bukan fakta | Partial | Confidence + status ada; schema evidence/uncertainty belum eksplisit |
| Laporkan test nyata | Done | Angka test di dokumen ini adalah hasil eksekusi |
| State loading/empty/error/offline | Partial | Banyak layar punya state; belum diaudit satu per satu |
| Jangan simpan secret di frontend | Done | `AI_API_KEY` hanya backend; tidak ada key di repo |
| Selesai = aturan bisnis + persistence + test | Partial | Lihat gap §5 |
| Checkpoint saat konteks habis | Done | Dokumen ini |

### §2 Keputusan produk

| Keputusan | Status | Bukti / catatan |
|---|---|---|
| Navigasi Home/Workout/Nutrition/Progress/Profile | Done | `Navigation.tsx`, bottom nav 5 item |
| AI Coach tombol mengambang global | Done | `AiFloatingButton.tsx`; ada tautan sidebar tambahan (bukan pengganti FAB) |
| Dashboard + level/XP/achievement menonjol | Done | `DashboardPage.tsx`, `HeroStage.tsx` |
| Ganti fokus → arsip program lama | Done | `POST /programs/:id/approve` mengarsipkan program aktif lain dalam transaksi |
| Satu tujuan utama + pendukung | Done | `UserGoal`, route goals |
| Program disusun AI, bisa diedit sebelum simpan | Partial | Generate → draft → approve; edit per hari ada; belum ada test E2E |
| Perubahan besar perlu approval | Done | Program `approve`; target nutrisi `apply/:recommendationId` |
| Live Workout logging, timer, autosave, resume, finish | Partial | Logging/timer/resume server ada; autosave lokal + status sync belum |
| Free Workout tercatat, tidak mengubah program | Done | `isFreeWorkout`, `programId=null` |
| Detail latihan standar | Done | `WorkoutSet` (reps/load/duration/distance) |
| Saran beban/progresi = saran | Done | AI banner + feedback endpoint |
| Substitusi perlu persetujuan | Done | `POST /exercises/:id/substitute` hanya mengembalikan proposal (`requiresApproval: true`) |
| Sesi terlewat: skip/reschedule/adapt | Partial | `missed` endpoint ada; UI terbatas |
| Food Scanner draft → edit → konfirmasi | Done | `FoodScanRecord.status`, `POST /confirm` |
| Detail nutrisi dapat dipilih | Partial | Target menyimpan kalori/makro; preferensi detail belum eksplisit |
| Target nutrisi AI usul → user setuju | Done | Proposal = `AiRecommendation` pending; apply membuat target aktif |
| Recovery adaptif + check-in | Partial | `computeRecovery` deterministik; versioning belum |
| AI Safety Guard bukan diagnosis | Partial | Copy & `SafetyAlert`; belum ada regression suite |
| Return-to-training bertahap | Partial | `return-training` module ada |
| Gamification: XP hanya milestone, tanpa negatif | Done | `xp.ts` menolak amount ≤ 0; unique ledger |
| Habits fleksibel, rest day tidak memutus streak | Done | `habits/routes.ts` (streak per `scheduleDays`) |
| Analitik dengan periode pembanding | Partial | Analytics routes ada; pembanding eksplisit belum diaudit |
| Privasi: consent, hapus histori, hapus akun, cabut integrasi | Partial | Consent/revoke/soft-delete ada; consent version & purge SLA belum |
| Wearable arsitektur + izin | Partial | `wearable` module + consent check; belum ada provider nyata |
| PWA mobile-first, manual tetap jalan saat AI gagal | Done | Offline banner, AI 503 degradation |
| Auth Google + email/password | Partial | Email/password jalan; Google butuh kredensial |
| Scope tidak diklaim selesai jika belum dibangun | Done | Status di dokumen ini |

### §4 State global per layar

**Partial.** Yang sudah ada: `OfflineBanner`, error/empty state di banyak halaman,
skeleton loading, i18n ID/EN, focus ring, `prefers-reduced-motion`.
Belum: audit formal tiap layar untuk *unsaved changes*, *permission denied*,
*data freshness*, dan *retry* yang konsisten. Tidak ada checklist per layar.

### §5 Alur fitur

| Sub-bagian | Status | Catatan |
|---|---|---|
| 5.1 Onboarding & profil | Partial | Onboarding multi-step + resume dari profil; belum ada test refresh/resume otomatis |
| 5.2 Fokus, goal, program | Partial | Status draft/active/archived + change log; kolom `version` eksplisit belum ada |
| 5.3 Workout / Live Workout | Partial | Resume sesi, pause, finish confirmation; autosave lokal + indikator sync belum |
| 5.4 Nutrition & Food Scanner | Done | Draft → edit → confirm; confidence; koreksi item |
| 5.5 Nutrition targets | Partial | Proposal → approval → target aktif; `status`/`version`/`approvalTimestamp` belum jadi kolom |
| 5.6 Recovery & Safety | Partial | Skor + `dataQuality` + faktor; `algorithmVersion`/input coverage belum jadi kolom |
| 5.7 AI Coach | Partial | `AiRecommendation` confidence/status/requiresApproval; rationale ada di JSON; model/policy version & evidence refs belum |
| 5.8 Gamification | Done | Level deterministik, XP append-only + unique, recompute |
| 5.9 Habits | Done | Schedule, streak, rest day, edit/delete |
| 5.10 Progress/analytics | Partial | Agregasi timezone-aware; belum ada test untuk koreksi histori |
| 5.11 Notifications | Partial | Preferensi per kategori; quiet hours & delivery idempotent belum diaudit |
| 5.12 Privacy & integrasi | Partial | Consent/revoke/deletion ada; consent version & purge/retention belum |

### §6 Kontrak data & API

| Butir | Status | Bukti |
|---|---|---|
| REST `/api/v1`, JSON, UTC ISO-8601 | Done | `app.ts`, `lib/time.ts` |
| Error `{code,message,request_id,details?}` | **Done (baru)** | `error-handler.ts`, unit test |
| Ownership check server-side | Done | Semua query memakai `userId` dari token |
| Idempotency create/confirm/complete | **Partial (baru)** | 7 endpoint; belum semua POST |
| Cursor pagination | Partial | `/workouts/history`; endpoint lain masih limit |
| OpenAPI | **Partial (baru)** | `backend/openapi.yaml` — 10 path inti; endpoint lain menyusul |
| Rate limit | Done | `rate-limit.ts` (general, auth, AI) |

### §7 Model data minimum

**Partial.** Hampir semua entitas ada. Kekurangan yang teridentifikasi:
`NutritionTarget` belum punya `status/version/approvalAt/source` eksplisit;
`UserConsent` belum punya `policyVersion`; `AiRecommendation` belum punya
`rationale/evidenceRefs/modelVersion/uncertainty` sebagai kolom;
`RecoveryLog` belum punya `algorithmVersion/inputCoverage`.

### §8 Traceability

| ID | Status | Bukti / catatan |
|---|---|---|
| TR-01 ganti fokus arsipkan lama | Done (kode) / Partial (test) | Transaksi approve; E2E otomatis belum |
| TR-02 approval perubahan besar | Done (kode) / Partial (test) | Approve program, apply target |
| TR-03 autosave/resume | Partial | Resume server; autosave lokal belum |
| TR-04 tidak ada set duplikat | **Partial → membaik** | Idempotency set/complete + reuse sesi aktif; uji beban belum |
| TR-05 scan selalu draft sampai confirm | Done | Status `analyzed` → `confirmed` |
| TR-06 target nutrisi perlu approval | Done | Recommendation pending → apply |
| TR-07 AI confidence/reason/evidence | Partial | Confidence + reasoning; evidence belum schema |
| TR-08 AI tidak commit tanpa aksi | Done | Hanya endpoint apply/approve yang mengubah state |
| TR-09 Recovery bukan diagnosis | Partial | Copy + safety alert; belum regression suite |
| TR-10 XP hanya milestone, no negative | **Done (baru)** | amount>0, unique ledger, recompute |
| TR-11 Rest day tidak memutus streak | Done (kode) / Partial (test) | Streak per schedule |
| TR-12 AI outage tidak blokir manual | Done | 503 `AI_UNAVAILABLE` + UI manual |
| TR-13 Revocation menghentikan integrasi | Partial | `revokedAt` dicek di ingest; test kontrak belum |
| TR-14 Deletion tidak resurrect | Partial | Soft delete + purge; uji stale device belum |
| TR-15 Cross-user isolation | Done (kode) / Partial (test) | Ownership filter; belum ada IDOR suite |

### §9 Test matrix

| Jenis | Status | Catatan |
|---|---|---|
| Unit | **Partial (baru)** | 14 test: timezone, XP, recovery, fingerprint, error envelope |
| Integration | Gap | Belum ada (butuh DB test terisolasi) |
| E2E | Partial | Script Playwright manual (12 route + 4 flow), tidak di CI |
| Safety | Gap | Belum ada suite red-flag |
| Security | Gap | Belum ada suite IDOR/XSS/CSRF/prompt injection |
| Accessibility | Partial | Focus ring/reduced motion; belum audit keyboard per layar |
| Platform | Partial | Diuji Chromium mobile/desktop; Safari/PWA belum |
| Recovery/backup | Gap | Belum ada uji restore/rollback |

### §10 Rencana implementasi

Fondasi, workout, program, nutrition, AI, recovery, habits, privacy, notifications
sudah ada sebagai fitur. Urutan checkpoint belum dijalankan formal; tidak ada
dokumen demo per checkpoint.

### §12 Definition of Done

**Partial.** Alur utama lulus smoke, tetapi DoD penuh belum terpenuhi karena
integration/E2E/security/accessibility suite belum lengkap dan beberapa kolom
approval/version belum ada.

### §13 TBD yang masih terbuka

- Provider/model AI text & vision, biaya, latency, retensi, lokasi pemrosesan.
- Auth/email provider, hosting, database/object storage/queue/push provider.
- Formula Recovery Score final, ambang adaptif, safety taxonomy, red-flag copy.
- Final ERD, retensi, deletion SLA, backup/RPO/RTO.
- PWA/browser matrix, push/background guarantees.
- SLO, rate limit, AI budget, telemetry provider.
- Kebijakan foto makanan/tubuh/wearable.

### §14 Checklist rilis

| Butir | Status |
|---|---|
| Tidak ada cross-user access | Partial (kode; belum ada suite IDOR) |
| Tidak ada data loss saat refresh/offline/retry/resume | Partial |
| Migrasi & restore diuji | Gap |
| AI output divalidasi; approval server-side | Partial |
| Safety scenario lulus | Gap |
| Consent/revoke/deletion/retensi diuji | Partial |
| Log tidak berisi data sensitif/secret | Partial (log request tanpa body) |
| Accessibility & platform smoke | Partial |
| Error/empty/loading/offline tersedia | Partial |
| TBD kritis ditutup | Gap |
| Release notes/rollback/support | Gap |

---

## 3. Gap tersisa & prioritas

1. **OpenAPI** sudah ada untuk 10 path inti; lengkapi sisa endpoint (habits, recovery, AI, privacy, notifications).
2. **Integration test** dengan database terisolasi: idempotency replay, approval
   ganda, set duplikat, ownership/IDOR.
3. **Autosave lokal Live Workout** + indikator sync/pending.
4. **Kolom approval/version**: `NutritionTarget`, `UserConsent`, `AiRecommendation`,
   `RecoveryLog`.
5. **Safety regression suite** (red flag, permintaan diagnosis, data minim).
6. **Audit state per layar** (unsaved changes, permission denied, data freshness).
7. **Notifikasi**: quiet hours, delivery idempotent, pembatalan.
8. **Deletion/retensi**: purge nyata + uji perangkat lama.
9. **Accessibility**: keyboard-only + screen reader per layar.
10. **CI**: jalankan `tsc`, `npm test`, dan smoke Playwright otomatis.

---

## 4. Cara menjalankan verifikasi

```bash
# backend
cd backend
npm test                     # 14 unit test
npx tsc --noEmit

# frontend
cd frontend
npx tsc --noEmit
npx vite build

# smoke UI (butuh API + web hidup, Playwright di root repo)
cd ..
node verify-final.mjs        # 12 route
node verify-redesign.mjs     # 4 alur fungsional
```

Hasil terakhir: unit **14/14**, route **12/12**, alur **4/4**, 0 error console.

---

## 5. Catatan jujur

Dokumen ini adalah audit, bukan sertifikasi. Bagian yang ditandai **Partial**
berarti fitur ada tetapi belum memenuhi seluruh acceptance criteria atau belum
diuji otomatis. Bagian **Gap** berarti belum dibangun. Jangan menandai rilis
production sebelum gap prioritas 1–6 ditutup.
