# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# FITQUEST

**Versi:** 1.0
**Status:** Draft – Hasil Brainstorming Produk
**Kategori:** AI-Powered Fitness & Nutrition Platform
**Platform:** Responsive Web Application + Progressive Web App (PWA)

---

## 1. Product Overview

### 1.1 Deskripsi Produk

FitQuest adalah platform fitness dan kesehatan berbasis web yang menggabungkan workout tracking, nutrition tracking, artificial intelligence (AI), recovery monitoring, personal analytics, dan gamifikasi dengan pendekatan Role-Playing Game (RPG).

FitQuest dirancang untuk menjadi pendamping kebugaran pribadi yang mampu memahami kondisi, tujuan, kebiasaan, dan perkembangan pengguna.

Berbeda dari aplikasi fitness konvensional yang hanya menyediakan jadwal latihan dan pencatatan aktivitas, FitQuest memiliki AI Coach yang terintegrasi dengan seluruh sistem.

AI tidak hanya memberikan rekomendasi berdasarkan informasi umum, tetapi juga menggunakan data aktual pengguna seperti:

- Riwayat latihan dan performa.
- Target dan fokus kebugaran.
- Riwayat nutrisi dan kebiasaan makan.
- Recovery dan kondisi tubuh.
- Konsistensi aktivitas.
- Pencapaian dan perkembangan jangka panjang.

Seluruh informasi tersebut digunakan untuk menghasilkan rekomendasi yang semakin relevan seiring bertambahnya data pengguna.

### 1.2 Visi Produk

Menjadi platform fitness personal yang menggabungkan kecerdasan buatan, pencatatan perkembangan, dan gamifikasi untuk membantu pengguna mencapai tujuan kebugaran secara konsisten, terukur, adaptif, dan aman.

### 1.3 Masalah yang Ingin Diselesaikan

1. Program latihan sering kali tidak menyesuaikan perubahan kemampuan dan kondisi pengguna.
2. Pengguna kesulitan mengetahui apakah latihan yang dilakukan sudah memberikan perkembangan.
3. Pencatatan latihan dan nutrisi sering dilakukan secara terpisah.
4. Pengguna kesulitan menentukan kebutuhan kalori dan makronutrisi yang sesuai.
5. Banyak aplikasi tidak mempertimbangkan recovery secara menyeluruh.
6. Pengguna yang berhenti berlatih sering kesulitan memulai kembali.
7. Kurangnya motivasi jangka panjang dalam menjalankan rutinitas kebugaran.
8. Rekomendasi fitness sering tidak mempertimbangkan riwayat dan preferensi individual.

### 1.4 Solusi

FitQuest menyediakan satu ekosistem fitness yang memiliki:

- AI Coach terintegrasi.
- Personalized Workout Plan.
- Live Workout Tracking.
- AI Food Scanner.
- Nutrition Tracking.
- Adaptive Recovery System.
- AI Safety Guard.
- Progress Analytics.
- RPG Gamification.
- Habit Tracking.
- Long-Term AI Memory.

---

## 2. Product Goals

### 2.1 Tujuan Utama

- Membantu pengguna membuat dan menjalankan program latihan yang sesuai dengan kebutuhan.
- Mengelola perkembangan fitness secara berkelanjutan.
- Mempermudah pencatatan makanan dan kebutuhan nutrisi.
- Memberikan rekomendasi berdasarkan data aktual pengguna.
- Membantu pengguna memahami recovery dan kesiapan latihan.
- Meningkatkan konsistensi melalui sistem pencapaian dan gamifikasi.
- Mempertahankan riwayat perkembangan meskipun pengguna berganti tujuan atau berhenti berlatih.

### 2.2 Target Pengguna

Target utama FitQuest adalah:

- Pemula yang baru memulai fitness.
- Pengguna gym yang ingin meningkatkan massa otot.
- Pengguna yang berfokus pada kekuatan.
- Pengguna calisthenics.
- Pengguna yang ingin menurunkan berat badan.
- Pengguna yang ingin meningkatkan endurance dan kondisi fisik.
- Pengguna berpengalaman yang membutuhkan pencatatan dan analisis perkembangan.

### 2.3 Prinsip Produk

- **Adaptive:** Sistem menyesuaikan rekomendasi berdasarkan perkembangan pengguna.
- **User Control:** Pengguna tetap memiliki kendali atas keputusan penting.
- **Data-Driven:** Rekomendasi didasarkan pada data yang tersedia.
- **Progress Preservation:** Riwayat dan pencapaian tidak hilang ketika tujuan berubah.
- **Safety First:** Keselamatan pengguna lebih penting daripada mengejar target.
- **Gamified Experience:** Perkembangan ditampilkan melalui pengalaman visual seperti game.
- **AI Integration:** AI menjadi bagian dari keseluruhan pengalaman, bukan fitur terpisah.

---

## 3. Platform dan Navigation

### 3.1 Platform

FitQuest dikembangkan sebagai Responsive Web Application dengan dukungan Progressive Web App (PWA).

Platform harus mendukung:

- Desktop.
- Tablet.
- Smartphone.
- Instalasi sebagai PWA jika browser dan perangkat mendukung.
- Sinkronisasi data antardevice.
- Tampilan yang menyesuaikan ukuran layar.

Perlu diperhatikan bahwa kemampuan background timer, push notification, dan integrasi perangkat pada PWA dapat berbeda berdasarkan browser dan sistem operasi. Khususnya pada iOS, fitur tersebut perlu diuji pada perangkat sebenarnya.

### 3.2 Navigation Structure

FitQuest menggunakan Bottom Navigation dengan lima menu utama.

| Menu | Fungsi |
| --- | --- |
| Home | Dashboard dan ringkasan aktivitas |
| Workout | Program dan pencatatan latihan |
| Nutrition | Makanan, kalori, dan makronutrisi |
| Progress | Statistik, grafik, dan pencapaian |
| Profile | Profil, target, pengaturan, dan privasi |

AI Coach tersedia melalui floating AI button yang dapat diakses dari seluruh halaman.

AI Coach akan dibuka dalam tampilan full-screen chat.

---

## 4. User Account dan Onboarding

### 4.1 Authentication

Metode autentikasi:

- Google Sign-In.
- Email dan Password.

Sistem harus mendukung:

- Registrasi akun.
- Login.
- Logout.
- Password reset.
- Pengelolaan sesi.
- Sinkronisasi akun antardevice.

### 4.2 User Profile

Informasi profil yang dapat digunakan dalam perhitungan dan rekomendasi:

- Nama pengguna.
- Usia atau tanggal lahir.
- Tinggi badan.
- Berat badan.
- Jenis kelamin biologis jika diperlukan untuk estimasi fisiologis.
- Tingkat aktivitas.
- Pengalaman latihan.
- Tujuan fitness.
- Preferensi latihan.
- Ketersediaan waktu.
- Peralatan yang dimiliki.
- Preferensi nutrisi.

Pengguna dapat mengubah informasi profil kapan saja.

Informasi sensitif dan data yang tidak diperlukan tidak boleh dikumpulkan secara berlebihan.

### 4.3 Adaptive Onboarding

Onboarding menggunakan pendekatan AI Adaptive.

Alur:

1. Pengguna membuat akun.
2. Pengguna mengisi informasi dasar.
3. Pengguna menentukan tujuan utama.
4. AI mengajukan pertanyaan lanjutan berdasarkan jawaban.
5. AI memahami pengalaman, jadwal, preferensi, dan kemampuan pengguna.
6. AI menyusun rekomendasi awal.
7. Pengguna meninjau dan menyetujui konfigurasi awal.
8. Pengguna masuk ke dashboard FitQuest.

Onboarding tidak harus menanyakan seluruh informasi sekaligus. Pertanyaan tambahan hanya muncul ketika diperlukan.

---

## 5. Fitness Focus dan Goal Management

### 5.1 Fitness Focus

Pengguna dapat menentukan fokus kebugaran yang ingin dijalankan.

Contoh:

- Bodybuilding / Hypertrophy.
- Strength Training.
- Calisthenics.
- Fat Loss.
- Endurance.
- Conditioning.
- General Fitness.
- Custom Focus.

Fokus bukan pilihan permanen. Pengguna dapat menggantinya kapan saja.

### 5.2 Focus Switching

Ketika pengguna mengganti fokus:

- Program sebelumnya diarsipkan.
- Riwayat latihan tetap tersimpan.
- Pencapaian sebelumnya tetap dipertahankan.
- AI membaca data historis yang relevan.
- AI mengevaluasi kondisi dan kemampuan terkini.
- AI menyusun program baru berdasarkan fokus terbaru.
- AI tidak boleh menganggap kemampuan pengguna masih sama dengan performa terakhir pada fokus sebelumnya.

Ketika pengguna kembali ke fokus lama, AI dapat menggunakan riwayat sebagai referensi, tetapi tetap perlu mempertimbangkan kondisi terkini.

### 5.3 Goal Management

FitQuest menggunakan sistem:

- Satu primary goal.
- Beberapa supporting goals.

Setiap tujuan memiliki:

- Nama tujuan.
- Deskripsi.
- Target.
- Periode pencapaian.
- Progress tracker.
- Status.
- Evaluasi AI.

Pengguna dapat mengubah tujuan kapan saja.

Perubahan tujuan diterapkan secara langsung pada arah perencanaan. Program latihan yang terdampak kemudian disesuaikan melalui mekanisme persetujuan perubahan program yang relevan.

### 5.4 Physical Progress

Progress utama berfokus pada performa.

Contoh:

- Bench press.
- Squat.
- Deadlift.
- Pull-up.
- Push-up.
- Running distance.
- Running pace.
- Training volume.

Berat badan, ukuran tubuh, dan foto perkembangan menjadi metrik tambahan yang bersifat opsional.

---

## 6. Personalized Workout Plan

### 6.1 Program Generator

AI membuat program latihan berdasarkan:

- Fitness focus.
- Primary goal.
- Supporting goals.
- Pengalaman latihan.
- Kemampuan saat ini.
- Riwayat latihan.
- Jadwal pengguna.
- Durasi latihan.
- Peralatan yang tersedia.
- Recovery.
- Preferensi latihan.

### 6.2 Weekly Schedule

Sistem menggunakan pendekatan kolaboratif antara pengguna dan AI.

Alur:

1. AI menganalisis kebutuhan pengguna.
2. AI mengusulkan jadwal mingguan.
3. Pengguna meninjau jadwal.
4. Pengguna dapat mengubah hari atau aktivitas.
5. Jadwal disimpan setelah disetujui.

Jadwal mingguan dapat disesuaikan kembali berdasarkan kondisi harian.

### 6.3 Adaptive Daily Adjustment

AI dapat menyarankan penyesuaian seperti:

- Mengurangi volume latihan.
- Mengurangi intensitas.
- Mengganti latihan.
- Memindahkan jadwal.
- Menambahkan recovery.
- Mengubah target latihan.

Penyesuaian kecil dapat dilakukan secara otomatis sesuai batas yang disetujui pengguna.

Perubahan besar terhadap struktur program memerlukan persetujuan pengguna.

### 6.4 Missed Workout

Ketika pengguna melewatkan sesi latihan, sistem tidak langsung mengubah jadwal.

Pengguna dapat memilih:

- Melewati sesi.
- Menjadwalkan ulang.
- Meminta AI menyesuaikan jadwal.

### 6.5 Exercise Substitution

Jika latihan tidak dapat dilakukan karena peralatan tidak tersedia, keterbatasan kemampuan, atau kondisi tertentu:

1. Pengguna melaporkan kendala.
2. AI menganalisis kebutuhan gerakan.
3. AI menawarkan alternatif.
4. Pengguna menyetujui atau memilih alternatif lain.

---

## 7. Live Workout

### 7.1 Overview

Live Workout adalah fitur pencatatan latihan secara langsung.

Pengguna dapat memulai sesi, mencatat set, mengelola waktu istirahat, dan menyelesaikan latihan dalam satu alur.

### 7.2 Session Flow

1. Pengguna membuka menu Workout.
2. Pengguna memilih program atau Free Workout.
3. Pengguna menekan Start Workout.
4. Sistem membuka Live Workout.
5. Pengguna mencatat aktivitas dan set.
6. AI memberikan rekomendasi kontekstual.
7. Pengguna menyelesaikan sesi.
8. Sistem menampilkan Workout Summary.

### 7.3 Adaptive Live Workout UI

Tampilan menyesuaikan jenis aktivitas.

**Untuk weight training:**

- Nama latihan.
- Target set.
- Repetisi.
- Beban.
- Riwayat performa.
- Set yang telah selesai.
- Rest timer.

**Untuk cardio:**

- Jenis aktivitas.
- Durasi.
- Jarak jika tersedia.
- Pace atau intensitas.
- Catatan aktivitas.

**Untuk mobility:**

- Nama aktivitas.
- Durasi.
- Jumlah repetisi jika relevan.
- Status penyelesaian.

### 7.4 Set Logging

Data standar yang dicatat:

- Exercise.
- Sets.
- Reps.
- Load.
- Duration jika relevan.
- Catatan tambahan.

AI dapat memberikan rekomendasi target sebelum sesi dimulai.

Setelah pengguna mencatat set, AI dapat memperbarui rekomendasi berdasarkan performa terbaru.

Pengguna dapat mengubah atau mengabaikan rekomendasi.

### 7.5 Rest Timer

Sistem menggunakan Automatic + Manual Control.

Fitur:

- Timer otomatis setelah set selesai.
- Skip timer.
- Tambah waktu.
- Kurangi waktu.
- Mulai ulang timer.
- Pengaturan durasi istirahat.

### 7.6 Session Interruption

Jika pengguna meninggalkan halaman atau aplikasi:

- Sesi disimpan secara otomatis.
- Sistem berusaha mempertahankan status sesi.
- Pengguna dapat melanjutkan sesi.
- Timer dan notifikasi mengikuti kemampuan browser/perangkat.
- Sistem harus menghindari kehilangan data ketika koneksi terputus.

### 7.7 Free Workout

Pengguna dapat melakukan latihan di luar program utama.

Free Workout mendukung:

- Penambahan aktivitas secara bebas.
- Beberapa jenis aktivitas dalam satu sesi.
- Pencatatan masing-masing aktivitas secara terpisah.
- Penyimpanan ke riwayat latihan.

Aktivitas Free Workout masuk ke analisis performa dan recovery, tetapi tidak otomatis mengubah program utama.

### 7.8 Finish Workout

Saat pengguna menyelesaikan sesi:

- Sistem meminta konfirmasi.
- Sistem membuat ringkasan.
- Latihan yang belum selesai otomatis ditandai tidak selesai.
- Data disimpan ke riwayat.
- Analytics diperbarui.
- AI dapat memberikan evaluasi sesi.

---

## 8. Workout History dan Performance Tracking

### 8.1 Workout History

Menampilkan riwayat latihan dalam format timeline.

Setiap sesi memiliki halaman detail.

Informasi:

- Tanggal.
- Durasi.
- Jenis latihan.
- Daftar exercise.
- Sets dan reps.
- Beban.
- Catatan.
- Status sesi.

### 8.2 Data Correction

Pengguna dapat:

- Mengedit sesi.
- Mengedit exercise.
- Mengedit set.
- Menghapus data.
- Mengubah catatan.

Perubahan dicatat dalam change history.

Ketika data diubah, statistik, pencapaian, dan XP terkait harus dihitung ulang secara konsisten.

### 8.3 Personal Records

Sistem mendeteksi Personal Records secara otomatis berdasarkan data latihan.

Contoh:

- Beban tertinggi.
- Repetisi terbanyak.
- Volume tertinggi.
- Jarak terjauh.
- Durasi terbaik.
- Pace terbaik.

Sistem harus membedakan:

- Best Personal Record.
- Current Performance.

PR tidak boleh hilang hanya karena performa pengguna menurun.

AI dapat menganalisis perkembangan PR dan memberikan insight.

---

## 9. AI Food Scanner dan Nutrition Tracking

### 9.1 AI Food Scanner

Fitur utama untuk membantu pengguna mencatat makanan melalui foto.

Sistem harus memprioritaskan pengenalan makanan Indonesia.

Contoh makanan:

- Nasi goreng.
- Ayam geprek.
- Nasi padang.
- Soto ayam.
- Bakso.
- Mie ayam.
- Pecel.
- Tempe.
- Tahu.
- Berbagai lauk dan makanan rumahan.

### 9.2 Food Recognition Flow

1. Pengguna mengambil atau mengunggah foto.
2. AI menganalisis makanan.
3. AI mengidentifikasi komposisi makanan.
4. AI memperkirakan ukuran porsi.
5. AI menghitung estimasi kalori dan makronutrisi.
6. AI menampilkan tingkat confidence.
7. Jika diperlukan, AI mengajukan pertanyaan klarifikasi.
8. Pengguna mengoreksi hasil.
9. Pengguna mengonfirmasi.
10. Data disimpan ke Nutrition Journal.

Estimasi AI tidak boleh ditampilkan sebagai angka yang pasti apabila informasi porsi atau komposisi belum diketahui.

### 9.3 Nutrition Information

Informasi yang dapat ditampilkan:

- Nama makanan.
- Ukuran porsi.
- Kalori.
- Protein.
- Karbohidrat.
- Lemak.
- Komposisi makanan.
- Tingkat confidence.

### 9.4 Nutrition Detail Settings

Pengguna dapat memilih tingkat detail:

- Calories Only.
- Calories + Macros.
- Full Nutrition Details.

Pengaturan ini dapat diubah kapan saja.

### 9.5 Food History dan Favorites

FitQuest menyimpan:

- Riwayat makanan.
- Menu favorit.
- Kombinasi makanan.
- Frekuensi konsumsi.
- Preferensi makanan.

AI mempelajari kebiasaan makanan untuk mempercepat proses pencatatan.

Pengguna tetap dapat mengubah nama makanan, komposisi, dan porsi.

### 9.6 Nutrition Journal

Nutrition Journal menampilkan:

- Daftar makanan harian.
- Total kalori.
- Protein.
- Karbohidrat.
- Lemak.
- Progress terhadap target.
- Riwayat harian.

Pengguna dapat menambahkan makanan melalui scanner atau pencatatan manual.

### 9.7 Nutrition Target

AI menentukan kebutuhan kalori dan makronutrisi berdasarkan:

- Profil pengguna.
- Aktivitas harian.
- Tujuan fitness.
- Berat badan.
- Riwayat nutrisi.
- Perkembangan aktual.

AI melakukan evaluasi berkala dan memberikan rekomendasi penyesuaian.

Perubahan target utama harus dijelaskan dan disetujui pengguna sebelum diterapkan.

### 9.8 Nutrition Recommendation

AI dapat memberikan:

- Rekomendasi makanan.
- Saran pemenuhan protein.
- Alternatif makanan.
- Saran porsi.
- Evaluasi pola konsumsi.
- Insight terhadap konsistensi nutrisi.

Rekomendasi harus mempertimbangkan preferensi, ketersediaan makanan, dan kebutuhan pengguna.

---

## 10. Recovery System

### 10.1 Recovery Score

FitQuest memiliki Recovery Score adaptif.

Data yang digunakan:

- Riwayat latihan.
- Volume dan intensitas latihan.
- Frekuensi latihan.
- Check-in pengguna.
- Kualitas istirahat yang dilaporkan.
- Data wearable jika tersedia dan diizinkan.

Skor harus memiliki penjelasan dan tidak boleh diperlakukan sebagai diagnosis medis.

### 10.2 Readiness Check-in

Check-in bersifat adaptif.

AI biasanya menanyakan satu pertanyaan utama, kemudian mengajukan pertanyaan lanjutan apabila diperlukan.

Contoh informasi:

- Tingkat kelelahan.
- Kualitas tidur.
- Nyeri atau ketidaknyamanan.
- Kondisi tubuh.
- Motivasi atau kesiapan latihan.

### 10.3 Recovery Recommendation

Ketika recovery rendah, FitQuest menampilkan satu rekomendasi utama dan alternatif.

Contoh:

- Melanjutkan latihan dengan intensitas lebih rendah.
- Mengganti latihan tertentu.
- Melakukan aktivitas ringan.
- Mengambil waktu pemulihan.

AI menjelaskan alasan rekomendasi dan pengguna tetap menentukan keputusan.

### 10.4 Wearable Integration

Arsitektur disiapkan untuk integrasi dengan:

- Apple Health.
- Health Connect.
- Perangkat wearable kompatibel.

Data hanya dapat digunakan setelah pengguna memberikan izin.

Ketersediaan integrasi bergantung pada dukungan API dan platform.

---

## 11. AI Safety Guard

### 11.1 Purpose

AI Safety Guard bertugas membantu mengenali keluhan dan potensi risiko ketika pengguna melakukan latihan.

### 11.2 Risk Detection

Contoh kondisi:

- Nyeri saat melakukan gerakan.
- Keluhan pada sendi.
- Penurunan performa yang tidak biasa.
- Kelelahan berlebihan.
- Ketidaknyamanan ketika melakukan exercise.

### 11.3 Safety Flow

1. Pengguna melaporkan keluhan atau AI menemukan pola yang perlu diperhatikan.
2. AI menganalisis informasi yang tersedia.
3. AI menjelaskan kemungkinan risiko dan keterbatasan analisisnya.
4. AI memberikan tindakan yang lebih aman.
5. AI menawarkan alternatif latihan.
6. Pengguna mengonfirmasi keputusan perubahan program.

Untuk gejala serius atau mengkhawatirkan, AI harus menyarankan penghentian aktivitas terkait dan mencari bantuan medis yang sesuai.

### 11.4 Safety Constraints

- AI tidak boleh memberikan diagnosis medis.
- AI tidak boleh menjamin suatu gerakan bebas risiko.
- AI tidak boleh mendorong pengguna melanjutkan latihan ketika terdapat tanda bahaya.
- AI tidak boleh mengubah program utama secara diam-diam.
- Rekomendasi harus menyertakan alasan dan tingkat keyakinan yang sesuai.

---

## 12. Adaptive Return-to-Training

### 12.1 Purpose

Membantu pengguna kembali berlatih setelah berhenti dalam waktu tertentu.

### 12.2 System Behavior

Ketika pengguna kembali:

1. Sistem mengenali adanya jeda latihan.
2. AI mengevaluasi riwayat dan kondisi terbaru.
3. AI meminta check-in tambahan jika diperlukan.
4. AI memperkirakan kemampuan terkini secara hati-hati.
5. AI mengusulkan program kembali berlatih.
6. Pengguna meninjau rekomendasi.
7. Program disesuaikan secara bertahap.

### 12.3 Progress Preservation

Sistem tetap mempertahankan:

- Workout history.
- Personal Records.
- Level.
- XP.
- Achievements.
- Goal history.
- Nutrition history.

AI menggunakan performa terbaru sebagai acuan, bukan langsung menggunakan kemampuan terbaik di masa lalu.

---

## 13. AI Coach

### 13.1 Overview

AI Coach merupakan pusat kecerdasan FitQuest.

AI Coach terintegrasi dengan seluruh fitur dan dapat memahami konteks data pengguna.

### 13.2 AI Coach Capabilities

AI dapat membantu:

- Menyusun program latihan.
- Menganalisis performa.
- Mengevaluasi recovery.
- Memberikan rekomendasi nutrisi.
- Menganalisis perkembangan.
- Menjawab pertanyaan fitness.
- Menyesuaikan program.
- Menjelaskan pencapaian.
- Membantu menentukan tindakan berikutnya.

### 13.3 AI Coach Interface

AI Coach menggunakan kombinasi:

- Chat Interface.
- Informational Cards.
- Dashboard Insights.

AI dapat menampilkan grafik, ringkasan statistik, rekomendasi, dan informasi relevan langsung di percakapan.

### 13.4 AI Memory

AI memiliki long-term conversational memory.

Sistem dapat mengingat konteks penting dari percakapan sebelumnya dan mengambil kembali informasi yang relevan ketika pengguna memulai percakapan baru.

Pengguna dapat:

- Melihat riwayat percakapan.
- Mencari percakapan.
- Mengelompokkan topik.
- Pin percakapan penting.
- Mengarsipkan percakapan.
- Menghapus riwayat tertentu.

### 13.5 AI Recommendation System

Setiap rekomendasi penting harus menyertakan:

- Rekomendasi.
- Alasan.
- Data pendukung.
- Confidence level: High, Medium, atau Low.
- Alternatif jika tersedia.

Jika data belum mencukupi, AI memberikan rekomendasi awal yang bersifat sementara dan meminta informasi tambahan.

### 13.6 User Rejection

Ketika pengguna menolak rekomendasi:

- AI memahami alasan penolakan.
- AI memberikan alternatif.
- AI mempertimbangkan preferensi tersebut pada rekomendasi berikutnya.

Penolakan tidak boleh dianggap sebagai kesalahan pengguna.

### 13.7 AI Proactivity

AI dapat memberikan insight dan peringatan secara proaktif.

Frekuensi ditentukan berdasarkan tingkat kepentingan, kondisi pengguna, dan preferensi notifikasi.

- Informasi mendesak: segera.
- Insight ringan: dirangkum secara berkala.

---

## 14. Gamification System

### 14.1 Purpose

Gamifikasi bertujuan meningkatkan motivasi dan konsistensi pengguna.

FitQuest menggunakan pendekatan RPG dengan elemen visual game.

### 14.2 Global Level

Setiap pengguna memiliki satu Global Account Level.

Level berlaku untuk seluruh fitness focus.

Pengguna tidak memiliki level terpisah untuk setiap jenis latihan.

### 14.3 XP System

- XP hanya diperoleh melalui achievement dan milestone.
- Aktivitas latihan biasa tidak secara langsung memberikan XP.
- Tidak ada pengurangan XP akibat istirahat, melewatkan latihan, atau mengalami penurunan performa.

### 14.4 Achievement System

Sistem menggunakan kombinasi:

- Fixed Achievements.
- AI Dynamic Achievements.

Contoh:

- First Workout.
- Training Consistency.
- Strength Milestone.
- Nutrition Consistency.
- Personal Record.
- Recovery Improvement.

AI dapat menyesuaikan milestone berdasarkan perkembangan dan kemampuan pengguna.

Achievement yang telah diselesaikan tetap tersimpan.

### 14.5 Achievement Difficulty

Setiap achievement memiliki tingkat kesulitan:

- Easy.
- Medium.
- Hard.
- Rare.

Jumlah XP ditentukan berdasarkan tingkat kesulitan.

### 14.6 Achievement Rewards

Ketika achievement tercapai:

- Popup muncul.
- Animasi reward ditampilkan.
- Badge diberikan.
- Nama dan deskripsi achievement ditampilkan.
- XP bonus ditambahkan.

### 14.7 Achievement Gallery

Menampilkan:

- Achievement terbuka.
- Achievement terkunci.
- Progress menuju achievement berikutnya.
- Riwayat pencapaian.
- Detail setiap achievement.

Sistem bersifat personal. Tidak ada leaderboard atau perbandingan pencapaian antar pengguna.

### 14.8 Quest System

Quest system tidak termasuk dalam FitQuest.

Tidak ada user-generated quest maupun AI-generated quest.

Gamifikasi berfokus pada achievement, milestone, level, dan XP.

---

## 15. Daily Habit Tracking

### 15.1 Habit Types

FitQuest menyediakan:

- Fitness Habits.
- User-Created Habits.

Contoh:

- Minum air.
- Tidur cukup.
- Stretching.
- Berjalan kaki.
- Membaca.
- Kebiasaan khusus pengguna.

### 15.2 Habit Configuration

Pengguna dapat menentukan jenis pencatatan:

- Checklist.
- Jumlah.
- Durasi.
- Target tertentu.
- Format lain yang relevan.

### 15.3 Habit Creation

Pengguna dapat membuat kebiasaan melalui:

- Template.
- Rekomendasi AI.
- Custom Habit.

AI hanya dapat menambahkan habit setelah mendapat persetujuan pengguna.

### 15.4 Streak

Sistem menggunakan flexible consistency-based streak.

Hari istirahat tidak otomatis memutus streak.

Perhitungan konsistensi harus mempertimbangkan jadwal dan frekuensi habit yang telah ditentukan.

---

## 16. Progress Analytics

### 16.1 Overview

Halaman Progress menjadi pusat visualisasi perkembangan pengguna.

### 16.2 Analytics Categories

**Workout Analytics**

- Training frequency.
- Training volume.
- Strength progression.
- Exercise performance.
- Personal Records.
- Workout consistency.

**Nutrition Analytics**

- Kalori harian.
- Protein.
- Karbohidrat.
- Lemak.
- Pola konsumsi.
- Perkembangan target nutrisi.

**Recovery Analytics**

- Recovery Score history.
- Kesiapan latihan.
- Pola istirahat.
- Hubungan recovery dengan performa.

**Habit Analytics**

- Habit completion.
- Consistency.
- Streak.
- Riwayat kebiasaan.

**Goal Analytics**

- Progress primary goal.
- Progress supporting goals.
- Perkembangan target.
- Hambatan pencapaian.

### 16.3 Visualization

Analytics menggunakan:

- Interactive Graphs.
- Filter periode.
- Perbandingan periode.
- Personal Record History.
- Progress Tracker.
- AI Insights.

Periode perbandingan dapat dipilih AI berdasarkan data yang paling relevan.

### 16.4 Body Progress

Pengguna dapat memilih untuk mencatat:

- Berat badan.
- Ukuran tubuh.
- Foto perkembangan.
- Kombinasi beberapa metode.
- Tidak menggunakan pengukuran tubuh sama sekali.

Frekuensi pengukuran ditentukan pengguna.

AI harus menganalisis tren dan tidak mengambil kesimpulan besar hanya dari satu pengukuran.

---

## 17. Dashboard dan UI/UX

### 17.1 Design Direction

FitQuest menggunakan visual game-inspired dengan pendekatan modern.

Karakter desain:

- Modern.
- Premium.
- Dynamic.
- Sporty.
- Gamified.
- Clean.
- Informative.

### 17.2 Dashboard Layout

Dashboard menggunakan fixed layout.

Komponen utama:

- User Greeting.
- Global Level.
- XP Progress.
- Achievement Highlight.
- Today's Workout.
- Recovery Score.
- Nutrition Summary.
- Daily Habits.
- AI Insights.

Statistik mendalam tersedia pada halaman masing-masing.

### 17.3 AI Floating Button

Floating AI button tersedia di seluruh halaman utama.

Ketika diklik, AI Coach terbuka dalam tampilan full-screen.

### 17.4 Responsive Behavior

Komponen harus menyesuaikan ukuran perangkat.

Prioritas pengalaman:

- Mobile-first interaction.
- Desktop productivity.
- Tablet compatibility.

---

## 18. Notification System

### 18.1 Notification Types

FitQuest menggunakan kombinasi pengingat manual dan rekomendasi AI.

Kategori:

- Workout Reminder.
- Nutrition Reminder.
- Habit Reminder.
- Recovery Alert.
- AI Insight.
- Achievement Notification.
- Goal Reminder.

### 18.2 Notification Controls

Pengguna dapat:

- Mengaktifkan notifikasi.
- Menonaktifkan notifikasi.
- Mengatur jadwal.
- Mengubah waktu.
- Menunda pengingat.
- Mengatur setiap kategori secara terpisah.

AI dapat menyarankan pengingat tambahan, tetapi pengguna tetap memiliki kontrol.

---

## 19. Data Synchronization dan Privacy

### 19.1 Cloud Synchronization

FitQuest menggunakan automatic cloud synchronization.

Data pengguna dapat diakses melalui perangkat yang login dengan akun yang sama.

Sistem harus memiliki mekanisme penanganan konflik ketika perubahan terjadi pada beberapa perangkat.

### 19.2 Manual Functionality

Ketika layanan AI tidak tersedia, fungsi utama tetap dapat digunakan secara manual.

Contoh:

- Workout logging.
- Nutrition logging.
- Habit tracking.
- Workout history.
- Progress viewing.

Fitur AI dapat dinonaktifkan sementara tanpa membuat seluruh aplikasi tidak dapat digunakan.

### 19.3 Privacy Controls

Pengguna memiliki kontrol terhadap penggunaan data.

Fitur:

- Pengaturan penggunaan data oleh AI.
- Pengelolaan riwayat percakapan.
- Penghapusan riwayat tertentu.
- Pengelolaan data profil.
- Penghapusan akun dan data terkait.

### 19.4 Data Export

Ekspor data tidak termasuk dalam kebutuhan produk yang telah disepakati.

---

## 20. Functional Requirements Summary

| ID | Modul | Requirement |
| --- | --- | --- |
| FR-01 | Authentication | Google dan Email/Password |
| FR-02 | Onboarding | AI Adaptive Onboarding |
| FR-03 | Profile | Pengelolaan profil pengguna |
| FR-04 | Fitness Focus | Penggantian fokus kapan saja |
| FR-05 | Goal | Primary dan Supporting Goals |
| FR-06 | Workout Plan | AI Personalized Workout Plan |
| FR-07 | Schedule | Weekly Schedule + Daily Adjustment |
| FR-08 | Live Workout | Pencatatan latihan real-time |
| FR-09 | Rest Timer | Otomatis dan manual |
| FR-10 | Workout History | Timeline dan detail sesi |
| FR-11 | Performance | PR dan current performance |
| FR-12 | Free Workout | Aktivitas di luar program |
| FR-13 | Food Scanner | Estimasi makanan dari foto |
| FR-14 | Nutrition | Nutrition Journal |
| FR-15 | Food Memory | Riwayat, favorit, pembelajaran AI |
| FR-16 | Nutrition Target | Profil + aktivitas + evaluasi AI |
| FR-17 | Recovery | Adaptive Recovery Score |
| FR-18 | Safety | AI Safety Guard |
| FR-19 | Return Training | Adaptive Return-to-Training |
| FR-20 | AI Coach | Chat dan integrasi data |
| FR-21 | AI Memory | Long-Term Conversational Memory |
| FR-22 | Gamification | Global Level dan XP |
| FR-23 | Achievement | Fixed + AI Dynamic |
| FR-24 | Habit | Custom Habit Tracking |
| FR-25 | Analytics | Visual Progress Analytics |
| FR-26 | Wearable | Persiapan integrasi perangkat |
| FR-27 | Notification | Manual + AI |
| FR-28 | Sync | Automatic Cloud Synchronization |
| FR-29 | Privacy | Kontrol data dan privasi |
| FR-30 | PWA | Responsive Web + PWA |

---

## 21. Non-Functional Requirements

### 21.1 Performance

- Navigasi halaman harus responsif.
- Data penting tidak boleh memerlukan pemanggilan AI untuk ditampilkan.
- Proses AI berjalan secara asynchronous.
- Loading state harus tersedia untuk proses yang membutuhkan waktu.
- Gambar makanan harus dioptimalkan sebelum diproses jika diperlukan.

### 21.2 Reliability

- Data latihan harus tersimpan secara konsisten.
- Sesi latihan harus memiliki mekanisme auto-save.
- Gangguan AI tidak boleh merusak data pengguna.
- Sinkronisasi harus memiliki penanganan konflik.
- Perubahan data harus dapat direkonsiliasi dengan analytics dan achievement.

### 21.3 Security

- Password harus disimpan menggunakan hashing yang aman.
- Autentikasi dan otorisasi harus diterapkan pada backend.
- Setiap pengguna hanya dapat mengakses datanya sendiri.
- API key AI tidak boleh disimpan pada frontend.
- Data sensitif harus dilindungi saat transit dan saat disimpan.
- Upload gambar harus divalidasi.
- Endpoint penting harus memiliki rate limiting.

### 21.4 Scalability

Arsitektur harus mendukung penambahan:

- Pengguna.
- Riwayat latihan.
- Riwayat makanan.
- Percakapan AI.
- Achievement.
- Integrasi wearable.
- Model AI baru.

### 21.5 Accessibility

- Kontras warna yang memadai.
- Ukuran teks terbaca.
- Navigasi yang konsisten.
- Elemen interaktif mudah digunakan.
- Informasi tidak hanya dibedakan menggunakan warna.

---

## 22. Recommended Technical Architecture

Bagian ini merupakan rekomendasi awal, bukan keputusan teknologi final.

### 22.1 Frontend

Rekomendasi:

- React.
- Vite.
- TypeScript.
- Tailwind CSS.
- Responsive Component System.
- PWA Support.

TypeScript direkomendasikan untuk menjaga konsistensi data pada aplikasi yang memiliki banyak modul.

### 22.2 Backend

Rekomendasi:

- Node.js.
- Express atau framework backend yang setara.
- REST API.
- Background Job Processing untuk proses tertentu.

Backend bertanggung jawab terhadap autentikasi, validasi, bisnis logika, integrasi AI, dan sinkronisasi data.

### 22.3 Database

Rekomendasi:

- PostgreSQL.

Database menyimpan:

- User.
- Profile.
- Fitness Focus.
- Goals.
- Workout Programs.
- Exercises.
- Workout Sessions.
- Workout Sets.
- Nutrition Logs.
- Food Favorites.
- Recovery Records.
- Habits.
- Achievements.
- XP Transactions.
- AI Conversations.
- User Preferences.

### 22.4 AI Integration

Integrasi AI menggunakan backend AI Gateway.

Kandidat yang pernah dipertimbangkan adalah 9Router.

Sebelum implementasi final, perlu diverifikasi:

- Ketersediaan API.
- Dukungan model vision.
- Dukungan multimodal.
- Context window.
- Latency.
- Rate limits.
- Harga penggunaan.
- Kebijakan penyimpanan data.
- Ketersediaan model cadangan.

AI harus dipisahkan menjadi beberapa domain logis:

- Workout Planning Agent.
- Performance Analysis Agent.
- Nutrition Agent.
- Food Vision Agent.
- Recovery Agent.
- Safety Agent.
- Conversational Coach.

Pemisahan ini merupakan pemisahan tanggung jawab sistem, bukan keharusan menggunakan model AI yang berbeda untuk setiap agent.

### 22.5 External Integrations

Potensi integrasi:

- Google Authentication.
- Apple Health.
- Health Connect.
- Wearable APIs.
- Notification Services.

Integrasi dilakukan berdasarkan ketersediaan API dan persetujuan pengguna.

---

## 23. Core Data Model

Entitas utama yang disarankan:

| Entity | Fungsi |
| --- | --- |
| users | Akun pengguna |
| user_profiles | Informasi profil |
| fitness_focuses | Fokus kebugaran |
| user_goals | Tujuan pengguna |
| workout_programs | Program latihan |
| workout_days | Jadwal latihan |
| exercises | Katalog latihan |
| workout_sessions | Sesi latihan |
| workout_sets | Detail set |
| personal_records | Rekor pribadi |
| food_items | Data makanan |
| food_favorites | Makanan favorit |
| nutrition_logs | Riwayat makanan |
| nutrition_targets | Target nutrisi |
| recovery_logs | Data recovery |
| habits | Daftar kebiasaan |
| habit_logs | Catatan habit |
| achievements | Definisi achievement |
| user_achievements | Achievement pengguna |
| xp_transactions | Riwayat perolehan XP |
| ai_conversations | Riwayat percakapan |
| ai_messages | Pesan AI dan pengguna |
| ai_memory | Memori jangka panjang |
| notifications | Pengingat dan notifikasi |
| user_preferences | Pengaturan pengguna |
| data_change_logs | Riwayat perubahan data |

Relasi dan struktur final perlu ditentukan pada tahap database design.

---

## 24. Main User Journey

### 24.1 First-Time User

Register → Onboarding → Profile Setup → Fitness Focus → Goal Selection → AI Assessment → Workout Plan → User Approval → Dashboard.

### 24.2 Daily Workout

Dashboard → Workout → Today's Program → Start Workout → Live Workout → Set Logging → AI Recommendation → Finish Workout → Summary → Progress Update.

### 24.3 Nutrition Tracking

Nutrition → Food Scanner → Upload Photo → AI Analysis → Confidence Evaluation → User Correction → Confirmation → Nutrition Journal → Nutrition Summary.

### 24.4 Recovery Evaluation

Dashboard → Recovery Score → Check-in → AI Evaluation → Recovery Recommendation → User Decision → Workout Adjustment if Applicable.

### 24.5 Change Fitness Focus

Profile / Workout → Change Focus → Archive Previous Program → AI Assessment → New Program Recommendation → User Approval → New Focus Dashboard.

### 24.6 Return After Break

Dashboard → Return Detection → Check-in → AI Capability Evaluation → Gradual Training Plan → User Approval → Resume Training.

---

## 25. Acceptance Criteria

FitQuest dianggap memenuhi kebutuhan produk utama apabila:

- Pengguna dapat membuat akun dan menyelesaikan onboarding.
- Pengguna dapat menentukan dan mengganti fitness focus.
- Penggantian fokus tidak menghapus riwayat dan pencapaian.
- AI dapat menghasilkan program berdasarkan data pengguna.
- Pengguna dapat mengelola jadwal mingguan.
- Pengguna dapat melakukan Live Workout.
- Set, repetisi, beban, dan durasi dapat dicatat.
- Sesi latihan dapat dipulihkan setelah interupsi sejauh didukung platform.
- Free Workout dapat dicatat tanpa mengubah program utama.
- Pengguna dapat mengedit dan menghapus riwayat latihan.
- AI Food Scanner dapat menganalisis foto dan memberikan estimasi.
- Pengguna dapat mengoreksi hasil scanner sebelum menyimpan.
- Riwayat dan favorit makanan tersedia.
- Target nutrisi dapat dievaluasi dan disarankan kembali oleh AI.
- Recovery Score dapat dihitung dari data yang tersedia.
- AI Safety Guard dapat memberikan peringatan dan alternatif.
- Pengguna dapat kembali berlatih melalui Adaptive Return-to-Training.
- AI Coach dapat mengakses konteks relevan dari data FitQuest sesuai izin pengguna.
- Global Level dan XP bekerja berdasarkan achievement.
- Achievement dapat disimpan dan ditampilkan.
- Habit Tracking dapat dikustomisasi.
- Progress Analytics menampilkan data yang konsisten dengan riwayat.
- Sinkronisasi akun bekerja antardevice.
- Fitur inti tetap dapat digunakan secara manual ketika AI tidak tersedia.
- Pengguna dapat mengelola privasi dan menghapus data sesuai kontrol yang disediakan.

---

## 26. Development Strategy

FitQuest ditargetkan sebagai produk dengan seluruh fitur utama tersedia pada versi pertama.

Namun, pengembangan tetap dilakukan secara bertahap agar setiap modul dapat diuji dan diperbaiki sebelum terhubung sepenuhnya.

Urutan implementasi yang direkomendasikan:

**Phase 1 – Foundation**

- Project setup.
- Authentication.
- Database.
- User profile.
- Onboarding.
- Navigation.
- Dashboard.

**Phase 2 – Fitness Core**

- Fitness focus.
- Goal management.
- Exercise library.
- Personalized workout plan.
- Weekly schedule.

**Phase 3 – Workout System**

- Live Workout.
- Set logging.
- Rest timer.
- Free Workout.
- Workout history.
- Personal Records.

**Phase 4 – Nutrition System**

- Nutrition Journal.
- AI Food Scanner.
- Food History.
- Food Favorites.
- Nutrition Targets.

**Phase 5 – AI Intelligence**

- AI Coach.
- AI Memory.
- Performance Analysis.
- Recovery Score.
- AI Safety Guard.
- Adaptive Return-to-Training.

**Phase 6 – Gamification and Analytics**

- Global Level.
- XP.
- Achievements.
- Habit Tracking.
- Progress Analytics.

**Phase 7 – Platform Integration**

- Cloud synchronization.
- Notifications.
- PWA.
- Wearable integration.
- Privacy controls.
- Performance and security testing.

Pembagian ini adalah urutan pembangunan, bukan pengurangan ruang lingkup fitur versi pertama.

---

## 27. Risks and Technical Considerations

### 27.1 AI Accuracy

**Risiko:**

AI dapat menghasilkan estimasi nutrisi atau rekomendasi latihan yang tidak akurat.

**Mitigasi:**

- Confidence level.
- User confirmation.
- Data validation.
- Fallback manual.
- Safety constraints.

### 27.2 Food Recognition

**Risiko:**

Makanan Indonesia sering memiliki komposisi dan porsi yang sulit dikenali dari foto.

**Mitigasi:**

- Prioritas dataset dan referensi makanan Indonesia.
- Pertanyaan klarifikasi.
- Koreksi komposisi dan porsi.
- Database makanan sebagai sumber pembanding.

### 27.3 AI Context and Memory

**Risiko:**

Riwayat pengguna dapat semakin besar sehingga tidak seluruh percakapan dapat dimasukkan ke setiap permintaan AI.

**Mitigasi:**

- Structured user memory.
- Context retrieval.
- Ringkasan percakapan.
- Relevancy filtering.
- Privacy controls.

### 27.4 Platform Limitations

**Risiko:**

PWA memiliki batasan tertentu terkait background execution, notifikasi, dan integrasi perangkat.

**Mitigasi:**

- Pengujian pada browser dan perangkat nyata.
- Auto-save.
- Server-side scheduling jika diperlukan.
- Penanganan keterbatasan platform secara transparan.

### 27.5 Data Consistency

**Risiko:**

Perubahan riwayat dapat memengaruhi XP, achievement, dan analytics.

**Mitigasi:**

- XP transaction history.
- Change logs.
- Konsistensi transaksi database.
- Recalculation mechanism.

---

## 28. Out of Scope

Fitur berikut tidak termasuk dalam ruang lingkup FitQuest berdasarkan keputusan brainstorming:

- Quest System.
- AI-generated quests.
- User-generated quests.
- Leaderboard dan kompetisi antar pengguna.
- Social fitness feed.
- Ekspor data pengguna sebagai fitur produk.
- Penggantian keputusan medis oleh AI.
- Pengubahan program utama secara diam-diam tanpa persetujuan pengguna.

---

## 29. Open Technical Decisions

Hal-hal berikut belum ditetapkan sebagai keputusan final dan perlu divalidasi sebelum pengembangan:

- Pemilihan model AI utama dan model vision.
- Finalisasi penggunaan 9Router atau AI Gateway alternatif.
- Infrastruktur hosting frontend dan backend.
- Infrastruktur database dan penyimpanan gambar.
- Penyedia autentikasi Google dan email.
- Mekanisme integrasi Apple Health dan Health Connect.
- Sistem background jobs dan push notifications.
- Formula Recovery Score dan confidence scoring.
- Formula XP, kurva level, serta definisi achievement.
- Detail skema database dan API contract.

---

## 30. Product Success Metrics

Keberhasilan FitQuest dapat dievaluasi menggunakan:

| Metric | Tujuan |
| --- | --- |
| User Activation | Pengguna berhasil menyelesaikan onboarding |
| Workout Completion | Pengguna menyelesaikan sesi latihan |
| Workout Logging Rate | Konsistensi pencatatan latihan |
| Nutrition Logging Rate | Konsistensi pencatatan makanan |
| AI Recommendation Acceptance | Relevansi rekomendasi AI |
| Food Scanner Correction Rate | Akurasi dan kebutuhan koreksi scanner |
| Recovery Engagement | Penggunaan recovery check-in |
| Habit Completion | Konsistensi kebiasaan |
| Goal Progress | Perkembangan tujuan pengguna |
| User Retention | Pengguna kembali menggunakan FitQuest |

Metrik harus digunakan untuk mengevaluasi kualitas produk, bukan mendorong pengguna berlatih secara berlebihan.

---

## 31. Final Product Definition

FitQuest adalah ekosistem fitness personal yang menggabungkan workout tracking, nutrition tracking, AI Coach, recovery monitoring, personal analytics, dan RPG gamification.

Keunggulan utama FitQuest terletak pada kemampuan sistem untuk memahami perkembangan pengguna dalam jangka panjang.

Pengguna bebas mengganti fokus kebugaran, menyesuaikan tujuan, mengubah jadwal, dan mengambil waktu istirahat tanpa kehilangan riwayat maupun pencapaian.

AI bertugas memberikan rekomendasi yang kontekstual, adaptif, dan transparan, sementara pengguna tetap memiliki kendali atas keputusan penting.

Prinsip utama FitQuest:

> Your fitness journey evolves with you. Your progress stays with you.
