# Audit UI/UX & Aksesibilitas — MyLaundry

Audit ini didasarkan pada pemeriksaan langsung terhadap prototipe Google Stitch (`stitch_mylaundry_mobile_app_ui`) di Google Drive serta implementasi komponen React Native (`src/components/AccessibleComponents.tsx`, `src/theme/designTokens.ts`).

## 1. Temuan Bug & Inkonsistensi pada Mockup Awal (Stitch)
1. **`beranda_pelanggan_lacak_pesanan/screen.png`:** Badge status terpotong di tengah kata (`DIPROSE/S`, `SELESA/I`) karena lebar kontainer badge tidak cukup.
2. **`admin_dashboard/screen.png`:** Deretan chip filter (`Semua`, `Antre`, `Diproses`, `Siap`, `Selesai`) terpotong di sisi kanan layar tanpa indikator scroll horizontal.
3. **`admin_dashboard/code.html`:** Tag `<meta name="viewport">` memasang `maximum-scale=1.0, user-scalable=no` yang memblokir zoom aksesibilitas.
4. **`manajemen_layanan_tarif/screen.png`:** Tombol aksi pada sheet *Tambah Layanan* tertutup oleh bottom navigation bar, serta judul bahasa Inggris (`Laundry Services & Pricing...`) bercampur dengan label bahasa Indonesia.
5. **`buat_pesanan_pin_point_gps/screen.png` & `kelola_pesanan_lokasi_admin/screen.png`:** Judul header bahasa Inggris terpotong; pada halaman kelola pesanan admin masih terdapat ikon telepon bulat walaupun kebijakan SRS/Brain Dump menghapus panggilan telepon (`tel:`) dan memfokuskan komunikasi ke WhatsApp (`https://wa.me/...`).
6. **`daftar_akun_baru/screen.png`:** Masih menampilkan field `Konfirmasi Kata Sandi` yang tidak selaras dengan keputusan UX di Brain Dump halaman 2.
7. **`login_akun/screen.png`:** Menampilkan tautan `Lupa kata sandi?` padahal belum ada endpoint pemulihan kata sandi di kontrak API.

## 2. Perbaikan pada Implementasi Komponen React Native
- **`StatusBadge` (`src/components/AccessibleComponents.tsx`):** Menggunakan `numberOfLines={1}`, `minWidth: 88`, `allowFontScaling`, dan `accessibilityLabel="Status pesanan ..."`.
- **`AccessibleButton`:** Menegakkan `minHeight: 48` (sesuai standar minimum touch target `48dp`), `accessibilityRole="button"`, `accessibilityLabel`, dan `accessibilityState={{ disabled }}`.
- **`OrderHistoryList`:** Menggunakan `FlatList` dengan `keyExtractor`, `React.memo` pada `OrderCard`, `initialNumToRender={8}`, `windowSize={5}`, dan `removeClippedSubviews` untuk menjaga kestabilan frame rate saat scrolling daftar panjang.
- **Kontras Warna (`src/theme/designTokens.ts`):** Diverifikasi secara matematis menggunakan rumus luminansi relatif WCAG 2.1 bahwa seluruh warna teks dan aksen (`#8ed5ff`, `#38bdf8`, `#56e5a9`, `#ffb4ab`, `#f8fafc`, `#cbd5e1`) terhadap latar gelap `#0b1326` memenuhi ambang batas WCAG AA (`>= 4.5:1`).
