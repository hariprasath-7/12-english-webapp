"""Authentication dependencies and role checks."""

import uuid

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import TokenClaims, verify_token
from app.models.profile import Profile, ProfileRole

bearer_scheme = HTTPBearer(auto_error=False)


def resolve_profile(db: Session, claims: TokenClaims, settings: Settings) -> Profile:
    """Create or refresh a profile from verified token claims.

    Role is assigned exclusively from the server-side ADMIN_EMAILS allow-list.
    It is never taken from client supplied data.
    """
    try:
        user_id = uuid.UUID(str(claims.sub))
    except ValueError as exc:
        raise UnauthorizedError("Token subject is not a valid user id") from exc

    profile = db.get(Profile, user_id)
    desired_role = ProfileRole.ADMIN if claims.email in settings.admin_email_set else None

    if profile is None:
        profile = Profile(
            id=user_id,
            email=claims.email,
            full_name=claims.full_name,
            avatar_url=claims.avatar_url,
            role=desired_role or ProfileRole.STUDENT,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
        return profile

    changed = False
    if claims.full_name and profile.full_name != claims.full_name:
        profile.full_name = claims.full_name
        changed = True
    if claims.avatar_url and profile.avatar_url != claims.avatar_url:
        profile.avatar_url = claims.avatar_url
        changed = True
    if desired_role and profile.role != desired_role:
        profile.role = desired_role
        changed = True
    if changed:
        db.commit()
        db.refresh(profile)
    return profile


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Profile:
    if credentials is None or not credentials.credentials:
        raise UnauthorizedError("Authentication required")
    claims = verify_token(credentials.credentials, settings)
    return resolve_profile(db, claims, settings)


def require_admin(user: Profile = Depends(get_current_user)) -> Profile:
    if user.role != ProfileRole.ADMIN:
        raise ForbiddenError("Administrator access is required")
    return user


def ensure_owner(resource_owner_id: uuid.UUID | None, user: Profile) -> None:
    if resource_owner_id != user.id:
        raise ForbiddenError("You do not have access to this resource")


_ = select  # re-exported for repositories that import from this module historically
