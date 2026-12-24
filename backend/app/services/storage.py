"""Private file storage: Supabase Storage (production) or local filesystem (development/tests)."""

import base64
from pathlib import Path, PurePosixPath

import httpx

from app.core.config import Settings, get_settings
from app.core.exceptions import ProcessingError
from app.core.logging import get_logger

logger = get_logger(__name__)


def _clean_path(path: str) -> str:
    cleaned = str(PurePosixPath(path.replace("\\", "/")))
    if cleaned.startswith("/") or ".." in cleaned.split("/") or not cleaned:
        raise ValueError("Invalid storage path")
    return cleaned


class StorageService:
    def __init__(self, settings: Settings | None = None):
        self.settings = settings or get_settings()
        self.backend = self.settings.resolved_storage_backend
        self.bucket = self.settings.supabase_storage_bucket

    # ----- local backend -----
    def _local_root(self) -> Path:
        root = Path(self.settings.local_storage_dir).resolve()
        root.mkdir(parents=True, exist_ok=True)
        return root

    def _local_path(self, path: str) -> Path:
        cleaned = _clean_path(path)
        root = self._local_root()
        full = (root / cleaned).resolve()
        if root not in full.parents and full != root:
            raise ValueError("Invalid storage path")
        return full

    # ----- supabase backend -----
    def _supabase_headers(self, *, content_type: str | None = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.settings.supabase_service_role_key}",
            "apikey": self.settings.supabase_service_role_key or "",
        }
        if content_type:
            headers["Content-Type"] = content_type
        return headers

    def _supabase_base(self) -> str:
        return f"{self.settings.supabase_url}/storage/v1"

    def save_bytes(self, path: str, data: bytes, *, content_type: str = "application/octet-stream") -> str:
        cleaned = _clean_path(path)
        if self.backend == "supabase":
            url = f"{self._supabase_base()}/object/{self.bucket}/{cleaned}"
            try:
                response = httpx.post(
                    url,
                    content=data,
                    headers={**self._supabase_headers(content_type=content_type), "x-upsert": "true"},
                    timeout=120,
                )
                response.raise_for_status()
            except httpx.HTTPError as exc:
                logger.error("Supabase storage upload failed: %s", exc)
                raise ProcessingError("Could not upload file to private storage") from exc
            return cleaned

        target = self._local_path(cleaned)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return cleaned

    def read_bytes(self, path: str) -> bytes:
        cleaned = _clean_path(path)
        if self.backend == "supabase":
            url = f"{self._supabase_base()}/object/{self.bucket}/{cleaned}"
            try:
                response = httpx.get(url, headers=self._supabase_headers(), timeout=120)
                response.raise_for_status()
            except httpx.HTTPError as exc:
                logger.error("Supabase storage download failed: %s", exc)
                raise ProcessingError("Could not read file from private storage") from exc
            return response.content

        target = self._local_path(cleaned)
        if not target.exists():
            raise ProcessingError("Stored file could not be found")
        return target.read_bytes()

    def delete(self, path: str) -> None:
        cleaned = _clean_path(path)
        if self.backend == "supabase":
            url = f"{self._supabase_base()}/object/{self.bucket}/{cleaned}"
            try:
                httpx.delete(url, headers=self._supabase_headers(), timeout=60)
            except httpx.HTTPError as exc:
                logger.warning("Supabase storage delete failed: %s", exc)
            return
        target = self._local_path(cleaned)
        if target.exists():
            target.unlink()

    def signed_url(self, path: str, expires_in: int = 300) -> str | None:
        """Create a short-lived signed URL for private files (Supabase only)."""
        if self.backend != "supabase":
            return None
        cleaned = _clean_path(path)
        url = f"{self._supabase_base()}/object/sign/{self.bucket}/{cleaned}"
        try:
            response = httpx.post(
                url,
                json={"expiresIn": expires_in},
                headers=self._supabase_headers(content_type="application/json"),
                timeout=30,
            )
            response.raise_for_status()
            signed = response.json().get("signedURL")
            if signed:
                return f"{self.settings.supabase_url}/storage/v1{signed}"
        except httpx.HTTPError as exc:
            logger.warning("Supabase signed URL failed: %s", exc)
        return None


def get_storage(settings: Settings | None = None) -> StorageService:
    return StorageService(settings)


def decode_base64(data: str) -> bytes:
    return base64.b64decode(data)
