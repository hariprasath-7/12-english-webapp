"""add pyq_papers, pyq_questions, and pyq_attempts tables

Revision ID: bd6e7f8091a2
Revises: ac5d6e7f8091
Create Date: 2026-12-29 14:00:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "bd6e7f8091a2"
down_revision: Union[str, None] = "ac5d6e7f8091"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "pyq_papers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("paper_code", sa.String(length=20), nullable=True),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("subject", sa.String(length=60), server_default="English", nullable=False),
        sa.Column("max_marks", sa.Integer(), server_default="90", nullable=False),
        sa.Column("duration_minutes", sa.Integer(), server_default="180", nullable=False),
        sa.Column("instructions", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="published", nullable=False),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_pyq_papers_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_pyq_papers_slug"), "pyq_papers", ["slug"], unique=True)
    op.create_index(op.f("ix_pyq_papers_year"), "pyq_papers", ["year"], unique=False)
    op.create_index("ix_pyq_papers_status", "pyq_papers", ["status", "order_index"], unique=False)

    op.create_table(
        "pyq_questions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("paper_id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("part", sa.String(length=20), nullable=False),
        sa.Column("section", sa.String(length=20), nullable=True),
        sa.Column("section_title", sa.Text(), nullable=True),
        sa.Column("section_instruction", sa.Text(), nullable=True),
        sa.Column("q_number", sa.Integer(), nullable=False),
        sa.Column("sub_label", sa.String(length=10), nullable=True),
        sa.Column("choice_group", sa.String(length=40), nullable=True),
        sa.Column("required_count", sa.Integer(), nullable=True),
        sa.Column("question_type", sa.String(length=30), nullable=False),
        sa.Column("marks", sa.Integer(), nullable=False),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("passage_or_lines", sa.Text(), nullable=True),
        sa.Column("underlined_text", sa.String(length=160), nullable=True),
        sa.Column("chart_data", sa.JSON(), nullable=True),
        sa.Column("options", sa.JSON(), nullable=False),
        sa.Column("correct_option", sa.String(length=5), nullable=True),
        sa.Column("model_answer", sa.Text(), server_default="", nullable=False),
        sa.Column("keywords", sa.JSON(), nullable=False),
        sa.Column("explanation_en", sa.Text(), nullable=True),
        sa.Column("explanation_ta", sa.Text(), nullable=True),
        sa.Column("topic_tag", sa.String(length=60), nullable=True),
        sa.Column("board_note", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="published", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["paper_id"], ["pyq_papers.id"], ondelete="CASCADE"),
        sa.CheckConstraint("part IN ('PART_I', 'PART_II', 'PART_III', 'PART_IV')", name="ck_pyq_questions_part"),
        sa.CheckConstraint(
            "question_type IN ('mcq', 'poem_lines', 'transform', 'erc', 'short', 'skill', 'paragraph', 'summary', 'letter', 'spot_error', 'story', 'comprehension')",
            name="ck_pyq_questions_type",
        ),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_pyq_questions_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_pyq_questions_slug"), "pyq_questions", ["slug"], unique=True)
    op.create_index("ix_pyq_questions_paper_order", "pyq_questions", ["paper_id", "order_index"], unique=False)
    op.create_index("ix_pyq_questions_paper_part", "pyq_questions", ["paper_id", "part"], unique=False)
    op.create_index("ix_pyq_questions_choice_group", "pyq_questions", ["paper_id", "choice_group"], unique=False)

    op.create_table(
        "pyq_attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("paper_id", sa.Uuid(), nullable=False),
        sa.Column("mode", sa.String(length=20), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="in_progress", nullable=False),
        sa.Column("answers", sa.JSON(), nullable=False),
        sa.Column("part_i_score", sa.Integer(), nullable=True),
        sa.Column("self_score", sa.Numeric(precision=5, scale=1), nullable=True),
        sa.Column("total_score", sa.Numeric(precision=5, scale=1), nullable=True),
        sa.Column("max_score", sa.Integer(), server_default="90", nullable=False),
        sa.Column("remaining_seconds", sa.Integer(), nullable=True),
        sa.Column(
            "started_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["paper_id"], ["pyq_papers.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["student_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "mode IN ('exam', 'practice', 'part_I', 'part_II', 'part_III', 'part_IV')",
            name="ck_pyq_attempts_mode",
        ),
        sa.CheckConstraint("status IN ('in_progress', 'submitted')", name="ck_pyq_attempts_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_pyq_attempts_student_paper", "pyq_attempts", ["student_id", "paper_id", "updated_at"], unique=False
    )
    op.create_index("ix_pyq_attempts_status", "pyq_attempts", ["student_id", "status"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_pyq_attempts_status", table_name="pyq_attempts")
    op.drop_index("ix_pyq_attempts_student_paper", table_name="pyq_attempts")
    op.drop_table("pyq_attempts")

    op.drop_index("ix_pyq_questions_choice_group", table_name="pyq_questions")
    op.drop_index("ix_pyq_questions_paper_part", table_name="pyq_questions")
    op.drop_index("ix_pyq_questions_paper_order", table_name="pyq_questions")
    op.drop_index(op.f("ix_pyq_questions_slug"), table_name="pyq_questions")
    op.drop_table("pyq_questions")

    op.drop_index("ix_pyq_papers_status", table_name="pyq_papers")
    op.drop_index(op.f("ix_pyq_papers_year"), table_name="pyq_papers")
    op.drop_index(op.f("ix_pyq_papers_slug"), table_name="pyq_papers")
    op.drop_table("pyq_papers")
