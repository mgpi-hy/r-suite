import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RectorSocket } from '../src/engine/websocket.ts';
// Controlled transport: fires browser WebSocket callbacks in adversarial order.
class Transport {
 static OPEN = 1; static instances = []; readyState = 0; sent = [];
 constructor() { Transport.instances.push(this); }
 open() { this.readyState = 1; this.onopen?.(); }
 close() { this.readyState = 3; }
 send(data) { this.sent.push(JSON.parse(data)); }
}
test('closed sends report failure; reconnect ignores obsolete callbacks', () => {
 const original = globalThis.WebSocket; globalThis.WebSocket = Transport;
 const connections = []; const events = [];
 const socket = new RectorSocket('ws://test', e => events.push(e), c => connections.push(c));
 try {
  assert.equal(socket.send({ action: 'submit', task: 'test' }), false);
  socket.connect(); const first = Transport.instances.at(-1); first.open();
  socket.connect(); assert.equal(Transport.instances.at(-1), first);
  assert.equal(socket.send({ action: 'submit', task: 'test' }), true);
  assert.deepEqual(first.sent, [{ action: 'submit', task: 'test' }]);
  socket.disconnect(); socket.connect(); const second = Transport.instances.at(-1); second.open();
  first.onclose(); first.onmessage({ data: '{"type":"error","message":"stale"}' });
  assert.equal(socket.connected, true);
  assert.deepEqual(connections, [true, false, true]);
  assert.deepEqual(events, []);
 } finally { socket.disconnect(); globalThis.WebSocket = original; }
});
test('disconnect discards events queued for a later microtask', async () => {
 const original = globalThis.WebSocket; globalThis.WebSocket = Transport;
 const events = []; const socket = new RectorSocket('ws://test', e => events.push(e), () => {});
 try {
  socket.connect(); const wire = Transport.instances.at(-1); wire.open();
  wire.onmessage({ data: '{"type":"error","message":"old session"}' });
  socket.disconnect(); await Promise.resolve();
  assert.deepEqual(events, []);
 } finally { socket.disconnect(); globalThis.WebSocket = original; }
});
