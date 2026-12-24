"""Synthetic fixtures and helpers for backend tests.

Everything in this module is clearly labelled synthetic test material. It is NOT
official Tamil Nadu State Board textbook content.
"""

import io
import uuid

import fitz  # PyMuPDF

from app.core.database import SessionLocal
from app.models.question import (
    Difficulty,
    Provenance,
    Question,
    QuestionAnswer,
    QuestionOption,
    QuestionStatus,
    QuestionType,
)
from app.models.textbook import Chapter, ChapterContent, ChapterStatus, Textbook
from app.services.questions.factory import prompt_checksum


def login_headers(client, email: str, name: str | None = None) -> dict[str, str]:
    response = client.post("/api/v1/auth/dev-login", json={"email": email, "full_name": name or email.split("@")[0]})
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def make_pdf(pages: list[str]) -> bytes:
    """Create a small text PDF from a list of page strings."""
    doc = fitz.open()
    for text in pages:
        page = doc.new_page()
        page.insert_text((72, 72), text, fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


def sample_textbook_pages() -> list[str]:
    return [
        "SYNTHETIC TEST FIXTURE - NOT OFFICIAL TEXTBOOK CONTENT\n\nPreface\nThis fixture is used only to test the processing pipeline.",
        "UNIT 1 - THE JOY OF LEARNING\n\nThe story is about a girl named Meena who loves to read books. "
        "She studies every evening with her mother. Reading helps her understand the world better.",
        "Meena learns new words every day. Her teacher says that practice makes learning easy.\n\n"
        "1. What does Meena love to do?\n(a) Sing songs\n(b) Read books\n(c) Play football\n(d) Cook food\nAnswer: (b)\n\n"
        "Answer the following questions in one or two sentences:\n1. Who helps Meena study?\n",
        "Answer the following questions in a paragraph:\n1. How does reading help Meena?\n",
        "UNIT 2 - KINDNESS MATTERS\n\nRavi helps an old man cross the road. The old man smiles and thanks him. "
        "Kindness makes everyone happy.\n\n"
        "1. What does Ravi do to help?\n(a) Helps an old man cross the road\n(b) Buys a new car\n(c) Runs away from home\n(d) Eats a mango\nAnswer: (a)\n",
    ]


def seed_published_chapter(
    *,
    status: str = ChapterStatus.PUBLISHED,
    question_status: str = QuestionStatus.PUBLISHED,
    with_written: bool = True,
) -> dict:
    """Insert a textbook, published chapter and a set of complete questions."""
    db = SessionLocal()
    try:
        textbook = Textbook(
            title="Synthetic Test Fixture Textbook",
            description="Synthetic test data only - not official textbook content.",
            original_filename="synthetic-fixture.pdf",
            storage_path=f"textbooks/{uuid.uuid4()}/synthetic.pdf",
            file_size_bytes=100,
            checksum=uuid.uuid4().hex,
            status="processed",
        )
        db.add(textbook)
        db.flush()

        chapter = Chapter(
            textbook_id=textbook.id,
            chapter_number=1,
            title="The Joy of Learning (Synthetic Fixture)",
            description="A synthetic chapter used for automated tests.",
            start_page=1,
            end_page=4,
            status=status,
        )
        db.add(chapter)
        db.flush()
        db.add(
            ChapterContent(
                chapter_id=chapter.id,
                content_type="section",
                title="Reading matters",
                content_en="Meena loves to read books. Reading helps her understand the world better.",
                content_ta="மீனா புத்தகங்களை விரும்பி படிக்கிறாள்.",
                source_page_start=2,
                source_page_end=3,
                order_index=0,
            )
        )

        mcq = Question(
            chapter_id=chapter.id,
            textbook_id=textbook.id,
            question_type=QuestionType.MCQ,
            prompt="What does Meena love to do?",
            prompt_ta="மீனாவுக்கு என்ன செய்யப் பிடிக்கும்?",
            marks=1,
            difficulty=Difficulty.EASY,
            is_important=True,
            explanation_en="The story says Meena loves to read books.",
            explanation_ta="கதையில் மீனா புத்தகங்களை விரும்பி படிப்பதாக உள்ளது.",
            keywords=[],
            expected_points=[],
            accepted_answers=[],
            source_page=2,
            source_reference="Synthetic fixture page 2",
            provenance=Provenance.TEXTBOOK,
            status=question_status,
            checksum="a" * 64,
        )
        mcq.options = [
            QuestionOption(
                option_label="A",
                text_en="Sing songs",
                explanation_en="Meena is not shown singing.",
                explanation_ta="மீனா பாடுவதாக இல்லை.",
                is_correct=False,
                order_index=0,
            ),
            QuestionOption(
                option_label="B",
                text_en="Read books",
                explanation_en="Correct. The story clearly says she loves to read books.",
                explanation_ta="சரி. அவள் புத்தகங்களை விரும்பி படிக்கிறாள்.",
                is_correct=True,
                order_index=1,
            ),
            QuestionOption(
                option_label="C",
                text_en="Play football",
                explanation_en="Football is not mentioned in the story.",
                explanation_ta="கால்பந்து கதையில் இல்லை.",
                is_correct=False,
                order_index=2,
            ),
            QuestionOption(
                option_label="D",
                text_en="Cook food",
                explanation_en="Cooking is not mentioned in the story.",
                explanation_ta="சமையல் கதையில் இல்லை.",
                is_correct=False,
                order_index=3,
            ),
        ]

        fill = Question(
            chapter_id=chapter.id,
            textbook_id=textbook.id,
            question_type=QuestionType.FILL_BLANK,
            prompt="Meena studies every evening with her ________.",
            marks=1,
            difficulty=Difficulty.EASY,
            explanation_en="The story says Meena studies with her mother.",
            explanation_ta="மீனா தன் அம்மாவுடன் படிக்கிறாள்.",
            model_answer_en="mother",
            keywords=[],
            expected_points=[],
            accepted_answers=["mother", "mom", "amma"],
            source_page=2,
            source_reference="Synthetic fixture page 2",
            provenance=Provenance.ADMIN_CREATED,
            status=question_status,
            checksum="b" * 64,
        )
        fill.answers = [
            QuestionAnswer(answer_type="accepted", answer_text="mother", is_primary=True, order_index=0),
            QuestionAnswer(answer_type="accepted", answer_text="mom", order_index=1),
            QuestionAnswer(answer_type="accepted", answer_text="amma", order_index=2),
        ]

        questions = [mcq, fill]
        if with_written:
            written = Question(
                chapter_id=chapter.id,
                textbook_id=textbook.id,
                question_type=QuestionType.WRITTEN,
                prompt="How does reading help Meena? (2 marks)",
                marks=2,
                difficulty=Difficulty.MEDIUM,
                explanation_en="Reading helps Meena understand the world better and learn new words.",
                explanation_ta="படிப்பது மீனாவுக்கு உலகத்தைப் புரிந்துகொள்ளவும் புதிய சொற்களைக் கற்கவும் உதவுகிறது.",
                model_answer_en="Reading helps Meena understand the world better and learn new words every day.",
                model_answer_ta="படிப்பது மீனாவுக்கு உலகத்தைப் புரிந்துகொள்ளவும் புதிய சொற்களைக் கற்கவும் உதவுகிறது.",
                keywords=["reading", "understand", "new words"],
                expected_points=["Reading helps her understand the world", "She learns new words"],
                accepted_answers=[],
                source_page=3,
                source_reference="Synthetic fixture page 3",
                provenance=Provenance.ADMIN_CREATED,
                status=question_status,
                checksum="c" * 64,
            )
            written.answers = [
                QuestionAnswer(
                    answer_type="model",
                    answer_text=written.model_answer_en,
                    is_primary=True,
                    order_index=0,
                )
            ]
            questions.append(written)

        db.add_all(questions)
        db.commit()
        return {
            "textbook_id": textbook.id,
            "chapter_id": chapter.id,
            "mcq_id": mcq.id,
            "fill_id": fill.id,
            "written_id": questions[2].id if with_written else None,
            "mcq_correct_option_id": mcq.options[1].id,
            "mcq_wrong_option_id": mcq.options[0].id,
        }
    finally:
        db.close()


def seed_second_published_chapter() -> dict:
    db = SessionLocal()
    try:
        textbook = db.query(Textbook).first()
        chapter = Chapter(
            textbook_id=textbook.id,
            chapter_number=2,
            title="Kindness Matters (Synthetic Fixture)",
            start_page=5,
            end_page=6,
            status=ChapterStatus.PUBLISHED,
        )
        db.add(chapter)
        db.flush()
        db.add(
            ChapterContent(
                chapter_id=chapter.id,
                content_type="section",
                content_en="Ravi helps an old man cross the road.",
                order_index=0,
                source_page_start=5,
                source_page_end=5,
            )
        )
        q = Question(
            chapter_id=chapter.id,
            textbook_id=textbook.id,
            question_type=QuestionType.MCQ,
            prompt="Whom does Ravi help?",
            marks=1,
            difficulty=Difficulty.EASY,
            explanation_en="Ravi helps an old man cross the road.",
            explanation_ta="ரவி ஒரு முதியவருக்கு சாலையைக் கடக்க உதவுகிறார்.",
            keywords=[],
            expected_points=[],
            accepted_answers=[],
            source_page=5,
            source_reference="Synthetic fixture page 5",
            provenance=Provenance.ADMIN_CREATED,
            status=QuestionStatus.PUBLISHED,
            checksum=prompt_checksum("Whom does Ravi help?", "mcq"),
        )
        q.options = [
            QuestionOption(
                option_label="A",
                text_en="An old man",
                explanation_en="Correct.",
                explanation_ta="சரி.",
                is_correct=True,
                order_index=0,
            ),
            QuestionOption(
                option_label="B",
                text_en="A teacher",
                explanation_en="Wrong.",
                explanation_ta="தவறு.",
                is_correct=False,
                order_index=1,
            ),
            QuestionOption(
                option_label="C",
                text_en="A doctor",
                explanation_en="Wrong.",
                explanation_ta="தவறு.",
                is_correct=False,
                order_index=2,
            ),
            QuestionOption(
                option_label="D",
                text_en="A child",
                explanation_en="Wrong.",
                explanation_ta="தவறு.",
                is_correct=False,
                order_index=3,
            ),
        ]
        db.add(q)
        db.commit()
        return {"chapter_id": chapter.id, "question_id": q.id, "correct_option_id": q.options[0].id}
    finally:
        db.close()


def seed_empty_chapter(status: str = ChapterStatus.DRAFT, with_content: bool = True) -> dict:
    """Insert a textbook and chapter without questions (for admin CRUD tests)."""
    db = SessionLocal()
    try:
        textbook = Textbook(
            title="Synthetic Test Fixture Textbook",
            original_filename="synthetic-fixture.pdf",
            storage_path=f"textbooks/{uuid.uuid4()}/synthetic.pdf",
            file_size_bytes=100,
            checksum=uuid.uuid4().hex,
            status="processed",
        )
        db.add(textbook)
        db.flush()
        chapter = Chapter(
            textbook_id=textbook.id,
            chapter_number=1,
            title="Admin Created Chapter",
            start_page=1,
            end_page=5,
            status=status,
        )
        db.add(chapter)
        db.flush()
        if with_content:
            db.add(
                ChapterContent(
                    chapter_id=chapter.id,
                    content_type="section",
                    content_en="Synthetic chapter content for admin tests.",
                    source_page_start=1,
                    source_page_end=2,
                    order_index=0,
                )
            )
        db.commit()
        return {"textbook_id": textbook.id, "chapter_id": chapter.id}
    finally:
        db.close()


def mcq_payload(chapter_id, **overrides) -> dict:
    base = {
        "chapter_id": str(chapter_id),
        "question_type": "mcq",
        "prompt": "Which word means 'happy'?",
        "prompt_ta": "மகிழ்ச்சி என்பதன் ஆங்கில சொல் எது?",
        "marks": 1,
        "difficulty": "easy",
        "is_important": True,
        "explanation_en": "Glad means happy.",
        "explanation_ta": "Glad என்பது மகிழ்ச்சி என்று பொருள்.",
        "source_page": 2,
        "source_reference": "Synthetic fixture page 2",
        "status": "pending_review",
        "options": [
            {
                "option_label": "A",
                "text_en": "Glad",
                "text_ta": "மகிழ்ச்சி",
                "explanation_en": "Correct. Glad means happy.",
                "explanation_ta": "சரி. Glad என்பது மகிழ்ச்சி.",
                "is_correct": True,
            },
            {
                "option_label": "B",
                "text_en": "Sad",
                "text_ta": "வருத்தம்",
                "explanation_en": "Sad is the opposite of happy.",
                "explanation_ta": "Sad என்பது எதிர்ச்சொல்.",
                "is_correct": False,
            },
            {
                "option_label": "C",
                "text_en": "Angry",
                "text_ta": "கோபம்",
                "explanation_en": "Angry means கோபம், not happy.",
                "explanation_ta": "Angry என்பது கோபம்.",
                "is_correct": False,
            },
            {
                "option_label": "D",
                "text_en": "Tired",
                "text_ta": "சோர்வு",
                "explanation_en": "Tired means சோர்வு, not happy.",
                "explanation_ta": "Tired என்பது சோர்வு.",
                "is_correct": False,
            },
        ],
    }
    base.update(overrides)
    return base


def fill_payload(chapter_id, **overrides) -> dict:
    base = {
        "chapter_id": str(chapter_id),
        "question_type": "fill_blank",
        "prompt": "The opposite of 'happy' is ________.",
        "marks": 1,
        "difficulty": "easy",
        "explanation_en": "The opposite of happy is sad.",
        "explanation_ta": "Happy என்பதன் எதிர்ச்சொல் sad.",
        "model_answer_en": "sad",
        "accepted_answers": ["sad", "unhappy"],
        "source_page": 2,
        "source_reference": "Synthetic fixture page 2",
        "status": "pending_review",
    }
    base.update(overrides)
    return base


def written_payload(chapter_id, **overrides) -> dict:
    base = {
        "chapter_id": str(chapter_id),
        "question_type": "written",
        "prompt": "Why is reading useful? Answer in two sentences.",
        "marks": 2,
        "difficulty": "medium",
        "explanation_en": "Reading improves vocabulary and understanding.",
        "explanation_ta": "படிப்பது சொல்வளத்தையும் புரிதலையும் மேம்படுத்துகிறது.",
        "model_answer_en": "Reading improves our vocabulary. It also helps us understand the world.",
        "model_answer_ta": "படிப்பு சொல்வளத்தை மேம்படுத்துகிறது. உலகைப் புரிந்துகொள்ள உதவுகிறது.",
        "keywords": ["vocabulary", "understanding"],
        "expected_points": ["Improves vocabulary", "Helps understand the world"],
        "source_page": 3,
        "source_reference": "Synthetic fixture page 3",
        "status": "pending_review",
    }
    base.update(overrides)
    return base


def make_pdf_upload(pdf_bytes: bytes, filename: str = "synthetic-fixture.pdf") -> dict:
    return {"file": (filename, io.BytesIO(pdf_bytes), "application/pdf")}
