"""PDF extraction, OCR fallback, chapter detection, question extraction and upload flow."""

import pytest

from app.core.config import get_settings
from app.services.pdf.chapter_detector import detect_chapters, organise_sections
from app.services.pdf.extractor import PageText, extract_pdf
from app.services.pdf.question_extractor import extract_existing_questions
from tests.helpers import make_pdf, make_pdf_upload, sample_textbook_pages


def test_extract_pdf_preserves_page_numbers():
    pdf = make_pdf(["Page one text about learning.", "Page two text about reading.", "Page three text."])
    result = extract_pdf(pdf, get_settings())
    assert result.page_count == 3
    assert [p.page_number for p in result.pages] == [1, 2, 3]
    assert "Page one text" in result.pages[0].text
    assert "Page two text" in result.pages[1].text


def test_extract_pdf_rejects_non_pdf():
    with pytest.raises(Exception) as exc_info:
        extract_pdf(b"not a pdf", get_settings())
    assert "not a valid PDF" in str(exc_info.value)


def test_ocr_fallback_used_for_empty_pages():
    pdf = make_pdf(["", ""])
    calls = []

    def fake_ocr(png_bytes: bytes) -> str:
        calls.append(len(png_bytes))
        return "This text came from the OCR fallback engine for an empty page."

    result = extract_pdf(pdf, get_settings(), ocr_func=fake_ocr)
    assert len(calls) == 2
    assert result.ocr_pages == [1, 2]
    assert all(p.used_ocr for p in result.pages)
    assert "OCR fallback" in result.pages[0].text


def test_ocr_failure_is_graceful():
    pdf = make_pdf([""])

    def failing_ocr(png_bytes: bytes) -> str:
        raise RuntimeError("ocr engine offline")

    result = extract_pdf(pdf, get_settings(), ocr_func=failing_ocr)
    assert result.page_count == 1
    assert result.ocr_pages == []
    assert any("Page 1" in warning for warning in result.warnings)


def test_chapter_detection_and_sections():
    pdf = make_pdf(sample_textbook_pages())
    extraction = extract_pdf(pdf, get_settings())
    chapters = detect_chapters(extraction.pages)
    assert len(chapters) == 2
    assert chapters[0].chapter_number == 1
    assert "JOY OF LEARNING" in chapters[0].title.upper()
    assert chapters[0].start_page == 2
    assert chapters[0].end_page == 4
    assert chapters[1].chapter_number == 2
    assert chapters[1].start_page == 5
    sections = organise_sections(chapters[0])
    assert len(sections) >= 1
    assert sections[0].source_page_start == 2
    assert "Meena" in " ".join(s.content_en for s in sections)


def test_chapter_detection_fallback_without_headings():
    pages = [PageText(1, "Some text"), PageText(2, "More text")]
    chapters = detect_chapters(pages)
    assert len(chapters) == 1
    assert chapters[0].start_page == 1
    assert chapters[0].end_page == 2


def test_existing_question_extraction():
    pdf = make_pdf(sample_textbook_pages())
    extraction = extract_pdf(pdf, get_settings())
    chapters = detect_chapters(extraction.pages)
    mcqs = extract_existing_questions(chapters[0].pages)
    mcq_items = [q for q in mcqs if q.question_type == "mcq"]
    written_items = [q for q in mcqs if q.question_type == "written"]
    assert len(mcq_items) == 1
    assert mcq_items[0].source_page == 3
    assert len(mcq_items[0].options) == 4
    assert [o.option_label for o in mcq_items[0].options] == ["A", "B", "C", "D"]
    assert next(o for o in mcq_items[0].options if o.option_label == "B").is_correct
    marks = sorted(q.marks for q in written_items)
    assert marks == [2, 4]


def test_upload_rejects_invalid_files(client, admin_headers):
    bad_ext = client.post(
        "/api/v1/admin/textbooks",
        data={"title": "Bad"},
        files={"file": ("notes.txt", b"%PDF-1.4 fake", "text/plain")},
        headers=admin_headers,
    )
    assert bad_ext.status_code == 422

    bad_magic = client.post(
        "/api/v1/admin/textbooks",
        data={"title": "Bad"},
        files={"file": ("fake.pdf", b"this is not a pdf", "application/pdf")},
        headers=admin_headers,
    )
    assert bad_magic.status_code == 422

    empty = client.post(
        "/api/v1/admin/textbooks",
        data={"title": "Bad"},
        files={"file": ("empty.pdf", b"", "application/pdf")},
        headers=admin_headers,
    )
    assert empty.status_code == 422


def test_upload_and_process_textbook_pipeline(client, admin_headers):
    pdf = make_pdf(sample_textbook_pages())
    response = client.post(
        "/api/v1/admin/textbooks",
        data={"title": "Synthetic Fixture Reader", "edition": "Test Edition"},
        files=make_pdf_upload(pdf),
        headers=admin_headers,
    )
    assert response.status_code == 201, response.text
    body = response.json()
    textbook_id = body["textbook"]["id"]
    # Background processing runs after the upload response; fetch the latest state.
    refreshed = client.get(f"/api/v1/admin/textbooks/{textbook_id}", headers=admin_headers).json()
    assert refreshed["status"] == "processed"
    assert refreshed["page_count"] == 5
    assert refreshed["latest_job"]["status"] == "completed"
    assert refreshed["latest_job"]["progress"] == 100

    chapters = client.get(f"/api/v1/admin/chapters?textbook_id={textbook_id}", headers=admin_headers).json()
    assert len(chapters) == 2
    assert all(c["status"] == "draft" for c in chapters)
    assert all(c["content_count"] >= 1 for c in chapters)
    assert chapters[0]["question_counts"]["mcq"] == 1
    assert chapters[0]["question_counts"]["written"] == 2

    detail = client.get(f"/api/v1/admin/chapters/{chapters[0]['id']}", headers=admin_headers).json()
    assert len(detail["content"]) >= 1
    assert detail["content"][0]["source_page_start"] == 2

    questions = client.get(f"/api/v1/admin/questions?chapter_id={chapters[0]['id']}", headers=admin_headers).json()
    assert questions["total"] == 3
    assert all(q["status"] == "pending_review" for q in questions["items"])
    assert all(q["provenance"] == "textbook" for q in questions["items"])
    # Extracted MCQs lack per-option explanations, so they cannot be published yet.
    mcq = next(q for q in questions["items"] if q["question_type"] == "mcq")
    assert any("explanation" in err.lower() for err in mcq["validation_errors"])

    # Nothing is visible to students until an administrator publishes it.
    assert client.get("/api/v1/lessons", headers={"Authorization": "Bearer invalid"}).status_code == 401


def test_duplicate_upload_rejected_with_conflict(client, admin_headers):
    pdf = make_pdf(sample_textbook_pages())
    first = client.post(
        "/api/v1/admin/textbooks",
        data={"title": "First Copy"},
        files=make_pdf_upload(pdf),
        headers=admin_headers,
    )
    assert first.status_code == 201
    second = client.post(
        "/api/v1/admin/textbooks",
        data={"title": "Second Copy"},
        files=make_pdf_upload(pdf),
        headers=admin_headers,
    )
    assert second.status_code == 409
    assert second.json()["details"]["textbook_id"] == first.json()["textbook"]["id"]


def test_reprocess_is_idempotent(client, admin_headers):
    pdf = make_pdf(sample_textbook_pages())
    response = client.post(
        "/api/v1/admin/textbooks",
        data={"title": "Reprocess Test"},
        files=make_pdf_upload(pdf),
        headers=admin_headers,
    )
    textbook_id = response.json()["textbook"]["id"]
    chapters_before = client.get(f"/api/v1/admin/chapters?textbook_id={textbook_id}", headers=admin_headers).json()
    reprocess = client.post(f"/api/v1/admin/textbooks/{textbook_id}/reprocess", headers=admin_headers)
    assert reprocess.status_code == 202, reprocess.text
    chapters_after = client.get(f"/api/v1/admin/chapters?textbook_id={textbook_id}", headers=admin_headers).json()
    assert len(chapters_after) == len(chapters_before)
    questions = client.get(f"/api/v1/admin/questions?textbook_id={textbook_id}&limit=50", headers=admin_headers).json()
    assert questions["total"] == 4  # 1 MCQ + 2 written per chapter, not duplicated
