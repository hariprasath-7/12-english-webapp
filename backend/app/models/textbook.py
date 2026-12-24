"""Textbook, chapter and chapter content models."""

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class TextbookStatus:
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    PROCESSED = "processed"
    FAILED = "failed"


class ChapterStatus:
    DRAFT = "draft"
    PUBLISHED = "published"


class ContentType:
    SUMMARY = "summary"
    SECTION = "section"
    NOTES = "notes"
    INTRO = "intro"


class Textbook(Base, TimestampMixin):
    __tablename__ = "textbooks"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    subject: Mapped[str] = mapped_column(String(100), nullable=False, default="English", server_default="English")
    grade: Mapped[str] = mapped_column(String(20), nullable=False, default="12", server_default="12")
    board: Mapped[str] = mapped_column(String(120), nullable=False, default="Tamil Nadu State Board (Samacheer Kalvi)")
    edition: Mapped[str | None] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text)
    original_filename: Mapped[str] = mapped_column(String(300), nullable=False)
    storage_path: Mapped[str] = mapped_column(String(600), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    checksum: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    page_count: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=TextbookStatus.UPLOADED, server_default=TextbookStatus.UPLOADED
    )
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True
    )

    chapters = relationship("Chapter", back_populates="textbook", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint("status IN ('uploaded', 'processing', 'processed', 'failed')", name="ck_textbooks_status"),
    )


class Chapter(Base, TimestampMixin):
    __tablename__ = "chapters"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    textbook_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("textbooks.id", ondelete="CASCADE"), nullable=False, index=True
    )
    chapter_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    start_page: Mapped[int | None] = mapped_column(Integer)
    end_page: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=ChapterStatus.DRAFT, server_default=ChapterStatus.DRAFT
    )

    textbook = relationship("Textbook", back_populates="chapters")
    content_sections = relationship(
        "ChapterContent",
        back_populates="chapter",
        cascade="all, delete-orphan",
        order_by="ChapterContent.order_index",
    )
    questions = relationship("Question", back_populates="chapter", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint("status IN ('draft', 'published')", name="ck_chapters_status"),
        CheckConstraint("chapter_number >= 0", name="ck_chapters_number"),
        Index("ix_chapters_textbook_number", "textbook_id", "chapter_number"),
    )


class ChapterContent(Base, TimestampMixin):
    __tablename__ = "chapter_content"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    chapter_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False, index=True
    )
    content_type: Mapped[str] = mapped_column(String(20), nullable=False, default=ContentType.SECTION)
    title: Mapped[str | None] = mapped_column(String(300))
    content_en: Mapped[str] = mapped_column(Text, nullable=False)
    content_ta: Mapped[str | None] = mapped_column(Text)
    source_page_start: Mapped[int | None] = mapped_column(Integer)
    source_page_end: Mapped[int | None] = mapped_column(Integer)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")

    chapter = relationship("Chapter", back_populates="content_sections")

    __table_args__ = (
        CheckConstraint("content_type IN ('summary', 'section', 'notes', 'intro')", name="ck_chapter_content_type"),
        Index("ix_chapter_content_chapter_order", "chapter_id", "order_index"),
    )
