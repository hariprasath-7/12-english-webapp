"""Study Mode: chapter questions with full learning content and activity recording."""

import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.progress import ActivityResult, ActivityType, ProgressStatus
from app.models.question import Question, QuestionStatus, QuestionType
from app.models.textbook import ChapterStatus
from app.repositories import chapter_repo, question_repo, test_repo
from app.schemas.study import (
    FillBlankResponseResult,
    MCQResponseResult,
    StudyOptionOut,
    StudyQuestionOut,
    WrittenResponseResult,
)
from app.services.progress.service import record_activity, record_progress
from app.services.questions.factory import accepted_answers_for, answers_match


def _study_question_or_404(db: Session, question_id: uuid.UUID) -> Question:
    question = question_repo.get(db, question_id)
    if question is None or question.status != QuestionStatus.PUBLISHED:
        raise NotFoundError("Question not found")
    chapter = chapter_repo.get(db, question.chapter_id)
    if chapter is None or chapter.status != ChapterStatus.PUBLISHED:
        raise NotFoundError("Question not found")
    return question


def _option_out(option) -> StudyOptionOut:
    return StudyOptionOut(
        id=option.id,
        option_label=option.option_label,
        text_en=option.text_en,
        text_ta=option.text_ta,
        explanation_en=option.explanation_en,
        explanation_ta=option.explanation_ta,
        is_correct=option.is_correct,
    )


def _question_out(question: Question, progress_status: str | None = None) -> StudyQuestionOut:
    return StudyQuestionOut(
        id=question.id,
        chapter_id=question.chapter_id,
        question_type=question.question_type,
        prompt=question.prompt,
        prompt_ta=question.prompt_ta,
        marks=question.marks,
        difficulty=question.difficulty,
        is_important=question.is_important,
        explanation_en=question.explanation_en,
        explanation_ta=question.explanation_ta,
        model_answer_en=question.model_answer_en,
        model_answer_ta=question.model_answer_ta,
        keywords=question.keywords or [],
        expected_points=question.expected_points or [],
        accepted_answers=accepted_answers_for(question) if question.question_type == QuestionType.FILL_BLANK else [],
        source_page=question.source_page,
        source_reference=question.source_reference,
        provenance=question.provenance,
        options=[_option_out(o) for o in sorted(question.options or [], key=lambda o: o.order_index)],
        progress_status=progress_status,
    )


def list_study_questions(db: Session, student: Profile, chapter_id: uuid.UUID) -> list[StudyQuestionOut]:
    chapter = chapter_repo.get(db, chapter_id)
    if chapter is None or chapter.status != ChapterStatus.PUBLISHED:
        raise NotFoundError("Lesson not found")
    questions = question_repo.list_published_for_chapter(db, chapter_id)
    progress_by_q: dict[uuid.UUID, str] = {}
    for row in test_repo.list_progress(db, student.id):
        progress_by_q[row.question_id] = row.status
    # Present in a predictable teaching order: MCQ, fill in the blanks, written.
    type_order = {QuestionType.MCQ: 0, QuestionType.FILL_BLANK: 1, QuestionType.WRITTEN: 2}
    questions.sort(key=lambda q: (type_order.get(q.question_type, 9), q.marks, q.created_at, str(q.id)))
    return [_question_out(q, progress_by_q.get(q.id)) for q in questions]


def respond_mcq(db: Session, student: Profile, question_id: uuid.UUID, option_id: uuid.UUID) -> MCQResponseResult:
    question = _study_question_or_404(db, question_id)
    if question.question_type != QuestionType.MCQ:
        raise ValidationAppError("This question is not an MCQ")
    options = sorted(question.options or [], key=lambda o: o.order_index)
    selected = next((o for o in options if o.id == option_id), None)
    if selected is None:
        raise ValidationAppError("Selected option does not belong to this question")
    correct = next((o for o in options if o.is_correct), None)
    if correct is None:
        raise ValidationAppError("This question has no correct answer configured")

    is_correct = selected.is_correct
    record_activity(
        db,
        student_id=student.id,
        question_id=question.id,
        chapter_id=question.chapter_id,
        activity_type=ActivityType.MCQ_ANSWER,
        result=ActivityResult.CORRECT if is_correct else ActivityResult.INCORRECT,
    )
    progress = record_progress(
        db,
        student_id=student.id,
        question=question,
        activity_type=ActivityType.MCQ_ANSWER,
        new_status=ProgressStatus.LEARNED if is_correct else ProgressStatus.NEEDS_PRACTICE,
        attempts_delta=1,
        correct_delta=1 if is_correct else 0,
    )
    return MCQResponseResult(
        question_id=question.id,
        is_correct=is_correct,
        selected_option_id=selected.id,
        correct_option_id=correct.id,
        correct_option_label=correct.option_label,
        options=[_option_out(o) for o in options],
        explanation_en=question.explanation_en or correct.explanation_en,
        explanation_ta=question.explanation_ta or correct.explanation_ta,
        progress_status=progress.status,
    )


def respond_fill_blank(db: Session, student: Profile, question_id: uuid.UUID, answer: str) -> FillBlankResponseResult:
    question = _study_question_or_404(db, question_id)
    if question.question_type != QuestionType.FILL_BLANK:
        raise ValidationAppError("This question is not a fill in the blanks question")
    submitted = (answer or "").strip()
    if not submitted:
        raise ValidationAppError("Type your answer before checking")
    expected = accepted_answers_for(question)
    if not expected:
        raise ValidationAppError("This question has no accepted answer configured")
    is_correct = answers_match(submitted, expected)
    record_activity(
        db,
        student_id=student.id,
        question_id=question.id,
        chapter_id=question.chapter_id,
        activity_type=ActivityType.FILL_BLANK_CHECK,
        result=ActivityResult.CORRECT if is_correct else ActivityResult.INCORRECT,
    )
    progress = record_progress(
        db,
        student_id=student.id,
        question=question,
        activity_type=ActivityType.FILL_BLANK_CHECK,
        new_status=ProgressStatus.LEARNED if is_correct else ProgressStatus.NEEDS_PRACTICE,
        attempts_delta=1,
        correct_delta=1 if is_correct else 0,
    )
    return FillBlankResponseResult(
        question_id=question.id,
        is_correct=is_correct,
        submitted_answer=submitted,
        expected_answers=expected,
        explanation_en=question.explanation_en,
        explanation_ta=question.explanation_ta,
        progress_status=progress.status,
    )


def respond_written(
    db: Session, student: Profile, question_id: uuid.UUID, self_assessment: str | None
) -> WrittenResponseResult:
    """Record a written answer reveal or 'Got it' / 'Need more practice' self-assessment.

    A reveal alone records activity and marks progress as 'learning' (never 'learned').
    """
    question = _study_question_or_404(db, question_id)
    if question.question_type != QuestionType.WRITTEN:
        raise ValidationAppError("This question is not a written question")

    if self_assessment is None:
        record_activity(
            db,
            student_id=student.id,
            question_id=question.id,
            chapter_id=question.chapter_id,
            activity_type=ActivityType.WRITTEN_REVEAL,
            result=ActivityResult.REVEALED,
        )
        progress = record_progress(
            db,
            student_id=student.id,
            question=question,
            activity_type=ActivityType.WRITTEN_REVEAL,
            new_status=None,
            create_status=ProgressStatus.LEARNING,
        )
        recorded_result = ActivityResult.REVEALED
    else:
        if self_assessment not in ("got_it", "need_practice"):
            raise ValidationAppError("Self-assessment must be 'got_it' or 'need_practice'")
        result = ActivityResult.GOT_IT if self_assessment == "got_it" else ActivityResult.NEED_PRACTICE
        new_status = ProgressStatus.LEARNED if self_assessment == "got_it" else ProgressStatus.NEEDS_PRACTICE
        record_activity(
            db,
            student_id=student.id,
            question_id=question.id,
            chapter_id=question.chapter_id,
            activity_type=ActivityType.WRITTEN_SELF_ASSESS,
            result=result,
        )
        progress = record_progress(
            db,
            student_id=student.id,
            question=question,
            activity_type=ActivityType.WRITTEN_SELF_ASSESS,
            new_status=new_status,
            attempts_delta=0,
            correct_delta=0,
        )
        recorded_result = result

    return WrittenResponseResult(
        question_id=question.id,
        model_answer_en=question.model_answer_en,
        model_answer_ta=question.model_answer_ta,
        explanation_en=question.explanation_en,
        explanation_ta=question.explanation_ta,
        keywords=question.keywords or [],
        expected_points=question.expected_points or [],
        accepted_answers=accepted_answers_for(question) if question.question_type == QuestionType.FILL_BLANK else [],
        recorded_result=recorded_result,
        progress_status=progress.status,
    )
