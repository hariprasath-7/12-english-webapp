"""Student practice routes: Unit-grouped Synonyms (Study Mode & Test Mode) and Listen & Spell."""

import random
import re
import uuid

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.cache import cache_get, cache_set
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.profile import Profile
from app.models.vocabulary import (
    UNIT_TITLES,
    VocabularyActivityType,
    VocabularyAttempt,
    VocabularyStatus,
    VocabularyWord,
)
from app.schemas.vocabulary_practice import (
    BatchAttemptOut,
    BatchAttemptRequest,
    FlashcardMarkOut,
    FlashcardMarkRequest,
    LessonUnitOut,
    MatchCheckOut,
    MatchCheckRequest,
    MatchPairResult,
    MatchRoundOut,
    MatchSynonymItem,
    MatchWordItem,
    PracticeSummaryOut,
    SpellingCheckOut,
    SpellingCheckRequest,
    SpellingNextOut,
    SynonymCheckOut,
    SynonymCheckRequest,
    SynonymQuestionOut,
    SynonymTestBuildOut,
    SynonymTestBuildRequest,
    SynonymTestQuestionOut,
    SynonymTestResultItem,
    SynonymTestSubmitOut,
    SynonymTestSubmitRequest,
    WeakWordOut,
    WordCardOut,
)

router = APIRouter(prefix="/practice", tags=["practice"])

SYNONYM_QUIZ_TYPES = (
    VocabularyActivityType.SYNONYM_MCQ,
    VocabularyActivityType.SYNONYM_MATCH,
    VocabularyActivityType.MEANING_MCQ,
)
FLASHCARD_TYPES = (
    VocabularyActivityType.FLASHCARD_GOT_IT,
    VocabularyActivityType.FLASHCARD_NEED_PRACTICE,
)


def _percent(part: int, whole: int) -> float | None:
    if not whole:
        return None
    return round((part / whole) * 100, 1)


def _unit_title(lesson_number: int | None) -> str | None:
    if not lesson_number:
        return None
    return UNIT_TITLES.get(lesson_number)


def _published_words(
    db: Session,
    *,
    difficulty: str | None = None,
    lesson_number: int | None = None,
) -> list[VocabularyWord]:
    stmt = select(VocabularyWord).where(VocabularyWord.status == VocabularyStatus.PUBLISHED)
    if difficulty:
        if difficulty not in ("easy", "medium", "hard"):
            raise ValidationAppError("Invalid difficulty filter")
        stmt = stmt.where(VocabularyWord.difficulty == difficulty)
    if lesson_number is not None:
        stmt = stmt.where(VocabularyWord.lesson_number == lesson_number)
    return list(db.scalars(stmt))


def _get_published_word_or_404(db: Session, word_id: uuid.UUID) -> VocabularyWord:
    word = db.get(VocabularyWord, word_id)
    if word is None or word.status != VocabularyStatus.PUBLISHED:
        raise NotFoundError("Vocabulary word not found")
    return word


def _primary_synonym(word: VocabularyWord) -> str:
    syns = [s.strip() for s in (word.synonyms or []) if (s or "").strip()]
    return syns[0] if syns else word.meaning_en


def _mask_word_in_sentence(sentence: str | None, word: str) -> str | None:
    if not sentence or not word:
        return None
    pattern = re.compile(re.escape(word), flags=re.IGNORECASE)
    if pattern.search(sentence):
        return pattern.sub("______", sentence)
    return None


def _latest_flashcard_status_map(db: Session, student_id: uuid.UUID) -> dict[uuid.UUID, str]:
    rows = db.execute(
        select(VocabularyAttempt.word_id, VocabularyAttempt.activity_type)
        .where(
            VocabularyAttempt.student_id == student_id,
            VocabularyAttempt.activity_type.in_(FLASHCARD_TYPES),
        )
        .order_by(VocabularyAttempt.created_at.desc(), VocabularyAttempt.id.desc())
    ).all()
    latest: dict[uuid.UUID, str] = {}
    for word_id, act_type in rows:
        if word_id not in latest:
            latest[word_id] = "got_it" if act_type == VocabularyActivityType.FLASHCARD_GOT_IT else "need_practice"
    return latest


def _lookup_wrong_option_note(
    db: Session,
    *,
    mode: str,
    selected: str,
    target_word_id: uuid.UUID,
    all_words: list[VocabularyWord] | None = None,
) -> str | None:
    needle = selected.strip().lower()
    if not needle:
        return None
    pool = all_words if all_words is not None else _published_words(db)
    for other in pool:
        if other.id == target_word_id:
            continue
        unit_label = f" [Unit {other.lesson_number}]" if other.lesson_number else ""
        if mode == "choose":
            syns_lower = {s.strip().lower() for s in (other.synonyms or []) if (s or "").strip()}
            if needle in syns_lower:
                ta = f" · {other.meaning_ta}" if other.meaning_ta else ""
                return f'"{selected}" belongs to {other.word}{unit_label} ({other.meaning_en}){ta}'
        else:
            if other.meaning_en.strip().lower() == needle:
                ta = f" · {other.meaning_ta}" if other.meaning_ta else ""
                return f"That meaning is for {other.word}{unit_label}{ta}"
    return None


def _build_mcq_options(
    target: VocabularyWord,
    mode: str,
    all_words: list[VocabularyWord],
) -> list[str]:
    same_unit = [w for w in all_words if w.id != target.id and w.lesson_number == target.lesson_number]
    other_units = [w for w in all_words if w.id != target.id and w.lesson_number != target.lesson_number]
    random.shuffle(same_unit)
    random.shuffle(other_units)
    others = [*same_unit, *other_units]

    if mode == "choose":
        correct = _primary_synonym(target)
        seen = {s.strip().lower() for s in (target.synonyms or []) if (s or "").strip()}
        seen.add(correct.lower())
        distractors: list[str] = []
        for other in others:
            opt = _primary_synonym(other)
            if opt.lower() not in seen:
                seen.add(opt.lower())
                distractors.append(opt)
            if len(distractors) == 3:
                break
    else:
        correct = target.meaning_en.strip()
        seen = {correct.lower()}
        distractors = []
        for other in others:
            opt = other.meaning_en.strip()
            if opt.lower() not in seen:
                seen.add(opt.lower())
                distractors.append(opt)
            if len(distractors) == 3:
                break

    if len(distractors) < 3:
        raise ValidationAppError("Need more unique published PDF words to build 4 answer options.")

    options = [correct, *distractors]
    random.shuffle(options)
    return options


def _cached_published_word_dicts(db: Session) -> list[dict]:
    """Return all published PDF vocabulary words as plain dicts, cached in memory for 5 min."""
    cached = cache_get("vocab:published_dicts")
    if cached is not None:
        return cached
    rows = list(db.scalars(select(VocabularyWord).where(VocabularyWord.status == VocabularyStatus.PUBLISHED)))
    rows.sort(key=lambda w: (w.lesson_number or 99, w.word.lower()))
    dicts = [
        {
            "word_id": w.id,
            "word": w.word,
            "meaning_en": w.meaning_en,
            "meaning_ta": w.meaning_ta,
            "synonyms": list(w.synonyms or []),
            "example_sentence": w.example_sentence,
            "example_sentence_ta": w.example_sentence_ta,
            "difficulty": w.difficulty,
            "lesson_number": w.lesson_number,
            "lesson_title": _unit_title(w.lesson_number),
        }
        for w in rows
    ]
    cache_set("vocab:published_dicts", dicts, ttl_seconds=300.0)
    return dicts


@router.get("/lessons", response_model=list[LessonUnitOut])
def list_synonym_lessons(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    response.headers["Cache-Control"] = "private, max-age=60"
    words = _cached_published_word_dicts(db)
    status_map = _latest_flashcard_status_map(db, user.id)
    quiz_types = (*SYNONYM_QUIZ_TYPES, VocabularyActivityType.SPELLING)
    score_rows = db.execute(
        select(
            VocabularyWord.lesson_number,
            func.count(VocabularyAttempt.id),
            func.coalesce(func.sum(case((VocabularyAttempt.is_correct.is_(True), 1), else_=0)), 0),
        )
        .join(VocabularyWord, VocabularyWord.id == VocabularyAttempt.word_id)
        .where(
            VocabularyAttempt.student_id == user.id,
            VocabularyAttempt.activity_type.in_(quiz_types),
            VocabularyWord.lesson_number.is_not(None),
        )
        .group_by(VocabularyWord.lesson_number)
    ).all()
    unit_scores: dict[int, tuple[int, int]] = {}
    for lesson_num, total_raw, cor_raw in score_rows:
        total_cnt = int(total_raw)
        cor_cnt = int(cor_raw)
        unit_scores[int(lesson_num)] = (cor_cnt, total_cnt - cor_cnt)

    out: list[LessonUnitOut] = []
    for num in range(1, 7):
        unit_words = [w for w in words if w["lesson_number"] == num]
        if not unit_words:
            continue
        learned = sum(1 for w in unit_words if status_map.get(w["word_id"]) == "got_it")
        need_practice = sum(1 for w in unit_words if status_map.get(w["word_id"]) == "need_practice")
        cor_cnt, wrong_cnt = unit_scores.get(num, (0, 0))
        out.append(
            LessonUnitOut(
                lesson_number=num,
                title=UNIT_TITLES[num],
                total_words=len(unit_words),
                learned_count=learned,
                need_practice_count=need_practice,
                correct_count=cor_cnt,
                wrong_count=wrong_cnt,
            )
        )
    return out


@router.post("/attempts/batch", response_model=BatchAttemptOut)
def record_attempts_batch(
    payload: BatchAttemptRequest,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save multiple practice attempts in one fast round-trip with server-side grading."""
    word_ids = list({item.word_id for item in payload.attempts})
    words = list(
        db.scalars(
            select(VocabularyWord).where(
                VocabularyWord.id.in_(word_ids),
                VocabularyWord.status == VocabularyStatus.PUBLISHED,
            )
        )
    )
    word_map = {w.id: w for w in words}
    saved = 0
    for item in payload.attempts:
        word = word_map.get(item.word_id)
        if word is None:
            continue
        submitted = (item.submitted_answer or "").strip()
        if item.activity_type == VocabularyActivityType.FLASHCARD_GOT_IT:
            is_correct = True
            stored_ans = submitted or "got_it"
        elif item.activity_type == VocabularyActivityType.FLASHCARD_NEED_PRACTICE:
            is_correct = False
            stored_ans = submitted or "need_practice"
        elif item.activity_type == VocabularyActivityType.MEANING_MCQ:
            is_correct = bool(submitted) and submitted.lower() == (word.meaning_en or "").strip().lower()
            stored_ans = submitted or "(skipped)"
        else:
            valid_syns = [s.strip().lower() for s in (word.synonyms or []) if (s or "").strip()]
            primary = _primary_synonym(word).lower()
            valid_set = set(valid_syns) if valid_syns else {primary}
            is_correct = bool(submitted) and submitted.lower() in valid_set
            stored_ans = submitted or "(skipped)"

        db.add(
            VocabularyAttempt(
                student_id=user.id,
                word_id=word.id,
                activity_type=item.activity_type,
                submitted_answer=stored_ans,
                is_correct=is_correct,
            )
        )
        saved += 1
    if saved > 0:
        db.commit()
    return BatchAttemptOut(saved=saved)


@router.get("/words", response_model=list[WordCardOut])
def list_practice_words(
    response: Response,
    difficulty: str | None = None,
    lesson_number: int | None = Query(default=None, ge=1, le=6),
    only_weak: bool = False,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    response.headers["Cache-Control"] = "private, max-age=60"
    if difficulty and difficulty not in ("easy", "medium", "hard"):
        raise ValidationAppError("Invalid difficulty filter")
    words = _cached_published_word_dicts(db)
    if difficulty:
        words = [w for w in words if w["difficulty"] == difficulty]
    if lesson_number is not None:
        words = [w for w in words if w["lesson_number"] == lesson_number]
    status_map = _latest_flashcard_status_map(db, user.id)
    if only_weak:
        words = [w for w in words if status_map.get(w["word_id"]) == "need_practice"]
    return [WordCardOut(**w, latest_status=status_map.get(w["word_id"])) for w in words]


@router.post("/flashcard", response_model=FlashcardMarkOut)
def mark_flashcard(
    payload: FlashcardMarkRequest,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    word = _get_published_word_or_404(db, payload.word_id)
    act_type = (
        VocabularyActivityType.FLASHCARD_GOT_IT
        if payload.status == "got_it"
        else VocabularyActivityType.FLASHCARD_NEED_PRACTICE
    )
    db.add(
        VocabularyAttempt(
            student_id=user.id,
            word_id=word.id,
            activity_type=act_type,
            submitted_answer=payload.status,
            is_correct=(payload.status == "got_it"),
        )
    )
    db.commit()
    return FlashcardMarkOut(word_id=word.id, status=payload.status)


@router.post("/synonyms/test", response_model=SynonymTestBuildOut)
def build_synonym_test(
    payload: SynonymTestBuildRequest,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    all_words = _published_words(db)
    if len(all_words) < 4:
        raise ValidationAppError("At least 4 published PDF words are needed to start Test Mode.")

    if payload.word_ids:
        id_set = set(payload.word_ids)
        pool = [w for w in all_words if w.id in id_set]
        title = "Retry Wrong Words"
    elif payload.lesson_number is not None:
        pool = [w for w in all_words if w.lesson_number == payload.lesson_number]
        title = f"Unit {payload.lesson_number}: {UNIT_TITLES[payload.lesson_number]}"
    else:
        pool = list(all_words)
        title = "All Units (PDF Synonyms)"

    if not pool:
        raise ValidationAppError("No published PDF words found for this selection.")

    random.shuffle(pool)
    selected = pool if payload.count == 0 else pool[: payload.count]

    questions: list[SynonymTestQuestionOut] = []
    for idx, word in enumerate(selected):
        # Mix synonym and meaning MCQs gently (first half / alternating)
        mode = "choose" if idx % 2 == 0 else "meaning"
        options = _build_mcq_options(word, mode, all_words)
        questions.append(
            SynonymTestQuestionOut(
                word_id=word.id,
                mode=mode,
                difficulty=word.difficulty,
                lesson_number=word.lesson_number,
                lesson_title=_unit_title(word.lesson_number),
                speech_text=word.word,
                hint_meaning_ta=word.meaning_ta,
                options=options,
            )
        )
    return SynonymTestBuildOut(title=title, lesson_number=payload.lesson_number, questions=questions)


@router.post("/synonyms/test/submit", response_model=SynonymTestSubmitOut)
def submit_synonym_test(
    payload: SynonymTestSubmitRequest,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    all_words = _published_words(db)
    word_map = {w.id: w for w in all_words}
    results: list[SynonymTestResultItem] = []
    wrong_word_ids: list[uuid.UUID] = []
    score = 0

    for item in payload.answers:
        word = word_map.get(item.word_id)
        if word is None:
            raise NotFoundError("One of the test words is no longer available")
        selected = (item.selected_answer or "").strip()
        if item.mode == "choose":
            valid_syns = [s.strip() for s in (word.synonyms or []) if (s or "").strip()]
            correct_display = _primary_synonym(word)
            is_correct = bool(selected) and selected.lower() in {s.lower() for s in valid_syns}
            activity_type = VocabularyActivityType.SYNONYM_MCQ
        else:
            correct_display = word.meaning_en.strip()
            is_correct = bool(selected) and selected.lower() == correct_display.lower()
            activity_type = VocabularyActivityType.MEANING_MCQ

        if is_correct:
            score += 1
        else:
            if word.id not in wrong_word_ids:
                wrong_word_ids.append(word.id)

        db.add(
            VocabularyAttempt(
                student_id=user.id,
                word_id=word.id,
                activity_type=activity_type,
                submitted_answer=selected or "(skipped)",
                is_correct=is_correct,
            )
        )

        wrong_note = (
            None
            if is_correct or not selected
            else _lookup_wrong_option_note(
                db, mode=item.mode, selected=selected, target_word_id=word.id, all_words=all_words
            )
        )
        results.append(
            SynonymTestResultItem(
                word_id=word.id,
                mode=item.mode,
                word=word.word,
                lesson_number=word.lesson_number,
                lesson_title=_unit_title(word.lesson_number),
                selected_answer=selected,
                correct_answer=correct_display,
                is_correct=is_correct,
                meaning_en=word.meaning_en,
                meaning_ta=word.meaning_ta,
                synonyms=list(word.synonyms or []),
                example_sentence=word.example_sentence,
                example_sentence_ta=word.example_sentence_ta,
                selected_option_note=wrong_note,
            )
        )

    db.commit()
    total = len(results)
    percentage = round((score / total) * 100, 1) if total else 0.0
    return SynonymTestSubmitOut(
        score=score,
        total=total,
        percentage=percentage,
        results=results,
        wrong_word_ids=wrong_word_ids,
    )


@router.get("/summary", response_model=PracticeSummaryOut)
def practice_summary(
    response: Response,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    response.headers["Cache-Control"] = "private, max-age=30"
    published_count = len(_cached_published_word_dicts(db))
    quiz_types = (*SYNONYM_QUIZ_TYPES, VocabularyActivityType.SPELLING)
    grouped = db.execute(
        select(
            VocabularyAttempt.activity_type,
            func.count(VocabularyAttempt.id),
            func.coalesce(func.sum(case((VocabularyAttempt.is_correct.is_(True), 1), else_=0)), 0),
        )
        .where(
            VocabularyAttempt.student_id == user.id,
            VocabularyAttempt.activity_type.in_(quiz_types),
        )
        .group_by(VocabularyAttempt.activity_type)
    ).all()

    syn_test_total = syn_test_cor = 0
    match_total = match_cor = 0
    sp_total = sp_cor = 0
    for act_type, cnt_raw, cor_raw in grouped:
        cnt = int(cnt_raw)
        cor = int(cor_raw)
        if act_type in (VocabularyActivityType.SYNONYM_MCQ, VocabularyActivityType.MEANING_MCQ):
            syn_test_total += cnt
            syn_test_cor += cor
        elif act_type == VocabularyActivityType.SYNONYM_MATCH:
            match_total += cnt
            match_cor += cor
        elif act_type == VocabularyActivityType.SPELLING:
            sp_total += cnt
            sp_cor += cor

    syn_total = syn_test_total + match_total
    syn_correct = syn_test_cor + match_cor
    grand_total = syn_total + sp_total
    grand_correct = syn_correct + sp_cor

    wrong_rows = db.execute(
        select(
            VocabularyAttempt.word_id,
            VocabularyWord.word,
            VocabularyWord.lesson_number,
            VocabularyWord.meaning_ta,
            func.count(VocabularyAttempt.id).label("wrong_count"),
            func.max(VocabularyAttempt.activity_type).label("last_type"),
        )
        .join(VocabularyWord, VocabularyWord.id == VocabularyAttempt.word_id)
        .where(
            VocabularyAttempt.student_id == user.id,
            VocabularyAttempt.is_correct.is_(False),
            VocabularyAttempt.activity_type.in_(quiz_types),
            VocabularyWord.status == VocabularyStatus.PUBLISHED,
        )
        .group_by(
            VocabularyAttempt.word_id,
            VocabularyWord.word,
            VocabularyWord.lesson_number,
            VocabularyWord.meaning_ta,
        )
        .order_by(func.count(VocabularyAttempt.id).desc())
        .limit(8)
    ).all()

    return PracticeSummaryOut(
        published_words_count=published_count,
        can_practice_synonyms=published_count >= 4,
        total_attempts=grand_total,
        total_correct=grand_correct,
        total_wrong=grand_total - grand_correct,
        synonyms_attempts=syn_total,
        synonyms_correct=syn_correct,
        synonyms_wrong=syn_total - syn_correct,
        synonyms_accuracy_percent=_percent(syn_correct, syn_total),
        synonym_test_attempts=syn_test_total,
        synonym_test_correct=syn_test_cor,
        synonym_test_wrong=syn_test_total - syn_test_cor,
        match_attempts=match_total,
        match_correct=match_cor,
        match_wrong=match_total - match_cor,
        spelling_attempts=sp_total,
        spelling_correct=sp_cor,
        spelling_wrong=sp_total - sp_cor,
        spelling_accuracy_percent=_percent(sp_cor, sp_total),
        weak_words=[
            WeakWordOut(
                word_id=row[0],
                word=row[1],
                lesson_number=row[2],
                lesson_title=_unit_title(row[2]),
                meaning_ta=row[3],
                wrong_count=int(row[4]),
                last_activity_type=str(row[5]),
            )
            for row in wrong_rows
        ],
    )


@router.get("/synonyms/question", response_model=SynonymQuestionOut)
def get_synonym_question(
    mode: str = Query(default="choose", pattern="^(choose|meaning)$"),
    difficulty: str | None = None,
    lesson_number: int | None = Query(default=None, ge=1, le=6),
    exclude_id: uuid.UUID | None = None,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    all_words = _published_words(db)
    if len(all_words) < 4:
        raise ValidationAppError("At least 4 published vocabulary words are needed to start Synonyms Practice.")

    candidates = _published_words(db, difficulty=difficulty, lesson_number=lesson_number)
    if not candidates:
        candidates = all_words
    pool = [w for w in candidates if w.id != exclude_id] or candidates
    target = random.choice(pool)
    options = _build_mcq_options(target, mode, all_words)

    return SynonymQuestionOut(
        word_id=target.id,
        mode=mode,
        difficulty=target.difficulty,
        lesson_number=target.lesson_number,
        lesson_title=_unit_title(target.lesson_number),
        speech_text=target.word,
        hint_meaning_ta=target.meaning_ta,
        options=options,
    )


@router.post("/synonyms/check", response_model=SynonymCheckOut)
def check_synonym_question(
    payload: SynonymCheckRequest,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    word = _get_published_word_or_404(db, payload.word_id)
    selected = payload.selected_answer.strip()

    if payload.mode == "choose":
        valid_syns = [s.strip() for s in (word.synonyms or []) if (s or "").strip()]
        correct_display = _primary_synonym(word)
        is_correct = selected.lower() in {s.lower() for s in valid_syns}
        activity_type = VocabularyActivityType.SYNONYM_MCQ
    else:
        correct_display = word.meaning_en
        is_correct = selected.lower() == word.meaning_en.strip().lower()
        activity_type = VocabularyActivityType.MEANING_MCQ

    db.add(
        VocabularyAttempt(
            student_id=user.id,
            word_id=word.id,
            activity_type=activity_type,
            submitted_answer=selected,
            is_correct=is_correct,
        )
    )
    db.commit()

    wrong_note = (
        None
        if is_correct
        else _lookup_wrong_option_note(db, mode=payload.mode, selected=selected, target_word_id=word.id)
    )

    return SynonymCheckOut(
        is_correct=is_correct,
        correct_answer=correct_display,
        selected_answer=selected,
        word=word.word,
        lesson_number=word.lesson_number,
        lesson_title=_unit_title(word.lesson_number),
        meaning_en=word.meaning_en,
        meaning_ta=word.meaning_ta,
        synonyms=list(word.synonyms or []),
        example_sentence=word.example_sentence,
        example_sentence_ta=word.example_sentence_ta,
        selected_option_note=wrong_note,
    )


@router.get("/synonyms/match", response_model=MatchRoundOut)
def get_match_round(
    difficulty: str | None = None,
    lesson_number: int | None = Query(default=None, ge=1, le=6),
    exclude_ids: str | None = Query(default=None, max_length=2000),
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    all_words = _published_words(db)
    if len(all_words) < 4:
        raise ValidationAppError("At least 4 published vocabulary words are needed for Match Words.")

    excluded: set[uuid.UUID] = set()
    if exclude_ids:
        for part in exclude_ids.split(","):
            part = part.strip()
            if not part:
                continue
            try:
                excluded.add(uuid.UUID(part))
            except ValueError:
                continue

    candidates = _published_words(db, difficulty=difficulty, lesson_number=lesson_number)
    if len(candidates) < 4:
        candidates = list(all_words)

    target_size = 5 if len(candidates) >= 5 else 4
    fresh = [w for w in candidates if w.id not in excluded]
    rest = [w for w in candidates if w.id in excluded]
    random.shuffle(fresh)
    random.shuffle(rest)
    ordered = [*fresh, *rest]

    chosen: list[VocabularyWord] = []
    used_syns: set[str] = set()
    for w in ordered:
        syn = _primary_synonym(w)
        if syn.lower() in used_syns:
            continue
        used_syns.add(syn.lower())
        chosen.append(w)
        if len(chosen) == target_size:
            break

    if len(chosen) < 4:
        raise ValidationAppError("Need at least 4 published words with distinct synonyms for Match Words.")

    left = [
        MatchWordItem(id=w.id, word=w.word, lesson_number=w.lesson_number, hint_meaning_ta=w.meaning_ta) for w in chosen
    ]
    right = [MatchSynonymItem(synonym=_primary_synonym(w)) for w in chosen]
    random.shuffle(right)
    return MatchRoundOut(words=left, synonyms=right)


@router.post("/synonyms/match/check", response_model=MatchCheckOut)
def check_match_round(
    payload: MatchCheckRequest,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    results: list[MatchPairResult] = []
    score = 0
    for pair in payload.pairs:
        word = _get_published_word_or_404(db, pair.word_id)
        correct_syn = _primary_synonym(word)
        selected_syn = pair.synonym.strip()
        valid_lower = {s.strip().lower() for s in (word.synonyms or []) if (s or "").strip()}
        is_correct = selected_syn.lower() in valid_lower or selected_syn.lower() == correct_syn.lower()
        if is_correct:
            score += 1
        db.add(
            VocabularyAttempt(
                student_id=user.id,
                word_id=word.id,
                activity_type=VocabularyActivityType.SYNONYM_MATCH,
                submitted_answer=selected_syn,
                is_correct=is_correct,
            )
        )
        results.append(
            MatchPairResult(
                word_id=word.id,
                word=word.word,
                lesson_number=word.lesson_number,
                lesson_title=_unit_title(word.lesson_number),
                selected_synonym=selected_syn,
                correct_synonym=correct_syn,
                is_correct=is_correct,
                meaning_en=word.meaning_en,
                meaning_ta=word.meaning_ta,
                synonyms=list(word.synonyms or []),
                example_sentence=word.example_sentence,
                example_sentence_ta=word.example_sentence_ta,
            )
        )
    db.commit()
    return MatchCheckOut(score=score, total=len(results), results=results)


def _build_spelling_item(target: VocabularyWord) -> SpellingNextOut:
    primary_syn = _primary_synonym(target)
    letters_only = len(primary_syn.replace(" ", ""))
    return SpellingNextOut(
        word_id=target.id,
        difficulty=target.difficulty,
        lesson_number=target.lesson_number,
        lesson_title=_unit_title(target.lesson_number),
        speech_text=target.word,
        question_word=target.word,
        hint_meaning_ta=target.meaning_ta,
        letter_count=letters_only,
        first_letter=primary_syn[0] if primary_syn else None,
        speech_sentence=target.example_sentence,
        masked_sentence=_mask_word_in_sentence(target.example_sentence, target.word),
    )


def _spelling_pool(
    db: Session,
    *,
    user: Profile,
    difficulty: str | None = None,
    lesson_number: int | None = None,
    only_wrong: bool = False,
) -> list[VocabularyWord]:
    if only_wrong:
        wrong_word_ids = list(
            db.scalars(
                select(VocabularyAttempt.word_id)
                .join(VocabularyWord, VocabularyWord.id == VocabularyAttempt.word_id)
                .where(
                    VocabularyAttempt.student_id == user.id,
                    VocabularyAttempt.activity_type == VocabularyActivityType.SPELLING,
                    VocabularyAttempt.is_correct.is_(False),
                    VocabularyWord.status == VocabularyStatus.PUBLISHED,
                )
                .distinct()
            )
        )
        if not wrong_word_ids:
            raise ValidationAppError("You have no wrong words to retry right now.")
        return list(db.scalars(select(VocabularyWord).where(VocabularyWord.id.in_(wrong_word_ids))))
    all_words = _published_words(db)
    if not all_words:
        raise ValidationAppError("No published vocabulary words are available yet.")
    words = _published_words(db, difficulty=difficulty, lesson_number=lesson_number)
    return words or all_words


@router.get("/spelling/set", response_model=list[SpellingNextOut])
def get_spelling_set(
    difficulty: str | None = None,
    lesson_number: int | None = Query(default=None, ge=1, le=6),
    only_wrong: bool = False,
    count: int = Query(default=5, ge=1, le=20),
    exclude_ids: str | None = Query(default=None, max_length=2000),
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    words = _spelling_pool(db, user=user, difficulty=difficulty, lesson_number=lesson_number, only_wrong=only_wrong)
    excluded: set[uuid.UUID] = set()
    if exclude_ids:
        for part in exclude_ids.split(","):
            part = part.strip()
            if not part:
                continue
            try:
                excluded.add(uuid.UUID(part))
            except ValueError:
                continue
    fresh = [w for w in words if w.id not in excluded]
    rest = [w for w in words if w.id in excluded]
    random.shuffle(fresh)
    random.shuffle(rest)
    ordered = [*fresh, *rest]
    chosen = ordered[:count]
    return [_build_spelling_item(w) for w in chosen]


@router.get("/spelling/next", response_model=SpellingNextOut)
def get_next_spelling_word(
    difficulty: str | None = None,
    lesson_number: int | None = Query(default=None, ge=1, le=6),
    only_wrong: bool = False,
    exclude_id: uuid.UUID | None = None,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    words = _spelling_pool(db, user=user, difficulty=difficulty, lesson_number=lesson_number, only_wrong=only_wrong)
    pool = [w for w in words if w.id != exclude_id] or words
    target = random.choice(pool)
    return _build_spelling_item(target)


@router.post("/spelling/check", response_model=SpellingCheckOut)
def check_spelling(
    payload: SpellingCheckRequest,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    word = _get_published_word_or_404(db, payload.word_id)
    submitted = (payload.answer or "").strip()
    valid_syns = [s.strip() for s in (word.synonyms or []) if (s or "").strip()]
    primary_syn = _primary_synonym(word)

    if payload.reveal:
        syn_display = ", ".join(valid_syns) if valid_syns else primary_syn
        return SpellingCheckOut(
            is_correct=False,
            case_mismatch_only=False,
            submitted_answer=submitted,
            expected_word=word.word,
            expected_synonym=primary_syn,
            lesson_number=word.lesson_number,
            lesson_title=_unit_title(word.lesson_number),
            meaning_en=word.meaning_en,
            meaning_ta=word.meaning_ta,
            synonyms=valid_syns,
            example_sentence=word.example_sentence,
            example_sentence_ta=word.example_sentence_ta,
            message=f"Accepted synonym(s): {syn_display}",
        )

    if not submitted:
        raise ValidationAppError("Type a synonym before checking.")

    valid_lower = {s.lower() for s in valid_syns} if valid_syns else {primary_syn.lower()}
    is_correct = submitted.lower() in valid_lower

    db.add(
        VocabularyAttempt(
            student_id=user.id,
            word_id=word.id,
            activity_type=VocabularyActivityType.SPELLING,
            submitted_answer=submitted,
            is_correct=is_correct,
        )
    )
    db.commit()

    if is_correct:
        return SpellingCheckOut(
            is_correct=True,
            case_mismatch_only=False,
            submitted_answer=submitted,
            expected_word=word.word,
            expected_synonym=primary_syn,
            lesson_number=word.lesson_number,
            lesson_title=_unit_title(word.lesson_number),
            meaning_en=word.meaning_en,
            meaning_ta=word.meaning_ta,
            synonyms=valid_syns,
            example_sentence=word.example_sentence,
            example_sentence_ta=word.example_sentence_ta,
            message="Correct! That is a right synonym.",
        )

    return SpellingCheckOut(
        is_correct=False,
        case_mismatch_only=False,
        submitted_answer=submitted,
        expected_word=None,
        expected_synonym=None,
        lesson_number=word.lesson_number,
        lesson_title=_unit_title(word.lesson_number),
        meaning_en=None,
        meaning_ta=None,
        synonyms=[],
        example_sentence=None,
        example_sentence_ta=None,
        message="Not quite right. Try another synonym or use Hint / Show answer.",
    )
