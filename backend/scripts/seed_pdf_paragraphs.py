# ruff: noqa: E501
"""Idempotent seed script for all 9 exact 5-Mark Paragraphs (PDF pages 38-40: Q.41 Prose, Q.42 Poem, Q.43 Supplementary).

Run from backend/: ../.venv/Scripts/python.exe scripts/seed_pdf_paragraphs.py
"""

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.models.exam import ExamParagraph  # noqa: E402

PARAGRAPHS: list[dict] = [
    # ===================== Q.41 PROSE (3) =====================
    {
        "slug": "prose-two-gentlemen-of-verona",
        "category": "prose",
        "question_no": "Q.41 · Prose 1",
        "order_index": 1,
        "title": "Two Gentlemen of Verona",
        "author": "A. J. Cronin",
        "prompt": (
            "What was the driving force that made the boys do various jobs? / "
            "How was the family affected by the war? / "
            "Adversity brings out the best as well as the worst in people. Elucidate."
        ),
        "bullets": [
            {
                "en": "Two gentlemen of Verona are Nichola and Jacopo.",
                "ta": "வெரோனாவின் இரு நல்ல மனிதர்கள் நிக்கோலாவும் ஜாக்கோபோவும் ஆவர்.",
                "keywords": ["Nichola", "Jacopo"],
                "blank_word": "Nichola",
                "blank_options": ["Nichola", "Bernard", "Gresham", "Orwell"],
            },
            {
                "en": "They lost their parents in the war and suffered starvation and cold winter.",
                "ta": "அவர்கள் போரில் பெற்றோரை இழந்து, பசியிலும் குளிரிலும் கஷ்டப்பட்டனர்.",
                "keywords": ["parents", "war", "starvation"],
                "blank_word": "starvation",
                "blank_options": ["starvation", "celebration", "holiday", "victory"],
            },
            {
                "en": "After the war, they got back to their sister and found her suffering from Tuberculosis.",
                "ta": "போர் முடிந்ததும் தங்கள் சகோதரி காசநோயால் (Tuberculosis) பாதிக்கப்பட்டதைக் கண்டனர்.",
                "keywords": ["sister", "Tuberculosis"],
                "blank_word": "Tuberculosis",
                "blank_options": ["Tuberculosis", "fever", "toothache", "cold"],
            },
            {
                "en": "Though they were young, they shouldered their responsibilities with dignity.",
                "ta": "சிறிய வயதாக இருந்தாலும் தங்கள் பொறுப்புகளை மரியாதையுடன் ஏற்றுக்கொண்டனர்.",
                "keywords": ["responsibilities", "dignity"],
                "blank_word": "dignity",
                "blank_options": ["dignity", "anger", "laziness", "fear"],
            },
            {
                "en": "In order to give best treatment to their sister, they shined shoes, sold fruits, hawked newspapers and even worked as tourist guides.",
                "ta": "சகோதரிக்கு சிறந்த சிகிச்சை அளிக்க ஷூ பாலிஷ் செய்தல், பழங்கள் விற்றல், செய்தித்தாள் விற்றல், சுற்றுலா வழிகாட்டி போன்ற வேலைகள் செய்தனர்.",
                "keywords": ["shined shoes", "sold fruits", "tourist guides"],
                "blank_word": "treatment",
                "blank_options": ["treatment", "toys", "clothes", "books"],
            },
            {
                "en": "They never tried to take anyone's sympathy, instead they worked hard.",
                "ta": "யாரிடமும் இரக்கம் கேட்காமல், கடினமாக உழைத்தனர்.",
                "keywords": ["sympathy", "worked hard"],
                "blank_word": "sympathy",
                "blank_options": ["sympathy", "money", "food", "games"],
            },
            {
                "en": "Their positivity and selflessness inspired the author.",
                "ta": "அவர்களின் நேர்மறை எண்ணமும் தன்னலமின்மையும் ஆசிரியரைக் கவர்ந்தன.",
                "keywords": ["positivity", "selflessness"],
                "blank_word": "selflessness",
                "blank_options": ["selflessness", "selfishness", "sadness", "pride"],
            },
            {
                "en": "The narrator felt that such a humble youth gives our society hope for a better tomorrow.",
                "ta": "இத்தகைய பணிவான இளைஞர்கள் நல்ல எதிர்காலத்திற்கான நம்பிக்கையைத் தருகிறார்கள் என ஆசிரியர் உணர்ந்தார்.",
                "keywords": ["humble", "hope", "better tomorrow"],
                "blank_word": "hope",
                "blank_options": ["hope", "fear", "doubt", "anger"],
            },
        ],
    },
    {
        "slug": "prose-a-nice-cup-of-tea",
        "category": "prose",
        "question_no": "Q.41 · Prose 2",
        "order_index": 2,
        "title": "A Nice Cup of Tea",
        "author": "George Orwell",
        "prompt": (
            "Summarise George Orwell's distinctive ideas / "
            "Factual points and the author's personal opinions on the preparation of tea / "
            "Aspects that contribute to humour"
        ),
        "bullets": [
            {
                "en": "George Orwell recommends 11 tips to make a nice cup of tea.",
                "ta": "நல்ல தேநீர் தயாரிக்க ஜார்ஜ் ஆர்வெல் 11 குறிப்புகளைக் கூறுகிறார்.",
                "keywords": ["George Orwell", "11 tips"],
                "blank_word": "11",
                "blank_options": ["11", "5", "7", "20"],
            },
            {
                "en": "He recommends to use only Indian or Ceylon tea.",
                "ta": "இந்திய அல்லது சிலோன் தேயிலையை மட்டுமே பயன்படுத்த வேண்டும் என்கிறார்.",
                "keywords": ["Indian", "Ceylon"],
                "blank_word": "Ceylon",
                "blank_options": ["Ceylon", "China", "Japan", "Russia"],
            },
            {
                "en": "Tea should be made in a pot not in an urn or cauldron.",
                "ta": "தேநீரை பெரிய பாத்திரத்தில் அல்லாமல் தேநீர் குவளையில் (pot) மட்டுமே போட வேண்டும்.",
                "keywords": ["pot", "urn", "cauldron"],
                "blank_word": "pot",
                "blank_options": ["pot", "bottle", "glass", "plate"],
            },
            {
                "en": "The teapot should be warmed before use.",
                "ta": "பயன்படுத்தும் முன் தேநீர் குவளையைச் சூடுபடுத்த வேண்டும்.",
                "keywords": ["warmed", "before use"],
                "blank_word": "warmed",
                "blank_options": ["warmed", "frozen", "broken", "painted"],
            },
            {
                "en": "Tea should be strong.",
                "ta": "தேநீர் கடுமையாக (strong) இருக்க வேண்டும்.",
                "keywords": ["strong"],
                "blank_word": "strong",
                "blank_options": ["strong", "cold", "sour", "weak"],
            },
            {
                "en": "Loose tea leaves should be added to the pot, not to be put into baskets or strainers.",
                "ta": "வடிகட்டிகளில் வைக்காமல் தளர்வான தேயிலைகளை நேராகப் போட வேண்டும்.",
                "keywords": ["Loose tea leaves", "strainers"],
                "blank_word": "strainers",
                "blank_options": ["strainers", "spoons", "cups", "boxes"],
            },
            {
                "en": "Water should be boiling when tea leaves added to the pot.",
                "ta": "தேயிலை போடும் போது தண்ணீர் நன்றாகக் கொதிக்க வேண்டும்.",
                "keywords": ["boiling"],
                "blank_word": "boiling",
                "blank_options": ["boiling", "cold", "iced", "dirty"],
            },
            {
                "en": "Once the tea has infused, stir the pot and let the leaves settle.",
                "ta": "தேயிலை ஊறிய பிறகு நன்றாகக் கலக்கி, இலைகளைக் கீழே தியவிட வேண்டும்.",
                "keywords": ["infused", "stir", "settle"],
                "blank_word": "settle",
                "blank_options": ["settle", "fly", "burn", "freeze"],
            },
            {
                "en": "Pour the tea into a mug, not a tea cup.",
                "ta": "சிறிய டீ கப்பில் அல்லாமல் பெரிய மக்-கில் ஊற்ற வேண்டும்.",
                "keywords": ["mug", "tea cup"],
                "blank_word": "mug",
                "blank_options": ["mug", "bowl", "plate", "jug"],
            },
            {
                "en": "Pour the cream of the milk before pouring milk into the tea.",
                "ta": "பால் ஊற்றுவதற்கு முன் அதன் ஆடையை (cream) எடுக்க வேண்டும்.",
                "keywords": ["cream", "milk"],
                "blank_word": "cream",
                "blank_options": ["cream", "sugar", "salt", "pepper"],
            },
            {
                "en": "Tea first, milk second.",
                "ta": "முதலில் தேநீர், இரண்டாவதாகப் பால் ஊற்ற வேண்டும்.",
                "keywords": ["Tea first", "milk second"],
                "blank_word": "second",
                "blank_options": ["second", "first", "never", "last"],
            },
            {
                "en": "He does not recommend sugar.",
                "ta": "தேநீரில் சர்க்கரை போடுவதை அவர் பரிந்துரைக்கவில்லை.",
                "keywords": ["not recommend", "sugar"],
                "blank_word": "sugar",
                "blank_options": ["sugar", "water", "tea", "milk"],
            },
        ],
    },
    {
        "slug": "prose-in-celebration-of-being-alive",
        "category": "prose",
        "question_no": "Q.41 · Prose 3",
        "order_index": 3,
        "title": "In Celebration of Being Alive",
        "author": "Dr. Christiaan Barnard",
        "prompt": (
            "Medical problems for which the two boys were hospitalized / "
            "These two children had given me a profound lesson / "
            "Describe the Grand Prix / Casual incident in a hospital helped Dr. Barnard perceive a new dimension of life"
        ),
        "bullets": [
            {
                "en": "This is an extract from Dr. Bernard's speech about an experience that changed the outlook of life.",
                "ta": "வாழ்க்கை பார்வையை மாற்றிய ஒரு அனுபவம் பற்றிய டாக்டர் பெர்னார்டின் உரை இது.",
                "keywords": ["Dr. Bernard", "speech", "outlook"],
                "blank_word": "outlook",
                "blank_options": ["outlook", "weather", "game", "book"],
            },
            {
                "en": "The author's concern over the sufferings of people is reflected in his essays.",
                "ta": "மக்களின் துன்பங்கள் மீதான ஆசிரியரின் அக்கறை அவரது கட்டுரைகளில் தெரிகிறது.",
                "keywords": ["concern", "sufferings"],
                "blank_word": "sufferings",
                "blank_options": ["sufferings", "parties", "jokes", "songs"],
            },
            {
                "en": "Sad thoughts stem from an accident when his wife and himself were knocked down by a speeding car.",
                "ta": "வேகமாக வந்த கார் மோதி அவரும் அவரது மனைவியும் விபத்தில் சிக்கியதால் சோக எண்ணங்கள் வந்தன.",
                "keywords": ["accident", "speeding car"],
                "blank_word": "accident",
                "blank_options": ["accident", "picnic", "concert", "flight"],
            },
            {
                "en": "The doctor and his wife are bedridden.",
                "ta": "மருத்துவரும் அவரது மனைவியும் படுக்கையில் கிடந்தனர்.",
                "keywords": ["bedridden"],
                "blank_word": "bedridden",
                "blank_options": ["bedridden", "running", "dancing", "travelling"],
            },
            {
                "en": "But his father advises him that God tests people to make them ennoble.",
                "ta": "மனிதர்களை மேன்மைப்படுத்தவே கடவுள் சோதிக்கிறார் என அவரது தந்தை அறிவுறுத்தினார்.",
                "keywords": ["father", "God tests", "ennoble"],
                "blank_word": "ennoble",
                "blank_options": ["ennoble", "frighten", "punish", "forget"],
            },
            {
                "en": "Dr. Bernard described the incident which he had witnessed in a children's hospital at Cape town.",
                "ta": "கேப்டவுன் குழந்தைகள் மருத்துவமனையில் தான் பார்த்த ஒரு சம்பவத்தை அவர் விவரித்தார்.",
                "keywords": ["children's hospital", "Cape town"],
                "blank_word": "Cape town",
                "blank_options": ["Cape town", "London", "Paris", "Delhi"],
            },
            {
                "en": "He saw two small disabled boys drove the food trolley happily.",
                "ta": "மாற்றுத்திறனாளி இரு சிறுவர்கள் உணவு வண்டியை மகிழ்ச்சியாக ஓட்டுவதைப் பார்த்தார்.",
                "keywords": ["disabled boys", "food trolley"],
                "blank_word": "trolley",
                "blank_options": ["trolley", "train", "plane", "ship"],
            },
            {
                "en": "He understood that joy of living is the most important in the world.",
                "ta": "உலகில் வாழ்வதன் மகிழ்ச்சியே மிக முக்கியமானது என்பதை அவர் புரிந்துகொண்டார்.",
                "keywords": ["joy of living", "most important"],
                "blank_word": "joy",
                "blank_options": ["joy", "money", "anger", "sleep"],
            },
        ],
    },
    # ===================== Q.42 POEM (3) =====================
    {
        "slug": "poem-the-castle",
        "category": "poem",
        "question_no": "Q.42 · Poem 1",
        "order_index": 4,
        "title": "The Castle",
        "author": "Edwin Muir",
        "prompt": (
            "How safe was the castle? How was it conquered? / "
            "Human greed led to the mighty fall of the citadel. Explain."
        ),
        "bullets": [
            {
                "en": '"The Castle" by Edwin Muir is the capture of a well guarded castle because of disloyal guard.',
                "ta": "எட்வின் முயர் எழுதிய 'The Castle' பாடல், துரோகி காவலரால் நன்கு பாதுகாக்கப்பட்ட கோட்டை வீழ்ந்ததைக் கூறுகிறது.",
                "keywords": ["Edwin Muir", "disloyal guard"],
                "blank_word": "disloyal",
                "blank_options": ["disloyal", "kind", "funny", "sleepy"],
            },
            {
                "en": "The soldiers were confident of their castle's physical strength.",
                "ta": "வீரர்கள் தங்கள் கோட்டையின் வலிமையின் மீது நம்பிக்கையுடன் இருந்தனர்.",
                "keywords": ["soldiers", "confident", "physical strength"],
                "blank_word": "confident",
                "blank_options": ["confident", "scared", "sad", "tired"],
            },
            {
                "en": "They believed that the castle was absolutely safe because their captain was brave and soldiers were loyal.",
                "ta": "தளபதி வீரமானவர், வீரர்கள் விசுவாசமானவர்கள் என்பதால் கோட்டை பாதுகாப்பானது என நம்பினர்.",
                "keywords": ["safe", "brave", "loyal"],
                "blank_word": "loyal",
                "blank_options": ["loyal", "rude", "lazy", "weak"],
            },
            {
                "en": "The strong castle became weak and thin because of disloyal warden.",
                "ta": "துரோகி காவலரால் வலிமையான கோட்டை பலவீனமானது.",
                "keywords": ["weak", "thin", "warden"],
                "blank_word": "warden",
                "blank_options": ["warden", "baker", "painter", "doctor"],
            },
            {
                "en": "The soldiers focused only on the strength of their physical surroundings.",
                "ta": "வீரர்கள் வெளிப்புற சுவர்களின் வலிமையை மட்டுமே கவனித்தனர்.",
                "keywords": ["physical surroundings"],
                "blank_word": "surroundings",
                "blank_options": ["surroundings", "songs", "books", "foods"],
            },
            {
                "en": "But, betrayal from within caused the castle's fall.",
                "ta": "ஆனால் உள்ளே நடந்த துரோகமே கோட்டையின் வீழ்ச்சிக்குக் காரணமாகியது.",
                "keywords": ["betrayal", "fall"],
                "blank_word": "betrayal",
                "blank_options": ["betrayal", "music", "rain", "kindness"],
            },
            {
                "en": "The poem has philosophical meaning.",
                "ta": "இந்தப் பாடலுக்கு ஆழமான தத்துவ அர்த்தம் உள்ளது.",
                "keywords": ["philosophical meaning"],
                "blank_word": "philosophical",
                "blank_options": ["philosophical", "funny", "noisy", "empty"],
            },
            {
                "en": "If a person never looks within his faults can bring his downfall.",
                "ta": "ஒருவன் தன் குறைகளைப் பார்க்காவிட்டால் அதுவே அவனது வீழ்ச்சிக்கு வழிவகுக்கும்.",
                "keywords": ["faults", "downfall"],
                "blank_word": "downfall",
                "blank_options": ["downfall", "birthday", "smile", "prize"],
            },
        ],
    },
    {
        "slug": "poem-our-casuarina-tree",
        "category": "poem",
        "question_no": "Q.42 · Poem 2",
        "order_index": 5,
        "title": "Our Casuarina Tree",
        "author": "Toru Dutt",
        "prompt": (
            "Describe the reminiscences of the poet, when she sees the casuarina tree. / "
            "How does nature communicate with the poet? / The poet immortalizes the tree. Elucidate."
        ),
        "bullets": [
            {
                "en": "Our Casuarina tree is a poem by Toru Dutt an Indian writer in English.",
                "ta": "இந்திய ஆங்கிலக் கவிஞர் தோரு தத் எழுதிய பாடல் 'Our Casuarina Tree'.",
                "keywords": ["Toru Dutt", "Indian writer"],
                "blank_word": "Toru Dutt",
                "blank_options": ["Toru Dutt", "Edwin Muir", "Shakespeare", "Browning"],
            },
            {
                "en": "She celebrates a huge tree associating with her happy childhood.",
                "ta": "தன் மகிழ்ச்சியான குழந்தைப் பருவத்துடன் இணைந்த பெரிய மரத்தைக் கொண்டாடுகிறார்.",
                "keywords": ["huge tree", "happy childhood"],
                "blank_word": "childhood",
                "blank_options": ["childhood", "office", "exam", "market"],
            },
            {
                "en": "The tree symbolizes the ancient culture of India.",
                "ta": "அந்த மரம் இந்தியாவின் பழமையான பண்பாட்டைக் குறிக்கிறது.",
                "keywords": ["ancient culture", "India"],
                "blank_word": "culture",
                "blank_options": ["culture", "machine", "traffic", "storm"],
            },
            {
                "en": "She immortalizes the tree in this poem.",
                "ta": "இந்தப் பாடலில் அந்த மரத்தை அழியாததாக்குகிறார்.",
                "keywords": ["immortalizes"],
                "blank_word": "immortalizes",
                "blank_options": ["immortalizes", "cuts", "hides", "forgets"],
            },
            {
                "en": "A creeper winds around the tree like a python.",
                "ta": "ஒரு கொடி மலைப்பாம்பு (python) போல மரத்தைச் சுற்றியுள்ளது.",
                "keywords": ["creeper", "python"],
                "blank_word": "python",
                "blank_options": ["python", "sparrow", "rabbit", "turtle"],
            },
            {
                "en": "The tree stands like a giant.",
                "ta": "அந்த மரம் ஒரு பூதத்தைப் (giant) போல கம்பீரமாக நிற்கிறது.",
                "keywords": ["giant"],
                "blank_word": "giant",
                "blank_options": ["giant", "leaf", "ant", "drop"],
            },
            {
                "en": "It attracts birds and bees.",
                "ta": "அது பறவைகளையும் தேனீக்களையும் ஈர்க்கிறது.",
                "keywords": ["birds", "bees"],
                "blank_word": "bees",
                "blank_options": ["bees", "cars", "stones", "toys"],
            },
            {
                "en": "The poet watches a grey monkey, grazing cows and water lilies.",
                "ta": "சாம்பல் குரங்கு, மேயும் பசுக்கள், அல்லி மலர்கள் ஆகியவற்றைக் கவிஞர் பார்க்கிறார்.",
                "keywords": ["grey monkey", "grazing cows", "water lilies"],
                "blank_word": "monkey",
                "blank_options": ["monkey", "lion", "tiger", "bear"],
            },
            {
                "en": "The poet says that the tree becomes a celebration of loved ones.",
                "ta": "அந்த மரம் அன்பானவர்களின் நினைவுக் கொண்டாட்டமாக மாறுகிறது என்கிறார்.",
                "keywords": ["celebration", "loved ones"],
                "blank_word": "celebration",
                "blank_options": ["celebration", "mistake", "fight", "noise"],
            },
            {
                "en": "It would live long in her poems.",
                "ta": "அந்த மரம் அவளது கவிதைகளில் என்றும் வாழும்.",
                "keywords": ["live long", "poems"],
                "blank_word": "poems",
                "blank_options": ["poems", "boxes", "shoes", "cups"],
            },
        ],
    },
    {
        "slug": "poem-all-the-worlds-a-stage",
        "category": "poem",
        "question_no": "Q.42 · Poem 3",
        "order_index": 6,
        "title": "All the World's a Stage",
        "author": "William Shakespeare",
        "prompt": (
            "Describe the various stages of a man's life picturised in the poem / "
            "Shakespeare has skilfully brought out the parallels between the life of man and the actors on stage."
        ),
        "bullets": [
            {
                "en": 'William Shakespeare in his "All the World\'s a Stage" says that a world is a stage.',
                "ta": "வில்லியம் ஷேக்ஸ்பியர் இந்த உலகமே ஒரு நாடக மேடை என்கிறார்.",
                "keywords": ["William Shakespeare", "stage"],
                "blank_word": "stage",
                "blank_options": ["stage", "market", "river", "forest"],
            },
            {
                "en": "All men and women are actors.",
                "ta": "எல்லா ஆண்களும் பெண்களும் நடிகர்கள்.",
                "keywords": ["actors"],
                "blank_word": "actors",
                "blank_options": ["actors", "drivers", "doctors", "bakers"],
            },
            {
                "en": "Every man has seven stages.",
                "ta": "ஒவ்வொரு மனிதருக்கும் ஏழு நிலைகள் (stages) உள்ளன.",
                "keywords": ["seven stages"],
                "blank_word": "seven",
                "blank_options": ["seven", "three", "five", "ten"],
            },
            {
                "en": "The first stage of man is infant.",
                "ta": "முதல் நிலை: குழந்தை (infant).",
                "keywords": ["first stage", "infant"],
                "blank_word": "infant",
                "blank_options": ["infant", "soldier", "judge", "old man"],
            },
            {
                "en": "Being an unwilling school boy is the second stage.",
                "ta": "இரண்டாம் நிலை: பள்ளி செல்ல விருப்பமில்லாத சிறுவன்.",
                "keywords": ["unwilling school boy", "second stage"],
                "blank_word": "school",
                "blank_options": ["school", "circus", "beach", "park"],
            },
            {
                "en": "In the third stage, he becomes a lover.",
                "ta": "மூன்றாம் நிலை: காதலன் (lover).",
                "keywords": ["third stage", "lover"],
                "blank_word": "lover",
                "blank_options": ["lover", "infant", "judge", "pilot"],
            },
            {
                "en": "By becoming a soldier, he seeks reputation in the fourth stage.",
                "ta": "நான்காம் நிலை: வீரனாகி புகழைத் தேடுகிறான்.",
                "keywords": ["soldier", "reputation", "fourth stage"],
                "blank_word": "soldier",
                "blank_options": ["soldier", "teacher", "chef", "farmer"],
            },
            {
                "en": "In the fifth stage, becomes a fair judge.",
                "ta": "ஐந்தாம் நிலை: நேர்மையான நீதிபதி (judge).",
                "keywords": ["fifth stage", "fair judge"],
                "blank_word": "judge",
                "blank_options": ["judge", "baby", "singer", "sailor"],
            },
            {
                "en": "He becomes thin like a pantaloon in the sixth stage.",
                "ta": "ஆறாம் நிலை: மெலிந்த முதியவராக (pantaloon) மாறுகிறான்.",
                "keywords": ["thin", "pantaloon", "sixth stage"],
                "blank_word": "pantaloon",
                "blank_options": ["pantaloon", "giant", "runner", "king"],
            },
            {
                "en": "He loses his senses of sight, hearing, smell, and taste in the final stage, old age.",
                "ta": "இறுதி நிலை (முதுமை): பார்வை, கேள்வி, மணம், சுவை ஆகியவற்றை இழக்கிறான்.",
                "keywords": ["sight", "hearing", "old age"],
                "blank_word": "old age",
                "blank_options": ["old age", "childhood", "morning", "summer"],
            },
        ],
    },
    # ===================== Q.43 SUPPLEMENTARY (3) =====================
    {
        "slug": "supp-god-sees-the-truth",
        "category": "supplementary",
        "question_no": "Q.43 · Supp 1",
        "order_index": 7,
        "title": "God Sees the Truth, But Waits",
        "author": "Leo Tolstoy",
        "prompt": "Write a paragraph on Aksionov's suffering and how truth won in the end.",
        "moral": "Truth alone triumphs",
        "moral_ta": "வாய்மையே வெல்லும்.",
        "bullets": [
            {
                "en": "Ivan Dmitrich Aksionov was a merchant living in Vladimir, a town in Russia.",
                "ta": "ரஷ்யாவின் விளாடிமிர் நகரில் வசித்த வணிகர் இவான் டிமிட்ரிச் அக்சியோனோவ்.",
                "keywords": ["Aksionov", "merchant", "Russia"],
                "blank_word": "merchant",
                "blank_options": ["merchant", "pilot", "artist", "doctor"],
            },
            {
                "en": "One day, he decided to go to a fair, but his wife pleaded him not to go because she had a bad dream about him.",
                "ta": "அவர் சந்தைக்குச் செல்ல நினைத்தார்; கெட்ட கனவு கண்டதால் மனைவி போக வேண்டாம் எனக் கெஞ்சினாள்.",
                "keywords": ["fair", "bad dream"],
                "blank_word": "dream",
                "blank_options": ["dream", "song", "game", "book"],
            },
            {
                "en": "He disregarded his wife's dream and left for fair.",
                "ta": "மனைவியின் கனவைப் பொருட்படுத்தாமல் அவர் சந்தைக்குச் சென்றார்.",
                "keywords": ["disregarded", "fair"],
                "blank_word": "disregarded",
                "blank_options": ["disregarded", "painted", "bought", "cooked"],
            },
            {
                "en": "He was sent to prison for a murder. But he was innocent.",
                "ta": "கொலைக் குற்றத்திற்காக அவர் சிறைக்கு அனுப்பப்பட்டார்; ஆனால் அவர் நிரபராதி.",
                "keywords": ["prison", "innocent"],
                "blank_word": "innocent",
                "blank_options": ["innocent", "guilty", "lazy", "proud"],
            },
            {
                "en": "He started believing in the plans of God and was well respected by the inmates of the jail.",
                "ta": "அவர் கடவுளின் திட்டத்தில் நம்பிக்கை கொண்டு, சிறைக் கைதிகளின் மரியாதையைப் பெற்றார்.",
                "keywords": ["God", "respected", "inmates"],
                "blank_word": "respected",
                "blank_options": ["respected", "scolded", "ignored", "pushed"],
            },
            {
                "en": "After 26 years, Makar, a real culprit confessed the crime.",
                "ta": "26 ஆண்டுகளுக்குப் பிறகு உண்மையான குற்றவாளி மகார் குற்றத்தை ஒப்புக்கொண்டான்.",
                "keywords": ["26 years", "Makar", "confessed"],
                "blank_word": "26",
                "blank_options": ["26", "5", "10", "50"],
            },
            {
                "en": "Aksionov got justice but died before his release.",
                "ta": "அக்சியோனோவுக்கு நீதி கிடைத்தது; ஆனால் விடுதலையாகும் முன்பே இறந்தார்.",
                "keywords": ["justice", "release"],
                "blank_word": "justice",
                "blank_options": ["justice", "money", "gold", "food"],
            },
        ],
    },
    {
        "slug": "supp-life-of-pi",
        "category": "supplementary",
        "question_no": "Q.43 · Supp 2",
        "order_index": 8,
        "title": "Life of Pi",
        "author": "Yann Martel",
        "prompt": "Describe how Pi survived on the lifeboat with Richard Parker.",
        "moral": "Water is the elixir of life.",
        "moral_ta": "தண்ணீரே உயிரின் அமுதம்.",
        "bullets": [
            {
                "en": "Pi was stranded in the Pacific on a lifeboat.",
                "ta": "பசிபிக் கடலில் ஒரு உயிர்காக்கும் படகில் பை சிக்கிக்கொண்டார்.",
                "keywords": ["Pacific", "lifeboat"],
                "blank_word": "lifeboat",
                "blank_options": ["lifeboat", "bicycle", "train", "bus"],
            },
            {
                "en": "As he looked around, he was shocked to find Richard Parker, the tiger on board.",
                "ta": "படகில் ரிச்சர்ட் பார்க்கர் என்ற புலி இருந்ததைப் பார்த்து அதிர்ச்சியடைந்தார்.",
                "keywords": ["Richard Parker", "tiger"],
                "blank_word": "tiger",
                "blank_options": ["tiger", "puppy", "rabbit", "deer"],
            },
            {
                "en": "He had no food, water or even sleep for nearly three days.",
                "ta": "மூன்று நாட்களாக உணவு, தண்ணீர், தூக்கம் எதுவுமே இல்லை.",
                "keywords": ["no food", "water", "three days"],
                "blank_word": "three",
                "blank_options": ["three", "ten", "thirty", "one"],
            },
            {
                "en": "His thirst overpowered his fear of Richard Parker and he searched for fresh water.",
                "ta": "தாகம் பயத்தை வென்றதால் அவர் குடிநீர் தேடத் தொடங்கினார்.",
                "keywords": ["thirst", "overpowered", "fear"],
                "blank_word": "thirst",
                "blank_options": ["thirst", "sleep", "anger", "fun"],
            },
            {
                "en": "He succeeded in his search, when he found stacks of cans of drinking water.",
                "ta": "அவர் குடிநீர் டப்பாக்களைக் கண்டுபிடித்து வெற்றி பெற்றார்.",
                "keywords": ["cans of drinking water"],
                "blank_word": "drinking water",
                "blank_options": ["drinking water", "ice cream", "books", "shoes"],
            },
            {
                "en": "It was Richard Parker who helped him survive for 227 days.",
                "ta": "227 நாட்கள் உயிர் வாழ ரிச்சர்ட் பார்க்கர் தான் அவருக்கு உதவினார்.",
                "keywords": ["survive", "227 days"],
                "blank_word": "227",
                "blank_options": ["227", "10", "50", "500"],
            },
            {
                "en": "Pi left Richard Parker in a jungle and got reunited with his family.",
                "ta": "பை புலியைக் காட்டில் விட்டுவிட்டு தன் குடும்பத்துடன் மீண்டும் இணைந்தார்.",
                "keywords": ["jungle", "reunited", "family"],
                "blank_word": "jungle",
                "blank_options": ["jungle", "school", "shop", "office"],
            },
        ],
    },
    {
        "slug": "supp-the-hour-of-truth",
        "category": "supplementary",
        "question_no": "Q.43 · Supp 3",
        "order_index": 9,
        "title": "The Hour of Truth",
        "author": "Percival Wilde",
        "prompt": "How did Baldwin's honesty win in the end?",
        "moral": "Honesty is the best policy.",
        "moral_ta": "நேர்மையே சிறந்த கொள்கை.",
        "bullets": [
            {
                "en": "Baldwin was an honest and upright man, working under John Gresham, in a bank.",
                "ta": "பால்ட்வின் வங்கியில் ஜான் கிரேஷாமிடம் வேலை செய்த நேர்மையான மனிதர்.",
                "keywords": ["Baldwin", "honest", "John Gresham"],
                "blank_word": "honest",
                "blank_options": ["honest", "greedy", "rude", "lazy"],
            },
            {
                "en": "Gresham had been arrested for misappropriation of money at the bank and Baldwin was to testify against him.",
                "ta": "பணம் கையாடல் செய்ததால் கிரேஷாம் கைது செய்யப்பட்டார்; பால்ட்வின் சாட்சி சொல்ல வேண்டியிருந்தது.",
                "keywords": ["arrested", "misappropriation", "testify"],
                "blank_word": "testify",
                "blank_options": ["testify", "sing", "sleep", "hide"],
            },
            {
                "en": 'Gresham offered a 100 thousand, if Baldwin would utter three words "I don\'t remember" in court.',
                "ta": "நீதிமன்றத்தில் 'எனக்கு நினைவில்லை' என்று கூறினால் 1 லட்சம் தருவதாக கிரேஷாம் ஆசை காட்டினார்.",
                "keywords": ["100 thousand", "I don't remember"],
                "blank_word": "100 thousand",
                "blank_options": ["100 thousand", "5 rupees", "a pen", "a book"],
            },
            {
                "en": "His family members changed their mind on hearing the huge sum offered by him.",
                "ta": "பெரிய தொகையைக் கேட்டதும் அவரது குடும்பத்தினர் மனம் மாறினர்.",
                "keywords": ["family", "changed their mind"],
                "blank_word": "family",
                "blank_options": ["family", "dogs", "neighbours", "birds"],
            },
            {
                "en": "Baldwin felt disgusted with himself and the attitude of his family members.",
                "ta": "தன் குடும்பத்தினரின் நடத்தையைக் கண்டு பால்ட்வின் வெறுப்படைந்தார்.",
                "keywords": ["disgusted", "attitude"],
                "blank_word": "disgusted",
                "blank_options": ["disgusted", "excited", "sleepy", "hungry"],
            },
            {
                "en": "Mr. Marshall informed him that Gresham had confessed his crime.",
                "ta": "கிரேஷாம் தன் குற்றத்தை ஒப்புக்கொண்டதாக திரு. மார்ஷல் தெரிவித்தார்.",
                "keywords": ["Mr. Marshall", "confessed"],
                "blank_word": "confessed",
                "blank_options": ["confessed", "escaped", "slept", "laughed"],
            },
            {
                "en": "Mr. Marshall also offered Baldwin a job in his bank, to reward him for his honesty and integrity.",
                "ta": "பால்ட்வின் நேர்மைக்குப் பரிசாக மார்ஷல் தன் வங்கியில் வேலை கொடுத்தார்.",
                "keywords": ["job", "reward", "honesty"],
                "blank_word": "integrity",
                "blank_options": ["integrity", "anger", "laziness", "fear"],
            },
        ],
    },
]


def seed() -> dict[str, int]:
    added = 0
    updated = 0
    with SessionLocal() as db:
        existing_rows = db.scalars(select(ExamParagraph)).all()
        by_slug = {r.slug: r for r in existing_rows}

        for data in PARAGRAPHS:
            # Ensure no duplicate distractors inside blank_options
            cleaned_bullets = []
            for b in data["bullets"]:
                seen: set[str] = set()
                opts: list[str] = []
                for o in b["blank_options"]:
                    key = o.strip().lower()
                    if key not in seen:
                        seen.add(key)
                        opts.append(o)
                cleaned_bullets.append({**b, "blank_options": opts})

            existing = by_slug.get(data["slug"])
            fields = {
                "slug": data["slug"],
                "category": data["category"],
                "question_no": data["question_no"],
                "order_index": data["order_index"],
                "title": data["title"],
                "author": data.get("author"),
                "prompt": data["prompt"],
                "bullets": cleaned_bullets,
                "moral": data.get("moral"),
                "moral_ta": data.get("moral_ta"),
                "status": "published",
            }
            if existing:
                changed = False
                for key, val in fields.items():
                    if getattr(existing, key) != val:
                        setattr(existing, key, val)
                        changed = True
                if changed:
                    updated += 1
            else:
                db.add(ExamParagraph(**fields))
                added += 1

        db.commit()
    return {"added": added, "updated": updated, "total": len(PARAGRAPHS)}


if __name__ == "__main__":
    print("Exam paragraphs seed complete:", seed())
