"""Admin: question bank, review workflow and publishing."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_admin
from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.question import QuestionStatus, QuestionType
from app.repositories import question_repo
from app.schemas.common import MessageOut
from app.schemas.question import (
    QuestionAdminOut,
    QuestionCreate,
    QuestionListOut,
    QuestionStatusUpdate,
    QuestionUpdate,
)
from app.services.questions import service as question_service

router = APIRouter(prefix="/admin", tags=["admin"])

VALID_STATUSES = {
    QuestionStatus.DRAFT,
    QuestionStatus.PENDING_REVIEW,
    QuestionStatus.APPROVED,
    QuestionStatus.PUBLISHED,
    QuestionStatus.REJECTED,
    QuestionStatus.ARCHIVED,
}
VALID_TYPES = {QuestionType.MCQ, QuestionType.FILL_BLANK, QuestionType.WRITTEN}


@router.get("/questions", response_model=QuestionListOut)
def list_questions(
    chapter_id: uuid.UUID | None = None,
    textbook_id: uuid.UUID | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    question_type: str | None = None,
    provenance: str | None = None,
    search: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if status_filter and status_filter not in VALID_STATUSES:
        raise ValidationAppError("Invalid status filter")
    if question_type and question_type not in VALID_TYPES:
        raise ValidationAppError("Invalid question_type filter")
    items, total = question_repo.search(
        db,
        chapter_id=chapter_id,
        textbook_id=textbook_id,
        status=status_filter,
        question_type=question_type,
        provenance=provenance,
        search_text=search,
        page=page,
        limit=limit,
    )
    return QuestionListOut(
        items=[question_service.question_to_admin_out(db, q) for q in items],
        total=total,
        page=page,
        limit=limit,
        status_counts=question_repo.status_counts(db, chapter_id=chapter_id, textbook_id=textbook_id),
    )


@router.post("/questions", response_model=QuestionAdminOut, status_code=status.HTTP_201_CREATED)
def create_question(payload: QuestionCreate, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    question = question_service.create_question(db, payload, user)
    return question_service.question_to_admin_out(db, question)


@router.get("/questions/{question_id}", response_model=QuestionAdminOut)
def get_question(question_id: uuid.UUID, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    question = question_service.get_question_or_404(db, question_id)
    return question_service.question_to_admin_out(db, question)


@router.patch("/questions/{question_id}", response_model=QuestionAdminOut)
def update_question(
    question_id: uuid.UUID,
    payload: QuestionUpdate,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    question = question_service.get_question_or_404(db, question_id)
    updated = question_service.update_question(db, question, payload)
    return question_service.question_to_admin_out(db, updated)


@router.delete("/questions/{question_id}", response_model=MessageOut)
def delete_question(question_id: uuid.UUID, user: Profile = Depends(require_admin), db: Session = Depends(get_db)):
    question = question_service.get_question_or_404(db, question_id)
    question_service.delete_question(db, question)
    return MessageOut(message="Question deleted")


@router.post("/questions/{question_id}/status", response_model=QuestionAdminOut)
def question_status_action(
    question_id: uuid.UUID,
    payload: QuestionStatusUpdate,
    user: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    question = question_service.get_question_or_404(db, question_id)
    updated = question_service.apply_status_action(db, question, payload.action, user)
    return question_service.question_to_admin_out(db, updated)


_ = NotFoundError
