"""Database engine and session management."""

import os
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


def _build_engine(database_url: str):
    is_sqlite = database_url.startswith("sqlite")
    if is_sqlite:
        return create_engine(
            database_url,
            connect_args={"check_same_thread": False},
            pool_pre_ping=True,
            future=True,
        )

    connect_args: dict = {"connect_timeout": 5}
    if database_url.startswith("postgresql+psycopg"):
        # Disable server-side prepared statements for Supabase PgBouncer transaction mode (:6543).
        connect_args["prepare_threshold"] = None

    if os.environ.get("VERCEL"):
        # Avoid stale pooled TCP sockets freezing across serverless Lambda invocations.
        return create_engine(
            database_url,
            connect_args=connect_args,
            poolclass=NullPool,
            future=True,
        )

    return create_engine(
        database_url,
        connect_args=connect_args,
        pool_pre_ping=True,
        pool_recycle=60,
        pool_size=2,
        max_overflow=2,
        future=True,
    )


engine = _build_engine(get_settings().database_url)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False, class_=Session)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
