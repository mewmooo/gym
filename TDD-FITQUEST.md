# TECHNICAL DESIGN DOCUMENT (TDD)
# FITQUEST

**Versi:** 1.0
**Status:** Technical Architecture Draft
**Referensi:** FitQuest PRD v1.0

---

## 1. TECHNICAL OVERVIEW

### 1.1 Tujuan Dokumen

Dokumen ini menjadi pedoman teknis untuk membangun FitQuest berdasarkan kebutuhan produk yang telah ditetapkan.

TDD mencakup:

- Arsitektur aplikasi.
- Teknologi yang digunakan.
- Struktur frontend dan backend.
- Database design.
- API specification.
- AI integration architecture.
- Authentication dan authorization.
- Data synchronization.
- Security.
- Error handling.
- Deployment.
- Testing strategy.

### 1.2 Architectural Principles

FitQuest menggunakan prinsip:

- **Modular Monolith.**
- **API-First Development.**
- **Separation of Concerns.**
- **Database as Source of Truth.**
- **AI as an Independent Service Layer.**
- **Secure by Default.**
- **Responsive and Mobile-First.**
- **Incremental Development.**

### 1.3 Architecture Decision

Rekomendasi arsitektur awal adalah **Modular Monolith**.

Artinya, frontend dan backend memiliki pemisahan yang jelas, tetapi backend masih berada dalam satu aplikasi dengan modul-modul terstruktur.

Pendekatan ini lebih mudah dikembangkan dan dipelihara daripada langsung menggunakan microservices.

Jika jumlah pengguna dan kebutuhan sistem meningkat, modul tertentu dapat dipisahkan menjadi service tersendiri.

---

## 2. TECHNOLOGY STACK

Stack berikut merupakan rekomendasi teknis awal.

| Layer | Teknologi | Tanggung Jawab |
| --- | --- | --- |
| Frontend | React + Vite | User interface |
| Language | TypeScript | Type safety |
| Styling | Tailwind CSS | Styling |
| UI Components | Reusable component system | Konsistensi UI |
| State | TanStack Query + Zustand | Server dan client state |
| Routing | React Router | Navigasi |
| Backend | Node.js + Express | REST API |
| Language Backend | TypeScript | Business logic |
| Database | PostgreSQL | Data persistence |
| ORM | Prisma | Database access |
| Validation | Zod | Validasi data |
| Authentication | Auth provider / backend session | Identitas pengguna |
| AI Integration | AI Gateway | Komunikasi dengan model AI |
| Image Storage | S3-compatible storage | Foto makanan |
| Background Jobs | Redis + BullMQ | Pekerjaan asynchronous |
| PWA | Service Worker + Web App Manifest | Instalasi dan caching |
| Testing | Vitest + Playwright | Unit dan E2E testing |

Pemilihan layanan hosting, penyedia autentikasi, dan AI Gateway akan divalidasi sebelum deployment produksi.

---

## 3. SYSTEM ARCHITECTURE

### 3.1 High-Level Architecture

```mermaid
flowchart TB
    U[User]
    subgraph Client["Frontend Layer"]
        FE[React + Vite PWA]
        STATE[State Management]
        CACHE[Local Cache]
    end
    subgraph Backend["Backend Layer"]
        API[REST API]
        AUTH[Authentication]
        CORE[Business Logic]
        AI[AI Orchestration]
        JOB[Background Jobs]
    end
    subgraph Data["Data Layer"]
        DB[(PostgreSQL)]
        REDIS[(Redis)]
        STORAGE[Object Storage]
    end
    subgraph External["External Services"]
        MODEL[AI Models]
        GOOGLE[Google OAuth]
        HEALTH[Health Integrations]
        PUSH[Push Notification]
    end
    U --> FE
    FE --> STATE
    FE --> CACHE
    FE --> API
    API --> AUTH
    API --> CORE
    CORE --> DB
    CORE --> STORAGE
    CORE --> AI
    AI --> MODEL
    JOB --> REDIS
    JOB --> DB
    JOB --> PUSH
    AUTH --> GOOGLE
    API --> HEALTH
```

### 3.2 Architecture Responsibilities

**Frontend**

Bertanggung jawab terhadap:

- Menampilkan halaman aplikasi.
- Mengelola interaksi pengguna.
- Menampilkan data dari API.
- Mengelola form.
- Menampilkan grafik.
- Menampilkan Live Workout.
- Mengelola pengalaman PWA.
- Menyediakan cache dan mekanisme retry.

Frontend tidak boleh menyimpan API key AI atau menjalankan business logic yang membutuhkan otorisasi sensitif.

**Backend**

Bertanggung jawab terhadap:

- Authentication.
- Authorization.
- Validasi request.
- Business logic.
- Database access.
- AI orchestration.
- File upload.
- Data synchronization.
- Notification scheduling.

**Database**

PostgreSQL menjadi sumber kebenaran utama seluruh data pengguna.

**AI Layer**

AI Gateway mengelola komunikasi antara backend dan model AI.

Semua permintaan AI harus melalui backend, bukan langsung dari browser.

---

## 4. FRONTEND ARCHITECTURE

### 4.1 Folder Structure

Rekomendasi struktur frontend:

```text
fitquest/
└── frontend/
    ├── public/
    │   ├── icons/
    │   ├── images/
    │   └── manifest.webmanifest
    │
    ├── src/
    │   ├── app/
    │   │   ├── App.tsx
    │   │   ├── router.tsx
    │   │   └── providers.tsx
    │   │
    │   ├── assets/
    │   │
    │   ├── components/
    │   │   ├── ui/
    │   │   ├── layout/
    │   │   ├── charts/
    │   │   ├── feedback/
    │   │   └── shared/
    │   │
    │   ├── features/
    │   │   ├── auth/
    │   │   ├── onboarding/
    │   │   ├── dashboard/
    │   │   ├── profile/
    │   │   ├── goals/
    │   │   ├── fitness-focus/
    │   │   ├── workout/
    │   │   ├── live-workout/
    │   │   ├── nutrition/
    │   │   ├── food-scanner/
    │   │   ├── recovery/
    │   │   ├── safety/
    │   │   ├── ai-coach/
    │   │   ├── achievements/
    │   │   ├── habits/
    │   │   ├── analytics/
    │   │   └── notifications/
    │   │
    │   ├── hooks/
    │   ├── lib/
    │   ├── services/
    │   ├── store/
    │   ├── types/
    │   ├── utils/
    │   └── styles/
    │
    ├── package.json
    └── vite.config.ts
```

### 4.2 Feature-Based Architecture

Setiap fitur memiliki struktur internal sendiri.

Contoh:

```text
features/
└── workout/
    ├── components/
    ├── hooks/
    ├── pages/
    ├── services/
    ├── types/
    ├── utils/
    └── index.ts
```

Tujuannya:

- Mengurangi ketergantungan antarfitur.
- Memudahkan pengembangan paralel.
- Mempermudah testing.
- Menghindari satu file yang terlalu besar.
- Memudahkan penambahan fitur baru.

### 4.3 Routing

Rute utama:

| Route | Page |
| --- | --- |
| `/login` | Login |
| `/register` | Register |
| `/onboarding` | Onboarding |
| `/home` | Dashboard |
| `/workout` | Workout |
| `/workout/program/:id` | Program Detail |
| `/workout/session/:id` | Live Workout |
| `/workout/history` | Workout History |
| `/nutrition` | Nutrition |
| `/nutrition/scanner` | Food Scanner |
| `/progress` | Progress Analytics |
| `/profile` | Profile |
| `/profile/goals` | Goal Management |
| `/profile/settings` | Settings |
| `/ai-coach` | AI Coach |
| `/achievements` | Achievement Gallery |

Route harus dilindungi berdasarkan status autentikasi dan hak akses.

### 4.4 State Management

Gunakan dua pendekatan:

**TanStack Query**

- Data pengguna dari server.
- Workout history.
- Nutrition logs.
- Analytics.
- Achievement.
- AI conversation history.

**Zustand**

- Status Live Workout sementara.
- UI state.
- Modal.
- Timer.
- Preferensi tampilan.
- State interaksi lokal.

Jangan menyimpan seluruh database pengguna ke dalam satu global state.

---

## 5. BACKEND ARCHITECTURE

### 5.1 Folder Structure

```text
backend/
├── src/
│   ├── app.ts
│   ├── server.ts
│   │
│   ├── config/
│   │   ├── database.ts
│   │   ├── env.ts
│   │   ├── redis.ts
│   │   └── storage.ts
│   │
│   ├── middleware/
│   │   ├── authenticate.ts
│   │   ├── authorize.ts
│   │   ├── error-handler.ts
│   │   ├── rate-limit.ts
│   │   └── validate.ts
│   │
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── profiles/
│   │   ├── goals/
│   │   ├── fitness-focus/
│   │   ├── workout/
│   │   ├── exercises/
│   │   ├── nutrition/
│   │   ├── food-scanner/
│   │   ├── recovery/
│   │   ├── safety/
│   │   ├── ai-coach/
│   │   ├── achievements/
│   │   ├── habits/
│   │   ├── analytics/
│   │   ├── notifications/
│   │   └── synchronization/
│   │
│   ├── integrations/
│   │   ├── ai/
│   │   ├── google/
│   │   ├── storage/
│   │   ├── health/
│   │   └── notifications/
│   │
│   ├── jobs/
│   ├── shared/
│   └── utils/
│
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│
├── tests/
├── package.json
└── tsconfig.json
```

### 5.2 Module Responsibilities

| Module | Tanggung Jawab |
| --- | --- |
| Auth | Registrasi, login, session |
| Users | Identitas pengguna |
| Profiles | Data profil |
| Goals | Target kebugaran |
| Fitness Focus | Pengelolaan fokus |
| Workout | Program dan sesi |
| Exercises | Katalog gerakan |
| Nutrition | Catatan nutrisi |
| Food Scanner | Analisis foto makanan |
| Recovery | Recovery Score |
| Safety | Deteksi risiko dan peringatan |
| AI Coach | Percakapan dan rekomendasi |
| Achievements | Badge, milestone, XP |
| Habits | Kebiasaan harian |
| Analytics | Agregasi dan statistik |
| Notifications | Pengingat |
| Synchronization | Sinkronisasi data |

Setiap module sebaiknya memiliki:

- Controller.
- Service.
- Repository jika dibutuhkan.
- Schema validation.
- DTO.
- Types.
- Tests.

Controller menangani HTTP. Service menangani business logic. Repository menangani akses data.

---

## 6. DATABASE DESIGN

### 6.1 Database Principles

PostgreSQL digunakan sebagai database utama.

Prinsip:

- Setiap tabel memiliki primary key.
- Foreign key menjaga integritas relasi.
- User-owned data memiliki `user_id`.
- Timestamp menggunakan format UTC.
- Data yang perlu dipertahankan tidak dihapus secara sembarangan.
- Riwayat perubahan penting dicatat.
- Indeks digunakan untuk query yang sering dilakukan.

### 6.2 Main Database Entities

#### A. User dan Profile

| Table | Kolom Utama |
| --- | --- |
| `users` | id, email, password_hash, created_at |
| `user_profiles` | user_id, name, birth_date, height, weight |
| `user_preferences` | user_id, units, timezone, nutrition_detail |
| `user_consents` | user_id, consent_type, granted_at |
| `user_integrations` | user_id, provider, permissions |

#### B. Fitness Focus dan Goals

| Table | Kolom Utama |
| --- | --- |
| `fitness_focuses` | id, name, description |
| `user_fitness_focuses` | id, user_id, focus_id, started_at, ended_at |
| `user_goals` | id, user_id, title, goal_type, target_value, status |
| `goal_progress` | id, goal_id, current_value, recorded_at |

Riwayat fokus harus disimpan agar pengguna dapat kembali ke fokus sebelumnya.

#### C. Workout

| Table | Kolom Utama |
| --- | --- |
| `exercises` | id, name, category, equipment |
| `workout_programs` | id, user_id, focus_id, name, status |
| `workout_days` | id, program_id, day_number |
| `workout_exercises` | id, workout_day_id, exercise_id, position |
| `workout_sessions` | id, user_id, program_id, started_at, finished_at |
| `workout_session_exercises` | id, session_id, exercise_id |
| `workout_sets` | id, session_exercise_id, reps, load, duration |
| `personal_records` | id, user_id, exercise_id, record_type, value |
| `workout_change_logs` | id, session_id, changed_by, change_data |

#### D. Nutrition

| Table | Kolom Utama |
| --- | --- |
| `food_items` | id, name, calories, protein, carbs, fat |
| `food_favorites` | id, user_id, food_item_id |
| `nutrition_logs` | id, user_id, logged_at, meal_type |
| `nutrition_log_items` | id, nutrition_log_id, food_item_id, quantity |
| `nutrition_targets` | id, user_id, calories, protein, carbs, fat |
| `nutrition_target_history` | id, target_id, effective_at |
| `food_scan_records` | id, user_id, image_key, confidence, result_data |

#### E. Recovery dan Safety

| Table | Kolom Utama |
| --- | --- |
| `recovery_logs` | id, user_id, score, recorded_at |
| `recovery_factors` | id, recovery_log_id, factor, value |
| `readiness_checkins` | id, user_id, answers, created_at |
| `physical_complaints` | id, user_id, body_area, description |
| `safety_alerts` | id, user_id, severity, recommendation, status |

#### F. AI Coach

| Table | Kolom Utama |
| --- | --- |
| `ai_conversations` | id, user_id, title, status |
| `ai_messages` | id, conversation_id, role, content |
| `ai_memories` | id, user_id, category, memory_data |
| `ai_recommendations` | id, user_id, type, recommendation_data |
| `ai_feedback` | id, recommendation_id, decision, feedback |

#### G. Gamification

| Table | Kolom Utama |
| --- | --- |
| `achievements` | id, name, difficulty, xp_reward |
| `user_achievements` | id, user_id, achievement_id, unlocked_at |
| `xp_transactions` | id, user_id, amount, source_type, source_id |
| `user_levels` | user_id, total_xp, current_level |

#### H. Habits dan Notifications

| Table | Kolom Utama |
| --- | --- |
| `habits` | id, user_id, name, habit_type, configuration |
| `habit_logs` | id, habit_id, value, completed_at |
| `notifications` | id, user_id, type, content, scheduled_at |
| `notification_preferences` | id, user_id, category, enabled |

### 6.3 Important Database Rules

- Semua data personal harus memiliki relasi kepemilikan yang jelas.
- User tidak boleh membaca data pengguna lain.
- Workout history tidak boleh hilang saat focus berubah.
- Achievement yang sudah didapat harus tetap tersimpan.
- XP harus memiliki transaction history.
- Perubahan data latihan harus memperbarui analytics.
- Perubahan data yang memengaruhi achievement harus menjalankan mekanisme evaluasi ulang.
- Foto makanan harus disimpan di object storage, bukan sebagai file besar di PostgreSQL.
- AI memory harus dipisahkan dari riwayat chat mentah.
- Data yang dihapus harus mengikuti kebijakan penghapusan dan retensi yang ditetapkan.

---

## 7. API DESIGN

### 7.1 API Convention

Base URL:

```text
/api/v1
```

Format response:

```json
{
  "success": true,
  "data": {},
  "message": "Request successful"
}
```

Format error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data"
  }
}
```

Gunakan HTTP status code yang sesuai.

### 7.2 Authentication API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| POST | `/auth/register` | Registrasi |
| POST | `/auth/login` | Login |
| POST | `/auth/logout` | Logout |
| POST | `/auth/refresh` | Refresh session |
| POST | `/auth/google` | Google authentication |
| POST | `/auth/forgot-password` | Password reset |

### 7.3 Profile API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/profile` | Ambil profil |
| PUT | `/profile` | Perbarui profil |
| GET | `/profile/preferences` | Ambil preferensi |
| PUT | `/profile/preferences` | Perbarui preferensi |

### 7.4 Fitness Focus dan Goals API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/fitness-focuses` | Daftar fokus |
| GET | `/fitness-focuses/current` | Fokus aktif |
| POST | `/fitness-focuses/switch` | Ganti fokus |
| GET | `/goals` | Daftar tujuan |
| POST | `/goals` | Buat tujuan |
| PATCH | `/goals/:id` | Perbarui tujuan |
| DELETE | `/goals/:id` | Hapus tujuan |
| GET | `/goals/:id/progress` | Progress tujuan |

### 7.5 Workout API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/workouts/programs` | Daftar program |
| POST | `/workouts/programs` | Buat program |
| GET | `/workouts/programs/:id` | Detail program |
| PATCH | `/workouts/programs/:id` | Edit program |
| POST | `/workouts/sessions` | Mulai sesi |
| GET | `/workouts/sessions/:id` | Detail sesi |
| PATCH | `/workouts/sessions/:id` | Perbarui sesi |
| POST | `/workouts/sessions/:id/sets` | Tambah set |
| PATCH | `/workouts/sets/:id` | Edit set |
| DELETE | `/workouts/sets/:id` | Hapus set |
| POST | `/workouts/sessions/:id/finish` | Selesaikan sesi |
| GET | `/workouts/history` | Riwayat latihan |
| GET | `/workouts/personal-records` | Daftar PR |

### 7.6 Nutrition API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/nutrition/journal` | Nutrition journal |
| POST | `/nutrition/logs` | Tambah makanan |
| PATCH | `/nutrition/logs/:id` | Edit catatan |
| DELETE | `/nutrition/logs/:id` | Hapus catatan |
| POST | `/nutrition/scanner/upload` | Upload foto |
| POST | `/nutrition/scanner/analyze` | Analisis makanan |
| GET | `/nutrition/favorites` | Daftar favorit |
| POST | `/nutrition/favorites` | Tambah favorit |
| GET | `/nutrition/targets` | Target nutrisi |
| POST | `/nutrition/targets/propose` | Minta rekomendasi target |

### 7.7 Recovery dan Safety API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| POST | `/recovery/checkins` | Kirim check-in |
| GET | `/recovery/score` | Ambil Recovery Score |
| GET | `/recovery/history` | Riwayat recovery |
| POST | `/safety/evaluate` | Evaluasi risiko |
| GET | `/safety/alerts` | Daftar peringatan |
| PATCH | `/safety/alerts/:id` | Perbarui status |

### 7.8 AI Coach API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/ai/conversations` | Daftar percakapan |
| POST | `/ai/conversations` | Buat percakapan |
| GET | `/ai/conversations/:id` | Detail percakapan |
| POST | `/ai/conversations/:id/messages` | Kirim pesan |
| PATCH | `/ai/conversations/:id` | Update percakapan |
| DELETE | `/ai/conversations/:id` | Hapus percakapan |
| GET | `/ai/memories` | Daftar memori |
| DELETE | `/ai/memories/:id` | Hapus memori |
| POST | `/ai/recommendations/:id/feedback` | Feedback rekomendasi |

### 7.9 Gamification API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/achievements` | Achievement list |
| GET | `/achievements/me` | Achievement pengguna |
| GET | `/gamification/profile` | Level dan XP |
| GET | `/gamification/xp-history` | Riwayat XP |

XP hanya dapat ditambahkan melalui proses achievement yang tervalidasi di backend.

### 7.10 Habit dan Analytics API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/habits` | Daftar habit |
| POST | `/habits` | Buat habit |
| PATCH | `/habits/:id` | Edit habit |
| DELETE | `/habits/:id` | Hapus habit |
| POST | `/habits/:id/logs` | Catat habit |
| GET | `/analytics/overview` | Ringkasan |
| GET | `/analytics/workout` | Workout analytics |
| GET | `/analytics/nutrition` | Nutrition analytics |
| GET | `/analytics/recovery` | Recovery analytics |
| GET | `/analytics/goals` | Goal analytics |

---

## 8. AI SYSTEM ARCHITECTURE

### 8.1 AI Gateway

Semua komunikasi AI melewati AI Gateway pada backend.

Tanggung jawab:

- Memilih model.
- Mengatur prompt.
- Mengambil konteks pengguna.
- Memvalidasi output.
- Mengelola timeout.
- Mengelola retry.
- Mengatur penggunaan token.
- Mencatat metadata request.

API key harus berada pada environment backend.

### 8.2 AI Domain Separation

AI dipisahkan menjadi beberapa domain.

**Workout Planning**

Input:

- Fitness focus.
- Goals.
- Profile.
- Schedule.
- Equipment.
- Training history.

Output:

- Program latihan.
- Weekly schedule.
- Exercise selection.
- Training recommendation.

**Performance Analysis**

Input:

- Workout history.
- Sets.
- Reps.
- Load.
- PR.
- Training frequency.

Output:

- Performance insights.
- Progression suggestions.
- Deload recommendations.
- Performance trends.

**Nutrition Agent**

Input:

- Profile.
- Goals.
- Activity.
- Nutrition history.
- Food preferences.

Output:

- Calorie target proposal.
- Macro target proposal.
- Nutrition insights.
- Food recommendations.

**Food Vision Agent**

Input:

- Food image.
- User clarification.
- Food references.

Output:

- Food identification.
- Portion estimate.
- Macro estimate.
- Confidence.
- Clarification questions.

**Recovery Agent**

Input:

- Training history.
- Readiness check-in.
- Sleep information.
- Wearable data if authorized.

Output:

- Recovery assessment.
- Readiness recommendation.
- Training adjustment proposal.

**Safety Agent**

Input:

- Physical complaints.
- Exercise context.
- User-reported symptoms.

Output:

- Risk warnings.
- Safer alternatives.
- Recommended action.
- Escalation guidance.

**Conversational Coach**

Input:

- User message.
- Relevant conversation history.
- User memory.
- Relevant FitQuest data.

Output:

- Contextual response.
- Recommendation.
- Follow-up question.
- Structured insight card.

### 8.3 AI Context Retrieval

Setiap pesan AI tidak perlu mengirim seluruh database atau seluruh riwayat chat.

Gunakan context retrieval:

1. Identifikasi maksud pengguna.
2. Tentukan data yang relevan.
3. Ambil ringkasan dan data terstruktur.
4. Ambil memori percakapan yang relevan.
5. Susun context.
6. Kirim ke model AI.
7. Validasi hasil.
8. Simpan respons dan metadata.

Data hanya boleh diambil sesuai izin dan kepemilikan pengguna.

### 8.4 Structured AI Output

AI harus menghasilkan struktur data yang dapat divalidasi.

Contoh:

```json
{
  "type": "workout_recommendation",
  "confidence": "medium",
  "summary": "Reduce training volume",
  "reasoning": [
    "Recent training volume increased",
    "User reported fatigue"
  ],
  "recommendations": [
    {
      "action": "reduce_volume",
      "description": "Reduce working sets"
    }
  ],
  "requires_approval": true
}
```

Backend harus memvalidasi struktur dan nilai output sebelum disimpan atau ditampilkan.

### 8.5 AI Approval Policy

| Jenis Tindakan | Persetujuan |
| --- | --- |
| Insight dan analisis | Tidak |
| Rekomendasi latihan | Tidak, hanya saran |
| Perubahan kecil yang sudah diotorisasi | Mengikuti preferensi pengguna |
| Perubahan besar program | Ya |
| Perubahan target nutrisi utama | Ya |
| Penggantian exercise | Ya |
| Penambahan habit | Ya |
| Safety-related program changes | Ya |
| Penghapusan data | Ya |

AI tidak boleh mengeksekusi perubahan penting hanya berdasarkan teks rekomendasi model.

Backend harus memastikan pengguna benar-benar menyetujui tindakan tersebut.

---

## 9. FOOD SCANNER PIPELINE

### 9.1 Processing Flow

```mermaid
flowchart TD
    A[Upload Food Image]
    B[Validate Image]
    C[Store Image]
    D[Send to Vision Model]
    E[Identify Food]
    F[Estimate Composition and Portion]
    G[Calculate Nutrition]
    H[Confidence Evaluation]
    I{Enough Information?}
    J[Ask Clarification]
    K[User Correction]
    L[User Confirmation]
    M[Save Nutrition Journal]
    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
    H --> I
    I -- No --> J
    J --> K
    I -- Yes --> L
    K --> L
    L --> M
```

### 9.2 Image Validation

Sebelum gambar diproses:

- Periksa format.
- Periksa ukuran.
- Batasi dimensi.
- Validasi MIME type.
- Tolak file yang tidak sesuai.
- Optimalkan gambar jika diperlukan.

### 9.3 Confidence Handling

Confidence tidak boleh hanya berupa angka yang dibuat tanpa dasar.

Sistem perlu menggabungkan:

- Kualitas gambar.
- Keyakinan identifikasi makanan.
- Ketidakpastian porsi.
- Ketidakpastian komposisi.
- Konsistensi estimasi nutrisi.

Jika informasi penting tidak jelas, sistem mengajukan pertanyaan.

### 9.4 Nutrition Calculation

Jika tersedia database makanan yang relevan, gunakan data tersebut untuk menghitung estimasi nutrisi.

AI berfungsi membantu mengenali makanan dan memperkirakan porsi, sedangkan perhitungan nutrisi harus memiliki sumber data dan formula yang dapat ditelusuri.

---

## 10. RECOVERY SCORE ENGINE

### 10.1 Design

Recovery Score dihitung oleh backend berdasarkan data terstruktur.

AI berfungsi membantu interpretasi dan rekomendasi, bukan menjadi satu-satunya sumber nilai.

### 10.2 Input Factors

- Training load.
- Training frequency.
- Recent performance.
- User fatigue.
- Sleep quality.
- Muscle soreness.
- Optional wearable indicators.

### 10.3 Output

```json
{
  "score": 72,
  "readiness": "moderate",
  "factors": [
    {
      "name": "training_load",
      "status": "elevated"
    },
    {
      "name": "sleep",
      "status": "good"
    }
  ],
  "recommendation": "moderate_training"
}
```

Nilai tersebut hanya ilustrasi format, bukan formula final atau standar medis.

### 10.4 Important Rules

- Jangan memberikan skor dengan presisi palsu jika data minim.
- Tampilkan status `insufficient_data` apabila diperlukan.
- Bedakan data aktual dan data yang dilaporkan pengguna.
- Jangan menggunakan Recovery Score sebagai diagnosis.
- Jangan menjadikan satu indikator wearable sebagai penentu tunggal.
- Formula final harus diuji dan dikalibrasi sebelum digunakan secara luas.

---

## 11. LIVE WORKOUT ENGINE

### 11.1 Session State

Status sesi:

- `NOT_STARTED`
- `ACTIVE`
- `PAUSED`
- `COMPLETED`
- `ABANDONED`

### 11.2 State Transition

```mermaid
stateDiagram-v2
    [*] --> NOT_STARTED
    NOT_STARTED --> ACTIVE
    ACTIVE --> PAUSED
    PAUSED --> ACTIVE
    ACTIVE --> COMPLETED
    ACTIVE --> ABANDONED
    PAUSED --> ABANDONED
    COMPLETED --> [*]
    ABANDONED --> [*]
```

### 11.3 Auto-Save

Setiap perubahan penting harus disimpan:

- Session started.
- Exercise added.
- Set completed.
- Set edited.
- Session paused.
- Session resumed.
- Session finished.

Gunakan **idempotency key** untuk mencegah duplikasi request ketika jaringan terputus dan pengguna melakukan retry.

### 11.4 Timer

Timer harus memiliki sumber waktu yang konsisten.

Jangan hanya mengandalkan interval JavaScript yang berjalan di browser karena timer dapat tertunda ketika aplikasi berada di background.

Simpan timestamp mulai dan durasi target, lalu hitung kembali waktu tersisa saat aplikasi aktif kembali.

---

## 12. GAMIFICATION ENGINE

### 12.1 XP Calculation

XP diberikan melalui achievement.

Contoh konfigurasi:

| Difficulty | XP |
| --- | --- |
| Easy | Konfigurasi |
| Medium | Konfigurasi |
| Hard | Konfigurasi |
| Rare | Konfigurasi |

Nilai final belum ditetapkan.

### 12.2 Achievement Validation

Alur:

1. Workout atau habit disimpan.
2. Backend memeriksa achievement yang relevan.
3. Backend mengevaluasi syarat.
4. Achievement yang memenuhi syarat ditandai selesai.
5. XP transaction dibuat.
6. Global XP diperbarui.
7. Level dihitung.
8. Notification dikirim.

### 12.3 Anti-Duplicate

Setiap achievement hanya dapat memberikan reward satu kali kecuali achievement tersebut secara eksplisit dirancang berulang.

Gunakan unique constraint pada user dan achievement untuk achievement sekali selesai.

XP tidak boleh diberikan langsung oleh frontend.

---

## 13. SYNCHRONIZATION AND OFFLINE STRATEGY

### 13.1 Cloud Sync

PostgreSQL menjadi sumber kebenaran utama.

Perubahan lokal disinkronkan melalui API.

### 13.2 Offline-Capable Features

Fitur yang direkomendasikan tetap dapat berjalan dengan data lokal sementara:

- Live Workout logging.
- Habit logging.
- Draft nutrition log.
- Tampilan data yang telah di-cache.

### 13.3 Synchronization Flow

1. Pengguna melakukan perubahan.
2. Perubahan disimpan sementara.
3. Sistem menandai data sebagai pending sync.
4. Sistem mencoba mengirim data ke backend.
5. Backend memvalidasi dan menyimpan.
6. Frontend memperbarui status sinkronisasi.

### 13.4 Conflict Handling

Untuk konflik:

- Data yang memiliki riwayat perubahan harus direkonsiliasi.
- Jangan menghapus perubahan pengguna secara diam-diam.
- Gunakan versioning pada entitas penting.
- Tampilkan konflik apabila keputusan otomatis tidak aman.

---

## 14. SECURITY DESIGN

### 14.1 Authentication

- Password hashing dengan algoritma modern seperti Argon2id.
- Session management yang aman.
- Refresh token rotation jika menggunakan token.
- Secure cookie jika menggunakan cookie-based session.
- Proteksi brute-force.
- OAuth state validation.

### 14.2 Authorization

- Semua resource milik pengguna harus diverifikasi melalui backend.
- Jangan mempercayai `user_id` yang dikirim dari frontend sebagai bukti kepemilikan.

### 14.3 API Security

- Request validation.
- Rate limiting.
- CORS configuration.
- Secure headers.
- Input sanitization.
- File upload validation.
- Protection against IDOR.
- Audit logging untuk operasi sensitif.

### 14.4 AI Security

- API key hanya di backend.
- Prompt injection handling.
- Structured output validation.
- Context isolation antar pengguna.
- Pembatasan tool execution.
- AI tidak memiliki akses langsung tanpa batas ke database.
- Setiap perubahan data harus melewati business logic.

### 14.5 Privacy

- Data pengguna tidak boleh tercampur.
- AI hanya menerima data yang diperlukan.
- Memori dapat dikelola pengguna.
- Penghapusan data harus mencakup sumber penyimpanan yang relevan.
- Integrasi wearable mengikuti izin pengguna.

---

## 15. NOTIFICATION ARCHITECTURE

### 15.1 Notification Flow

1. Sistem menerima event.
2. Backend mengevaluasi aturan notifikasi.
3. Sistem memeriksa preferensi pengguna.
4. Notification job dijadwalkan.
5. Notification service mengirim notifikasi jika didukung.
6. Status pengiriman dicatat.

### 15.2 Notification Categories

- Workout.
- Nutrition.
- Habit.
- Recovery.
- AI Insights.
- Achievements.
- Goals.

### 15.3 Delivery

Gunakan kombinasi:

- In-app notification.
- Web Push jika tersedia.
- Reminder berbasis aplikasi.

Notifikasi harus tetap dapat dikelola pengguna.

---

## 16. ERROR HANDLING

### 16.1 Standard Error Categories

| Code | Keterangan |
| --- | --- |
| `AUTH_ERROR` | Kesalahan autentikasi |
| `VALIDATION_ERROR` | Input tidak valid |
| `NOT_FOUND` | Data tidak ditemukan |
| `FORBIDDEN` | Akses tidak diizinkan |
| `RATE_LIMITED` | Batas request tercapai |
| `AI_UNAVAILABLE` | Layanan AI tidak tersedia |
| `AI_INVALID_OUTPUT` | Output AI tidak valid |
| `STORAGE_ERROR` | Kegagalan penyimpanan |
| `SYNC_CONFLICT` | Konflik sinkronisasi |
| `INTERNAL_ERROR` | Kesalahan server |

### 16.2 AI Failure

Jika AI gagal:

- Tampilkan pesan yang jelas.
- Jangan kehilangan input pengguna.
- Sediakan retry.
- Gunakan fallback manual jika memungkinkan.
- Jangan menyimpan hasil AI yang belum tervalidasi.

### 16.3 Logging

Log harus mencakup:

- Timestamp.
- Request ID.
- Module.
- Error code.
- Status.
- Durasi proses.

Jangan memasukkan password, API key, atau data sensitif ke log.

---

## 17. TESTING STRATEGY

### 17.1 Unit Testing

Uji:

- XP calculation.
- Level calculation.
- Nutrition calculation.
- Recovery calculation.
- Workout state transition.
- Goal progress.
- Achievement conditions.

### 17.2 Integration Testing

Uji:

- Authentication dengan database.
- Workout API.
- Nutrition API.
- AI Gateway.
- File storage.
- Notification service.
- Data synchronization.

### 17.3 End-to-End Testing

Skenario utama:

- Registrasi dan onboarding.
- Membuat program latihan.
- Melakukan Live Workout.
- Mengedit workout history.
- Mengunggah foto makanan.
- Mengonfirmasi hasil Food Scanner.
- Melihat Recovery Score.
- Menggunakan AI Coach.
- Mendapatkan achievement.
- Mengganti fitness focus.
- Kembali berlatih setelah jeda.
- Mengakses akun dari perangkat lain.

### 17.4 Security Testing

- Authentication bypass.
- IDOR.
- SQL injection.
- XSS.
- CSRF jika relevan dengan model autentikasi.
- File upload abuse.
- Rate limit bypass.
- Data leakage antar pengguna.

### 17.5 AI Evaluation

AI harus diuji menggunakan kumpulan kasus yang terkontrol.

Contoh:

- Food recognition untuk makanan Indonesia.
- Estimasi porsi.
- Ketepatan rekomendasi workout.
- Penanganan data yang tidak cukup.
- Penanganan keluhan fisik.
- Konsistensi memori.
- Kepatuhan terhadap approval policy.

---

## 18. DEPLOYMENT ARCHITECTURE

### 18.1 Environments

Pisahkan:

- Development.
- Testing / Staging.
- Production.

Setiap environment memiliki konfigurasi dan kredensial terpisah.

### 18.2 Deployment Components

| Component | Kebutuhan |
| --- | --- |
| Frontend | Static hosting |
| Backend | Node.js hosting |
| Database | PostgreSQL |
| Cache | Redis |
| Storage | Object storage |
| AI Gateway | Backend integration |
| Background Worker | Job processor |

### 18.3 Environment Variables

Contoh:

```env
NODE_ENV=
PORT=
DATABASE_URL=
REDIS_URL=
JWT_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
AI_GATEWAY_URL=
AI_API_KEY=
AI_MODEL=
STORAGE_ENDPOINT=
STORAGE_BUCKET=
STORAGE_ACCESS_KEY=
STORAGE_SECRET_KEY=
```

File `.env` tidak boleh dimasukkan ke Git.

Sediakan `.env.example` tanpa kredensial asli.

---

## 19. IMPLEMENTATION ROADMAP

**Stage 1 – Foundation**

- Setup repository.
- Setup frontend.
- Setup backend.
- Setup database.
- Authentication.
- User profile.
- Application shell.
- Navigation.

**Stage 2 – Fitness Core**

- Fitness focus.
- Goal management.
- Exercise library.
- Workout program.
- Weekly schedule.

**Stage 3 – Workout Engine**

- Live Workout.
- Session state.
- Set logging.
- Rest timer.
- Auto-save.
- Workout history.
- Personal Records.

**Stage 4 – Nutrition Engine**

- Nutrition Journal.
- Food database.
- Food Scanner.
- Food favorites.
- Nutrition targets.
- Food history.

**Stage 5 – AI Layer**

- AI Gateway.
- AI Coach.
- Context retrieval.
- AI memory.
- Workout planning.
- Nutrition recommendations.
- Recovery.
- Safety Guard.

**Stage 6 – Gamification**

- Global XP.
- Level.
- Achievement.
- Habit tracking.
- Achievement notifications.

**Stage 7 – Analytics and Integrations**

- Progress Analytics.
- Cloud synchronization.
- PWA.
- Notifications.
- Wearable preparation.
- Privacy management.

**Stage 8 – Quality and Release**

- Security testing.
- AI evaluation.
- Performance testing.
- Responsive testing.
- Production deployment.

---

## 20. TECHNICAL DECISIONS TO VALIDATE

Sebelum produksi, beberapa hal harus diuji:

- Apakah 9Router menyediakan API vision yang sesuai?
- Model AI apa yang paling cocok untuk Food Scanner?
- Apakah penyedia AI mendukung structured output yang stabil?
- Penyedia hosting mana yang paling sesuai?
- Penyedia PostgreSQL dan object storage mana yang akan digunakan?
- Mekanisme Google OAuth mana yang akan digunakan?
- Apakah integrasi HealthKit dan Health Connect dapat dilakukan melalui pendekatan PWA, atau memerlukan aplikasi native/bridge?
- Bagaimana formula Recovery Score akan dikalibrasi?
- Bagaimana formula XP dan level ditentukan?
- Berapa batas penggunaan AI dan strategi pengendalian biaya?

---

## 21. FINAL TECHNICAL DIRECTION

FitQuest dibangun menggunakan pendekatan **Modular Monolith** dengan frontend React, backend Node.js, dan PostgreSQL sebagai database utama.

AI ditempatkan pada lapisan terpisah melalui AI Gateway agar dapat diganti, diuji, dan dikembangkan tanpa mengubah keseluruhan sistem.

Setiap modul memiliki tanggung jawab yang jelas. Workout, nutrition, recovery, safety, gamification, analytics, dan AI Coach saling terhubung melalui backend dan database terpusat.

Sistem harus tetap dapat menjalankan fitur inti tanpa ketergantungan penuh pada AI.

Technical Principle:

> Build a reliable fitness platform first, then make it intelligent through contextual AI.
