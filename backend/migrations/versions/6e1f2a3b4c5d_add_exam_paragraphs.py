"""add exam_paragraphs and exam_attempts tables

Revision ID: 6e1f2a3b4c5d
Revises: 5d0e1f2a3b4c
Create Date: 2026-12-26 19:00:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "6e1f2a3b4c5d"
down_revision: Union[str, None] = "5d0e1f2a3b4c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "exam_paragraphs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("category", sa.String(length=20), nullable=False),
        sa.Column("question_no", sa.String(length=20), nullable=False),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("author", sa.String(length=160), nullable=True),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("bullets", sa.JSON(), nullable=False),
        sa.Column("moral", sa.Text(), nullable=True),
        sa.Column("moral_ta", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="published", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint("category IN ('prose', 'poem', 'supplementary')", name="ck_exam_paragraphs_category"),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_exam_paragraphs_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_exam_paragraphs_slug"), "exam_paragraphs", ["slug"], unique=True)
    op.create_index(op.f("ix_exam_paragraphs_category"), "exam_paragraphs", ["category"], unique=False)
    op.create_index("ix_exam_paragraphs_status_category", "exam_paragraphs", ["status", "category"], unique=False)

    op.create_table(
        "exam_attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("item_kind", sa.String(length=20), nullable=False),
        sa.Column("item_id", sa.Uuid(), nullable=False),
        sa.Column("activity_type", sa.String(length=30), nullable=False),
        sa.Column("score", sa.Integer(), nullable=True),
        sa.Column("max_score", sa.Integer(), nullable=True),
        sa.Column("is_correct", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint("item_kind IN ('paragraph', 'poetry_qa', 'grammar')", name="ck_exam_attempts_item_kind"),
        sa.ForeignKeyConstraint(["student_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_exam_attempts_student_id"), "exam_attempts", ["student_id"], unique=False)
    op.create_index(op.f("ix_exam_attempts_item_kind"), "exam_attempts", ["item_kind"], unique=False)
    op.create_index(op.f("ix_exam_attempts_item_id"), "exam_attempts", ["item_id"], unique=False)
    op.create_index(op.f("ix_exam_attempts_created_at"), "exam_attempts", ["created_at"], unique=False)
    op.create_index("ix_exam_attempts_student_kind", "exam_attempts", ["student_id", "item_kind"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_exam_attempts_student_kind", table_name="exam_attempts")
    op.drop_index(op.f("ix_exam_attempts_created_at"), table_name="exam_attempts")
    op.drop_index(op.f("ix_exam_attempts_item_id"), table_name="exam_attempts")
    op.drop_index(op.f("ix_exam_attempts_item_kind"), table_name="exam_attempts")
    op.drop_index(op.f("ix_exam_attempts_student_id"), table_name="exam_attempts")
    op.drop_table("exam_attempts")

    op.drop_index("ix_exam_paragraphs_status_category", table_name="exam_paragraphs")
    op.drop_index(op.f("ix_exam_paragraphs_category"), table_name="exam_paragraphs")
    op.drop_index(op.f("ix_exam_paragraphs_slug"), table_name="exam_paragraphs")
    op.drop_table("exam_paragraphs")
