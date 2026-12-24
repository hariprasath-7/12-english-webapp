"""Generation job repository."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.job import GenerationJob, JobStatus


def get(db: Session, job_id: uuid.UUID) -> GenerationJob | None:
    return db.get(GenerationJob, job_id)


def list_jobs(
    db: Session, *, status: str | None = None, job_type: str | None = None, limit: int = 100
) -> list[GenerationJob]:
    stmt = select(GenerationJob).order_by(GenerationJob.created_at.desc()).limit(limit)
    if status:
        stmt = stmt.where(GenerationJob.status == status)
    if job_type:
        stmt = stmt.where(GenerationJob.job_type == job_type)
    return list(db.scalars(stmt))


def add(db: Session, job: GenerationJob) -> GenerationJob:
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def save(db: Session, job: GenerationJob) -> GenerationJob:
    db.commit()
    db.refresh(job)
    return job


def mark_started(db: Session, job: GenerationJob) -> GenerationJob:
    job.status = JobStatus.RUNNING
    job.attempts = (job.attempts or 0) + 1
    job.started_at = datetime.now(timezone.utc)
    job.error_message = None
    return save(db, job)


def mark_completed(db: Session, job: GenerationJob, summary: dict) -> GenerationJob:
    job.status = JobStatus.COMPLETED
    job.progress = 100
    job.result_summary = summary
    job.completed_at = datetime.now(timezone.utc)
    job.error_message = None
    return save(db, job)


def mark_failed_attempt(db: Session, job: GenerationJob, error: str) -> GenerationJob:
    """Record a failed attempt; requeue while attempts remain."""
    if (job.attempts or 0) < (job.max_attempts or 1):
        job.status = JobStatus.QUEUED
    else:
        job.status = JobStatus.FAILED
        job.completed_at = datetime.now(timezone.utc)
    job.error_message = error[:4000]
    return save(db, job)


def mark_failed_final(db: Session, job: GenerationJob, error: str) -> GenerationJob:
    job.status = JobStatus.FAILED
    job.error_message = error[:4000]
    job.completed_at = datetime.now(timezone.utc)
    return save(db, job)
