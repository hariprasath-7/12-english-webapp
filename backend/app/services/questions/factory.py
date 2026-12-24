"""Question normalization, dedupe hashing, publish validation and answer matching."""

import hashlib
import re
import unicodedata

from app.models.question import Question, QuestionStatus, QuestionType
from app.models.textbook import ChapterStatus

_ALLOWED_ANSWER_ARTICLE_RE = re.compile(r"^(a|an|the)\s+")
_NON_WORD_RE = re.compile(r"[^\w\u0B80-\u0BFF]+", re.UNICODE)


def normalize_prompt(prompt: str) -> str:
    text = unicodedata.normalize("NFKC", prompt or "").lower()
    text = _NON_WORD_RE.sub(" ", text)
    return re.sub(r"\s+", " ", text).strip()


def prompt_checksum(prompt: str, question_type: str) -> str:
    norm = normalize_prompt(prompt)
    return hashlib.sha256(f"{question_type}:{norm}".encode("utf-8")).hexdigest()


def normalize_answer(text: str) -> str:
    value = unicodedata.normalize("NFKC", text or "").casefold()
    value = _NON_WORD_RE.sub(" ", value)
    value = re.sub(r"\s+", " ", value).strip()
    value = _ALLOWED_ANSWER_ARTICLE_RE.sub("", value)
    return value.strip()


def answers_match(submitted: str, accepted: list[str]) -> bool:
    norm_submitted = normalize_answer(submitted)
    if not norm_submitted:
        return False
    return any(norm_submitted == normalize_answer(candidate) for candidate in accepted if candidate)


def _is_blank(value: str | None) -> bool:
    return not (value or "").strip()


def validation_errors(question: Question, *, chapter_status: str | None = None) -> list[str]:
    """Return every reason why a question cannot be published yet."""
    errors: list[str] = []
    if _is_blank(question.prompt):
        errors.append("Question text is required")
    if _is_blank(question.source_reference) and question.source_page is None:
        errors.append("A source reference (page number or reference) is required")
    if question.marks is None or question.marks <= 0:
        errors.append("Marks must be a positive number")

    qtype = question.question_type
    if qtype == QuestionType.MCQ:
        options = list(question.options or [])
        if len(options) != 4:
            errors.append("MCQ must have exactly four options (A, B, C, D)")
        else:
            labels = sorted(o.option_label for o in options)
            if labels != ["A", "B", "C", "D"]:
                errors.append("MCQ options must be labelled A, B, C and D exactly once")
            correct = [o for o in options if o.is_correct]
            if len(correct) != 1:
                errors.append("MCQ must have exactly one correct option")
            for option in sorted(options, key=lambda o: o.option_label):
                if _is_blank(option.text_en):
                    errors.append(f"Option {option.option_label} text is required")
                if _is_blank(option.explanation_en):
                    errors.append(f"Option {option.option_label} needs an English explanation")
                if _is_blank(option.explanation_ta):
                    errors.append(f"Option {option.option_label} needs a Tamil explanation")
    elif qtype == QuestionType.FILL_BLANK:
        accepted = [a for a in (question.accepted_answers or []) if (a or "").strip()]
        if not accepted and not _is_blank(question.model_answer_en):
            accepted = [question.model_answer_en.strip()]
        if not accepted:
            errors.append("Fill in the blanks needs a correct answer")
        if _is_blank(question.explanation_en):
            errors.append("Fill in the blanks needs a simple English explanation")
        if _is_blank(question.explanation_ta):
            errors.append("Fill in the blanks needs a Tamil explanation")
        if question.options:
            errors.append("Fill in the blanks questions cannot have options")
    elif qtype == QuestionType.WRITTEN:
        if question.marks not in (2, 4):
            errors.append("Written questions must be 2-mark or 4-mark questions")
        if _is_blank(question.model_answer_en):
            errors.append("Written questions need a model answer")
        if _is_blank(question.explanation_en):
            errors.append("Written questions need a simple English explanation")
        if _is_blank(question.explanation_ta):
            errors.append("Written questions need a Tamil explanation")
        if not [k for k in (question.keywords or []) if (k or "").strip()]:
            errors.append("Written questions need important keywords")
        if not [p for p in (question.expected_points or []) if (p or "").strip()]:
            errors.append("Written questions need expected answer points")
        if question.options:
            errors.append("Written questions cannot have options")
    else:
        errors.append("Unknown question type")

    if chapter_status is not None and chapter_status != ChapterStatus.PUBLISHED:
        errors.append("Publish the chapter before publishing its questions")
    _ = QuestionStatus
    return errors


def accepted_answers_for(question: Question) -> list[str]:
    """Canonical accepted answers for fill-in-the-blank questions."""
    answers: list[str] = []
    seen: set[str] = set()
    candidates = list(question.accepted_answers or [])
    for answer in question.answers or []:
        if answer.answer_type == "accepted":
            candidates.append(answer.answer_text)
    if question.model_answer_en:
        candidates.append(question.model_answer_en)
    for candidate in candidates:
        value = (candidate or "").strip()
        key = normalize_answer(value)
        if value and key and key not in seen:
            seen.add(key)
            answers.append(value)
    return answers
