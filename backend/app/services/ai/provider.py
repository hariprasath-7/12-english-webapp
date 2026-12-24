"""Configurable AI providers that return JSON question drafts."""

import json
import re
from abc import ABC, abstractmethod

import httpx

from app.core.config import Settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class ProviderNotConfigured(Exception):
    pass


class ProviderRequestError(Exception):
    pass


SYSTEM_PROMPT = """You are an experienced English teacher for Tamil Nadu State Board (Samacheer Kalvi)
12th Standard students. The student finds English difficult, so every explanation must be written in
very simple English, and every explanation must also be provided in simple Tamil.

Create practice questions ONLY from the supplied textbook chapter text. Never invent textbook facts, never claim
questions are official examination questions, and cite the source page for every question using the page markers
given in the text.

Return ONLY valid JSON with this shape:
{
  "questions": [
    {
      "question_type": "mcq",
      "prompt": "question text",
      "prompt_ta": "optional Tamil translation of the question",
      "marks": 1,
      "difficulty": "easy|medium|hard",
      "is_important": false,
      "explanation_en": "simple English explanation of the correct answer",
      "explanation_ta": "simple Tamil explanation",
      "options": [
        {"option_label": "A", "text_en": "...", "explanation_en": "why A", "explanation_ta": "...", "is_correct": true},
        {"option_label": "B", "text_en": "...", "explanation_en": "...", "explanation_ta": "...", "is_correct": false},
        {"option_label": "C", "...": "..."},
        {"option_label": "D", "...": "..."}
      ],
      "source_page": 12,
      "source_reference": "Textbook page 12"
    },
    {
      "question_type": "fill_blank",
      "prompt": "A sentence with a ______ for the missing word.",
      "marks": 1,
      "difficulty": "easy",
      "is_important": false,
      "explanation_en": "simple English explanation",
      "explanation_ta": "Tamil explanation",
      "model_answer_en": "correct word or phrase",
      "accepted_answers": ["correct word or phrase", "accepted alternative"],
      "source_page": 12,
      "source_reference": "Textbook page 12"
    },
    {
      "question_type": "written",
      "prompt": "question text",
      "marks": 2,
      "difficulty": "medium",
      "is_important": false,
      "explanation_en": "simple English explanation",
      "explanation_ta": "Tamil explanation",
      "model_answer_en": "full model answer",
      "model_answer_ta": "Tamil model answer",
      "keywords": ["keyword1", "keyword2"],
      "expected_points": ["point 1", "point 2"],
      "source_page": 12,
      "source_reference": "Textbook page 12"
    }
  ]
}

Rules:
- MCQ: exactly four options labelled A, B, C, D; exactly one is_correct true;
  EVERY option needs explanation_en AND explanation_ta.
- Fill in the blanks: include the correct answer in model_answer_en and accepted_answers (with reasonable alternatives).
- Written: marks must be 2 or 4; include model_answer_en, keywords and expected_points.
- Every question needs explanation_en AND explanation_ta.
- source_page must be a page number from the supplied text.
- Do not output anything except JSON."""


def build_user_prompt(
    *,
    chapter_title: str,
    chapter_text: str,
    start_page: int | None,
    end_page: int | None,
    mcq_count: int,
    fill_blank_count: int,
    written_count: int,
    instructions: str | None = None,
) -> str:
    parts = [
        f"Chapter title: {chapter_title}",
        f"Chapter page range: {start_page or 'unknown'} to {end_page or 'unknown'}",
        f"Generate {mcq_count} MCQ(s), {fill_blank_count} fill-in-the-blank question(s) "
        f"and {written_count} written question(s).",
    ]
    if written_count:
        parts.append("For written questions use 2 marks for short answers and 4 marks for paragraph answers.")
    if instructions:
        parts.append(f"Administrator instructions: {instructions}")
    parts.append("Chapter text (page markers shown as [PAGE n]):\n" + chapter_text)
    return "\n\n".join(parts)


def _extract_json(text: str) -> dict:
    """Parse JSON, tolerating markdown code fences."""
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if not match:
            raise ProviderRequestError("AI provider did not return valid JSON") from exc
        try:
            parsed = json.loads(match.group(0))
        except json.JSONDecodeError as exc:
            raise ProviderRequestError("AI provider returned malformed JSON") from exc
    if not isinstance(parsed, dict) or "questions" not in parsed:
        raise ProviderRequestError("AI provider JSON is missing the 'questions' field")
    if not isinstance(parsed["questions"], list):
        raise ProviderRequestError("AI provider 'questions' field must be a list")
    return parsed


class AIProvider(ABC):
    name = "base"

    @abstractmethod
    def generate_questions(
        self,
        *,
        chapter_title: str,
        chapter_text: str,
        start_page: int | None,
        end_page: int | None,
        mcq_count: int,
        fill_blank_count: int,
        written_count: int,
        instructions: str | None = None,
    ) -> dict:
        """Return raw JSON dict shaped like {"questions": [...]}."""


class OpenAICompatibleProvider(AIProvider):
    name = "openai"

    def __init__(self, settings: Settings):
        self.settings = settings
        self.api_key = settings.ai_api_key
        self.base_url = settings.ai_base_url or "https://api.openai.com/v1"
        self.model = settings.ai_model or "gpt-4o-mini"

    def _call(self, system: str, user: str) -> str:
        if not self.api_key:
            raise ProviderNotConfigured("AI_API_KEY is required for the OpenAI provider")
        response = httpx.post(
            f"{self.base_url}/chat/completions",
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
            json={
                "model": self.model,
                "temperature": 0.2,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
            },
            timeout=self.settings.ai_timeout_seconds,
        )
        if response.status_code >= 400:
            raise ProviderRequestError(f"OpenAI-compatible API error ({response.status_code}): {response.text[:500]}")
        data = response.json()
        try:
            return data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as exc:
            raise ProviderRequestError("Unexpected response from OpenAI-compatible API") from exc

    def generate_questions(self, **kwargs) -> dict:
        user = build_user_prompt(**kwargs)
        content = self._call(SYSTEM_PROMPT, user)
        return _extract_json(content)


class AnthropicProvider(AIProvider):
    name = "anthropic"

    def __init__(self, settings: Settings):
        self.settings = settings
        self.api_key = settings.ai_api_key
        self.base_url = settings.ai_base_url or "https://api.anthropic.com"
        self.model = settings.ai_model or "claude-sonnet-5-5"

    def _call(self, system: str, user: str) -> str:
        if not self.api_key:
            raise ProviderNotConfigured("AI_API_KEY is required for the Anthropic provider")
        response = httpx.post(
            f"{self.base_url}/v1/messages",
            headers={
                "x-api-key": self.api_key,
                "anthropic-version": "2023-06-01",
                "Content-Type": "application/json",
            },
            json={
                "model": self.model,
                "max_tokens": 8000,
                "temperature": 0.2,
                "system": system,
                "messages": [{"role": "user", "content": user}],
            },
            timeout=self.settings.ai_timeout_seconds,
        )
        if response.status_code >= 400:
            raise ProviderRequestError(f"Anthropic API error ({response.status_code}): {response.text[:500]}")
        data = response.json()
        try:
            blocks = data["content"]
            text = "".join(block.get("text", "") for block in blocks if block.get("type") == "text")
        except (KeyError, TypeError) as exc:
            raise ProviderRequestError("Unexpected response from Anthropic API") from exc
        return text

    def generate_questions(self, **kwargs) -> dict:
        user = build_user_prompt(**kwargs)
        content = self._call(SYSTEM_PROMPT, user)
        return _extract_json(content)


class GeminiProvider(AIProvider):
    name = "gemini"

    def __init__(self, settings: Settings):
        self.settings = settings
        self.api_key = settings.ai_api_key
        self.base_url = settings.ai_base_url or "https://generativelanguage.googleapis.com"
        self.model = settings.ai_model or "gemini-2.0-flash"

    def _call(self, system: str, user: str) -> str:
        if not self.api_key:
            raise ProviderNotConfigured("AI_API_KEY is required for the Gemini provider")
        response = httpx.post(
            f"{self.base_url}/v1beta/models/{self.model}:generateContent",
            params={"key": self.api_key},
            headers={"Content-Type": "application/json"},
            json={
                "system_instruction": {"parts": [{"text": system}]},
                "contents": [{"role": "user", "parts": [{"text": user}]}],
                "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
            },
            timeout=self.settings.ai_timeout_seconds,
        )
        if response.status_code >= 400:
            raise ProviderRequestError(f"Gemini API error ({response.status_code}): {response.text[:500]}")
        data = response.json()
        try:
            return data["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError, TypeError) as exc:
            raise ProviderRequestError("Unexpected response from Gemini API") from exc

    def generate_questions(self, **kwargs) -> dict:
        user = build_user_prompt(**kwargs)
        content = self._call(SYSTEM_PROMPT, user)
        return _extract_json(content)


class FixtureAIProvider(AIProvider):
    """Deterministic SYNTHETIC provider used only for local demos and pipeline tests.

    It does not read textbook facts; it produces clearly labelled template practice
    questions so the generation, review and publishing flow can be exercised without
    an external AI key. Never treat its output as official textbook content.
    """

    name = "fixture"
    SYNTHETIC_NOTE = "Synthetic practice item generated by the local fixture provider (not textbook content)."

    def generate_questions(self, **kwargs) -> dict:
        chapter_title = kwargs["chapter_title"]
        start_page = kwargs.get("start_page") or 1
        page = start_page if start_page >= 1 else 1
        questions: list[dict] = []
        ta_synth = "இது உள்ளூர் சோதனைக்கான செயற்கை விளக்கம். இது பாடப்புத்தக உள்ளடக்கம் அல்ல."
        mcq_prompts = [
            "Which chapter is this practice question based on?",
            "This practice set belongs to which unit?",
            "Choose the unit title that matches this practice set.",
        ]
        fill_prompts = [
            "This practice set belongs to the unit: ______.",
            "The title of the unit in this practice set is ______.",
        ]
        written_prompts = [
            "Write a short note naming this unit's title.",
            "Name the unit from which this practice set is taken.",
        ]
        for i in range(kwargs.get("mcq_count", 0)):
            questions.append(
                {
                    "question_type": "mcq",
                    "prompt": f"[Synthetic practice {i + 1}] {mcq_prompts[i % len(mcq_prompts)]}",
                    "marks": 1,
                    "difficulty": "easy",
                    "is_important": False,
                    "explanation_en": (
                        f"{self.SYNTHETIC_NOTE} The question refers to the chapter title '{chapter_title}'."
                    ),
                    "explanation_ta": ta_synth,
                    "options": [
                        {
                            "option_label": "A",
                            "text_en": chapter_title,
                            "explanation_en": f"Correct. This practice set is for '{chapter_title}'.",
                            "explanation_ta": ta_synth,
                            "is_correct": True,
                        },
                        {
                            "option_label": "B",
                            "text_en": "A different chapter",
                            "explanation_en": "Incorrect. The practice set does not belong to another chapter.",
                            "explanation_ta": ta_synth,
                            "is_correct": False,
                        },
                        {
                            "option_label": "C",
                            "text_en": "No chapter",
                            "explanation_en": "Incorrect. Every practice set belongs to a chapter.",
                            "explanation_ta": ta_synth,
                            "is_correct": False,
                        },
                        {
                            "option_label": "D",
                            "text_en": "Only the cover page",
                            "explanation_en": "Incorrect. The cover page is not a chapter.",
                            "explanation_ta": ta_synth,
                            "is_correct": False,
                        },
                    ],
                    "source_page": page,
                    "source_reference": f"Textbook page {page} (synthetic fixture)",
                }
            )
        for i in range(kwargs.get("fill_blank_count", 0)):
            questions.append(
                {
                    "question_type": "fill_blank",
                    "prompt": f"[Synthetic practice {i + 1}] {fill_prompts[i % len(fill_prompts)]}",
                    "marks": 1,
                    "difficulty": "easy",
                    "is_important": False,
                    "explanation_en": f"{self.SYNTHETIC_NOTE} The chapter title is '{chapter_title}'.",
                    "explanation_ta": ta_synth,
                    "model_answer_en": chapter_title,
                    "accepted_answers": [chapter_title],
                    "source_page": page,
                    "source_reference": f"Textbook page {page} (synthetic fixture)",
                }
            )
        for i in range(kwargs.get("written_count", 0)):
            marks = 2 if i % 2 == 0 else 4
            questions.append(
                {
                    "question_type": "written",
                    "prompt": f"[Synthetic practice {i + 1}] {written_prompts[i % len(written_prompts)]}",
                    "marks": marks,
                    "difficulty": "easy",
                    "is_important": False,
                    "explanation_en": f"{self.SYNTHETIC_NOTE} The expected answer names the chapter.",
                    "explanation_ta": ta_synth,
                    "model_answer_en": f"This unit is titled '{chapter_title}'.",
                    "model_answer_ta": f"இந்த பாடத்தின் தலைப்பு '{chapter_title}'.",
                    "keywords": [chapter_title],
                    "expected_points": [f"State the title '{chapter_title}'"],
                    "source_page": page,
                    "source_reference": f"Textbook page {page} (synthetic fixture)",
                }
            )
        return {"questions": questions}


def get_provider(settings: Settings) -> AIProvider:
    provider = (settings.ai_provider or "none").lower()
    if provider == "none":
        raise ProviderNotConfigured(
            "AI question generation is not configured. Set AI_PROVIDER "
            "(openai, anthropic, gemini or fixture for synthetic local demos)."
        )
    if provider == "openai":
        return OpenAICompatibleProvider(settings)
    if provider == "anthropic":
        return AnthropicProvider(settings)
    if provider == "gemini":
        return GeminiProvider(settings)
    if provider == "fixture":
        return FixtureAIProvider()
    raise ProviderNotConfigured(f"Unknown AI_PROVIDER '{provider}'")
