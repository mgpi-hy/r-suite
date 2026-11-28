"""
Register v2 backend.
FastAPI server routing adaptations to local or hosted model providers.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, Literal

from client import call_via_cli, call_via_sdk, complete_text, CLI_AVAILABLE

app = FastAPI(title="Register API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class AdaptRequest(BaseModel):
    system_prompt: str
    user_message: str
    api_key: Optional[str] = None
    max_tokens: int = Field(default=4096, ge=1, le=32768)
    provider: Literal["ollama", "lmstudio", "openai-compatible", "anthropic", "claude-cli"] = "ollama"
    base_url: str = "http://localhost:11434/v1"
    model: str = ""


class StatusResponse(BaseModel):
    cli_available: bool
    status: str


@app.get("/api/status")
def status() -> StatusResponse:
    return StatusResponse(
        cli_available=CLI_AVAILABLE,
        status="ok",
    )


@app.post("/api/adapt")
def adapt(req: AdaptRequest):
    try:
        if not req.model.strip():
            raise HTTPException(status_code=400, detail="Choose a model in Settings.")
        if req.provider == "claude-cli":
            raw = call_via_cli(req.system_prompt, req.user_message, req.max_tokens, req.model)
        elif req.provider == "anthropic":
            if not req.api_key:
                raise HTTPException(status_code=400, detail="An Anthropic API key is required for this provider.")
            raw = call_via_sdk(req.api_key, req.system_prompt, req.user_message, req.max_tokens, req.model, req.base_url)
        else:
            raw = complete_text(req.base_url, req.model, req.system_prompt, req.user_message,
                                api_key=req.api_key or "", max_tokens=req.max_tokens)
        return {"raw_response": raw}
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
