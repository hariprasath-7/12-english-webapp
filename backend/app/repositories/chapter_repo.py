"""Chapter and chapter content repository."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.question import Question, QuestionStatus
from app.models.textbook import Chapter, ChapterContent, ChapterStatus, Textbook


def get(db: Session, chapter_id: uuid.UUID) -> Chapter | None:
    return db.get(Chapter, chapter_id)


def get_with_content(db: Session, chapter_id: uuid.UUID) -> Chapter | None:
    return db.scalar(select(Chapter).where(Chapter.id == chapter_id).options(selectinload(Chapter.content_sections)))


def list_by_textbook(db: Session, textbook_id: uuid.UUID) -> list[Chapter]:
    return list(
        db.scalars(
            select(Chapter)
            .where(Chapter.textbook_id == textbook_id)
            .order_by(Chapter.chapter_number, Chapter.created_at)
        )
    )


def list_all(db: Session, *, status: str | None = None) -> list[Chapter]:
    stmt = select(Chapter).order_by(Chapter.created_at.desc())
    if status:
        stmt = stmt.where(Chapter.status == status)
    return list(db.scalars(stmt))


def list_published(db: Session) -> list[tuple[Chapter, Textbook]]:
    rows = db.execute(
        select(Chapter, Textbook)
        .join(Textbook, Chapter.textbook_id == Textbook.id)
        .where(Chapter.status == ChapterStatus.PUBLISHED)
        .order_by(Textbook.created_at, Chapter.chapter_number, Chapter.title)
    ).all()
    return [(row[0], row[1]) for row in rows]


def add(db: Session, chapter: Chapter) -> Chapter:
    db.add(chapter)
    db.commit()
    db.refresh(chapter)
    return chapter


def save(db: Session, chapter: Chapter) -> Chapter:
    db.commit()
    db.refresh(chapter)
    return chapter


def delete(db: Session, chapter: Chapter) -> None:
    db.delete(chapter)
    db.commit()


def add_content(db: Session, content: ChapterContent) -> ChapterContent:
    db.add(content)
    db.commit()
    db.refresh(content)
    return content


def get_content(db: Session, content_id: uuid.UUID) -> ChapterContent | None:
    return db.get(ChapterContent, content_id)


def save_content(db: Session, content: ChapterContent) -> ChapterContent:
    db.commit()
    db.refresh(content)
    return content


def delete_content(db: Session, content: ChapterContent) -> None:
    db.delete(content)
    db.commit()


def question_count(db: Session, chapter_id: uuid.UUID, *, published_only: bool = False) -> int:
    stmt = select(func.count(Question.id)).where(Question.chapter_id == chapter_id)
    if published_only:
        stmt = stmt.where(Question.status == QuestionStatus.PUBLISHED)
    return int(db.scalar(stmt) or 0)


def content_count(db: Session, chapter_id: uuid.UUID) -> int:
    return int(db.scalar(select(func.count(ChapterContent.id)).where(ChapterContent.chapter_id == chapter_id)) or 0)
