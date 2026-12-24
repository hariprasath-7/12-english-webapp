"""Study Mode tests: MCQ, fill in the blanks, written, and progress semantics."""

from app.core.database import SessionLocal
from app.models.profile import Profile
from app.repositories import test_repo
from tests.conftest import STUDENT_EMAIL
from tests.helpers import seed_published_chapter, seed_second_published_chapter


def _student_id():
    with SessionLocal() as db:
        return db.query(Profile).filter(Profile.email == STUDENT_EMAIL).one().id


def test_study_questions_include_full_learning_content_without_marking_progress(client, student_headers):
    ids = seed_published_chapter()
    response = client.get(f"/api/v1/study/{ids['chapter_id']}/questions", headers=student_headers)
    assert response.status_code == 200
    questions = response.json()
    assert len(questions) == 3
    mcq = next(q for q in questions if q["question_type"] == "mcq")
    assert len(mcq["options"]) == 4
    assert all(o["explanation_en"] and o["explanation_ta"] for o in mcq["options"])
    assert sum(1 for o in mcq["options"] if o["is_correct"]) == 1
    fill = next(q for q in questions if q["question_type"] == "fill_blank")
    assert "mother" in fill["accepted_answers"]
    written = next(q for q in questions if q["question_type"] == "written")
    assert written["model_answer_en"] and written["keywords"] and written["expected_points"]
    # Simply opening/listing questions must not mark anything as learned.
    assert all(q["progress_status"] is None for q in questions)
    with SessionLocal() as db:
        assert test_repo.list_progress(db, _student_id()) == []
        assert test_repo.list_records(db, _student_id()) == []


def test_mcq_wrong_then_correct_updates_progress(client, student_headers):
    ids = seed_published_chapter()
    wrong = client.post(
        f"/api/v1/study/questions/{ids['mcq_id']}/mcq-response",
        json={"option_id": str(ids["mcq_wrong_option_id"])},
        headers=student_headers,
    )
    assert wrong.status_code == 200, wrong.text
    body = wrong.json()
    assert body["is_correct"] is False
    assert body["correct_option_label"] == "B"
    assert body["correct_option_id"] == str(ids["mcq_correct_option_id"])
    assert body["progress_status"] == "needs_practice"
    # Every one of the four options has its own English and Tamil explanation.
    assert len(body["options"]) == 4
    for opt in body["options"]:
        assert opt["explanation_en"] and opt["explanation_ta"]
    assert body["explanation_en"] and body["explanation_ta"]

    progress = client.get("/api/v1/progress", headers=student_headers).json()
    assert progress["questions_needing_practice"] == 1
    assert progress["questions_learned"] == 0
    assert progress["mcq_answered"] == 1
    assert progress["mcq_correct"] == 0
    assert progress["mcq_accuracy"] == 0.0

    right = client.post(
        f"/api/v1/study/questions/{ids['mcq_id']}/mcq-response",
        json={"option_id": str(ids["mcq_correct_option_id"])},
        headers=student_headers,
    ).json()
    assert right["is_correct"] is True
    assert right["progress_status"] == "learned"

    progress = client.get("/api/v1/progress", headers=student_headers).json()
    assert progress["questions_learned"] == 1
    assert progress["questions_needing_practice"] == 0
    assert progress["mcq_answered"] == 2
    assert progress["mcq_correct"] == 1
    assert progress["mcq_accuracy"] == 50.0
    assert progress["chapters_studied"] == 1


def test_mcq_rejects_option_from_another_question(client, student_headers):
    ids = seed_published_chapter()
    second = seed_second_published_chapter()
    response = client.post(
        f"/api/v1/study/questions/{ids['mcq_id']}/mcq-response",
        json={"option_id": str(second["correct_option_id"])},
        headers=student_headers,
    )
    assert response.status_code == 422


def test_fill_blank_accepts_alternatives_case_insensitively(client, student_headers):
    ids = seed_published_chapter()
    correct = client.post(
        f"/api/v1/study/questions/{ids['fill_id']}/fill-blank-response",
        json={"answer": "  Mother "},
        headers=student_headers,
    )
    assert correct.status_code == 200, correct.text
    body = correct.json()
    assert body["is_correct"] is True
    assert "mother" in body["expected_answers"]
    assert body["explanation_en"] and body["explanation_ta"]
    assert body["progress_status"] == "learned"

    alt = client.post(
        f"/api/v1/study/questions/{ids['fill_id']}/fill-blank-response",
        json={"answer": "Amma"},
        headers=student_headers,
    ).json()
    assert alt["is_correct"] is True

    wrong = client.post(
        f"/api/v1/study/questions/{ids['fill_id']}/fill-blank-response",
        json={"answer": "father"},
        headers=student_headers,
    ).json()
    assert wrong["is_correct"] is False
    assert wrong["progress_status"] == "needs_practice"


def test_written_reveal_does_not_mark_learned_but_self_assessment_does(client, student_headers):
    ids = seed_published_chapter()
    reveal = client.post(
        f"/api/v1/study/questions/{ids['written_id']}/written-response",
        json={},
        headers=student_headers,
    )
    assert reveal.status_code == 200, reveal.text
    body = reveal.json()
    assert body["recorded_result"] == "revealed"
    assert body["model_answer_en"]
    assert body["keywords"]
    assert body["expected_points"]
    assert body["progress_status"] == "learning"

    progress = client.get("/api/v1/progress", headers=student_headers).json()
    assert progress["questions_learned"] == 0
    assert progress["questions_needing_practice"] == 0

    got_it = client.post(
        f"/api/v1/study/questions/{ids['written_id']}/written-response",
        json={"self_assessment": "got_it"},
        headers=student_headers,
    ).json()
    assert got_it["recorded_result"] == "got_it"
    assert got_it["progress_status"] == "learned"
    progress = client.get("/api/v1/progress", headers=student_headers).json()
    assert progress["questions_learned"] == 1
    assert progress["written_self_assessment"] == {"got_it": 1, "need_practice": 0}

    need = client.post(
        f"/api/v1/study/questions/{ids['written_id']}/written-response",
        json={"self_assessment": "need_practice"},
        headers=student_headers,
    ).json()
    assert need["progress_status"] == "needs_practice"
    progress = client.get("/api/v1/progress", headers=student_headers).json()
    assert progress["questions_learned"] == 0
    assert progress["questions_needing_practice"] == 1
    assert progress["written_self_assessment"] == {"got_it": 1, "need_practice": 1}
    # Written self-assessment never affects objective accuracy.
    assert progress["mcq_answered"] == 0


def test_study_endpoints_hide_unpublished_questions(client, student_headers):
    ids = seed_published_chapter(question_status="published", status="draft")
    assert client.get(f"/api/v1/study/{ids['chapter_id']}/questions", headers=student_headers).status_code == 404
    response = client.post(
        f"/api/v1/study/questions/{ids['mcq_id']}/mcq-response",
        json={"option_id": str(ids["mcq_correct_option_id"])},
        headers=student_headers,
    )
    assert response.status_code == 404
