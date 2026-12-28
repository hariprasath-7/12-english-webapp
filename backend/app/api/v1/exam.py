"""Student Exam Practice endpoints (Phase 1: 5-Mark Paragraphs)."""

import uuid
from collections import defaultdict

from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.cache import cache_get, cache_set
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.exam import ExamAttempt, ExamParagraph, GrammarItem, OneMarkItem, PoetryItem, ProseQaItem, SpotErrorItem
from app.models.profile import Profile
from app.schemas.exam import (
    ExamBatchAttemptsIn,
    ExamBatchAttemptsOut,
    ExamParagraphOut,
    GrammarItemOut,
    OneMarkItemOut,
    PoetryItemOut,
    ProseQaItemOut,
    SpotErrorItemOut,
)

router = APIRouter(prefix="/exam", tags=["exam"])

PUBLISHED_PARAGRAPHS_CACHE_KEY = "exam:published_paragraphs"
PUBLISHED_POETRY_CACHE_KEY = "exam:published_poetry"
PUBLISHED_ONE_MARKS_CACHE_KEY = "exam:published_one_marks"
PUBLISHED_PROSE_QA_CACHE_KEY = "exam:published_prose_qa"
PUBLISHED_GRAMMAR_CACHE_KEY = "exam:published_grammar"
PUBLISHED_SPOT_ERRORS_CACHE_KEY = "exam:published_spot_errors"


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


def _published_poetry_dicts(db: Session) -> list[dict]:
    cached = cache_get(PUBLISHED_POETRY_CACHE_KEY)
    if cached is not None:
        return cached
    rows = (
        db.scalars(
            select(PoetryItem)
            .where(PoetryItem.status == "published")
            .order_by(PoetryItem.poem_number.asc(), PoetryItem.order_index.asc())
        )
        .unique()
        .all()
    )
    items = [
        {
            "poetry_id": r.id,
            "slug": r.slug,
            "poem_number": r.poem_number,
            "poem_title": r.poem_title,
            "poet": r.poet,
            "item_type": r.item_type,
            "order_index": r.order_index,
            "stanza_label": r.stanza_label,
            "prompt_line": r.prompt_line,
            "question": r.question,
            "answer": r.answer,
            "answer_ta": r.answer_ta,
            "keywords": list(r.keywords or []),
            "options": list(r.options or []),
            "answer_chunks": list(r.answer_chunks or []),
            "clue_tip": r.clue_tip,
            "clue_tip_ta": r.clue_tip_ta,
        }
        for r in rows
    ]
    cache_set(PUBLISHED_POETRY_CACHE_KEY, items, ttl_seconds=300.0)
    return items


@router.get("/poetry", response_model=list[PoetryItemOut])
def list_poetry_items(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PoetryItemOut]:
    response.headers["Cache-Control"] = "private, max-age=30"
    items = _published_poetry_dicts(db)

    attempts = db.execute(
        select(ExamAttempt.item_id, ExamAttempt.activity_type, ExamAttempt.is_correct).where(
            ExamAttempt.student_id == user.id,
            ExamAttempt.item_kind == "poetry_qa",
        )
    ).all()

    steps_by_id: dict[uuid.UUID, set[str]] = defaultdict(set)
    correct_by_id: dict[uuid.UUID, int] = defaultdict(int)
    wrong_by_id: dict[uuid.UUID, int] = defaultdict(int)
    for item_id, act_type, is_correct in attempts:
        if is_correct:
            steps_by_id[item_id].add(act_type)
            correct_by_id[item_id] += 1
        else:
            wrong_by_id[item_id] += 1

    return [
        PoetryItemOut(
            **item,
            completed_steps=sorted(steps_by_id.get(item["poetry_id"], set())),
            correct_count=correct_by_id.get(item["poetry_id"], 0),
            wrong_count=wrong_by_id.get(item["poetry_id"], 0),
        )
        for item in items
    ]


@router.get("/one-marks", response_model=list[OneMarkItemOut])
def list_one_mark_items(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[OneMarkItemOut]:
    response.headers["Cache-Control"] = "private, max-age=60"
    cached = cache_get(PUBLISHED_ONE_MARKS_CACHE_KEY)
    if cached is not None:
        return cached
    rows = (
        db.scalars(
            select(OneMarkItem)
            .where(OneMarkItem.status == "published")
            .order_by(OneMarkItem.topic.asc(), OneMarkItem.order_index.asc())
        )
        .unique()
        .all()
    )
    items = [
        OneMarkItemOut(
            one_mark_id=r.id,
            slug=r.slug,
            topic=r.topic,
            order_index=r.order_index,
            prompt=r.prompt,
            answer=r.answer,
            meaning_ta=r.meaning_ta,
            group_label=r.group_label,
            hint=r.hint,
            options=list(r.options or []),
        )
        for r in rows
    ]
    cache_set(PUBLISHED_ONE_MARKS_CACHE_KEY, items, ttl_seconds=600.0)
    return items


@router.get("/prose-qa", response_model=list[ProseQaItemOut])
def list_prose_qa_items(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ProseQaItemOut]:
    response.headers["Cache-Control"] = "private, max-age=60"
    cached = cache_get(PUBLISHED_PROSE_QA_CACHE_KEY)
    if cached is not None:
        return cached
    rows = (
        db.scalars(
            select(ProseQaItem)
            .where(ProseQaItem.status == "published")
            .order_by(ProseQaItem.unit_number.asc(), ProseQaItem.order_index.asc())
        )
        .unique()
        .all()
    )
    items = [
        ProseQaItemOut(
            prose_qa_id=r.id,
            slug=r.slug,
            unit_number=r.unit_number,
            unit_title=r.unit_title,
            author=r.author,
            order_index=r.order_index,
            question=r.question,
            answer=r.answer,
            answer_ta=r.answer_ta,
            keywords=list(r.keywords or []),
            options=list(r.options or []),
        )
        for r in rows
    ]
    cache_set(PUBLISHED_PROSE_QA_CACHE_KEY, items, ttl_seconds=600.0)
    return items


@router.get("/grammar", response_model=list[GrammarItemOut])
def list_grammar_items(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[GrammarItemOut]:
    response.headers["Cache-Control"] = "private, max-age=60"
    cached = cache_get(PUBLISHED_GRAMMAR_CACHE_KEY)
    if cached is not None:
        return cached
    rows = (
        db.scalars(
            select(GrammarItem)
            .where(GrammarItem.status == "published")
            .order_by(GrammarItem.topic.asc(), GrammarItem.order_index.asc())
        )
        .unique()
        .all()
    )
    items = [
        GrammarItemOut(
            grammar_id=r.id,
            slug=r.slug,
            topic=r.topic,
            question_no=r.question_no,
            order_index=r.order_index,
            group_label=r.group_label,
            prompt=r.prompt,
            instruction=r.instruction,
            answer=r.answer,
            explanation_ta=r.explanation_ta,
            rule_tip=r.rule_tip,
            options=list(r.options or []),
        )
        for r in rows
    ]
    cache_set(PUBLISHED_GRAMMAR_CACHE_KEY, items, ttl_seconds=600.0)
    return items


@router.get("/spot-errors", response_model=list[SpotErrorItemOut])
def list_spot_error_items(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SpotErrorItemOut]:
    response.headers["Cache-Control"] = "private, max-age=60"
    cached = cache_get(PUBLISHED_SPOT_ERRORS_CACHE_KEY)
    if cached is not None:
        return cached
    rows = (
        db.scalars(
            select(SpotErrorItem)
            .where(SpotErrorItem.status == "published")
            .order_by(SpotErrorItem.category.asc(), SpotErrorItem.order_index.asc())
        )
        .unique()
        .all()
    )
    items = [
        SpotErrorItemOut(
            spot_error_id=r.id,
            slug=r.slug,
            category=r.category,
            order_index=r.order_index,
            incorrect_sentence=r.incorrect_sentence,
            wrong_word=r.wrong_word,
            right_word=r.right_word,
            corrected_sentence=r.corrected_sentence,
            explanation_ta=r.explanation_ta,
            rule_tip=r.rule_tip,
            options=list(r.options or []),
        )
        for r in rows
    ]
    cache_set(PUBLISHED_SPOT_ERRORS_CACHE_KEY, items, ttl_seconds=600.0)
    return items
