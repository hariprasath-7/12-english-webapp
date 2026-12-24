"""Persist validated AI-generated question drafts. Never auto-publishes."""

from difflib import SequenceMatcher

from sqlalchemy.orm import Session

from app.core.exceptions import ProcessingError
from app.core.logging import get_logger
from app.models.question import (
    Difficulty,
    Provenance,
    Question,
    QuestionAnswer,
    QuestionOption,
    QuestionStatus,
    QuestionType,
)
from app.models.textbook import Chapter
from app.repositories import question_repo
from app.services.ai.provider import AIProvider, ProviderNotConfigured, ProviderRequestError
from app.services.ai.schemas import GeneratedQuestion, validate_source
from app.services.questions.factory import normalize_prompt, prompt_checksum

logger = get_logger(__name__)

MAX_CHAPTER_CHARS = 24000
FUZZY_DUPLICATE_THRESHOLD = 0.9


def build_chapter_text(chapter: Chapter) -> str:
    """Join extracted sections with page markers, capped to a safe prompt size."""
    parts: list[str] = []
    total = 0
    for section in sorted(chapter.content_sections or [], key=lambda c: c.order_index):
        label = ""
        if section.source_page_start:
            end = section.source_page_end or section.source_page_start
            label = (
                f"[PAGE {section.source_page_start}]"
                if end == section.source_page_start
                else f"[PAGES {section.source_page_start}-{end}]"
            )
        block = f"{label}\n{section.content_en}".strip()
        if total + len(block) > MAX_CHAPTER_CHARS:
            remaining = MAX_CHAPTER_CHARS - total
            if remaining > 500:
                parts.append(block[:remaining])
            break
        parts.append(block)
        total += len(block)
    return "\n\n".join(parts).strip()


def _is_duplicate(prompt: str, checksum: str, existing_checksums: set[str], existing_prompts: list[str]) -> bool:
    if checksum in existing_checksums:
        return True
    norm_new = normalize_prompt(prompt)
    for existing in existing_prompts:
        norm_old = normalize_prompt(existing)
        if norm_old == norm_new:
            return True
        if SequenceMatcher(None, norm_new, norm_old).ratio() >= FUZZY_DUPLICATE_THRESHOLD:
            return True
    return False


def _create_question(
    db: Session,
    chapter: Chapter,
    item: GeneratedQuestion,
    *,
    job_id=None,
    created_by=None,
) -> Question:
    checksum = prompt_checksum(item.prompt, item.question_type)
    marks = item.marks
    if item.question_type == QuestionType.MCQ:
        marks = 1
    elif item.question_type == QuestionType.FILL_BLANK:
        marks = item.marks if item.marks else 1

    accepted_answers: list[str] = []
    if item.question_type == QuestionType.FILL_BLANK:
        accepted_answers = [a for a in item.accepted_answers if a and a.strip()]
        if item.model_answer_en and item.model_answer_en.strip() not in accepted_answers:
            accepted_answers.insert(0, item.model_answer_en.strip())

    question = Question(
        chapter_id=chapter.id,
        textbook_id=chapter.textbook_id,
        question_type=item.question_type,
        prompt=item.prompt.strip(),
        prompt_ta=(item.prompt_ta or "").strip() or None,
        marks=marks,
        difficulty=item.difficulty or Difficulty.MEDIUM,
        is_important=bool(item.is_important),
        explanation_en=item.explanation_en.strip(),
        explanation_ta=item.explanation_ta.strip(),
        model_answer_en=(item.model_answer_en or "").strip() or None,
        model_answer_ta=(item.model_answer_ta or "").strip() or None,
        keywords=[k for k in item.keywords if k.strip()],
        expected_points=[p for p in item.expected_points if p.strip()],
        accepted_answers=accepted_answers,
        source_page=item.source_page,
        source_reference=(item.source_reference or "").strip()
        or (f"Textbook page {item.source_page}" if item.source_page else None),
        provenance=Provenance.AI_GENERATED,
        status=QuestionStatus.PENDING_REVIEW,
        generation_job_id=job_id,
        checksum=checksum,
        created_by=created_by,
    )

    for idx, opt in enumerate(sorted(item.options, key=lambda o: o.option_label)):
        question.options.append(
            QuestionOption(
                option_label=opt.option_label,
                text_en=opt.text_en.strip(),
                text_ta=(opt.text_ta or "").strip() or None,
                explanation_en=opt.explanation_en.strip(),
                explanation_ta=opt.explanation_ta.strip(),
                is_correct=bool(opt.is_correct),
                order_index=idx,
            )
        )

    if question.question_type == QuestionType.FILL_BLANK:
        for idx, answer in enumerate(accepted_answers):
            question.answers.append(
                QuestionAnswer(
                    answer_type="accepted",
                    answer_text=answer,
                    is_primary=idx == 0,
                    order_index=idx,
                )
            )
    elif question.question_type == QuestionType.WRITTEN and question.model_answer_en:
        question.answers.append(
            QuestionAnswer(
                answer_type="model",
                answer_text=question.model_answer_en,
                answer_ta=question.model_answer_ta,
                is_primary=True,
                order_index=0,
            )
        )

    db.add(question)
    return question


def generate_for_chapter(
    db: Session,
    chapter: Chapter,
    *,
    provider: AIProvider,
    mcq_count: int,
    fill_blank_count: int,
    written_count: int,
    instructions: str | None = None,
    job_id=None,
    created_by=None,
) -> dict:
    chapter_text = build_chapter_text(chapter)
    if not chapter_text.strip():
        raise ProcessingError("This chapter has no extracted content to generate questions from")

    start_page = chapter.start_page
    end_page = chapter.end_page
    try:
        raw = provider.generate_questions(
            chapter_title=chapter.title,
            chapter_text=chapter_text,
            start_page=start_page,
            end_page=end_page,
            mcq_count=mcq_count,
            fill_blank_count=fill_blank_count,
            written_count=written_count,
            instructions=instructions,
        )
    except ProviderNotConfigured:
        raise
    except ProviderRequestError as exc:
        raise ProcessingError(str(exc)) from exc

    raw_items = raw.get("questions", []) if isinstance(raw, dict) else []
    existing_checksums = question_repo.existing_prompt_keys(db, chapter.id)
    existing_prompts = question_repo.existing_prompts(db, chapter.id)

    created = 0
    skipped_duplicates = 0
    invalid_items = 0
    errors: list[str] = []

    for index, raw_item in enumerate(raw_items, start=1):
        try:
            item = GeneratedQuestion.model_validate(raw_item)
        except Exception as exc:  # pydantic ValidationError
            invalid_items += 1
            errors.append(f"Item {index}: {str(exc).splitlines()[0]}")
            continue

        source_error = validate_source(item, start_page, end_page)
        if source_error:
            invalid_items += 1
            errors.append(f"Item {index}: {source_error}")
            continue

        checksum = prompt_checksum(item.prompt, item.question_type)
        if _is_duplicate(item.prompt, checksum, existing_checksums, existing_prompts):
            skipped_duplicates += 1
            continue

        _create_question(db, chapter, item, job_id=job_id, created_by=created_by)
        existing_checksums.add(checksum)
        existing_prompts.append(item.prompt)
        created += 1

    db.commit()
    logger.info(
        "AI generation for chapter %s: created=%s duplicates=%s invalid=%s provider=%s",
        chapter.id,
        created,
        skipped_duplicates,
        invalid_items,
        provider.name,
    )
    return {
        "provider": provider.name,
        "requested": {
            "mcq": mcq_count,
            "fill_blank": fill_blank_count,
            "written": written_count,
        },
        "received": len(raw_items),
        "created": created,
        "skipped_duplicates": skipped_duplicates,
        "invalid_items": invalid_items,
        "errors": errors[:25],
        "note": "AI-generated items are drafts awaiting administrator review and are never published automatically.",
    }
