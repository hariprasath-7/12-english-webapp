# ruff: noqa: E501
"""Idempotent seed for TN 12th English Poetry (Q.21-26 Q&A, Figures of Speech, Q.31-33 ERC).

Source: Uploaded PDF KANI_MATHS_12th_ENGLISH_STUDY_MATERIALS (pages 15-22 & 25-27).
Only obvious spelling/typos are cleaned (e.g. 'Doru Dutt' -> 'Toru Dutt').

Run from backend/: ../.venv/Scripts/python.exe scripts/seed_pdf_poetry.py
"""

import re
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.models.exam import PoetryItem  # noqa: E402

POEMS_META = {
    1: ("The Castle", "Edwin Muir"),
    2: ("Our Casuarina Tree", "Toru Dutt"),
    3: ("All the World's a Stage", "William Shakespeare"),
    4: ("Ulysses", "Alfred Tennyson"),
    5: ("A Father to his Son", "Carl Sandburg"),
    6: ("Incident of the French Camp", "Robert Browning"),
}

FIGURE_TIPS = {
    "Simile": (
        "Comparison using 'like' or 'as' → Simile.",
        "'like' அல்லது 'as' என்ற ஒப்பீட்டுச் சொல் வந்தால் Simile.",
    ),
    "Metaphor": (
        "Direct comparison WITHOUT 'like' or 'as' → Metaphor.",
        "'like / as' இல்லாமல் நேரடியாக ஒப்பிட்டால் Metaphor.",
    ),
    "Personification": (
        "Giving a human action or feeling to a thing/nature → Personification.",
        "மனிதச் செயலை உயிரற்ற பொருள் அல்லது இயற்கைக்குச் சொன்னால் Personification.",
    ),
    "Alliteration": (
        "Two or more words starting with the same consonant sound → Alliteration.",
        "ஒரே மெய்யொலியில் தொடங்கும் சொற்கள் அருகருகே வந்தால் Alliteration.",
    ),
    "Rhetorical question": (
        "A question asked for effect, not expecting an answer → Rhetorical question.",
        "பதில் எதிர்பார்க்காமல் அழுத்தத்திற்காகக் கேட்கப்படும் கேள்வி → Rhetorical question.",
    ),
    "Repetition": (
        "Same word or phrase repeated for emphasis → Repetition.",
        "ஒரே சொல் அல்லது சொற்றொடர் மீண்டும் மீண்டும் வந்தால் Repetition.",
    ),
    "Transferred Epithet": (
        "Describing word moved from a person to a nearby noun → Transferred Epithet.",
        "ஒருவரின் பண்பை அருகில் உள்ள பொருளுக்கு மாற்றிச் சொல்வது → Transferred Epithet.",
    ),
}

FIGURE_DISTRACTOR_POOL = [
    "Simile",
    "Metaphor",
    "Personification",
    "Alliteration",
    "Rhetorical question",
    "Repetition",
    "Transferred Epithet",
]


def chunk_answer(text: str) -> list[str]:
    """Split a short answer into 2-4 kid-friendly tappable chunks."""
    words = [w for w in text.strip().split() if w]
    if len(words) <= 3:
        return words
    # Target 3-5 chunks depending on length
    if len(words) <= 6:
        size = 2
    elif len(words) <= 10:
        size = 3
    else:
        size = 4
    chunks: list[str] = []
    for i in range(0, len(words), size):
        chunks.append(" ".join(words[i : i + size]))
    # Merge tiny trailing 1-word chunk if it makes cleaner blocks
    if len(chunks) > 2 and len(chunks[-1].split()) == 1:
        chunks[-2] = f"{chunks[-2]} {chunks[-1]}"
        chunks.pop()
    return chunks


def pick_figure_options(correct: str) -> list[str]:
    opts = [correct]
    for cand in FIGURE_DISTRACTOR_POOL:
        if cand != correct and cand not in opts:
            opts.append(cand)
        if len(opts) == 4:
            break
    return opts


def pick_erc_options(poem_num: int) -> list[str]:
    correct = f"{POEMS_META[poem_num][0]} — {POEMS_META[poem_num][1]}"
    opts = [correct]
    for num in sorted(POEMS_META.keys()):
        if num != poem_num:
            opts.append(f"{POEMS_META[num][0]} — {POEMS_META[num][1]}")
        if len(opts) == 4:
            break
    return opts


# Each QA entry: (slug, poem_num, stanza, line, question, answer, answer_ta, keywords, distractors[3])
QA_ITEMS: list[tuple[str, int, str, str, str, str, str, list[str], list[str]]] = [
    # --- Poem 1: The Castle (Edwin Muir) ---
    (
        "p1-qa-1",
        1,
        "a",
        "All through the summer at ease we lay / And daily from the turret wall / We watched the mowers in the hay",
        "Who does 'we' refer to?",
        "'We' refers to soldiers.",
        "'We' என்பது கோட்டை வீரர்களைக் குறிக்கிறது.",
        ["soldiers"],
        ["'We' refers to farmers.", "'We' refers to the mowers.", "'We' refers to enemies."],
    ),
    (
        "p1-qa-2",
        1,
        "a",
        "All through the summer at ease we lay / And daily from the turret wall / We watched the mowers in the hay",
        "How did the soldiers spend the summer days?",
        "The soldiers spent the summer days relaxing.",
        "வீரர்கள் கோடை நாட்களை ஓய்வாகவும் நிம்மதியாகவும் கழித்தனர்.",
        ["relaxing", "summer days"],
        [
            "The soldiers fought battles every day.",
            "The soldiers worked in the hay field.",
            "The soldiers repaired the castle walls.",
        ],
    ),
    (
        "p1-qa-3",
        1,
        "a",
        "All through the summer at ease we lay / And daily from the turret wall / We watched the mowers in the hay",
        "What could they watch from the turret wall?",
        "They could watch the mowers from the turret wall.",
        "கோட்டைக் கோபுரச் சுவரிலிருந்து புல் அறுப்பவர்களைப் பார்க்க முடிந்தது.",
        ["mowers", "turret wall"],
        [
            "They could watch ships in the sea.",
            "They could watch the enemy army marching.",
            "They could watch birds flying over the sea.",
        ],
    ),
    (
        "p1-qa-4",
        1,
        "b",
        "Our gates were strong, our walls were thick, / so smooth and high, no man could win.",
        "How safe was the castle?",
        "The gates were strong, the walls were thick and high.",
        "கோட்டையின் வாயில்கள் வலுவானவை; சுவர்கள் தடிமனாகவும் உயரமாகவும் இருந்தன.",
        ["gates", "strong", "walls", "thick", "high"],
        [
            "The gates were old and broken.",
            "The castle had no walls around it.",
            "The walls were very low and weak.",
        ],
    ),
    (
        "p1-qa-5",
        1,
        "b",
        "Our gates were strong, our walls were thick, / so smooth and high, no man could win.",
        "What was the firm belief of the soldiers?",
        "No man could win the castle.",
        "எந்த மனிதனாலும் அந்தக் கோட்டையை வெல்ல முடியாது என்று வீரர்கள் உறுதியாக நம்பினர்.",
        ["No man", "win the castle"],
        [
            "Enemies would climb over easily.",
            "The guard would open the gate.",
            "They would leave the castle in summer.",
        ],
    ),
    (
        "p1-qa-6",
        1,
        "c",
        "A foothold there, no clever trick / Could take us dead or quick, / Only a bird could have got in.",
        "What was challenging?",
        "Climbing the high walls of the castle was challenging.",
        "கோட்டையின் உயரமான சுவர்களில் ஏறுவது மிகவும் சவாலாக இருந்தது.",
        ["Climbing", "high walls"],
        [
            "Feeding the soldiers was challenging.",
            "Crossing the hay field was challenging.",
            "Opening the wicket gate was challenging.",
        ],
    ),
    (
        "p1-qa-7",
        1,
        "c",
        "A foothold there, no clever trick / Could take us dead or quick, / Only a bird could have got in.",
        "Which aspect of the castle's strength is conveyed by the above lines?",
        "The high and the thick walls of the castle are said in the above lines.",
        "கோட்டையின் உயரமும் தடிமனும் ஆன சுவர்களின் வலிமை கூறப்படுகிறது.",
        ["high", "thick walls"],
        [
            "The castle was protected by wild animals.",
            "The castle was hidden underground.",
            "The castle had a big moat of fire.",
        ],
    ),
    (
        "p1-qa-8",
        1,
        "d",
        "Oh then our maze of tunneled stone / Grew thin and treacherous as air. / The castle was lost without a groan, / The famous citadel overthrown,",
        "Bring out the contrast in the first two lines.",
        "Even the winding path and stony walls have become nothing.",
        "வளைந்து செல்லும் பாதைகளும் கற்சுவர்களும் கூட ஒன்றுமில்லாமல் போய்விட்டன.",
        ["winding path", "stony walls", "nothing"],
        [
            "The summer became winter suddenly.",
            "The soldiers became happy and sang.",
            "The gates became stronger than steel.",
        ],
    ),
    (
        "p1-qa-9",
        1,
        "d",
        "Oh then our maze of tunneled stone / Grew thin and treacherous as air. / The castle was lost without a groan, / The famous citadel overthrown,",
        "What happened to the castle?",
        "The castle was captured by the enemies.",
        "கோட்டை எதிரிகளால் கைப்பற்றப்பட்டது.",
        ["captured", "enemies"],
        [
            "The castle was saved by a bird.",
            "The castle was rebuilt in gold.",
            "The castle survived the long war.",
        ],
    ),
    (
        "p1-qa-10",
        1,
        "e",
        "We could do nothing, being sold.",
        "Why couldn't they do anything?",
        "The guard was bribed with gold.",
        "காவலர் தங்கத்திற்கு விலை போனார் (லஞ்சம் வாங்கினார்).",
        ["guard", "bribed", "gold"],
        [
            "The soldiers were sleeping at night.",
            "They had no food in the castle.",
            "The walls fell down in a storm.",
        ],
    ),
    (
        "p1-qa-11",
        1,
        "e",
        "We could do nothing, being sold.",
        "Why did they feel helpless?",
        "A traitor was there in the castle. So they felt helpless.",
        "கோட்டைக்குள் ஒரு துரோகி இருந்ததால் அவர்கள் உதவியற்றவர்களாக உணர்ந்தனர்.",
        ["traitor", "helpless"],
        [
            "A bird entered the turret room.",
            "The mowers attacked the soldiers.",
            "Their horses ran away in fear.",
        ],
    ),
    # --- Poem 2: Our Casuarina Tree (Toru Dutt) ---
    (
        "p2-qa-1",
        2,
        "a",
        "A creeper climbs, in whose embraces bound / No other tree could live",
        "Which tree is referred to in the above lines?",
        "A Casuarina tree is referred to here.",
        "இங்கே சவுக்கு மரம் (Casuarina tree) குறிப்பிடப்படுகிறது.",
        ["Casuarina tree"],
        ["A banyan tree is referred to here.", "A mango tree is referred to here.", "An oak tree is referred to here."],
    ),
    (
        "p2-qa-2",
        2,
        "a",
        "A creeper climbs, in whose embraces bound / No other tree could live",
        "How does the tree survive the tight hold of the creeper?",
        "The tree survives strong like a giant.",
        "அந்த மரம் ஒரு இராட்சதனைப் போல வலுவாகத் தாங்கி வாழ்கிறது.",
        ["survives", "strong", "giant"],
        [
            "The tree cuts off the creeper.",
            "The tree bends down to the ground.",
            "The tree sheds all its leaves.",
        ],
    ),
    (
        "p2-qa-3",
        2,
        "a",
        "A creeper climbs, in whose embraces bound / No other tree could live",
        "Why does Toru Dutt use the expression 'a creeper climbs'?",
        "The creeper climbs the tree like the python does.",
        "மலைப்பாம்பு சுற்றுவது போல் கொடி மரத்தில் ஏறுவதால் அந்தச் சொற்றொடரைப் பயன்படுத்துகிறார்.",
        ["creeper", "python"],
        [
            "The creeper flowers only in winter.",
            "The creeper looks like a small bird.",
            "The creeper breaks the giant tree.",
        ],
    ),
    (
        "p2-qa-4",
        2,
        "b",
        "The giant wears the scarf, and flowers are hung / In crimson clusters all the bough among!",
        "Who is the giant here?",
        "Casuarina tree is the giant here.",
        "இங்கே இராட்சதன் என்பது Casuarina (சவுக்கு) மரம் ஆகும்.",
        ["Casuarina tree", "giant"],
        ["The creeper is the giant here.", "The baboon is the giant here.", "The soldier is the giant here."],
    ),
    (
        "p2-qa-5",
        2,
        "b",
        "The giant wears the scarf, and flowers are hung / In crimson clusters all the bough among!",
        "Why is the scarf colourful?",
        "The scarf has clusters of crimson flowers.",
        "அந்தத் தாவணியில் (கொடியில்) சிவப்புப் பூக்கொத்துகள் இருப்பதால் வண்ணமயமாக உள்ளது.",
        ["clusters", "crimson flowers"],
        [
            "The scarf is painted by children.",
            "The scarf is made of golden leaves.",
            "The scarf shines with snow crystals.",
        ],
    ),
    (
        "p2-qa-6",
        2,
        "c",
        "'Fear, trembling hope, and Death, the skeleton, / And Time the shadow' ... May love defend thee from oblivion's curse.",
        "What does the poet mean by 'May love defend thee from oblivion's curse?'",
        "Away from forgetfulness because of love.",
        "அன்பின் காரணமாக மறதியிலிருந்து (மறக்கப்படுவதிலிருந்து) காப்பாற்றுவது.",
        ["forgetfulness", "love"],
        [
            "Safe from thunder and strong wind.",
            "Protected from wild forest animals.",
            "Saved from being cut down by axes.",
        ],
    ),
    (
        "p2-qa-7",
        2,
        "c",
        "That would thy beauty fain, oh, fain rehearse",
        "What does the expression 'fain' convey?",
        "Fain means eagerness.",
        "'Fain' என்றால் ஆர்வம் (மிகுந்த விருப்பம்) என்று பொருள்.",
        ["eagerness"],
        ["Fain means sadness.", "Fain means anger.", "Fain means darkness."],
    ),
    (
        "p2-qa-8",
        2,
        "c",
        "'Fear, trembling hope, and Death, the skeleton, / And Time the shadow'",
        "What does the poet convey through 'Fear, trembling hope'?",
        "The influence of fear could have on one's positive mindset.",
        "பயம் ஒருவரின் நேர்மறை எண்ணத்தின் மீது ஏற்படுத்தும் தாக்கத்தை இது காட்டுகிறது.",
        ["influence of fear", "positive mindset"],
        [
            "A bird shivering in the cold winter.",
            "Children playing beneath the tree.",
            "The sound of water lilies growing.",
        ],
    ),
    # --- Poem 3: All the World's a Stage (William Shakespeare) ---
    (
        "p3-qa-1",
        3,
        "a",
        "Then the whining school-boy, with his satchel / And shining morning face, creeping like snail / Unwillingly to school.",
        "Which stage of life is being referred to here by the poet?",
        "The second stage, school boy.",
        "வாழ்க்கையின் இரண்டாவது பருவம் — பள்ளிச் சிறுவன்.",
        ["second stage", "school boy"],
        ["The first stage, infant.", "The fourth stage, soldier.", "The fifth stage, justice."],
    ),
    (
        "p3-qa-2",
        3,
        "a",
        "Then the whining school-boy, with his satchel / And shining morning face, creeping like snail / Unwillingly to school.",
        "What are the characteristics of this stage?",
        "The school boy is unwilling to go to school.",
        "பள்ளிச் சிறுவன் பள்ளிக்குச் செல்ல விருப்பமில்லாமல் சிணுங்கிக்கொண்டே செல்கிறான்.",
        ["unwilling", "school"],
        [
            "He is eager to fight in wars.",
            "He speaks wise words to people.",
            "He forgets everything like a child.",
        ],
    ),
    (
        "p3-qa-3",
        3,
        "a",
        "Then the whining school-boy, with his satchel / And shining morning face, creeping like snail / Unwillingly to school.",
        "How does the boy go to school?",
        "The boy creeps like a snail.",
        "அவன் நத்தை போல் மெதுவாக ஊர்ந்து பள்ளிக்குச் செல்கிறான்.",
        ["creeps", "snail"],
        ["The boy runs fast like a deer.", "The boy rides a horse proudly.", "The boy marches like a soldier."],
    ),
    (
        "p3-qa-4",
        3,
        "a",
        "Then the whining school-boy, with his satchel / And shining morning face, creeping like snail / Unwillingly to school.",
        "Which figure of speech has been employed in the second line?",
        "Simile.",
        "Simile (உவமை அணி — 'like snail').",
        ["Simile"],
        ["Personification.", "Alliteration.", "Rhetorical question."],
    ),
    (
        "p3-qa-5",
        3,
        "b",
        "Then a soldier, full of strange oaths, and bearded like the pard, / Seeking the bubble reputation / Even in the cannon's mouth.",
        "What is the soldier ready to do?",
        "The soldier is ready to sacrifice his life for reputation.",
        "வீரன் புகழுக்காக தன் உயிரையும் தியாகம் செய்யத் தயாராக இருக்கிறான்.",
        ["sacrifice", "life", "reputation"],
        [
            "He is ready to leave the battlefield.",
            "He is ready to write poems in school.",
            "He is ready to judge people wisely.",
        ],
    ),
    (
        "p3-qa-6",
        3,
        "b",
        "Seeking the bubble reputation / Even in the cannon's mouth.",
        "Explain 'bubble reputation'.",
        "A short lived glory.",
        "நீர்க்குமிழி போலக் குறுகிய காலம் மட்டுமே நீடிக்கும் புகழ்.",
        ["short lived", "glory"],
        ["Everlasting wealth and gold.", "A brave horse in the war.", "A long peaceful summer."],
    ),
    (
        "p3-qa-7",
        3,
        "b",
        "Jealous in honour, sudden and quick in quarrel, / Seeking the bubble reputation",
        "What are the distinguishing features at this stage?",
        "Aggressive and takes risks for honour and reputation.",
        "ஆக்ரோஷமாகவும், மானம் மற்றும் புகழுக்காக ஆபத்துகளை எதிர்கொள்பவனாகவும் இருக்கிறான்.",
        ["Aggressive", "risks", "honour", "reputation"],
        [
            "Calm, silent and sleeps all day.",
            "Unwilling to leave home for school.",
            "Kind and gives advice to judges.",
        ],
    ),
    (
        "p3-qa-8",
        3,
        "c",
        "And then the justice, In fair round belly with good capon lin'd, / With eyes severe and beard of formal cut, / Full of wise saws and modern instances;",
        "Whom does justice refer to?",
        "Justice refers to a matured man with wisdom.",
        "நீதிபதி (justice) என்பது அறிவு முதிர்ந்த நடுத்தர வயது மனிதரைக் குறிக்கிறது.",
        ["matured man", "wisdom"],
        ["A young baby in nurse's arms.", "An angry soldier with a sword.", "A frail old man without teeth."],
    ),
    (
        "p3-qa-9",
        3,
        "c",
        "In fair round belly with good capon lin'd, / With eyes severe and beard of formal cut",
        "Describe his appearance.",
        "With fair belly, serious look and formal beard.",
        "அழகிய உருண்ட வயிறு, கண்டிப்பான பார்வை மற்றும் ஒழுங்கான தாடியுடன் காணப்படுகிறான்.",
        ["fair belly", "serious look", "formal beard"],
        [
            "Shining morning face with a satchel.",
            "Lean, pale and bearded like a leopard.",
            "Weak body with no eyes or teeth.",
        ],
    ),
    (
        "p3-qa-10",
        3,
        "c",
        "With eyes severe and beard of formal cut, / Full of wise saws and modern instances;",
        "How does he behave with the people around him?",
        "He behaves like a learned man.",
        "அவன் கற்றறிந்த அறிவாளியைப் போல மற்றவர்களிடம் நடந்துகொள்கிறான்.",
        ["learned man"],
        ["He quarrels quickly with everyone.", "He cries loudly like an infant.", "He hides away from all people."],
    ),
    (
        "p3-qa-11",
        3,
        "c",
        "Full of wise saws and modern instances;",
        "What does he do to show his wisdom?",
        "He tells wise sayings and modern instances.",
        "அறிவுப் பழமொழிகளையும் நவீன எடுத்துக்காட்டுகளையும் கூறித் தன் அறிவைக் காட்டுகிறான்.",
        ["wise sayings", "modern instances"],
        [
            "He fights bravely at the cannon.",
            "He draws pictures of animals.",
            "He plays music all through night.",
        ],
    ),
    # --- Poem 4: Ulysses (Alfred Tennyson) ---
    (
        "p4-qa-1",
        4,
        "a",
        "...I mete and dole / Unequal laws unto a savage race, / That hoard, and sleep, and feed, and know not me.",
        "What does Ulysses do?",
        "Ulysses gives unequal laws to different people.",
        "யுலிசஸ் வெவ்வேறு மக்களுக்குச் சமமற்ற சட்டங்களை வழங்கி ஆட்சி செய்கிறான்.",
        ["unequal laws", "different people"],
        [
            "Ulysses builds a castle on a hill.",
            "Ulysses sleeps quietly every summer.",
            "Ulysses paints portraits of sailors.",
        ],
    ),
    (
        "p4-qa-2",
        4,
        "a",
        "That hoard, and sleep, and feed, and know not me.",
        "Did he enjoy what he was doing?",
        "No, instead of a lazy life he wanted to experience it.",
        "இல்லை; சோம்பேறி வாழ்க்கைக்குப் பதிலாக உலகை அனுபவிக்க விரும்பினான்.",
        ["No", "lazy life", "experience"],
        [
            "Yes, he loved staying at home forever.",
            "Yes, he enjoyed only eating and sleeping.",
            "No, he wanted to move to a big city.",
        ],
    ),
    (
        "p4-qa-3",
        4,
        "b",
        "Yet all experience is an arch wherethro' / Gleams that untravell'd world, whose margin fades / For ever and forever when I move.",
        "What is 'experience' compared to?",
        "Experience is compared to an arch.",
        "அனுபவம் என்பது ஒரு வளைவுடன் (arch) ஒப்பிடப்படுகிறது.",
        ["arch"],
        ["Experience is compared to a ship.", "Experience is compared to a cloud.", "Experience is compared to a sword."],
    ),
    (
        "p4-qa-4",
        4,
        "b",
        "Gleams that untravell'd world, whose margin fades / For ever and forever when I move.",
        "How do the lines convey that the experience is endless?",
        "There is no end to life like the horizon.",
        "அடிவானத்தைப் போல வாழ்க்கை அனுபவத்திற்கும் முடிவே இல்லை.",
        ["no end", "horizon"],
        [
            "He plans to stop travelling soon.",
            "The sea is very small and calm.",
            "Only young people can learn new things.",
        ],
    ),
    (
        "p4-qa-5",
        4,
        "c",
        "Little remains: but every hour is saved / From that eternal silence, something more, / A bringer of new things",
        "How is every hour important to Ulysses?",
        "Ulysses wants to gain knowledge and experience in the limited time.",
        "குறைந்த காலத்திற்குள் அறிவையும் அனுபவத்தையும் பெற ஒவ்வொரு மணி நேரமும் முக்கியம்.",
        ["knowledge", "experience", "limited time"],
        [
            "He wants to sleep peacefully for hours.",
            "He wants to count his gold coins.",
            "He wants to build taller walls.",
        ],
    ),
    (
        "p4-qa-6",
        4,
        "c",
        "Little remains: but every hour is saved / From that eternal silence",
        "What does the term 'Little remains' convey?",
        "He has few more days before his death.",
        "தன் மரணத்திற்கு இன்னும் சில நாட்களே உள்ளன என்பதை இது கூறுகிறது.",
        ["few more days", "death"],
        [
            "He has very little food in the ship.",
            "He has a few coins left to spend.",
            "His island has very little land.",
        ],
    ),
    (
        "p4-qa-7",
        4,
        "d",
        "This is my son, mine own Telemachus, / To whom I leave the sceptre and the isle / Well-loved of me,",
        "Who does Ulysses entrust his kingdom to in his absence?",
        "Ulysses entrusts his kingdom to his son, Telemachus.",
        "யுலிசஸ் தன் ஆட்சியைத் தன் மகன் டெலிமாக்கஸிடம் ஒப்படைக்கிறான்.",
        ["son", "Telemachus"],
        [
            "To his brave old mariners.",
            "To the king of Troy.",
            "To a loyal castle guard.",
        ],
    ),
    (
        "p4-qa-8",
        4,
        "d",
        "To whom I leave the sceptre and the isle",
        "Bring out the significance of the 'sceptre'.",
        "'Sceptre' means the ceremonial staff that denotes the power of the king.",
        "'Sceptre' (செங்கோல்) என்பது அரசரின் அதிகாரத்தைக் குறிக்கும் சடங்குக் கோல் ஆகும்.",
        ["ceremonial staff", "power of the king"],
        [
            "A sword used by young soldiers.",
            "A map guiding sailors in storms.",
            "A golden crown worn during summer.",
        ],
    ),
    (
        "p4-qa-9",
        4,
        "e",
        "That ever with a frolic welcome took / The thunder and the sunshine, and opposed",
        "What do 'thunder and sunshine' refer to?",
        "'Thunder and sunshine' refer to good and bad times of people and climate.",
        "'இடியும் வெயிலும்' என்பது நல்ல மற்றும் கெட்ட காலங்களையும் வானிலையையும் குறிக்கிறது.",
        ["good and bad times", "climate"],
        [
            "Day and night on the island.",
            "Gold and silver inside the ship.",
            "Old and young sailors on board.",
        ],
    ),
    (
        "p4-qa-10",
        4,
        "e",
        "That ever with a frolic welcome took / The thunder and the sunshine",
        "What do we infer about the attitude of the sailors?",
        "The sailors are ready to accept any situation at sea.",
        "கடலில் வரும் எந்தச் சூழலையும் மகிழ்ச்சியுடன் ஏற்க மாலுமிகள் தயாராக உள்ளனர்.",
        ["sailors", "accept any situation"],
        [
            "They are scared of sailing in rain.",
            "They want to rest on the shore.",
            "They refuse to obey Ulysses.",
        ],
    ),
    (
        "p4-qa-11",
        4,
        "f",
        "Death closes all: but something ere the end, / Some work of noble note, may yet be done, / Not unbecoming men that strove with Gods.",
        "How do these lines convey the undying spirit of Ulysses?",
        "Death is the end of all. Ulysses believes that he can do great things before death.",
        "மரணம் எல்லாவற்றிற்கும் முடிவு என்றாலும், அதற்கு முன் பெரிய சாதனைகள் செய்ய முடியும் என்று நம்புகிறான்.",
        ["Death", "great things", "before death"],
        [
            "He fears death and stops sailing.",
            "He asks his son to defeat the Gods.",
            "He thinks old age ends all hope.",
        ],
    ),
    (
        "p4-qa-12",
        4,
        "f",
        "Death closes all: but something ere the end, / Some work of noble note, may yet be done, / Not unbecoming men that strove with Gods.",
        "Pick out the words in alliteration in the above lines.",
        "Death - done, something - strove, noble - note.",
        "ஒரே எழுத்தில் தொடங்கும் சொற்கள்: Death-done, something-strove, noble-note.",
        ["Death - done", "something - strove", "noble - note"],
        ["closes - end, work - may.", "men - Gods, all - ere.", "becoming - yet, but - all."],
    ),
    (
        "p4-qa-13",
        4,
        "g",
        "...for my purpose holds / To sail beyond the sunset, and the baths / Of all the western stars, until I die.",
        "What was Ulysses' purpose in life?",
        "Ulysses' purpose of life was to travel all over the world.",
        "யுலிசஸின் வாழ்க்கை நோக்கம் உலகம் முழுவதும் பயணம் செய்வது.",
        ["travel", "all over the world"],
        [
            "To rule his quiet island peacefully.",
            "To save money for his son.",
            "To settle near the sunset beach.",
        ],
    ),
    (
        "p4-qa-14",
        4,
        "g",
        "To sail beyond the sunset, and the baths / Of all the western stars, until I die.",
        "How long would his venture last?",
        "His venture would last till his death.",
        "அவரது பயணம் அவரது மரணம் வரை தொடரும்.",
        ["till his death"],
        ["Only until the next summer.", "For exactly seven days.", "Until his son grows old."],
    ),
    (
        "p4-qa-15",
        4,
        "h",
        "One equal temper of heroic hearts, / Made weak by time and fate, but strong in will / To strive, to seek, to find, and not to yield.",
        "Though made weak by time and fate, the hearts are heroic. Explain.",
        "Though old, the sailors' hearts and minds are firm.",
        "வயதானாலும் மாலுமிகளின் மனமும் உறுதியும் மிக வலுவாக உள்ளன.",
        ["Though old", "hearts", "firm"],
        [
            "The sailors forgot how to sail.",
            "Their hearts became weak and fearful.",
            "They wanted to return home safely.",
        ],
    ),
    (
        "p4-qa-16",
        4,
        "h",
        "One equal temper of heroic hearts, / Made weak by time and fate, but strong in will / To strive, to seek, to find, and not to yield.",
        "Pick out the words in alliteration in the above lines.",
        "Temper - time, heroic - hearts, fate - find, strive - seek.",
        "ஒரே எழுத்தில் தொடங்கும் சொற்கள்: Temper-time, heroic-hearts, fate-find, strive-seek.",
        ["Temper - time", "heroic - hearts", "fate - find", "strive - seek"],
        ["equal - weak, strong - yield.", "made - will, one - not.", "but - and, hearts - fate."],
    ),
    # --- Poem 5: A Father to his Son (Carl Sandburg) ---
    (
        "p5-qa-1",
        5,
        "a",
        "Life is hard; be steel; be a rock",
        "How should one face life?",
        "One should face life boldly.",
        "வாழ்க்கையைத் தைரியமாகவும் உறுதியாகவும் எதிர்கொள்ள வேண்டும்.",
        ["face life", "boldly"],
        ["One should hide from problems.", "One should live softly forever.", "One should avoid all people."],
    ),
    (
        "p5-qa-2",
        5,
        "a",
        "Life is hard; be steel; be a rock",
        "Identify the figure of speech in the above line.",
        "Metaphor.",
        "Metaphor (உருவக அணி — life is steel / rock).",
        ["Metaphor"],
        ["Simile.", "Alliteration.", "Rhetorical question."],
    ),
    (
        "p5-qa-3",
        5,
        "b",
        "Life is a soft loam; be gentle; go easy / And this too might serve him.",
        "Why does the poet suggest taking life easy?",
        "Take life easy because it also serves him.",
        "மென்மையாகவும் எளிதாகவும் எடுத்துக்கொள்வது கூட அவனுக்கு உதவும்.",
        ["serves him", "easy"],
        ["Life never has any problems.", "Hard work always brings sadness.", "Silence destroys creative ideas."],
    ),
    (
        "p5-qa-4",
        5,
        "b",
        "Life is a soft loam; be gentle; go easy",
        "Identify the figure of speech in the above line.",
        "Metaphor.",
        "Metaphor (உருவக அணி — life is soft loam).",
        ["Metaphor"],
        ["Simile.", "Personification.", "Transferred Epithet."],
    ),
    (
        "p5-qa-5",
        5,
        "c",
        "Tell him solitude is creative if he is strong / and the final decisions are made in silent rooms.",
        "Can being in solitude help a strong human being? How?",
        "Yes, it helps to be creative.",
        "ஆம், தனிமை ஒருவரைப் படைப்பாற்றல் மிக்கவராக (creative) மாற்ற உதவும்.",
        ["Yes", "creative"],
        ["No, solitude always makes people weak.", "No, decisions need noisy crowds.", "Yes, it helps him earn gold."],
    ),
    (
        "p5-qa-6",
        5,
        "c",
        "Tell him solitude is creative if he is strong / and the final decisions are made in silent rooms.",
        "Identify the figure of speech in the above line.",
        "Personification.",
        "Personification (தனிமைக்கும் அமைதியான அறைகளுக்கும் மனிதப் பண்பு).",
        ["Personification"],
        ["Simile.", "Alliteration.", "Rhetorical question."],
    ),
    (
        "p5-qa-7",
        5,
        "d",
        "Tell him time as stuff can be wasted. / Tell him to be a fool every so often",
        "Why does the poet suggest that time can be wasted?",
        "Leisure time leads to progress.",
        "ஓய்வு நேரமும் (leisure time) முன்னேற்றத்திற்கு வழிவகுக்கும்.",
        ["Leisure time", "progress"],
        ["Hard work wastes our youth.", "Sleeping all day wins prizes.", "Time is never important."],
    ),
    (
        "p5-qa-8",
        5,
        "d",
        "Tell him time as stuff can be wasted. / Tell him to be a fool every so often",
        "Identify the figure of speech in the above line.",
        "Repetition / Simile.",
        "Repetition ('Tell him' மீண்டும் வருவது) / Simile ('time as stuff').",
        ["Repetition", "Simile"],
        ["Alliteration.", "Rhetorical question.", "Transferred Epithet."],
    ),
    (
        "p5-qa-9",
        5,
        "e",
        "Tell him to be a fool every so often / and to have no shame over having been a fool / yet learning something of every folly / hoping to repeat none of the cheap follies",
        "Is it a shame to be a fool at times?",
        "No, it is not a shame to be a fool at times.",
        "இல்லை, சில நேரங்களில் தவறு செய்வது / முட்டாளாக இருப்பது அவமானம் அல்ல.",
        ["No", "not a shame"],
        ["Yes, fools can never succeed.", "Yes, society will banish him.", "Yes, mistakes ruin everything."],
    ),
    (
        "p5-qa-10",
        5,
        "e",
        "yet learning something of every folly / hoping to repeat none of the cheap follies",
        "What does one learn from every folly?",
        "Not to repeat foolish mistakes.",
        "அந்த முட்டாள்தனமான தவறுகளை மீண்டும் செய்யாமல் இருக்கக் கற்றுக்கொள்ளலாம்.",
        ["Not to repeat", "foolish mistakes"],
        ["To blame other people always.", "To avoid trying anything new.", "To hide mistakes from parents."],
    ),
    (
        "p5-qa-11",
        5,
        "f",
        "...free imaginations / Bringing changes into a world resenting change.",
        "How does free imagination help the world?",
        "Free imaginations help to bring changes.",
        "சுதந்திரமான கற்பனை உலகில் புதிய மாற்றங்களைக் கொண்டுவர உதவுகிறது.",
        ["bring changes"],
        ["It keeps the world exactly the same.", "It destroys old books and art.", "It stops people from dreaming."],
    ),
    (
        "p5-qa-12",
        5,
        "f",
        "...free imaginations / Bringing changes into a world resenting change.",
        "Identify the figure of speech.",
        "Transferred Epithet.",
        "Transferred Epithet ('world resenting change' — மக்களின் உணர்வை உலகிற்குச் சொல்வது).",
        ["Transferred Epithet"],
        ["Simile.", "Alliteration.", "Rhetorical question."],
    ),
    # --- Poem 6: Incident of the French Camp (Robert Browning) ---
    (
        "p6-qa-1",
        6,
        "a",
        "Legs wide, arms locked behind, / As if to balance the prone brow / Oppressive with its mind.",
        "Whose action is described here?",
        "Napoleon's action is described here.",
        "இங்கே நெப்போலியனின் செயல் விவரிக்கப்படுகிறது.",
        ["Napoleon"],
        [
            "The young soldier's action is described.",
            "Lannes' action is described.",
            "Ulysses' action is described.",
        ],
    ),
    (
        "p6-qa-2",
        6,
        "a",
        "As if to balance the prone brow / Oppressive with its mind.",
        "What is meant by 'prone brow'?",
        "'Prone brow' means serious and thoughtful look.",
        "'Prone brow' என்பது தீவிரமான, ஆழ்ந்த சிந்தனையுடன் கூடிய பார்வையைக் குறிக்கிறது.",
        ["serious", "thoughtful look"],
        ["A happy and smiling face.", "A wounded soldier's helmet.", "A steep mountain cliff."],
    ),
    (
        "p6-qa-3",
        6,
        "a",
        "Oppressive with its mind.",
        "What is his state of mind?",
        "Worried about the status of war.",
        "போரின் நிலை என்ன ஆகுமோ என்று கவலையாக இருந்தார்.",
        ["Worried", "status of war"],
        ["Relaxed like on a summer holiday.", "Angry with the young soldier.", "Excited to go back to Paris."],
    ),
    (
        "p6-qa-4",
        6,
        "b",
        "You're wounded! Nay, his soldier's pride / Touched to the quick, he said:",
        "Why did the boy contradict Napoleon's words?",
        "Napoleon pitied the boy's wounded condition. But the boy feels proud and happy of his sacrifice.",
        "நெப்போலியன் காயத்தைக் கண்டு வருந்தினார்; ஆனால் சிறுவன் தன் தியாகத்தைப் பற்றிப் பெருமைப்பட்டான்.",
        ["proud", "happy", "sacrifice"],
        [
            "The boy was actually not hurt at all.",
            "The boy wanted money for his horse.",
            "The boy was afraid of Napoleon.",
        ],
    ),
    (
        "p6-qa-5",
        6,
        "b",
        "Nay, his soldier's pride / Touched to the quick",
        "Why was his pride touched?",
        "He was not only wounded but also sacrificed his life.",
        "அவன் காயப்பட்டதோடு மட்டுமல்லாமல் தன் உயிரையே தியாகம் செய்தான்.",
        ["wounded", "sacrificed his life"],
        [
            "He lost the French flag in war.",
            "He reached the camp very late.",
            "He forgot the news of Ratisbon.",
        ],
    ),
    (
        "p6-qa-6",
        6,
        "c",
        "A film the mother-eagle's eye / When her bruised eaglet breathes",
        "Who is compared to the mother eagle in the above line?",
        "Napoleon is compared to the mother eagle.",
        "நெப்போலியன் தாய்க் கழுகுடன் (mother eagle) ஒப்பிடப்படுகிறான்.",
        ["Napoleon", "mother eagle"],
        [
            "The boy soldier is the mother eagle.",
            "The army general is the mother eagle.",
            "The horse is compared to the eagle.",
        ],
    ),
    (
        "p6-qa-7",
        6,
        "c",
        "A film the mother-eagle's eye / When her bruised eaglet breathes",
        "Explain the comparison.",
        "Napoleon is compared to a mother eagle. The boy soldier is compared to an eaglet.",
        "நெப்போலியன் தாய்க் கழுகுடனும், இளம் வீரன் கழுகுக் குஞ்சுடனும் (eaglet) ஒப்பிடப்படுகின்றனர்.",
        ["mother eagle", "boy soldier", "eaglet"],
        [
            "The French flag is compared to a bird.",
            "The war is compared to a storm.",
            "Ratisbon is compared to a nest.",
        ],
    ),
]

# Figures of Speech from PDF pages 16, 17, 18, 20: (slug, poem_num, line, figure_name, clue_words)
FIGURES: list[tuple[str, int, str, str, list[str]]] = [
    ("p1-fig-1", 1, "Oh then our maze of tunneled stone", "Metaphor", ["maze", "tunneled stone"]),
    ("p1-fig-2", 1, "Grew thin and treacherous as air", "Simile", ["as air"]),
    ("p1-fig-3", 1, "How can this shameful tale be told?", "Rhetorical question", ["?"]),
    ("p1-fig-4", 1, "Our only enemy was gold", "Personification", ["enemy", "gold"]),
    ("p2-fig-1", 2, "Like a huge python, winding round and round", "Simile", ["Like"]),
    ("p2-fig-2", 2, "The giant wears the scarf, and flowers are hung", "Personification", ["giant wears"]),
    ("p2-fig-3", 2, "A gray baboon sits statue-like alone", "Simile", ["statue-like"]),
    ("p2-fig-4", 2, "The water-lilies spring, like snow enmassed.", "Simile", ["like snow"]),
    (
        "p2-fig-5",
        2,
        "What is that dirge-like murmur that I hear / Like the sea breaking on a shingle-beach?",
        "Simile",
        ["Like"],
    ),
    ("p3-fig-1", 3, "All the world's a stage.", "Metaphor", ["world's a stage"]),
    ("p3-fig-2", 3, "And all the men and women merely players", "Metaphor", ["players"]),
    ("p3-fig-3", 3, "And shining morning face, creeping like a snail.", "Simile", ["like a snail"]),
    ("p3-fig-4", 3, "Full of strange oaths, and bearded like the pard.", "Simile", ["like the pard"]),
    ("p3-fig-5", 3, "Seeking the bubble reputation.", "Metaphor", ["bubble reputation"]),
    ("p3-fig-6", 3, "His youthful hose, well sav'd, a world too wide.", "Alliteration", ["well - world - wide"]),
    (
        "p3-fig-7",
        3,
        "And his big manly voice, turning again toward childish treble.",
        "Alliteration",
        ["turning - toward - treble"],
    ),
    ("p4-fig-1", 4, "Thro' scudding drifts the rainy Hyades / Vext the dim sea:", "Personification", ["Vext"]),
    ("p4-fig-2", 4, "For always roaming with the hungry heart", "Metaphor", ["hungry heart"]),
    ("p4-fig-3", 4, "And drunk delight of battle with my peers", "Metaphor", ["drunk delight"]),
    ("p4-fig-4", 4, "The deep moans round with many voices", "Personification", ["deep moans"]),
    ("p4-fig-5", 4, "To follow knowledge like a sinking star", "Simile", ["like"]),
    ("p4-fig-6", 4, "There lies the port the vessel puffs her sail", "Personification", ["puffs her sail"]),
]

# ERC from PDF pages 25-27: (slug, poem_num, explanation, explanation_ta, clue_keywords)
ERC_ITEMS: list[tuple[str, int, str, str, list[str]]] = [
    (
        "p1-erc-1",
        1,
        "The soldiers focussed only on the strength of their physical surroundings. But betrayal from within caused the castle's fall.",
        "வீரர்கள் கோட்டையின் வெளிப்புற வலிமையை மட்டுமே நம்பினர். ஆனால் உள்ளிருந்தே நடந்த துரோகம் கோட்டையின் வீழ்ச்சிக்குக் காரணமானது.",
        [
            "threat",
            "shameful tale",
            "death",
            "gold",
            "turret",
            "mowers",
            "provender",
            "towering battlements",
            "friendly allies",
            "foothold",
            "bait",
            "wicket gate",
            "wizened warder",
            "treacherous",
            "citadel",
        ],
    ),
    (
        "p2-erc-1",
        2,
        "The poet describes the Casuarina tree in her place under which she had played when she was young. She says that the tree becomes a celebration of loved ones. It would live long in her poems.",
        "கவிஞர் தான் சிறு வயதில் விளையாடிய சவுக்கு மரத்தை (Casuarina tree) விவரிக்கிறார். அந்த மரம் அன்புக்குரியவர்களின் நினைவாகத் தன் கவிதைகளில் என்றும் வாழும் என்கிறார்.",
        [
            "casuarina",
            "tree's lament",
            "blessed sleep",
            "python",
            "creeper",
            "crimson clusters",
            "baboon",
            "borrowdale",
            "repose",
        ],
    ),
    (
        "p3-erc-1",
        3,
        "The poet divides man's life into seven stages. From birth to death man plays many parts in his life such as infant, school boy, lover, soldier, judge, pantaloon and old man (second childhood).",
        "கவிஞர் மனித வாழ்க்கையை ஏழு பருவங்களாகப் பிரிக்கிறார்: குழந்தை, பள்ளிச் சிறுவன், காதலன், வீரன், நீதிபதி, வயதானவர் மற்றும் முதுமை (இரண்டாம் குழந்தைப்பருவம்).",
        ["exits", "bubble reputation", "sans", "world's stage", "cannon's mouth", "mewling"],
    ),
    (
        "p4-erc-1",
        4,
        "Ulysses wants to explore adventures as much as possible and gain knowledge before his death.",
        "யுலிசஸ் தன் மரணத்திற்கு முன் முடிந்தவரை சாகசப் பயணங்கள் செய்து அறிவைப் பெற விரும்புகிறான்.",
        [
            "life",
            "roaming",
            "unburnished",
            "knowledge",
            "work",
            "toil",
            "moon",
            "Achilles",
            "heaven",
            "yield",
            "Hyades",
            "Troy",
            "sceptre",
            "vessel",
            "mariners",
            "furrows",
            "Happy Isles",
        ],
    ),
    (
        "p5-erc-1",
        5,
        "The poet gives advice to his son to be a rock, a fertile soil, learn from mistakes and to be alone to create new things.",
        "தந்தை தன் மகனுக்கு பாறை போல் உறுதியாகவும், மென்மையான மண் போல் இணக்கமாகவும், தவறுகளிலிருந்து கற்றுக்கொள்ளவும், தனிமையில் புதியதைப் படைக்கவும் அறிவுரை கூறுகிறார்.",
        [
            "betrayals",
            "brutes",
            "folly",
            "lonely enough",
            "steel",
            "rock",
            "humdrum",
            "soft loam",
            "solitude",
            "thwarted worms",
        ],
    ),
    (
        "p6-erc-1",
        6,
        "When the French army attacked Ratisbon, Napoleon was standing on a mound waiting for the result. The wounded soldier brought the news of victory. When the flag fluttered in the air, it appeared as though the bird was flapping its wings.",
        "பிரெஞ்சுப் படை ராட்டிஸ்பான் நகரைத் தாக்கியபோது நெப்போலியன் மேட்டின் மேல் நின்று முடிவுக்காகக் காத்திருந்தார். காயப்பட்ட இளம் வீரன் வெற்றிச் செய்தியைக் கொண்டு வந்தான். கொடி காற்றில் பறந்தது பறவை இறக்கை அடித்தது போல் இருந்தது.",
        [
            "smiling joy",
            "smiling the boy",
            "flag - bird",
            "Ratisbon",
            "prone brow",
            "horse's mane",
            "eagle",
            "chief's eye",
        ],
    ),
]


def _normalize_slug(s: str) -> str:
    return re.sub(r"[^a-z0-9-]+", "-", s.lower()).strip("-")


def build_records() -> list[dict]:
    records: list[dict] = []
    idx = 0

    for slug, pnum, stanza, line, q, ans, ans_ta, kw, distractors in QA_ITEMS:
        idx += 1
        title, poet = POEMS_META[pnum]
        opts = [ans] + distractors[:3]
        records.append(
            {
                "slug": _normalize_slug(slug),
                "poem_number": pnum,
                "poem_title": title,
                "poet": poet,
                "item_type": "qa",
                "order_index": idx,
                "stanza_label": stanza,
                "prompt_line": line,
                "question": q,
                "answer": ans,
                "answer_ta": ans_ta,
                "keywords": kw,
                "options": opts,
                "answer_chunks": chunk_answer(ans),
                "clue_tip": None,
                "clue_tip_ta": None,
                "status": "published",
            }
        )

    for slug, pnum, line, fig, kw in FIGURES:
        idx += 1
        title, poet = POEMS_META[pnum]
        tip_en, tip_ta = FIGURE_TIPS.get(fig, (None, None))
        records.append(
            {
                "slug": _normalize_slug(slug),
                "poem_number": pnum,
                "poem_title": title,
                "poet": poet,
                "item_type": "figure",
                "order_index": idx,
                "stanza_label": "Poetic Device",
                "prompt_line": line,
                "question": "Which figure of speech is used in this line?",
                "answer": fig,
                "answer_ta": tip_ta,
                "keywords": kw,
                "options": pick_figure_options(fig),
                "answer_chunks": [fig],
                "clue_tip": tip_en,
                "clue_tip_ta": tip_ta,
                "status": "published",
            }
        )

    for slug, pnum, exp_en, exp_ta, kw in ERC_ITEMS:
        idx += 1
        title, poet = POEMS_META[pnum]
        clue_preview = ", ".join(kw[:6])
        records.append(
            {
                "slug": _normalize_slug(slug),
                "poem_number": pnum,
                "poem_title": title,
                "poet": poet,
                "item_type": "erc",
                "order_index": idx,
                "stanza_label": "Q.31–33 ERC",
                "prompt_line": clue_preview,
                "question": "Spot the poem & poet from these clue words:",
                "answer": f"{title} — {poet}",
                "answer_ta": exp_ta,
                "keywords": kw,
                "options": pick_erc_options(pnum),
                "answer_chunks": [f"Poem: {title}", f"Poet: {poet}"],
                "clue_tip": exp_en,
                "clue_tip_ta": exp_ta,
                "status": "published",
            }
        )

    return records


def seed() -> None:
    records = build_records()
    db = SessionLocal()
    inserted = 0
    updated = 0
    try:
        for data in records:
            existing = db.scalar(select(PoetryItem).where(PoetryItem.slug == data["slug"]))
            if existing is None:
                db.add(PoetryItem(**data))
                inserted += 1
            else:
                for k, v in data.items():
                    setattr(existing, k, v)
                updated += 1
        db.commit()
        print(f"Poetry seed complete: inserted={inserted}, updated={updated}, total={len(records)}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
