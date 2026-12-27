"""Bulk Folder / ZIP importer for Padikkalam 12 vocabulary cartoon illustrations.

Usage (from backend/):
  ../.venv/Scripts/python.exe scripts/import_vocab_images.py <path-to-folder-or-zip>

Accepts .png, .jpg, .jpeg, .webp files named after each word (e.g. curious.png,
"Thrash around.jpg", cauldron.webp). Compresses every image to a fast 400x400 WebP
inside frontend/public/vocab-images/ and automatically updates VOCAB_IMAGE_SLUGS in
frontend/src/utils/vocabImages.js while keeping all EN + Tamil Picture Clues intact.
"""

import io
import re
import sys
import zipfile
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = REPO_ROOT / "frontend" / "public" / "vocab-images"
MANIFEST_JS = REPO_ROOT / "frontend" / "src" / "utils" / "vocabImages.js"
ALLOWED_EXT = {".png", ".jpg", ".jpeg", ".webp"}


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9-]+", "-", name.strip().lower()).strip("-")


def save_webp(raw: bytes, slug: str) -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    im = Image.open(io.BytesIO(raw)).convert("RGBA")
    bg = Image.new("RGB", im.size, (255, 255, 255))
    bg.paste(im, mask=im.split()[3])
    bg.thumbnail((400, 400), Image.Resampling.LANCZOS)
    dest = OUT_DIR / f"{slug}.webp"
    bg.save(dest, "WEBP", quality=82, method=6)
    return dest.stat().st_size


def update_manifest_slugs() -> list[str]:
    slugs = sorted(p.stem for p in OUT_DIR.glob("*.webp"))
    text = MANIFEST_JS.read_text(encoding="utf-8")
    set_body = "\n".join(f"  '{s}'," for s in slugs)
    new_block = f"export const VOCAB_IMAGE_SLUGS = new Set([\n{set_body}\n]);"
    updated, count = re.subn(
        r"export const VOCAB_IMAGE_SLUGS = new Set\(\[.*?\]\);",
        new_block,
        text,
        flags=re.DOTALL,
    )
    if count != 1:
        raise RuntimeError("Could not locate VOCAB_IMAGE_SLUGS block in vocabImages.js")
    MANIFEST_JS.write_text(updated, encoding="utf-8")
    return slugs


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python scripts/import_vocab_images.py <folder-or-zip-path>")
        sys.exit(1)

    target = Path(sys.argv[1])
    if not target.exists():
        print(f"Error: path not found: {target}")
        sys.exit(1)

    imported = 0
    if target.is_file() and target.suffix.lower() == ".zip":
        with zipfile.ZipFile(target, "r") as zf:
            for member in zf.infolist():
                if member.is_dir():
                    continue
                p = Path(member.filename)
                if p.suffix.lower() not in ALLOWED_EXT:
                    continue
                slug = slugify(p.stem)
                if not slug:
                    continue
                kb = save_webp(zf.read(member), slug) / 1024
                print(f"OK  {slug}.webp ({kb:.1f} KB)")
                imported += 1
    elif target.is_dir():
        for p in sorted(target.iterdir()):
            if not p.is_file() or p.suffix.lower() not in ALLOWED_EXT:
                continue
            slug = slugify(p.stem)
            if not slug:
                continue
            kb = save_webp(p.read_bytes(), slug) / 1024
            print(f"OK  {slug}.webp ({kb:.1f} KB)")
            imported += 1
    else:
        print("Error: pass a folder path or a .zip file")
        sys.exit(1)

    all_slugs = update_manifest_slugs()
    total_kb = sum(p.stat().st_size for p in OUT_DIR.glob("*.webp")) / 1024
    print(f"\nImported: {imported} | Total illustrated words: {len(all_slugs)} ({total_kb:.1f} KB)")


if __name__ == "__main__":
    main()
