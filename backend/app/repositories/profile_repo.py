"""Profile repository."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.profile import Profile


def get_by_id(db: Session, profile_id: uuid.UUID) -> Profile | None:
    return db.get(Profile, profile_id)


def get_by_email(db: Session, email: str) -> Profile | None:
    return db.scalar(select(Profile).where(Profile.email == email.lower()))


def update_profile(db: Session, profile: Profile, *, full_name: str) -> Profile:
    profile.full_name = full_name
    db.commit()
    db.refresh(profile)
    return profile
