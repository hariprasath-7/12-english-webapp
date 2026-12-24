"""Vercel serverless entry point for the FastAPI backend.

Deploy this repository's `backend/` directory as the Vercel project root.
"""

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402,F401

__all__ = ["app"]
