"""JWT verification for Supabase Auth tokens and (development only) local tokens."""

from dataclasses import dataclass

import jwt
from jwt import PyJWKClient

from app.core.config import Settings, get_settings
from app.core.exceptions import UnauthorizedError
from app.core.logging import get_logger

logger = get_logger(__name__)

_jwk_clients: dict[str, PyJWKClient] = {}


@dataclass(frozen=True)
class TokenClaims:
    sub: str
    email: str
    full_name: str | None = None
    avatar_url: str | None = None
    is_dev: bool = False


def _get_jwk_client(supabase_url: str) -> PyJWKClient:
    client = _jwk_clients.get(supabase_url)
    if client is None:
        client = PyJWKClient(f"{supabase_url}/auth/v1/.well-known/jwks.json", cache_keys=True)
        _jwk_clients[supabase_url] = client
    return client


def _claims_from_payload(payload: dict, *, is_dev: bool = False) -> TokenClaims:
    sub = payload.get("sub")
    email = payload.get("email")
    if not sub or not email:
        raise UnauthorizedError("Token is missing required identity claims")
    metadata = payload.get("user_metadata") or {}
    return TokenClaims(
        sub=str(sub),
        email=str(email).lower(),
        full_name=metadata.get("full_name") or metadata.get("name") or payload.get("name"),
        avatar_url=metadata.get("avatar_url") or payload.get("picture"),
        is_dev=is_dev,
    )


def verify_token(token: str, settings: Settings | None = None) -> TokenClaims:
    settings = settings or get_settings()
    if not token:
        raise UnauthorizedError("Missing bearer token")

    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise UnauthorizedError("Malformed token") from exc

    alg = header.get("alg", "")

    # Development-only HS256 tokens issued by /auth/dev-login.
    if settings.dev_auth_enabled and alg == "HS256":
        try:
            payload = jwt.decode(
                token,
                settings.dev_jwt_secret,
                algorithms=["HS256"],
                options={"require": ["sub", "exp"]},
            )
        except jwt.PyJWTError as exc:
            raise UnauthorizedError("Invalid token") from exc
        if payload.get("iss") != "dev-auth":
            raise UnauthorizedError("Invalid token issuer")
        return _claims_from_payload(payload, is_dev=True)

    # Supabase legacy symmetric JWT secret.
    if settings.supabase_jwt_secret and alg == "HS256":
        try:
            payload = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience=settings.supabase_jwt_audience,
                options={"require": ["sub", "exp"]},
            )
        except jwt.PyJWTError as exc:
            raise UnauthorizedError("Invalid token") from exc
        return _claims_from_payload(payload)

    # Supabase asymmetric signing keys via JWKS (ES256 / RS256).
    if settings.supabase_url and alg in {"ES256", "RS256"}:
        try:
            signing_key = _get_jwk_client(settings.supabase_url).get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience=settings.supabase_jwt_audience,
                options={"require": ["sub", "exp"]},
            )
        except jwt.PyJWTError as exc:
            logger.warning("Supabase JWKS token verification failed: %s", exc)
            raise UnauthorizedError("Invalid token") from exc
        except Exception as exc:  # network / JWKS failures
            logger.error("Could not verify token against Supabase JWKS: %s", exc)
            raise UnauthorizedError("Token verification failed") from exc
        return _claims_from_payload(payload)

    raise UnauthorizedError("Token verification is not configured for this signing algorithm")


def create_dev_token(claims: TokenClaims, settings: Settings) -> str:
    """Issue a short-lived HS256 token for local development sign-in."""
    import time

    now = int(time.time())
    payload = {
        "sub": claims.sub,
        "email": claims.email,
        "user_metadata": {"full_name": claims.full_name, "avatar_url": claims.avatar_url},
        "iss": "dev-auth",
        "iat": now,
        "exp": now + 60 * 60 * 12,
    }
    return jwt.encode(payload, settings.dev_jwt_secret, algorithm="HS256")
