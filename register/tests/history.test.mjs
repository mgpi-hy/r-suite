import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { saveEntry, loadEntries, clearHistory } from '../src/lib/history.ts';

test('a failed transaction rejects and does not report a saved adaptation', async () => {
  await clearHistory();
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (...args) {
    const request = put.apply(this, args);
    this.transaction.abort();
    return request;
  };
  try {
    await assert.rejects(saveEntry({ id: 'failed', timestamp: 1 }));
    assert.deepEqual(await loadEntries(), []);
  } finally {
    IDBObjectStore.prototype.put = put;
  }
});

test('concurrent saves retain exactly the newest 100 entries after completion', async () => {
  await clearHistory();
  await Promise.all(Array.from({ length: 103 }, (_, i) => saveEntry({ id: String(i), timestamp: i })));
  const saved = await loadEntries();
  assert.deepEqual(saved.map(e => e.id), Array.from({ length: 100 }, (_, i) => String(102 - i)));
});
