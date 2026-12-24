"""Test session and progress repositories."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.progress import StudentProgress, StudyRecord
from app.models.test import TestResponse, TestSession


def get_session(db: Session, session_id: uuid.UUID) -> TestSession | None:
    return db.scalar(
        select(TestSession).where(TestSession.id == session_id).options(selectinload(TestSession.responses))
    )


def get_response(db: Session, response_id: uuid.UUID) -> TestResponse | None:
    return db.get(TestResponse, response_id)


def list_sessions(db: Session, student_id: uuid.UUID) -> list[TestSession]:
    return list(
        db.scalars(
            select(TestSession)
            .where(TestSession.student_id == student_id)
            .options(selectinload(TestSession.responses))
            .order_by(TestSession.created_at.desc())
        )
    )


def add_session(db: Session, session: TestSession) -> TestSession:
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def save(db: Session, obj) -> None:
    db.commit()
    if isinstance(obj, (TestSession, TestResponse)):
        db.refresh(obj)


def submit_counts(db: Session, student_id: uuid.UUID) -> dict[str, int]:
    rows = db.execute(
        select(TestSession.status, func.count(TestSession.id))
        .where(TestSession.student_id == student_id)
        .group_by(TestSession.status)
    ).all()
    return {status: int(count) for status, count in rows}


def get_progress(db: Session, student_id: uuid.UUID, question_id: uuid.UUID) -> StudentProgress | None:
    return db.scalar(
        select(StudentProgress).where(
            StudentProgress.student_id == student_id, StudentProgress.question_id == question_id
        )
    )


def list_progress(db: Session, student_id: uuid.UUID) -> list[StudentProgress]:
    return list(db.scalars(select(StudentProgress).where(StudentProgress.student_id == student_id)))


def add_record(
    db: Session,
    *,
    student_id: uuid.UUID,
    activity_type: str,
    result: str,
    question_id: uuid.UUID | None,
    chapter_id: uuid.UUID | None,
) -> StudyRecord:
    record = StudyRecord(
        student_id=student_id,
        activity_type=activity_type,
        result=result,
        question_id=question_id,
        chapter_id=chapter_id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def list_records(db: Session, student_id: uuid.UUID, *, limit: int | None = None) -> list[StudyRecord]:
    stmt = select(StudyRecord).where(StudyRecord.student_id == student_id).order_by(StudyRecord.created_at.desc())
    if limit:
        stmt = stmt.limit(limit)
    return list(db.scalars(stmt))
