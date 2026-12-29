"""Student Previous Year Question Papers (PYQ) endpoints."""

import uuid
from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.cache import cache_get, cache_set
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.profile import Profile
from app.models.pyq import PyqAttempt, PyqPaper, PyqQuestion
from app.schemas.pyq import (
    PyqAttemptCreateIn,
    PyqAttemptOut,
    PyqAttemptSubmitIn,
    PyqAttemptSummaryOut,
    PyqAttemptUpdateIn,
    PyqPaperDetailOut,
    PyqPaperSummaryOut,
    PyqQuestionOut,
)

router = APIRouter(prefix="/pyq", tags=["pyq"])

PYQ_PAPERS_CACHE_KEY = "pyq:published_papers"
PYQ_PAPER_Q_CACHE_PREFIX = "pyq:questions:"

MODE_TO_PART = {
    "part_I": "PART_I",
    "part_II": "PART_II",
    "part_III": "PART_III",
    "part_IV": "PART_IV",
}

PART_MAX_MARKS = {
    "part_I": 20,
    "part_II": 14,
    "part_III": 21,
    "part_IV": 35,
}

MODE_DURATION_SECONDS = {
    "exam": 180 * 60,
    "practice": None,
    "part_I": 25 * 60,
    "part_II": 25 * 60,
    "part_III": 40 * 60,
    "part_IV": 90 * 60,
}


def _published_papers(db: Session) -> list[dict]:
    cached = cache_get(PYQ_PAPERS_CACHE_KEY)
    if cached is not None:
        return cached
    rows = db.scalars(
        select(PyqPaper)
        .where(PyqPaper.status == "published")
        .order_by(PyqPaper.order_index.asc(), PyqPaper.year.desc())
    ).all()
    counts = dict(
        db.execute(
            select(PyqQuestion.paper_id, func.count(PyqQuestion.id))
            .where(PyqQuestion.status == "published")
            .group_by(PyqQuestion.paper_id)
        ).all()
    )
    items = [
        {
            "paper_id": r.id,
            "slug": r.slug,
            "year": r.year,
            "paper_code": r.paper_code,
            "title": r.title,
            "subject": r.subject,
            "max_marks": r.max_marks,
            "duration_minutes": r.duration_minutes,
            "instructions": list(r.instructions or []),
            "question_count": int(counts.get(r.id, 0)),
        }
        for r in rows
    ]
    cache_set(PYQ_PAPERS_CACHE_KEY, items, ttl_seconds=300.0)
    return items


def _paper_questions(db: Session, paper_id: uuid.UUID) -> list[dict]:
    key = f"{PYQ_PAPER_Q_CACHE_PREFIX}{paper_id}"
    cached = cache_get(key)
    if cached is not None:
        return cached
    rows = db.scalars(
        select(PyqQuestion)
        .where(PyqQuestion.paper_id == paper_id, PyqQuestion.status == "published")
        .order_by(PyqQuestion.order_index.asc(), PyqQuestion.q_number.asc())
    ).all()
    items = [
        {
            "question_id": r.id,
            "slug": r.slug,
            "part": r.part,
            "section": r.section,
            "section_title": r.section_title,
            "section_instruction": r.section_instruction,
            "q_number": r.q_number,
            "sub_label": r.sub_label,
            "choice_group": r.choice_group,
            "required_count": r.required_count,
            "question_type": r.question_type,
            "marks": r.marks,
            "order_index": r.order_index,
            "prompt": r.prompt,
            "passage_or_lines": r.passage_or_lines,
            "underlined_text": r.underlined_text,
            "chart_data": r.chart_data,
            "options": list(r.options or []),
            "correct_option": r.correct_option,
            "model_answer": r.model_answer or "",
            "keywords": list(r.keywords or []),
            "explanation_en": r.explanation_en,
            "explanation_ta": r.explanation_ta,
            "topic_tag": r.topic_tag,
            "board_note": r.board_note,
        }
        for r in rows
    ]
    cache_set(key, items, ttl_seconds=300.0)
    return items


def _attempt_summary(a: PyqAttempt) -> PyqAttemptSummaryOut:
    return PyqAttemptSummaryOut(
        attempt_id=a.id,
        mode=a.mode,
        status=a.status,
        part_i_score=a.part_i_score,
        self_score=float(a.self_score) if a.self_score is not None else None,
        total_score=float(a.total_score) if a.total_score is not None else None,
        max_score=a.max_score,
        remaining_seconds=a.remaining_seconds,
        started_at=a.started_at,
        submitted_at=a.submitted_at,
        updated_at=a.updated_at,
    )


def _attempt_out(a: PyqAttempt) -> PyqAttemptOut:
    return PyqAttemptOut(
        **_attempt_summary(a).model_dump(),
        paper_id=a.paper_id,
        answers=dict(a.answers or {}),
    )


def _score_attempt(questions: list[dict], answers: dict, mode: str) -> tuple[int, Decimal, Decimal]:
    """Compute (part_i_score, self_score, total_score) honoring official choice caps."""
    part_filter = MODE_TO_PART.get(mode)
    scoped = [q for q in questions if not part_filter or q["part"] == part_filter]

    part_i_score = 0
    for q in scoped:
        if q["part"] != "PART_I":
            continue
        ans = answers.get(q["slug"]) or {}
        chosen = ans.get("option")
        if chosen and q.get("correct_option") and str(chosen).lower() == str(q["correct_option"]).lower():
            part_i_score += int(q["marks"])

    # Parts II–IV: respect choice_group required_count in exam/part modes (take best attempted scores up to cap)
    grouped_scores: dict[str, tuple[int, list[float]]] = {}
    self_total = 0.0
    for q in scoped:
        if q["part"] == "PART_I":
            continue
        ans = answers.get(q["slug"]) or {}
        mark_val = ans.get("self_mark")
        if mark_val == "full":
            pts = float(q["marks"])
        elif mark_val == "half":
            pts = float(q["marks"]) / 2.0
        else:
            pts = 0.0

        # Did student attempt or mark this question?
        has_entry = bool(ans.get("text", "").strip()) or mark_val in ("full", "half", "zero")
        if mode == "practice" or not q.get("choice_group") or not q.get("required_count"):
            if mark_val in ("full", "half"):
                self_total += pts
            continue

        if has_entry:
            grp = q["choice_group"]
            if grp not in grouped_scores:
                grouped_scores[grp] = (int(q["required_count"]), [])
            grouped_scores[grp][1].append(pts)

    for req_count, pts_list in grouped_scores.values():
        best = sorted(pts_list, reverse=True)[:req_count]
        self_total += sum(best)

    self_dec = Decimal(str(round(self_total, 1)))
    total_dec = Decimal(part_i_score) + self_dec
    return part_i_score, self_dec, total_dec


@router.get("/papers", response_model=list[PyqPaperSummaryOut])
def list_pyq_papers(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PyqPaperSummaryOut]:
    response.headers["Cache-Control"] = "private, max-age=30"
    papers = _published_papers(db)
    attempts = db.scalars(
        select(PyqAttempt)
        .where(PyqAttempt.student_id == user.id)
        .order_by(PyqAttempt.updated_at.desc())
    ).all()

    by_paper: dict[uuid.UUID, list[PyqAttempt]] = defaultdict(list)
    for a in attempts:
        by_paper[a.paper_id].append(a)

    out: list[PyqPaperSummaryOut] = []
    for p in papers:
        p_attempts = by_paper.get(p["paper_id"], [])
        submitted_exam = [
            float(a.total_score)
            for a in p_attempts
            if a.status == "submitted" and a.mode == "exam" and a.total_score is not None
        ]
        in_prog = next((a for a in p_attempts if a.status == "in_progress"), None)
        out.append(
            PyqPaperSummaryOut(
                **p,
                best_score=max(submitted_exam) if submitted_exam else None,
                attempt_count=len(p_attempts),
                in_progress_attempt=_attempt_summary(in_prog) if in_prog else None,
            )
        )
    return out


@router.get("/papers/{slug}", response_model=PyqPaperDetailOut)
def get_pyq_paper(
    slug: str,
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PyqPaperDetailOut:
    response.headers["Cache-Control"] = "private, max-age=30"
    papers = _published_papers(db)
    paper = next((p for p in papers if p["slug"] == slug), None)
    if not paper:
        raise HTTPException(status_code=404, detail="Question paper not found")

    questions = _paper_questions(db, paper["paper_id"])
    attempts = db.scalars(
        select(PyqAttempt)
        .where(PyqAttempt.student_id == user.id, PyqAttempt.paper_id == paper["paper_id"])
        .order_by(PyqAttempt.updated_at.desc())
        .limit(20)
    ).all()

    return PyqPaperDetailOut(
        paper_id=paper["paper_id"],
        slug=paper["slug"],
        year=paper["year"],
        paper_code=paper["paper_code"],
        title=paper["title"],
        subject=paper["subject"],
        max_marks=paper["max_marks"],
        duration_minutes=paper["duration_minutes"],
        instructions=paper["instructions"],
        questions=[PyqQuestionOut(**q) for q in questions],
        attempts=[_attempt_summary(a) for a in attempts],
    )


@router.post("/attempts", response_model=PyqAttemptOut)
def create_or_resume_attempt(
    payload: PyqAttemptCreateIn,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PyqAttemptOut:
    papers = _published_papers(db)
    paper = next((p for p in papers if p["slug"] == payload.paper_slug), None)
    if not paper:
        raise HTTPException(status_code=404, detail="Question paper not found")

    if payload.resume:
        existing = db.scalar(
            select(PyqAttempt)
            .where(
                PyqAttempt.student_id == user.id,
                PyqAttempt.paper_id == paper["paper_id"],
                PyqAttempt.mode == payload.mode,
                PyqAttempt.status == "in_progress",
            )
            .order_by(PyqAttempt.updated_at.desc())
        )
        if existing:
            return _attempt_out(existing)

    max_score = PART_MAX_MARKS.get(payload.mode, paper["max_marks"])
    attempt = PyqAttempt(
        student_id=user.id,
        paper_id=paper["paper_id"],
        mode=payload.mode,
        status="in_progress",
        answers={},
        max_score=max_score,
        remaining_seconds=MODE_DURATION_SECONDS.get(payload.mode),
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return _attempt_out(attempt)


@router.get("/attempts/{attempt_id}", response_model=PyqAttemptOut)
def get_attempt(
    attempt_id: uuid.UUID,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PyqAttemptOut:
    attempt = db.scalar(
        select(PyqAttempt).where(PyqAttempt.id == attempt_id, PyqAttempt.student_id == user.id)
    )
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    return _attempt_out(attempt)


@router.patch("/attempts/{attempt_id}", response_model=PyqAttemptOut)
def update_attempt(
    attempt_id: uuid.UUID,
    payload: PyqAttemptUpdateIn,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PyqAttemptOut:
    attempt = db.scalar(
        select(PyqAttempt).where(PyqAttempt.id == attempt_id, PyqAttempt.student_id == user.id)
    )
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")

    if payload.answers is not None:
        if attempt.status == "submitted":
            # After submit, only allow updating self_mark ratings (never mutate submitted Part I options/text).
            merged = dict(attempt.answers or {})
            questions = _paper_questions(db, attempt.paper_id)
            part_i_slugs = {q["slug"] for q in questions if q["part"] == "PART_I"}
            for slug, val in payload.answers.items():
                if slug in part_i_slugs or not isinstance(val, dict):
                    continue
                if "self_mark" in val and val["self_mark"] in ("full", "half", "zero", None):
                    entry = dict(merged.get(slug) or {})
                    entry["self_mark"] = val["self_mark"]
                    merged[slug] = entry
            attempt.answers = merged
            part_i_score, self_dec, total_dec = _score_attempt(questions, merged, attempt.mode)
            attempt.part_i_score = part_i_score
            attempt.self_score = self_dec
            attempt.total_score = total_dec
        else:
            attempt.answers = payload.answers
            if attempt.mode == "practice":
                questions = _paper_questions(db, attempt.paper_id)
                part_i_score, self_dec, total_dec = _score_attempt(questions, attempt.answers, attempt.mode)
                attempt.part_i_score = part_i_score
                attempt.self_score = self_dec
                attempt.total_score = total_dec

    if payload.remaining_seconds is not None and attempt.status == "in_progress":
        attempt.remaining_seconds = payload.remaining_seconds

    attempt.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(attempt)
    return _attempt_out(attempt)


@router.post("/attempts/{attempt_id}/submit", response_model=PyqAttemptOut)
def submit_attempt(
    attempt_id: uuid.UUID,
    payload: PyqAttemptSubmitIn,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PyqAttemptOut:
    attempt = db.scalar(
        select(PyqAttempt).where(PyqAttempt.id == attempt_id, PyqAttempt.student_id == user.id)
    )
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")

    merged_answers = dict(attempt.answers or {})
    if payload.answers:
        merged_answers = payload.answers

    questions = _paper_questions(db, attempt.paper_id)
    part_i_score, self_dec, total_dec = _score_attempt(questions, merged_answers, attempt.mode)

    attempt.answers = merged_answers
    attempt.part_i_score = part_i_score
    attempt.self_score = self_dec
    attempt.total_score = total_dec
    attempt.status = "submitted"
    if payload.remaining_seconds is not None:
        attempt.remaining_seconds = payload.remaining_seconds
    now = datetime.now(timezone.utc)
    attempt.submitted_at = attempt.submitted_at or now
    attempt.updated_at = now

    db.commit()
    db.refresh(attempt)
    return _attempt_out(attempt)
