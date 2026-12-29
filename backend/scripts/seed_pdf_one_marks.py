# ruff: noqa: E501
"""Idempotent seed for ALL 15 TN 12th English One-Mark topics (PDF Pages 4-14).

Source: Uploaded PDF KANI_MATHS_12th_ENGLISH_STUDY_MATERIALS (pages 4-14).
Obvious typos cleaned (CBSC->CBSE, GDP Process->Product, Photophobia->fear of light,
kid-sensitive lines omitted).

Run from backend/: ../.venv/Scripts/python.exe scripts/seed_pdf_one_marks.py
"""

import hashlib
import random
import re
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.models.exam import OneMarkItem  # noqa: E402

TOPICS_META = {
    "abbreviation": ("Abbreviations & Acronyms", "சுருக்கெழுத்து விரிவாக்கம்"),
    "compound": ("Compound Words", "இரு சொற்களின் கூட்டு வகை"),
    "foreign": ("Foreign Words", "பிறமொழிச் சொற்கள்"),
    "blended": ("Blended Words", "கலப்புச் சொற்கள்"),
    "british_american": ("British ↔ American", "பிரிட்டிஷ் ↔ அமெரிக்கன்"),
    "clipped": ("Clipped Words", "சுருக்கிய சொற்கள்"),
    "definition": ("Word Definitions", "சொல் வரையறை (-ologist / -phobia)"),
    "prefix": ("Prefix", "முன்னொட்டு (un-, dis-, in-)"),
    "suffix": ("Suffix", "பின்னொட்டு (-ly, -ful, -ment)"),
    "relative_pronoun": ("Relative Pronouns", "who / whom / whose / which / where"),
    "idiom": ("Idioms & Meanings", "மரபுத்தொடர்கள்"),
    "polite": ("Polite Alternatives", "மரியாதையான சொற்கள்"),
    "phrasal_verb": ("Phrasal Verbs", "வினைச் சொற்றொடர்கள்"),
    "singular_plural": ("Singular ↔ Plural", "ஒருமை ↔ பன்மை"),
    "syllabification": ("Syllabification", "அசை பிரித்தல் (1–6)"),
}

# (prompt, answer, group_label, hint)
ABBREVIATIONS = [
    ("IELTS", "International English Language Testing System", "Exam", "English test abroad"),
    ("GST", "Goods and Service Tax", "Tax", "One nation one tax (PDF verbatim)"),
    ("TNPSC", "Tamil Nadu Public Service Commission", "Govt", "State govt exams"),
    ("STD", "Subscriber's Trunk Dialing", "Telecom", "National call code"),
    ("ISD", "International Subscriber's Dialing", "Telecom", "Global call code"),
    ("MBA", "Master of Business Administration", "Degree", "Management degree"),
    ("MHRD", "Ministry of Human Resource Development", "Govt", "Education ministry"),
    ("GPS", "Global Positioning System", "Tech", "Maps & location"),
    ("NSS", "National Service Scheme", "Service", "School volunteer club"),
    ("PTA", "Parent Teacher's Association", "School", "Parents + teachers"),
    ("NGO", "Non-Governmental Organization", "Social", "Charity / welfare group"),
    ("ICU", "Intensive Care Unit", "Medical", "Critical hospital ward"),
    ("IIM", "Indian Institute of Management", "Education", "Top business college"),
    ("MRI", "Magnetic Resonance Imaging", "Medical", "Body scanner"),
    ("ECG", "Electrocardiogram", "Medical", "Heart rhythm test"),
    ("NCC", "National Cadet Corps", "School", "Student cadet training"),
    ("LED", "Light Emitting Diode", "Tech", "Bright energy-saving bulb"),
    ("CPU", "Central Processing Unit", "Tech", "Brain of computer"),
    ("CBSE", "Central Board of Secondary Education", "Education", "National school board (PDF printed CBSC)"),
    ("GDP", "Gross Domestic Product", "Economy", "Country's total output (PDF printed Process)"),
    ("LCD", "Liquid Crystal Display", "Tech", "Flat TV/monitor screen"),
    ("NRI", "Non-Resident Indian", "Status", "Indian living abroad"),
    ("IIT", "Indian Institute of Technology", "Education", "Top engineering college"),
    ("ITI", "Industrial Training Institute", "Education", "Skill training school"),
    ("USB", "Universal Serial Bus", "Tech", "Pen drive / cable port"),
    ("RSC", "Referee Stopped Contest", "Sports", "Boxing match stop"),
    ("USA", "United States of America", "Country", "America"),
    ("AIBA", "Association Internationale de Boxe Amateur", "Sports", "World boxing body (PDF: Internationalised Boxe Amateur)"),
    ("ATM", "Automated Teller Machine", "Bank", "Cash machine"),
    ("IAS", "Indian Administrative Service", "Govt", "Civil service officer"),
    ("NEET", "National Eligibility cum Entrance Test", "Exam", "Medical entrance"),
    ("TOEFL", "Testing of English as a Foreign Language", "Exam", "English exam abroad (PDF verbatim)"),
    ("SAARC", "South Asian Association for Regional Cooperation", "Global", "8 South Asian nations"),
    ("CIA", "Central Intelligence Agency", "Agency", "US intelligence"),
    ("WTC", "World Trade Centre", "Global", "Trade building"),
    ("MCI", "Medical Council of India", "Medical", "Doctors body"),
    ("RAW", "Research and Analysis Wing", "Agency", "Indian intelligence"),
    ("ASIS", "Australian Secret Intelligence Service", "Agency", "Australian intelligence"),
    ("MSS", "Ministry of State Security", "Agency", "Security ministry"),
    ("FSB", "Federal Security Bureau of Russian Federation", "Agency", "Russian security (PDF verbatim)"),
]

# Compound Words: (word, pattern_answer, split_hint)
COMPOUND_GROUPS = {
    "Noun + Verb": [
        ("bus stop", "bus (Noun) + stop (Verb)"),
        ("toothache", "tooth (Noun) + ache (Verb)"),
        ("sunset", "sun (Noun) + set (Verb)"),
        ("bookmark", "book (Noun) + mark (Verb)"),
        ("headline", "head (Noun) + line (Verb/Noun)"),
        ("earmark", "ear (Noun) + mark (Verb)"),
        ("sunrise", "sun (Noun) + rise (Verb)"),
        ("shipwreck", "ship (Noun) + wreck (Verb)"),
        ("haircut", "hair (Noun) + cut (Verb)"),
        ("waterfall", "water (Noun) + fall (Verb)"),
    ],
    "Noun + Gerund": [
        ("cat walking", "cat (Noun) + walking (Gerund -ing)"),
        ("whitewashing", "white (Noun/Adj) + washing (Gerund -ing)"),
        ("time serving", "time (Noun) + serving (Gerund -ing)"),
        ("book binding", "book (Noun) + binding (Gerund -ing)"),
        ("daydreaming", "day (Noun) + dreaming (Gerund -ing)"),
        ("mind reading", "mind (Noun) + reading (Gerund -ing)"),
        ("handwriting", "hand (Noun) + writing (Gerund -ing)"),
        ("public speaking", "public (Noun/Adj) + speaking (Gerund -ing)"),
    ],
    "Gerund + Noun": [
        ("spelling book", "spelling (Gerund -ing) + book (Noun)"),
        ("passing cloud", "passing (Gerund -ing) + cloud (Noun)"),
        ("waiting list", "waiting (Gerund -ing) + list (Noun)"),
        ("resting room", "resting (Gerund -ing) + room (Noun)"),
        ("cooking gas", "cooking (Gerund -ing) + gas (Noun)"),
        ("drawing room", "drawing (Gerund -ing) + room (Noun)"),
        ("dining table", "dining (Gerund -ing) + table (Noun)"),
        ("visiting card", "visiting (Gerund -ing) + card (Noun)"),
        ("swimming pool", "swimming (Gerund -ing) + pool (Noun)"),
        ("sleeping bag", "sleeping (Gerund -ing) + bag (Noun)"),
    ],
    "Noun + Noun": [
        ("sunlight", "sun (Noun) + light (Noun)"),
        ("handbag", "hand (Noun) + bag (Noun)"),
        ("cricket ball", "cricket (Noun) + ball (Noun)"),
        ("engine driver", "engine (Noun) + driver (Noun)"),
        ("picture book", "picture (Noun) + book (Noun)"),
        ("taxpayer", "tax (Noun) + payer (Noun)"),
        ("timetable", "time (Noun) + table (Noun)"),
        ("birthday", "birth (Noun) + day (Noun)"),
        ("storeroom", "store (Noun) + room (Noun)"),
        ("buttermilk", "butter (Noun) + milk (Noun)"),
        ("headmaster", "head (Noun) + master (Noun)"),
    ],
    "Noun + Adjective": [
        ("snow white", "snow (Noun) + white (Adjective)"),
        ("milk white", "milk (Noun) + white (Adjective)"),
        ("homesick", "home (Noun) + sick (Adjective)"),
        ("diamond-hard", "diamond (Noun) + hard (Adjective)"),
        ("world famous", "world (Noun) + famous (Adjective)"),
        ("ageless", "age (Noun) + less (Adjective)"),
        ("careful", "care (Noun) + ful (Adjective)"),
        ("harmless", "harm (Noun) + less (Adjective)"),
        ("careless", "care (Noun) + less (Adjective)"),
    ],
    "Preposition + Noun": [
        ("inside", "in (Preposition) + side (Noun)"),
        ("downfall", "down (Preposition) + fall (Noun)"),
        ("afternoon", "after (Preposition) + noon (Noun)"),
        ("offspring", "off (Preposition) + spring (Noun)"),
        ("overcoat", "over (Preposition) + coat (Noun)"),
        ("foresight", "fore (Preposition) + sight (Noun)"),
        ("inbox", "in (Preposition) + box (Noun)"),
        ("overbridge", "over (Preposition) + bridge (Noun)"),
    ],
    "Verb + Noun": [
        ("bathroom", "bath (Verb/Noun) + room (Noun)"),
        ("restroom", "rest (Verb) + room (Noun)"),
    ],
    "Adverb + Verb": [
        ("backdrop", "back (Adverb) + drop (Verb)"),
        ("overthrow", "over (Adverb) + throw (Verb)"),
        ("overstep", "over (Adverb) + step (Verb)"),
        ("output", "out (Adverb) + put (Verb)"),
    ],
    "Adjective + Noun": [
        ("blackboard", "black (Adjective) + board (Noun)"),
        ("blueprint", "blue (Adjective) + print (Noun)"),
        ("grandmother", "grand (Adjective) + mother (Noun)"),
        ("software", "soft (Adjective) + ware (Noun)"),
    ],
    "Preposition + Verb": [
        ("outshine", "out (Preposition) + shine (Verb)"),
    ],
}

COMPOUND_PATTERN_OPTIONS = [
    "Noun + Verb",
    "Noun + Gerund",
    "Gerund + Noun",
    "Noun + Noun",
    "Noun + Adjective",
    "Preposition + Noun",
    "Verb + Noun",
    "Adverb + Verb",
    "Adjective + Noun",
    "Preposition + Verb",
]

FOREIGN_WORDS = [
    ("post mortem", "medical examination of dead body", "மரணப் பரிசோதனை"),
    ("bona fide", "genuine", "உண்மையான / நம்பகமான"),
    ("en masse", "all together", "அனைவரும் ஒன்றாக"),
    ("incognito", "in disguise", "மாறுவேடத்தில்"),
    ("ex parte", "on one side", "ஒருதலைப்பட்சமாக"),
    ("mala fide", "bad intention", "தீய நோக்கத்துடன்"),
    ("versus", "against", "எதிராக"),
    ("interim", "temporary", "தற்காலிகமான"),
    ("de facto", "actual / in fact", "உண்மையில் / நடைமுறையில்"),
    ("lingua franca", "common language", "பொதுவான மொழி"),
    ("bon voyage", "nice journey", "இனிய பயணம்"),
    ("faux pas", "social blunder", "சமூகத் தவறு"),
    ("persona non grata", "unacceptable person", "ஏற்கப்படாத நபர்"),
    ("status quo", "existing condition", "தற்போதைய நிலை"),
    ("ex gratia", "payment given as a favour", "கருணைத் தொகை"),
    ("ex officio", "by virtue of one's position", "பதவியின் அடிப்படையில்"),
    ("in absentia", "not present", "இல்லாத நிலையில்"),
    ("in toto", "as a whole", "முழுவதுமாக"),
    ("magnum opus", "most important work", "சிறந்த படைப்பு"),
    ("par excellence", "better than all", "அனைத்தையும் விடச் சிறந்தது"),
    ("per capita", "each person", "ஒரு நபருக்கு"),
    ("prima facie", "at first look", "முதல் பார்வையில்"),
    ("sine die", "postpone without fixing a date", "தேதி குறிப்பிடாமல் ஒத்திவைப்பு"),
    ("tete-a-tete", "head to head / private talk", "நேருக்கு நேர் உரையாடல்"),
    ("vox populi", "voice of the people", "மக்களின் குரல்"),
]

BLENDED_WORDS = [
    ("Travelogue", "Travel + catalogue"),
    ("Heliport", "Helicopter + airport"),
    ("Motel", "Motorway + hotel"),
    ("Mediclaim", "Medical + claim"),
    ("Hi-tech", "High + technology"),
    ("Smog", "Smoke + fog"),
    ("Brunch", "Breakfast + lunch"),
    ("Electrocute", "Electric + execute"),
    ("Interpol", "International + police"),
    ("Lecdom", "Lecture + demonstration"),
    ("Bit", "Binary + digit"),
    ("Camcorder", "Camera + recorder"),
    ("Docudrama", "Documentary + drama"),
    ("Guestimate", "Guess + estimate"),
    ("Medicare", "Medical + care"),
    ("Mobike", "Motor + bike"),
    ("Newscast", "News + broadcast"),
    ("Paratroops", "Parachute + troops"),
    ("Edutainment", "Education + entertainment"),
    ("Vegburger", "Vegetable + burger"),
    ("Techwizard", "Technology + wizard"),
    ("Infotech", "Information + technology"),
    ("Transistor", "Transfer + resistor"),
    ("Skylab", "Sky + laboratory"),
    ("Modem", "Modulator + demodulator"),
    ("Sci-fi", "Science + fiction"),
    ("Tastylicious", "Tasty + delicious"),
    ("Sitcom", "Situation + comedy"),
    ("Spluttered", "Splash + sputter"),
    ("Alphanumeric", "Alphabetic + numeric"),
    ("Mechatronics", "Mechanics + electronics"),
    ("Email", "Electronic + mail"),
    ("Forex", "Foreign + exchange"),
    ("Moped", "Motor + pedal"),
]

BRITISH_AMERICAN = [
    ("Pavement", "sidewalk"),
    ("Pullover", "sweater"),
    ("Waistcoat", "vest"),
    ("Chips", "French fries"),
    ("Flat", "apartment"),
    ("Ground floor", "first floor"),
    ("Underground", "cellar"),
    ("Queue", "line"),
    ("Windscreen", "windshield"),
    ("Indicator", "blinker"),
    ("Timetable", "schedule"),
    ("Post", "mail"),
    ("Holiday", "vacation"),
    ("Autumn", "fall"),
    ("Lift", "elevator"),
    ("Nappy", "diaper"),
    ("Fully", "full"),
    ("Loo", "restroom"),
    ("Sweets", "candies"),
    ("Bin", "trash can"),
]

CLIPPED_WORDS = [
    ("Gasoline", "gas"),
    ("Perambulator", "pram"),
    ("Signature", "sign"),
    ("Microphone", "mike"),
    ("Laboratory", "lab"),
    ("Refrigerator", "fridge"),
    ("Advertisement", "ad"),
    ("Aeroplane", "plane"),
    ("Demonstration", "demo"),
    ("Taxicab", "cab"),
    ("Bridegroom", "groom"),
    ("Discotheque", "disco"),
    ("Examination", "exam"),
    ("Fanatic", "fan"),
    ("Gymnasium", "gym"),
    ("Motorbike", "bike"),
    ("Centum", "cent"),
    ("Tube light", "tube"),
    ("Helicopter", "copter"),
    ("Spectacles", "specs"),
    ("Hamburger", "burger"),
    ("Bicycle", "cycle"),
    ("Representative", "rep"),
    ("Mathematics", "maths"),
    ("Pop music", "pop"),
    ("Influenza", "flu"),
    ("Demarcate", "mark"),
    ("Omnibus", "omni"),
    ("Semester", "sem"),
    ("Seconds", "sec"),
]

WORD_DEFINITIONS = [
    ("Psychologist", "one who studies the human mind and behaviour", "-ologist"),
    ("Linguistics", "scientific study of language", "Study"),
    ("Numismatics", "study of money and coins", "Study"),
    ("Electrodynamics", "study of electric current and magnetic fields", "Study"),
    ("Phonetics", "study of speech sounds", "Study"),
    ("Aesthetics", "study of principles of beauty", "Study"),
    ("Genetics", "study of genes", "Study"),
    ("Statistics", "analysing information in numbers", "Study"),
    ("Politics", "study of government", "Study"),
    ("Aeronautics", "study of building and flying aircraft", "Study"),
    ("Informatics", "study of processing data for storage and retrieval", "Study"),
    ("Amateur", "one who does sports/art as a hobby", "Person"),
    ("Bibliomania", "extreme love for books", "-mania"),
    ("Plutomania", "extreme love of wealth", "-mania"),
    ("Archaeologist", "one who studies ancient culture and physical remains", "-ologist"),
    ("Ornithologist", "one who studies birds", "-ologist"),
    ("Pathologist", "one who studies diseases", "-ologist"),
    ("Philanthropist", "one who works for others' welfare", "Person"),
    ("Polyglot", "one who knows many languages", "Person"),
    ("Sadist", "one who enjoys making others sad", "Person"),
    ("Teetotaller", "one who never drinks alcohol", "Person"),
    ("Pessimist", "one who sees negativity in everything", "Person"),
    ("Optimist", "one who sees positivity in everything", "Person"),
    ("Insecticide", "substance for killing insects", "-cide"),
    ("Infanticide", "killing of an infant", "-cide"),
    ("Entomologist", "one who studies insects", "-ologist"),
    ("Xenophobia", "fear of strangers", "-phobia"),
    ("Agoraphobia", "fear of being in public places", "-phobia"),
    ("Poinephobia", "fear of punishment", "-phobia"),
    ("Photophobia", "fear of bright light", "-phobia"),
    ("Phasmophobia", "fear of ghosts", "-phobia"),
    ("Nyctophobia", "fear of dark night", "-phobia"),
    ("Lalophobia", "fear of speaking", "-phobia"),
    ("Kleptophobia", "fear of stealing", "-phobia"),
    ("Anglophobia", "fear of English", "-phobia"),
    ("Hydrophobia", "fear of water", "-phobia"),
    ("Acrophobia", "fear of heights", "-phobia"),
    ("Agrizoophobia", "fear of wild animals", "-phobia"),
    ("Ophidiophobia", "fear of snakes", "-phobia"),
    ("Scolionophobia", "fear of school", "-phobia"),
    ("Theophobia", "fear of God", "-phobia"),
    ("Paedophobia", "fear of children", "-phobia"),
    ("Globetrotter", "one who travels around the world", "Person"),
    ("Misanthrope", "one who tends to keep aloof from people", "Person"),
    ("Misogynist", "one who dislikes women", "Person"),
    ("Sociologist", "one who studies human society", "-ologist"),
    ("Geologist", "one who studies the earth", "-ologist"),
    ("Seismologist", "one who studies earthquakes", "-ologist"),
    ("Herpetologist", "one who studies reptiles and amphibians", "-ologist"),
    ("Meteorologist", "one who studies weather and climate", "-ologist"),
    ("Nonagenarian", "one who is above 90 years old", "Person"),
    ("Thespian", "gifted theatre artist / actor", "Person"),
    ("Hemophobia", "fear of blood", "-phobia"),
    ("Aquaphobia", "fear of water", "-phobia"),
    ("Etiquette", "socially accepted polite behaviour", "Word"),
    ("Asphyxia", "inadequate oxygen in blood", "Medical"),
    ("Planetarium", "model of the planetary system", "Place"),
]

PREFIX_ITEMS = [
    ("___inhabited", "un", "uninhabited"),
    ("___occupied", "un", "unoccupied"),
    ("___restrained", "un", "unrestrained"),
    ("___friendly", "un", "unfriendly"),
    ("___happy", "un", "unhappy"),
    ("___dying", "un", "undying"),
    ("___concerned", "un", "unconcerned"),
    ("___patient", "im", "impatient"),
    ("___comprehensible", "in", "incomprehensible"),
    ("___adequate", "in", "inadequate"),
    ("___credible", "in", "incredible"),
    ("___fertile", "in", "infertile"),
    ("___different", "in", "indifferent"),
    ("___courage (make verb)", "en", "encourage"),
    ("___able", "en", "enable"),
    ("___courage (opposite)", "dis", "discourage"),
    ("___figured", "dis", "disfigured"),
    ("___honour", "dis", "dishonour"),
    ("___respect", "dis", "disrespect"),
    ("___obey", "dis", "disobey"),
    ("___manage", "mis", "mismanage"),
    ("___legible", "il", "illegible"),
    ("___evitable", "in", "inevitable"),
    ("___loved", "be", "beloved"),
    ("___joined", "re", "rejoined"),
    ("___side", "be", "beside"),
    ("___appeared", "dis", "disappeared"),
]

SUFFIX_ITEMS = [
    ("impatient___", "ly", "impatiently"),
    ("different___", "ly", "differently"),
    ("friend___", "ly", "friendly"),
    ("successful___", "ly", "successfully"),
    ("proud___", "ly", "proudly"),
    ("honour___", "able", "honourable"),
    ("respect___", "able", "respectable"),
    ("manage___", "ment", "management"),
    ("amuse___", "ment", "amusement"),
    ("commit___", "ment", "commitment"),
    ("malign___", "ant", "malignant"),
    ("fertile → noun", "ity", "fertility"),
    ("obedient___", "ly", "obediently"),
    ("hope___ (positive)", "ful", "hopeful"),
    ("cheer___", "ful", "cheerful"),
    ("man___", "hood", "manhood"),
    ("art___", "less", "artless"),
    ("hope___ (negative)", "less", "hopeless"),
    ("lawless___", "ness", "lawlessness"),
    ("convention___", "al", "conventional"),
    ("option___", "al", "optional"),
    ("child___ (stage)", "hood", "childhood"),
    ("comfort___", "able", "comfortable"),
    ("willing___", "ness", "willingness"),
    ("child___ (behaviour)", "ish", "childish"),
    ("resemble → noun", "ance", "resemblance"),
    ("noble → noun", "ity", "nobility"),
]

RELATIVE_PRONOUNS = [
    ("The driver ___ ran the stop signal is careless.", "who", "Person (subject)"),
    ("The children ___ we love dearly are very cute.", "whom", "Person (object)"),
    ("Never go to the doctor ___ office has no instruments.", "whose", "Belonging to"),
    ("I have a friend ___ dog has died.", "whose", "Belonging to"),
    ("The book ___ I like the most is lost.", "which", "Thing / object"),
    ("This is the book ___ everyone is talking about.", "that", "Thing / object"),
    ("Grandma remembers the time ___ there were no planes.", "when", "Time"),
    ("This is the dog ___ was hit by a car.", "which", "Animal / thing"),
    ("This is the town ___ I was born.", "where", "Place"),
    ("I don't like people ___ interrupt me.", "who", "People (subject)"),
    ("The painting ___ I adore is costly.", "which", "Thing / object"),
    ("The teacher ___ was transferred is leaving.", "who", "Person (subject)"),
]
RELATIVE_OPTIONS = ["who", "whom", "whose", "where", "which", "that", "when"]

IDIOMS = [
    ("Wait for the dust to settle", "wait for a clear situation"),
    ("Have all your ducks in a row", "well organized"),
    ("Fetch and carry", "do a lot of jobs for somebody"),
    ("Do the math", "think carefully"),
    ("Icing on the cake", "something extra and not essential"),
    ("Break the ice", "make people feel relaxed"),
    ("Raise the devil", "complain angrily"),
    ("Black with anger", "enraged / very angry"),
    ("Cup of tea", "favourite thing"),
    ("To make good", "compensate for a wrong"),
    ("Save one's skin", "protect oneself from difficulty"),
    ("Make both ends meet", "manage within income"),
    ("Bolt out of the blue", "unexpected event or shock"),
    ("Go to the grave", "die / exit the world"),
    ("Have the whip hand", "be the most powerful"),
    ("Under a cloud", "viewed with suspicion"),
    ("Tight corner", "difficult situation"),
    ("In the good books", "in the favour of"),
    ("Eleventh hour", "at the last moment"),
    ("Pink of health", "very healthy"),
    ("On cloud nine", "extremely happy"),
    ("Took to his heels", "ran away"),
    ("At a snail's pace", "very slowly"),
    ("Called it a day", "stopped working / playing"),
    ("In a nutshell", "briefly"),
    ("Made fun of him", "ridiculed / teased"),
    ("Down to earth", "practical and humble"),
    ("Kith and kin", "blood relations / family"),
    ("At sixes and sevens", "in disorder / confusion"),
    ("Once in a blue moon", "very rarely"),
    ("Cold-blooded", "cruelly without pity"),
    ("Hit the nail on the head", "exactly right"),
    ("To be at sea", "confused"),
    ("Spread like wildfire", "spread with great speed"),
    ("Beat around the bush", "avoid coming to the point"),
    ("Up to date", "having the latest developments"),
    ("At loggerheads", "disagreeing strongly"),
    ("Cry over spilt milk", "regret what cannot be changed"),
    ("Herculean task", "very difficult job"),
    ("Null and void", "ineffective / cancelled"),
    ("Turn a deaf ear", "refuse to listen"),
    ("In deep waters", "in serious trouble"),
    ("Pros and cons", "advantages and disadvantages"),
    ("Part and parcel", "essential part"),
    ("By and large", "generally"),
    ("Yellow streaks", "cowardice"),
    ("Drop in the ocean", "very small / unimportant"),
    ("Apple of one's eye", "one's favourite person"),
    ("Nip in the bud", "stop right at the beginning"),
    ("Lion's share", "major share"),
]

POLITE_ALTERNATIVES = [
    ("Pregnant", "in the family way"),
    ("Housewife", "homemaker"),
    ("Blind", "visually challenged"),
    ("Deaf", "hearing impaired"),
    ("Disabled", "differently abled"),
    ("Lavatory / toilet", "restroom"),
    ("Slow learners", "late bloomers"),
    ("Barber", "hairdresser"),
    ("Undertaker", "mortician"),
    ("Fat", "full-figured"),
    ("Unemployed", "between jobs"),
    ("Died", "passed away"),
    ("Unqualified", "partially proficient"),
    ("Beating with cane", "corporal punishment"),
    ("Learning challenged", "special child"),
    ("Public toilet", "comfort station"),
    ("Jail", "correctional facility"),
    ("Accidental death", "collateral damage"),
    ("Short", "undersized"),
    ("Old man", "senior citizen"),
    ("Cheap", "economical"),
    ("Homeless", "unhoused"),
    ("Poor", "under-resourced"),
    ("Second-hand", "nearly new"),
]

PHRASAL_VERBS = [
    ("Cut off", "disconnect"),
    ("Come upon", "meet unexpectedly"),
    ("Put out", "stop burning / extinguish"),
    ("Draw up", "prepare"),
    ("Pass out", "come out successful"),
    ("Take off", "depart"),
    ("Turn away", "refuse entry / disperse"),
    ("Stand by", "support"),
    ("Stand up", "rise to one's feet"),
    ("Stand for", "represent"),
    ("Bank on", "depend on"),
    ("See off", "say goodbye at departure"),
    ("Stop over", "short period of stay"),
    ("Get in", "enter"),
    ("Get off", "leave a bus/train"),
    ("Get on", "board / make progress"),
    ("Get away", "escape / go away"),
    ("Check in", "arrive and register"),
    ("Check out", "leave after paying"),
    ("Turn on", "switch on"),
    ("Took over", "assume charge / lead"),
    ("Set off", "begin a journey"),
    ("Put off", "postpone"),
    ("Put on", "wear"),
    ("Look after", "take care of"),
    ("Look into", "investigate"),
    ("Look at", "view carefully"),
    ("Run over", "hit by a vehicle"),
    ("Run into", "meet accidentally"),
    ("Run away", "flee / escape"),
]

SINGULAR_PLURAL = [
    ("axis", "axes"), ("crisis", "crises"), ("analysis", "analyses"), ("diagnosis", "diagnoses"),
    ("focus", "foci"), ("terminus", "termini"), ("alumnus", "alumni"), ("bacillus", "bacilli"),
    ("radius", "radii"), ("genius", "genii"), ("fungus", "fungi"), ("syllabus", "syllabi"),
    ("memorandum", "memoranda"), ("stratum", "strata"), ("aquarium", "aquaria"), ("erratum", "errata"),
    ("curriculum", "curricula"), ("medium", "media"), ("datum", "data"), ("alumna", "alumnae"),
    ("formula", "formulae"), ("index", "indices"), ("criterion", "criteria"), ("cupful", "cupfuls"),
    ("sheep", "sheep"), ("deer", "deer"), ("species", "species"), ("aircraft", "aircraft"),
    ("corps", "corps"), ("swine", "swine"), ("cattle", "cattle"), ("spectacles", "spectacles"),
    ("means", "means"), ("premises", "premises"), ("series", "series"), ("innings", "innings"),
    ("scenery", "scenery"), ("stationery", "stationery"), ("luggage", "luggage"), ("information", "information"),
    ("news", "news"), ("scissors", "scissors"), ("buffalo", "buffaloes"), ("son-in-law", "sons-in-law"),
    ("goose", "geese"), ("grown-up", "grown-ups"), ("child", "children"), ("ox", "oxen"),
    ("virus", "viruses"), ("tooth", "teeth"), ("foot", "feet"), ("mouse", "mice"),
    ("matrix", "matrices"), ("vertex", "vertices"), ("alga", "algae"), ("pants", "pants"),
    ("poetry", "poetry"),
]

SYLLABIFICATION = [
    ("first", "Monosyllabic (1)", "first"), ("chair", "Monosyllabic (1)", "chair"),
    ("late", "Monosyllabic (1)", "late"), ("stir", "Monosyllabic (1)", "stir"),
    ("write", "Monosyllabic (1)", "write"), ("call", "Monosyllabic (1)", "call"),
    ("bird", "Monosyllabic (1)", "bird"), ("school", "Monosyllabic (1)", "school"),
    ("ground", "Monosyllabic (1)", "ground"), ("board", "Monosyllabic (1)", "board"),
    ("divide", "Disyllabic (2)", "di-vide"), ("river", "Disyllabic (2)", "ri-ver"),
    ("across", "Disyllabic (2)", "a-cross"), ("teacher", "Disyllabic (2)", "teach-er"),
    ("beyond", "Disyllabic (2)", "be-yond"), ("doctor", "Disyllabic (2)", "doc-tor"),
    ("multiply", "Trisyllabic (3)", "mul-ti-ply"), ("magazine", "Trisyllabic (3)", "ma-ga-zine"),
    ("calendar", "Trisyllabic (3)", "ca-len-dar"), ("educate", "Trisyllabic (3)", "e-du-cate"),
    ("calculate", "Trisyllabic (3)", "cal-cu-late"), ("attractive", "Trisyllabic (3)", "at-trac-tive"),
    ("tomorrow", "Trisyllabic (3)", "to-mor-row"), ("element", "Trisyllabic (3)", "e-le-ment"),
    ("eradicate", "Tetrasyllabic (4)", "e-ra-di-cate"), ("political", "Tetrasyllabic (4)", "po-li-ti-cal"),
    ("calculation", "Tetrasyllabic (4)", "cal-cu-la-tion"), ("activity", "Tetrasyllabic (4)", "ac-ti-vi-ty"),
    ("electricity", "Pentasyllabic (5)", "e-lec-tri-ci-ty"), ("biological", "Pentasyllabic (5)", "bi-o-lo-gi-cal"),
    ("administrator", "Pentasyllabic (5)", "ad-mi-ni-stra-tor"), ("disability", "Pentasyllabic (5)", "dis-a-bi-li-ty"),
    ("autobiography", "Polysyllabic (6)", "au-to-bi-o-gra-phy"),
    ("circumnavigation", "Polysyllabic (6)", "cir-cum-na-vi-ga-tion"),
    ("incomprehensible", "Polysyllabic (6)", "in-com-pre-hen-si-ble"),
]
SYLLABLE_OPTIONS = [
    "Monosyllabic (1)",
    "Disyllabic (2)",
    "Trisyllabic (3)",
    "Tetrasyllabic (4)",
    "Pentasyllabic (5)",
    "Polysyllabic (6)",
]


def _pick_options(correct: str, pool: list[str], seed_key: str) -> list[str]:
    unique_pool = list(dict.fromkeys(p for p in pool if p and p.strip().lower() != correct.strip().lower()))
    seed_int = int(hashlib.md5(seed_key.encode("utf-8")).hexdigest(), 16)
    rng = random.Random(seed_int)
    chosen = rng.sample(unique_pool, k=min(3, len(unique_pool)))
    return [correct] + chosen


def _slug(topic: str, prompt: str, i: int) -> str:
    clean = re.sub(r"[^a-z0-9]+", "-", prompt.lower()).strip("-")[:50]
    return f"{topic}-{i:03d}-{clean}"


def build_records() -> list[dict]:
    records: list[dict] = []

    def add_group(topic: str, rows: list[tuple[str, str, str | None, str | None, str | None]], pool: list[str]):
        for idx, (prompt, answer, ta, grp, hint) in enumerate(rows, 1):
            slug = _slug(topic, prompt, idx)
            records.append(
                {
                    "slug": slug,
                    "topic": topic,
                    "order_index": idx,
                    "prompt": prompt,
                    "answer": answer,
                    "meaning_ta": ta,
                    "group_label": grp,
                    "hint": hint,
                    "options": _pick_options(answer, pool, slug),
                    "status": "published",
                }
            )

    add_group(
        "abbreviation",
        [(p, a, None, g, h) for p, a, g, h in ABBREVIATIONS],
        [a for _, a, _, _ in ABBREVIATIONS],
    )

    comp_rows = []
    for pat, pairs in COMPOUND_GROUPS.items():
        for word, split_hint in pairs:
            comp_rows.append((word, pat, None, pat, split_hint))
    add_group("compound", comp_rows, COMPOUND_PATTERN_OPTIONS)

    add_group(
        "foreign",
        [(p, a, ta, "Foreign Word", None) for p, a, ta in FOREIGN_WORDS],
        [a for _, a, _ in FOREIGN_WORDS],
    )
    add_group(
        "blended",
        [(p, a, None, "Blended Word", "Join two words together") for p, a in BLENDED_WORDS],
        [a for _, a in BLENDED_WORDS],
    )
    add_group(
        "british_american",
        [(p, a, None, "British → American", "Find the US English word") for p, a in BRITISH_AMERICAN],
        [a for _, a in BRITISH_AMERICAN],
    )
    add_group(
        "clipped",
        [(p, a, None, "Clipped Word", "Short everyday form") for p, a in CLIPPED_WORDS],
        [a for _, a in CLIPPED_WORDS],
    )
    add_group(
        "definition",
        [(a, p, None, g, "Pick the matching word") for p, a, g in WORD_DEFINITIONS],
        [p for p, _, _ in WORD_DEFINITIONS],
    )
    add_group(
        "prefix",
        [(p, a, None, "Prefix", f"Forms: {full}") for p, a, full in PREFIX_ITEMS],
        ["un", "im", "in", "dis", "mis", "il", "en", "re", "be"],
    )
    add_group(
        "suffix",
        [(p, a, None, "Suffix", f"Forms: {full}") for p, a, full in SUFFIX_ITEMS],
        ["ly", "able", "ment", "ant", "ity", "ful", "hood", "less", "ness", "al", "ish", "ance"],
    )
    add_group(
        "relative_pronoun",
        [(p, a, None, g, "Choose the best joining word") for p, a, g in RELATIVE_PRONOUNS],
        RELATIVE_OPTIONS,
    )
    add_group(
        "idiom",
        [(p, a, None, "Idiom", None) for p, a in IDIOMS],
        [a for _, a in IDIOMS],
    )
    add_group(
        "polite",
        [(p, a, None, "Polite Alternative", "Respectful replacement") for p, a in POLITE_ALTERNATIVES],
        [a for _, a in POLITE_ALTERNATIVES],
    )
    add_group(
        "phrasal_verb",
        [(p, a, None, "Phrasal Verb", None) for p, a in PHRASAL_VERBS],
        [a for _, a in PHRASAL_VERBS],
    )
    add_group(
        "singular_plural",
        [(p, a, None, "Singular → Plural", "Choose the correct plural") for p, a in SINGULAR_PLURAL],
        [a for _, a in SINGULAR_PLURAL],
    )
    add_group(
        "syllabification",
        [(p, a, None, a, f"Split: {split}") for p, a, split in SYLLABIFICATION],
        SYLLABLE_OPTIONS,
    )

    return records


def seed() -> None:
    records = build_records()
    db = SessionLocal()
    inserted = 0
    updated = 0
    try:
        existing_map = {row.slug: row for row in db.scalars(select(OneMarkItem)).all()}
        to_add = []
        for data in records:
            existing = existing_map.get(data["slug"])
            if existing is None:
                to_add.append(OneMarkItem(**data))
                inserted += 1
            else:
                for k, v in data.items():
                    setattr(existing, k, v)
                updated += 1
        if to_add:
            db.add_all(to_add)
        db.commit()
        print(f"One-Mark seed complete: inserted={inserted}, updated={updated}, total={len(records)}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
