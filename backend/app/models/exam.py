"""Exam practice models: 5-Mark Paragraphs (Phase 1) and shared attempt tracking."""

import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin


class ExamParagraph(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "exam_paragraphs"

    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    # 'prose' (Q.41) | 'poem' (Q.42) | 'supplementary' (Q.43)
    category: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    question_no: Mapped[str] = mapped_column(String(20), nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    author: Mapped[str | None] = mapped_column(String(160))
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    # List of { en, ta, keywords: [...], blank_word, blank_options: [...] }
    bullets: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)
    moral: Mapped[str | None] = mapped_column(Text)
    moral_ta: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint("category IN ('prose', 'poem', 'supplementary')", name="ck_exam_paragraphs_category"),
        CheckConstraint("status IN ('draft', 'published')", name="ck_exam_paragraphs_status"),
        Index("ix_exam_paragraphs_status_category", "status", "category"),
    )


class ExamAttempt(Base, UUIDMixin):
    __tablename__ = "exam_attempts"

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # 'paragraph' | 'poetry_qa' | 'prose_qa' | 'grammar'
    item_kind: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    item_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False, index=True)
    # 'story_card' | 'fill_keyword' | 'put_in_order' | 'self_check' | 'mcq' | 'sentence_build'
    activity_type: Mapped[str] = mapped_column(String(30), nullable=False)
    score: Mapped[int | None] = mapped_column(Integer)
    max_score: Mapped[int | None] = mapped_column(Integer)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )

    __table_args__ = (
        CheckConstraint(
            "item_kind IN ('paragraph', 'poetry_qa', 'prose_qa', 'grammar')",
            name="ck_exam_attempts_item_kind",
        ),
        Index("ix_exam_attempts_student_kind", "student_id", "item_kind"),
    )


class PoetryItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "poetry_items"

    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    poem_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    poem_title: Mapped[str] = mapped_column(String(160), nullable=False)
    poet: Mapped[str] = mapped_column(String(160), nullable=False)
    # 'qa' (Q.21-26) | 'figure' (Figures of speech) | 'erc' (Q.31-33)
    item_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    stanza_label: Mapped[str | None] = mapped_column(String(20))
    prompt_line: Mapped[str] = mapped_column(Text, nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    answer_ta: Mapped[str | None] = mapped_column(Text)
    keywords: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    options: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    answer_chunks: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    clue_tip: Mapped[str | None] = mapped_column(Text)
    clue_tip_ta: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint("item_type IN ('qa', 'figure', 'erc')", name="ck_poetry_items_item_type"),
        CheckConstraint("status IN ('draft', 'published')", name="ck_poetry_items_status"),
        Index("ix_poetry_items_status_poem_type", "status", "poem_number", "item_type"),
    )


class OneMarkItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "one_mark_items"

    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    # One of the 15 PDF topic keys:
    # abbreviation | compound | foreign | blended | british_american | clipped |
    # definition | prefix | suffix | relative_pronoun | idiom | polite |
    # phrasal_verb | singular_plural | syllabification
    topic: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    meaning_ta: Mapped[str | None] = mapped_column(Text)
    group_label: Mapped[str | None] = mapped_column(String(80))
    hint: Mapped[str | None] = mapped_column(Text)
    options: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint("status IN ('draft', 'published')", name="ck_one_mark_items_status"),
        Index("ix_one_mark_items_status_topic", "status", "topic"),
    )


class ProseQaItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "prose_qa_items"

    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    unit_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    unit_title: Mapped[str] = mapped_column(String(160), nullable=False)
    author: Mapped[str | None] = mapped_column(String(160))
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    answer_ta: Mapped[str | None] = mapped_column(Text)
    keywords: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    options: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint("status IN ('draft', 'published')", name="ck_prose_qa_items_status"),
        Index("ix_prose_qa_items_status_unit", "status", "unit_number"),
    )


class GrammarItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "grammar_items"

    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    # 'conditional' (Q.28) | 'voice_rule' (Q.29 formulas) | 'voice' (Q.29) | 'transform' (Q.30)
    topic: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    question_no: Mapped[str] = mapped_column(String(20), nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    group_label: Mapped[str | None] = mapped_column(String(100))
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    instruction: Mapped[str | None] = mapped_column(String(160))
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    explanation_ta: Mapped[str | None] = mapped_column(Text)
    rule_tip: Mapped[str | None] = mapped_column(Text)
    options: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint(
            "topic IN ('conditional', 'voice_rule', 'voice', 'transform')",
            name="ck_grammar_items_topic",
        ),
        CheckConstraint("status IN ('draft', 'published')", name="ck_grammar_items_status"),
        Index("ix_grammar_items_status_topic", "status", "topic"),
    )


class SpotErrorItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "spot_error_items"

    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    # 'articles' | 'prepositions' | 'concord' | 'degrees' | 'plurals' | 'conjunctions' | 'field'
    category: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    incorrect_sentence: Mapped[str] = mapped_column(Text, nullable=False)
    wrong_word: Mapped[str] = mapped_column(String(120), nullable=False)
    right_word: Mapped[str] = mapped_column(String(120), nullable=False)
    corrected_sentence: Mapped[str] = mapped_column(Text, nullable=False)
    explanation_ta: Mapped[str | None] = mapped_column(Text)
    rule_tip: Mapped[str | None] = mapped_column(Text)
    options: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint(
            "category IN ('articles', 'prepositions', 'concord', 'degrees', 'plurals', 'conjunctions', 'field')",
            name="ck_spot_error_items_category",
        ),
        CheckConstraint("status IN ('draft', 'published')", name="ck_spot_error_items_status"),
        Index("ix_spot_error_items_status_category", "status", "category"),
    )
