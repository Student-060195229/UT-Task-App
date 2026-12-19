# UT Task App (UT Task & Grade OS)

Aplikasi Android native (**Kotlin + Jetpack Compose + Material 3**) untuk manajemen jadwal sesi mingguan, pelacakan tugas per mata kuliah, kalkulator prediksi Nilai Akhir resmi Universitas Terbuka (Non-SIPAS), dan ekspor pengingat kalender `.ics` / Google Calendar.

## Fitur Utama
- **Offline-First Storage**: Penyimpanan langsung di perangkat menggunakan **Room (SQLite mode WAL)** dan **Preferences DataStore** tanpa backend cloud.
- **Dashboard & KPI Semester**: Ringkasan progres penyelesaian, proyeksi IPS vs target IPS, filter tenggat mendesak (`Semua`, `Terlambat`, `H-0..H-3`), dan tombol selesai cepat.
- **Master Mata Kuliah**: CRUD mata kuliah Non-SIPAS, pencarian, filter skema (`Tuton`, `Tuton + Praktikum`, `Tuweb`, `TMK`), dan generator jadwal sesi anti-duplikasi (28/31/12/4 aktivitas).
- **Detail MK & Simulator Nilai Resmi UT**: Slider simulasi UAS lengkap dengan aturan kritis UAS < 30, target skor UAS untuk A dan B, tautan cepat E-Learning & Google Drive, ekspor `.ics` per mata kuliah, serta penyuntingan deadline WIB, skor, tautan jawaban, dan catatan tutor secara atomik.
- **Global Tracker & Kalender `.ICS`**: Filter per mata kuliah, kategori, status, dan pencarian; ringkasan status sinkronisasi; ekspor massal/satuan file RFC 5545 `.ics` dengan `VALARM` bertingkat (otomatis nonaktif saat status `Selesai`); dan deep link Google Calendar.
- **Setelan Profil & Semester**: Manajemen multi-semester, profil mahasiswa lokal dengan daftar UPBJJ UT dan preset Target IPS, serta opsi kosongkan data lokal.

## Build & Pengujian
```bash
./gradlew :app:testDebugUnitTest
./gradlew :app:assembleDebug
```
APK debug dihasilkan di `app/build/outputs/apk/debug/app-debug.apk`.
