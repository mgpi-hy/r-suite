import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAmazon } from '../src/parsers/amazon.ts';
import { parseTumblr } from '../src/parsers/tumblr.ts';
import { readDroppedItems } from '../src/utils/files.ts';

test('Amazon recognizes order columns even in a renamed CSV', async () => {
  const file = new File(['Order ID,Order Date,Title,Quantity\na,2024-01-02,"Book, volume 2",2\n'], 'download.CSV');
  const result = await parseAmazon([file]);
  assert.equal(result.success, true, result.error);
  assert.equal(result.data.points[0].content, 'Book, volume 2');
  assert.equal(result.data.points[0].metadata.quantity, '2');
});

test('Tumblr accepts a posts wrapper and Unix timestamps', async () => {
  const file = new File([JSON.stringify({ posts: [{ id: '123', timestamp: 1704067200, body: 'A post', tags: [] }] })], 'posts.json');
  const result = await parseTumblr([file]);
  assert.equal(result.success, true, result.error);
  assert.equal(result.data.points[0].timestamp.toISOString(), '2024-01-01T00:00:00.000Z');
  assert.equal(result.data.points[0].content, 'A post');
});

test('drops capture files synchronously when entry traversal is unavailable', async () => {
  const file = new File(['{}'], 'posts.json');
  let accessible = true;
  const pending = readDroppedItems([{ getAsFile: () => accessible ? file : null }]);
  accessible = false;
  assert.deepEqual(await pending, [file]);
});
