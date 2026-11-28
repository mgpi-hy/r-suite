"""Hermetic HTTP boundary checks; no external server or credentials required."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import unittest
from shared.model_http import complete_text


class ModelHTTPTests(unittest.TestCase):
    def setUp(self):
        self.requests = []
        self.reply = {"choices": [{"message": {"content": "Local reply"}, "finish_reason": "stop"}]}
        owner = self
        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                owner.requests.append((self.path, dict(self.headers), json.loads(self.rfile.read(int(self.headers['Content-Length'])))))
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps(owner.reply).encode())
            def log_message(self, *args): pass
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.worker = Thread(target=self.server.serve_forever, daemon=True)
        self.worker.start()
        self.url = f'http://127.0.0.1:{self.server.server_port}/v1'

    def tearDown(self):
        self.server.shutdown(); self.server.server_close(); self.worker.join()

    def test_local_no_key_request_and_response(self):
        self.assertEqual(complete_text(self.url, 'fixture', 'S', 'U', max_tokens=123), 'Local reply')
        path, headers, body = self.requests[0]
        self.assertEqual(path, '/v1/chat/completions')
        self.assertNotIn('Authorization', headers)
        self.assertEqual(body, {'model': 'fixture', 'messages': [{'role': 'system', 'content': 'S'}, {'role': 'user', 'content': 'U'}], 'max_tokens': 123, 'stream': False})

    def test_malformed_and_truncated_responses(self):
        for reply, error in [({'choices': [None]}, 'no assistant'), ({'choices': [{'message': {'content': 'partial'}, 'finish_reason': 'length'}]}, 'truncated')]:
            with self.subTest(reply=reply):
                self.reply = reply
                with self.assertRaisesRegex(RuntimeError, error):
                    complete_text(self.url, 'fixture', 'S', 'U')
