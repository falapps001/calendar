import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Asia/Jakarta';
const { prayerTimes, methodFor } = await import('../prayer.js');
const f = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const malang = { name: 'Malang', region: 'East Java, Indonesia', lat: -7.9797, lon: 112.6304 };
const near = (got, want, tol = 1) => { const [a, b] = [got, want].map(x => +x.slice(0, 2) * 60 + +x.slice(3)); assert.ok(Math.abs(a - b) <= tol, `${got} vs ${want}`) };

test('method follows the country of the location', () => {
  assert.equal(methodFor(malang), 'kemenag');
  assert.equal(methodFor({ region: 'Aichi, Japan', lat: 35.08, lon: 137.16 }), 'mwl');
});
test('Malang matches published Kemenag times within 1 minute', () => {
  // Kemenag RI, Kota Malang, 13 Mar 2026: Imsak 04:09, Subuh 04:19, Dzuhur 11:42
  let p = Object.fromEntries(prayerTimes('2026-03-13', malang).map(x => [x.id, f(x.min)]));
  near(p.imsak, '04:09'); near(p.fajr, '04:19'); near(p.dhuhr, '11:42');
  // Kemenag RI, Kota Malang, 9 Dec 2025: Imsak 03:31, Zuhur 11:25, Asar 14:51, Magrib 17:42, Isya 18:58
  p = Object.fromEntries(prayerTimes('2025-12-09', malang).map(x => [x.id, f(x.min)]));
  near(p.imsak, '03:31'); near(p.dhuhr, '11:25'); near(p.asr, '14:51'); near(p.maghrib, '17:42'); near(p.isha, '18:58');
});
