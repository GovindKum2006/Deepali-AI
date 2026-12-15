"""Convenience script to run Deepali AI FastAPI server."""

import uvicorn
from app.config import load_settings

if __name__ == "__main__":
    cfg = load_settings()
    uvicorn.run("app.main:app", host=cfg.host, port=cfg.port, reload=True)
