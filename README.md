# MyLaundry Mobile App (Frontend — React Native Expo)

Aplikasi mobile **MyLaundry** milik **Team Sigmas** (Pemrograman Mobile PjBL) untuk digitalisasi nota laundry, pemesanan layanan antar-jemput berbasis GPS, pelacakan status 4 tahap secara real-time, komunikasi WhatsApp, dan dukungan mode offline.

- **Backend Repository:** https://github.com/MrMamang/backend-my-laundry

## Tech Stack
- **Framework:** React Native + Expo (TypeScript)
- **Networking & Resilience:** Axios (timeout `10.000 ms`, `Bearer` token interceptor, 3x Exponential Backoff untuk `GET`, auto-clear sesi `401`) + TanStack Query Persist + `@react-native-community/netinfo`
- **Validasi DTO:** Zod (`OrderDTOSchema`, `ServiceDTOSchema`, `StatusLogDTOSchema`)
- **Keamanan Lokal:** `expo-secure-store` untuk Sanctum Bearer Token
- **Hardware & Lifecycle:** `expo-location` + `react-native-maps`, `expo-notifications`, `expo-linking` (`https://wa.me/...`), `AppState` lifecycle cleanup

## Anggota Tim (Team Sigmas)
- **Moch. Musa Chusnaini** — Ketua / Desain & Dokumentasi
- **Muhammad Hafidzal Rahmadi** — SRS & Backend
- **Ariel Ardianyah** — Frontend Resilience, Testing & Profiling
- **Faris Ramadhan Riyanto** — Backend / Integrasi API
- **Lalu Irgi Nabil Farhan** — Frontend UI & Integrasi

## Menjalankan Test
```bash
npm install
npm test
```
