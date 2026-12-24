from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class ChapterProgressOut(BaseModel):
    chapter_id: UUID
    chapter_number: int
    title: str
    textbook_title: str
    total_questions: int
    learned: int
    needs_practice: int
    learning: int
    studied: bool
    last_studied_at: datetime | None = None


class RecentActivityOut(BaseModel):
    id: UUID
    activity_type: str
    result: str
    question_id: UUID | None = None
    chapter_id: UUID | None = None
    chapter_title: str | None = None
    question_prompt: str | None = None
    created_at: datetime


class TestHistoryOut(BaseModel):
    id: UUID
    title: str
    status: str
    chapter_title: str | None = None
    question_count: int
    objective_score: float | None = None
    max_objective_marks: float | None = None
    started_at: datetime
    submitted_at: datetime | None = None
    written_got_it: int = 0
    written_need_practice: int = 0


class WrittenSelfAssessmentOut(BaseModel):
    got_it: int = 0
    need_practice: int = 0


class ProgressOverviewOut(BaseModel):
    chapters_studied: int
    chapters_available: int
    questions_learned: int
    questions_needing_practice: int
    total_published_questions: int
    tests_completed: int
    tests_in_progress: int
    mcq_correct: int
    mcq_answered: int
    mcq_accuracy: float | None = None
    fill_blank_correct: int = 0
    fill_blank_answered: int = 0
    fill_blank_accuracy: float | None = None
    best_score: float | None = None
    average_score: float | None = None
    written_self_assessment: WrittenSelfAssessmentOut
    chapter_progress: list[ChapterProgressOut] = []
    recent_activity: list[RecentActivityOut] = []
    recent_tests: list[TestHistoryOut] = []
