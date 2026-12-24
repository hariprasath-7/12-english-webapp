"""Study Mode endpoints."""

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.profile import Profile
from app.schemas.study import (
    FillBlankResponseRequest,
    FillBlankResponseResult,
    MCQResponseRequest,
    MCQResponseResult,
    StudyQuestionOut,
    WrittenResponseRequest,
    WrittenResponseResult,
)
from app.services.study import service as study_service

router = APIRouter(prefix="/study", tags=["study"])


@router.get("/{chapter_id}/questions", response_model=list[StudyQuestionOut])
def study_questions(
    chapter_id: uuid.UUID,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return study_service.list_study_questions(db, student, chapter_id)


@router.post("/questions/{question_id}/mcq-response", response_model=MCQResponseResult)
def mcq_response(
    question_id: uuid.UUID,
    payload: MCQResponseRequest,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return study_service.respond_mcq(db, student, question_id, payload.option_id)


@router.post("/questions/{question_id}/fill-blank-response", response_model=FillBlankResponseResult)
def fill_blank_response(
    question_id: uuid.UUID,
    payload: FillBlankResponseRequest,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return study_service.respond_fill_blank(db, student, question_id, payload.answer)


@router.post("/questions/{question_id}/written-response", response_model=WrittenResponseResult)
def written_response(
    question_id: uuid.UUID,
    payload: WrittenResponseRequest,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return study_service.respond_written(db, student, question_id, payload.self_assessment)
