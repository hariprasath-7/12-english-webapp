"""add one_mark_items table for all 15 PDF One-Mark topics (pages 4-14)

Revision ID: 8a3b4c5d6e7f
Revises: 7f2a3b4c5d6e
Create Date: 2026-12-28 11:15:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "8a3b4c5d6e7f"
down_revision: Union[str, None] = "7f2a3b4c5d6e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "one_mark_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("topic", sa.String(length=40), nullable=False),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("meaning_ta", sa.Text(), nullable=True),
        sa.Column("group_label", sa.String(length=80), nullable=True),
        sa.Column("hint", sa.Text(), nullable=True),
        sa.Column("options", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="published", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_one_mark_items_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_one_mark_items_slug"), "one_mark_items", ["slug"], unique=True)
    op.create_index(op.f("ix_one_mark_items_topic"), "one_mark_items", ["topic"], unique=False)
    op.create_index("ix_one_mark_items_status_topic", "one_mark_items", ["status", "topic"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_one_mark_items_status_topic", table_name="one_mark_items")
    op.drop_index(op.f("ix_one_mark_items_topic"), table_name="one_mark_items")
    op.drop_index(op.f("ix_one_mark_items_slug"), table_name="one_mark_items")
    op.drop_table("one_mark_items")
