"""Student lesson listing and chapter detail."""

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.profile import Profile
from app.schemas.textbook import LessonDetail, LessonSummary
from app.services.chapters import service as chapter_service

router = APIRouter(prefix="/lessons", tags=["lessons"])


@router.get("", response_model=list[LessonSummary])
def list_lessons(student: Profile = Depends(get_current_user), db: Session = Depends(get_db)):
    return chapter_service.list_lessons(db, student)


@router.get("/{chapter_id}", response_model=LessonDetail)
def get_lesson(
    chapter_id: uuid.UUID,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return chapter_service.get_lesson_detail(db, student, chapter_id)
