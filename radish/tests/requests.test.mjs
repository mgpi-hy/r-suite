import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LatestRequest } from '../src/engine/latestRequest.ts';
test('an older completion cannot replace a newer result or end its loading state', async () => {
 const requests = new LatestRequest(); let releaseOld; let result; let loading = true;
 const old = new Promise(resolve => { releaseOld = resolve; });
 const first = requests.begin();
 const pending = old.then(value => { if (first()) { result = value; loading = false; } });
 const latest = requests.begin();
 releaseOld('old'); await pending;
 assert.equal(result, undefined); assert.equal(loading, true);
 if (latest()) { result = 'new'; loading = false; }
 assert.equal(result, 'new'); assert.equal(loading, false);
 requests.cancel(); assert.equal(latest(), false);
});
