"""AI response validation, generation and job tests."""

import os

import pytest
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.core.database import SessionLocal
from app.models.job import JobStatus
from app.repositories import chapter_repo, question_repo
from app.services.ai.generator import generate_for_chapter
from app.services.ai.provider import (
    FixtureAIProvider,
    ProviderNotConfigured,
    build_user_prompt,
    get_provider,
)
from app.services.ai.schemas import GeneratedQuestion, validate_source
from app.services.jobs.service import create_job, run_job_once
from tests.helpers import (
    fill_payload,
    mcq_payload,
    seed_empty_chapter,
    written_payload,
)

VALID_MCQ = {
    "question_type": "mcq",
    "prompt": "What does Meena love to do?",
    "marks": 1,
    "difficulty": "easy",
    "explanation_en": "The story says she loves to read books.",
    "explanation_ta": "கதையில் அவள் புத்தகங்களை விரும்பி படிப்பதாக உள்ளது.",
    "options": [
        {
            "option_label": "A",
            "text_en": "Read books",
            "explanation_en": "Correct.",
            "explanation_ta": "சரி.",
            "is_correct": True,
        },
        {
            "option_label": "B",
            "text_en": "Sing",
            "explanation_en": "Wrong.",
            "explanation_ta": "தவறு.",
            "is_correct": False,
        },
        {
            "option_label": "C",
            "text_en": "Dance",
            "explanation_en": "Wrong.",
            "explanation_ta": "தவறு.",
            "is_correct": False,
        },
        {
            "option_label": "D",
            "text_en": "Swim",
            "explanation_en": "Wrong.",
            "explanation_ta": "தவறு.",
            "is_correct": False,
        },
    ],
    "source_page": 2,
    "source_reference": "Textbook page 2",
}

VALID_FILL = {
    "question_type": "fill_blank",
    "prompt": "Meena studies with her ______.",
    "marks": 1,
    "difficulty": "easy",
    "explanation_en": "The story says her mother studies with her.",
    "explanation_ta": "அவள் அம்மாவுடன் படிக்கிறாள்.",
    "model_answer_en": "mother",
    "accepted_answers": ["mother", "mom"],
    "source_page": 2,
    "source_reference": "Textbook page 2",
}

VALID_WRITTEN = {
    "question_type": "written",
    "prompt": "How does reading help Meena?",
    "marks": 4,
    "difficulty": "medium",
    "explanation_en": "Reading helps her understand the world.",
    "explanation_ta": "படிப்பு உலகைப் புரிந்துகொள்ள உதவுகிறது.",
    "model_answer_en": "Reading helps Meena understand the world better and learn new words.",
    "keywords": ["reading", "understand"],
    "expected_points": ["Understands the world", "Learns new words"],
    "source_page": 3,
    "source_reference": "Textbook page 3",
}


def test_valid_generated_questions_pass_validation():
    mcq = GeneratedQuestion.model_validate(VALID_MCQ)
    assert mcq.marks == 1
    assert sum(1 for o in mcq.options if o.is_correct) == 1
    fill = GeneratedQuestion.model_validate(VALID_FILL)
    assert fill.accepted_answers[0] == "mother"
    written = GeneratedQuestion.model_validate(VALID_WRITTEN)
    assert written.marks == 4


@pytest.mark.parametrize(
    "mutate",
    [
        lambda d: d["options"].pop(),  # only 3 options
        lambda d: d["options"][1].update(is_correct=True),  # two correct
        lambda d: d["options"][0].update(explanation_en=""),  # missing English explanation
        lambda d: d["options"][2].update(explanation_ta=""),  # missing Tamil explanation
        lambda d: d.pop("explanation_ta"),  # missing question Tamil explanation
    ],
)
def test_invalid_mcq_rejected(mutate):
    import copy

    item = copy.deepcopy(VALID_MCQ)
    mutate(item)
    with pytest.raises(ValidationError):
        GeneratedQuestion.model_validate(item)


def test_invalid_fill_blank_and_written_rejected():
    import copy

    no_answer = copy.deepcopy(VALID_FILL)
    no_answer["model_answer_en"] = ""
    with pytest.raises(ValidationError):
        GeneratedQuestion.model_validate(no_answer)

    wrong_marks = copy.deepcopy(VALID_WRITTEN)
    wrong_marks["marks"] = 3
    with pytest.raises(ValidationError):
        GeneratedQuestion.model_validate(wrong_marks)

    no_keywords = copy.deepcopy(VALID_WRITTEN)
    no_keywords["keywords"] = []
    with pytest.raises(ValidationError):
        GeneratedQuestion.model_validate(no_keywords)

    no_model = copy.deepcopy(VALID_WRITTEN)
    no_model["model_answer_en"] = None
    with pytest.raises(ValidationError):
        GeneratedQuestion.model_validate(no_model)


def test_source_validation_rejects_pages_outside_chapter():
    item = GeneratedQuestion.model_validate(VALID_MCQ)
    assert validate_source(item, 1, 5) is None
    assert validate_source(item, 3, 8) is not None
    no_page = GeneratedQuestion.model_validate({**VALID_MCQ, "source_page": None})
    assert validate_source(no_page, 1, 5) is not None
    assert validate_source(no_page, None, None) is None


class StubProvider:
    name = "stub"

    def __init__(self, items):
        self.items = items

    def generate_questions(self, **kwargs):
        return {"questions": self.items}


def test_generator_creates_pending_review_and_dedupes():
    ids = seed_empty_chapter()
    db = SessionLocal()
    try:
        chapter = chapter_repo.get_with_content(db, ids["chapter_id"])
        items = [VALID_MCQ, VALID_FILL, VALID_WRITTEN]
        summary = generate_for_chapter(
            db, chapter, provider=StubProvider(items), mcq_count=1, fill_blank_count=1, written_count=1
        )
        assert summary["created"] == 3
        assert summary["invalid_items"] == 0
        questions, total = question_repo.search(db, chapter_id=chapter.id, limit=50)
        assert total == 3
        assert all(q.status == "pending_review" for q in questions)
        assert all(q.provenance == "ai_generated" for q in questions)
        fill = next(q for q in questions if q.question_type == "fill_blank")
        assert {a.answer_text for a in fill.answers} == {"mother", "mom"}
        written = next(q for q in questions if q.question_type == "written")
        assert written.answers[0].answer_type == "model"

        # Running again must skip duplicates.
        summary2 = generate_for_chapter(
            db, chapter, provider=StubProvider(items), mcq_count=1, fill_blank_count=1, written_count=1
        )
        assert summary2["created"] == 0
        assert summary2["skipped_duplicates"] == 3
        _, total_after = question_repo.search(db, chapter_id=chapter.id, limit=50)
        assert total_after == 3
    finally:
        db.close()


def test_generator_skips_invalid_and_unsourced_items():
    ids = seed_empty_chapter()
    db = SessionLocal()
    try:
        chapter = chapter_repo.get_with_content(db, ids["chapter_id"])
        bad_mcq = {**VALID_MCQ, "options": VALID_MCQ["options"][:2]}
        bad_source = {**VALID_MCQ, "prompt": "Different prompt here?", "source_page": 99}
        summary = generate_for_chapter(
            db,
            chapter,
            provider=StubProvider([VALID_MCQ, bad_mcq, bad_source]),
            mcq_count=3,
            fill_blank_count=0,
            written_count=0,
        )
        assert summary["created"] == 1
        assert summary["invalid_items"] == 2
        assert len(summary["errors"]) == 2
        _, total = question_repo.search(db, chapter_id=chapter.id, limit=10)
        assert total == 1
    finally:
        db.close()


def test_get_provider_configuration_errors():
    with pytest.raises(ProviderNotConfigured):
        get_provider(Settings(ai_provider="none"))
    with pytest.raises(ProviderNotConfigured):
        get_provider(Settings(ai_provider="unknown"))
    openai = get_provider(Settings(ai_provider="openai", ai_api_key=None))
    with pytest.raises(ProviderNotConfigured):
        openai.generate_questions(
            chapter_title="T",
            chapter_text="text",
            start_page=1,
            end_page=1,
            mcq_count=1,
            fill_blank_count=0,
            written_count=0,
        )
    assert isinstance(get_provider(Settings(ai_provider="fixture")), FixtureAIProvider)


def test_fixture_provider_output_is_labelled_synthetic_and_valid():
    provider = FixtureAIProvider()
    raw = provider.generate_questions(
        chapter_title="Demo Chapter",
        chapter_text="[PAGE 1]\nDemo content",
        start_page=1,
        end_page=2,
        mcq_count=1,
        fill_blank_count=1,
        written_count=1,
    )
    assert len(raw["questions"]) == 3
    assert "Synthetic" in raw["questions"][0]["prompt"]
    for item in raw["questions"]:
        GeneratedQuestion.model_validate(item)


def test_prompt_includes_page_markers_and_counts():
    prompt = build_user_prompt(
        chapter_title="Demo",
        chapter_text="[PAGE 4]\nSome text",
        start_page=4,
        end_page=4,
        mcq_count=2,
        fill_blank_count=1,
        written_count=1,
        instructions="focus on vocabulary",
    )
    assert "2 MCQ" in prompt and "1 fill-in-the-blank" in prompt and "1 written" in prompt
    assert "[PAGE 4]" in prompt and "focus on vocabulary" in prompt


def test_generate_job_fails_cleanly_when_ai_not_configured():
    ids = seed_empty_chapter()
    db = SessionLocal()
    try:
        job = create_job(
            db,
            job_type="generate_questions",
            chapter_id=ids["chapter_id"],
            textbook_id=ids["textbook_id"],
            payload={"mcq_count": 2, "fill_blank_count": 0, "written_count": 0},
        )
    finally:
        db.close()
    no_ai = Settings(
        ai_provider="none",
        database_url=os.environ["DATABASE_URL"],
        auth_dev_mode=True,
        admin_emails="admin@example.com",
        storage_backend="local",
        local_storage_dir=os.environ["LOCAL_STORAGE_DIR"],
        job_max_attempts=2,
    )
    status = run_job_once(job.id, no_ai)
    assert status == JobStatus.FAILED
    db = SessionLocal()
    try:
        from app.repositories import job_repo

        reloaded = job_repo.get(db, job.id)
        assert reloaded.status == "failed"
        assert "not configured" in (reloaded.error_message or "").lower()
        assert reloaded.attempts == 1  # non-retryable configuration errors are not retried
    finally:
        db.close()


def test_generate_questions_api_with_fixture_provider(client, admin_headers):
    ids = seed_empty_chapter()
    response = client.post(
        f"/api/v1/admin/chapters/{ids['chapter_id']}/generate-questions",
        json={"mcq_count": 2, "fill_blank_count": 1, "written_count": 1},
        headers=admin_headers,
    )
    assert response.status_code == 202, response.text
    job_id = response.json()["id"]
    job = client.get(f"/api/v1/admin/jobs/{job_id}", headers=admin_headers).json()
    assert job["status"] == "completed"
    assert job["result_summary"]["created"] == 4
    assert job["result_summary"]["provider"] == "fixture"

    bank = client.get(f"/api/v1/admin/questions?chapter_id={ids['chapter_id']}", headers=admin_headers).json()
    assert bank["total"] == 4
    assert all(q["status"] == "pending_review" for q in bank["items"])
    assert all(q["provenance"] == "ai_generated" for q in bank["items"])


def test_generate_questions_requires_counts(client, admin_headers):
    ids = seed_empty_chapter()
    response = client.post(
        f"/api/v1/admin/chapters/{ids['chapter_id']}/generate-questions",
        json={"mcq_count": 0, "fill_blank_count": 0, "written_count": 0},
        headers=admin_headers,
    )
    assert response.status_code == 422


_ = get_settings, mcq_payload, fill_payload, written_payload
