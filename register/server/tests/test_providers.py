import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import sys
import pytest
from fastapi.testclient import TestClient
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import app


@pytest.fixture
def model_server():
    requests = []
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            data = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            requests.append((self.path, dict(self.headers), data))
            if self.path == '/v1/messages':
                reply = {'id': 'msg_fixture', 'type': 'message', 'role': 'assistant', 'model': 'fixture', 'content': [{'type': 'text', 'text': 'Adapted locally.'}], 'stop_reason': 'end_turn', 'stop_sequence': None, 'usage': {'input_tokens': 2, 'output_tokens': 3}}
            else:
                reply = {'choices': [{'message': {'content': 'Adapted locally.'}, 'finish_reason': 'stop'}]}
            self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers()
            self.wfile.write(json.dumps(reply).encode())
        def log_message(self, *args): pass
    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    thread = Thread(target=server.serve_forever, daemon=True); thread.start()
    yield f'http://127.0.0.1:{server.server_port}/v1', requests
    server.shutdown(); server.server_close(); thread.join()


def test_local_adaptation_without_api_key(model_server):
    url, requests = model_server
    response = TestClient(app).post('/api/adapt', json={'system_prompt': 'S', 'user_message': 'U', 'provider': 'ollama', 'base_url': url, 'model': 'fixture'})
    assert response.status_code == 200
    assert response.json() == {'raw_response': 'Adapted locally.'}
    assert requests[0][0] == '/v1/chat/completions'
    assert 'Authorization' not in requests[0][1]
    assert requests[0][2]['model'] == 'fixture'


def test_anthropic_base_url_has_one_version_prefix(model_server):
    url, requests = model_server
    response = TestClient(app).post('/api/adapt', json={'system_prompt': 'S', 'user_message': 'U', 'provider': 'anthropic', 'base_url': url, 'model': 'fixture', 'api_key': 'test-only'})
    assert response.status_code == 200, response.text
    assert response.json() == {'raw_response': 'Adapted locally.'}
    assert requests[0][0] == '/v1/messages'
    assert requests[0][2]['model'] == 'fixture'


def test_invalid_configuration_stays_a_client_error():
    client = TestClient(app)
    for extra, message in [({}, 'Choose a model'), ({'provider': 'anthropic', 'model': 'fixture'}, 'API key is required')]:
        response = client.post('/api/adapt', json={'system_prompt': 'S', 'user_message': 'U', **extra})
        assert response.status_code == 400
        assert message in response.json()['detail']
