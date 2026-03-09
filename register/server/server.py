"""
Register v2 backend.
FastAPI server proxying adaptation requests to Claude via CLI or SDK.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

from client import call_via_cli, call_via_sdk, CLI_AVAILABLE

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
    max_tokens: int = 4096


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
        if req.api_key:
            raw = call_via_sdk(req.api_key, req.system_prompt, req.user_message, req.max_tokens)
        elif CLI_AVAILABLE:
            raw = call_via_cli(req.system_prompt, req.user_message, req.max_tokens)
        else:
            raise HTTPException(
                status_code=400,
                detail="No API key provided and Claude CLI not available. Enter an API key in Settings.",
            )
        return {"raw_response": raw}
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
