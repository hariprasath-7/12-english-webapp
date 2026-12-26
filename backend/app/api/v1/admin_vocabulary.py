"""Admin: vocabulary CRUD and publishing."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.cache import cache_clear_prefix, cache_delete
from app.core.database import get_db
from app.core.deps import require_admin
from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.textbook import Chapter
from app.models.vocabulary import UNIT_TITLES, VocabularyStatus, VocabularyWord
from app.schemas.common import MessageOut
from app.schemas.vocabulary import (
    VocabularyListOut,
    VocabularyStatusUpdate,
    VocabularyWordCreate,
    VocabularyWordOut,
    VocabularyWordUpdate,
)

router = APIRouter(prefix="/admin/vocabulary", tags=["admin"])


def publish_errors_for_word(word: VocabularyWord) -> list[str]:
    errors: list[str] = []
    if not (word.word or "").strip():
        errors.append("Word is required")
    if not (word.meaning_en or "").strip():
        errors.append("English meaning is required")
    if not (word.meaning_ta or "").strip():
        errors.append("Simple Tamil meaning is required before publishing")
    if not (word.synonyms or []):
        errors.append("Add at least one synonym before publishing")
    return errors


def _to_out(db: Session, word: VocabularyWord, chapter_titles: dict[uuid.UUID, str] | None = None) -> VocabularyWordOut:
    chapter_title = None
    if word.chapter_id:
        if chapter_titles is not None:
            chapter_title = chapter_titles.get(word.chapter_id)
        else:
            chapter = db.get(Chapter, word.chapter_id)
            chapter_title = chapter.title if chapter else None
    return VocabularyWordOut(
        id=word.id,
        word=word.word,
        meaning_en=word.meaning_en,
        meaning_ta=word.meaning_ta,
        synonyms=list(word.synonyms or []),
        example_sentence=word.example_sentence,
        example_sentence_ta=word.example_sentence_ta,
        difficulty=word.difficulty,
        chapter_id=word.chapter_id,
        chapter_title=chapter_title,
        lesson_number=word.lesson_number,
        lesson_title=UNIT_TITLES.get(word.lesson_number) if word.lesson_number else None,
        status=word.status,
        publish_errors=publish_errors_for_word(word),
        created_at=word.created_at,
        updated_at=word.updated_at,
    )


def _get_word_or_404(db: Session, word_id: uuid.UUID) -> VocabularyWord:
    word = db.get(VocabularyWord, word_id)
    if word is None:
        raise NotFoundError("Vocabulary word not found")
    return word


def _validate_chapter(db: Session, chapter_id: uuid.UUID | None) -> None:
    if chapter_id is not None and db.get(Chapter, chapter_id) is None:
        raise NotFoundError("Chapter not found")


@router.get("", response_model=VocabularyListOut)
def list_vocabulary(
    search: str | None = Query(default=None, max_length=200),
    status_filter: str | None = Query(default=None, alias="status"),
    difficulty: str | None = None,
    chapter_id: uuid.UUID | None = None,
    lesson_number: int | None = Query(default=None, ge=1, le=6),
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    stmt = select(VocabularyWord)
    if search and search.strip():
        like = f"%{search.strip()}%"
        stmt = stmt.where(or_(VocabularyWord.word.ilike(like), VocabularyWord.meaning_en.ilike(like)))
    if status_filter:
        if status_filter not in (VocabularyStatus.DRAFT, VocabularyStatus.PUBLISHED):
            raise ValidationAppError("Invalid status filter")
        stmt = stmt.where(VocabularyWord.status == status_filter)
    if difficulty:
        if difficulty not in ("easy", "medium", "hard"):
            raise ValidationAppError("Invalid difficulty filter")
        stmt = stmt.where(VocabularyWord.difficulty == difficulty)
    if chapter_id:
        stmt = stmt.where(VocabularyWord.chapter_id == chapter_id)
    if lesson_number is not None:
        stmt = stmt.where(VocabularyWord.lesson_number == lesson_number)

    words = list(db.scalars(stmt.order_by(VocabularyWord.created_at.desc(), VocabularyWord.word)))
    chapter_ids = {w.chapter_id for w in words if w.chapter_id is not None}
    chapter_titles: dict[uuid.UUID, str] = {}
    if chapter_ids:
        for ch in db.scalars(select(Chapter).where(Chapter.id.in_(chapter_ids))):
            chapter_titles[ch.id] = ch.title

    total = int(db.scalar(select(func.count(VocabularyWord.id))) or 0)
    published_count = int(
        db.scalar(select(func.count(VocabularyWord.id)).where(VocabularyWord.status == VocabularyStatus.PUBLISHED)) or 0
    )
    draft_count = total - published_count
    return VocabularyListOut(
        items=[_to_out(db, w, chapter_titles) for w in words],
        total=total,
        published_count=published_count,
        draft_count=draft_count,
    )


@router.post("", response_model=VocabularyWordOut, status_code=status.HTTP_201_CREATED)
def create_vocabulary_word(
    payload: VocabularyWordCreate,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    _validate_chapter(db, payload.chapter_id)
    word = VocabularyWord(
        word=payload.word,
        meaning_en=payload.meaning_en,
        meaning_ta=payload.meaning_ta,
        synonyms=payload.synonyms,
        example_sentence=payload.example_sentence,
        example_sentence_ta=payload.example_sentence_ta,
        difficulty=payload.difficulty,
        chapter_id=payload.chapter_id,
        lesson_number=payload.lesson_number,
        status=VocabularyStatus.DRAFT,
        created_by=admin.id,
    )
    if payload.status == VocabularyStatus.PUBLISHED:
        errors = publish_errors_for_word(word)
        if errors:
            raise ValidationAppError("; ".join(errors))
        word.status = VocabularyStatus.PUBLISHED
    db.add(word)
    db.commit()
    db.refresh(word)
    cache_clear_prefix("vocab:")
    cache_delete("admin:dashboard")
    return _to_out(db, word)


@router.get("/{word_id}", response_model=VocabularyWordOut)
def get_vocabulary_word(
    word_id: uuid.UUID,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    word = _get_word_or_404(db, word_id)
    return _to_out(db, word)


@router.patch("/{word_id}", response_model=VocabularyWordOut)
def update_vocabulary_word(
    word_id: uuid.UUID,
    payload: VocabularyWordUpdate,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    word = _get_word_or_404(db, word_id)
    fields = payload.model_fields_set
    if "chapter_id" in fields:
        _validate_chapter(db, payload.chapter_id)
        word.chapter_id = payload.chapter_id
    if "word" in fields and payload.word is not None:
        word.word = payload.word
    if "meaning_en" in fields and payload.meaning_en is not None:
        word.meaning_en = payload.meaning_en
    if "meaning_ta" in fields:
        word.meaning_ta = payload.meaning_ta
    if "synonyms" in fields and payload.synonyms is not None:
        word.synonyms = payload.synonyms
    if "example_sentence" in fields:
        word.example_sentence = payload.example_sentence
    if "example_sentence_ta" in fields:
        word.example_sentence_ta = payload.example_sentence_ta
    if "difficulty" in fields and payload.difficulty is not None:
        word.difficulty = payload.difficulty
    if "lesson_number" in fields:
        word.lesson_number = payload.lesson_number

    if word.status == VocabularyStatus.PUBLISHED:
        errors = publish_errors_for_word(word)
        if errors:
            raise ValidationAppError("; ".join(errors))

    db.commit()
    db.refresh(word)
    cache_clear_prefix("vocab:")
    cache_delete("admin:dashboard")
    return _to_out(db, word)


@router.post("/{word_id}/status", response_model=VocabularyWordOut)
def update_vocabulary_status(
    word_id: uuid.UUID,
    payload: VocabularyStatusUpdate,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    word = _get_word_or_404(db, word_id)
    if payload.status == VocabularyStatus.PUBLISHED:
        errors = publish_errors_for_word(word)
        if errors:
            raise ValidationAppError("; ".join(errors))
    word.status = payload.status
    db.commit()
    db.refresh(word)
    cache_clear_prefix("vocab:")
    cache_delete("admin:dashboard")
    return _to_out(db, word)


@router.delete("/{word_id}", response_model=MessageOut)
def delete_vocabulary_word(
    word_id: uuid.UUID,
    admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    word = _get_word_or_404(db, word_id)
    db.delete(word)
    db.commit()
    cache_clear_prefix("vocab:")
    cache_delete("admin:dashboard")
    return MessageOut(message="Vocabulary word deleted")
