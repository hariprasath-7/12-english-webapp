"""add spot_error_items table for Drop 4 (PDF pages 46-49)

Revision ID: ac5d6e7f8091
Revises: 9b4c5d6e7f80
Create Date: 2026-12-28 13:00:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "ac5d6e7f8091"
down_revision: Union[str, None] = "9b4c5d6e7f80"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "spot_error_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column("incorrect_sentence", sa.Text(), nullable=False),
        sa.Column("wrong_word", sa.String(length=120), nullable=False),
        sa.Column("right_word", sa.String(length=120), nullable=False),
        sa.Column("corrected_sentence", sa.Text(), nullable=False),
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
            "category IN ('articles', 'prepositions', 'concord', 'degrees', 'plurals', 'conjunctions', 'field')",
            name="ck_spot_error_items_category",
        ),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_spot_error_items_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_spot_error_items_slug"), "spot_error_items", ["slug"], unique=True)
    op.create_index(op.f("ix_spot_error_items_category"), "spot_error_items", ["category"], unique=False)
    op.create_index("ix_spot_error_items_status_category", "spot_error_items", ["status", "category"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_spot_error_items_status_category", table_name="spot_error_items")
    op.drop_index(op.f("ix_spot_error_items_category"), table_name="spot_error_items")
    op.drop_index(op.f("ix_spot_error_items_slug"), table_name="spot_error_items")
    op.drop_table("spot_error_items")
