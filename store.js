// Local persistence: one IndexedDB key-value store, with localStorage as a fallback.
// Names are unique to this app: every app on falapps001.github.io shares the same browser storage.
const DB = 'daybook-calendar-app';
const ST = 'kv';
const LS = 'daybook-calendar-app-state';
let dbp = null;

function open() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbp;
}

// Some browsers never answer indexedDB.open (another tab mid-upgrade, private mode, blocked site
// data). Give up after a moment and use localStorage instead of leaving the app blank.
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('IndexedDB timeout')), ms))]);

function tx(mode, fn) {
  return timeout(open(), 2000).then(db => new Promise((resolve, reject) => {
    const t = db.transaction(ST, mode);
    const req = fn(t.objectStore(ST));
    t.oncomplete = () => resolve(req && req.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export async function loadState() {
  try {
    const v = await timeout(tx('readonly', s => s.get('state')), 2500);
    if (v) return v;
  } catch (e) { /* fall through */ }
  try {
    const s = localStorage.getItem(LS);
    return s ? JSON.parse(s) : null;
  } catch (e) { return null; }
}

export async function saveState(state) {
  const plain = JSON.parse(JSON.stringify(state));
  try {
    await timeout(tx('readwrite', s => s.put(plain, 'state')), 2500);
  } catch (e) { /* use the fallback below */ }
  // Keep a localStorage copy too, so the app still opens if IndexedDB stops answering.
  try { localStorage.setItem(LS, JSON.stringify(plain)); } catch (_) { /* storage full or blocked */ }
}

export async function clearState() {
  try { await tx('readwrite', s => s.delete('state')); } catch (e) { /* ignore */ }
  try { localStorage.removeItem(LS); } catch (e) { /* ignore */ }
}

// Ask the browser not to evict our data when storage is low.
export async function askPersistent() {
  try {
    if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch (e) { /* not supported */ }
}
