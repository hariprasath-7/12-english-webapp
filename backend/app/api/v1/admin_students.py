"""Admin: student management (view, search, pre-add, activate/deactivate, delete)."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.deps import require_admin
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.profile import Profile, ProfileRole
from app.models.progress import ProgressStatus, StudentProgress
from app.models.test import TestSession, TestStatus
from app.models.vocabulary import PreRegisteredStudent, VocabularyActivityType, VocabularyAttempt
from app.schemas.common import MessageOut
from app.schemas.vocabulary import (
    PreRegisteredStudentCreate,
    PreRegisteredStudentOut,
    StudentDetailOut,
    StudentListOut,
    StudentStatusUpdate,
    StudentSummaryOut,
)

router = APIRouter(prefix="/admin/students", tags=["admin"])


def _percent(part: int | float, whole: int | float) -> float | None:
    if not whole:
        return None
    return round((float(part) / float(whole)) * 100, 1)


def _empty_vocab_stats() -> dict:
    return {
        "vocab_attempts": 0,
        "vocab_correct": 0,
        "vocab_wrong": 0,
        "vocab_accuracy_percent": None,
        "synonym_test_attempts": 0,
        "synonym_test_correct": 0,
        "synonym_test_wrong": 0,
        "match_attempts": 0,
        "match_correct": 0,
        "match_wrong": 0,
        "spelling_attempts": 0,
        "spelling_correct": 0,
        "spelling_wrong": 0,
        "spelling_accuracy_percent": None,
        "synonyms_attempts": 0,
        "synonyms_correct": 0,
        "synonyms_wrong": 0,
        "synonyms_accuracy_percent": None,
    }


def _bulk_student_metrics(db: Session, student_ids: list[uuid.UUID]) -> dict[uuid.UUID, dict]:
    if not student_ids:
        return {}
    quiz_types = (
        VocabularyActivityType.SYNONYM_MCQ,
        VocabularyActivityType.SYNONYM_MATCH,
        VocabularyActivityType.MEANING_MCQ,
        VocabularyActivityType.SPELLING,
    )
    out: dict[uuid.UUID, dict] = {
        sid: {"tests_completed": 0, "avg_objective_percent": None, **_empty_vocab_stats()} for sid in student_ids
    }

    # 1 grouped query for submitted test sessions
    test_rows = db.execute(
        select(
            TestSession.student_id,
            func.count(TestSession.id),
            func.coalesce(func.sum(TestSession.objective_score), 0),
            func.coalesce(func.sum(TestSession.max_objective_marks), 0),
        )
        .where(TestSession.student_id.in_(student_ids), TestSession.status == TestStatus.SUBMITTED)
        .group_by(TestSession.student_id)
    ).all()
    for sid, cnt, scored, max_marks in test_rows:
        out[sid]["tests_completed"] = int(cnt)
        out[sid]["avg_objective_percent"] = _percent(scored, max_marks)

    # 1 grouped query for all vocabulary practice attempts (excludes flashcards)
    vocab_rows = db.execute(
        select(
            VocabularyAttempt.student_id,
            VocabularyAttempt.activity_type,
            func.count(VocabularyAttempt.id),
            func.coalesce(func.sum(case((VocabularyAttempt.is_correct.is_(True), 1), else_=0)), 0),
        )
        .where(VocabularyAttempt.student_id.in_(student_ids), VocabularyAttempt.activity_type.in_(quiz_types))
        .group_by(VocabularyAttempt.student_id, VocabularyAttempt.activity_type)
    ).all()
    for sid, act_type, cnt_raw, cor_raw in vocab_rows:
        cnt = int(cnt_raw)
        cor = int(cor_raw)
        wrong = cnt - cor
        m = out[sid]
        m["vocab_attempts"] += cnt
        m["vocab_correct"] += cor
        m["vocab_wrong"] += wrong
        if act_type in (VocabularyActivityType.SYNONYM_MCQ, VocabularyActivityType.MEANING_MCQ):
            m["synonym_test_attempts"] += cnt
            m["synonym_test_correct"] += cor
            m["synonym_test_wrong"] += wrong
            m["synonyms_attempts"] += cnt
            m["synonyms_correct"] += cor
            m["synonyms_wrong"] += wrong
        elif act_type == VocabularyActivityType.SYNONYM_MATCH:
            m["match_attempts"] += cnt
            m["match_correct"] += cor
            m["match_wrong"] += wrong
            m["synonyms_attempts"] += cnt
            m["synonyms_correct"] += cor
            m["synonyms_wrong"] += wrong
        elif act_type == VocabularyActivityType.SPELLING:
            m["spelling_attempts"] += cnt
            m["spelling_correct"] += cor
            m["spelling_wrong"] += wrong

    for m in out.values():
        m["vocab_accuracy_percent"] = _percent(m["vocab_correct"], m["vocab_attempts"])
        m["synonyms_accuracy_percent"] = _percent(m["synonyms_correct"], m["synonyms_attempts"])
        m["spelling_accuracy_percent"] = _percent(m["spelling_correct"], m["spelling_attempts"])
    return out


def _student_metrics(db: Session, student_id: uuid.UUID) -> dict:
    return _bulk_student_metrics(db, [student_id])[student_id]


def _get_student_or_404(db: Session, student_id: uuid.UUID) -> Profile:
    profile = db.get(Profile, student_id)
    if profile is None or profile.role != ProfileRole.STUDENT:
        raise NotFoundError("Student not found")
    return profile


@router.get("", response_model=StudentListOut)
def list_students(
    search: str | None = Query(default=None, max_length=200),
    active_only: bool | None = None,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    stmt = select(Profile).where(Profile.role == ProfileRole.STUDENT)
    pre_stmt = select(PreRegisteredStudent).where(PreRegisteredStudent.linked_profile_id.is_(None))
    if search and search.strip():
        like = f"%{search.strip()}%"
        stmt = stmt.where(or_(Profile.email.ilike(like), Profile.full_name.ilike(like)))
        pre_stmt = pre_stmt.where(
            or_(PreRegisteredStudent.email.ilike(like), PreRegisteredStudent.full_name.ilike(like))
        )
    if active_only is not None:
        stmt = stmt.where(Profile.is_active.is_(active_only))
        pre_stmt = pre_stmt.where(PreRegisteredStudent.is_active.is_(active_only))

    profiles = list(db.scalars(stmt.order_by(Profile.created_at.desc())))
    pre_rows = list(db.scalars(pre_stmt.order_by(PreRegisteredStudent.created_at.desc())))

    total_students = int(db.scalar(select(func.count(Profile.id)).where(Profile.role == ProfileRole.STUDENT)) or 0)
    active_students = int(
        db.scalar(
            select(func.count(Profile.id)).where(Profile.role == ProfileRole.STUDENT, Profile.is_active.is_(True))
        )
        or 0
    )

    metrics_map = _bulk_student_metrics(db, [p.id for p in profiles])
    summaries = [
        StudentSummaryOut(
            id=p.id,
            email=p.email,
            full_name=p.full_name,
            avatar_url=p.avatar_url,
            is_active=p.is_active,
            created_at=p.created_at,
            tests_completed=metrics_map[p.id]["tests_completed"],
            avg_objective_percent=metrics_map[p.id]["avg_objective_percent"],
            vocab_attempts=metrics_map[p.id]["vocab_attempts"],
            vocab_correct=metrics_map[p.id]["vocab_correct"],
            vocab_wrong=metrics_map[p.id]["vocab_wrong"],
            vocab_accuracy_percent=metrics_map[p.id]["vocab_accuracy_percent"],
        )
        for p in profiles
    ]
    return StudentListOut(
        students=summaries,
        pre_registered=[PreRegisteredStudentOut.model_validate(r) for r in pre_rows],
        total_students=total_students,
        active_students=active_students,
    )


@router.post("/pre-register", response_model=PreRegisteredStudentOut, status_code=status.HTTP_201_CREATED)
def pre_register_student(
    payload: PreRegisteredStudentCreate,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    if payload.email in settings.admin_email_set:
        raise ConflictError("That email belongs to an administrator account")
    existing_profile = db.scalar(select(Profile).where(Profile.email == payload.email))
    if existing_profile is not None:
        raise ConflictError("A student with this email has already registered")
    existing_pre = db.scalar(select(PreRegisteredStudent).where(PreRegisteredStudent.email == payload.email))
    if existing_pre is not None:
        raise ConflictError("This email has already been added")

    row = PreRegisteredStudent(
        email=payload.email,
        full_name=payload.full_name,
        is_active=True,
        created_by=admin.id,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return PreRegisteredStudentOut.model_validate(row)


@router.delete("/pre-register/{pre_id}", response_model=MessageOut)
def delete_pre_registered(
    pre_id: uuid.UUID,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.get(PreRegisteredStudent, pre_id)
    if row is None:
        raise NotFoundError("Pre-registered student not found")
    db.delete(row)
    db.commit()
    return MessageOut(message="Pre-registered email removed")


@router.get("/{student_id}", response_model=StudentDetailOut)
def get_student(
    student_id: uuid.UUID,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    profile = _get_student_or_404(db, student_id)
    metrics = _student_metrics(db, profile.id)
    learned = int(
        db.scalar(
            select(func.count(StudentProgress.id)).where(
                StudentProgress.student_id == profile.id,
                StudentProgress.status == ProgressStatus.LEARNED,
            )
        )
        or 0
    )
    return StudentDetailOut(
        id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        avatar_url=profile.avatar_url,
        is_active=profile.is_active,
        created_at=profile.created_at,
        study_questions_learned=learned,
        **metrics,
    )


@router.patch("/{student_id}/status", response_model=StudentSummaryOut)
def update_student_status(
    student_id: uuid.UUID,
    payload: StudentStatusUpdate,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    profile = _get_student_or_404(db, student_id)
    if profile.email in settings.admin_email_set and not payload.is_active:
        raise ForbiddenError("Administrator accounts cannot be deactivated")
    profile.is_active = payload.is_active
    pre = db.scalar(select(PreRegisteredStudent).where(PreRegisteredStudent.linked_profile_id == profile.id))
    if pre is not None:
        pre.is_active = payload.is_active
    db.commit()
    db.refresh(profile)
    m = _student_metrics(db, profile.id)
    return StudentSummaryOut(
        id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        avatar_url=profile.avatar_url,
        is_active=profile.is_active,
        created_at=profile.created_at,
        tests_completed=m["tests_completed"],
        avg_objective_percent=m["avg_objective_percent"],
        vocab_attempts=m["vocab_attempts"],
        vocab_correct=m["vocab_correct"],
        vocab_wrong=m["vocab_wrong"],
        vocab_accuracy_percent=m["vocab_accuracy_percent"],
    )


@router.delete("/{student_id}", response_model=MessageOut)
def delete_student(
    student_id: uuid.UUID,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    profile = _get_student_or_404(db, student_id)
    if profile.email in settings.admin_email_set:
        raise ForbiddenError("Administrator accounts cannot be deleted")
    db.delete(profile)
    db.commit()
    return MessageOut(message="Student deleted")
