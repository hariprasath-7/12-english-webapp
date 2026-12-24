"""Admin question CRUD, review workflow and publishing."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.question import (
    Difficulty,
    Provenance,
    Question,
    QuestionAnswer,
    QuestionOption,
    QuestionStatus,
    QuestionType,
)
from app.repositories import chapter_repo, question_repo
from app.schemas.question import (
    OptionOut,
    QuestionAdminOut,
    QuestionCreate,
    QuestionUpdate,
)
from app.services.questions.factory import prompt_checksum, validation_errors


def _dedupe(values: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for value in values:
        cleaned = (value or "").strip()
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            out.append(cleaned)
    return out


def _fill_blank_correct_answer(model_answer_en: str | None, accepted_answers: list[str]) -> tuple[str, list[str]]:
    answers = _dedupe(accepted_answers or [])
    primary = (model_answer_en or "").strip()
    if not primary and answers:
        primary = answers[0]
    if primary:
        answers = _dedupe([primary, *answers])
    return primary, answers


def _build_options(options) -> list[QuestionOption]:
    return [
        QuestionOption(
            option_label=opt.option_label,
            text_en=opt.text_en.strip(),
            text_ta=(opt.text_ta or "").strip() or None,
            explanation_en=(opt.explanation_en or "").strip() or None,
            explanation_ta=(opt.explanation_ta or "").strip() or None,
            is_correct=bool(opt.is_correct),
            order_index=idx,
        )
        for idx, opt in enumerate(sorted(options, key=lambda o: o.option_label))
    ]


def _build_answer_rows(question: Question) -> list[QuestionAnswer]:
    rows: list[QuestionAnswer] = []
    if question.question_type == QuestionType.FILL_BLANK:
        for idx, answer in enumerate(question.accepted_answers or []):
            rows.append(
                QuestionAnswer(
                    answer_type="accepted",
                    answer_text=answer,
                    is_primary=idx == 0,
                    order_index=idx,
                )
            )
    elif question.question_type == QuestionType.WRITTEN and question.model_answer_en:
        rows.append(
            QuestionAnswer(
                answer_type="model",
                answer_text=question.model_answer_en,
                answer_ta=question.model_answer_ta,
                is_primary=True,
                order_index=0,
            )
        )
    return rows


def _ensure_unique_prompt(db: Session, chapter_id: uuid.UUID, checksum: str, exclude_id=None) -> None:
    """Check every question in the chapter (all statuses) for duplicate prompts."""
    stmt = select(Question).where(Question.chapter_id == chapter_id, Question.checksum == checksum)
    if exclude_id is not None:
        stmt = stmt.where(Question.id != exclude_id)
    if db.scalar(stmt.limit(1)) is not None:
        raise ConflictError("A similar question already exists in this chapter")


def create_question(db: Session, data: QuestionCreate, user: Profile) -> Question:
    chapter = chapter_repo.get(db, data.chapter_id)
    if chapter is None:
        raise NotFoundError("Chapter not found")

    prompt = data.prompt.strip()
    checksum = prompt_checksum(prompt, data.question_type)
    _ensure_unique_prompt(db, chapter.id, checksum)

    marks = data.marks
    if data.question_type == QuestionType.MCQ:
        marks = 1
    elif data.question_type == QuestionType.FILL_BLANK:
        marks = marks or 1
    elif data.question_type == QuestionType.WRITTEN:
        marks = marks or 2

    accepted_answers: list[str] = []
    model_answer_en = (data.model_answer_en or "").strip() or None
    if data.question_type == QuestionType.FILL_BLANK:
        model_answer_en, accepted_answers = _fill_blank_correct_answer(model_answer_en, data.accepted_answers)

    question = Question(
        chapter_id=chapter.id,
        textbook_id=chapter.textbook_id,
        question_type=data.question_type,
        prompt=prompt,
        prompt_ta=(data.prompt_ta or "").strip() or None,
        marks=marks,
        difficulty=data.difficulty or Difficulty.MEDIUM,
        is_important=bool(data.is_important),
        explanation_en=(data.explanation_en or "").strip() or None,
        explanation_ta=(data.explanation_ta or "").strip() or None,
        model_answer_en=model_answer_en,
        model_answer_ta=(data.model_answer_ta or "").strip() or None,
        keywords=_dedupe(data.keywords),
        expected_points=_dedupe(data.expected_points),
        accepted_answers=accepted_answers,
        source_page=data.source_page,
        source_reference=(data.source_reference or "").strip()
        or (f"Textbook page {data.source_page}" if data.source_page else None),
        provenance=Provenance.ADMIN_CREATED,
        status=QuestionStatus.PENDING_REVIEW if data.status == "pending_review" else QuestionStatus.DRAFT,
        checksum=checksum,
        created_by=user.id,
    )
    if data.question_type == QuestionType.MCQ:
        question.options = _build_options(data.options)
    question.answers = _build_answer_rows(question)
    return question_repo.add(db, question)


def update_question(db: Session, question: Question, data: QuestionUpdate) -> Question:
    payload = data.model_dump(exclude_unset=True)
    payload.pop("options", None)
    options_payload = data.options

    new_prompt = payload.get("prompt")
    if new_prompt is not None and new_prompt != question.prompt:
        checksum = prompt_checksum(new_prompt, question.question_type)
        _ensure_unique_prompt(db, question.chapter_id, checksum, exclude_id=question.id)
        question.checksum = checksum

    if question.question_type == QuestionType.WRITTEN and payload.get("marks") is not None:
        if payload["marks"] not in (2, 4):
            raise ValidationAppError("Written questions must be 2-mark or 4-mark questions")

    for key, value in payload.items():
        if key in {"explanation_en", "explanation_ta", "model_answer_en", "model_answer_ta", "prompt_ta"}:
            value = (value or "").strip() or None
        elif key == "source_reference":
            value = (value or "").strip() or None
        elif key in {"keywords", "expected_points", "accepted_answers"}:
            value = _dedupe(value or [])
        setattr(question, key, value)

    if question.question_type == QuestionType.MCQ and options_payload is not None:
        question.options.clear()
        db.flush()
        for option in _build_options(options_payload):
            option.question_id = question.id
            question.options.append(option)

    if question.question_type == QuestionType.FILL_BLANK:
        primary, accepted = _fill_blank_correct_answer(question.model_answer_en, question.accepted_answers or [])
        question.model_answer_en = primary or None
        question.accepted_answers = accepted

    if question.question_type in (QuestionType.FILL_BLANK, QuestionType.WRITTEN):
        question.answers.clear()
        db.flush()
        for answer in _build_answer_rows(question):
            answer.question_id = question.id
            question.answers.append(answer)

    if question.status in (
        QuestionStatus.PUBLISHED,
        QuestionStatus.APPROVED,
        QuestionStatus.PENDING_REVIEW,
        QuestionStatus.REJECTED,
    ):
        question.status = QuestionStatus.PENDING_REVIEW
        question.published_at = None
    return question_repo.save(db, question)


def question_to_admin_out(db: Session, question: Question) -> QuestionAdminOut:
    chapter = chapter_repo.get(db, question.chapter_id)
    approval_errors = validation_errors(question)
    errors = validation_errors(question, chapter_status=chapter.status if chapter else None)
    options = [
        OptionOut.model_validate(option) for option in sorted(question.options or [], key=lambda o: o.order_index)
    ]
    return QuestionAdminOut(
        id=question.id,
        chapter_id=question.chapter_id,
        chapter_title=chapter.title if chapter else "",
        chapter_number=chapter.chapter_number if chapter else 0,
        textbook_id=question.textbook_id,
        question_type=question.question_type,
        prompt=question.prompt,
        prompt_ta=question.prompt_ta,
        marks=question.marks,
        difficulty=question.difficulty,
        is_important=question.is_important,
        explanation_en=question.explanation_en,
        explanation_ta=question.explanation_ta,
        model_answer_en=question.model_answer_en,
        model_answer_ta=question.model_answer_ta,
        keywords=question.keywords or [],
        expected_points=question.expected_points or [],
        accepted_answers=question.accepted_answers or [],
        source_page=question.source_page,
        source_reference=question.source_reference,
        provenance=question.provenance,
        status=question.status,
        generation_job_id=question.generation_job_id,
        created_at=question.created_at,
        updated_at=question.updated_at,
        reviewed_at=question.reviewed_at,
        published_at=question.published_at,
        options=options,
        validation_errors=errors,
        approval_errors=approval_errors,
        can_approve=(question.status == QuestionStatus.PENDING_REVIEW and len(approval_errors) == 0),
        can_publish=(question.status == QuestionStatus.APPROVED and len(errors) == 0),
    )


def apply_status_action(db: Session, question: Question, action: str, reviewer: Profile) -> Question:
    """Review/publishing state machine. Publishing always re-validates content."""
    chapter = chapter_repo.get(db, question.chapter_id)
    if chapter is None:
        raise NotFoundError("Chapter not found")
    now = datetime.now(timezone.utc)
    status = question.status

    if action == "submit_review":
        if status not in (QuestionStatus.DRAFT, QuestionStatus.REJECTED):
            raise ConflictError("Only draft or rejected questions can be submitted for review")
        question.status = QuestionStatus.PENDING_REVIEW
    elif action == "approve":
        if status != QuestionStatus.PENDING_REVIEW:
            raise ConflictError("Only questions pending review can be approved")
        errors = validation_errors(question)
        if errors:
            raise ValidationAppError("Question cannot be approved until it is complete", details=errors)
        question.status = QuestionStatus.APPROVED
        question.reviewed_by = reviewer.id
        question.reviewed_at = now
    elif action == "reject":
        if status not in (QuestionStatus.PENDING_REVIEW, QuestionStatus.APPROVED):
            raise ConflictError("Only questions pending review or approved can be rejected")
        question.status = QuestionStatus.REJECTED
        question.reviewed_by = reviewer.id
        question.reviewed_at = now
    elif action == "publish":
        if status == QuestionStatus.PUBLISHED:
            return question
        if status != QuestionStatus.APPROVED:
            raise ConflictError("Approve the question before publishing it")
        errors = validation_errors(question, chapter_status=chapter.status)
        if errors:
            raise ValidationAppError("Question cannot be published until these issues are fixed", details=errors)
        question.status = QuestionStatus.PUBLISHED
        question.published_at = now
        if question.reviewed_by is None:
            question.reviewed_by = reviewer.id
            question.reviewed_at = now
    elif action == "unpublish":
        if status != QuestionStatus.PUBLISHED:
            raise ConflictError("Only published questions can be unpublished")
        question.status = QuestionStatus.APPROVED
        question.published_at = None
    elif action == "archive":
        if status == QuestionStatus.PUBLISHED:
            raise ConflictError("Unpublish the question before archiving it")
        question.status = QuestionStatus.ARCHIVED
    else:
        raise ValidationAppError("Unknown action")
    return question_repo.save(db, question)


def get_question_or_404(db: Session, question_id: uuid.UUID) -> Question:
    question = question_repo.get(db, question_id)
    if question is None:
        raise NotFoundError("Question not found")
    return question


def delete_question(db: Session, question: Question) -> None:
    question_repo.delete(db, question)
