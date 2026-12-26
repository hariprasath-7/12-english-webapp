"""Tests for Phase 1 Exam Practice: 5-Mark Paragraphs."""

from collections import Counter

from app.core.cache import cache_clear_prefix
from app.core.database import SessionLocal
from app.models.exam import ExamParagraph
from scripts.seed_pdf_paragraphs import PARAGRAPHS


def test_pdf_paragraphs_seed_integrity():
    assert len(PARAGRAPHS) == 9
    by_cat = Counter(p["category"] for p in PARAGRAPHS)
    assert by_cat == {"prose": 3, "poem": 3, "supplementary": 3}
    for p in PARAGRAPHS:
        assert len(p["bullets"]) >= 7
        for b in p["bullets"]:
            assert b["en"] and b["ta"] and b["blank_word"]
            assert len(set(o.lower() for o in b["blank_options"])) == 4
        if p["category"] == "supplementary":
            assert p.get("moral")


def test_exam_paragraphs_list_and_save_attempt(client, student_headers):
    cache_clear_prefix("exam:")
    with SessionLocal() as db:
        p = ExamParagraph(
            slug="test-castle",
            category="poem",
            question_no="Q.42 · Poem 1",
            order_index=1,
            title="The Castle",
            author="Edwin Muir",
            prompt="How safe was the castle?",
            bullets=[
                {
                    "en": "The soldiers were confident.",
                    "ta": "வீரர்கள் நம்பிக்கையுடன் இருந்தனர்.",
                    "keywords": ["confident"],
                    "blank_word": "confident",
                    "blank_options": ["confident", "sad", "tired", "weak"],
                }
            ],
            status="published",
        )
        db.add(p)
        db.commit()
        pid = str(p.id)

    resp = client.get("/api/v1/exam/paragraphs", headers=student_headers)
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["best_score"] is None

    save = client.post(
        "/api/v1/exam/attempts/batch",
        headers=student_headers,
        json={
            "attempts": [
                {
                    "item_kind": "paragraph",
                    "item_id": pid,
                    "activity_type": "self_check",
                    "score": 5,
                    "max_score": 5,
                    "is_correct": True,
                }
            ]
        },
    )
    assert save.status_code == 200
    assert save.json()["saved"] == 1

    after = client.get("/api/v1/exam/paragraphs", headers=student_headers).json()
    assert after[0]["best_score"] == 5
    assert "self_check" in after[0]["completed_steps"]
    cache_clear_prefix("exam:")
