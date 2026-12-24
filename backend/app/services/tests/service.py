"""Test Mode: creation, answer saving, submission, scoring and results."""

import random
import uuid
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.progress import ActivityResult, ActivityType, ProgressStatus
from app.models.question import Question, QuestionType
from app.models.test import (
    SelfAssessment,
    TestResponse,
    TestScope,
    TestSession,
    TestStatus,
)
from app.models.textbook import ChapterStatus
from app.repositories import chapter_repo, question_repo, test_repo
from app.schemas.study import StudyOptionOut
from app.schemas.test import (
    ResultSummary,
    SafeOptionOut,
    SaveResponseRequest,
    SaveResponseResult,
    SelfAssessmentResult,
    TestCreateRequest,
    TestQuestionOut,
    TestResultOut,
    TestResultQuestion,
    TestSessionOut,
    TestSummaryOut,
)
from app.services.progress.service import record_activity, record_progress
from app.services.questions.factory import accepted_answers_for, answers_match

TYPE_ORDER = [QuestionType.MCQ, QuestionType.FILL_BLANK, QuestionType.WRITTEN]


def build_snapshot(question: Question) -> dict:
    """Freeze the full question (including answer keys) for a test session.

    The snapshot keeps historical results stable if the question is later edited.
    It is never returned to clients until the test is submitted.
    """
    return {
        "question_id": str(question.id),
        "question_type": question.question_type,
        "prompt": question.prompt,
        "prompt_ta": question.prompt_ta,
        "marks": question.marks,
        "difficulty": question.difficulty,
        "is_important": question.is_important,
        "explanation_en": question.explanation_en,
        "explanation_ta": question.explanation_ta,
        "model_answer_en": question.model_answer_en,
        "model_answer_ta": question.model_answer_ta,
        "keywords": list(question.keywords or []),
        "expected_points": list(question.expected_points or []),
        "accepted_answers": (
            accepted_answers_for(question) if question.question_type == QuestionType.FILL_BLANK else []
        ),
        "source_page": question.source_page,
        "source_reference": question.source_reference,
        "provenance": question.provenance,
        "options": [
            {
                "id": str(option.id),
                "option_label": option.option_label,
                "text_en": option.text_en,
                "text_ta": option.text_ta,
                "explanation_en": option.explanation_en,
                "explanation_ta": option.explanation_ta,
                "is_correct": bool(option.is_correct),
            }
            for option in sorted(question.options or [], key=lambda o: o.order_index)
        ],
    }


def _chapter_title(db: Session, chapter_id) -> str | None:
    if not chapter_id:
        return None
    chapter = chapter_repo.get(db, chapter_id)
    return chapter.title if chapter else None


def _is_answered(response: TestResponse) -> bool:
    qtype = (response.question_snapshot or {}).get("question_type")
    if qtype == QuestionType.MCQ:
        return response.selected_option_id is not None
    return bool((response.answer_text or "").strip())


def _safe_question(response: TestResponse) -> TestQuestionOut:
    snap = response.question_snapshot or {}
    options = [
        SafeOptionOut(
            id=uuid.UUID(o["id"]), option_label=o["option_label"], text_en=o["text_en"], text_ta=o.get("text_ta")
        )
        for o in snap.get("options", [])
    ]
    return TestQuestionOut(
        response_id=response.id,
        question_id=response.question_id,
        order_index=response.order_index,
        question_type=snap.get("question_type", "mcq"),
        prompt=snap.get("prompt", ""),
        prompt_ta=snap.get("prompt_ta"),
        marks=snap.get("marks", 1),
        difficulty=snap.get("difficulty", "medium"),
        options=options,
        selected_option_id=response.selected_option_id,
        selected_option_label=response.selected_option_label,
        answer_text=response.answer_text,
        answered=_is_answered(response),
    )


def serialize_session(db: Session, session: TestSession) -> TestSessionOut:
    return TestSessionOut(
        id=session.id,
        title=session.title,
        scope=session.scope,
        chapter_id=session.chapter_id,
        chapter_title=_chapter_title(db, session.chapter_id),
        status=session.status,
        question_count=session.question_count,
        objective_score=session.objective_score,
        max_objective_marks=session.max_objective_marks,
        started_at=session.started_at,
        submitted_at=session.submitted_at,
        questions=[_safe_question(r) for r in sorted(session.responses, key=lambda r: r.order_index)],
    )


def serialize_summary(db: Session, session: TestSession) -> TestSummaryOut:
    return TestSummaryOut(
        id=session.id,
        title=session.title,
        status=session.status,
        scope=session.scope,
        chapter_id=session.chapter_id,
        chapter_title=_chapter_title(db, session.chapter_id),
        question_count=session.question_count,
        objective_score=session.objective_score,
        max_objective_marks=session.max_objective_marks,
        started_at=session.started_at,
        submitted_at=session.submitted_at,
    )


def _get_student_session(db: Session, student: Profile, session_id: uuid.UUID) -> TestSession:
    session = test_repo.get_session(db, session_id)
    if session is None or session.student_id != student.id:
        raise NotFoundError("Test not found")
    return session


def create_test(db: Session, student: Profile, data: TestCreateRequest) -> TestSessionOut:
    if data.chapter_id is not None:
        chapter = chapter_repo.get(db, data.chapter_id)
        if chapter is None or chapter.status != ChapterStatus.PUBLISHED:
            raise NotFoundError("Lesson not found")
        chapters = [chapter]
        scope = TestScope.CHAPTER
        title = f"Unit {chapter.chapter_number}: {chapter.title}"
    else:
        chapters = [c for c, _ in chapter_repo.list_published(db)]
        if not chapters:
            raise ValidationAppError("No published lessons are available yet")
        scope = TestScope.ALL
        title = "Mixed Practice Test"

    candidates = question_repo.list_published_for_chapters(db, [c.id for c in chapters])
    allowed_types = [t for t in TYPE_ORDER if not data.question_types or t in data.question_types]
    candidates = [q for q in candidates if q.question_type in allowed_types]
    if not candidates:
        raise ValidationAppError("There are no published questions available for this test yet")

    by_type: dict[str, list[Question]] = {t: [] for t in allowed_types}
    for q in candidates:
        by_type[q.question_type].append(q)
    rng = random.SystemRandom()
    for bucket in by_type.values():
        rng.shuffle(bucket)

    remaining = min(data.question_count, len(candidates))
    selected: list[Question] = []
    while remaining > 0:
        added = False
        for qtype in allowed_types:
            if remaining > 0 and by_type[qtype]:
                selected.append(by_type[qtype].pop())
                remaining -= 1
                added = True
        if not added:
            break
    rng.shuffle(selected)
    if not selected:
        raise ValidationAppError("There are no published questions available for this test yet")

    session = TestSession(
        student_id=student.id,
        chapter_id=data.chapter_id,
        title=f"{title} — Practice Test",
        scope=scope,
        question_count=len(selected),
        status=TestStatus.IN_PROGRESS,
        started_at=datetime.now(timezone.utc),
    )
    for index, question in enumerate(selected):
        session.responses.append(
            TestResponse(
                question_id=question.id,
                order_index=index,
                question_snapshot=build_snapshot(question),
            )
        )
    test_repo.add_session(db, session)
    return serialize_session(db, session)


def list_tests(db: Session, student: Profile) -> list[TestSummaryOut]:
    return [serialize_summary(db, s) for s in test_repo.list_sessions(db, student.id)]


def get_test(db: Session, student: Profile, session_id: uuid.UUID) -> TestSessionOut:
    session = _get_student_session(db, student, session_id)
    return serialize_session(db, session)


def save_response(
    db: Session, student: Profile, session_id: uuid.UUID, response_id: uuid.UUID, data: SaveResponseRequest
) -> SaveResponseResult:
    session = _get_student_session(db, student, session_id)
    if session.status != TestStatus.IN_PROGRESS:
        raise ConflictError("This test has been submitted and can no longer be changed")
    response = next((r for r in session.responses if r.id == response_id), None)
    if response is None:
        raise NotFoundError("Question not found in this test")
    snap = response.question_snapshot or {}
    qtype = snap.get("question_type")

    if qtype == QuestionType.MCQ:
        if data.answer_text:
            raise ValidationAppError("MCQ answers must be submitted as a selected option")
        if data.selected_option_id is not None:
            option = next((o for o in snap.get("options", []) if o["id"] == str(data.selected_option_id)), None)
            if option is None:
                raise ValidationAppError("Selected option does not belong to this question")
            response.selected_option_id = data.selected_option_id
            response.selected_option_label = option["option_label"]
        else:
            response.selected_option_id = None
            response.selected_option_label = None
        response.answer_text = None
    else:
        if data.selected_option_id is not None:
            raise ValidationAppError("This question does not use options")
        text = (data.answer_text or "").strip()
        response.answer_text = text or None
        response.selected_option_id = None
        response.selected_option_label = None

    response.answered_at = datetime.now(timezone.utc) if _is_answered(response) else None
    test_repo.save(db, response)
    return SaveResponseResult(
        response_id=response.id,
        selected_option_id=response.selected_option_id,
        selected_option_label=response.selected_option_label,
        answer_text=response.answer_text,
        answered=_is_answered(response),
    )


def submit_test(db: Session, student: Profile, session_id: uuid.UUID) -> TestResultOut:
    session = _get_student_session(db, student, session_id)
    if session.status == TestStatus.SUBMITTED:
        raise ConflictError("This test has already been submitted and cannot be changed")

    objective_score = 0.0
    max_objective = 0.0
    now = datetime.now(timezone.utc)

    for response in session.responses:
        snap = response.question_snapshot or {}
        qtype = snap.get("question_type")
        marks = float(snap.get("marks", 1) or 1)

        if qtype == QuestionType.WRITTEN:
            # Written answers are never auto-scored; self-assessment is tracked separately.
            response.is_correct = None
            response.marks_awarded = None
            continue

        max_objective += marks
        if not _is_answered(response):
            response.is_correct = None
            response.marks_awarded = None
            continue

        if qtype == QuestionType.MCQ:
            correct = next((o for o in snap.get("options", []) if o.get("is_correct")), None)
            response.is_correct = bool(correct and response.selected_option_label == correct["option_label"])
        elif qtype == QuestionType.FILL_BLANK:
            response.is_correct = answers_match(response.answer_text or "", snap.get("accepted_answers", []))
        else:
            response.is_correct = None
            response.marks_awarded = None
            continue

        response.marks_awarded = marks if response.is_correct else 0.0
        if response.is_correct:
            objective_score += marks

        question = question_repo.get(db, response.question_id) if response.question_id else None
        if question is not None:
            record_progress(
                db,
                student_id=student.id,
                question=question,
                activity_type=f"test_{qtype}",
                new_status=ProgressStatus.LEARNED if response.is_correct else ProgressStatus.NEEDS_PRACTICE,
                attempts_delta=1,
                correct_delta=1 if response.is_correct else 0,
            )

    session.objective_score = objective_score
    session.max_objective_marks = max_objective
    session.status = TestStatus.SUBMITTED
    session.submitted_at = now
    test_repo.save(db, session)
    return get_result(db, student, session_id)


def _result_question(response: TestResponse) -> TestResultQuestion:
    snap = response.question_snapshot or {}
    options = [
        StudyOptionOut(
            id=uuid.UUID(o["id"]),
            option_label=o["option_label"],
            text_en=o["text_en"],
            text_ta=o.get("text_ta"),
            explanation_en=o.get("explanation_en"),
            explanation_ta=o.get("explanation_ta"),
            is_correct=bool(o.get("is_correct")),
        )
        for o in snap.get("options", [])
    ]
    correct_option = next((o for o in options if o.is_correct), None)
    return TestResultQuestion(
        response_id=response.id,
        question_id=response.question_id,
        order_index=response.order_index,
        question_type=snap.get("question_type", "mcq"),
        prompt=snap.get("prompt", ""),
        prompt_ta=snap.get("prompt_ta"),
        marks=snap.get("marks", 1),
        difficulty=snap.get("difficulty", "medium"),
        options=options,
        selected_option_id=response.selected_option_id,
        selected_option_label=response.selected_option_label,
        correct_option_id=correct_option.id if correct_option else None,
        correct_option_label=correct_option.option_label if correct_option else None,
        answer_text=response.answer_text,
        is_correct=response.is_correct,
        marks_awarded=response.marks_awarded,
        self_assessment=response.self_assessment,
        explanation_en=snap.get("explanation_en"),
        explanation_ta=snap.get("explanation_ta"),
        model_answer_en=snap.get("model_answer_en"),
        model_answer_ta=snap.get("model_answer_ta"),
        keywords=snap.get("keywords", []),
        expected_points=snap.get("expected_points", []),
        accepted_answers=snap.get("accepted_answers", []),
        source_page=snap.get("source_page"),
        source_reference=snap.get("source_reference"),
    )


def get_result(db: Session, student: Profile, session_id: uuid.UUID) -> TestResultOut:
    session = _get_student_session(db, student, session_id)
    if session.status != TestStatus.SUBMITTED:
        raise ConflictError("Submit the test to view results")
    questions = [_result_question(r) for r in sorted(session.responses, key=lambda r: r.order_index)]
    summary = ResultSummary()
    for q in questions:
        if q.question_type == QuestionType.WRITTEN:
            summary.written_total += 1
            if q.self_assessment == SelfAssessment.GOT_IT:
                summary.written_got_it += 1
            elif q.self_assessment == SelfAssessment.NEED_PRACTICE:
                summary.written_need_practice += 1
            else:
                summary.written_not_assessed += 1
            continue
        if q.question_type == QuestionType.MCQ:
            summary.mcq_total += 1
            if q.is_correct:
                summary.mcq_correct += 1
        elif q.question_type == QuestionType.FILL_BLANK:
            summary.fill_blank_total += 1
            if q.is_correct:
                summary.fill_blank_correct += 1
        if q.is_correct is True:
            summary.correct_count += 1
        elif q.is_correct is False:
            summary.incorrect_count += 1
        else:
            summary.unanswered_count += 1

    percentage = None
    if session.max_objective_marks and session.max_objective_marks > 0 and session.objective_score is not None:
        percentage = round(session.objective_score / session.max_objective_marks * 100, 1)
    return TestResultOut(
        id=session.id,
        title=session.title,
        scope=session.scope,
        chapter_id=session.chapter_id,
        chapter_title=_chapter_title(db, session.chapter_id),
        status=session.status,
        question_count=session.question_count,
        objective_score=session.objective_score,
        max_objective_marks=session.max_objective_marks,
        objective_percentage=percentage,
        started_at=session.started_at,
        submitted_at=session.submitted_at,
        questions=questions,
        summary=summary,
    )


def set_self_assessment(
    db: Session, student: Profile, session_id: uuid.UUID, response_id: uuid.UUID, self_assessment: str
) -> SelfAssessmentResult:
    session = _get_student_session(db, student, session_id)
    if session.status != TestStatus.SUBMITTED:
        raise ConflictError("Submit the test before self-assessing written answers")
    response = next((r for r in session.responses if r.id == response_id), None)
    if response is None:
        raise NotFoundError("Question not found in this test")
    snap = response.question_snapshot or {}
    if snap.get("question_type") != QuestionType.WRITTEN:
        raise ValidationAppError("Only written answers can be self-assessed")
    if self_assessment not in (SelfAssessment.GOT_IT, SelfAssessment.NEED_PRACTICE):
        raise ValidationAppError("Self-assessment must be 'got_it' or 'need_practice'")

    response.self_assessment = self_assessment
    test_repo.save(db, response)

    question = question_repo.get(db, response.question_id) if response.question_id else None
    progress_status = (
        ProgressStatus.LEARNED if self_assessment == SelfAssessment.GOT_IT else ProgressStatus.NEEDS_PRACTICE
    )
    if question is not None:
        record_activity(
            db,
            student_id=student.id,
            question_id=question.id,
            chapter_id=question.chapter_id,
            activity_type=ActivityType.WRITTEN_SELF_ASSESS,
            result=ActivityResult.GOT_IT if self_assessment == SelfAssessment.GOT_IT else ActivityResult.NEED_PRACTICE,
        )
        progress = record_progress(
            db,
            student_id=student.id,
            question=question,
            activity_type=ActivityType.WRITTEN_SELF_ASSESS,
            new_status=progress_status,
        )
        progress_status = progress.status
    return SelfAssessmentResult(
        response_id=response.id,
        self_assessment=self_assessment,
        progress_status=progress_status,
    )
