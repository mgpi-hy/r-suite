"""Dependency-free client for local and hosted OpenAI-compatible chat servers."""
import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None  # Never forward provider credentials to a redirect target.


def chat_completion(base_url, model, messages, *, api_key="", max_tokens=4096,
                    timeout=180, tools=None):
    parts = urlsplit(base_url)
    if parts.scheme not in ("http", "https") or not parts.netloc or parts.username or parts.password or parts.query or parts.fragment:
        raise ValueError("Use an HTTP(S) API base URL without embedded credentials, query, or fragment.")
    if not model or not model.strip():
        raise ValueError("Configure a model name installed on the local server or available from the selected provider.")
    body = {"model": model, "messages": messages, "max_tokens": max_tokens, "stream": False}
    if tools:
        body["tools"] = tools
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    request = Request(base_url.rstrip("/") + "/chat/completions",
                      data=json.dumps(body).encode(), headers=headers, method="POST")
    try:
        with build_opener(NoRedirect()).open(request, timeout=timeout) as response:
            data = json.load(response)
    except HTTPError as error:
        raise RuntimeError(f"Model server returned HTTP {error.code}. Check the endpoint, model, and credentials.") from error
    except (URLError, TimeoutError) as error:
        raise RuntimeError(f"Cannot reach the configured model server: {error.reason if isinstance(error, URLError) else error}") from error
    except (ValueError, UnicodeError) as error:
        raise RuntimeError("Model server returned invalid JSON.") from error
    choices = data.get("choices", []) if isinstance(data, dict) else []
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict) or not isinstance(choices[0].get("message"), dict):
        raise RuntimeError("Model server response has no assistant message.")
    if choices[0].get("finish_reason") == "length":
        raise RuntimeError("Model response was truncated. Shorten the input or increase the output allowance.")
    message = choices[0]["message"]
    if not message.get("tool_calls") and not isinstance(message.get("content"), str):
        raise RuntimeError("Model server returned neither text nor tool calls.")
    return message


def complete_text(base_url, model, system, user_message, **kwargs):
    result = chat_completion(base_url, model, [
        {"role": "system", "content": system}, {"role": "user", "content": user_message},
    ], **kwargs)
    text = result.get("content")
    if not isinstance(text, str) or not text.strip():
        raise RuntimeError("Model server returned no text content.")
    return text
