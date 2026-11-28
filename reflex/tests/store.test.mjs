import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadEvents, saveEvents } from '../src/engine/store.ts';

test('deleting the last event stays deleted after reloading', () => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  saveEvents([]);
  assert.deepEqual(loadEvents(), []);
  assert.equal(values.get('reflex-seizure-data'), '[]');
});

test('first-load initialization still works when storage is unavailable', () => {
  globalThis.localStorage = {
    getItem() { throw new Error('Storage unavailable'); },
    setItem() { throw new Error('Storage unavailable'); },
  };
  const events = loadEvents();
  assert.ok(Array.isArray(events));
  assert.ok(events.length > 0);
});
