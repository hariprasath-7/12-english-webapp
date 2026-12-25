"""Phase 2 tests: Unit Study/Test Mode, 5-pair instant Match, Type-the-Synonym, and Tamil examples."""

from tests.helpers import login_headers


def _seed_words(client, admin_headers, count=5):
    sample = [
        (
            "Vacation",
            "A period away from work",
            "விடுமுறை",
            ["Holiday", "Break"],
            "We went on vacation.",
            "நாங்கள் விடுமுறைக்குச் சென்றோம்.",
            "easy",
            1,
        ),
        (
            "Brave",
            "Not afraid of danger",
            "தைரியமான",
            ["Courageous", "Bold"],
            "The brave boy helped.",
            "தைரியமான சிறுவன் உதவினான்.",
            "easy",
            1,
        ),
        (
            "Scarce",
            "Very hard to find",
            "அரிதான",
            ["Rare"],
            "Water was scarce.",
            "தண்ணீர் அரிதாக இருந்தது.",
            "medium",
            1,
        ),
        (
            "Enormous",
            "Very large in size",
            "மிகப்பெரிய",
            ["Huge"],
            "An enormous tree stood there.",
            "அங்கே ஒரு மிகப்பெரிய மரம் இருந்தது.",
            "medium",
            2,
        ),
        (
            "Chatter",
            "High-pitched quick talking sound",
            "கிசுகிசு",
            ["babble", "chirp"],
            "We heard the chatter of birds.",
            "பறவைகளின் கீச்சொலியை நாங்கள் கேட்டோம்.",
            "easy",
            1,
        ),
    ]
    created = []
    for word, en, ta, syns, ex, ex_ta, diff, lesson_num in sample[:count]:
        r = client.post(
            "/api/v1/admin/vocabulary",
            json={
                "word": word,
                "meaning_en": en,
                "meaning_ta": ta,
                "synonyms": syns,
                "example_sentence": ex,
                "example_sentence_ta": ex_ta,
                "difficulty": diff,
                "lesson_number": lesson_num,
                "status": "published",
            },
            headers=admin_headers,
        )
        assert r.status_code == 201, r.text
        assert r.json()["example_sentence_ta"] == ex_ta
        created.append(r.json())
    return created


def test_synonyms_requires_four_published_words(client, admin_headers, student_headers):
    _seed_words(client, admin_headers, count=3)
    summary = client.get("/api/v1/practice/summary", headers=student_headers).json()
    assert summary["published_words_count"] == 3
    assert summary["can_practice_synonyms"] is False
    assert client.get("/api/v1/practice/synonyms/question?mode=choose", headers=student_headers).status_code == 422
    assert client.get("/api/v1/practice/synonyms/match", headers=student_headers).status_code == 422


def test_synonyms_choose_meaning_and_five_pair_match_flows(client, admin_headers, student_headers):
    words = _seed_words(client, admin_headers, count=5)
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
    assert res1["example_sentence_ta"]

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

    # Learn Words flashcards endpoint returns example_sentence_ta
    cards = client.get("/api/v1/practice/words?difficulty=easy", headers=student_headers)
    assert cards.status_code == 200
    assert len(cards.json()) == 3
    assert all(c["example_sentence_ta"] for c in cards.json())

    # Mode 3: Match Words returns 5 pairs when >= 5 words exist
    m = client.get("/api/v1/practice/synonyms/match", headers=student_headers).json()
    assert len(m["words"]) == 5
    assert len(m["synonyms"]) == 5

    # Single-pair instant check works for both right and wrong taps
    first = m["words"][0]
    ok_single = client.post(
        "/api/v1/practice/synonyms/match/check",
        json={"pairs": [{"word_id": first["id"], "synonym": by_id[first["id"]]["synonyms"][0]}]},
        headers=student_headers,
    ).json()
    assert ok_single["score"] == 1
    assert ok_single["results"][0]["example_sentence_ta"]

    bad_single = client.post(
        "/api/v1/practice/synonyms/match/check",
        json={"pairs": [{"word_id": first["id"], "synonym": "completely-wrong"}]},
        headers=student_headers,
    ).json()
    assert bad_single["score"] == 0
    assert bad_single["results"][0]["is_correct"] is False


def test_type_synonym_is_case_insensitive_accepts_any_synonym_and_returns_set(client, admin_headers):
    words = _seed_words(client, admin_headers, count=5)
    vac = words[0]
    word_id = vac["id"]
    student_hdrs = login_headers(client, "speller@example.com", "Speller")

    # Set of 5 returns 5 unique words with primary synonym hints
    word_set = client.get("/api/v1/practice/spelling/set?count=5", headers=student_hdrs)
    assert word_set.status_code == 200
    set_items = word_set.json()
    assert len(set_items) == 5
    assert len({item["word_id"] for item in set_items}) == 5
    vac_item = next(item for item in set_items if item["word_id"] == word_id)
    assert vac_item["question_word"] == "Vacation"
    assert vac_item["letter_count"] == len("Holiday")
    assert vac_item["first_letter"] == "H"

    # Lowercase primary synonym succeeds (case-insensitive)
    r_lower = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "  holiday  "},
        headers=student_hdrs,
    ).json()
    assert r_lower["is_correct"] is True
    assert r_lower["example_sentence_ta"] == "நாங்கள் விடுமுறைக்குச் சென்றோம்."

    # Alternate listed synonym in UPPERCASE also succeeds
    r_alt = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "BREAK"},
        headers=student_hdrs,
    ).json()
    assert r_alt["is_correct"] is True

    # Wrong synonym fails and does not leak answer
    r_wrong = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "danger"},
        headers=student_hdrs,
    ).json()
    assert r_wrong["is_correct"] is False
    assert r_wrong["expected_word"] is None

    # Reveal returns all accepted synonyms and Tamil example
    r_rev = client.post(
        "/api/v1/practice/spelling/check",
        json={"word_id": word_id, "answer": "danger", "reveal": True},
        headers=student_hdrs,
    ).json()
    assert r_rev["expected_word"] == "Vacation"
    assert r_rev["expected_synonym"] == "Holiday"
    assert r_rev["synonyms"] == ["Holiday", "Break"]
    assert r_rev["example_sentence_ta"] == "நாங்கள் விடுமுறைக்குச் சென்றோம்."

    # Retry wrong words returns Vacation
    retry = client.get("/api/v1/practice/spelling/next?only_wrong=true", headers=student_hdrs).json()
    assert retry["word_id"] == word_id

    # Admin student detail reflects attempts (2/3 = 66.7%)
    me = client.get("/api/v1/auth/me", headers=student_hdrs).json()
    detail = client.get(f"/api/v1/admin/students/{me['id']}", headers=admin_headers).json()
    assert detail["spelling_attempts"] == 3
    assert detail["spelling_accuracy_percent"] == 66.7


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
    assert all(r["lesson_number"] == 1 and r["example_sentence_ta"] for r in sbody["results"])


def test_batch_attempts_server_grades_and_updates_summary_lessons_and_admin(client, admin_headers):
    words = _seed_words(client, admin_headers, count=5)
    vac, brave, scarce = words[0], words[1], words[2]
    student_hdrs = login_headers(client, "batchkid@example.com", "Batch Kid")

    r = client.post(
        "/api/v1/practice/attempts/batch",
        json={
            "attempts": [
                {"word_id": vac["id"], "activity_type": "synonym_mcq", "submitted_answer": "holiday"},
                {"word_id": brave["id"], "activity_type": "meaning_mcq", "submitted_answer": "wrong"},
                {"word_id": scarce["id"], "activity_type": "synonym_match", "submitted_answer": "rare"},
                {"word_id": vac["id"], "activity_type": "spelling", "submitted_answer": "BREAK"},
                {"word_id": brave["id"], "activity_type": "spelling", "submitted_answer": "coward"},
                {"word_id": vac["id"], "activity_type": "flashcard_got_it", "submitted_answer": "got_it"},
            ]
        },
        headers=student_hdrs,
    )
    assert r.status_code == 200, r.text
    assert r.json()["saved"] == 6

    summary = client.get("/api/v1/practice/summary", headers=student_hdrs).json()
    assert summary["total_attempts"] == 5
    assert summary["total_correct"] == 3
    assert summary["total_wrong"] == 2
    assert summary["synonym_test_attempts"] == 2
    assert summary["synonym_test_correct"] == 1
    assert summary["synonym_test_wrong"] == 1
    assert summary["match_attempts"] == 1
    assert summary["match_correct"] == 1
    assert summary["match_wrong"] == 0
    assert summary["spelling_attempts"] == 2
    assert summary["spelling_correct"] == 1
    assert summary["spelling_wrong"] == 1

    lessons = client.get("/api/v1/practice/lessons", headers=student_hdrs).json()
    unit1 = next(u for u in lessons if u["lesson_number"] == 1)
    assert unit1["correct_count"] == 3
    assert unit1["wrong_count"] == 2
    assert unit1["learned_count"] == 1

    me = client.get("/api/v1/auth/me", headers=student_hdrs).json()
    detail = client.get(f"/api/v1/admin/students/{me['id']}", headers=admin_headers).json()
    assert detail["vocab_attempts"] == 5
    assert detail["vocab_correct"] == 3
    assert detail["vocab_wrong"] == 2
    assert detail["synonym_test_attempts"] == 2
    assert detail["match_attempts"] == 1
    assert detail["spelling_attempts"] == 2
