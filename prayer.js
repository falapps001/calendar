// Prayer times computed on the device from latitude/longitude and the sun's position.
// No API, works offline, follows the seasons automatically.
// Astronomy: standard low-precision solar formulas (US Naval Observatory), as used by PrayTimes.org.
//
// Methods
//  - Indonesia (Kemenag RI): Subuh at sun 20° below horizon, Isya 18°, Ashar shadow = 1x (Syafi'i),
//    ihtiyat +2 min, rounded up to the minute, Imsak = Subuh - 10 min, Dhuha at sun 4.5° above horizon.
//  - Elsewhere (incl. Japan, whose government issues no prayer-time rules):
//    Muslim World League, Fajr 18°, Isha 17°, Asr Syafi'i, Imsak = Fajr - 10 min.

const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a };
const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
const asin = x => deg(Math.asin(x)), acos = x => deg(Math.acos(Math.max(-1, Math.min(1, x))));
const atan2 = (y, x) => deg(Math.atan2(y, x)), acot = x => deg(Math.atan(1 / x));

function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12 }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function sun(jd) {
  const D = jd - 2451545.0, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
  const RA = atan2(cos(e) * sin(L), cos(L)) / 15;
  return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
}

export const METHODS = {
  kemenag: { name: 'Kemenag RI', short: 'Kemenag', fajr: 20, isha: 18, ihtiyat: 2, ceil: true },
  mwl: { name: 'Muslim World League', short: 'MWL', fajr: 18, isha: 17, ihtiyat: 0, ceil: false }
};
export function methodFor(loc) {
  const r = (loc && loc.region || '').toLowerCase();
  if (r.includes('indonesia')) return 'kemenag';
  if (r) return 'mwl';
  // no region text: fall back to Indonesia's bounding box
  return loc && loc.lat > -11.5 && loc.lat < 6.5 && loc.lon > 94.5 && loc.lon < 141.5 ? 'kemenag' : 'mwl';
}

// k = 'YYYY-MM-DD' (a day in the device's time zone). Returns [{id,name,min}] with min = minutes after
// local midnight on that day (device time zone).
export function prayerTimes(k, loc, methodId = methodFor(loc)) {
  const M = METHODS[methodId] || METHODS.mwl, lat = loc.lat, lon = loc.lon;
  const [y, mo, d] = k.split('-').map(Number), jd0 = julian(y, mo, d) - lon / (15 * 24);
  const at = (t) => sun(jd0 + t / 24);
  const mid = t => fix(12 - at(t).eqt, 24);
  const angleT = (a, t, ccw) => { const { decl } = at(t); const T = acos((-sin(a) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15; return mid(t) + (ccw ? -T : T) };
  const asrT = (f, t) => { const { decl } = at(t); return angleT(-acot(f + tan(Math.abs(lat - decl))), t, false) };
  // local solar hours, refined twice
  let t = { fajr: 5, sunrise: 6, dhuha: 7, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) t = {
    fajr: angleT(M.fajr, t.fajr, true), sunrise: angleT(0.833, t.sunrise, true), dhuha: angleT(-4.5, t.dhuha, true),
    dhuhr: mid(t.dhuhr), asr: asrT(1, t.asr), maghrib: angleT(0.833, t.maghrib, false), isha: angleT(M.isha, t.isha, false)
  };
  const base = new Date(y, mo - 1, d).getTime(), utc0 = Date.UTC(y, mo - 1, d);
  const toMin = (h, add) => { // solar hours -> minutes after local midnight (device tz)
    let ms = utc0 + (h - lon / 15) * 3600000 + add * 60000;
    ms = M.ceil ? Math.ceil(ms / 60000) * 60000 : Math.round(ms / 60000) * 60000;
    return Math.round((ms - base) / 60000);
  };
  const ih = M.ihtiyat, fajr = toMin(t.fajr, ih);
  return [
    { id: 'imsak', name: 'Imsak', min: fajr - 10 },
    { id: 'fajr', name: 'Subuh', min: fajr },
    { id: 'dhuha', name: 'Dhuha', min: toMin(t.dhuha, ih) },
    { id: 'dhuhr', name: 'Dhuhur', min: toMin(t.dhuhr, ih) },
    { id: 'asr', name: 'Ashar', min: toMin(t.asr, ih) },
    { id: 'maghrib', name: 'Maghrib', min: toMin(t.maghrib, ih) },
    { id: 'isha', name: 'Isya', min: toMin(t.isha, ih) }
  ].filter(p => Number.isFinite(p.min));
}
