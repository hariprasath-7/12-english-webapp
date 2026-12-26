"""Student Antonyms (Opposites) practice endpoints."""

import uuid
from collections import defaultdict

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.cache import cache_get, cache_set
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.antonym import AntonymActivityType, AntonymAttempt, AntonymWord
from app.models.profile import Profile
from app.models.vocabulary import UNIT_TITLES
from app.schemas.antonyms import AntonymBatchAttemptsIn, AntonymBatchAttemptsOut, AntonymSetSummary, AntonymWordOut

router = APIRouter(prefix="/antonyms", tags=["antonyms"])

PUBLISHED_ANTONYMS_CACHE_KEY = "antonyms:published_dicts"
GRADED_TYPES = (AntonymActivityType.ANTONYM_MCQ, AntonymActivityType.ANTONYM_MATCH)
FLASHCARD_TYPES = (AntonymActivityType.FLASHCARD_GOT_IT, AntonymActivityType.FLASHCARD_NEED_PRACTICE)


def _published_antonym_dicts(db: Session) -> list[dict]:
    cached = cache_get(PUBLISHED_ANTONYMS_CACHE_KEY)
    if cached is not None:
        return cached
    rows = (
        db.scalars(
            select(AntonymWord)
            .where(AntonymWord.status == "published")
            .order_by(AntonymWord.set_number.asc(), AntonymWord.order_index.asc(), AntonymWord.word.asc())
        )
        .unique()
        .all()
    )
    items = [
        {
            "antonym_id": w.id,
            "word": w.word,
            "antonyms": list(w.antonyms or []),
            "antonym_display": w.antonym_display,
            "meaning_en": w.meaning_en,
            "meaning_ta": w.meaning_ta,
            "antonym_meaning_en": w.antonym_meaning_en,
            "antonym_meaning_ta": w.antonym_meaning_ta,
            "example_sentence": w.example_sentence,
            "example_sentence_ta": w.example_sentence_ta,
            "prefix_tip": w.prefix_tip,
            "pdf_note": w.pdf_note,
            "set_number": w.set_number,
            "order_index": w.order_index,
            "lesson_number": w.lesson_number,
            "lesson_title": UNIT_TITLES.get(w.lesson_number) if w.lesson_number else None,
        }
        for w in rows
    ]
    cache_set(PUBLISHED_ANTONYMS_CACHE_KEY, items, ttl_seconds=300.0)
    return items


def _latest_flashcard_status(db: Session, student_id: uuid.UUID) -> dict[uuid.UUID, str]:
    rows = db.execute(
        select(AntonymAttempt.antonym_id, AntonymAttempt.activity_type)
        .where(
            AntonymAttempt.student_id == student_id,
            AntonymAttempt.activity_type.in_(FLASHCARD_TYPES),
        )
        .order_by(AntonymAttempt.created_at.desc(), AntonymAttempt.id.desc())
    ).all()
    latest: dict[uuid.UUID, str] = {}
    for antonym_id, act_type in rows:
        if antonym_id not in latest:
            latest[antonym_id] = "got_it" if act_type == AntonymActivityType.FLASHCARD_GOT_IT else "need_practice"
    return latest


def _is_valid_opposite(word_dict: dict, submitted: str) -> bool:
    needle = (submitted or "").strip().lower()
    if not needle:
        return False
    valid = {a.strip().lower() for a in (word_dict.get("antonyms") or []) if (a or "").strip()}
    display = (word_dict.get("antonym_display") or "").strip().lower()
    if display:
        valid.add(display)
    return needle in valid


@router.get("/sets", response_model=list[AntonymSetSummary])
def list_antonym_sets(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AntonymSetSummary]:
    response.headers["Cache-Control"] = "private, max-age=15"
    words = _published_antonym_dicts(db)
    latest = _latest_flashcard_status(db, user.id)

    grouped: dict[int, list[dict]] = defaultdict(list)
    for w in words:
        grouped[w["set_number"]].append(w)

    stats_rows = db.execute(
        select(
            AntonymWord.set_number,
            func.count(AntonymAttempt.id),
            func.coalesce(func.sum(case((AntonymAttempt.is_correct.is_(True), 1), else_=0)), 0),
        )
        .join(AntonymWord, AntonymWord.id == AntonymAttempt.antonym_id)
        .where(
            AntonymAttempt.student_id == user.id,
            AntonymAttempt.activity_type.in_(GRADED_TYPES),
        )
        .group_by(AntonymWord.set_number)
    ).all()
    stats_by_set: dict[int, tuple[int, int]] = {int(s): (int(total), int(ok)) for s, total, ok in stats_rows}

    out: list[AntonymSetSummary] = []
    for set_num in sorted(grouped.keys()):
        set_words = grouped[set_num]
        learned = sum(1 for w in set_words if latest.get(w["antonym_id"]) == "got_it")
        weak = sum(1 for w in set_words if latest.get(w["antonym_id"]) == "need_practice")
        total_attempts, ok_attempts = stats_by_set.get(set_num, (0, 0))
        out.append(
            AntonymSetSummary(
                set_number=set_num,
                total_words=len(set_words),
                learned_count=learned,
                need_practice_count=weak,
                correct_count=ok_attempts,
                wrong_count=max(0, total_attempts - ok_attempts),
            )
        )
    return out


@router.get("/words", response_model=list[AntonymWordOut])
def list_antonym_words(
    response: Response,
    set_number: int | None = Query(default=None, ge=1),
    only_weak: bool = Query(default=False),
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AntonymWordOut]:
    response.headers["Cache-Control"] = "private, max-age=15"
    words = _published_antonym_dicts(db)
    latest = _latest_flashcard_status(db, user.id)
    out: list[AntonymWordOut] = []
    for w in words:
        if set_number is not None and w["set_number"] != set_number:
            continue
        status = latest.get(w["antonym_id"])
        if only_weak and status != "need_practice":
            continue
        out.append(AntonymWordOut(**w, latest_status=status))
    return out


@router.post("/attempts/batch", response_model=AntonymBatchAttemptsOut)
def record_antonym_attempts_batch(
    payload: AntonymBatchAttemptsIn,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AntonymBatchAttemptsOut:
    if not payload.attempts:
        return AntonymBatchAttemptsOut(saved=0)

    by_id = {w["antonym_id"]: w for w in _published_antonym_dicts(db)}
    created = 0
    for item in payload.attempts:
        w = by_id.get(item.antonym_id)
        if not w:
            continue
        if item.activity_type == AntonymActivityType.FLASHCARD_GOT_IT:
            is_correct = True
        elif item.activity_type == AntonymActivityType.FLASHCARD_NEED_PRACTICE:
            is_correct = False
        else:
            is_correct = _is_valid_opposite(w, item.submitted_answer)

        db.add(
            AntonymAttempt(
                student_id=user.id,
                antonym_id=item.antonym_id,
                activity_type=item.activity_type,
                submitted_answer=item.submitted_answer or None,
                is_correct=is_correct,
            )
        )
        created += 1

    db.commit()
    return AntonymBatchAttemptsOut(saved=created)
