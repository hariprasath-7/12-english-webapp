"""Persistent job orchestration with retries and error states."""

import time
import uuid

from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import SessionLocal
from app.core.exceptions import ProcessingError, ValidationAppError
from app.core.logging import get_logger
from app.models.job import GenerationJob, JobStatus, JobType
from app.models.textbook import TextbookStatus
from app.repositories import chapter_repo, job_repo, textbook_repo
from app.services.ai.generator import generate_for_chapter
from app.services.ai.provider import ProviderNotConfigured, get_provider
from app.services.textbooks.processor import process_textbook

logger = get_logger(__name__)

MAX_INLINE_RETRIES = 10


class NonRetryableJobError(Exception):
    pass


def create_job(
    db: Session,
    *,
    job_type: str,
    textbook_id=None,
    chapter_id=None,
    created_by=None,
    payload: dict | None = None,
    max_attempts: int | None = None,
) -> GenerationJob:
    settings = get_settings()
    job = GenerationJob(
        job_type=job_type,
        textbook_id=textbook_id,
        chapter_id=chapter_id,
        created_by=created_by,
        payload=payload,
        status=JobStatus.QUEUED,
        max_attempts=max_attempts or settings.job_max_attempts,
    )
    return job_repo.add(db, job)


def _set_textbook_failed(db: Session, textbook_id, message: str) -> None:
    if not textbook_id:
        return
    textbook = textbook_repo.get(db, textbook_id)
    if textbook and textbook.status != TextbookStatus.PROCESSED:
        textbook.status = TextbookStatus.FAILED
        db.commit()


def run_job_once(job_id: uuid.UUID, settings: Settings | None = None) -> str:
    """Execute one attempt of a job. Returns the resulting job status."""
    settings = settings or get_settings()
    db = SessionLocal()
    textbook_id = None
    try:
        job = job_repo.get(db, job_id)
        if job is None:
            return "missing"
        if job.status in (JobStatus.COMPLETED, JobStatus.RUNNING):
            return job.status
        job = job_repo.mark_started(db, job)
        textbook_id = job.textbook_id

        if job.job_type == JobType.PROCESS_TEXTBOOK:
            textbook = textbook_repo.get(db, job.textbook_id)
            if textbook is None:
                raise NonRetryableJobError("Textbook no longer exists")
            textbook.status = TextbookStatus.PROCESSING
            db.commit()
            summary = process_textbook(db, textbook, job, settings)
        elif job.job_type == JobType.GENERATE_QUESTIONS:
            chapter = chapter_repo.get_with_content(db, job.chapter_id)
            if chapter is None:
                raise NonRetryableJobError("Chapter no longer exists")
            try:
                provider = get_provider(settings)
            except ProviderNotConfigured as exc:
                raise NonRetryableJobError(str(exc)) from exc
            payload = job.payload or {}
            summary = generate_for_chapter(
                db,
                chapter,
                provider=provider,
                mcq_count=int(payload.get("mcq_count", 0)),
                fill_blank_count=int(payload.get("fill_blank_count", 0)),
                written_count=int(payload.get("written_count", 0)),
                instructions=payload.get("instructions"),
                job_id=job.id,
                created_by=job.created_by,
            )
        else:
            raise NonRetryableJobError(f"Unknown job type '{job.job_type}'")

        job = job_repo.get(db, job_id)
        job_repo.mark_completed(db, job, summary)
        return JobStatus.COMPLETED

    except (NonRetryableJobError, ValidationAppError) as exc:
        logger.error("Job %s failed permanently: %s", job_id, exc)
        db.rollback()
        job = job_repo.get(db, job_id)
        if job:
            job_repo.mark_failed_final(db, job, str(getattr(exc, "message", exc)))
        _set_textbook_failed(db, textbook_id, str(exc))
        return JobStatus.FAILED

    except Exception as exc:  # noqa: BLE001 - job boundary must capture everything
        logger.exception("Job %s attempt failed", job_id)
        db.rollback()
        job = job_repo.get(db, job_id)
        if job:
            job_repo.mark_failed_attempt(db, job, f"{exc.__class__.__name__}: {exc}")
            if job.status == JobStatus.FAILED:
                _set_textbook_failed(db, textbook_id, str(exc))
            return job.status
        return "missing"
    finally:
        db.close()


def run_job_with_retries(job_id: uuid.UUID, settings: Settings | None = None) -> str:
    """Run a job, retrying immediately while attempts remain. Safe to call as a background task."""
    status = JobStatus.QUEUED
    for _ in range(MAX_INLINE_RETRIES):
        status = run_job_once(job_id, settings=settings)
        if status in (JobStatus.COMPLETED, JobStatus.FAILED, "missing"):
            return status
        time.sleep(0.2)
    return status


def retry_job(db: Session, job: GenerationJob) -> GenerationJob:
    if job.status != JobStatus.FAILED:
        raise ValidationAppError("Only failed jobs can be retried")
    job.status = JobStatus.QUEUED
    job.attempts = 0
    job.progress = 0
    job.error_message = None
    job.completed_at = None
    job.started_at = None
    if job.textbook_id:
        textbook = textbook_repo.get(db, job.textbook_id)
        if textbook and textbook.status == TextbookStatus.FAILED:
            textbook.status = TextbookStatus.PROCESSING
    return job_repo.save(db, job)


_ = ProcessingError
