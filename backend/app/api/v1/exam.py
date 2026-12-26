"""Student Exam Practice endpoints (Phase 1: 5-Mark Paragraphs)."""

import uuid
from collections import defaultdict

from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.cache import cache_get, cache_set
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.exam import ExamAttempt, ExamParagraph
from app.models.profile import Profile
from app.schemas.exam import ExamBatchAttemptsIn, ExamBatchAttemptsOut, ExamParagraphOut

router = APIRouter(prefix="/exam", tags=["exam"])

PUBLISHED_PARAGRAPHS_CACHE_KEY = "exam:published_paragraphs"


def _published_paragraph_dicts(db: Session) -> list[dict]:
    cached = cache_get(PUBLISHED_PARAGRAPHS_CACHE_KEY)
    if cached is not None:
        return cached
    rows = (
        db.scalars(
            select(ExamParagraph)
            .where(ExamParagraph.status == "published")
            .order_by(ExamParagraph.order_index.asc(), ExamParagraph.title.asc())
        )
        .unique()
        .all()
    )
    items = [
        {
            "paragraph_id": r.id,
            "slug": r.slug,
            "category": r.category,
            "question_no": r.question_no,
            "order_index": r.order_index,
            "title": r.title,
            "author": r.author,
            "prompt": r.prompt,
            "bullets": list(r.bullets or []),
            "moral": r.moral,
            "moral_ta": r.moral_ta,
        }
        for r in rows
    ]
    cache_set(PUBLISHED_PARAGRAPHS_CACHE_KEY, items, ttl_seconds=300.0)
    return items


@router.get("/paragraphs", response_model=list[ExamParagraphOut])
def list_exam_paragraphs(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ExamParagraphOut]:
    response.headers["Cache-Control"] = "private, max-age=30"
    paragraphs = _published_paragraph_dicts(db)

    attempts = db.execute(
        select(ExamAttempt.item_id, ExamAttempt.activity_type, ExamAttempt.score, ExamAttempt.is_correct).where(
            ExamAttempt.student_id == user.id,
            ExamAttempt.item_kind == "paragraph",
        )
    ).all()

    best_by_id: dict[uuid.UUID, int] = {}
    steps_by_id: dict[uuid.UUID, set[str]] = defaultdict(set)
    for item_id, act_type, score, is_correct in attempts:
        if is_correct:
            steps_by_id[item_id].add(act_type)
        if act_type == "self_check" and score is not None:
            if item_id not in best_by_id or score > best_by_id[item_id]:
                best_by_id[item_id] = int(score)

    return [
        ExamParagraphOut(
            **p,
            best_score=best_by_id.get(p["paragraph_id"]),
            completed_steps=sorted(steps_by_id.get(p["paragraph_id"], set())),
        )
        for p in paragraphs
    ]


@router.post("/attempts/batch", response_model=ExamBatchAttemptsOut)
def record_exam_attempts_batch(
    payload: ExamBatchAttemptsIn,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExamBatchAttemptsOut:
    if not payload.attempts:
        return ExamBatchAttemptsOut(saved=0)

    created = 0
    for item in payload.attempts:
        db.add(
            ExamAttempt(
                student_id=user.id,
                item_kind=item.item_kind,
                item_id=item.item_id,
                activity_type=item.activity_type,
                score=item.score,
                max_score=item.max_score,
                is_correct=item.is_correct,
            )
        )
        created += 1

    db.commit()
    return ExamBatchAttemptsOut(saved=created)
