import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBackup, parseBackup, localDate } from '../src/engine/backup.ts';
const event = { id: 1, date: '2024-02-29', label: 'Test event', type: 'unknown', triggers: ['test'], features: 'Synthetic fixture', duration: null, after: null, note: null, journal: null };
test('backups round-trip every field and an intentionally empty log', () => {
 assert.deepEqual(parseBackup(createBackup([event])), [event]);
 assert.deepEqual(parseBackup(createBackup([])), []);
});
test('malformed backups reject before restoration', () => {
 for (const data of [[event, event], [{ ...event, date: '2024-02-30' }], [{ ...event, triggers: 'wrong' }], [{ ...event, type: 'invalid' }]]) {
  assert.throws(() => parseBackup(createBackup(data)), /invalid|duplicate/);
 }
 assert.throws(() => parseBackup('{"version":2,"format":"reflex-backup","events":[]}'), /version 1/);
});
test('event dates follow the local calendar rather than UTC', () => {
 const previous = process.env.TZ; process.env.TZ = 'America/Denver';
 try { assert.equal(localDate(new Date('2026-11-28T01:00:00Z')), '2026-11-27'); }
 finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
});
