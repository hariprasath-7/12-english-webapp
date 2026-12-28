"""Tests for Drop 3: Prose 2-Marks (GET /api/v1/exam/prose-qa) and Grammar (GET /api/v1/exam/grammar)."""

from app.core.cache import cache_clear_prefix
from app.core.database import SessionLocal
from app.models.exam import GrammarItem, ProseQaItem
from scripts.seed_pdf_grammar import build_records as build_grammar_records
from scripts.seed_pdf_prose_qa import build_records as build_prose_records


def test_prose_and_grammar_seed_integrity():
    prose = build_prose_records()
    assert len(prose) == 94
    assert {r["unit_number"] for r in prose} == {1, 2, 3, 4, 5, 6}
    assert len({r["slug"] for r in prose}) == len(prose)
    for r in prose:
        assert len(set(r["options"])) == 4
        assert r["answer"] in r["options"]
        assert len(r["keywords"]) >= 1

    grammar = build_grammar_records()
    assert len(grammar) == 59
    assert {r["topic"] for r in grammar} == {"conditional", "voice_rule", "voice", "transform"}
    assert len({r["slug"] for r in grammar}) == len(grammar)
    for r in grammar:
        assert len(set(r["options"])) == 4
        assert r["answer"] in r["options"]


def test_list_prose_qa_and_grammar_endpoints(client, student_headers):
    cache_clear_prefix("exam:")
    with SessionLocal() as db:
        for rec in build_prose_records()[:4]:
            db.add(ProseQaItem(**rec))
        for rec in build_grammar_records()[:4]:
            db.add(GrammarItem(**rec))
        db.commit()

    resp_p = client.get("/api/v1/exam/prose-qa", headers=student_headers)
    assert resp_p.status_code == 200
    pdata = resp_p.json()
    assert len(pdata) == 4
    assert pdata[0]["unit_number"] == 1
    assert "keywords" in pdata[0]

    resp_g = client.get("/api/v1/exam/grammar", headers=student_headers)
    assert resp_g.status_code == 200
    gdata = resp_g.json()
    assert len(gdata) == 4
    assert gdata[0]["topic"] == "conditional"
    assert "rule_tip" in gdata[0]
    cache_clear_prefix("exam:")
