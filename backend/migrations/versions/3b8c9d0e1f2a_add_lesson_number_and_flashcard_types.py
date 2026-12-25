"""add lesson_number on vocabulary_words and flashcard activity types

Revision ID: 3b8c9d0e1f2a
Revises: 2a7b8c9d0e1f
Create Date: 2026-12-25 12:58:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "3b8c9d0e1f2a"
down_revision: Union[str, None] = "2a7b8c9d0e1f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

NEW_ACTIVITY_CHECK = (
    "activity_type IN ('synonym_mcq', 'synonym_match', 'meaning_mcq', 'spelling', "
    "'flashcard_got_it', 'flashcard_need_practice')"
)
OLD_ACTIVITY_CHECK = "activity_type IN ('synonym_mcq', 'synonym_match', 'meaning_mcq', 'spelling')"


def upgrade() -> None:
    with op.batch_alter_table("vocabulary_words") as batch_op:
        batch_op.add_column(sa.Column("lesson_number", sa.Integer(), nullable=True))
        batch_op.create_index("ix_vocabulary_words_lesson_number", ["lesson_number"], unique=False)
        batch_op.create_check_constraint(
            "ck_vocabulary_words_lesson_number",
            "lesson_number IS NULL OR (lesson_number >= 1 AND lesson_number <= 6)",
        )

    with op.batch_alter_table("vocabulary_attempts") as batch_op:
        batch_op.drop_constraint("ck_vocabulary_attempts_activity_type", type_="check")
        batch_op.alter_column(
            "activity_type",
            existing_type=sa.String(length=20),
            type_=sa.String(length=30),
            existing_nullable=False,
        )
        batch_op.create_check_constraint("ck_vocabulary_attempts_activity_type", NEW_ACTIVITY_CHECK)


def downgrade() -> None:
    with op.batch_alter_table("vocabulary_attempts") as batch_op:
        batch_op.drop_constraint("ck_vocabulary_attempts_activity_type", type_="check")
        batch_op.alter_column(
            "activity_type",
            existing_type=sa.String(length=30),
            type_=sa.String(length=20),
            existing_nullable=False,
        )
        batch_op.create_check_constraint("ck_vocabulary_attempts_activity_type", OLD_ACTIVITY_CHECK)

    with op.batch_alter_table("vocabulary_words") as batch_op:
        batch_op.drop_constraint("ck_vocabulary_words_lesson_number", type_="check")
        batch_op.drop_index("ix_vocabulary_words_lesson_number")
        batch_op.drop_column("lesson_number")
