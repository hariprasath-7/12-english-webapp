"""phase 1: student management and vocabulary tables

Revision ID: 2a7b8c9d0e1f
Revises: 151fa5f075c8
Create Date: 2026-12-25 12:10:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "2a7b8c9d0e1f"
down_revision: Union[str, None] = "151fa5f075c8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("profiles", sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False))

    op.create_table(
        "pre_registered_students",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("full_name", sa.String(length=200), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("linked_profile_id", sa.Uuid(), nullable=True),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["created_by"], ["profiles.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["linked_profile_id"], ["profiles.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_pre_registered_students_email"), "pre_registered_students", ["email"], unique=True)
    op.create_index(
        op.f("ix_pre_registered_students_linked_profile_id"),
        "pre_registered_students",
        ["linked_profile_id"],
        unique=False,
    )

    op.create_table(
        "vocabulary_words",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("word", sa.String(length=120), nullable=False),
        sa.Column("meaning_en", sa.Text(), nullable=False),
        sa.Column("meaning_ta", sa.Text(), nullable=True),
        sa.Column("synonyms", sa.JSON(), nullable=False),
        sa.Column("example_sentence", sa.Text(), nullable=True),
        sa.Column("difficulty", sa.String(length=10), server_default="easy", nullable=False),
        sa.Column("chapter_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="draft", nullable=False),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint("difficulty IN ('easy', 'medium', 'hard')", name="ck_vocabulary_words_difficulty"),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_vocabulary_words_status"),
        sa.ForeignKeyConstraint(["chapter_id"], ["chapters.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by"], ["profiles.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_vocabulary_words_word"), "vocabulary_words", ["word"], unique=False)
    op.create_index(op.f("ix_vocabulary_words_chapter_id"), "vocabulary_words", ["chapter_id"], unique=False)
    op.create_index("ix_vocabulary_words_status_difficulty", "vocabulary_words", ["status", "difficulty"], unique=False)

    op.create_table(
        "vocabulary_attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("word_id", sa.Uuid(), nullable=False),
        sa.Column("activity_type", sa.String(length=20), nullable=False),
        sa.Column("submitted_answer", sa.Text(), nullable=True),
        sa.Column("is_correct", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint(
            "activity_type IN ('synonym_mcq', 'synonym_match', 'meaning_mcq', 'spelling')",
            name="ck_vocabulary_attempts_activity_type",
        ),
        sa.ForeignKeyConstraint(["student_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["word_id"], ["vocabulary_words.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_vocabulary_attempts_student_id"), "vocabulary_attempts", ["student_id"], unique=False)
    op.create_index(op.f("ix_vocabulary_attempts_word_id"), "vocabulary_attempts", ["word_id"], unique=False)
    op.create_index(
        "ix_vocabulary_attempts_student_activity", "vocabulary_attempts", ["student_id", "activity_type"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_vocabulary_attempts_student_activity", table_name="vocabulary_attempts")
    op.drop_index(op.f("ix_vocabulary_attempts_word_id"), table_name="vocabulary_attempts")
    op.drop_index(op.f("ix_vocabulary_attempts_student_id"), table_name="vocabulary_attempts")
    op.drop_table("vocabulary_attempts")

    op.drop_index("ix_vocabulary_words_status_difficulty", table_name="vocabulary_words")
    op.drop_index(op.f("ix_vocabulary_words_chapter_id"), table_name="vocabulary_words")
    op.drop_index(op.f("ix_vocabulary_words_word"), table_name="vocabulary_words")
    op.drop_table("vocabulary_words")

    op.drop_index(op.f("ix_pre_registered_students_linked_profile_id"), table_name="pre_registered_students")
    op.drop_index(op.f("ix_pre_registered_students_email"), table_name="pre_registered_students")
    op.drop_table("pre_registered_students")

    op.drop_column("profiles", "is_active")
