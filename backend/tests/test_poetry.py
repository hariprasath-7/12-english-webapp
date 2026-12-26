"""Tests for Phase 1 Poetry: Q.21-26 Stanza Q&A, Figures of Speech, Q.31-33 ERC."""

from collections import Counter

from app.core.cache import cache_clear_prefix
from app.core.database import SessionLocal
from app.models.exam import PoetryItem
from scripts.seed_pdf_poetry import build_records


def test_pdf_poetry_seed_integrity():
    records = build_records()
    assert len(records) == 93
    by_type = Counter(r["item_type"] for r in records)
    assert by_type == {"qa": 65, "figure": 22, "erc": 6}
    slugs = [r["slug"] for r in records]
    assert len(slugs) == len(set(slugs))
    for r in records:
        assert r["poem_number"] in {1, 2, 3, 4, 5, 6}
        assert r["prompt_line"] and r["question"] and r["answer"] and r["answer_ta"]
        assert len(set(o.lower() for o in r["options"])) == 4
        assert r["answer"] in r["options"]
        if r["item_type"] == "qa":
            assert r["keywords"]
            assert r["answer_chunks"]
        if r["item_type"] == "figure":
            assert r["clue_tip"] and r["clue_tip_ta"]
        if r["item_type"] == "erc":
            assert len(r["keywords"]) >= 5


def test_poetry_list_and_attempt_tracking(client, student_headers):
    cache_clear_prefix("exam:")
    with SessionLocal() as db:
        item = PoetryItem(
            slug="test-p1-qa-1",
            poem_number=1,
            poem_title="The Castle",
            poet="Edwin Muir",
            item_type="qa",
            order_index=1,
            stanza_label="a",
            prompt_line="All through the summer at ease we lay",
            question="Who does 'we' refer to?",
            answer="'We' refers to soldiers.",
            answer_ta="'We' என்பது வீரர்களைக் குறிக்கிறது.",
            keywords=["soldiers"],
            options=[
                "'We' refers to soldiers.",
                "'We' refers to farmers.",
                "'We' refers to mowers.",
                "'We' refers to enemies.",
            ],
            answer_chunks=["'We' refers to", "soldiers."],
            status="published",
        )
        db.add(item)
        db.commit()
        pid = str(item.id)

    resp = client.get("/api/v1/exam/poetry", headers=student_headers)
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["completed_steps"] == []
    assert items[0]["correct_count"] == 0
    assert items[0]["wrong_count"] == 0

    save = client.post(
        "/api/v1/exam/attempts/batch",
        headers=student_headers,
        json={
            "attempts": [
                {
                    "item_kind": "poetry_qa",
                    "item_id": pid,
                    "activity_type": "mcq",
                    "is_correct": False,
                },
                {
                    "item_kind": "poetry_qa",
                    "item_id": pid,
                    "activity_type": "mcq",
                    "is_correct": True,
                },
            ]
        },
    )
    assert save.status_code == 200
    assert save.json()["saved"] == 2

    after = client.get("/api/v1/exam/poetry", headers=student_headers).json()
    assert "mcq" in after[0]["completed_steps"]
    assert after[0]["correct_count"] == 1
    assert after[0]["wrong_count"] == 1
    cache_clear_prefix("exam:")
