# UT Task & Grade OS — Android Native (Offline-First & Kosong Tanpa Data Contoh)

Proyek native **Android (Kotlin + Jetpack Compose + Material 3)** dengan penyimpanan lokal langsung di perangkat menggunakan **Room (SQLite mode WAL)** dan **Preferences DataStore** — tanpa backend cloud, tanpa izin `INTERNET`, dan **tanpa data contoh**.

## Status Data Awal
Saat pertama kali dibuka, aplikasi langsung siap dipakai dalam kondisi kosong:
- **0 mata kuliah**, **0 aktivitas**, dan **0 log kalender**.
- **Profil kosong** (hanya nilai bawaan teknis `targetIps = 3.5` dan `portalElearningUrl = https://elearning.ut.ac.id`).
- Satu semester aktif awal kosong (`<Tahun>/<Tahun+1> Ganjil`) dibuat otomatis agar Anda dapat langsung menambahkan mata kuliah pertama.

## Lingkungan Build & Preview

### 1. Preview Langsung di Android Studio (Design / Split View)
1. Buka folder `android/` di **Android Studio** (Ladybug / Meerkat atau lebih baru).
2. Tunggu Gradle Sync selesai (memakai **Gradle 8.10.2**, **JDK 17/21**, **Android SDK 35**).
3. Buka file `app/src/main/java/com/uttask/gradeos/ui/UtPreviews.kt` lalu aktifkan tab **Split / Design** untuk melihat pratinjau layar Dashboard, Mata Kuliah, Tracker, dan Profil tanpa perlu emulator.
4. Untuk pratinjau interaktif penuh, tekan **Run** pada emulator Android atau perangkat fisik (API 26+).

### 2. Build APK Lokal via Terminal
```bash
cd android
gradle testDebugUnitTest
gradle assembleDebug
```
APK hasil build tersedia di `android/app/build/outputs/apk/debug/app-debug.apk`.

### 3. Build APK Otomatis di Cloud (GitHub Actions)
Workflow CI sudah disiapkan di `.github/workflows/android-build.yml`. Saat repository disinkronkan ke GitHub dan dijalankan (**Actions → Android Debug Build & Unit Tests**), runner Ubuntu otomatis memasang JDK 21, Gradle 8.10.2, dan Android SDK 35, menjalankan unit test, lalu menghasilkan artifact `ut-task-grade-os-debug-apk` siap unduh.

## Optimasi Efisiensi Memori
- **SQLite Aggregation Push-down**: Rata-rata nilai dan KPI dihitung langsung di native SQLite melalui `@Query` projection.
- **Timestamp Primitif (`Long`) & Indeks Terarah**: Hemat heap JVM dan mempercepat pengurutan tenggat.
- **Bounded Log Pruning**: Tabel `calendar_sync_logs` dibatasi maksimal 100 baris terbaru.
- **Lifecycle-Aware Flow**: `SharingStarted.WhileSubscribed(5_000)` menghentikan kueri otomatis saat aplikasi di latar belakang.
- **R8 & Resource Shrinking**: Aktif pada build `release` (`isMinifyEnabled = true`, `isShrinkResources = true`).
