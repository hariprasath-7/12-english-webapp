"""Textbook PDF processing: extraction, chapter detection, content organisation,
existing question extraction. Idempotent and safe to retry.
"""

import hashlib
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import ProcessingError, ValidationAppError
from app.core.logging import get_logger
from app.models.job import GenerationJob
from app.models.question import (
    Difficulty,
    Question,
    QuestionOption,
    QuestionStatus,
    QuestionType,
)
from app.models.textbook import Chapter, ChapterContent, ChapterStatus, Textbook, TextbookStatus
from app.services.pdf.chapter_detector import detect_chapters, organise_sections
from app.services.pdf.extractor import extract_pdf
from app.services.pdf.question_extractor import extract_existing_questions
from app.services.questions.factory import prompt_checksum
from app.services.storage import get_storage

logger = get_logger(__name__)


def _existing_chapter_numbers(db: Session, textbook_id: uuid.UUID) -> set[int]:
    return set(db.scalars(select(Chapter.chapter_number).where(Chapter.textbook_id == textbook_id)).all())


def _persist_extracted_question(
    db: Session,
    chapter: Chapter,
    extracted,
    *,
    job_id,
    created_by,
    seen_checksums: set[str],
) -> bool:
    checksum = prompt_checksum(extracted.prompt, extracted.question_type)
    if checksum in seen_checksums:
        return False
    seen_checksums.add(checksum)

    question = Question(
        chapter_id=chapter.id,
        textbook_id=chapter.textbook_id,
        question_type=extracted.question_type,
        prompt=extracted.prompt,
        marks=extracted.marks,
        difficulty=Difficulty.MEDIUM,
        is_important=False,
        provenance=extracted.provenance,
        status=QuestionStatus.PENDING_REVIEW,
        generation_job_id=job_id,
        checksum=checksum,
        source_page=extracted.source_page,
        source_reference=extracted.source_reference or f"Textbook page {extracted.source_page}",
        created_by=created_by,
        keywords=[],
        expected_points=[],
        accepted_answers=[],
    )
    if extracted.question_type == QuestionType.MCQ:
        for idx, opt in enumerate(sorted(extracted.options, key=lambda o: o.option_label)):
            question.options.append(
                QuestionOption(
                    option_label=opt.option_label,
                    text_en=opt.text_en,
                    is_correct=bool(opt.is_correct),
                    order_index=idx,
                )
            )
    db.add(question)
    _ = extracted.accepted_answers
    return True


def process_textbook(db: Session, textbook: Textbook, job: GenerationJob, settings: Settings) -> dict:
    """Extract a textbook PDF into chapters, content sections and draft questions.

    Re-running is idempotent: chapters that already exist (matched by chapter number)
    are skipped, so retries or reprocessing never duplicate content.
    """
    storage = get_storage(settings)
    try:
        data = storage.read_bytes(textbook.storage_path)
    except ProcessingError:
        raise
    except Exception as exc:
        raise ProcessingError(f"Could not read stored PDF: {exc}") from exc

    actual_checksum = hashlib.sha256(data).hexdigest()
    if actual_checksum != textbook.checksum:
        raise ProcessingError("Stored PDF checksum does not match the upload record")

    extraction = extract_pdf(data, settings)
    textbook.page_count = extraction.page_count
    detected = detect_chapters(extraction.pages)
    if not detected:
        raise ProcessingError("No pages could be read from the PDF")

    job.total_items = len(detected)
    existing_numbers = _existing_chapter_numbers(db, textbook.id)

    summary = {
        "page_count": extraction.page_count,
        "ocr_pages": extraction.ocr_pages,
        "warnings": extraction.warnings[:50],
        "chapters_detected": len(detected),
        "chapters_created": 0,
        "chapters_skipped": 0,
        "sections_created": 0,
        "questions_extracted": 0,
        "chapters": [],
    }

    for idx, detected_chapter in enumerate(detected, start=1):
        if detected_chapter.chapter_number in existing_numbers:
            summary["chapters_skipped"] += 1
            job.processed_items = idx
            job.progress = int(idx / len(detected) * 100)
            db.commit()
            continue

        chapter = Chapter(
            textbook_id=textbook.id,
            chapter_number=detected_chapter.chapter_number,
            title=detected_chapter.title[:300],
            description=None,
            start_page=detected_chapter.start_page,
            end_page=detected_chapter.end_page,
            status=ChapterStatus.DRAFT,
        )
        db.add(chapter)
        db.flush()

        sections = organise_sections(detected_chapter)
        for order_index, section in enumerate(sections):
            db.add(
                ChapterContent(
                    chapter_id=chapter.id,
                    content_type="section",
                    title=None,
                    content_en=section.content_en,
                    source_page_start=section.source_page_start,
                    source_page_end=section.source_page_end,
                    order_index=order_index,
                )
            )
        summary["sections_created"] += len(sections)

        seen_checksums: set[str] = set()
        extracted_questions = extract_existing_questions(detected_chapter.pages)
        extracted_count = 0
        for extracted in extracted_questions:
            if extracted.question_type == QuestionType.WRITTEN and extracted.marks not in (2, 4):
                continue
            if _persist_extracted_question(
                db,
                chapter,
                extracted,
                job_id=job.id,
                created_by=job.created_by,
                seen_checksums=seen_checksums,
            ):
                extracted_count += 1
        summary["questions_extracted"] += extracted_count
        summary["chapters_created"] += 1
        summary["chapters"].append(
            {
                "id": str(chapter.id),
                "chapter_number": chapter.chapter_number,
                "title": chapter.title,
                "pages": [chapter.start_page, chapter.end_page],
                "sections": len(sections),
                "questions_extracted": extracted_count,
            }
        )
        existing_numbers.add(detected_chapter.chapter_number)

        job.processed_items = idx
        job.progress = int(idx / len(detected) * 100)
        db.commit()
        logger.info(
            "Processed chapter %s (%s): %s sections, %s extracted questions",
            chapter.chapter_number,
            chapter.title,
            len(sections),
            extracted_count,
        )

    textbook.status = TextbookStatus.PROCESSED
    db.commit()
    return summary


def validate_and_extract_bytes(data: bytes, settings: Settings):
    """Used by tests to exercise extraction directly."""
    if not data:
        raise ValidationAppError("The uploaded file is empty")
    return extract_pdf(data, settings)
