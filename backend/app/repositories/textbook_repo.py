"""Textbook repository."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.job import GenerationJob
from app.models.question import Question, QuestionStatus
from app.models.textbook import Chapter, Textbook


def get(db: Session, textbook_id: uuid.UUID) -> Textbook | None:
    return db.get(Textbook, textbook_id)


def get_by_checksum(db: Session, checksum: str) -> Textbook | None:
    return db.scalar(select(Textbook).where(Textbook.checksum == checksum))


def list_all(db: Session) -> list[Textbook]:
    return list(db.scalars(select(Textbook).order_by(Textbook.created_at.desc())))


def add(db: Session, textbook: Textbook) -> Textbook:
    db.add(textbook)
    db.commit()
    db.refresh(textbook)
    return textbook


def delete(db: Session, textbook: Textbook) -> None:
    db.delete(textbook)
    db.commit()


def chapter_count(db: Session, textbook_id: uuid.UUID) -> int:
    return int(db.scalar(select(func.count(Chapter.id)).where(Chapter.textbook_id == textbook_id)) or 0)


def question_counts(db: Session, textbook_id: uuid.UUID) -> tuple[int, int]:
    total = int(db.scalar(select(func.count(Question.id)).where(Question.textbook_id == textbook_id)) or 0)
    published = int(
        db.scalar(
            select(func.count(Question.id)).where(
                Question.textbook_id == textbook_id, Question.status == QuestionStatus.PUBLISHED
            )
        )
        or 0
    )
    return total, published


def latest_job(db: Session, textbook_id: uuid.UUID) -> GenerationJob | None:
    return db.scalar(
        select(GenerationJob)
        .where(GenerationJob.textbook_id == textbook_id, GenerationJob.job_type == "process_textbook")
        .order_by(GenerationJob.created_at.desc())
        .limit(1)
    )
