"""add example_sentence_ta column to vocabulary_words

Revision ID: 4c9d0e1f2a3b
Revises: 3b8c9d0e1f2a
Create Date: 2026-12-25 14:25:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "4c9d0e1f2a3b"
down_revision: Union[str, None] = "3b8c9d0e1f2a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("vocabulary_words") as batch_op:
        batch_op.add_column(sa.Column("example_sentence_ta", sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("vocabulary_words") as batch_op:
        batch_op.drop_column("example_sentence_ta")
