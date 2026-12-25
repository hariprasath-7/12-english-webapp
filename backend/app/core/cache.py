"""Simple thread-safe in-memory TTL cache for warm serverless instances."""

import threading
import time
from typing import Any

_lock = threading.Lock()
_store: dict[str, tuple[float, Any]] = {}


def cache_get(key: str) -> Any | None:
    now = time.monotonic()
    with _lock:
        entry = _store.get(key)
        if entry is None:
            return None
        expires_at, value = entry
        if now >= expires_at:
            _store.pop(key, None)
            return None
        return value


def cache_set(key: str, value: Any, ttl_seconds: float = 300.0) -> None:
    expires_at = time.monotonic() + ttl_seconds
    with _lock:
        _store[key] = (expires_at, value)


def cache_delete(key: str) -> None:
    with _lock:
        _store.pop(key, None)


def cache_clear_prefix(prefix: str) -> None:
    with _lock:
        keys = [k for k in _store if k.startswith(prefix)]
        for k in keys:
            _store.pop(k, None)
