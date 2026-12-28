"""Admin: dashboard, textbook upload/management and processing jobs."""

import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.cache import cache_delete, cache_get, cache_set
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.deps import require_admin
from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.antonym import AntonymWord
from app.models.exam import ExamParagraph, GrammarItem, OneMarkItem, PoetryItem, ProseQaItem, SpotErrorItem
from app.models.job import GenerationJob, JobStatus
from app.models.profile import Profile, ProfileRole
from app.models.question import Question, QuestionStatus
from app.models.textbook import Chapter, ChapterStatus, Textbook, TextbookStatus
from app.models.vocabulary import VocabularyStatus, VocabularyWord
from app.repositories import job_repo, textbook_repo
from app.schemas.common import MessageOut
from app.schemas.job import AdminDashboardOut, JobOut
from app.schemas.textbook import JobSummary, TextbookAdminOut, TextbookUploadOut
from app.services.jobs.service import create_job, retry_job, run_job_with_retries
from app.services.textbooks import service as textbook_service

router = APIRouter(prefix="/admin", tags=["admin"])


def _count(db: Session, stmt) -> int:
    return int(db.scalar(stmt) or 0)


ADMIN_DASHBOARD_CACHE_KEY = "admin:dashboard"


@router.get("/dashboard", response_model=AdminDashboardOut)
def admin_dashboard(response: Response, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "private, max-age=30"
    cached = cache_get(ADMIN_DASHBOARD_CACHE_KEY)
    if cached is not None:
        return cached
    recent_jobs = job_repo.list_jobs(db, limit=10)
    payload = AdminDashboardOut(
        textbooks_total=_count(db, select(func.count(Textbook.id))),
        textbooks_processing=_count(
            db,
            select(func.count(Textbook.id)).where(
                Textbook.status.in_([TextbookStatus.PROCESSING, TextbookStatus.UPLOADED])
            ),
        ),
        chapters_total=_count(db, select(func.count(Chapter.id))),
        chapters_published=_count(db, select(func.count(Chapter.id)).where(Chapter.status == ChapterStatus.PUBLISHED)),
        questions_total=_count(db, select(func.count(Question.id))),
        questions_pending_review=_count(
            db, select(func.count(Question.id)).where(Question.status == QuestionStatus.PENDING_REVIEW)
        ),
        questions_published=_count(
            db, select(func.count(Question.id)).where(Question.status == QuestionStatus.PUBLISHED)
        ),
        jobs_running=_count(
            db,
            select(func.count(GenerationJob.id)).where(GenerationJob.status.in_([JobStatus.RUNNING, JobStatus.QUEUED])),
        ),
        jobs_failed=_count(db, select(func.count(GenerationJob.id)).where(GenerationJob.status == JobStatus.FAILED)),
        students_total=_count(db, select(func.count(Profile.id)).where(Profile.role == ProfileRole.STUDENT)),
        students_active=_count(
            db, select(func.count(Profile.id)).where(Profile.role == ProfileRole.STUDENT, Profile.is_active.is_(True))
        ),
        vocabulary_published=_count(
            db, select(func.count(VocabularyWord.id)).where(VocabularyWord.status == VocabularyStatus.PUBLISHED)
        ),
        antonyms_published=_count(db, select(func.count(AntonymWord.id)).where(AntonymWord.status == "published")),
        paragraphs_published=_count(
            db, select(func.count(ExamParagraph.id)).where(ExamParagraph.status == "published")
        ),
        poetry_published=_count(db, select(func.count(PoetryItem.id)).where(PoetryItem.status == "published")),
        one_marks_published=_count(db, select(func.count(OneMarkItem.id)).where(OneMarkItem.status == "published")),
        prose_qa_published=_count(db, select(func.count(ProseQaItem.id)).where(ProseQaItem.status == "published")),
        grammar_published=_count(db, select(func.count(GrammarItem.id)).where(GrammarItem.status == "published")),
        spot_errors_published=_count(
            db, select(func.count(SpotErrorItem.id)).where(SpotErrorItem.status == "published")
        ),
        recent_jobs=[JobOut.model_validate(j) for j in recent_jobs],
    )
    cache_set(ADMIN_DASHBOARD_CACHE_KEY, payload, ttl_seconds=60.0)
    return payload


@router.post("/textbooks", response_model=TextbookUploadOut, status_code=status.HTTP_201_CREATED)
async def upload_textbook(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(...),
    edition: str | None = Form(default=None),
    description: str | None = Form(default=None),
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    if not file.filename:
        raise ValidationAppError("Please choose a PDF file to upload")
    # Read at most one byte over the limit so oversized uploads are rejected early.
    data = await file.read(settings.max_pdf_bytes + 1)
    await file.close()
    cache_delete(ADMIN_DASHBOARD_CACHE_KEY)
    textbook, job = textbook_service.upload_textbook(
        db,
        filename=file.filename,
        data=data,
        title=title,
        edition=edition,
        description=description,
        user=user,
        settings=settings,
    )
    background_tasks.add_task(run_job_with_retries, job.id, settings)
    return TextbookUploadOut(
        textbook=textbook_service.textbook_to_admin_out(db, textbook),
        job=JobSummary.model_validate(job),
    )


@router.get("/textbooks", response_model=list[TextbookAdminOut])
def list_textbooks(user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    return [textbook_service.textbook_to_admin_out(db, t) for t in textbook_repo.list_all(db)]


@router.get("/textbooks/{textbook_id}", response_model=TextbookAdminOut)
def get_textbook(textbook_id: uuid.UUID, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    textbook = textbook_service.get_textbook_or_404(db, textbook_id)
    return textbook_service.textbook_to_admin_out(db, textbook)


@router.delete("/textbooks/{textbook_id}", response_model=MessageOut)
def delete_textbook(
    textbook_id: uuid.UUID,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    textbook = textbook_service.get_textbook_or_404(db, textbook_id)
    textbook_service.delete_textbook(db, textbook, settings)
    return MessageOut(message="Textbook deleted")


@router.post("/textbooks/{textbook_id}/reprocess", response_model=TextbookUploadOut, status_code=202)
def reprocess_textbook(
    textbook_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    textbook = textbook_service.get_textbook_or_404(db, textbook_id)
    job = textbook_service.reprocess_textbook(db, textbook, user)
    db.refresh(textbook)
    background_tasks.add_task(run_job_with_retries, job.id, settings)
    return TextbookUploadOut(
        textbook=textbook_service.textbook_to_admin_out(db, textbook),
        job=JobSummary.model_validate(job),
    )


@router.get("/jobs", response_model=list[JobOut])
def list_jobs(
    status_filter: str | None = None,
    job_type: str | None = None,
    limit: int = 50,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    status: str | None = None,
):
    effective_status = status or status_filter
    if limit < 1 or limit > 200:
        raise ValidationAppError("limit must be between 1 and 200")
    return [
        JobOut.model_validate(j)
        for j in job_repo.list_jobs(db, status=effective_status, job_type=job_type, limit=limit)
    ]


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(job_id: uuid.UUID, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    job = job_repo.get(db, job_id)
    if job is None:
        raise NotFoundError("Job not found")
    return JobOut.model_validate(job)


@router.post("/jobs/{job_id}/retry", response_model=JobOut, status_code=202)
def retry_job_endpoint(
    job_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    job = job_repo.get(db, job_id)
    if job is None:
        raise NotFoundError("Job not found")
    job = retry_job(db, job)
    background_tasks.add_task(run_job_with_retries, job.id, settings)
    return JobOut.model_validate(job)


_ = create_job
