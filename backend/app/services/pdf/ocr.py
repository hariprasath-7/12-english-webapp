"""OCR fallback layer. Tesseract (local) or a configurable HTTP OCR service."""

import base64
import io
import shutil

import httpx

from app.core.config import Settings
from app.core.logging import get_logger

logger = get_logger(__name__)


def ocr_image_bytes(image_bytes: bytes, settings: Settings) -> str | None:
    """Return OCR text for a page image, or None when OCR is unavailable/failed."""
    provider = (settings.ocr_provider or "none").lower()
    if provider == "none":
        return None

    if provider == "tesseract":
        if not shutil.which("tesseract"):
            logger.warning("OCR provider is tesseract but the tesseract binary is not installed")
            return None
        try:
            import pytesseract
            from PIL import Image

            image = Image.open(io.BytesIO(image_bytes))
            return pytesseract.image_to_string(image)
        except Exception as exc:  # pragma: no cover - depends on local binaries
            logger.warning("Tesseract OCR failed: %s", exc)
            return None

    if provider == "http":
        if not settings.ocr_api_url:
            logger.warning("OCR provider is http but OCR_API_URL is not configured")
            return None
        headers = {"Content-Type": "application/json"}
        if settings.ocr_api_key:
            headers["Authorization"] = f"Bearer {settings.ocr_api_key}"
        payload = {"image_base64": base64.b64encode(image_bytes).decode("ascii"), "mime_type": "image/png"}
        try:
            response = httpx.post(settings.ocr_api_url, json=payload, headers=headers, timeout=60)
            response.raise_for_status()
            body = response.json()
            text = body.get("text") or body.get("result") or ""
            return str(text) or None
        except Exception as exc:
            logger.warning("HTTP OCR failed: %s", exc)
            return None

    logger.warning("Unknown OCR provider '%s'", provider)
    return None
