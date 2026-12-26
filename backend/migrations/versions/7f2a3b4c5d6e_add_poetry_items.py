"""add poetry_items table for Q.21-26 Poem Q&A, Figures of Speech, and Q.31-33 ERC

Revision ID: 7f2a3b4c5d6e
Revises: 6e1f2a3b4c5d
Create Date: 2026-12-26 23:20:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "7f2a3b4c5d6e"
down_revision: Union[str, None] = "6e1f2a3b4c5d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "poetry_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=100), nullable=False),
        sa.Column("poem_number", sa.Integer(), nullable=False),
        sa.Column("poem_title", sa.String(length=160), nullable=False),
        sa.Column("poet", sa.String(length=160), nullable=False),
        sa.Column("item_type", sa.String(length=20), nullable=False),
        sa.Column("order_index", sa.Integer(), server_default="0", nullable=False),
        sa.Column("stanza_label", sa.String(length=20), nullable=True),
        sa.Column("prompt_line", sa.Text(), nullable=False),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("answer_ta", sa.Text(), nullable=True),
        sa.Column("keywords", sa.JSON(), nullable=False),
        sa.Column("options", sa.JSON(), nullable=False),
        sa.Column("answer_chunks", sa.JSON(), nullable=False),
        sa.Column("clue_tip", sa.Text(), nullable=True),
        sa.Column("clue_tip_ta", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="published", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint("item_type IN ('qa', 'figure', 'erc')", name="ck_poetry_items_item_type"),
        sa.CheckConstraint("status IN ('draft', 'published')", name="ck_poetry_items_status"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_poetry_items_slug"), "poetry_items", ["slug"], unique=True)
    op.create_index(op.f("ix_poetry_items_poem_number"), "poetry_items", ["poem_number"], unique=False)
    op.create_index(op.f("ix_poetry_items_item_type"), "poetry_items", ["item_type"], unique=False)
    op.create_index(
        "ix_poetry_items_status_poem_type", "poetry_items", ["status", "poem_number", "item_type"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_poetry_items_status_poem_type", table_name="poetry_items")
    op.drop_index(op.f("ix_poetry_items_item_type"), table_name="poetry_items")
    op.drop_index(op.f("ix_poetry_items_poem_number"), table_name="poetry_items")
    op.drop_index(op.f("ix_poetry_items_slug"), table_name="poetry_items")
    op.drop_table("poetry_items")
