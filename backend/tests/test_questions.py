"""Admin question CRUD, validation, review workflow and publishing tests."""

from tests.helpers import fill_payload, mcq_payload, seed_empty_chapter, written_payload


def _create(client, admin_headers, payload):
    return client.post("/api/v1/admin/questions", json=payload, headers=admin_headers)


def _action(client, admin_headers, question_id, action):
    return client.post(f"/api/v1/admin/questions/{question_id}/status", json={"action": action}, headers=admin_headers)


def _publish_chapter(client, admin_headers, chapter_id):
    response = client.patch(f"/api/v1/admin/chapters/{chapter_id}", json={"status": "published"}, headers=admin_headers)
    assert response.status_code == 200, response.text
    return response


def test_mcq_structure_enforced(client, admin_headers):
    ids = seed_empty_chapter()
    three_options = mcq_payload(ids["chapter_id"])
    three_options["options"] = three_options["options"][:3]
    assert _create(client, admin_headers, three_options).status_code == 422

    two_correct = mcq_payload(ids["chapter_id"])
    two_correct["options"][1]["is_correct"] = True
    assert _create(client, admin_headers, two_correct).status_code == 422

    zero_correct = mcq_payload(ids["chapter_id"])
    zero_correct["options"][0]["is_correct"] = False
    assert _create(client, admin_headers, zero_correct).status_code == 422


def test_mcq_cannot_be_approved_or_published_without_option_explanations(client, admin_headers):
    ids = seed_empty_chapter()
    payload = mcq_payload(ids["chapter_id"])
    payload["options"][2]["explanation_en"] = None
    payload["options"][3]["explanation_ta"] = None
    created = _create(client, admin_headers, payload)
    assert created.status_code == 201, created.text
    question = created.json()
    assert question["status"] == "pending_review"
    assert question["can_publish"] is False
    assert any("Option C" in e and "English" in e for e in question["validation_errors"])
    assert any("Option D" in e and "Tamil" in e for e in question["validation_errors"])

    approve = _action(client, admin_headers, question["id"], "approve")
    assert approve.status_code == 422
    errors = approve.json()["errors"]
    assert any("Option C" in e for e in errors)

    # Fix explanations via edit
    fixed_options = payload["options"]
    fixed_options[2]["explanation_en"] = "Angry means கோபம்."
    fixed_options[3]["explanation_ta"] = "Tired என்பது சோர்வு."
    updated = client.patch(
        f"/api/v1/admin/questions/{question['id']}", json={"options": fixed_options}, headers=admin_headers
    )
    assert updated.status_code == 200, updated.text
    remaining_errors = updated.json()["validation_errors"]
    assert remaining_errors and all("chapter" in e.lower() for e in remaining_errors)

    approve = _action(client, admin_headers, question["id"], "approve")
    assert approve.status_code == 200, approve.text
    assert approve.json()["status"] == "approved"
    # Chapter is still draft, so publishing must be blocked with a clear error.
    publish_blocked = _action(client, admin_headers, question["id"], "publish")
    assert publish_blocked.status_code == 422
    assert any("chapter" in e.lower() for e in publish_blocked.json()["errors"])

    _publish_chapter(client, admin_headers, ids["chapter_id"])
    publish = _action(client, admin_headers, question["id"], "publish")
    assert publish.status_code == 200, publish.text
    body = publish.json()
    assert body["status"] == "published"
    assert body["published_at"] is not None
    assert body["validation_errors"] == []


def test_publish_requires_approval(client, admin_headers):
    ids = seed_empty_chapter(status="published")
    created = _create(client, admin_headers, mcq_payload(ids["chapter_id"])).json()
    publish = _action(client, admin_headers, created["id"], "publish")
    assert publish.status_code == 409


def test_fill_blank_requires_answer_and_explanations(client, admin_headers):
    ids = seed_empty_chapter(status="published")
    missing = fill_payload(ids["chapter_id"], explanation_ta=None)
    created = _create(client, admin_headers, missing)
    assert created.status_code == 201
    q = created.json()
    assert any("Tamil explanation" in e for e in q["validation_errors"])
    assert _action(client, admin_headers, q["id"], "approve").status_code == 422

    fixed = client.patch(
        f"/api/v1/admin/questions/{q['id']}",
        json={"explanation_ta": "Happy என்பதன் எதிர்ச்சொல் sad.", "accepted_answers": ["sad", "unhappy", "gloomy"]},
        headers=admin_headers,
    )
    assert fixed.status_code == 200
    assert fixed.json()["accepted_answers"] == ["sad", "unhappy", "gloomy"]
    assert _action(client, admin_headers, q["id"], "approve").status_code == 200
    published = _action(client, admin_headers, q["id"], "publish")
    assert published.status_code == 200
    assert published.json()["status"] == "published"


def test_written_question_mark_categories_and_required_fields(client, admin_headers):
    ids = seed_empty_chapter(status="published")
    bad_marks = _create(client, admin_headers, written_payload(ids["chapter_id"], marks=3))
    assert bad_marks.status_code == 422
    bad_marks_5 = _create(client, admin_headers, written_payload(ids["chapter_id"], marks=5))
    assert bad_marks_5.status_code == 422

    no_keywords = written_payload(ids["chapter_id"], keywords=[], prompt="Explain the lesson briefly.")
    created = _create(client, admin_headers, no_keywords)
    assert created.status_code == 201
    assert any("keywords" in e.lower() for e in created.json()["validation_errors"])
    assert _action(client, admin_headers, created.json()["id"], "approve").status_code == 422

    four_mark = written_payload(ids["chapter_id"], marks=4, prompt="Describe the lesson in a paragraph.")
    created2 = _create(client, admin_headers, four_mark)
    assert created2.status_code == 201
    assert _action(client, admin_headers, created2.json()["id"], "approve").status_code == 200
    published = _action(client, admin_headers, created2.json()["id"], "publish")
    assert published.status_code == 200
    assert published.json()["status"] == "published"


def test_duplicate_question_detected(client, admin_headers):
    ids = seed_empty_chapter()
    first = _create(client, admin_headers, mcq_payload(ids["chapter_id"]))
    assert first.status_code == 201
    second = _create(client, admin_headers, mcq_payload(ids["chapter_id"]))
    assert second.status_code == 409


def test_student_visibility_follows_publish_state(client, admin_headers, student_headers):
    ids = seed_empty_chapter()
    chapter_id = ids["chapter_id"]
    # Create and approve three question types.
    q_mcq = _create(client, admin_headers, mcq_payload(chapter_id)).json()
    q_fill = _create(client, admin_headers, fill_payload(chapter_id)).json()
    q_written = _create(client, admin_headers, written_payload(chapter_id)).json()
    for q in (q_mcq, q_fill, q_written):
        assert _action(client, admin_headers, q["id"], "approve").status_code == 200

    # Chapter still draft -> nothing visible.
    assert client.get("/api/v1/lessons", headers=student_headers).json() == []
    assert client.get(f"/api/v1/study/{chapter_id}/questions", headers=student_headers).status_code == 404

    _publish_chapter(client, admin_headers, chapter_id)
    # Chapter published but questions approved, not published -> still no questions.
    detail = client.get(f"/api/v1/lessons/{chapter_id}", headers=student_headers).json()
    assert detail["question_counts"]["total"] == 0
    assert len(detail["content"]) >= 1
    assert client.get(f"/api/v1/study/{chapter_id}/questions", headers=student_headers).json() == []

    for q in (q_mcq, q_fill, q_written):
        assert _action(client, admin_headers, q["id"], "publish").status_code == 200

    lessons = client.get("/api/v1/lessons", headers=student_headers).json()
    assert len(lessons) == 1
    assert lessons[0]["question_counts"] == {"mcq": 1, "fill_blank": 1, "written": 1, "total": 3}
    study_questions = client.get(f"/api/v1/study/{chapter_id}/questions", headers=student_headers).json()
    assert len(study_questions) == 3
    assert all(q["progress_status"] is None for q in study_questions)

    # Unpublishing the chapter hides everything again.
    unpublish_chapter = client.patch(
        f"/api/v1/admin/chapters/{chapter_id}", json={"status": "draft"}, headers=admin_headers
    )
    assert unpublish_chapter.status_code == 200
    assert client.get("/api/v1/lessons", headers=student_headers).json() == []
    assert client.get(f"/api/v1/study/{chapter_id}/questions", headers=student_headers).status_code == 404


def test_editing_published_question_returns_it_to_review(client, admin_headers, student_headers):
    ids = seed_empty_chapter(status="published")
    created = _create(client, admin_headers, mcq_payload(ids["chapter_id"])).json()
    _action(client, admin_headers, created["id"], "approve")
    _action(client, admin_headers, created["id"], "publish")
    assert len(client.get(f"/api/v1/study/{ids['chapter_id']}/questions", headers=student_headers).json()) == 1

    edited = client.patch(
        f"/api/v1/admin/questions/{created['id']}",
        json={"prompt": "Which word means 'unhappy'?"},
        headers=admin_headers,
    )
    assert edited.status_code == 200
    assert edited.json()["status"] == "pending_review"
    assert client.get(f"/api/v1/study/{ids['chapter_id']}/questions", headers=student_headers).json() == []


def test_reject_and_resubmit_workflow(client, admin_headers):
    ids = seed_empty_chapter(status="published")
    created = _create(client, admin_headers, mcq_payload(ids["chapter_id"])).json()
    rejected = _action(client, admin_headers, created["id"], "reject")
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"
    resubmitted = _action(client, admin_headers, created["id"], "submit_review")
    assert resubmitted.status_code == 200
    assert resubmitted.json()["status"] == "pending_review"


def test_student_cannot_create_questions(client, student_headers):
    ids = seed_empty_chapter(status="published")
    response = _create(client, student_headers, mcq_payload(ids["chapter_id"]))
    assert response.status_code == 403
