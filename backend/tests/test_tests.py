"""Test Mode: creation, answer-key protection, scoring, submission, results, immutability."""

from tests.helpers import seed_published_chapter, seed_second_published_chapter


def _start(client, headers, chapter_id, count=3, question_types=None):
    payload = {"chapter_id": str(chapter_id), "question_count": count}
    if question_types:
        payload["question_types"] = question_types
    response = client.post("/api/v1/tests", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def _by_type(session, qtype):
    return next(q for q in session["questions"] if q["question_type"] == qtype)


def _response_id(session, question_id):
    return next(q["response_id"] for q in session["questions"] if q["question_id"] == str(question_id))


def _save(client, headers, test_id, response_id, **body):
    return client.put(f"/api/v1/tests/{test_id}/responses/{response_id}", json=body, headers=headers)


def test_test_creation_hides_answer_keys(client, student_headers):
    ids = seed_published_chapter()
    session = _start(client, student_headers, ids["chapter_id"], 3)
    assert session["status"] == "in_progress"
    assert session["question_count"] == 3
    assert len(session["questions"]) == 3
    assert session["objective_score"] is None

    raw = client.post(
        "/api/v1/tests", json={"chapter_id": str(ids["chapter_id"]), "question_count": 3}, headers=student_headers
    ).text.lower()
    for forbidden in [
        "is_correct",
        "explanation",
        "model_answer",
        "accepted_answers",
        "expected_points",
        "keywords",
        "correct_option",
        "source_reference",
    ]:
        assert forbidden not in raw, f"Answer key leaked field: {forbidden}"

    mcq = _by_type(session, "mcq")
    assert set(mcq["options"][0].keys()) == {"id", "option_label", "text_en", "text_ta"}
    for q in session["questions"]:
        assert "question_snapshot" not in q
        assert "selected_option_id" in q

    # In-progress session and result are protected.
    get_resp = client.get(f"/api/v1/tests/{session['id']}", headers=student_headers)
    assert "explanation" not in get_resp.text.lower()
    assert client.get(f"/api/v1/tests/{session['id']}/result", headers=student_headers).status_code == 409


def test_full_test_flow_scores_objective_and_keeps_written_separate(client, student_headers):
    ids = seed_published_chapter()
    session = _start(client, student_headers, ids["chapter_id"], 3)
    test_id = session["id"]

    mcq = _by_type(session, "mcq")
    correct_option = next(o for o in mcq["options"] if o["option_label"] == "B")
    save_mcq = _save(client, student_headers, test_id, mcq["response_id"], selected_option_id=correct_option["id"])
    assert save_mcq.status_code == 200, save_mcq.text
    assert save_mcq.json()["answered"] is True
    assert "is_correct" not in save_mcq.text.lower()

    fill = _by_type(session, "fill_blank")
    save_fill = _save(client, student_headers, test_id, fill["response_id"], answer_text="amma")
    assert save_fill.status_code == 200
    assert save_fill.json()["answer_text"] == "amma"

    written = _by_type(session, "written")
    save_written = _save(
        client, student_headers, test_id, written["response_id"], answer_text="Reading helps us learn new words."
    )
    assert save_written.status_code == 200

    # Saved answers are reflected when resuming the in-progress test.
    resumed = client.get(f"/api/v1/tests/{test_id}", headers=student_headers).json()
    assert all(q["answered"] for q in resumed["questions"])
    assert next(q for q in resumed["questions"] if q["question_type"] == "mcq")["selected_option_label"] == "B"
    assert "explanation" not in client.get(f"/api/v1/tests/{test_id}", headers=student_headers).text.lower()

    submitted = client.post(f"/api/v1/tests/{test_id}/submit", headers=student_headers)
    assert submitted.status_code == 200, submitted.text
    result = submitted.json()
    assert result["status"] == "submitted"
    assert result["objective_score"] == 2
    assert result["max_objective_marks"] == 2
    assert result["objective_percentage"] == 100.0
    summary = result["summary"]
    assert summary["correct_count"] == 2
    assert summary["incorrect_count"] == 0
    assert summary["unanswered_count"] == 0
    assert summary["mcq_correct"] == 1 and summary["mcq_total"] == 1
    assert summary["fill_blank_correct"] == 1 and summary["fill_blank_total"] == 1
    assert summary["written_total"] == 1
    assert summary["written_got_it"] == 0
    assert summary["written_not_assessed"] == 1

    result_mcq = next(q for q in result["questions"] if q["question_type"] == "mcq")
    assert result_mcq["is_correct"] is True
    assert result_mcq["selected_option_label"] == "B"
    assert result_mcq["correct_option_label"] == "B"
    assert result_mcq["marks_awarded"] == 1
    assert len(result_mcq["options"]) == 4
    assert all(o["explanation_en"] and o["explanation_ta"] for o in result_mcq["options"])
    assert result_mcq["explanation_en"] and result_mcq["explanation_ta"]

    result_fill = next(q for q in result["questions"] if q["question_type"] == "fill_blank")
    assert result_fill["is_correct"] is True
    assert "mother" in result_fill["accepted_answers"]

    result_written = next(q for q in result["questions"] if q["question_type"] == "written")
    assert result_written["is_correct"] is None
    assert result_written["marks_awarded"] is None
    assert result_written["answer_text"] == "Reading helps us learn new words."
    assert result_written["model_answer_en"]
    assert result_written["keywords"] and result_written["expected_points"]
    assert result_written["explanation_ta"]

    # Self-assessment on the written answer is stored separately from objective marks.
    assess = client.put(
        f"/api/v1/tests/{test_id}/responses/{result_written['response_id']}/self-assessment",
        json={"self_assessment": "got_it"},
        headers=student_headers,
    )
    assert assess.status_code == 200, assess.text
    assert assess.json()["self_assessment"] == "got_it"

    result2 = client.get(f"/api/v1/tests/{test_id}/result", headers=student_headers).json()
    assert result2["objective_score"] == 2  # unchanged by self-assessment
    assert result2["summary"]["written_got_it"] == 1
    assert result2["summary"]["written_not_assessed"] == 0
    assert next(q for q in result2["questions"] if q["question_type"] == "written")["self_assessment"] == "got_it"

    # Only written questions can be self-assessed.
    bad = client.put(
        f"/api/v1/tests/{test_id}/responses/{result_mcq['response_id']}/self-assessment",
        json={"self_assessment": "got_it"},
        headers=student_headers,
    )
    assert bad.status_code == 422


def test_wrong_and_unanswered_scoring(client, student_headers):
    ids = seed_published_chapter()
    session = _start(client, student_headers, ids["chapter_id"], 3)
    test_id = session["id"]

    mcq = _by_type(session, "mcq")
    wrong_option = next(o for o in mcq["options"] if o["option_label"] == "A")
    _save(client, student_headers, test_id, mcq["response_id"], selected_option_id=wrong_option["id"])
    # Fill in the blanks is skipped entirely.
    written = _by_type(session, "written")
    _save(client, student_headers, test_id, written["response_id"], answer_text="My attempt")

    result = client.post(f"/api/v1/tests/{test_id}/submit", headers=student_headers).json()
    assert result["objective_score"] == 0
    assert result["max_objective_marks"] == 2
    assert result["objective_percentage"] == 0.0
    summary = result["summary"]
    assert summary["incorrect_count"] == 1
    assert summary["unanswered_count"] == 1
    assert summary["correct_count"] == 0
    assert summary["written_not_assessed"] == 1

    result_mcq = next(q for q in result["questions"] if q["question_type"] == "mcq")
    assert result_mcq["is_correct"] is False
    assert result_mcq["marks_awarded"] == 0
    assert result_mcq["selected_option_label"] == "A"
    assert result_mcq["correct_option_label"] == "B"

    result_fill = next(q for q in result["questions"] if q["question_type"] == "fill_blank")
    assert result_fill["is_correct"] is None
    assert result_fill["marks_awarded"] is None

    # A test with only written questions has no objective percentage.
    only_written = _start(client, student_headers, ids["chapter_id"], 1, question_types=["written"])
    written_resp = only_written["questions"][0]
    _save(client, student_headers, only_written["id"], written_resp["response_id"], answer_text="My answer")
    result_only = client.post(f"/api/v1/tests/{only_written['id']}/submit", headers=student_headers).json()
    assert result_only["max_objective_marks"] == 0
    assert result_only["objective_percentage"] is None
    assert result_only["summary"]["written_total"] == 1


def test_submitted_test_is_immutable(client, student_headers):
    ids = seed_published_chapter()
    session = _start(client, student_headers, ids["chapter_id"], 3)
    test_id = session["id"]
    mcq = _by_type(session, "mcq")
    result = client.post(f"/api/v1/tests/{test_id}/submit", headers=student_headers).json()
    assert result["status"] == "submitted"

    change = _save(client, student_headers, test_id, mcq["response_id"], selected_option_id=mcq["options"][1]["id"])
    assert change.status_code == 409

    resubmit = client.post(f"/api/v1/tests/{test_id}/submit", headers=student_headers)
    assert resubmit.status_code == 409

    self_assess = client.put(
        f"/api/v1/tests/{test_id}/responses/{_response_id(session, ids['written_id'])}/self-assessment",
        json={"self_assessment": "need_practice"},
        headers=student_headers,
    )
    assert self_assess.status_code == 200


def test_self_assessment_before_submission_rejected(client, student_headers):
    ids = seed_published_chapter()
    session = _start(client, student_headers, ids["chapter_id"], 3)
    written = _by_type(session, "written")
    response = client.put(
        f"/api/v1/tests/{session['id']}/responses/{written['response_id']}/self-assessment",
        json={"self_assessment": "got_it"},
        headers=student_headers,
    )
    assert response.status_code == 409


def test_snapshots_survive_question_edits(client, admin_headers, student_headers):
    ids = seed_published_chapter()
    session = _start(client, student_headers, ids["chapter_id"], 3)
    test_id = session["id"]
    mcq = _by_type(session, "mcq")
    correct_option = next(o for o in mcq["options"] if o["option_label"] == "B")
    _save(client, student_headers, test_id, mcq["response_id"], selected_option_id=correct_option["id"])
    original_prompt = mcq["prompt"]
    submitted = client.post(f"/api/v1/tests/{test_id}/submit", headers=student_headers)
    assert submitted.status_code == 200

    # Admin edits the published MCQ (it returns to review, but the submitted test must not change).
    edited = client.patch(
        f"/api/v1/admin/questions/{ids['mcq_id']}",
        json={
            "prompt": "Completely new prompt after the test?",
            "options": [
                {
                    "option_label": "A",
                    "text_en": "New A",
                    "explanation_en": "x",
                    "explanation_ta": "x",
                    "is_correct": True,
                },
                {
                    "option_label": "B",
                    "text_en": "New B",
                    "explanation_en": "x",
                    "explanation_ta": "x",
                    "is_correct": False,
                },
                {
                    "option_label": "C",
                    "text_en": "New C",
                    "explanation_en": "x",
                    "explanation_ta": "x",
                    "is_correct": False,
                },
                {
                    "option_label": "D",
                    "text_en": "New D",
                    "explanation_en": "x",
                    "explanation_ta": "x",
                    "is_correct": False,
                },
            ],
        },
        headers=admin_headers,
    )
    assert edited.status_code == 200, edited.text

    result = client.get(f"/api/v1/tests/{test_id}/result", headers=student_headers).json()
    result_mcq = next(q for q in result["questions"] if q["question_type"] == "mcq")
    assert result_mcq["prompt"] == original_prompt
    assert result_mcq["correct_option_label"] == "B"
    assert result_mcq["is_correct"] is True
    assert result["objective_score"] == 1


def test_answer_save_validation(client, student_headers):
    ids = seed_published_chapter()
    second = seed_second_published_chapter()
    session = _start(client, student_headers, ids["chapter_id"], 3)
    test_id = session["id"]
    mcq = _by_type(session, "mcq")
    fill = _by_type(session, "fill_blank")

    foreign = _save(
        client, student_headers, test_id, mcq["response_id"], selected_option_id=str(second["correct_option_id"])
    )
    assert foreign.status_code == 422
    wrong_kind = _save(
        client, student_headers, test_id, fill["response_id"], selected_option_id=str(second["correct_option_id"])
    )
    assert wrong_kind.status_code == 422
    mcq_text = _save(client, student_headers, test_id, mcq["response_id"], answer_text="B")
    assert mcq_text.status_code == 422


def test_mixed_scope_and_type_filter(client, student_headers):
    seed_published_chapter()
    seed_second_published_chapter()

    mcq_only = client.post(
        "/api/v1/tests",
        json={"question_count": 10, "question_types": ["mcq"]},
        headers=student_headers,
    )
    assert mcq_only.status_code == 201, mcq_only.text
    body = mcq_only.json()
    assert body["scope"] == "all"
    assert body["question_count"] == 2
    assert all(q["question_type"] == "mcq" for q in body["questions"])

    all_types = client.post("/api/v1/tests", json={"question_count": 50}, headers=student_headers).json()
    assert all_types["question_count"] == 4  # 2 MCQs + 1 fill + 1 written

    history = client.get("/api/v1/tests", headers=student_headers).json()
    assert len(history) == 2
    assert {h["status"] for h in history} == {"in_progress"}


def test_create_test_validations(client, admin_headers, student_headers):
    empty = client.post("/api/v1/tests", json={"question_count": 5}, headers=student_headers)
    assert empty.status_code == 422

    ids = seed_published_chapter(status="draft")
    draft = client.post(
        "/api/v1/tests", json={"chapter_id": str(ids["chapter_id"]), "question_count": 5}, headers=student_headers
    )
    assert draft.status_code == 404
