// Calendar widget for iPhone (Scriptable)
// Shows today's events, tasks and the next prayer time from your Calendar account.
// Setup: run this script once inside the Scriptable app to sign in, then add a Scriptable
// widget to your home screen or lock screen and choose this script.
// Your password is never stored: only a sign-in token, in the iPhone Keychain.
const SCRIPT_VERSION = '0.3';

// ---------- settings ----------
const FB = { apiKey: 'AIzaSyAFo5kZliwvCUfIyB_G9wpC7Wi1MJRtLxw', project: 'daybook-dbf33' };
const APP_URL = 'https://falapps001.github.io/calendar/';
const KC = 'falapps-calendar-widget-auth';
const CACHE = 'falapps-calendar-widget-cache.json';
const MARGIN = 10 * 60 * 1000; // re-read 10 minutes of overlap, like the app

// ---------- dates (same helpers as the app) ----------
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x };
const dayNum = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5 };
const toMin = t => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + m };

// ---------- repeat rules (copied from the app so occurrences match exactly) ----------
const ruleDays = e => e.days && e.days.length ? e.days : [parse(e.date).getDay()];
function matchRule(e, k) {
  const d = parse(k), b = parse(e.date);
  switch (e.repeat) {
    case 'daily': { const iv = Math.max(1, e.interval || 1); return iv === 1 || (dayNum(k) - dayNum(e.date)) % iv === 0 }
    case 'weekdays': { const w = d.getDay(); return w > 0 && w < 6 }
    case 'weekly': return d.getDay() === b.getDay();
    case 'monthly': {
      const iv = Math.max(1, e.interval || 1), md = (d.getFullYear() - b.getFullYear()) * 12 + d.getMonth() - b.getMonth();
      if (md % iv) return false;
      const mo = e.mode || 'date';
      if (mo === 'date') return d.getDate() === b.getDate();
      if (d.getDay() !== b.getDay()) return false;
      if (mo === 'nth') return Math.ceil(d.getDate() / 7) === Math.ceil(b.getDate() / 7);
      return d.getDate() + 7 > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    }
    case 'yearly': return d.getDate() === b.getDate() && d.getMonth() === b.getMonth() && (d.getFullYear() - b.getFullYear()) % Math.max(1, e.interval || 1) === 0;
    case 'custom': {
      if (!ruleDays(e).includes(d.getDay())) return false;
      const iv = Math.max(1, e.interval || 1); if (iv === 1) return true;
      const mon = x => dayNum(x) - ((parse(x).getDay() + 6) % 7);
      return Math.round((mon(k) - mon(e.date)) / 7) % iv === 0;
    }
  }
  return false;
}
function lastOcc(e) {
  let n = 0, d = parse(e.date), last = e.date;
  for (let i = 0; i < 20000 && n < e.count; i++) { const k = key(d); if (matchRule(e, k)) { n++; last = k } d = addDays(d, 1) }
  return last;
}
function occurs(e, k) {
  if (!e.date || k < e.date) return false;
  if (e.ex && e.ex.includes(k)) return false;
  const r = e.repeat || 'none';
  if (r === 'none') return k === e.date;
  if (e.endType === 'date' && e.until && k > e.until) return false;
  if (e.endType === 'count' && e.count > 0 && k > lastOcc(e)) return false;
  return matchRule(e, k);
}
const adSpan = e => (e.allDay && e.end && e.end > e.date) ? dayNum(e.end) - dayNum(e.date) : 0;
const spanOf = e => { if (e.allDay) return 0; if (e.endDate && e.endDate > e.date) return dayNum(e.endDate) - dayNum(e.date); return (e.start && e.finish && toMin(e.finish) < toMin(e.start)) ? 1 : 0 };
const when = t => t.plan || t.due || '';
const tRep = t => !!(t && t.repeat && t.repeat !== 'none' && when(t) && !t.done);
const tRule = t => ({ ...t, date: t.r0 || when(t) });
const taskTime = t => t.allDay === false ? ((t.plan ? t.planT : t.dueT) || '') : '';

// ---------- prayer times (copied from the app's prayer.js) ----------
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const fixA = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a };
const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
const asin = x => deg(Math.asin(x)), acos = x => deg(Math.acos(Math.max(-1, Math.min(1, x))));
const atan2 = (y, x) => deg(Math.atan2(y, x)), acot = x => deg(Math.atan(1 / x));
function julian(y, m, d) { if (m <= 2) { y -= 1; m += 12 } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5 }
function sunPos(jd) {
  const D = jd - 2451545.0, g = fixA(357.529 + 0.98560028 * D, 360), q = fixA(280.459 + 0.98564736 * D, 360);
  const L = fixA(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
  const RA = atan2(cos(e) * sin(L), cos(L)) / 15;
  return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fixA(RA, 24) };
}
const METHODS = { kemenag: { fajr: 20, isha: 18, ihtiyat: 2, ceil: true }, mwl: { fajr: 18, isha: 17, ihtiyat: 0, ceil: false } };
function methodFor(loc) {
  const r = (loc && loc.region || '').toLowerCase();
  if (r.includes('indonesia')) return 'kemenag';
  if (r) return 'mwl';
  return loc && loc.lat > -11.5 && loc.lat < 6.5 && loc.lon > 94.5 && loc.lon < 141.5 ? 'kemenag' : 'mwl';
}
function prayerTimes(k, loc) {
  const M = METHODS[methodFor(loc)], lat = loc.lat, lon = loc.lon;
  const [y, mo, d] = k.split('-').map(Number), jd0 = julian(y, mo, d) - lon / (15 * 24);
  const at = t => sunPos(jd0 + t / 24), mid = t => fixA(12 - at(t).eqt, 24);
  const angleT = (a, t, ccw) => { const { decl } = at(t); const T = acos((-sin(a) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15; return mid(t) + (ccw ? -T : T) };
  const asrT = (f, t) => { const { decl } = at(t); return angleT(-acot(f + tan(Math.abs(lat - decl))), t, false) };
  let t = { fajr: 5, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) t = { fajr: angleT(M.fajr, t.fajr, true), dhuhr: mid(t.dhuhr), asr: asrT(1, t.asr), maghrib: angleT(0.833, t.maghrib, false), isha: angleT(M.isha, t.isha, false) };
  const base = new Date(y, mo - 1, d).getTime(), utc0 = Date.UTC(y, mo - 1, d);
  const toM = h => { let ms = utc0 + (h - lon / 15) * 3600000 + M.ihtiyat * 60000; ms = M.ceil ? Math.ceil(ms / 60000) * 60000 : Math.round(ms / 60000) * 60000; return Math.round((ms - base) / 60000) };
  return [['Subuh', t.fajr], ['Dhuhur', t.dhuhr], ['Ashar', t.asr], ['Maghrib', t.maghrib], ['Isya', t.isha]]
    .map(([name, h]) => ({ name, min: toM(h) })).filter(p => Number.isFinite(p.min));
}

// ---------- sign-in (Firebase Auth REST) ----------
async function postJSON(url, body, headers = {}) {
  const r = new Request(url); r.method = 'POST'; r.headers = { 'Content-Type': 'application/json', ...headers }; r.body = JSON.stringify(body);
  const j = await r.loadJSON();
  const err = j && (j.error || (Array.isArray(j) && j[0] && j[0].error));
  if (err) throw new Error(err.message || 'Request failed');
  return j;
}
const authMsg = m => ({ INVALID_LOGIN_CREDENTIALS: 'Wrong email or password.', INVALID_PASSWORD: 'Wrong email or password.', EMAIL_NOT_FOUND: 'Wrong email or password.', INVALID_EMAIL: 'That email address looks wrong.', USER_DISABLED: 'This account is disabled.', TOKEN_EXPIRED: 'Please sign in again.', INVALID_REFRESH_TOKEN: 'Please sign in again.' })[String(m).split(' ')[0]] || String(m);
const readAuth = () => { try { return Keychain.contains(KC) ? JSON.parse(Keychain.get(KC)) : null } catch (e) { return null } };
const saveAuth = a => Keychain.set(KC, JSON.stringify(a));
async function signIn(email, password) {
  const j = await postJSON(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB.apiKey}`, { email, password, returnSecureToken: true });
  const a = { uid: j.localId, email: j.email, refresh: j.refreshToken, id: j.idToken, exp: Date.now() + (+j.expiresIn - 60) * 1000 };
  saveAuth(a); return a;
}
async function idToken(a) {
  if (a.id && a.exp > Date.now()) return a.id;
  const r = new Request(`https://securetoken.googleapis.com/v1/token?key=${FB.apiKey}`);
  r.method = 'POST'; r.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
  r.body = `grant_type=refresh_token&refresh_token=${encodeURIComponent(a.refresh)}`;
  const j = await r.loadJSON();
  if (j && j.error) throw new Error(authMsg(j.error.message || 'Please sign in again.'));
  a.id = j.id_token; a.refresh = j.refresh_token || a.refresh; a.exp = Date.now() + (+j.expires_in - 60) * 1000; saveAuth(a);
  return a.id;
}

// ---------- data (Firestore REST, incremental like the app) ----------
const fm = FileManager.local(), cachePath = fm.joinPath(fm.documentsDirectory(), CACHE);
function readCache(uid) { try { const c = JSON.parse(fm.readString(cachePath)); if (c.uid === uid) return c } catch (e) { } return { uid, last: 0, docs: {} } }
async function pull(a) {
  const c = readCache(a.uid), tok = await idToken(a), started = Date.now();
  const q = { structuredQuery: { from: [{ collectionId: 'calendar' }] } };
  if (c.last) q.structuredQuery.where = { fieldFilter: { field: { fieldPath: 'u' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: new Date(c.last - MARGIN).toISOString() } } };
  const res = await postJSON(`https://firestore.googleapis.com/v1/projects/${FB.project}/databases/(default)/documents/users/${a.uid}:runQuery`, q, { Authorization: 'Bearer ' + tok });
  for (const row of res || []) {
    const d = row.document; if (!d) continue;
    const id = decodeURIComponent(d.name.split('/').pop()), f = d.fields || {};
    if (f.del && f.del.booleanValue) delete c.docs[id]; else if (f.j && f.j.stringValue) c.docs[id] = f.j.stringValue;
  }
  c.last = started; fm.writeString(cachePath, JSON.stringify(c));
  return c;
}
function toData(c) {
  const D = { events: [], tasks: [], cats: [], settings: {} };
  for (const id in c.docs) {
    const i = id.indexOf(':'), t = id.slice(0, i);
    try { const r = JSON.parse(c.docs[id]); if (id === 'settings:main') D.settings = r; else if (D[t]) D[t].push(r) } catch (e) { }
  }
  return D;
}

// ---------- weather (Open-Meteo, free, same source as the app) ----------
const WX = 'falapps-calendar-widget-weather.json', wxPath = fm.joinPath(fm.documentsDirectory(), WX);
const DEF_LOC = { name: 'Toyota', region: 'Aichi, Japan', lat: 35.0824, lon: 137.1563 };
function wmo(c) {
  if (c === 0) return '☀️'; if (c === 1 || c === 2) return '⛅'; if (c === 3) return '☁️'; if (c === 45 || c === 48) return '🌫️';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return '☔'; if ((c >= 71 && c <= 77) || c === 85 || c === 86) return '❄️'; if (c >= 95) return '⛈️';
  return '☁️';
}
async function weather(D) {
  const s = D.settings || {}; if (s.weather === false) return null;
  const loc = s.loc && s.loc.lat != null ? s.loc : DEF_LOC;
  let c = null; try { c = JSON.parse(fm.readString(wxPath)) } catch (e) { }
  const same = c && c.lat === loc.lat && c.lon === loc.lon;
  if (same && Date.now() - c.at < 60 * 60000) return c.days; // refresh at most once an hour
  try {
    const r = new Request(`https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3`);
    const j = await r.loadJSON(), d = j.daily || {}, days = {};
    (d.time || []).forEach((k, i) => { if (d.temperature_2m_max[i] != null) days[k] = { c: d.weather_code[i], mx: Math.round(d.temperature_2m_max[i]), mn: Math.round(d.temperature_2m_min[i]), p: d.precipitation_probability_max ? d.precipitation_probability_max[i] : null } });
    fm.writeString(wxPath, JSON.stringify({ lat: loc.lat, lon: loc.lon, at: Date.now(), days }));
    return days;
  } catch (e) { return same ? c.days : null } // offline: keep the last forecast
}
async function prep(c) { const D = toData(c); D.wx = await weather(D); return D }

// ---------- what to show ----------
function itemsOn(D, k, now) {
  const cats = new Map(D.cats.map(c => [c.id, c])), hidden = id => { const c = cats.get(id); return !!(c && c.archived) };
  const colorOf = x => /^#[0-9a-f]{6}$/i.test(x.color || '') ? x.color : ((cats.get(x.cat) || D.cats[0] || {}).color || '#8b94a7');
  const isToday = k === key(now), nowM = now.getHours() * 60 + now.getMinutes(), out = [];
  for (const e of D.events) {
    if (hidden(e.cat)) continue;
    const N = e.allDay ? adSpan(e) : spanOf(e);
    for (let j = 0; j <= N; j++) {
      if (!occurs(e, key(addDays(parse(k), -j)))) continue;
      if (e.allDay) { out.push({ kind: 'allday', title: e.title, color: colorOf(e), sort: -1 }); break }
      const s = j ? 0 : toMin(e.start), f = j === N ? toMin(e.finish) : 1440;
      if (isToday && f <= nowM && !(s === f)) break; // already over
      out.push({ kind: 'event', title: e.title, color: colorOf(e), s, f, cont: j > 0, now: isToday && s <= nowM && nowM < f, sort: s });
      break;
    }
  }
  const td = key(now);
  for (const t of D.tasks) {
    if (t.done || hidden(t.cat)) continue;
    const w = when(t);
    let show = w === k || (isToday && w && w < td);
    if (!show && tRep(t) && k > w && occurs(tRule(t), k)) show = true;
    if (!show) continue;
    const tm = taskTime(t);
    out.push({ kind: 'task', title: t.title, color: colorOf(t), s: tm ? toMin(tm) : null, late: isToday && w < td, sort: tm ? toMin(tm) : 1500 });
  }
  return out.sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title));
}
function nextPrayer(D, now) {
  const s = D.settings || {}; if (!(s.hol && s.hol.pr) || !s.loc || s.loc.lat == null) return null;
  const nowM = now.getHours() * 60 + now.getMinutes();
  const p = prayerTimes(key(now), s.loc).find(x => x.min > nowM);
  if (p) return p;
  const t = prayerTimes(key(addDays(now, 1)), s.loc)[0]; return t ? { ...t, tomorrow: true } : null;
}

// ---------- drawing ----------
const C = {
  bg: Color.dynamic(new Color('#f4f5f8'), new Color('#121316')),
  fg: Color.dynamic(new Color('#171a21'), new Color('#eceef2')),
  muted: Color.dynamic(new Color('#6b7280'), new Color('#8b919c')),
  accent: Color.dynamic(new Color('#3b6fe0'), new Color('#7aa2ff')),
  danger: Color.dynamic(new Color('#d43f4c'), new Color('#ff7b86')),
  pr: Color.dynamic(new Color('#00897b'), new Color('#4db6ac')),
  hi: Color.dynamic(new Color('#b8650f'), new Color('#f0a650')),
  lo: Color.dynamic(new Color('#3b6fe0'), new Color('#7aa2ff')),
  rain: Color.dynamic(new Color('#2a87c9'), new Color('#6cc0f5'))
};
let CLOCK = 24;
const tl = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mi = pad(m % 60); if (CLOCK === 12) return `${h % 12 || 12}:${mi}${h < 12 ? 'a' : 'p'}`; return `${pad(h)}:${mi}` };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function row(w, it, small) {
  const r = w.addStack(); r.layoutHorizontally(); r.centerAlignContent(); r.spacing = 5;
  const bar = r.addStack(); bar.size = new Size(3, small ? 13 : 15); bar.cornerRadius = 1.5; bar.backgroundColor = new Color(it.color);
  if (it.kind === 'task') { const box = r.addText(it.late ? '!' : '○'); box.font = Font.boldSystemFont(small ? 10 : 11); box.textColor = it.late ? C.danger : C.muted }
  const t = r.addText(it.title || '(no title)'); t.font = it.now ? Font.semiboldSystemFont(small ? 12 : 13) : Font.systemFont(small ? 12 : 13); t.textColor = C.fg; t.lineLimit = 1;
  r.addSpacer();
  let tm = '';
  if (it.kind === 'event') tm = it.now ? 'now' : it.cont ? `→${tl(it.f)}` : tl(it.s);
  else if (it.kind === 'task' && it.s != null) tm = tl(it.s);
  else if (it.kind === 'allday') tm = 'all day';
  if (tm) { const x = r.addText(tm); x.font = Font.mediumMonospacedSystemFont(small ? 10 : 11); x.textColor = it.now ? C.accent : C.muted }
}
// weather bit: icon, high, low, chance of rain
function wxBits(st, x, size) {
  st.spacing = 3;
  const add = (t, c, f) => { const e = st.addText(t); e.font = f || Font.mediumSystemFont(size); e.textColor = c; e.lineLimit = 1 };
  add(wmo(x.c), C.fg, Font.systemFont(size + 1));
  add(`${x.mx}°`, C.hi, Font.semiboldSystemFont(size)); add(`${x.mn}°`, C.lo);
  if (x.p != null) add(`💧${x.p}%`, C.muted, Font.systemFont(size));
}
function header(w, now, pr, small, wx) {
  const h = w.addStack(); h.layoutHorizontally(); h.centerAlignContent();
  const d = h.addText(`${DOW[now.getDay()]} ${now.getDate()}`); d.font = Font.boldSystemFont(small ? 15 : 17); d.textColor = C.fg;
  if (!small) { h.addSpacer(5); const m = h.addText(MON[now.getMonth()]); m.font = Font.mediumSystemFont(13); m.textColor = C.danger }
  if (wx && !small) { h.addSpacer(10); const s = h.addStack(); s.centerAlignContent(); wxBits(s, wx, 11) }
  h.addSpacer();
  if (pr && !small) { const p = h.addText(`🕌 ${pr.name} ${tl(pr.min)}`); p.font = Font.mediumSystemFont(11); p.textColor = C.pr; p.lineLimit = 1 }
  if (small && wx) { const s = h.addStack(); s.centerAlignContent(); wxBits(s, wx, 10) }
  if (small && pr) { w.addSpacer(1); const p = w.addText(`🕌 ${pr.name} ${tl(pr.min)}`); p.font = Font.mediumSystemFont(10); p.textColor = C.pr; p.lineLimit = 1 }
}
function more(w, n, label, small) {
  if (n <= 0) return; w.addSpacer(2);
  const m = w.addText(`+${n} more${label ? ' ' + label : ''}`); m.font = Font.systemFont(small ? 9.5 : 10); m.textColor = C.muted;
}
function rows(w, items, max, small, label) {
  items.slice(0, max).forEach((it, i) => { if (i) w.addSpacer(small ? 3 : 4); row(w, it, small) });
  more(w, items.length - max, label, small);
}
// Share the rows between events and tasks so tasks are never pushed out by a busy day.
function share(nE, nT, max) {
  let t = Math.min(nT, Math.max(Math.floor(max / 2), max - nE)), e = Math.min(nE, max - t);
  t = Math.min(nT, max - e); return [e, t];
}
function section(w, label, items, max, small, wx) {
  if (label) {
    const r = w.addStack(); r.layoutHorizontally(); r.centerAlignContent();
    const l = r.addText(label.toUpperCase()); l.font = Font.semiboldSystemFont(9); l.textColor = C.muted;
    if (wx) { r.addSpacer(6); const s = r.addStack(); s.centerAlignContent(); wxBits(s, wx, 9) }
    w.addSpacer(2);
  }
  if (!items.length) { const e = w.addText('Nothing planned'); e.font = Font.systemFont(small ? 11 : 12); e.textColor = C.muted; return }
  const evs = items.filter(x => x.kind !== 'task'), tks = items.filter(x => x.kind === 'task');
  if (!evs.length || !tks.length) { rows(w, items, max, small, ''); return }
  const [e, t] = share(evs.length, tks.length, max - 1); // keep one line for "+N more"
  rows(w, evs, e, small, evs.length - e > 0 && tks.length > t ? 'events' : '');
  w.addSpacer(small ? 4 : 6);
  rows(w, tks, t, small, tks.length - t > 0 ? (tks.length - t === 1 ? 'task' : 'tasks') : '');
}
// Medium widget: events on the left, tasks on the right.
function columns(w, items) {
  const evs = items.filter(x => x.kind !== 'task'), tks = items.filter(x => x.kind === 'task');
  if (!evs.length || !tks.length) { section(w, '', items, 5, false); return }
  const W = Math.min(364, Math.round(Device.screenSize().width * 0.866)), cw = Math.floor((W - 30 - 12) / 2);
  const h = w.addStack(); h.layoutHorizontally(); h.topAlignContent(); h.spacing = 12;
  for (const [list, label] of [[evs, 'events'], [tks, tks.length - 5 === 1 ? 'task' : 'tasks']]) {
    const c = h.addStack(); c.layoutVertically(); c.size = new Size(cw, 0);
    rows(c, list, list.length > 5 ? 4 : 5, true, label);
  }
}
function build(D, now, fam) {
  CLOCK = (D.settings && D.settings.clock) === 12 ? 12 : 24;
  const w = new ListWidget(); w.url = APP_URL;
  const today = itemsOn(D, key(now), now), pr = nextPrayer(D, now);
  if (fam === 'accessoryRectangular' || fam === 'accessoryInline') {
    const it = today[0];
    if (fam === 'accessoryInline') { w.addText(it ? `${it.kind === 'event' && !it.now && it.s != null ? tl(it.s) + ' ' : ''}${it.title}` : 'Nothing planned'); return w }
    const lw = D.wx && D.wx[key(now)];
    const h = w.addText(`${DOW[now.getDay()]} ${now.getDate()}${lw ? ` ${wmo(lw.c)}${lw.mx}°/${lw.mn}°` : ''}${pr ? ` · ${pr.name} ${tl(pr.min)}` : ''}`); h.font = Font.semiboldSystemFont(12);
    today.slice(0, 2).forEach(x => { const t = w.addText(`${x.kind === 'event' && x.s != null ? (x.now ? 'now' : tl(x.s)) + ' ' : x.kind === 'task' ? '○ ' : ''}${x.title}`); t.font = Font.systemFont(12); t.lineLimit = 1 });
    if (!today.length) w.addText('Nothing planned').font = Font.systemFont(12);
    return w;
  }
  w.backgroundColor = C.bg;
  const small = fam === 'small';
  w.setPadding(small ? 12 : 14, small ? 12 : 15, small ? 12 : 14, small ? 12 : 15);
  const wx = D.wx && D.wx[key(now)];
  header(w, now, pr, small, wx); w.addSpacer(small ? 6 : 8);
  if (fam === 'large') {
    section(w, 'Today', today, 9, false); w.addSpacer(10);
    section(w, 'Tomorrow', itemsOn(D, key(addDays(now, 1)), now), 5, false, D.wx && D.wx[key(addDays(now, 1))]);
  } else if (fam === 'medium') columns(w, today);
  else section(w, '', today, 4, small);
  w.addSpacer();
  // refresh when the next item starts or ends, otherwise in 15 minutes
  const nowM = now.getHours() * 60 + now.getMinutes(), next = today.flatMap(x => x.kind === 'event' ? [x.s, x.f] : []).filter(m => m > nowM).sort((a, b) => a - b)[0];
  const at = new Date(now); at.setHours(0, next != null ? next : nowM + 15, 0, 0);
  w.refreshAfterDate = new Date(Math.min(at.getTime(), now.getTime() + 15 * 60000));
  return w;
}
function message(text, fam) {
  const w = new ListWidget(); w.backgroundColor = C.bg; w.url = APP_URL;
  const t = w.addText('Calendar'); t.font = Font.boldSystemFont(14); t.textColor = C.fg; w.addSpacer(4);
  const m = w.addText(text); m.font = Font.systemFont(12); m.textColor = C.muted;
  return w;
}

// ---------- run ----------
async function askSignIn() {
  const al = new Alert(); al.title = 'Sign in to Calendar'; al.message = 'Use the same email and password as the Calendar app. Your password is not stored.';
  al.addTextField('Email').setEmailAddressKeyboard(); al.addSecureTextField('Password'); al.addAction('Sign in'); al.addCancelAction('Cancel');
  if (await al.presentAlert() === -1) return null;
  return signIn(al.textFieldValue(0).trim(), al.textFieldValue(1));
}
async function main() {
  const fam = config.widgetFamily || 'medium';
  let a = readAuth();
  if (config.runsInApp) {
    if (a) {
      const al = new Alert(); al.title = 'Calendar widget'; al.message = `Signed in as ${a.email}.`;
      ['Preview small', 'Preview medium', 'Preview large', 'Sign out'].forEach(x => al.addAction(x)); al.addCancelAction('Close');
      const i = await al.presentSheet();
      if (i === 3) { Keychain.remove(KC); try { fm.remove(cachePath) } catch (e) { } a = null; }
      else if (i >= 0) { const D = await prep(await pull(a)), w = build(D, new Date(), ['small', 'medium', 'large'][i]); await w[['presentSmall', 'presentMedium', 'presentLarge'][i]](); Script.complete(); return }
      else { Script.complete(); return }
    }
    try { a = await askSignIn() } catch (e) { const x = new Alert(); x.title = 'Could not sign in'; x.message = authMsg(e.message); x.addAction('OK'); await x.present(); Script.complete(); return }
    if (a) { const D = await prep(await pull(a)); await build(D, new Date(), 'medium').presentMedium() }
    Script.complete(); return;
  }
  let w;
  if (!a) w = message('Open Scriptable and run this script once to sign in.', fam);
  else {
    let c;
    try { c = await pull(a) } catch (e) { c = readCache(a.uid); if (!Object.keys(c.docs).length) { w = message(authMsg(e.message), fam) } }
    if (!w) w = build(await prep(c), new Date(), fam);
  }
  Script.setWidget(w); Script.complete();
}
await main();
