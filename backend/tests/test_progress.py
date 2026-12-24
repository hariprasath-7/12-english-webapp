"""Progress calculation tests including empty states."""

from tests.helpers import seed_published_chapter, seed_second_published_chapter


def test_empty_progress_state(client, student_headers):
    ids = seed_published_chapter()
    seed_second_published_chapter()
    progress = client.get("/api/v1/progress", headers=student_headers).json()
    assert progress["chapters_studied"] == 0
    assert progress["chapters_available"] == 2
    assert progress["questions_learned"] == 0
    assert progress["questions_needing_practice"] == 0
    assert progress["total_published_questions"] == 4
    assert progress["tests_completed"] == 0
    assert progress["tests_in_progress"] == 0
    assert progress["mcq_accuracy"] is None
    assert progress["best_score"] is None
    assert progress["average_score"] is None
    assert progress["recent_activity"] == []
    assert progress["recent_tests"] == []
    assert progress["written_self_assessment"] == {"got_it": 0, "need_practice": 0}
    assert len(progress["chapter_progress"]) == 2
    assert all(c["studied"] is False and c["learned"] == 0 for c in progress["chapter_progress"])
    _ = ids


def test_progress_after_study_and_test(client, student_headers):
    ids = seed_published_chapter()
    seed_second_published_chapter()

    # Study Mode: MCQ correct, fill wrong, written got_it.
    client.post(
        f"/api/v1/study/questions/{ids['mcq_id']}/mcq-response",
        json={"option_id": str(ids["mcq_correct_option_id"])},
        headers=student_headers,
    )
    client.post(
        f"/api/v1/study/questions/{ids['fill_id']}/fill-blank-response",
        json={"answer": "father"},
        headers=student_headers,
    )
    client.post(
        f"/api/v1/study/questions/{ids['written_id']}/written-response",
        json={"self_assessment": "got_it"},
        headers=student_headers,
    )

    # Test: all three questions, MCQ + fill correct, written self-assessed as need_practice.
    session = client.post(
        "/api/v1/tests", json={"chapter_id": str(ids["chapter_id"]), "question_count": 3}, headers=student_headers
    ).json()
    test_id = session["id"]
    for q in session["questions"]:
        rid = q["response_id"]
        if q["question_type"] == "mcq":
            correct = next(o for o in q["options"] if o["option_label"] == "B")
            client.put(
                f"/api/v1/tests/{test_id}/responses/{rid}",
                json={"selected_option_id": correct["id"]},
                headers=student_headers,
            )
        elif q["question_type"] == "fill_blank":
            client.put(
                f"/api/v1/tests/{test_id}/responses/{rid}", json={"answer_text": "mother"}, headers=student_headers
            )
        else:
            client.put(
                f"/api/v1/tests/{test_id}/responses/{rid}",
                json={"answer_text": "Reading helps."},
                headers=student_headers,
            )
    result = client.post(f"/api/v1/tests/{test_id}/submit", headers=student_headers).json()
    written_resp = next(q for q in result["questions"] if q["question_type"] == "written")
    client.put(
        f"/api/v1/tests/{test_id}/responses/{written_resp['response_id']}/self-assessment",
        json={"self_assessment": "need_practice"},
        headers=student_headers,
    )

    progress = client.get("/api/v1/progress", headers=student_headers).json()
    assert progress["chapters_available"] == 2
    assert progress["chapters_studied"] == 1
    assert progress["tests_completed"] == 1
    assert progress["tests_in_progress"] == 0
    # MCQ: one study answer + one test answer, both correct.
    assert progress["mcq_answered"] == 2
    assert progress["mcq_correct"] == 2
    assert progress["mcq_accuracy"] == 100.0
    # Fill: one study answer wrong + one test answer correct.
    assert progress["fill_blank_answered"] == 2
    assert progress["fill_blank_correct"] == 1
    assert progress["fill_blank_accuracy"] == 50.0
    # Written self-assessment (study got_it + test need_practice) is separate from objective score.
    assert progress["written_self_assessment"] == {"got_it": 1, "need_practice": 1}
    assert progress["best_score"] == 100.0
    assert progress["average_score"] == 100.0
    assert progress["questions_learned"] == 2  # MCQ + fill; written ended as needs_practice
    assert progress["questions_needing_practice"] == 1

    chapters = {c["chapter_number"]: c for c in progress["chapter_progress"]}
    assert chapters[1]["studied"] is True
    assert chapters[1]["total_questions"] == 3
    assert chapters[1]["learned"] == 2
    assert chapters[1]["needs_practice"] == 1
    assert chapters[1]["last_studied_at"] is not None
    assert chapters[2]["studied"] is False
    assert chapters[2]["total_questions"] == 1

    assert len(progress["recent_tests"]) == 1
    assert progress["recent_tests"][0]["id"] == test_id
    assert progress["recent_tests"][0]["written_need_practice"] == 1
    assert progress["recent_tests"][0]["objective_score"] == 2
    assert progress["recent_tests"][0]["max_objective_marks"] == 2

    activity_types = [a["activity_type"] for a in progress["recent_activity"]]
    assert "test_submitted" in activity_types
    assert "mcq_answer" in activity_types
    assert len(progress["recent_activity"]) <= 10
    assert progress["recent_activity"][0]["created_at"] is not None


def test_best_and_average_score_over_multiple_tests(client, student_headers):
    ids = seed_published_chapter()
    # Test 1: all correct -> 100%
    s1 = client.post(
        "/api/v1/tests", json={"chapter_id": str(ids["chapter_id"]), "question_count": 2}, headers=student_headers
    ).json()
    for q in s1["questions"]:
        if q["question_type"] == "mcq":
            opt = next(o for o in q["options"] if o["option_label"] == "B")
            client.put(
                f"/api/v1/tests/{s1['id']}/responses/{q['response_id']}",
                json={"selected_option_id": opt["id"]},
                headers=student_headers,
            )
        else:
            client.put(
                f"/api/v1/tests/{s1['id']}/responses/{q['response_id']}",
                json={"answer_text": "mother"},
                headers=student_headers,
            )
    client.post(f"/api/v1/tests/{s1['id']}/submit", headers=student_headers)

    # Test 2: answer both wrong -> 0% (only if both objective types are present)
    s2 = client.post(
        "/api/v1/tests", json={"chapter_id": str(ids["chapter_id"]), "question_count": 2}, headers=student_headers
    ).json()
    for q in s2["questions"]:
        if q["question_type"] == "mcq":
            opt = next(o for o in q["options"] if o["option_label"] == "A")
            client.put(
                f"/api/v1/tests/{s2['id']}/responses/{q['response_id']}",
                json={"selected_option_id": opt["id"]},
                headers=student_headers,
            )
        elif q["question_type"] == "fill_blank":
            client.put(
                f"/api/v1/tests/{s2['id']}/responses/{q['response_id']}",
                json={"answer_text": "wrong"},
                headers=student_headers,
            )
    client.post(f"/api/v1/tests/{s2['id']}/submit", headers=student_headers)

    progress = client.get("/api/v1/progress", headers=student_headers).json()
    scores = sorted(t["objective_score"] / t["max_objective_marks"] * 100 for t in progress["recent_tests"])
    assert progress["best_score"] == max(scores)
    assert progress["average_score"] == round(sum(scores) / len(scores), 1)
