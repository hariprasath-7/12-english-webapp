from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.schemas.common import ORMModel


class ProfileOut(ORMModel):
    id: UUID
    email: str
    full_name: str | None = None
    avatar_url: str | None = None
    role: Literal["student", "admin"]
    is_active: bool = True
    created_at: datetime


class ProfileUpdate(BaseModel):
    full_name: str = Field(min_length=1, max_length=200)

    @field_validator("full_name")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name cannot be empty")
        return v


class DevLoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    full_name: str | None = Field(default=None, max_length=200)

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Enter a valid email address")
        return v


class DevLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: ProfileOut


class AuthConfigOut(BaseModel):
    dev_auth_enabled: bool
    supabase_configured: bool
    supabase_url: str | None = None
    supabase_anon_key: str | None = None
