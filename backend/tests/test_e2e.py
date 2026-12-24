"""End-to-end API workflow using clearly labelled synthetic fixtures.

Admin login -> PDF upload -> processing -> chapter extraction -> question generation
-> admin review/edit -> publish -> student login -> Study Mode -> Test Mode
-> results -> progress.
"""

from tests.helpers import login_headers, make_pdf, make_pdf_upload, sample_textbook_pages


def _complete_extracted_question(client, admin_headers, question):
    """Fill in the fields that printed textbook extraction cannot provide."""
    qtype = question["question_type"]
    if qtype == "mcq":
        options = []
        for opt in question["options"]:
            options.append(
                {
                    "option_label": opt["option_label"],
                    "text_en": opt["text_en"],
                    "text_ta": None,
                    "explanation_en": f"Option {opt['option_label']} is {'correct' if opt['is_correct'] else 'incorrect'} for this synthetic fixture.",
                    "explanation_ta": "இது சோதனைக்கான விளக்கம்.",
                    "is_correct": opt["is_correct"],
                }
            )
        patch = {
            "options": options,
            "explanation_en": "The answer is given in the synthetic fixture text.",
            "explanation_ta": "விடை சோதனை உரையில் உள்ளது.",
        }
    elif qtype == "fill_blank":
        patch = {
            "explanation_en": "Answer from the synthetic fixture.",
            "explanation_ta": "சோதனை உரையிலிருந்து விடை.",
        }
    else:
        patch = {
            "model_answer_en": "This is a synthetic model answer for the fixture question.",
            "model_answer_ta": "இது சோதனைக்கான மாதிரி விடை.",
            "explanation_en": "A good answer should mention the key idea from the passage.",
            "explanation_ta": "நல்ல விடை பாடத்தின் முக்கிய கருத்தைக் கூற வேண்டும்.",
            "keywords": ["Meena", "reading" if "reading" in question["prompt"].lower() else "study"],
            "expected_points": ["Mention the key idea from the passage", "Write in simple sentences"],
        }
    response = client.patch(f"/api/v1/admin/questions/{question['id']}", json=patch, headers=admin_headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_complete_end_to_end_workflow_with_synthetic_fixture(client):
    admin = login_headers(client, "admin@example.com", "Admin Teacher")

    # 1. Admin uploads a synthetic PDF; processing extracts chapters, content and draft questions.
    pdf = make_pdf(sample_textbook_pages())
    upload = client.post(
        "/api/v1/admin/textbooks",
        data={"title": "Synthetic Fixture Textbook (NOT official content)"},
        files=make_pdf_upload(pdf),
        headers=admin,
    )
    assert upload.status_code == 201, upload.text
    uploaded = upload.json()
    textbook_id = uploaded["textbook"]["id"]
    # Processing runs as a background job after the upload returns; re-fetch its state.
    textbook_state = client.get(f"/api/v1/admin/textbooks/{textbook_id}", headers=admin).json()
    assert textbook_state["status"] == "processed"
    assert textbook_state["latest_job"]["status"] == "completed"

    chapters = client.get(f"/api/v1/admin/chapters?textbook_id={textbook_id}", headers=admin).json()
    assert len(chapters) == 2
    chapter = next(c for c in chapters if c["chapter_number"] == 1)
    chapter_id = chapter["id"]
    assert chapter["content_count"] >= 1
    # Extracted questions are pending review, never published automatically.
    assert chapter["question_counts"]["total"] == 3

    # 2. Admin requests AI question generation for the chapter (fixture provider = synthetic).
    generated = client.post(
        f"/api/v1/admin/chapters/{chapter_id}/generate-questions",
        json={"mcq_count": 2, "fill_blank_count": 1, "written_count": 1},
        headers=admin,
    )
    assert generated.status_code == 202, generated.text
    job_state = client.get(f"/api/v1/admin/jobs/{generated.json()['id']}", headers=admin).json()
    assert job_state["status"] == "completed"
    assert job_state["result_summary"]["created"] == 4

    # 3. Student cannot see anything yet: chapters and questions are unpublished.
    student = login_headers(client, "student@example.com", "Kavya")
    assert client.get("/api/v1/lessons", headers=student).json() == []

    # 4. Admin review: complete and approve every pending question in the chapter.
    bank = client.get(
        f"/api/v1/admin/questions?chapter_id={chapter_id}&status=pending_review&limit=50", headers=admin
    ).json()
    assert bank["total"] == 7  # 3 extracted from the PDF + 4 AI drafts
    assert any(q["provenance"] == "textbook" for q in bank["items"])
    assert any(q["provenance"] == "ai_generated" for q in bank["items"])

    # An incomplete extracted MCQ cannot be approved before explanations are added.
    extracted_mcq = next(q for q in bank["items"] if q["provenance"] == "textbook" and q["question_type"] == "mcq")
    blocked = client.post(
        f"/api/v1/admin/questions/{extracted_mcq['id']}/status", json={"action": "approve"}, headers=admin
    )
    assert blocked.status_code == 422

    for question in bank["items"]:
        if question["validation_errors"]:
            question = _complete_extracted_question(client, admin, question)
        approve = client.post(
            f"/api/v1/admin/questions/{question['id']}/status", json={"action": "approve"}, headers=admin
        )
        assert approve.status_code == 200, approve.text
        assert approve.json()["status"] == "approved"

    # 5. Publish the chapter and all approved questions.
    published_chapter = client.patch(
        f"/api/v1/admin/chapters/{chapter_id}", json={"status": "published"}, headers=admin
    )
    assert published_chapter.status_code == 200, published_chapter.text
    approved = client.get(
        f"/api/v1/admin/questions?chapter_id={chapter_id}&status=approved&limit=50", headers=admin
    ).json()
    assert approved["total"] == 7
    for question in approved["items"]:
        publish = client.post(
            f"/api/v1/admin/questions/{question['id']}/status", json={"action": "publish"}, headers=admin
        )
        assert publish.status_code == 200, publish.text
        assert publish.json()["status"] == "published"

    # Chapter 2 remains a draft and is not visible to students.
    lessons = client.get("/api/v1/lessons", headers=student).json()
    assert len(lessons) == 1
    assert lessons[0]["id"] == chapter_id
    assert lessons[0]["question_counts"]["total"] == 7

    detail = client.get(f"/api/v1/lessons/{chapter_id}", headers=student).json()
    assert detail["textbook_title"].startswith("Synthetic Fixture")
    assert len(detail["content"]) >= 1
    assert detail["content"][0]["content_en"]

    # 6. Study Mode: MCQ with per-option explanations, fill in the blanks, written.
    study_questions = client.get(f"/api/v1/study/{chapter_id}/questions", headers=student).json()
    assert len(study_questions) == 7
    mcqs = [q for q in study_questions if q["question_type"] == "mcq"]
    fills = [q for q in study_questions if q["question_type"] == "fill_blank"]
    written = [q for q in study_questions if q["question_type"] == "written"]
    assert len(mcqs) == 3 and len(fills) == 1 and len(written) == 3

    for q in mcqs:
        correct = next(o for o in q["options"] if o["is_correct"])
        response = client.post(
            f"/api/v1/study/questions/{q['id']}/mcq-response",
            json={"option_id": correct["id"]},
            headers=student,
        )
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["is_correct"] is True
        assert len(body["options"]) == 4
        assert all(o["explanation_en"] and o["explanation_ta"] for o in body["options"])

    fill = fills[0]
    assert fill["accepted_answers"]
    fill_resp = client.post(
        f"/api/v1/study/questions/{fill['id']}/fill-blank-response",
        json={"answer": fill["accepted_answers"][0]},
        headers=student,
    )
    assert fill_resp.status_code == 200 and fill_resp.json()["is_correct"] is True

    for q in written[:1]:
        reveal = client.post(f"/api/v1/study/questions/{q['id']}/written-response", json={}, headers=student)
        assert reveal.status_code == 200
        assert reveal.json()["recorded_result"] == "revealed"
        assert reveal.json()["model_answer_en"]
        assess = client.post(
            f"/api/v1/study/questions/{q['id']}/written-response",
            json={"self_assessment": "got_it"},
            headers=student,
        )
        assert assess.status_code == 200 and assess.json()["progress_status"] == "learned"

    # 7. Test Mode: create, answer, submit, results.
    test = client.post("/api/v1/tests", json={"chapter_id": chapter_id, "question_count": 7}, headers=student)
    assert test.status_code == 201, test.text
    session = test.json()
    assert session["question_count"] == 7
    assert "is_correct" not in test.text.lower()
    test_id = session["id"]

    for q in session["questions"]:
        rid = q["response_id"]
        if q["question_type"] == "mcq":
            source = next(s for s in study_questions if s["id"] == q["question_id"])
            correct = next(o for o in source["options"] if o["is_correct"])
            to_save = {"selected_option_id": correct["id"]}
        elif q["question_type"] == "fill_blank":
            source = next(s for s in study_questions if s["id"] == q["question_id"])
            to_save = {"answer_text": source["accepted_answers"][0]}
        else:
            to_save = {"answer_text": "My written attempt for the test."}
        saved = client.put(f"/api/v1/tests/{test_id}/responses/{rid}", json=to_save, headers=student)
        assert saved.status_code == 200, saved.text

    submitted = client.post(f"/api/v1/tests/{test_id}/submit", headers=student)
    assert submitted.status_code == 200, submitted.text
    result = submitted.json()
    # Objective questions: 3 MCQs (1 mark each) + 1 fill blank (1 mark) = 4 marks.
    assert result["max_objective_marks"] == 4
    assert result["objective_score"] == 4
    assert result["objective_percentage"] == 100.0
    assert result["summary"]["written_total"] == 3
    assert result["summary"]["written_not_assessed"] == 3
    for q in result["questions"]:
        if q["question_type"] == "mcq":
            assert len(q["options"]) == 4
            assert all(o["explanation_en"] and o["explanation_ta"] for o in q["options"])
        if q["question_type"] == "written":
            assert q["is_correct"] is None
            assert q["marks_awarded"] is None
            assert q["model_answer_en"]

    written_results = [q for q in result["questions"] if q["question_type"] == "written"]
    self_assess = client.put(
        f"/api/v1/tests/{test_id}/responses/{written_results[0]['response_id']}/self-assessment",
        json={"self_assessment": "need_practice"},
        headers=student,
    )
    assert self_assess.status_code == 200

    # 8. Progress reflects study + test activity with written self-assessment kept separate.
    progress = client.get("/api/v1/progress", headers=student).json()
    assert progress["chapters_available"] == 1
    assert progress["chapters_studied"] == 1
    assert progress["tests_completed"] == 1
    assert progress["best_score"] == 100.0
    assert progress["mcq_answered"] == 6  # 3 study + 3 test, all correct
    assert progress["mcq_accuracy"] == 100.0
    assert progress["fill_blank_answered"] == 2
    assert progress["fill_blank_accuracy"] == 100.0
    assert progress["written_self_assessment"]["got_it"] == 1
    assert progress["written_self_assessment"]["need_practice"] == 1
    assert progress["questions_learned"] >= 4
    assert progress["recent_tests"][0]["id"] == test_id
    assert any(a["activity_type"] == "test_submitted" for a in progress["recent_activity"])

    # 9. Admin dashboard shows the full state.
    dashboard = client.get("/api/v1/admin/dashboard", headers=admin).json()
    assert dashboard["textbooks_total"] == 1
    assert dashboard["chapters_total"] == 2
    assert dashboard["chapters_published"] == 1
    assert dashboard["questions_published"] == 7
    assert dashboard["questions_pending_review"] == 1  # chapter 2's extracted draft MCQ
