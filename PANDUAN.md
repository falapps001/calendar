# Panduan Pemasangan Calendar

Cukup sekali, sekitar 10 menit, dan semuanya bisa dari HP. Semua layanan yang dipakai **gratis**.

Calendar memakai **proyek Firebase sendiri**, terpisah dari Habit Log. Sampai config Firebase diisi
(Bagian B), aplikasi sudah bisa dipakai, tetapi datanya hanya tersimpan di perangkat itu.

---

## Bagian A — GitHub

### 1. Buat repository baru
1. Buka https://github.com/new (di HP bisa lewat browser).
2. Isi **Repository name** dengan `calendar`.
3. Pilih **Public**. GitHub Pages gratis hanya untuk repo public. Yang terlihat publik hanya kode
   aplikasinya; data kamu tetap aman di Firebase dan hanya bisa dibaca akunmu.
4. Klik **Create repository**.

### 2. Masukkan file aplikasi
Pilih salah satu:
- **Lewat Claude Code (paling mudah):** beri tahu Claude bahwa repo `calendar` sudah dibuat. Claude akan
  menghubungkannya ke sesi dan mengunggah semua file.
- **Manual:** di halaman repo, klik **Add file → Upload files**, lalu seret **semua isi folder ini**,
  termasuk folder `icons`, `scripts`, `test`, dan `.github`. Klik **Commit changes**.

### 3. Nyalakan GitHub Pages
1. Di repo, buka **Settings → Pages**.
2. Untuk Source, pilih **Deploy from a branch**. Branch: **main**, folder **/ (root)**, lalu klik **Save**.
3. Tunggu 1–2 menit. Alamat aplikasinya akan menjadi `https://falapps001.github.io/calendar/`.

### 4. Izinkan pembaruan hari libur otomatis
1. Di repo, buka **Settings → Actions → General**.
2. Di bagian **Workflow permissions**, pilih **Read and write permissions**, lalu klik **Save**.
3. Buka tab **Actions** → **Update Japan holidays** → **Run workflow** untuk menjalankannya sekali.
   Setelah itu tugas ini berjalan sendiri setiap Senin.

---

## Bagian B — Firebase (proyek baru, sekali saja)

Semua langkah ini bisa dilakukan dari browser HP. Kalau tampilannya terlalu kecil, aktifkan
**Situs desktop** di menu browser.

### 5. Buat proyek
1. Buka https://console.firebase.google.com, lalu masuk dengan akun Google-mu.
2. Klik **Create a project** (atau **Add project**), isi nama `calendar`, lalu klik **Continue**.
3. Google Analytics boleh dimatikan, karena tidak dibutuhkan. Klik **Create project**, tunggu, lalu
   klik **Continue**.

### 6. Aktifkan login email & password
1. Di menu kiri, pilih **Build → Authentication → Get started**.
2. Buka tab **Sign-in method**, pilih **Email/Password**, aktifkan sakelar pertama (**Enable**), lalu
   klik **Save**.

### 7. Buat database
1. Di menu kiri, pilih **Build → Firestore Database → Create database**.
2. Untuk Location, pilih **asia-northeast1 (Tokyo)**. Lokasi ini dekat dengan Jepang dan cukup dekat
   dengan Indonesia. Lokasi **tidak bisa diubah** nanti.
3. Pilih **Start in production mode**, lalu klik **Create**.
4. Setelah database jadi, buka tab **Rules**. Hapus isinya dan ganti dengan isi file `firestore.rules`:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid}/{document=**} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```
5. Klik **Publish**.

### 8. Izinkan alamat GitHub Pages
1. Buka **Authentication → Settings → Authorized domains → Add domain**.
2. Isi `falapps001.github.io` (tanpa `https://` dan tanpa `/calendar`), lalu klik **Add**.

### 9. Ambil config dan masukkan ke aplikasi
1. Klik ikon ⚙️ di samping **Project Overview → Project settings**.
2. Di bagian **Your apps**, klik ikon **Web** (`</>`). Isi nickname `Calendar`, jangan centang Firebase
   Hosting, lalu klik **Register app**.
3. Akan muncul kode berisi `const firebaseConfig = { apiKey: ..., authDomain: ..., ... }`. Salin bagian
   di dalam kurung kurawal itu.
4. Pilih salah satu:
   - **Kirim ke Claude.** Nilai ini **bukan rahasia**, jadi aman dikirim. Claude yang akan mengisinya ke
     `firebase-config.js` dan mengunggahnya.
   - **Isi sendiri di GitHub:** buka `firebase-config.js` → ✏️, lalu ganti `export const CONFIG = null;`
     dengan `export const CONFIG = { ...isi yang disalin... };`. Klik **Commit changes**, lalu naikkan
     versi di `sw.js` (lihat *Memperbarui aplikasi* di bawah).

> Jangan pernah klik **Upgrade** atau **Blaze plan**. Tetap di paket **Spark** (gratis). Kalau suatu
> hari kuotanya habis, aplikasi hanya berhenti sync sampai besok, dan tidak ada tagihan.

**Disarankan setelah akunmu dibuat (langkah 10),** supaya orang lain tidak bisa membuat akun di
aplikasimu: buka **Authentication → Settings → User actions**, hilangkan centang
**Enable create (sign-up)**, lalu klik **Save**. Akunmu tetap bisa login seperti biasa.

---

## Bagian C — Mulai memakai

### 10. Buat akun atau masuk
1. Buka `https://falapps001.github.io/calendar/`.
2. Ketuk ikon **Settings** di kanan atas.
3. Ketuk **Create account** (email + password minimal 6 karakter). Di perangkat lain, pakai **Sign in**.
4. Data yang sudah kamu isi sebelum masuk akan ikut tersimpan ke akun.

### 11. Pasang di setiap perangkat
| Perangkat | Cara memasang |
|---|---|
| **Android** (Chrome) | Menu ⋮ → **Instal aplikasi** / **Tambahkan ke layar utama** |
| **iPhone** (Safari) | Tombol **Bagikan** → **Tambah ke Layar Utama** |
| **Laptop** (Chrome / Edge) | Ikon **Instal** di ujung kanan kolom alamat |

Setelah terpasang, buka dari ikonnya, lalu **Sign in** dengan email dan password yang **sama**. Di iPhone,
login harus dilakukan dari aplikasi yang sudah dipasang, bukan dari Safari, karena keduanya terpisah.

### 12. Atur cuaca dan hari libur
- **Settings → Weather location**: cari kotamu, misalnya *Toyota* atau *Malang*, atau ketuk
  **Use my current location**.
- Tap ikon kategori (titik warna) di kalender, lalu centang **Japan holidays**, **Indonesia holidays**,
  atau **Islamic calendar**.

---

## Sync dan data
- Sync berjalan otomatis saat aplikasi dibuka, saat internet kembali, dan sekitar 15 detik setelah kamu
  mengubah sesuatu. Tombol 🔄 di kanan atas untuk sync manual.
- Setiap sync hanya mengirim yang berubah dan hanya mengambil yang baru berubah. Jadi kuota gratis
  Firebase cukup untuk bertahun-tahun.
- Tanpa internet aplikasi tetap bisa dipakai, dan perubahannya dikirim saat sync berikutnya.
- **Settings → Backup (JSON)** sebulan sekali, lalu simpan filenya di Google Drive.
  **Restore from backup** untuk memulihkannya.

## Cuaca
- Ramalan 16 hari dari **Open-Meteo**: gratis, tanpa daftar, dan tanpa API key. Untuk kota di Jepang,
  Open-Meteo sudah memakai model Badan Meteorologi Jepang (JMA).
- Cuaca diperbarui saat aplikasi dibuka kalau datanya sudah lebih dari 3 jam, dan saat tombol Sync
  ditekan.

## Hari libur
| | Cara diperbarui |
|---|---|
| 🇯🇵 Jepang | Dihitung otomatis dengan aturan undang-undang, lalu dicocokkan dengan **CSV resmi Kantor Kabinet Jepang** setiap Senin oleh GitHub Actions |
| 🇮🇩 Indonesia | Dihitung otomatis. Kalau SKB resmi berbeda atau ada cuti bersama, edit `holidays.json` |
| ☪ Islam | Dihitung dengan kalender Umm al-Qura. Kalau hasil sidang isbat berbeda, ubah **Settings → Hijri date adjustment** (−1 / 0 / +1), atau catat tanggal resminya di `holidays.json` |

Aplikasi membaca `holidays.json` seminggu sekali, dan setiap hari menjelang Ramadan, Idulfitri, dan
Iduladha.

### Cara mengedit `holidays.json`
Di GitHub, buka file `holidays.json`, ketuk ikon ✏️, lalu ubah bagian `id` (Indonesia) atau `isl`
(Islam). Contoh:

```json
"id": {
  "add": { "2027-03-11": "Cuti bersama Idulfitri" },
  "remove": ["2027-03-09"]
},
"isl": {
  "add": { "2027-02-09": "Ramadan begins (sidang isbat)" },
  "remove": ["2027-02-08"]
}
```
Klik **Commit changes**. Dalam seminggu, atau lebih cepat menjelang hari raya, semua perangkat akan ikut
berubah. Bagian `jp` diisi otomatis, jadi tidak perlu diedit.

## Memperbarui aplikasi
Kalau ada versi baru, unggah ulang file yang berubah, lalu naikkan angka versi di baris
`const V = 'falapps-calendar-1.1.0'` di `sw.js`, misalnya menjadi `1.0.1`. Dengan begitu semua perangkat
mengambil versi terbaru.

## Kalau ada masalah
| Gejala | Penyebab & solusi |
|---|---|
| "Sync is not set up yet" | Config Firebase belum diisi (langkah 9) |
| "This address isn't allowed yet" | Langkah 8 belum dilakukan |
| "Wrong email or password" | Cek ejaan, atau pakai **Forgot password?** |
| "Creating accounts is turned off" | Sign-up sudah dimatikan. Gunakan **Sign in**, bukan Create account |
| "Sync was refused" | Rules Firestore di langkah 7.4 belum di-Publish |
| Cuaca tidak muncul | Layanan Open-Meteo sedang sibuk atau sedang offline. Aplikasi mencoba lagi otomatis |
| Tugas "Update Japan holidays" gagal | Langkah 4 belum dilakukan (Workflow permissions: Read and write) |
| Tampilan berantakan, tanpa warna | File belum lengkap terunggah, atau GitHub Pages belum selesai memproses. Tunggu 2 menit |
