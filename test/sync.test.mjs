import test from 'node:test';
import assert from 'node:assert/strict';
import { syncNow, SERVER_TS } from '../sync.js';

// In-memory stand-in for Firestore: keeps docs with a server time "u".
function fakeServer() {
  const docs = new Map(), devices = new Map();
  let clock = 1000, reads = 0;
  return {
    docs, get reads() { return reads; },
    backend: {
      async since(ms) { const out = [...docs.values()].filter(d => d.u >= ms); reads += out.length; return out.map(d => ({ ...d })); },
      async commit(writes) {
        for (const w of writes) {
          const data = { ...w.data };
          for (const k in data) if (data[k] === SERVER_TS) data[k] = Date.now() + (clock++);
          if (w.path.startsWith('calendar/')) docs.set(w.path.slice(9), { id: w.path.slice(9), ...data });
          else devices.set(w.path, data);
        }
      },
      async devices() { return [...devices.values()]; }
    }
  };
}
const state = () => ({ cats: [{ id: 'work', name: 'Work', color: '#5b8def' }], events: [], tasks: [],
  settings: { weekStart: 1, clock: 24 }, sync: { pending: 0, lastPull: 0, editAt: 0 }, base: {} });
const dev = id => ({ id, name: id, kind: 'phone' });
const edit = (S, fn) => { fn(S); S.sync.editAt = Date.now(); };

test('a new event on one device reaches the other', async () => {
  const srv = fakeServer(), A = state(), B = state();
  await syncNow(A, srv.backend, dev('A')); await syncNow(B, srv.backend, dev('B'));
  edit(A, S => S.events.push({ id: 'e1', title: 'Dentist', date: '2026-12-03', start: '14:30', finish: '15:15', cat: 'work' }));
  const r = await syncNow(A, srv.backend, dev('A'));
  assert.equal(r.pushed, 1);
  await syncNow(B, srv.backend, dev('B'));
  assert.equal(B.events.length, 1);
  assert.equal(B.events[0].title, 'Dentist');
});

test('only changed records are sent, and an unchanged sync sends nothing', async () => {
  const srv = fakeServer(), A = state();
  for (let i = 0; i < 50; i++) A.tasks.push({ id: 't' + i, title: 'Task ' + i, done: false });
  const r1 = await syncNow(A, srv.backend, dev('A'));
  assert.equal(r1.pushed, 52); // 50 tasks + 1 category + settings
  const r2 = await syncNow(A, srv.backend, dev('A'));
  assert.equal(r2.pushed, 0);
  edit(A, S => { S.tasks[7].done = true; });
  const r3 = await syncNow(A, srv.backend, dev('A'));
  assert.equal(r3.pushed, 1);
});

test('later syncs only download what changed recently', async () => {
  const srv = fakeServer(), A = state(), B = state();
  for (let i = 0; i < 200; i++) A.events.push({ id: 'e' + i, title: 'E' + i, date: '2026-01-01' });
  await syncNow(A, srv.backend, dev('A'));
  await syncNow(B, srv.backend, dev('B'));
  assert.equal(B.events.length, 200);
  // Pretend the first pull was long ago so the 10-minute overlap doesn't re-read everything.
  B.sync.lastPull = Date.now() + 10 ** 9;
  const before = srv.reads;
  await syncNow(B, srv.backend, dev('B'));
  assert.equal(srv.reads - before, 0);
});

test('deleting on one device deletes on the other', async () => {
  const srv = fakeServer(), A = state(), B = state();
  A.events.push({ id: 'e1', title: 'Gym' });
  await syncNow(A, srv.backend, dev('A')); await syncNow(B, srv.backend, dev('B'));
  assert.equal(B.events.length, 1);
  edit(A, S => { S.events = []; });
  await syncNow(A, srv.backend, dev('A')); await syncNow(B, srv.backend, dev('B'));
  assert.equal(B.events.length, 0);
});

test('an edit made on this device after the server copy wins', async () => {
  const srv = fakeServer(), A = state(), B = state();
  A.tasks.push({ id: 't1', title: 'Pay bill' });
  await syncNow(A, srv.backend, dev('A')); await syncNow(B, srv.backend, dev('B'));
  edit(A, S => { S.tasks[0].title = 'Pay electricity bill'; });
  await syncNow(A, srv.backend, dev('A'));
  await new Promise(r => setTimeout(r, 5));
  edit(B, S => { S.tasks[0].title = 'Pay water bill'; });
  await syncNow(B, srv.backend, dev('B'));
  assert.equal(B.tasks[0].title, 'Pay water bill');
  await syncNow(A, srv.backend, dev('A'));
  assert.equal(A.tasks[0].title, 'Pay water bill');
});

test('settings that follow you are synced, theme stays per device', async () => {
  const srv = fakeServer(), A = state(), B = state();
  B.settings.theme = 'light';
  await syncNow(B, srv.backend, dev('B'));
  edit(A, S => { S.settings.weekStart = 0; S.settings.loc = { name: 'Malang', lat: -7.98, lon: 112.63 }; S.settings.theme = 'dark'; });
  await syncNow(A, srv.backend, dev('A')); await syncNow(B, srv.backend, dev('B'));
  assert.equal(B.settings.weekStart, 0);
  assert.equal(B.settings.loc.name, 'Malang');
  assert.equal(B.settings.theme, 'light');
});

test('a failed upload keeps changes for the next try', async () => {
  const srv = fakeServer(), A = state();
  await syncNow(A, srv.backend, dev('A'));
  edit(A, S => S.events.push({ id: 'e9', title: 'Trip' }));
  const broken = { ...srv.backend, commit: async () => { throw new Error('offline'); } };
  await assert.rejects(syncNow(A, broken, dev('A')));
  const r = await syncNow(A, srv.backend, dev('A'));
  assert.equal(r.pushed, 1);
  assert.ok(srv.docs.has('events:e9'));
});
