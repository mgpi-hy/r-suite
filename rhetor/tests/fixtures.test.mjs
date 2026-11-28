import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIXTURE_1_TEXT, FIXTURE_1_ANNOTATIONS } from '../src/engine/fixtures.ts';
test('demo annotations highlight the claims described by their explanations', () => {
  const excerpts = Object.fromEntries(FIXTURE_1_ANNOTATIONS.annotations.map(a => [a.id, FIXTURE_1_TEXT.slice(a.start_offset, a.end_offset)]));
  assert.match(excerpts.a3, /There is no middle path here/);
  assert.match(excerpts.a4, /Industry leaders across the board agree/);
  assert.match(excerpts.a5, /let's be real for a second/);
  assert.match(excerpts.a6, /73% of Americans/);
});
