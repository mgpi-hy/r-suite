import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCMUDict } from '../src/engine/cmudict.ts';

test('a successful HTTP response containing HTML is not a loaded dictionary', async () => {
  const fetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('<!doctype html>\n<html><body>App fallback</body></html>');
  try { await assert.rejects(loadCMUDict('/missing.txt'), /dictionary/i); }
  finally { globalThis.fetch = fetch; }
});

test('dictionary loading preserves variant pronunciations', async () => {
  const fetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(';;; test\nREAD R IY1 D\nREAD(1) R EH1 D\n');
  try { assert.deepEqual((await loadCMUDict('/cmudict.txt')).get('read'), [['R','IY1','D'],['R','EH1','D']]); }
  finally { globalThis.fetch = fetch; }
});
