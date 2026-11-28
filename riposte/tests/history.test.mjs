import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EditHistory } from '../src/engine/history.ts';
const state = label => [{ id: 'root', label: 'Claim', children: [{ id: 'child', label, children: [] }] }];
test('successive nested text edits undo and redo without changing node IDs', () => {
 const history = new EditHistory();
 history.push(state('A')); history.push(state('B'));
 assert.deepEqual(history.undo(state('C')), state('B'));
 assert.deepEqual(history.undo(state('B')), state('A'));
 assert.deepEqual(history.redo(state('A')), state('B'));
 history.push(state('B'));
 assert.equal(history.canRedo, false);
 assert.deepEqual(history.undo(state('D')), state('B'));
});
test('snapshots are isolated and a new case has no old history', () => {
 const history = new EditHistory(); const before = state('A');
 history.push(before); before[0].children[0].label = 'mutated';
 assert.deepEqual(history.undo(state('B')), state('A'));
 assert.equal(new EditHistory().undo(state('Other case')), null);
});
