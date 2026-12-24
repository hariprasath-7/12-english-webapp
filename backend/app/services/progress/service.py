"""Progress recording and aggregated progress overview."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.profile import Profile
from app.models.progress import (
    ActivityResult,
    ActivityType,
    ProgressStatus,
    StudentProgress,
    StudyRecord,
)
from app.models.question import Question
from app.models.test import TestStatus
from app.repositories import chapter_repo, question_repo, test_repo
from app.schemas.progress import (
    ChapterProgressOut,
    ProgressOverviewOut,
    RecentActivityOut,
    TestHistoryOut,
    WrittenSelfAssessmentOut,
)


def _utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def record_progress(
    db: Session,
    *,
    student_id: uuid.UUID,
    question: Question,
    activity_type: str,
    new_status: str | None,
    attempts_delta: int = 0,
    correct_delta: int = 0,
    create_status: str = ProgressStatus.LEARNING,
) -> StudentProgress:
    """Upsert a student's progress row. Opening content alone never marks 'learned'."""
    now = datetime.now(timezone.utc)
    progress = test_repo.get_progress(db, student_id, question.id)
    if progress is None:
        progress = StudentProgress(
            student_id=student_id,
            question_id=question.id,
            chapter_id=question.chapter_id,
            status=new_status or create_status,
            attempts=attempts_delta,
            correct_attempts=correct_delta,
            last_activity_type=activity_type,
            last_studied_at=now,
        )
        db.add(progress)
    else:
        if new_status is not None:
            progress.status = new_status
        progress.chapter_id = question.chapter_id
        progress.attempts = (progress.attempts or 0) + attempts_delta
        progress.correct_attempts = (progress.correct_attempts or 0) + correct_delta
        progress.last_activity_type = activity_type
        progress.last_studied_at = now
    db.commit()
    db.refresh(progress)
    return progress


def record_activity(
    db: Session,
    *,
    student_id: uuid.UUID,
    question_id: uuid.UUID | None,
    chapter_id: uuid.UUID | None,
    activity_type: str,
    result: str,
) -> StudyRecord:
    return test_repo.add_record(
        db,
        student_id=student_id,
        question_id=question_id,
        chapter_id=chapter_id,
        activity_type=activity_type,
        result=result,
    )


def _accuracy(correct: int, answered: int) -> float | None:
    if answered <= 0:
        return None
    return round(correct / answered * 100, 1)


def overview(db: Session, student: Profile) -> ProgressOverviewOut:
    published_pairs = chapter_repo.list_published(db)
    published_chapters = {chapter.id: (chapter, textbook) for chapter, textbook in published_pairs}
    published_questions: list[Question] = question_repo.list_published_for_chapters(db, list(published_chapters.keys()))
    published_q_map = {q.id: q for q in published_questions}

    progress_rows = test_repo.list_progress(db, student.id)
    active_rows = [row for row in progress_rows if row.question_id in published_q_map]

    records = test_repo.list_records(db, student.id)
    sessions = test_repo.list_sessions(db, student.id)
    submitted = [s for s in sessions if s.status == TestStatus.SUBMITTED]
    in_progress = [s for s in sessions if s.status == TestStatus.IN_PROGRESS]

    # ---- chapter progress ----
    rows_by_chapter: dict[uuid.UUID, list[StudentProgress]] = {}
    for row in active_rows:
        rows_by_chapter.setdefault(row.chapter_id, []).append(row)
    studied_chapters: set[uuid.UUID] = {row.chapter_id for row in active_rows if row.chapter_id in published_chapters}
    for record in records:
        if record.chapter_id and record.chapter_id in published_chapters:
            studied_chapters.add(record.chapter_id)

    chapter_progress: list[ChapterProgressOut] = []
    for chapter, textbook in published_pairs:
        rows = rows_by_chapter.get(chapter.id, [])
        q_total = sum(1 for q in published_questions if q.chapter_id == chapter.id)
        last_dates = [r.last_studied_at for r in rows if r.last_studied_at]
        chapter_progress.append(
            ChapterProgressOut(
                chapter_id=chapter.id,
                chapter_number=chapter.chapter_number,
                title=chapter.title,
                textbook_title=textbook.title,
                total_questions=q_total,
                learned=sum(1 for r in rows if r.status == ProgressStatus.LEARNED),
                needs_practice=sum(1 for r in rows if r.status == ProgressStatus.NEEDS_PRACTICE),
                learning=sum(1 for r in rows if r.status == ProgressStatus.LEARNING),
                studied=chapter.id in studied_chapters,
                last_studied_at=max(last_dates) if last_dates else None,
            )
        )

    # ---- objective accuracy (study records + submitted test responses) ----
    study_mcq = [r for r in records if r.activity_type == ActivityType.MCQ_ANSWER]
    study_fill = [r for r in records if r.activity_type == ActivityType.FILL_BLANK_CHECK]
    test_mcq = []
    test_fill = []
    for session in submitted:
        for response in session.responses:
            qtype = (response.question_snapshot or {}).get("question_type")
            if response.is_correct is None:
                continue
            if qtype == "mcq":
                test_mcq.append(response)
            elif qtype == "fill_blank":
                test_fill.append(response)

    mcq_correct = sum(1 for r in study_mcq if r.result == ActivityResult.CORRECT) + sum(
        1 for r in test_mcq if r.is_correct
    )
    mcq_answered = len(study_mcq) + len(test_mcq)
    fill_correct = sum(1 for r in study_fill if r.result == ActivityResult.CORRECT) + sum(
        1 for r in test_fill if r.is_correct
    )
    fill_answered = len(study_fill) + len(test_fill)

    # ---- test scores ----
    percentages: list[float] = []
    for session in submitted:
        if session.max_objective_marks and session.max_objective_marks > 0 and session.objective_score is not None:
            percentages.append(round(session.objective_score / session.max_objective_marks * 100, 1))
    best_score = max(percentages) if percentages else None
    average_score = round(sum(percentages) / len(percentages), 1) if percentages else None

    # ---- written self assessment (always separate from objective scores) ----
    # Both Study Mode self-assessment and Test Mode self-assessment write a
    # written_self_assess study record, so counting records avoids double counting.
    written_got_it = sum(
        1 for r in records if r.activity_type == ActivityType.WRITTEN_SELF_ASSESS and r.result == ActivityResult.GOT_IT
    )
    written_need = sum(
        1
        for r in records
        if r.activity_type == ActivityType.WRITTEN_SELF_ASSESS and r.result == ActivityResult.NEED_PRACTICE
    )

    # ---- recent activity ----
    question_ids = {r.question_id for r in records if r.question_id}
    prompt_by_id: dict[uuid.UUID, str] = {}
    if question_ids:
        prompt_by_id = {
            qid: prompt
            for qid, prompt in db.execute(
                select(Question.id, Question.prompt).where(Question.id.in_(question_ids))
            ).all()
        }
    chapter_titles: dict[uuid.UUID, str] = {cid: c.title for cid, (c, _t) in published_chapters.items()}
    missing_chapter_ids = {r.chapter_id for r in records if r.chapter_id and r.chapter_id not in chapter_titles}
    if missing_chapter_ids:
        from app.models.textbook import Chapter

        for cid, title in db.execute(
            select(Chapter.id, Chapter.title).where(Chapter.id.in_(missing_chapter_ids))
        ).all():
            chapter_titles[cid] = title

    activity_items: list[tuple[datetime, RecentActivityOut]] = []
    for record in records[:30]:
        ts = _utc(record.created_at) or datetime.now(timezone.utc)
        activity_items.append(
            (
                ts,
                RecentActivityOut(
                    id=record.id,
                    activity_type=record.activity_type,
                    result=record.result,
                    question_id=record.question_id,
                    chapter_id=record.chapter_id,
                    chapter_title=chapter_titles.get(record.chapter_id) if record.chapter_id else None,
                    question_prompt=prompt_by_id.get(record.question_id) if record.question_id else None,
                    created_at=ts,
                ),
            )
        )
    for session in submitted[:15]:
        ts = _utc(session.submitted_at or session.created_at) or datetime.now(timezone.utc)
        chapter_title = None
        if session.chapter_id:
            chapter = chapter_repo.get(db, session.chapter_id)
            chapter_title = chapter.title if chapter else None
        score_text = (
            f"{session.objective_score:g}/{session.max_objective_marks:g}"
            if session.objective_score is not None and session.max_objective_marks is not None
            else ""
        )
        activity_items.append(
            (
                ts,
                RecentActivityOut(
                    id=session.id,
                    activity_type="test_submitted",
                    result="completed",
                    question_id=None,
                    chapter_id=session.chapter_id,
                    chapter_title=chapter_title,
                    question_prompt=f"{session.title} — objective score {score_text}".strip(" —"),
                    created_at=ts,
                ),
            )
        )
    activity_items.sort(key=lambda item: item[0], reverse=True)
    recent_activity = [item[1] for item in activity_items[:10]]

    # ---- recent tests ----
    recent_tests: list[TestHistoryOut] = []
    for session in sessions[:8]:
        chapter_title = None
        if session.chapter_id:
            chapter = chapter_repo.get(db, session.chapter_id)
            chapter_title = chapter.title if chapter else None
        recent_tests.append(
            TestHistoryOut(
                id=session.id,
                title=session.title,
                status=session.status,
                chapter_title=chapter_title,
                question_count=session.question_count,
                objective_score=session.objective_score,
                max_objective_marks=session.max_objective_marks,
                started_at=session.started_at,
                submitted_at=session.submitted_at,
                written_got_it=sum(1 for r in session.responses if r.self_assessment == "got_it"),
                written_need_practice=sum(1 for r in session.responses if r.self_assessment == "need_practice"),
            )
        )

    return ProgressOverviewOut(
        chapters_studied=len(studied_chapters),
        chapters_available=len(published_pairs),
        questions_learned=sum(1 for r in active_rows if r.status == ProgressStatus.LEARNED),
        questions_needing_practice=sum(1 for r in active_rows if r.status == ProgressStatus.NEEDS_PRACTICE),
        total_published_questions=len(published_questions),
        tests_completed=len(submitted),
        tests_in_progress=len(in_progress),
        mcq_correct=mcq_correct,
        mcq_answered=mcq_answered,
        mcq_accuracy=_accuracy(mcq_correct, mcq_answered),
        fill_blank_correct=fill_correct,
        fill_blank_answered=fill_answered,
        fill_blank_accuracy=_accuracy(fill_correct, fill_answered),
        best_score=best_score,
        average_score=average_score,
        written_self_assessment=WrittenSelfAssessmentOut(got_it=written_got_it, need_practice=written_need),
        chapter_progress=chapter_progress,
        recent_activity=recent_activity,
        recent_tests=recent_tests,
    )
