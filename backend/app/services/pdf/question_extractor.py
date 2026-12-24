"""Heuristic extraction of existing textbook exercises (MCQ and written questions).

Extracted items are saved as pending review and never published automatically.
Options extracted from print have no per-option explanations, so an administrator
must complete them before the MCQ can be published.
"""

import re
from dataclasses import dataclass, field

from app.services.pdf.extractor import PageText

MCQ_BLOCK_RE = re.compile(
    r"(?ms)^\s*(\d{1,2})[.)]\s*(?P<prompt>[^\n]{5,300}?\?)\s*\n(?P<options>(?:\s*\(?[a-dA-D][).]\s*[^\n]+\n?){4,5})"
    r"(?:\s*(?:Answer|Ans|Correct answer)\s*[:\-]?\s*\(?([a-dA-D])\)?)?"
)
MCQ_OPTION_RE = re.compile(r"^\s*\(?([a-dA-D])[).]\s*(.+?)\s*$")
NUMBERED_QUESTION_RE = re.compile(r"^\s*(\d{1,2})[.)]\s*(.+\?)\s*$")
SECTION_HEADER_RE = re.compile(
    r"(?i)^\s*(?:[A-Z]\.\s*)?(?:answer|answer\s+the\s+following|answer\s+the\s+following\s+questions?)\b(?P<rest>.*)$"
)
TWO_MARK_HINTS = ("one or two sentence", "two or three sentence", "short answer", "briefly", "one word", "very short")
FOUR_MARK_HINTS = ("paragraph", "100 words", "120 words", "in about", "elaborate", "essay", "detailed")


@dataclass
class ExtractedOption:
    option_label: str
    text_en: str
    is_correct: bool = False


@dataclass
class ExtractedQuestion:
    question_type: str
    prompt: str
    marks: int
    options: list[ExtractedOption] = field(default_factory=list)
    source_page: int | None = None
    source_reference: str | None = None
    accepted_answers: list[str] = field(default_factory=list)
    provenance: str = "textbook"


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def extract_mcqs(pages: list[PageText]) -> list[ExtractedQuestion]:
    found: list[ExtractedQuestion] = []
    seen_prompts: set[str] = set()
    for page in pages:
        for match in MCQ_BLOCK_RE.finditer(page.text):
            prompt = _clean(match.group("prompt"))
            if len(prompt) < 8 or prompt.lower() in seen_prompts:
                continue
            options: list[ExtractedOption] = []
            for line in match.group("options").splitlines():
                opt_match = MCQ_OPTION_RE.match(line.strip())
                if not opt_match:
                    continue
                label = opt_match.group(1).upper()
                text = _clean(opt_match.group(2))
                if not text:
                    continue
                options.append(ExtractedOption(option_label=label, text_en=text))
            # Keep the first four distinct labels A-D
            unique: dict[str, ExtractedOption] = {}
            for opt in options:
                unique.setdefault(opt.option_label, opt)
            if sorted(unique.keys()) != ["A", "B", "C", "D"]:
                continue
            answer_label = (match.group(4) or "").upper()
            ordered = [unique[label] for label in ["A", "B", "C", "D"]]
            if answer_label in unique:
                for opt in ordered:
                    opt.is_correct = opt.option_label == answer_label
            seen_prompts.add(prompt.lower())
            found.append(
                ExtractedQuestion(
                    question_type="mcq",
                    prompt=prompt,
                    marks=1,
                    options=ordered,
                    source_page=page.page_number,
                    source_reference=f"Textbook page {page.page_number}",
                )
            )
    return found


def _marks_for_header(header: str) -> int | None:
    lower = header.lower()
    if any(hint in lower for hint in TWO_MARK_HINTS):
        return 2
    if any(hint in lower for hint in FOUR_MARK_HINTS):
        return 4
    return None


def extract_written(pages: list[PageText]) -> list[ExtractedQuestion]:
    found: list[ExtractedQuestion] = []
    seen_prompts: set[str] = set()
    current_marks: int | None = None

    for page in pages:
        for raw_line in page.text.splitlines():
            line = raw_line.strip()
            if not line:
                continue
            header_match = SECTION_HEADER_RE.match(line)
            if header_match:
                # A header like "Answer the following questions in a paragraph" sets the mark category.
                if "?" not in line:
                    marks = _marks_for_header(line)
                    if marks:
                        current_marks = marks
                    continue
            # Section headers that are part of the same line e.g. "Answer the following in a paragraph:"
            marks_from_line = _marks_for_header(line)
            if marks_from_line and "?" not in line and line.lower().startswith(("answer", "choose", "pick")):
                current_marks = marks_from_line
                continue
            q_match = NUMBERED_QUESTION_RE.match(line)
            if q_match and current_marks:
                prompt = _clean(q_match.group(2))
                if len(prompt) < 8 or prompt.lower() in seen_prompts:
                    continue
                seen_prompts.add(prompt.lower())
                found.append(
                    ExtractedQuestion(
                        question_type="written",
                        prompt=prompt,
                        marks=current_marks,
                        source_page=page.page_number,
                        source_reference=f"Textbook page {page.page_number}",
                    )
                )
    return found


def extract_existing_questions(pages: list[PageText]) -> list[ExtractedQuestion]:
    return [*extract_mcqs(pages), *extract_written(pages)]
