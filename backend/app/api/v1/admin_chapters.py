"""Admin: chapter, content section and AI generation management."""

import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.deps import require_admin
from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.textbook import ChapterStatus
from app.repositories import chapter_repo, textbook_repo
from app.schemas.common import MessageOut
from app.schemas.job import JobOut
from app.schemas.textbook import (
    ChapterAdminDetailOut,
    ChapterAdminOut,
    ChapterContentCreate,
    ChapterContentOut,
    ChapterContentUpdate,
    ChapterCreate,
    ChapterUpdate,
    GenerateQuestionsRequest,
)
from app.services.ai.provider import ProviderNotConfigured, get_provider
from app.services.chapters import service as chapter_service
from app.services.jobs.service import create_job, run_job_with_retries

router = APIRouter(prefix="/admin", tags=["admin"])


def _chapter_detail(db: Session, chapter) -> ChapterAdminDetailOut:
    base = chapter_service.chapter_to_admin_out(db, chapter).model_dump()
    content = [
        ChapterContentOut.model_validate(section)
        for section in sorted(chapter.content_sections or [], key=lambda c: c.order_index)
    ]
    return ChapterAdminDetailOut(**base, content=content)


@router.get("/chapters", response_model=list[ChapterAdminOut])
def list_chapters(
    textbook_id: uuid.UUID | None = None,
    status_filter: str | None = None,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    status: str | None = None,
):
    effective_status = status or status_filter
    if effective_status and effective_status not in ("draft", "published"):
        raise ValidationAppError("status must be 'draft' or 'published'")
    if textbook_id:
        chapters = chapter_repo.list_by_textbook(db, textbook_id)
        if effective_status:
            chapters = [c for c in chapters if c.status == effective_status]
    elif effective_status == ChapterStatus.PUBLISHED:
        chapters = chapter_repo.list_all(db, status=ChapterStatus.PUBLISHED)
    elif effective_status == ChapterStatus.DRAFT:
        chapters = [c for c in chapter_repo.list_all(db) if c.status == ChapterStatus.DRAFT]
    else:
        chapters = chapter_repo.list_all(db)
    textbooks = {t.id: t for t in textbook_repo.list_all(db)}
    return [chapter_service.chapter_to_admin_out(db, c, textbooks.get(c.textbook_id)) for c in chapters]


@router.post("/chapters", response_model=ChapterAdminOut, status_code=status.HTTP_201_CREATED)
def create_chapter(payload: ChapterCreate, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    chapter = chapter_service.create_chapter(db, payload)
    return chapter_service.chapter_to_admin_out(db, chapter)


@router.get("/chapters/{chapter_id}", response_model=ChapterAdminDetailOut)
def get_chapter(chapter_id: uuid.UUID, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    chapter = chapter_repo.get_with_content(db, chapter_id)
    if chapter is None:
        raise NotFoundError("Chapter not found")
    return _chapter_detail(db, chapter)


@router.patch("/chapters/{chapter_id}", response_model=ChapterAdminOut)
def update_chapter(
    chapter_id: uuid.UUID,
    payload: ChapterUpdate,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    chapter = chapter_service.get_chapter_or_404(db, chapter_id)
    updated = chapter_service.update_chapter(db, chapter, payload)
    return chapter_service.chapter_to_admin_out(db, updated)


@router.delete("/chapters/{chapter_id}", response_model=MessageOut)
def delete_chapter(chapter_id: uuid.UUID, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    chapter = chapter_service.get_chapter_or_404(db, chapter_id)
    chapter_service.delete_chapter(db, chapter)
    return MessageOut(message="Chapter deleted")


@router.post("/chapters/{chapter_id}/content", response_model=ChapterContentOut, status_code=201)
def create_content(
    chapter_id: uuid.UUID,
    payload: ChapterContentCreate,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    chapter = chapter_service.get_chapter_or_404(db, chapter_id)
    return chapter_service.add_content(db, chapter, payload)


@router.patch("/content/{content_id}", response_model=ChapterContentOut)
def update_content(
    content_id: uuid.UUID,
    payload: ChapterContentUpdate,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    content = chapter_repo.get_content(db, content_id)
    if content is None:
        raise NotFoundError("Content section not found")
    return chapter_service.update_content(db, content, payload)


@router.delete("/content/{content_id}", response_model=MessageOut)
def delete_content(content_id: uuid.UUID, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    content = chapter_repo.get_content(db, content_id)
    if content is None:
        raise NotFoundError("Content section not found")
    chapter_service.delete_content(db, content)
    return MessageOut(message="Content section deleted")


@router.post("/chapters/{chapter_id}/generate-questions", response_model=JobOut, status_code=202)
def generate_questions(
    chapter_id: uuid.UUID,
    payload: GenerateQuestionsRequest,
    background_tasks: BackgroundTasks,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    chapter = chapter_repo.get_with_content(db, chapter_id)
    if chapter is None:
        raise NotFoundError("Chapter not found")
    total_requested = payload.mcq_count + payload.fill_blank_count + payload.written_count
    if total_requested <= 0:
        raise ValidationAppError("Request at least one question to generate")
    if not any((section.content_en or "").strip() for section in chapter.content_sections):
        raise ValidationAppError("Add chapter content before generating questions")
    try:
        get_provider(settings)
    except ProviderNotConfigured as exc:
        raise ValidationAppError(str(getattr(exc, "args", [str(exc)])[0])) from exc

    job = create_job(
        db,
        job_type="generate_questions",
        textbook_id=chapter.textbook_id,
        chapter_id=chapter.id,
        created_by=user.id,
        payload=payload.model_dump(),
    )
    job.total_items = total_requested
    db.commit()
    background_tasks.add_task(run_job_with_retries, job.id, settings)
    return JobOut.model_validate(job)
