"""Chapter detection and section organisation from extracted PDF pages."""

import re
from dataclasses import dataclass, field

from app.services.pdf.extractor import PageText

UNIT_HEADING_RE = re.compile(r"^\s*(?:UNIT|Unit|CHAPTER|Chapter)\s+(\d{1,2})\s*(?:[:\-–—.]\s*|\s+)?(.{0,120}?)\s*$")
MAX_SECTION_CHARS = 6000
TOC_LINE_RE = re.compile(r"\.{3,}\s*\d+\s*$")


@dataclass
class DetectedChapter:
    chapter_number: int
    title: str
    start_page: int
    end_page: int
    pages: list[PageText] = field(default_factory=list)


@dataclass
class DetectedSection:
    title: str | None
    content_en: str
    source_page_start: int
    source_page_end: int


def _looks_like_toc(text: str) -> bool:
    lines = [line for line in text.splitlines() if line.strip()]
    if not lines:
        return False
    toc_lines = sum(1 for line in lines if TOC_LINE_RE.search(line))
    heading_lines = sum(1 for line in lines if UNIT_HEADING_RE.match(line))
    return heading_lines >= 2 or (toc_lines >= 3 and heading_lines >= 1)


def _find_heading(page: PageText) -> tuple[int, str] | None:
    if _looks_like_toc(page.text):
        return None
    for line in page.text.splitlines():
        match = UNIT_HEADING_RE.match(line.strip())
        if match:
            number = int(match.group(1))
            title = re.sub(r"\s+", " ", match.group(2) or "").strip(" .:-–—")
            return number, title
    return None


def detect_chapters(pages: list[PageText]) -> list[DetectedChapter]:
    """Detect chapter boundaries while preserving source page numbers.

    Falls back to one chapter covering the whole book when no headings are found.
    """
    headings: list[tuple[int, int, str]] = []  # (page_number, chapter_number, title)
    seen_numbers: set[int] = set()
    for page in pages:
        found = _find_heading(page)
        if found:
            number, title = found
            if number in seen_numbers:
                continue
            seen_numbers.add(number)
            headings.append((page.page_number, number, title))

    if not headings:
        if not pages:
            return []
        return [
            DetectedChapter(
                chapter_number=1,
                title="Full Textbook",
                start_page=pages[0].page_number,
                end_page=pages[-1].page_number,
                pages=list(pages),
            )
        ]

    headings.sort(key=lambda h: h[0])
    chapters: list[DetectedChapter] = []
    last_page = pages[-1].page_number
    for idx, (start_page, number, title) in enumerate(headings):
        end_page = headings[idx + 1][0] - 1 if idx + 1 < len(headings) else last_page
        if end_page < start_page:
            end_page = start_page
        chapter_pages = [p for p in pages if start_page <= p.page_number <= end_page]
        chapters.append(
            DetectedChapter(
                chapter_number=number,
                title=title or f"Unit {number}",
                start_page=start_page,
                end_page=end_page,
                pages=chapter_pages,
            )
        )
    return chapters


_HEADING_LINE_RE = re.compile(r"^[A-Z][A-Za-z0-9 ,'’\-:]{4,80}$")


def organise_sections(chapter: DetectedChapter) -> list[DetectedSection]:
    """Group chapter pages into readable sections without losing page references."""
    sections: list[DetectedSection] = []
    buffer_text: list[str] = []
    buffer_start: int | None = None
    buffer_end: int | None = None
    buffer_len = 0

    def flush() -> None:
        nonlocal buffer_text, buffer_start, buffer_end, buffer_len
        if buffer_text and buffer_start is not None:
            content = "\n\n".join(buffer_text).strip()
            if content:
                sections.append(
                    DetectedSection(
                        title=None,
                        content_en=content,
                        source_page_start=buffer_start,
                        source_page_end=buffer_end or buffer_start,
                    )
                )
        buffer_text = []
        buffer_start = None
        buffer_end = None
        buffer_len = 0

    for page in chapter.pages:
        text = page.text.strip()
        if not text:
            continue
        if sections and buffer_text and buffer_len + len(text) > MAX_SECTION_CHARS:
            flush()
        if not buffer_text:
            buffer_start = page.page_number
        buffer_text.append(text)
        buffer_end = page.page_number
        buffer_len += len(text)
        if buffer_len >= MAX_SECTION_CHARS:
            flush()
    flush()

    # If a chapter produced no usable text, keep an explicit placeholder section is avoided:
    # the admin will see zero content sections and can add them manually.
    return sections


_ = _HEADING_LINE_RE
