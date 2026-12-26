"""Tests for Antonyms (Opposites) API endpoints and PDF seed integrity."""

from collections import Counter

from app.core.cache import cache_clear_prefix
from app.core.database import SessionLocal
from app.models.antonym import AntonymWord
from scripts.seed_pdf_antonyms import ANTONYMS


def test_pdf_antonyms_seed_integrity():
    assert len(ANTONYMS) == 60
    words = [row[0].strip().lower() for row in ANTONYMS]
    assert len(words) == len(set(words)), "Duplicate words found in ANTONYMS seed"
    by_set = Counter((i // 5) + 1 for i in range(len(ANTONYMS)))
    assert len(by_set) == 12
    assert all(count == 5 for count in by_set.values())


def test_antonyms_sets_words_and_batch_attempts(client, student_headers):
    cache_clear_prefix("antonyms:")
    with SessionLocal() as db_session:
        w1 = AntonymWord(
            word="Tiny",
            antonyms=["large"],
            antonym_display="large",
            meaning_en="Very small",
            meaning_ta="மிகச் சிறிய",
            antonym_meaning_en="Very big",
            antonym_meaning_ta="பெரிய",
            example_sentence="A tiny ant climbed a large tree.",
            example_sentence_ta="மிகச் சிறிய எறும்பு பெரிய மரத்தில் ஏறியது.",
            set_number=1,
            order_index=0,
            status="published",
        )
        w2 = AntonymWord(
            word="Disapprove",
            antonyms=["approve"],
            antonym_display="approve",
            meaning_en="Say no",
            meaning_ta="ஏற்க மறுத்தல்",
            antonym_meaning_en="Say yes",
            antonym_meaning_ta="அங்கீகரித்தல்",
            prefix_tip="dis + approve = disapprove",
            set_number=1,
            order_index=1,
            lesson_number=1,
            status="published",
        )
        db_session.add_all([w1, w2])
        db_session.commit()
        w1_id, w2_id = str(w1.id), str(w2.id)

    sets_resp = client.get("/api/v1/antonyms/sets", headers=student_headers)
    assert sets_resp.status_code == 200
    sets = sets_resp.json()
    assert len(sets) == 1
    assert sets[0]["total_words"] == 2
    assert sets[0]["learned_count"] == 0

    words_resp = client.get("/api/v1/antonyms/words", headers=student_headers)
    assert words_resp.status_code == 200
    words = words_resp.json()
    assert len(words) == 2
    assert any(w["prefix_tip"] == "dis + approve = disapprove" for w in words)

    batch_resp = client.post(
        "/api/v1/antonyms/attempts/batch",
        headers=student_headers,
        json={
            "attempts": [
                {"antonym_id": w1_id, "activity_type": "flashcard_got_it", "submitted_answer": "got_it"},
                {"antonym_id": w1_id, "activity_type": "antonym_mcq", "submitted_answer": "large"},
                {"antonym_id": w2_id, "activity_type": "antonym_match", "submitted_answer": "wrong"},
            ]
        },
    )
    assert batch_resp.status_code == 200
    assert batch_resp.json()["saved"] == 3

    sets_after = client.get("/api/v1/antonyms/sets", headers=student_headers).json()
    assert sets_after[0]["learned_count"] == 1
    assert sets_after[0]["correct_count"] == 1
    assert sets_after[0]["wrong_count"] == 1
    cache_clear_prefix("antonyms:")
