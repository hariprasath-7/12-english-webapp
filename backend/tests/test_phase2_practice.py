"""Phase 2 tests: Synonyms Practice (3 types) and Listen & Spell (case-sensitive)."""

from tests.helpers import login_headers


def _seed_words(client, admin_headers, count=4):
    sample = [
        ("Vacation", "A period away from work", "விடுமுறை", ["Holiday", "Break"], "We went on vacation.", "easy", 1),
        ("Brave", "Not afraid of danger", "தைரியமான", ["Courageous", "Bold"], "The brave boy helped.", "easy", 1),
        ("Scarce", "Very hard to find", "அரிதான", ["Rare"], "Water was scarce.", "medium", 1),
        ("Enormous", "Very large in size", "மிகப்பெரிய", ["Huge"], "An enormous tree stood there.", "medium", 2),
    ]
    created = []
    for word, en, ta, syns, ex, diff, lesson_num in sample[:count]:
        r = client.post(
            "/api/v1/admin/vocabulary",
            json={
                "word": word,
                "meaning_en": en,
                "meaning_ta": ta,
                "synonyms": syns,
                "example_sentence": ex,
                "difficulty": diff,
                "lesson_number": lesson_num,
                "status": "published",
            },
            headers=admin_headers,
        )
        assert r.status_code == 201, r.text
        created.append(r.json())
    return created


def test_synonyms_requires_four_published_words(client, admin_headers, student_headers):
    _seed_words(client, admin_headers, count=3)
    summary = client.get("/api/v1/practice/summary", headers=student_headers).json()
    assert summary["published_words_count"] == 3
    assert summary["can_practice_synonyms"] is False
    assert client.get("/api/v1/practice/synonyms/question?mode=choose", headers=student_headers).status_code == 422
    assert client.get("/api/v1/practice/synonyms/match", headers=student_headers).status_code == 422


def test_synonyms_choose_meaning_and_match_flows(client, admin_headers, student_headers):
    words = _seed_words(client, admin_headers, count=4)
    by_id = {w["id"]: w for w in words}

    # Mode 1: Listen & Choose Synonym
    q1 = client.get("/api/v1/practice/synonyms/question?mode=choose", headers=student_headers)
    assert q1.status_code == 200
    body1 = q1.json()
    assert len(body1["options"]) == 4
    assert "meaning_en" not in body1
    correct_syn = by_id[body1["word_id"]]["synonyms"][0]
    res1 = client.post(
        "/api/v1/practice/synonyms/check",
        json={"word_id": body1["word_id"], "mode": "choose", "selected_answer": correct_syn},
        headers=student_headers,
    ).json()
    assert res1["is_correct"] is True
    assert res1["meaning_ta"]

    # Mode 2: Listen & Identify Meaning
    q2 = client.get("/api/v1/practice/synonyms/question?mode=meaning", headers=student_headers)
    assert q2.status_code == 200
    body2 = q2.json()
    assert len(body2["options"]) == 4
    wrong_opt = next(o for o in body2["options"] if o != by_id[body2["word_id"]]["meaning_en"])
    res2 = client.post(
        "/api/v1/practice/synonyms/check",
        json={"word_id": body2["word_id"], "mode": "meaning", "selected_answer": wrong_opt},
        headers=student_headers,
    ).json()
    assert res2["is_correct"] is False
    assert res2["correct_answer"] == by_id[body2["word_id"]]["meaning_en"]
    assert res2["selected_option_note"] is not None

    # Learn Words flashcards endpoint
    cards = client.get("/api/v1/practice/words?difficulty=easy", headers=student_headers)
    assert cards.status_code == 200
    assert len(cards.json()) == 2

    # Mode 3: Listen & Match (4 pairs)
    m = client.get("/api/v1/practice/synonyms/match", headers=student_headers).json()
    assert len(m["words"]) == 4
    assert len(m["synonyms"]) == 4
    pairs = [{"word_id": w["id"], "synonym": by_id[w["id"]]["synonyms"][0]} for w in m["words"]]
    mres = client.post("/api/v1/practice/synonyms/match/check", json={"pairs": pairs}, headers=student_headers).json()
    assert mres["score"] == 4
    assert mres["total"] == 4


def test_spelling_is_strictly_case_sensitive_and_tracks_wrong_words(client, admin_headers):
    words = _seed_words(client, admin_headers, count=1)
    word_id = words[0]["id"]
    student_hdrs = login_headers(client, "speller@example.com", "Speller")

    nxt = client.get("/api/v1/practice/spelling/next", headers=student_hdrs).json()
    assert nxt["word_id"] == word_id
    assert nxt["letter_count"] == len("Vacation")
    assert nxt["first_letter"] == "V"
    assert nxt["masked_sentence"] == "We went on ______."

    # Lowercase fails (case mismatch hint, answer NOT leaked yet)
    r_lower = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "vacation"},
        headers=student_hdrs,
    ).json()
    assert r_lower["is_correct"] is False
    assert r_lower["case_mismatch_only"] is True
    assert r_lower["expected_word"] is None

    # UPPERCASE fails
    r_upper = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "VACATION"},
        headers=student_hdrs,
    ).json()
    assert r_upper["is_correct"] is False
    assert r_upper["case_mismatch_only"] is True

    # Misspelling fails
    r_typo = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "Vacaton"},
        headers=student_hdrs,
    ).json()
    assert r_typo["is_correct"] is False
    assert r_typo["case_mismatch_only"] is False

    # Reveal shows expected word and meanings
    r_rev = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "Vacaton", "reveal": True},
        headers=student_hdrs,
    ).json()
    assert r_rev["expected_word"] == "Vacation"
    assert r_rev["meaning_ta"] == "விடுமுறை"

    # Exact match (with outer whitespace trimmed) succeeds
    r_ok = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "  Vacation  "},
        headers=student_hdrs,
    ).json()
    assert r_ok["is_correct"] is True
    assert r_ok["expected_word"] == "Vacation"

    # Retry wrong words returns Vacation
    retry = client.get("/api/v1/practice/spelling/next?only_wrong=true", headers=student_hdrs).json()
    assert retry["word_id"] == word_id

    # Admin student detail reflects spelling accuracy (1/4 = 25.0%)
    me = client.get("/api/v1/auth/me", headers=student_hdrs).json()
    detail = client.get(f"/api/v1/admin/students/{me['id']}", headers=admin_headers).json()
    assert detail["spelling_attempts"] == 4
    assert detail["spelling_accuracy_percent"] == 25.0


def test_unit_lessons_flashcards_and_synonyms_test_mode(client, admin_headers, student_headers):
    words = _seed_words(client, admin_headers, count=4)
    by_id = {w["id"]: w for w in words}

    lessons = client.get("/api/v1/practice/lessons", headers=student_headers)
    assert lessons.status_code == 200
    data = lessons.json()
    assert len(data) == 2
    assert data[0]["lesson_number"] == 1
    assert data[0]["total_words"] == 3
    assert data[0]["learned_count"] == 0

    # Mark one flashcard Got It and one Need Practice
    w1, w2 = words[0]["id"], words[1]["id"]
    assert (
        client.post(
            "/api/v1/practice/flashcard", json={"word_id": w1, "status": "got_it"}, headers=student_headers
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/v1/practice/flashcard", json={"word_id": w2, "status": "need_practice"}, headers=student_headers
        ).status_code
        == 200
    )

    updated = client.get("/api/v1/practice/lessons", headers=student_headers).json()
    assert updated[0]["learned_count"] == 1
    assert updated[0]["need_practice_count"] == 1

    weak = client.get("/api/v1/practice/words?lesson_number=1&only_weak=true", headers=student_headers).json()
    assert len(weak) == 1
    assert weak[0]["word"] == "Brave"
    assert weak[0]["lesson_number"] == 1

    # Build a Unit 1 Test Mode session (3 words, answers hidden)
    built = client.post(
        "/api/v1/practice/synonyms/test",
        json={"lesson_number": 1, "count": 0},
        headers=student_headers,
    )
    assert built.status_code == 200
    test_body = built.json()
    assert len(test_body["questions"]) == 3
    assert all("meaning_en" not in q for q in test_body["questions"])
    assert all(q["lesson_number"] == 1 for q in test_body["questions"])

    # Answer 1 right, 2 wrong
    answers = []
    for i, q in enumerate(test_body["questions"]):
        w = by_id[q["word_id"]]
        if i == 0:
            pick = w["synonyms"][0] if q["mode"] == "choose" else w["meaning_en"]
        else:
            pick = "wrong-option"
        answers.append({"word_id": q["word_id"], "mode": q["mode"], "selected_answer": pick})

    sub = client.post(
        "/api/v1/practice/synonyms/test/submit",
        json={"answers": answers},
        headers=student_headers,
    )
    assert sub.status_code == 200
    sbody = sub.json()
    assert sbody["score"] == 1
    assert sbody["total"] == 3
    assert len(sbody["wrong_word_ids"]) == 2
    assert all(r["lesson_number"] == 1 and r["lesson_title"] == "Two Gentlemen of Verona" for r in sbody["results"])
