"""add prose_qa_items and grammar_items tables for Drop 3 (PDF pages 22-25, 27-35)

Revision ID: 9b4c5d6e7f80
Revises: 8a3b4c5d6e7f
Create Date: 2026-12-28 11:50:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "9b4c5d6e7f80"
down_revision: Union[str, None] = "8a3b4c5d6e7f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "prose_qa_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("unit_number", sa.Integer(), nullable=False),
        sa.Column("unit_title", sa.String(length=160), nullable=False),
        sa.Column("author", sa.String(length=160), nullable=True),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("answer_ta", sa.Text(), nullable=True),
        sa.Column("keywords", sa.JSON(), nullable=False),
        sa.Column("options", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="published", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_prose_qa_items_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_prose_qa_items_slug"), "prose_qa_items", ["slug"], unique=True)
    op.create_index(op.f("ix_prose_qa_items_unit_number"), "prose_qa_items", ["unit_number"], unique=False)
    op.create_index("ix_prose_qa_items_status_unit", "prose_qa_items", ["status", "unit_number"], unique=False)

    op.create_table(
        "grammar_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("topic", sa.String(length=40), nullable=False),
        sa.Column("question_no", sa.String(length=20), nullable=False),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column("group_label", sa.String(length=100), nullable=True),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("instruction", sa.String(length=160), nullable=True),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("explanation_ta", sa.Text(), nullable=True),
        sa.Column("rule_tip", sa.Text(), nullable=True),
        sa.Column("options", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="published", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint(
            "topic IN ('conditional', 'voice_rule', 'voice', 'transform')",
            name="ck_grammar_items_topic",
        ),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_grammar_items_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_grammar_items_slug"), "grammar_items", ["slug"], unique=True)
    op.create_index(op.f("ix_grammar_items_topic"), "grammar_items", ["topic"], unique=False)
    op.create_index("ix_grammar_items_status_topic", "grammar_items", ["status", "topic"], unique=False)

    with op.batch_alter_table("exam_attempts") as batch_op:
        batch_op.drop_constraint("ck_exam_attempts_item_kind", type_="check")
        batch_op.create_check_constraint(
            "ck_exam_attempts_item_kind",
            "item_kind IN ('paragraph', 'poetry_qa', 'prose_qa', 'grammar')",
        )


def downgrade() -> None:
    with op.batch_alter_table("exam_attempts") as batch_op:
        batch_op.drop_constraint("ck_exam_attempts_item_kind", type_="check")
        batch_op.create_check_constraint(
            "ck_exam_attempts_item_kind",
            "item_kind IN ('paragraph', 'poetry_qa', 'grammar')",
        )

    op.drop_index("ix_grammar_items_status_topic", table_name="grammar_items")
    op.drop_index(op.f("ix_grammar_items_topic"), table_name="grammar_items")
    op.drop_index(op.f("ix_grammar_items_slug"), table_name="grammar_items")
    op.drop_table("grammar_items")

    op.drop_index("ix_prose_qa_items_status_unit", table_name="prose_qa_items")
    op.drop_index(op.f("ix_prose_qa_items_unit_number"), table_name="prose_qa_items")
    op.drop_index(op.f("ix_prose_qa_items_slug"), table_name="prose_qa_items")
    op.drop_table("prose_qa_items")
