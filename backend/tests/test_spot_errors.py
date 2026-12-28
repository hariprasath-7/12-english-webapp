"""Tests for Drop 4: Spot the Errors + Bonus Identify the Field (GET /api/v1/exam/spot-errors)."""

from app.core.cache import cache_clear_prefix
from app.core.database import SessionLocal
from app.models.exam import SpotErrorItem
from scripts.seed_pdf_spot_errors import build_records


def test_spot_errors_seed_integrity():
    records = build_records()
    assert len(records) == 146
    assert {r["category"] for r in records} == {
        "articles",
        "prepositions",
        "concord",
        "degrees",
        "plurals",
        "conjunctions",
        "field",
    }
    assert len({r["slug"] for r in records}) == len(records)
    for r in records:
        assert r["wrong_word"].lower() in r["incorrect_sentence"].lower()
        assert len({o.lower() for o in r["options"]}) == 4
        assert r["right_word"] in r["options"]


def test_spot_errors_endpoint(client, student_headers):
    cache_clear_prefix("exam:")
    with SessionLocal() as db:
        for rec in build_records()[:5]:
            db.add(SpotErrorItem(**rec))
        db.commit()

    resp = client.get("/api/v1/exam/spot-errors", headers=student_headers)
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 5
    assert data[0]["category"] == "articles"
    assert "wrong_word" in data[0]
    cache_clear_prefix("exam:")
