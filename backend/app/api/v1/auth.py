"""Authentication routes: Supabase OAuth session verification, profile endpoints and
(local development only) an email sign-in that issues backend-signed tokens.
"""

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, resolve_profile
from app.core.exceptions import ForbiddenError
from app.core.security import TokenClaims, create_dev_token
from app.models.profile import Profile
from app.repositories import profile_repo
from app.schemas.auth import AuthConfigOut, DevLoginRequest, DevLoginResponse, ProfileOut, ProfileUpdate

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/config", response_model=AuthConfigOut)
def auth_config(settings: Settings = Depends(get_settings)):
    return AuthConfigOut(
        dev_auth_enabled=settings.dev_auth_enabled,
        supabase_configured=settings.supabase_configured,
        supabase_url=settings.supabase_url,
        supabase_anon_key=settings.supabase_anon_key if settings.supabase_configured else None,
    )


@router.post("/dev-login", response_model=DevLoginResponse)
def dev_login(
    payload: DevLoginRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    if not settings.dev_auth_enabled:
        raise ForbiddenError("Development sign-in is disabled")
    user_id = uuid.uuid5(uuid.NAMESPACE_URL, f"mailto:{payload.email}")
    claims = TokenClaims(
        sub=str(user_id),
        email=payload.email,
        full_name=payload.full_name,
        is_dev=True,
    )
    profile = resolve_profile(db, claims, settings)
    if not profile.is_active and profile.role != "admin":
        raise ForbiddenError("Your account has been deactivated. Please contact your teacher.")
    token = create_dev_token(claims, settings)
    return DevLoginResponse(access_token=token, user=ProfileOut.model_validate(profile))


@router.get("/me", response_model=ProfileOut)
def me(user: Profile = Depends(get_current_user)):
    return ProfileOut.model_validate(user)


@router.patch("/me", response_model=ProfileOut)
def update_me(
    payload: ProfileUpdate,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updated = profile_repo.update_profile(db, user, full_name=payload.full_name)
    return ProfileOut.model_validate(updated)
