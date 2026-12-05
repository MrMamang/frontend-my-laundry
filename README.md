# MyLaundry Mobile App (Frontend — React Native Expo)

Aplikasi mobile **MyLaundry** milik **Team Sigmas** (Proyek PjBL Pemrograman Mobile) untuk digitalisasi nota laundry (`ML-YYYYMMDD-XXX`), pemesanan layanan antar-jemput berbasis pin-point GPS, pelacakan status 4 tahap secara real-time, komunikasi WhatsApp langsung, notifikasi push asinkron, serta ketahanan mode offline.

- **Backend Repository:** https://github.com/MrMamang/backend-my-laundry
- **Dokumentasi Proyek (Drive):** https://drive.google.com/drive/folders/1nK2AxV49GuIHUVF1Smwr4ypuaQ69snH3?hl=ID

---

## Ringkasan Jawaban Tahap 4 (Testing dan Profiling)

### 1. Test Case pada Berbagai Perangkat dan Kondisi Jaringan
Pengujian awal dijalankan menggunakan **12 skenario test case (`TC-01` s.d. `TC-12`)** yang mencakup modul Backend Laravel API dan Frontend React Native (Expo). Pada sisi backend (`php artisan test`), diuji registrasi dengan normalisasi nomor `08...` menjadi `628...` dan penerbitan token Sanctum (`201`), penolakan tanpa token (`401`), proteksi RBAC role admin (`403`), pembuatan order dengan koordinat GPS dan kode `ML-YYYYMMDD-XXX`, pembaruan status beserta `order_status_logs` dan dispatch job `ShouldQueue`, validasi input (`422`), serta pencabutan token saat logout. Pada sisi frontend (`npm test` dengan mock HTTP server), diuji parsing DTO Zod, tautan WhatsApp `https://wa.me/...` tanpa fallback `tel:`, `SecureTokenStorage`, injeksi header `Bearer`, retry 3x *exponential backoff* (`1s`, `2s`) khusus metode `GET` tanpa retry pada `POST`, pembatalan timeout cepat (`<250ms` pada uji batas `80ms`; konfigurasi produksi `10.000 ms`), blokir mutasi saat mode offline, stress test 100 siklus cleanup `AppState`/GPS, serta audit kontras WCAG 2.1. Uji lanjutan pada 2 perangkat fisik Android (Expo Go/APK) dan jaringan seluler lapangan dijadwalkan sebelum cutoff 31 Des 2026.

### 2. Bug, Jank, Freezing, Memory Leak, atau ANR yang Ditemukan
Dari audit prototipe desain Google Stitch dan arsitektur kode, ditemukan beberapa bug UI dan potensi risiko performa: (1) teks badge status pada mockup beranda pelanggan terpotong di tengah kata (`DIPROSE/S`, `SELESA/I`); (2) baris chip filter di `admin_dashboard` terpotong di sisi kanan dan tombol sheet *Tambah Layanan* tertutup bottom navigation bar; (3) `admin_dashboard/code.html` sempat memakai `maximum-scale=1.0, user-scalable=no` yang memblokir zoom aksesibilitas; (4) inkonsistensi UI berupa ikon telepon bulat pada detail admin, field *Konfirmasi Kata Sandi* di layar daftar, dan tautan *Lupa kata sandi?* di layar login; serta (5) potensi kebocoran listener `AppState`/GPS watcher dan risiko blocking jika push notification dikirim sinkron. Pada uji otomatis lokal, seluruh skenario timeout, retry, dan cleanup 100 siklus lifecycle lulus dengan **0 listener aktif tersisa**. Observasi langsung FPS/jank/ANR pada perangkat fisik Android dijadwalkan sebelum cutoff.

### 3. Pembuktian Hasil API, UI, Asynchronous, dan Accessibility Testing
- **API Testing:** Dibuktikan lewat `php artisan test` pada `MyLaundryApiTest.php` dengan hasil **7 passed (24 assertions)** dalam **29.81s** yang memverifikasi status HTTP `200`, `201`, `401`, `403`, dan `422`.
- **UI & Type Testing:** Dibuktikan melalui `tsc --noEmit` (**0 error**) serta implementasi komponen aksesibel pada `src/components/AccessibleComponents.tsx`.
- **Asynchronous Testing:** Dibuktikan lewat `Queue::fake()` di Laravel (`SendOrderStatusPushNotification` masuk antrean `ShouldQueue`), uji mock HTTP server untuk timeout abort dan retry `GET` non-blocking (`58.77ms` & `91.73ms`), serta stress test 100 siklus cleanup listener `AppState`/GPS (`0` leak).
- **Accessibility Testing:** Dibuktikan melalui perhitungan matematis rasio kontras WCAG 2.1 pada `scripts/audit-metrics.ts` terhadap latar `#0b1326`, dengan **6/6 warna tema gelap lolos WCAG AA (>= 4.5:1)** dan penegakan minimal touch target **48 dp**. Laporan lengkap terlampir di `docs/Laporan_Tahap4_Testing_dan_Profiling_MyLaundry.pdf`.

### 4. Analisis Hasil Profiling CPU, Memori, Baterai, dan Frame Rate
Pada pengujian awal di lingkungan lokal (`scripts/audit-metrics.ts` pada runtime Node/V8), dilakukan *micro-profiling* parsing data dan penggunaan memori terhadap 500 objek `OrderDTO` menggunakan skema Zod: proses parsing selesai dalam **17.07 ms** dengan jejak JS heap naik dari **9.51 MB** menjadi **13.23 MB** (**delta 3.72 MB**). Stress test 100 siklus pasang-lepas listener `AppState` dan GPS memastikan **0 listener tertinggal** sehingga mencegah *memory leak* serta menghemat konsumsi baterai ketika aplikasi masuk ke `background`. Pengukuran profiler perangkat keras Android (CPU thread UI/JS, frame rate rendering peta/scroll pada HP fisik, dan konsumsi baterai via `dumpsys batterystats` / Android Studio Energy Profiler) dijadwalkan untuk melengkapi laporan sebelum cutoff 31 Des 2026.

### 5. Perbaikan yang Dilakukan Berdasarkan Hasil Pengujian
Perbaikan nyata yang telah diterapkan pada repository meliputi: (1) komponen `StatusBadge` dengan `numberOfLines={1}` dan `minWidth: 88` agar label status tidak terpotong; (2) komponen `AccessibleButton` dengan minimal tinggi `48 dp` serta atribut `accessibilityRole`, `accessibilityLabel`, dan `accessibilityState`; (3) virtualisasi `OrderHistoryList` berbasis `FlatList` + `React.memo` + `removeClippedSubviews` untuk mencegah jank saat scroll daftar panjang; (4) `bindLifecycleAndGpsSubscriptions` untuk menjeda listener GPS saat `AppState` masuk `background` dan membersihkan seluruh subscription saat unmount; serta (5) `buildWhatsAppUrl` tanpa fallback `tel:`, `SecureTokenStorage` dengan auto-wipe pada HTTP `401`, dan `SendOrderStatusPushNotification` berbasis `ShouldQueue` di backend Laravel.

---

## Arsitektur & Tech Stack
- **Framework:** React Native (`0.76.5`) + Expo (`~52.0.0`) + TypeScript (`strict: true`)
- **HTTP Client & State Resilience:** Axios (timeout `10.000 ms`, `Bearer` token interceptor, 3x Exponential Backoff untuk `GET`, auto-clear token pada `401`) + TanStack Query Persist + `@react-native-community/netinfo`
- **Validasi DTO:** Zod (`OrderDTOSchema`, `ServiceDTOSchema`, `StatusLogDTOSchema`, konversi string `NUMERIC` PostgreSQL ke `number`, validasi ISO-8601)
- **Keamanan Penyimpanan Lokal:** `expo-secure-store` untuk Sanctum Bearer Token (tidak disimpan di `AsyncStorage` biasa)
- **Hardware, LBS & Komunikasi:** `expo-location` + `react-native-maps`, `expo-notifications`, `expo-linking` (`https://wa.me/...`), serta manajemen lifecycle `AppState`

---

## Struktur Direktori Utama
```text
frontend-my-laundry/
├── app.json                                        # Konfigurasi Expo, orientasi portrait, & izin lokasi/notifikasi
├── package.json                                    # Dependensi & script test/typecheck
├── tsconfig.json                                   # Konfigurasi TypeScript strict mode
├── src/
│   ├── types/dto.ts                                # Schema Zod & interface DTO (Order, Service, StatusLog, User)
│   ├── utils/phone.ts                              # Normalisasi nomor 08->628, tautan wa.me, & kalkulasi tarif
│   ├── services/
│   │   ├── tokenStorage.ts                         # Wrapper Secure Storage (expo-secure-store + test adapter)
│   │   ├── apiClient.ts                            # Axios interceptor, 10s timeout, 3x GET backoff, mapping error
│   │   ├── orderApi.ts                             # Typed client endpoint auth, services, dan orders
│   │   └── offlineResilience.ts                    # Evaluasi NetInfo offline & cleanup AppState/GPS subscription
│   ├── components/AccessibleComponents.tsx         # StatusBadge, AccessibleButton (>=48dp), OrderHistoryList (FlatList)
│   └── theme/designTokens.ts                       # Palet warna dark mode, tipografi, & kalkulator kontras WCAG 2.1
├── scripts/audit-metrics.ts                        # Script audit kontras WCAG, leak 100 siklus, & heap/parse 500 DTO
├── tests/mylaundry.test.ts                         # Suite 7 unit & integration test (Node test runner + mock HTTP)
└── docs/
    ├── UI_ACCESSIBILITY_AUDIT.md                   # Catatan temuan audit mockup Google Stitch & perbaikan
    ├── report.html                                 # Sumber HTML laporan Tahap 4
    └── Laporan_Tahap4_Testing_dan_Profiling_MyLaundry.pdf
```

---

## Endpoint REST API yang Dikonsumsi
| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | Registrasi pelanggan (`08...` -> `628...`) + terbit token Sanctum |
| `POST` | `/api/auth/login` | Publik | Login single screen (Customer / Admin) + simpan `expo_push_token` |
| `POST` | `/api/auth/logout` | `auth:sanctum` | Revokasi token aktif & hapus `expo_push_token` |
| `GET` | `/api/services` | Publik | Daftar layanan laundry & tarif (`kg` / `pcs`) |
| `POST/PUT/DELETE` | `/api/services` | `auth:sanctum` + `admin` | Kelola katalog layanan & tarif |
| `GET` | `/api/orders` | `auth:sanctum` | Daftar pesanan (Customer hanya miliknya; Admin seluruhnya) |
| `POST` | `/api/orders` | `auth:sanctum` | Buat pesanan digital (`ML-YYYYMMDD-XXX`) & koordinat GPS |
| `GET` | `/api/orders/{id}` | `auth:sanctum` | Detail nota digital beserta `status_logs` |
| `PATCH` | `/api/orders/{id}/status` | `auth:sanctum` + `admin` | Ubah status 4 tahap + catat audit log + dispatch push queue |

---

## Cara Menjalankan & Memverifikasi Secara Lokal
```bash
npm install --legacy-peer-deps
npm run typecheck
npm test
npx tsx scripts/audit-metrics.ts
```

### Ringkasan Hasil Verifikasi Terakhir
- `npm run typecheck` (`tsc --noEmit`): **0 error**
- `npm test`: **7 passed, 0 failed (`805.62ms`)**
- `npx tsx scripts/audit-metrics.ts`:
  - Kontras WCAG 2.1 vs `#0b1326`: `#8ed5ff` (`11.55:1`), `#38bdf8` (`8.63:1`), `#56e5a9` (`11.61:1`), `#ffb4ab` (`10.89:1`), `#f8fafc` (`17.68:1`), `#cbd5e1` (`12.46:1`) — **6/6 PASS AA**
  - Stress test 100 siklus lifecycle `AppState` & GPS: **0 active listener**
  - Parse 500 `OrderDTO`: **17.07 ms**, Heap `9.51 MB` -> `13.23 MB` (delta `3.72 MB`)

---

## Anggota Tim (Team Sigmas)
- **Moch. Musa Chusnaini** — Ketua / Brain Dump, TDD, & UI/UX Design
- **Muhammad Hafidzal Rahmadi** — SRS & Backend Architecture
- **Ariel Ardianyah** — Frontend Resilience, Testing, & Profiling
- **Faris Ramadhan Riyanto** — Backend API & Database Integration
- **Lalu Irgi Nabil Farhan** — Frontend UI Components & Integration
