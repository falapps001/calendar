// Incremental sync, independent of Firebase so it can be tested with a fake backend.
//
// Remote layout (all under users/{uid}/):
//   calendar/{type}:{id}    { t, j: JSON of the record, del, ts: client ms, u: server time }
//       type = events | tasks | cats, plus one doc "settings:main"
//   calendarDevices/{id}    { name, kind, last }
//
// Each sync only sends records whose content changed since the last sync (found by
// comparing a small hash per record) and only downloads documents written since the
// last pull. So the number of reads and writes stays small even after years of data.

export const SERVER_TS = '__SERVER_TS__';
export const TYPES = ['events', 'tasks', 'cats'];
const MARGIN = 10 * 60 * 1000; // re-read 10 minutes of overlap to absorb clock skew

// Settings that follow you between devices. Theme, zoom and layout stay per device.
const SYNCED = ['weekStart', 'clock', 'defView', 'weather', 'loc', 'hol', 'hijriAdj'];
export const syncedSettings = s => {
  const o = {};
  for (const k of SYNCED) if (s[k] !== undefined) o[k] = s[k];
  return o;
};

export function hash(o) {
  const s = JSON.stringify(o);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + '.' + s.length.toString(36);
}

export function ensureBase(D) {
  D.base = D.base || {};
  for (const t of TYPES) D.base[t] = D.base[t] || {};
  if (D.base.settings === undefined) D.base.settings = '';
  D.sync = D.sync || {};
  return D.base;
}

// Everything that differs from what the server had after the last sync.
export function localChanges(D) {
  const base = ensureBase(D), out = [];
  for (const t of TYPES) {
    const seen = new Set();
    for (const r of D[t] || []) {
      seen.add(r.id);
      const h = hash(r);
      if (base[t][r.id] !== h) out.push({ id: `${t}:${r.id}`, t, rid: r.id, data: r, h });
    }
    for (const id in base[t]) if (!seen.has(id)) out.push({ id: `${t}:${id}`, t, rid: id, del: true });
  }
  const ss = syncedSettings(D.settings || {}), sh = hash(ss);
  if (base.settings !== sh) out.push({ id: 'settings:main', t: 'settings', data: ss, h: sh });
  return out;
}

// Apply documents downloaded from the server. A record changed on this device since
// the last sync keeps the local version when the local edit is newer.
export function applyRemote(D, docs, pending) {
  const base = ensureBase(D), mine = new Set(pending.map(w => w.id)), editAt = D.sync.editAt || 0;
  let applied = 0;
  for (const doc of docs) {
    // Ties go to this device: a re-read of our own older write must not undo a newer local edit.
    if (mine.has(doc.id) && editAt >= (doc.ts || 0)) continue;
    if (doc.id === 'settings:main') {
      if (doc.del || !doc.j) continue;
      Object.assign(D.settings, JSON.parse(doc.j));
      base.settings = hash(syncedSettings(D.settings));
      applied++;
      continue;
    }
    const i0 = doc.id.indexOf(':'), t = doc.id.slice(0, i0), rid = doc.id.slice(i0 + 1);
    if (!TYPES.includes(t)) continue;
    const arr = D[t] = D[t] || [];
    const i = arr.findIndex(r => r.id === rid);
    if (doc.del) {
      if (i >= 0) arr.splice(i, 1);
      delete base[t][rid];
    } else {
      const r = JSON.parse(doc.j);
      if (i >= 0) arr[i] = r; else arr.push(r);
      base[t][rid] = hash(r);
    }
    applied++;
  }
  return applied;
}

export function toWrites(changes, now) {
  return changes.map(w => ({
    path: `calendar/${w.id}`,
    data: w.del
      ? { t: w.t, j: '', del: true, ts: now, u: SERVER_TS }
      : { t: w.t, j: JSON.stringify(w.data), del: false, ts: now, u: SERVER_TS }
  }));
}

// be: { since(ms), commit(writes), devices() }
export async function syncNow(D, be, device) {
  ensureBase(D);
  const started = Date.now();
  const pending = localChanges(D);
  const since = D.sync.lastPull ? D.sync.lastPull - MARGIN : 0;
  const docs = await be.since(since);
  const pulled = applyRemote(D, docs, pending);
  const changes = localChanges(D);
  const now = Date.now();
  const writes = toWrites(changes, now);
  writes.push({ path: `calendarDevices/${device.id}`, data: { name: device.name, kind: device.kind, last: now } });
  await be.commit(writes);
  for (const w of changes) {
    if (w.t === 'settings') D.base.settings = w.h;
    else if (w.del) delete D.base[w.t][w.rid];
    else D.base[w.t][w.rid] = w.h;
  }
  D.sync.lastPull = started;
  D.sync.last = Date.now();
  return { pushed: changes.length, pulled, devices: await be.devices() };
}
