"""Chapter management (admin) and lesson views (student)."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.progress import StudentProgress
from app.models.textbook import Chapter, ChapterContent, ChapterStatus, Textbook
from app.repositories import chapter_repo, question_repo, textbook_repo
from app.schemas.textbook import (
    ChapterAdminOut,
    ChapterContentCreate,
    ChapterContentOut,
    ChapterCreate,
    ChapterProgressCounts,
    ChapterPublicOut,
    ChapterUpdate,
    LessonDetail,
    LessonSummary,
    QuestionCounts,
)


def get_chapter_or_404(db: Session, chapter_id: uuid.UUID) -> Chapter:
    chapter = chapter_repo.get(db, chapter_id)
    if chapter is None:
        raise NotFoundError("Chapter not found")
    return chapter


def chapter_publish_errors(chapter: Chapter, *, content_count: int | None = None) -> list[str]:
    errors: list[str] = []
    if not (chapter.title or "").strip():
        errors.append("Chapter title is required")
    if content_count is None:
        content_count = len(chapter.content_sections or [])
    if content_count == 0:
        errors.append("Add at least one content section before publishing this chapter")
    if chapter.start_page and chapter.end_page and chapter.start_page > chapter.end_page:
        errors.append("Start page cannot be greater than end page")
    return errors


def chapter_to_admin_out(db: Session, chapter: Chapter, textbook: Textbook | None = None) -> ChapterAdminOut:
    textbook = textbook or textbook_repo.get(db, chapter.textbook_id)
    counts = question_repo.counts_by_type(db, chapter.id, published_only=False)
    content_count = chapter_repo.content_count(db, chapter.id)
    base = ChapterPublicOut.model_validate(chapter).model_dump()
    return ChapterAdminOut(
        **base,
        textbook_title=textbook.title if textbook else "",
        question_counts=QuestionCounts(**counts),
        content_count=content_count,
        publish_errors=chapter_publish_errors(chapter, content_count=content_count),
    )


def create_chapter(db: Session, data: ChapterCreate) -> Chapter:
    textbook = textbook_repo.get(db, data.textbook_id)
    if textbook is None:
        raise NotFoundError("Textbook not found")
    if data.start_page and data.end_page and data.start_page > data.end_page:
        raise ValidationAppError("Start page cannot be greater than end page")
    chapter = Chapter(
        textbook_id=data.textbook_id,
        chapter_number=data.chapter_number,
        title=data.title.strip(),
        description=(data.description or "").strip() or None,
        start_page=data.start_page,
        end_page=data.end_page,
        status=ChapterStatus.DRAFT,
    )
    return chapter_repo.add(db, chapter)


def update_chapter(db: Session, chapter: Chapter, data: ChapterUpdate) -> Chapter:
    payload = data.model_dump(exclude_unset=True)
    new_status = payload.pop("status", None)
    if "title" in payload and payload["title"] is not None:
        payload["title"] = payload["title"].strip()
    if "description" in payload and payload["description"] is not None:
        payload["description"] = payload["description"].strip() or None
    for key, value in payload.items():
        setattr(chapter, key, value)
    if chapter.start_page and chapter.end_page and chapter.start_page > chapter.end_page:
        raise ValidationAppError("Start page cannot be greater than end page")
    if new_status is not None and new_status != chapter.status:
        if new_status == ChapterStatus.PUBLISHED:
            errors = chapter_publish_errors(chapter)
            if errors:
                raise ValidationAppError("Chapter is not ready to publish", details=errors)
            chapter.status = ChapterStatus.PUBLISHED
        else:
            chapter.status = ChapterStatus.DRAFT
    return chapter_repo.save(db, chapter)


def delete_chapter(db: Session, chapter: Chapter) -> None:
    chapter_repo.delete(db, chapter)


def add_content(db: Session, chapter: Chapter, data: ChapterContentCreate) -> ChapterContent:
    content = ChapterContent(
        chapter_id=chapter.id,
        content_type=data.content_type,
        title=(data.title or "").strip() or None,
        content_en=data.content_en.strip(),
        content_ta=(data.content_ta or "").strip() or None,
        source_page_start=data.source_page_start,
        source_page_end=data.source_page_end,
        order_index=data.order_index,
    )
    return chapter_repo.add_content(db, content)


def update_content(db: Session, content: ChapterContent, data) -> ChapterContent:
    payload = data.model_dump(exclude_unset=True)
    if "content_en" in payload and payload["content_en"] is not None:
        payload["content_en"] = payload["content_en"].strip()
    if "content_ta" in payload and payload["content_ta"] is not None:
        payload["content_ta"] = payload["content_ta"].strip() or None
    if "title" in payload and payload["title"] is not None:
        payload["title"] = payload["title"].strip() or None
    for key, value in payload.items():
        setattr(content, key, value)
    return chapter_repo.save_content(db, content)


def delete_content(db: Session, content: ChapterContent) -> None:
    chapter_repo.delete_content(db, content)


# ----- Student lesson views -----


def _counts_from_progress(rows: list[StudentProgress]) -> ChapterProgressCounts:
    learned = sum(1 for r in rows if r.status == "learned")
    needs = sum(1 for r in rows if r.status == "needs_practice")
    learning = sum(1 for r in rows if r.status == "learning")
    return ChapterProgressCounts(learned=learned, needs_practice=needs, learning=learning, total=len(rows))


def list_lessons(db: Session, student: Profile) -> list[LessonSummary]:
    rows = chapter_repo.list_published(db)
    chapter_ids = [c.id for c, _ in rows]
    progress_rows: list[StudentProgress] = []
    if chapter_ids:
        progress_rows = list(
            db.scalars(
                select(StudentProgress).where(
                    StudentProgress.student_id == student.id,
                    StudentProgress.chapter_id.in_(chapter_ids),
                )
            )
        )
    by_chapter: dict[uuid.UUID, list[StudentProgress]] = {}
    for row in progress_rows:
        by_chapter.setdefault(row.chapter_id, []).append(row)

    lessons: list[LessonSummary] = []
    for chapter, textbook in rows:
        counts = question_repo.counts_by_type(db, chapter.id, published_only=True)
        prog = _counts_from_progress(by_chapter.get(chapter.id, []))
        lessons.append(
            LessonSummary(
                id=chapter.id,
                chapter_number=chapter.chapter_number,
                title=chapter.title,
                description=chapter.description,
                textbook_id=textbook.id,
                textbook_title=textbook.title,
                start_page=chapter.start_page,
                end_page=chapter.end_page,
                question_counts=QuestionCounts(**counts),
                progress=prog,
            )
        )
    return lessons


def get_lesson_detail(db: Session, student: Profile, chapter_id: uuid.UUID) -> LessonDetail:
    chapter = chapter_repo.get_with_content(db, chapter_id)
    if chapter is None or chapter.status != ChapterStatus.PUBLISHED:
        raise NotFoundError("Lesson not found")
    textbook = textbook_repo.get(db, chapter.textbook_id)
    if textbook is None:
        raise NotFoundError("Lesson not found")
    counts = question_repo.counts_by_type(db, chapter.id, published_only=True)
    progress_rows = list(
        db.scalars(
            select(StudentProgress).where(
                StudentProgress.student_id == student.id, StudentProgress.chapter_id == chapter.id
            )
        )
    )
    content = [
        ChapterContentOut.model_validate(section)
        for section in sorted(chapter.content_sections, key=lambda c: c.order_index)
    ]
    return LessonDetail(
        id=chapter.id,
        chapter_number=chapter.chapter_number,
        title=chapter.title,
        description=chapter.description,
        textbook_id=textbook.id,
        textbook_title=textbook.title,
        edition=textbook.edition,
        start_page=chapter.start_page,
        end_page=chapter.end_page,
        content=content,
        question_counts=QuestionCounts(**counts),
        progress=_counts_from_progress(progress_rows),
        updated_at=chapter.updated_at,
    )
