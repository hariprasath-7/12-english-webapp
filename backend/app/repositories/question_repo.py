"""Question repository."""

import uuid

from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.question import (
    Question,
    QuestionAnswer,
    QuestionOption,
    QuestionStatus,
    QuestionType,
)


def _with_children(stmt: Select) -> Select:
    return stmt.options(selectinload(Question.options), selectinload(Question.answers))


def get(db: Session, question_id: uuid.UUID) -> Question | None:
    return db.scalar(_with_children(select(Question).where(Question.id == question_id)))


def list_published_for_chapter(db: Session, chapter_id: uuid.UUID) -> list[Question]:
    return list(
        db.scalars(
            _with_children(
                select(Question)
                .where(Question.chapter_id == chapter_id, Question.status == QuestionStatus.PUBLISHED)
                .order_by(Question.question_type, Question.created_at, Question.id)
            )
        )
    )


def list_published_for_chapters(db: Session, chapter_ids: list[uuid.UUID]) -> list[Question]:
    if not chapter_ids:
        return []
    return list(
        db.scalars(
            _with_children(
                select(Question)
                .where(Question.chapter_id.in_(chapter_ids), Question.status == QuestionStatus.PUBLISHED)
                .order_by(Question.created_at, Question.id)
            )
        )
    )


def counts_by_type(db: Session, chapter_id: uuid.UUID, *, published_only: bool = True) -> dict[str, int]:
    stmt = select(Question.question_type, func.count(Question.id)).where(Question.chapter_id == chapter_id)
    if published_only:
        stmt = stmt.where(Question.status == QuestionStatus.PUBLISHED)
    stmt = stmt.group_by(Question.question_type)
    counts = {"mcq": 0, "fill_blank": 0, "written": 0}
    for qtype, count in db.execute(stmt).all():
        counts[qtype] = int(count)
    counts["total"] = sum(counts.values())
    return counts


def search(
    db: Session,
    *,
    chapter_id: uuid.UUID | None = None,
    textbook_id: uuid.UUID | None = None,
    status: str | None = None,
    question_type: str | None = None,
    provenance: str | None = None,
    search_text: str | None = None,
    page: int = 1,
    limit: int = 20,
) -> tuple[list[Question], int]:
    stmt = _with_children(select(Question))
    count_stmt = select(func.count(Question.id))
    conditions = []
    if chapter_id:
        conditions.append(Question.chapter_id == chapter_id)
    if textbook_id:
        conditions.append(Question.textbook_id == textbook_id)
    if status:
        conditions.append(Question.status == status)
    if question_type:
        conditions.append(Question.question_type == question_type)
    if provenance:
        conditions.append(Question.provenance == provenance)
    if search_text:
        like = f"%{search_text.strip()}%"
        conditions.append(or_(Question.prompt.ilike(like), Question.source_reference.ilike(like)))
    for condition in conditions:
        stmt = stmt.where(condition)
        count_stmt = count_stmt.where(condition)
    total = int(db.scalar(count_stmt) or 0)
    stmt = stmt.order_by(Question.created_at.desc()).offset((page - 1) * limit).limit(limit)
    return list(db.scalars(stmt).unique()), total


def status_counts(
    db: Session, *, chapter_id: uuid.UUID | None = None, textbook_id: uuid.UUID | None = None
) -> dict[str, int]:
    stmt = select(Question.status, func.count(Question.id))
    if chapter_id:
        stmt = stmt.where(Question.chapter_id == chapter_id)
    if textbook_id:
        stmt = stmt.where(Question.textbook_id == textbook_id)
    stmt = stmt.group_by(Question.status)
    return {status: int(count) for status, count in db.execute(stmt).all()}


def existing_prompt_keys(db: Session, chapter_id: uuid.UUID) -> set[str]:
    return set(db.scalars(select(Question.checksum).where(Question.chapter_id == chapter_id)).all())


def existing_prompts(db: Session, chapter_id: uuid.UUID) -> list[str]:
    return list(db.scalars(select(Question.prompt).where(Question.chapter_id == chapter_id)).all())


def add(db: Session, question: Question) -> Question:
    db.add(question)
    db.commit()
    db.refresh(question)
    return question


def save(db: Session, question: Question) -> Question:
    db.commit()
    db.refresh(question)
    return get(db, question.id) or question


def delete(db: Session, question: Question) -> None:
    db.delete(question)
    db.commit()


def replace_options(db: Session, question: Question, options: list[QuestionOption]) -> None:
    question.options.clear()
    db.flush()
    for option in options:
        option.question_id = question.id
        question.options.append(option)
    db.commit()


__all__ = [
    "Question",
    "QuestionOption",
    "QuestionAnswer",
    "QuestionStatus",
    "QuestionType",
]
