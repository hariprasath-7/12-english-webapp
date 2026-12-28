"""Tests for Drop 2: All 15 PDF One-Mark topics (pages 4-14)."""

from app.core.cache import cache_clear_prefix
from app.core.database import SessionLocal
from app.models.exam import OneMarkItem
from scripts.seed_pdf_one_marks import TOPICS_META, build_records


def test_pdf_one_marks_seed_integrity():
    records = build_records()
    topics = {r["topic"] for r in records}
    assert topics == set(TOPICS_META.keys())
    assert len(topics) == 15
    assert len(records) >= 480
    slugs = [r["slug"] for r in records]
    assert len(slugs) == len(set(slugs))
    for r in records:
        assert r["prompt"] and r["answer"]
        assert len(set(o.lower() for o in r["options"])) == 4
        assert r["answer"] in r["options"]


def test_one_marks_list_endpoint(client, student_headers):
    cache_clear_prefix("exam:")
    with SessionLocal() as db:
        db.add(
            OneMarkItem(
                slug="test-abbr-1",
                topic="abbreviation",
                order_index=1,
                prompt="CPU",
                answer="Central Processing Unit",
                group_label="Tech",
                hint="Brain of computer",
                options=[
                    "Central Processing Unit",
                    "Goods and Services Tax",
                    "Global Positioning System",
                    "Light Emitting Diode",
                ],
                status="published",
            )
        )
        db.commit()

    resp = client.get("/api/v1/exam/one-marks", headers=student_headers)
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["prompt"] == "CPU"
    assert items[0]["answer"] == "Central Processing Unit"
    cache_clear_prefix("exam:")
