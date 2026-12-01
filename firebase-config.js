// ============================================================
//  KONFIGURASI FIREBASE
// ============================================================
// Daybook memakai proyek Firebase sendiri (terpisah dari Habit Log).
// Isi dari Firebase Console → Project settings → General → Your apps → Web app (</>) → SDK setup and
// configuration → Config. Lihat PANDUAN.md bagian B.
// Nilai ini bukan rahasia; data dilindungi oleh login + firestore.rules.
// Selama CONFIG = null, aplikasi tetap bisa dipakai tetapi tanpa sinkron (data hanya di perangkat ini).

export const CONFIG = null;
/* Contoh setelah diisi:
export const CONFIG = {
  apiKey: "AIza...",
  authDomain: "daybook-xxxxx.firebaseapp.com",
  projectId: "daybook-xxxxx",
  storageBucket: "daybook-xxxxx.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef123456"
};
*/

// Versi library Firebase (dikunci supaya tidak berubah sendiri).
export const SDK = '12.19.0';

// Hanya untuk pengujian dengan emulator lokal. Biarkan null.
export const EMULATOR = null;
