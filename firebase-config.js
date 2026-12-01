// ============================================================
//  KONFIGURASI FIREBASE
// ============================================================
// Calendar memakai proyek Firebase sendiri (terpisah dari Habit Log dan aplikasi lain).
// Isi dari Firebase Console → Project settings → General → Your apps → Web app (</>) → SDK setup and
// configuration → Config. Lihat PANDUAN.md bagian B.
// Nilai ini bukan rahasia; data dilindungi oleh login + firestore.rules.
// Isi CONFIG dengan null untuk memakai aplikasi tanpa sinkron (data hanya di perangkat ini).

export const CONFIG = {
  apiKey: "AIzaSyAFo5kZliwvCUfIyB_G9wpC7Wi1MJRtLxw",
  authDomain: "daybook-dbf33.firebaseapp.com",
  projectId: "daybook-dbf33",
  storageBucket: "daybook-dbf33.firebasestorage.app",
  messagingSenderId: "215803482415",
  appId: "1:215803482415:web:09ff66a728fea6f78411da"
};

// Versi library Firebase (dikunci supaya tidak berubah sendiri).
export const SDK = '12.19.0';

// Hanya untuk pengujian dengan emulator lokal. Biarkan null.
export const EMULATOR = null;
