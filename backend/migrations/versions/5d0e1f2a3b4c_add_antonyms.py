"""add antonym_words and antonym_attempts tables

Revision ID: 5d0e1f2a3b4c
Revises: 4c9d0e1f2a3b
Create Date: 2026-12-26 16:40:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "5d0e1f2a3b4c"
down_revision: Union[str, None] = "4c9d0e1f2a3b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "antonym_words",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("word", sa.String(length=120), nullable=False),
        sa.Column("antonyms", sa.JSON(), nullable=False),
        sa.Column("antonym_display", sa.String(length=200), nullable=False),
        sa.Column("meaning_en", sa.Text(), nullable=False),
        sa.Column("meaning_ta", sa.Text(), nullable=True),
        sa.Column("antonym_meaning_en", sa.Text(), nullable=True),
        sa.Column("antonym_meaning_ta", sa.Text(), nullable=True),
        sa.Column("example_sentence", sa.Text(), nullable=True),
        sa.Column("example_sentence_ta", sa.Text(), nullable=True),
        sa.Column("prefix_tip", sa.String(length=200), nullable=True),
        sa.Column("pdf_note", sa.Text(), nullable=True),
        sa.Column("set_number", sa.Integer(), nullable=False),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column("lesson_number", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="published", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_antonym_words_status"),
        sa.CheckConstraint("set_number >= 1", name="ck_antonym_words_set_number"),
        sa.CheckConstraint(
            "lesson_number IS NULL OR (lesson_number >= 1 AND lesson_number <= 6)",
            name="ck_antonym_words_lesson_number",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_antonym_words_word"), "antonym_words", ["word"], unique=False)
    op.create_index(op.f("ix_antonym_words_set_number"), "antonym_words", ["set_number"], unique=False)
    op.create_index(op.f("ix_antonym_words_lesson_number"), "antonym_words", ["lesson_number"], unique=False)
    op.create_index("ix_antonym_words_status_set", "antonym_words", ["status", "set_number"], unique=False)

    op.create_table(
        "antonym_attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("antonym_id", sa.Uuid(), nullable=False),
        sa.Column("activity_type", sa.String(length=30), nullable=False),
        sa.Column("submitted_answer", sa.Text(), nullable=True),
        sa.Column("is_correct", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint(
            "activity_type IN ('antonym_mcq', 'antonym_match', 'flashcard_got_it', 'flashcard_need_practice')",
            name="ck_antonym_attempts_activity_type",
        ),
        sa.ForeignKeyConstraint(["student_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["antonym_id"], ["antonym_words.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_antonym_attempts_student_id"), "antonym_attempts", ["student_id"], unique=False)
    op.create_index(op.f("ix_antonym_attempts_antonym_id"), "antonym_attempts", ["antonym_id"], unique=False)
    op.create_index(op.f("ix_antonym_attempts_created_at"), "antonym_attempts", ["created_at"], unique=False)
    op.create_index(
        "ix_antonym_attempts_student_activity", "antonym_attempts", ["student_id", "activity_type"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_antonym_attempts_student_activity", table_name="antonym_attempts")
    op.drop_index(op.f("ix_antonym_attempts_created_at"), table_name="antonym_attempts")
    op.drop_index(op.f("ix_antonym_attempts_antonym_id"), table_name="antonym_attempts")
    op.drop_index(op.f("ix_antonym_attempts_student_id"), table_name="antonym_attempts")
    op.drop_table("antonym_attempts")

    op.drop_index("ix_antonym_words_status_set", table_name="antonym_words")
    op.drop_index(op.f("ix_antonym_words_lesson_number"), table_name="antonym_words")
    op.drop_index(op.f("ix_antonym_words_set_number"), table_name="antonym_words")
    op.drop_index(op.f("ix_antonym_words_word"), table_name="antonym_words")
    op.drop_table("antonym_words")
