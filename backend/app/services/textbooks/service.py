"""Textbook upload, validation and admin views."""

import hashlib
import re
import uuid
from pathlib import PurePath

from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.exceptions import ConflictError, NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.textbook import Textbook, TextbookStatus
from app.repositories import job_repo, textbook_repo
from app.schemas.textbook import JobSummary, TextbookAdminOut, TextbookOut
from app.services.jobs.service import create_job
from app.services.pdf.extractor import is_valid_pdf_bytes
from app.services.storage import get_storage

_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def _safe_filename(filename: str) -> str:
    name = PurePath(filename or "textbook.pdf").name
    name = _SAFE_FILENAME_RE.sub("_", name).strip("._") or "textbook.pdf"
    return name[:200]


def upload_textbook(
    db: Session,
    *,
    filename: str,
    data: bytes,
    title: str,
    edition: str | None,
    description: str | None,
    user: Profile,
    settings: Settings | None = None,
) -> tuple[Textbook, object]:
    settings = settings or get_settings()
    title = (title or "").strip()
    if not title:
        raise ValidationAppError("Textbook title is required")
    if not filename or not filename.lower().endswith(".pdf"):
        raise ValidationAppError("Only PDF files are accepted")
    if not data:
        raise ValidationAppError("The uploaded file is empty")
    if len(data) > settings.max_pdf_bytes:
        raise ValidationAppError(f"PDF is too large. Maximum size is {settings.max_pdf_mb} MB")
    if not is_valid_pdf_bytes(data):
        raise ValidationAppError("The uploaded file is not a valid, readable PDF")

    checksum = hashlib.sha256(data).hexdigest()
    existing = textbook_repo.get_by_checksum(db, checksum)
    if existing is not None:
        raise ConflictError("This exact PDF has already been uploaded", details={"textbook_id": str(existing.id)})

    textbook_id = uuid.uuid4()
    safe_name = _safe_filename(filename)
    storage_path = f"textbooks/{textbook_id}/{safe_name}"
    storage = get_storage(settings)
    storage.save_bytes(storage_path, data, content_type="application/pdf")

    textbook = Textbook(
        id=textbook_id,
        title=title,
        edition=(edition or "").strip() or None,
        description=(description or "").strip() or None,
        original_filename=safe_name,
        storage_path=storage_path,
        file_size_bytes=len(data),
        checksum=checksum,
        status=TextbookStatus.UPLOADED,
        uploaded_by=user.id,
    )
    try:
        db.add(textbook)
        db.commit()
        db.refresh(textbook)
        job = create_job(
            db,
            job_type="process_textbook",
            textbook_id=textbook.id,
            created_by=user.id,
            payload={},
        )
    except Exception:
        db.rollback()
        storage.delete(storage_path)
        raise
    return textbook, job


def get_textbook_or_404(db: Session, textbook_id: uuid.UUID) -> Textbook:
    textbook = textbook_repo.get(db, textbook_id)
    if textbook is None:
        raise NotFoundError("Textbook not found")
    return textbook


def textbook_to_admin_out(db: Session, textbook: Textbook) -> TextbookAdminOut:
    total_q, published_q = textbook_repo.question_counts(db, textbook.id)
    latest = textbook_repo.latest_job(db, textbook.id)
    data = TextbookOut.model_validate(textbook).model_dump()
    return TextbookAdminOut(
        **data,
        chapter_count=textbook_repo.chapter_count(db, textbook.id),
        question_count=total_q,
        published_question_count=published_q,
        latest_job=JobSummary.model_validate(latest) if latest else None,
    )


def delete_textbook(db: Session, textbook: Textbook, settings: Settings | None = None) -> None:
    settings = settings or get_settings()
    path = textbook.storage_path
    textbook_repo.delete(db, textbook)
    try:
        get_storage(settings).delete(path)
    except Exception:
        pass


def reprocess_textbook(db: Session, textbook: Textbook, user: Profile) -> object:
    active = [
        j
        for j in job_repo.list_jobs(db, job_type="process_textbook", limit=200)
        if j.textbook_id == textbook.id and j.status in ("queued", "running")
    ]
    if active:
        raise ConflictError("A processing job is already active for this textbook")
    textbook.status = TextbookStatus.PROCESSING
    db.commit()
    return create_job(
        db,
        job_type="process_textbook",
        textbook_id=textbook.id,
        created_by=user.id,
        payload={},
    )
