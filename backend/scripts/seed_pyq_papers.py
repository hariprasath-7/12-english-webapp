"""Validate and seed TN 12th PYQ papers (2022–2026) into PostgreSQL/Supabase.

Usage:
    python backend/scripts/seed_pyq_papers.py --validate-only
    python backend/scripts/seed_pyq_papers.py --emit-sql /tmp/pyq_seed.sql
    python backend/scripts/seed_pyq_papers.py --db   (uses backend/.env DATABASE_URL)
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from pyq_data_2022 import PAPER_2022, QUESTIONS_2022
from pyq_data_2023 import PAPER_2023, QUESTIONS_2023
from pyq_data_2024 import PAPER_2024, QUESTIONS_2024
from pyq_data_2025 import PAPER_2025, QUESTIONS_2025
from pyq_data_2026 import PAPER_2026, QUESTIONS_2026

PAPERS = [
    (PAPER_2026, QUESTIONS_2026),
    (PAPER_2025, QUESTIONS_2025),
    (PAPER_2024, QUESTIONS_2024),
    (PAPER_2023, QUESTIONS_2023),
    (PAPER_2022, QUESTIONS_2022),
]


def validate_all() -> None:
    for paper, questions in PAPERS:
        slugs = set()
        total_marks = 0
        group_seen: dict[str, tuple[int, int]] = {}  # group -> (required, marks_each)

        for idx, q in enumerate(questions):
            assert q["slug"] not in slugs, f"Duplicate slug: {q['slug']}"
            slugs.add(q["slug"])

            # Strict pure Tamil rule: zero ASCII letters inside explanation_ta
            ta = q.get("explanation_ta") or ""
            if re.search(r"[A-Za-z]", ta):
                raise AssertionError(f"English letters found in explanation_ta of {q['slug']}: {ta}")

            if q["part"] == "PART_I":
                assert len(q.get("options", [])) == 4, f"{q['slug']} must have 4 options"
                assert q.get("correct_option") in {"a", "b", "c", "d"}, f"{q['slug']} invalid correct_option"
                total_marks += q["marks"]
            else:
                grp = q.get("choice_group")
                req = q.get("required_count")
                assert grp and req, f"{q['slug']} missing choice_group/required_count"
                if grp not in group_seen:
                    group_seen[grp] = (req, q["marks"])
                    total_marks += req * q["marks"]
                else:
                    assert group_seen[grp] == (req, q["marks"]), f"Inconsistent group {grp} at {q['slug']}"

        assert total_marks == paper["max_marks"], (
            f"{paper['slug']} expected {paper['max_marks']} marks, got {total_marks}"
        )
        print(f"OK: {paper['slug']} — {len(questions)} question records, {total_marks}/{paper['max_marks']} marks, 0 EN chars in TA")


def _sql_str(val: str | None) -> str:
    if val is None:
        return "NULL"
    escaped = val.replace("'", "''")
    return f"'{escaped}'"


def _sql_json(val) -> str:
    if val is None:
        return "NULL"
    raw = json.dumps(val, ensure_ascii=False).replace("'", "''")
    return f"'{raw}'::jsonb"


def emit_sql(out_path: Path | None = None, paper_filter: int | None = None) -> str:
    lines = ["BEGIN;"]
    for paper, questions in PAPERS:
        if paper_filter is not None and paper["year"] != paper_filter:
            continue
        lines.append(
            f"INSERT INTO public.pyq_papers "
            f"(slug, year, paper_code, title, subject, max_marks, duration_minutes, instructions, status, order_index) "
            f"VALUES ("
            f"{_sql_str(paper['slug'])}, {paper['year']}, {_sql_str(paper.get('paper_code'))}, "
            f"{_sql_str(paper['title'])}, {_sql_str(paper['subject'])}, {paper['max_marks']}, "
            f"{paper['duration_minutes']}, {_sql_json(paper['instructions'])}, 'published', {paper['order_index']}"
            f") ON CONFLICT (slug) DO UPDATE SET "
            f"title = EXCLUDED.title, paper_code = EXCLUDED.paper_code, max_marks = EXCLUDED.max_marks, "
            f"duration_minutes = EXCLUDED.duration_minutes, instructions = EXCLUDED.instructions, "
            f"status = 'published', order_index = EXCLUDED.order_index, updated_at = now();"
        )
        for idx, q in enumerate(questions):
            lines.append(
                f"INSERT INTO public.pyq_questions "
                f"(paper_id, slug, part, section, section_title, section_instruction, q_number, sub_label, "
                f"choice_group, required_count, question_type, marks, order_index, prompt, passage_or_lines, "
                f"underlined_text, chart_data, options, correct_option, model_answer, keywords, "
                f"explanation_en, explanation_ta, topic_tag, board_note, status) "
                f"VALUES ("
                f"(SELECT id FROM public.pyq_papers WHERE slug = {_sql_str(paper['slug'])}), "
                f"{_sql_str(q['slug'])}, {_sql_str(q['part'])}, {_sql_str(q.get('section'))}, "
                f"{_sql_str(q.get('section_title'))}, {_sql_str(q.get('section_instruction'))}, "
                f"{q['q_number']}, {_sql_str(q.get('sub_label'))}, "
                f"{_sql_str(q.get('choice_group'))}, {q['required_count'] if q.get('required_count') is not None else 'NULL'}, "
                f"{_sql_str(q['question_type'])}, {q['marks']}, {idx}, "
                f"{_sql_str(q['prompt'])}, {_sql_str(q.get('passage_or_lines'))}, "
                f"{_sql_str(q.get('underlined_text'))}, {_sql_json(q.get('chart_data'))}, "
                f"{_sql_json(q.get('options', []))}, {_sql_str(q.get('correct_option'))}, "
                f"{_sql_str(q.get('model_answer', ''))}, {_sql_json(q.get('keywords', []))}, "
                f"{_sql_str(q.get('explanation_en'))}, {_sql_str(q.get('explanation_ta'))}, "
                f"{_sql_str(q.get('topic_tag'))}, {_sql_str(q.get('board_note'))}, 'published'"
                f") ON CONFLICT (slug) DO UPDATE SET "
                f"part = EXCLUDED.part, section = EXCLUDED.section, section_title = EXCLUDED.section_title, "
                f"section_instruction = EXCLUDED.section_instruction, q_number = EXCLUDED.q_number, "
                f"sub_label = EXCLUDED.sub_label, choice_group = EXCLUDED.choice_group, "
                f"required_count = EXCLUDED.required_count, question_type = EXCLUDED.question_type, "
                f"marks = EXCLUDED.marks, order_index = EXCLUDED.order_index, prompt = EXCLUDED.prompt, "
                f"passage_or_lines = EXCLUDED.passage_or_lines, underlined_text = EXCLUDED.underlined_text, "
                f"chart_data = EXCLUDED.chart_data, options = EXCLUDED.options, "
                f"correct_option = EXCLUDED.correct_option, model_answer = EXCLUDED.model_answer, "
                f"keywords = EXCLUDED.keywords, explanation_en = EXCLUDED.explanation_en, "
                f"explanation_ta = EXCLUDED.explanation_ta, topic_tag = EXCLUDED.topic_tag, "
                f"board_note = EXCLUDED.board_note, status = 'published', updated_at = now();"
            )
    lines.append("COMMIT;")
    sql = "\n".join(lines)
    if out_path is not None:
        out_path.write_text(sql, encoding="utf-8")
        print(f"Wrote SQL to {out_path} ({len(sql):,} bytes)")
    return sql


def seed_db() -> None:
    from sqlalchemy import select
    from app.core.database import SessionLocal
    from app.models.pyq import PyqPaper, PyqQuestion

    with SessionLocal() as db:
        for paper_dict, questions in PAPERS:
            paper = db.scalar(select(PyqPaper).where(PyqPaper.slug == paper_dict["slug"]))
            if not paper:
                paper = PyqPaper(slug=paper_dict["slug"])
                db.add(paper)
            for k in ("year", "paper_code", "title", "subject", "max_marks", "duration_minutes", "instructions", "order_index"):
                setattr(paper, k, paper_dict.get(k))
            paper.status = "published"
            db.flush()

            for idx, q in enumerate(questions):
                row = db.scalar(select(PyqQuestion).where(PyqQuestion.slug == q["slug"]))
                if not row:
                    row = PyqQuestion(slug=q["slug"], paper_id=paper.id)
                    db.add(row)
                row.paper_id = paper.id
                row.part = q["part"]
                row.section = q.get("section")
                row.section_title = q.get("section_title")
                row.section_instruction = q.get("section_instruction")
                row.q_number = q["q_number"]
                row.sub_label = q.get("sub_label")
                row.choice_group = q.get("choice_group")
                row.required_count = q.get("required_count")
                row.question_type = q["question_type"]
                row.marks = q["marks"]
                row.order_index = idx
                row.prompt = q["prompt"]
                row.passage_or_lines = q.get("passage_or_lines")
                row.underlined_text = q.get("underlined_text")
                row.chart_data = q.get("chart_data")
                row.options = q.get("options", [])
                row.correct_option = q.get("correct_option")
                row.model_answer = q.get("model_answer", "")
                row.keywords = q.get("keywords", [])
                row.explanation_en = q.get("explanation_en")
                row.explanation_ta = q.get("explanation_ta")
                row.topic_tag = q.get("topic_tag")
                row.board_note = q.get("board_note")
                row.status = "published"
        db.commit()
    print("Seeded PYQ papers into database.")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--validate-only", action="store_true")
    parser.add_argument("--emit-sql", type=Path)
    parser.add_argument("--year", type=int)
    parser.add_argument("--db", action="store_true")
    args = parser.parse_args()

    validate_all()
    if args.validate_only:
        return
    if args.emit_sql:
        emit_sql(args.emit_sql, paper_filter=args.year)
    if args.db:
        seed_db()


if __name__ == "__main__":
    main()
