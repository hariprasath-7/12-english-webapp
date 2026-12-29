"""Generate missing neural MP3 clips (One-Marks updates, meaning_ta, TA chips, Parts of Speech, PYQ 2025/2026, Test Voice).

Reuses exact hash/folder format from generate_audio_clips.py and updates audioManifest.json atomically.
Run from repo root:
    .venv/Scripts/python.exe backend/scripts/generate_missing_voice_clips.py
"""

import asyncio
import hashlib
import json
import re
import sys
from pathlib import Path

import edge_tts

REPO_ROOT = Path(__file__).resolve().parents[2]
AUDIO_ROOT = REPO_ROOT / "frontend" / "public" / "audio"
MANIFEST_PATH = REPO_ROOT / "frontend" / "src" / "utils" / "audioManifest.json"

EN_VOICES = {
    "en-in-neerja": "en-IN-NeerjaNeural",
    "en-in-prabhat": "en-IN-PrabhatNeural",
}
TA_FOLDER = "ta-in-pallavi"
TA_VOICE = "ta-IN-PallaviNeural"

TEST_VOICE_EN = "Voice check ready. Listen and learn English easily."
TEST_VOICE_TA = "தமிழ் குரல் சோதனை தயாராக உள்ளது."


def norm_key(text: str) -> str:
    return " ".join((text or "").strip().lower().split())


def short_hash(text: str) -> str:
    return hashlib.sha1(norm_key(text).encode("utf-8")).hexdigest()[:10]


def collect_missing(manifest: dict) -> tuple[dict[str, str], dict[str, str]]:
    en_need: dict[str, str] = {}
    ta_need: dict[str, str] = {}

    def add_en(raw: str | None) -> None:
        if not raw:
            return
        clean = " ".join(str(raw).strip().split())
        if not clean:
            return
        k = norm_key(clean)
        if k not in manifest["en"] and k not in en_need:
            en_need[k] = clean

    def add_ta(raw: str | None) -> None:
        if not raw:
            return
        clean = " ".join(str(raw).strip().split())
        if not clean:
            return
        k = norm_key(clean)
        if k not in manifest["ta"] and k not in ta_need:
            ta_need[k] = clean

    # 1. Test Voice diagnostic clips
    add_en(TEST_VOICE_EN)
    add_ta(TEST_VOICE_TA)

    # 2. oneMarkInsights.js (updated Drop 9 abbreviations + all fieldTa/whyTa/trickTa)
    ins_txt = (REPO_ROOT / "frontend" / "src" / "data" / "oneMarkInsights.js").read_text(encoding="utf-8")
    for field in ("whyEn", "trickEn", "fieldEn"):
        for val in re.findall(rf"\b{field}:\s*'([^']+)'", ins_txt):
            add_en(val)
    for field in ("whyTa", "trickTa", "fieldTa"):
        for val in re.findall(rf"\b{field}:\s*'([^']+)'", ins_txt):
            add_ta(val)

    # 3. partsOfSpeech.js
    pos_txt = (REPO_ROOT / "frontend" / "src" / "data" / "partsOfSpeech.js").read_text(encoding="utf-8")
    for field in ("label", "shortEn"):
        for val in re.findall(rf"\b{field}:\s*'([^']+)'", pos_txt):
            add_en(val)
    for val in re.findall(r"examples:\s*\[([^\]]+)\]", pos_txt):
        for ex in re.findall(r"'([^']+)'", val):
            add_en(ex)
    for field in ("taName", "shortTa", "ta"):
        for val in re.findall(rf"\b{field}:\s*'([^']+)'", pos_txt):
            add_ta(val)

    # 4. oneMarkQuiz.js Tamil strings
    quiz_txt = (REPO_ROOT / "frontend" / "src" / "utils" / "oneMarkQuiz.js").read_text(encoding="utf-8")
    for val in re.findall(r"'([^']*[\u0B80-\u0BFF][^']*)'", quiz_txt):
        add_ta(val)

    # 5. seed_pdf_one_marks.py Tamil strings (meaning_ta)
    seed_txt = (REPO_ROOT / "backend" / "scripts" / "seed_pdf_one_marks.py").read_text(encoding="utf-8")
    for val in re.findall(r'"([^"]*[\u0B80-\u0BFF][^"]*)"', seed_txt):
        add_ta(val)

    # 6. PYQ 2025 & 2026 explanations
    for yr in ("2026", "2025"):
        pyq_txt = (REPO_ROOT / "backend" / "scripts" / f"pyq_data_{yr}.py").read_text(encoding="utf-8")
        for val in re.findall(r'"explanation_en":\s*"([^"]+)"', pyq_txt):
            add_en(val)
        for val in re.findall(r'"explanation_ta":\s*"([^"]+)"', pyq_txt):
            add_ta(val)

    return en_need, ta_need


async def synth_one(sem: asyncio.Semaphore, text: str, voice: str, dest: Path) -> bool:
    if dest.exists() and dest.stat().st_size >= 500:
        return True
    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text, voice)
                await comm.save(str(dest))
                if dest.exists() and dest.stat().st_size >= 500:
                    return True
            except Exception as exc:
                if attempt == 2:
                    print(f"FAIL [{voice}] {text[:45]}: {exc}", flush=True)
                    if dest.exists():
                        dest.unlink(missing_ok=True)
                    return False
                await asyncio.sleep(1.5 * (attempt + 1))
    return False


async def main() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    en_need, ta_need = collect_missing(manifest)
    print(f"Missing clips to generate -> EN: {len(en_need)} (x2 voices) | TA: {len(ta_need)}", flush=True)
    if not en_need and not ta_need:
        print("Nothing missing!")
        return

    sem = asyncio.Semaphore(5)
    for folder in EN_VOICES:
        (AUDIO_ROOT / folder).mkdir(parents=True, exist_ok=True)
    (AUDIO_ROOT / TA_FOLDER).mkdir(parents=True, exist_ok=True)

    en_ok = 0
    en_keys = list(en_need.items())
    for i in range(0, len(en_keys), 20):
        batch = en_keys[i : i + 20]
        tasks = []
        for k, txt in batch:
            h = short_hash(k)
            for folder, voice in EN_VOICES.items():
                tasks.append((k, h, synth_one(sem, txt, voice, AUDIO_ROOT / folder / f"{h}.mp3")))
        results = await asyncio.gather(*(t[2] for t in tasks))
        # Mark manifest only if BOTH voices succeeded
        by_key: dict[str, list[bool]] = {}
        key_hash: dict[str, str] = {}
        for (k, h, _), ok in zip(tasks, results):
            by_key.setdefault(k, []).append(ok)
            key_hash[k] = h
        for k, oks in by_key.items():
            if all(oks):
                manifest["en"][k] = key_hash[k]
                en_ok += 1
        print(f"  EN progress: {min(i + 20, len(en_keys))}/{len(en_keys)} (added {en_ok})", flush=True)

    ta_ok = 0
    ta_keys = list(ta_need.items())
    for i in range(0, len(ta_keys), 20):
        batch = ta_keys[i : i + 20]
        tasks = []
        for k, txt in batch:
            h = short_hash(k)
            tasks.append((k, h, synth_one(sem, txt, TA_VOICE, AUDIO_ROOT / TA_FOLDER / f"{h}.mp3")))
        results = await asyncio.gather(*(t[2] for t in tasks))
        for (k, h, _), ok in zip(tasks, results):
            if ok:
                manifest["ta"][k] = h
                ta_ok += 1
        print(f"  TA progress: {min(i + 20, len(ta_keys))}/{len(ta_keys)} (added {ta_ok})", flush=True)

    # Sort deterministically
    manifest["en"] = dict(sorted(manifest["en"].items()))
    manifest["ta"] = dict(sorted(manifest["ta"].items()))
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"DONE! Added EN: {en_ok}/{len(en_need)}, TA: {ta_ok}/{len(ta_need)}", flush=True)
    print(f"Manifest totals -> EN: {len(manifest['en'])}, TA: {len(manifest['ta'])}", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
