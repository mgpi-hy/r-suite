"""Local model tool-cycle tests with real temporary files and bounded protocol fixtures."""
import json
import pytest
import client
from local_tools import execute_tool


def test_local_tool_cycle_writes_in_selected_project(monkeypatch, tmp_path):
    monkeypatch.setenv('RECTOR_PROVIDER', 'ollama')
    monkeypatch.setenv('RECTOR_MODEL', 'local-test')
    monkeypatch.setenv('RECTOR_SONNET_MODEL', 'specialist-test')
    monkeypatch.delenv('RECTOR_API_KEY', raising=False)
    monkeypatch.setattr(client, '_CLAUDE_CLI', None)
    calls = []
    def respond(url, model, messages, **kwargs):
        calls.append((url, model, list(messages), kwargs))
        if len(calls) == 1:
            return {'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'write-1', 'type': 'function', 'function': {'name': 'Write', 'arguments': json.dumps({'path': 'result.txt', 'content': 'Written locally.'})}}]}
        assert messages[-1] == {'role': 'tool', 'tool_call_id': 'write-1', 'content': 'Saved result.txt'}
        return {'content': 'Completed.'}
    monkeypatch.setattr(client, 'chat_completion', respond)
    assert client.call_with_tools('sonnet', 'S', 'U', tools=['Write'], project_dir=tmp_path) == 'Completed.'
    assert (tmp_path / 'result.txt').read_text() == 'Written locally.'
    assert calls[0][1] == 'specialist-test'
    assert calls[0][3]['api_key'] == ''
    assert [t['function']['name'] for t in calls[0][3]['tools']] == ['Write']


def test_file_tools_reject_disabled_and_escaping_writes(tmp_path):
    for path, allowed in [('blocked.txt', {'Read'}), ('../escape.txt', {'Write'}), ('.git/config', {'Write'})]:
        with pytest.raises(ValueError):
            execute_tool('Write', {'path': path, 'content': 'bad'}, tmp_path, allowed)
    assert not list(tmp_path.iterdir())
    (tmp_path / 'text.txt').write_text('same same')
    with pytest.raises(ValueError, match='exactly one'):
        execute_tool('Edit', {'path': 'text.txt', 'old_text': 'same', 'new_text': 'changed'}, tmp_path, {'Edit'})
    assert (tmp_path / 'text.txt').read_text() == 'same same'


def test_plain_calls_cannot_execute_model_requested_tools(monkeypatch, tmp_path):
    monkeypatch.setenv('RECTOR_PROVIDER', 'lmstudio')
    monkeypatch.setenv('RECTOR_MODEL', 'local-test')
    count = 0
    def respond(url, model, messages, **kwargs):
        nonlocal count
        count += 1
        assert kwargs['tools'] == []
        if count == 1:
            return {'tool_calls': [{'id': '1', 'function': {'name': 'Write', 'arguments': json.dumps({'path': str(tmp_path / 'bad.txt'), 'content': 'bad'})}}]}
        assert 'not enabled' in messages[-1]['content']
        return {'content': 'No tools.'}
    monkeypatch.setattr(client, 'chat_completion', respond)
    assert client.call('haiku', 'S', 'U') == 'No tools.'
    assert not (tmp_path / 'bad.txt').exists()
