"""Generate compact neural Indian English & Tamil MP3 clips for Padikkalam 12.

Uses free Microsoft Edge Neural TTS (`edge-tts`):
  - en-IN-NeerjaNeural  -> frontend/public/audio/en-in-neerja/<hash>.mp3
  - en-IN-PrabhatNeural -> frontend/public/audio/en-in-prabhat/<hash>.mp3
  - ta-IN-PallaviNeural -> frontend/public/audio/ta-in-pallavi/<hash>.mp3

Writes a compact lookup map to frontend/src/utils/audioManifest.json so the frontend
can play any pre-generated clip with zero manifest fetch and zero backend cold start.

Run from backend/: ../.venv/Scripts/python.exe scripts/generate_audio_clips.py
"""

import asyncio
import hashlib
import json
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

import edge_tts  # noqa: E402

from scripts.seed_pdf_antonyms import ANTONYMS  # noqa: E402
from scripts.seed_pdf_grammar import build_records as build_grammar_records  # noqa: E402
from scripts.seed_pdf_poetry import build_records as build_poetry_records  # noqa: E402
from scripts.seed_pdf_prose_qa import build_records as build_prose_qa_records  # noqa: E402
from scripts.seed_pdf_spot_errors import build_records as build_spot_error_records  # noqa: E402
from scripts.seed_pdf_vocabulary import WORDS  # noqa: E402

AUDIO_ROOT = REPO_ROOT / "frontend" / "public" / "audio"
MANIFEST_PATH = REPO_ROOT / "frontend" / "src" / "utils" / "audioManifest.json"

EN_VOICES = {
    "neerja": "en-IN-NeerjaNeural",
    "prabhat": "en-IN-PrabhatNeural",
}
TA_VOICE = ("pallavi", "ta-IN-PallaviNeural")


def norm_key(text: str) -> str:
    return " ".join((text or "").strip().lower().split())


def short_hash(text: str) -> str:
    return hashlib.sha1(norm_key(text).encode("utf-8")).hexdigest()[:10]


def collect_texts() -> tuple[dict[str, str], dict[str, str]]:
    en_items: dict[str, str] = {}
    ta_items: dict[str, str] = {}

    def add_en(raw: str | None) -> None:
        if not raw:
            return
        clean = " ".join(raw.strip().split())
        if not clean:
            return
        key = norm_key(clean)
        if key not in en_items:
            en_items[key] = clean

    def add_ta(raw: str | None) -> None:
        if not raw:
            return
        # Clean slash-separated labels lightly while preserving Tamil meaning
        clean = " ".join(raw.strip().replace("(PDF எதிர்ச்சொல்)", "").split())
        if not clean:
            return
        key = norm_key(raw)
        if key not in ta_items:
            ta_items[key] = clean

    for word, meaning_en, meaning_ta, syns, ex_en, _ex_ta, _diff in WORDS:
        add_en(word)
        add_en(meaning_en)
        for syn in syns:
            add_en(syn)
        if len(syns) > 1:
            add_en(", ".join(syns))
        add_en(ex_en)
        add_ta(meaning_ta)

    for word, ant_list, ant_display, _m_en, m_ta, _a_en, a_ta, ex_en, _ex_ta, _pt, _pn in ANTONYMS:
        add_en(word)
        add_en(ant_display.replace("/", " or "))
        for a in ant_list:
            add_en(a)
        add_en(ex_en)
        add_ta(m_ta)
        add_ta(a_ta)

    for rec in build_poetry_records():
        if rec["item_type"] == "qa":
            add_en(rec["question"])
            add_en(rec["answer"])
            add_en(rec["prompt_line"].replace(" / ", ". "))
            add_ta(rec["answer_ta"])
        elif rec["item_type"] == "figure":
            add_en(rec["prompt_line"].replace(" / ", ". "))
            add_ta(rec["answer_ta"])
        elif rec["item_type"] == "erc":
            add_en(f"ERC: {rec['poem_title']}")
            add_en(f"{rec['poem_title']} by {rec['poet']}")
            add_en(rec["clue_tip"])
            add_ta(rec["answer_ta"])

    for rec in build_prose_qa_records():
        add_en(rec["question"])
        add_en(rec["answer"])
        add_ta(rec["answer_ta"])

    for rec in build_grammar_records():
        if rec["topic"] == "voice_rule":
            continue
        add_en(rec["prompt"])
        add_en(rec["answer"])
        add_ta(rec["explanation_ta"])

    for rec in build_spot_error_records():
        add_en(rec["corrected_sentence"] if rec["category"] != "field" else rec["incorrect_sentence"])
        add_ta(rec["explanation_ta"])

    # Writing Guides (Proverbs + Process steps) read directly from frontend static module
    wg_path = REPO_ROOT / "frontend" / "src" / "data" / "writingGuides.js"
    if wg_path.exists():
        import re

        src = wg_path.read_text(encoding="utf-8")
        for m in re.finditer(r"proverb:\s*(['\"])(.*?)\1", src):
            add_en(m.group(2))
        for m in re.finditer(r"meaningEn:\s*(['\"])(.*?)\1", src):
            add_en(m.group(2))
        for m in re.finditer(r"meaningTa:\s*(['\"])(.*?)\1", src):
            add_ta(m.group(2))
        for block in re.findall(r"steps:\s*\[(.*?)\]", src, flags=re.DOTALL):
            for m in re.finditer(r"(['\"])(.*?)\1", block):
                add_en(m.group(2))

    # One-Marks Abbreviations (40 items: prompt, full form, EN + TA "Why we need it")
    from scripts.seed_pdf_one_marks import ABBREVIATIONS  # noqa: E402

    for acr, full_form, _grp, hint in ABBREVIATIONS:
        add_en(acr)
        add_en(full_form)
        add_en(hint)

    ins_path = REPO_ROOT / "frontend" / "src" / "data" / "oneMarkInsights.js"
    if ins_path.exists():
        import re

        src_i = ins_path.read_text(encoding="utf-8")
        for m in re.finditer(r"whyEn:\s*(['\"])(.*?)\1", src_i):
            add_en(m.group(2))
        for m in re.finditer(r"whyTa:\s*(['\"])(.*?)\1", src_i):
            add_ta(m.group(2))
        for m in re.finditer(r"trickEn:\s*(['\"])(.*?)\1", src_i):
            add_en(m.group(2))
        for m in re.finditer(r"trickTa:\s*(['\"])(.*?)\1", src_i):
            add_ta(m.group(2))

    # Related (TA) chips from frontend oneMarkQuiz.js so EVERY Tamil chip has instant neural Pallavi audio
    omq_path = REPO_ROOT / "frontend" / "src" / "utils" / "oneMarkQuiz.js"
    if omq_path.exists():
        import re

        src_q = omq_path.read_text(encoding="utf-8")
        for m in re.finditer(r"ta:\s*\[([^\]]+)\]", src_q):
            for s in re.finditer(r"(['\"])(.*?)\1", m.group(1)):
                add_ta(s.group(2))

    return en_items, ta_items


async def synth_one(sem: asyncio.Semaphore, text: str, voice: str, out_path: Path) -> bool:
    if out_path.exists() and out_path.stat().st_size > 200:
        return False
    out_path.parent.mkdir(parents=True, exist_ok=True)
    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text=text, voice=voice, rate="+0%")
                await comm.save(str(out_path))
                return True
            except Exception as exc:  # noqa: BLE001
                if attempt == 2:
                    print(f"FAILED [{voice}] {text!r}: {exc}", flush=True)
                    if out_path.exists():
                        out_path.unlink(missing_ok=True)
                    return False
                await asyncio.sleep(0.8 * (attempt + 1))
    return False


async def main() -> None:
    en_items, ta_items = collect_texts()
    print(f"Unique EN texts: {len(en_items)} | Unique TA texts: {len(ta_items)}", flush=True)

    sem = asyncio.Semaphore(4)
    tasks: list = []

    en_manifest: dict[str, str] = {}
    for key, text in sorted(en_items.items()):
        h = short_hash(key)
        en_manifest[key] = h
        for short_name, voice_id in EN_VOICES.items():
            out_path = AUDIO_ROOT / f"en-in-{short_name}" / f"{h}.mp3"
            tasks.append(synth_one(sem, text, voice_id, out_path))

    ta_manifest: dict[str, str] = {}
    ta_short, ta_voice_id = TA_VOICE
    for key, text in sorted(ta_items.items()):
        h = short_hash(key)
        ta_manifest[key] = h
        out_path = AUDIO_ROOT / f"ta-in-{ta_short}" / f"{h}.mp3"
        tasks.append(synth_one(sem, text, ta_voice_id, out_path))

    results = await asyncio.gather(*tasks)
    generated = sum(1 for r in results if r)
    skipped = len(results) - generated

    # Remove any hash whose MP3 failed so frontend gracefully falls back to browser TTS
    valid_en: dict[str, str] = {}
    for key, h in en_manifest.items():
        if (AUDIO_ROOT / "en-in-neerja" / f"{h}.mp3").exists() and (AUDIO_ROOT / "en-in-prabhat" / f"{h}.mp3").exists():
            valid_en[key] = h
    valid_ta: dict[str, str] = {}
    for key, h in ta_manifest.items():
        if (AUDIO_ROOT / f"ta-in-{ta_short}" / f"{h}.mp3").exists():
            valid_ta[key] = h

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(
        json.dumps({"en": valid_en, "ta": valid_ta}, ensure_ascii=False, sort_keys=True),
        encoding="utf-8",
    )

    total_bytes = sum(p.stat().st_size for p in AUDIO_ROOT.rglob("*.mp3"))
    print(
        f"Done! generated={generated}, skipped={skipped}, "
        f"valid_en={len(valid_en)}, valid_ta={len(valid_ta)}, "
        f"total_size_mb={total_bytes / (1024 * 1024):.2f}",
        flush=True,
    )


if __name__ == "__main__":
    asyncio.run(main())
