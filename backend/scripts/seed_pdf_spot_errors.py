"""Seed Spot the Errors (Q.46, PDF P46-49) + Bonus Identify the Field (P49).

Deduplicated with obvious PDF answer-key typos fixed (e.g. 'an M.A.', 'hoped for',
'no other ... than', 'the faster ... the sooner', 'as interesting as', 'have gone').

Categories:
  - articles     (a / an / the)
  - prepositions (in / on / to / into / for / from / by / remove extra)
  - concord      (verbs, subject-verb agreement, tenses, infinitives/gerunds, tags, if-clauses)
  - degrees      (comparatives, superlatives, elder to, prefer to, no double comparatives)
  - plurals      (uncountables, compound plurals, one of the + plural noun)
  - conjunctions (though...yet, as...so, no sooner...than, scarcely...when, both...and)
  - field        (5 bonus 'Identify the Field' items from PDF P49)

Run from backend/: ../.venv/Scripts/python.exe scripts/seed_pdf_spot_errors.py
"""

import random
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.models.exam import SpotErrorItem  # noqa: E402

# Tuple: (category, incorrect_sentence, wrong_word, right_word, corrected_sentence, exp_ta, rule_tip)
SPOT_ERROR_DATA: list[tuple[str, str, str, str, str, str, str]] = [
    # ===== ARTICLES (14) =====
    ("articles", "Ms. Ramya is a M.P.", "a", "an", "Ms. Ramya is an M.P.", "'M' உயிர் ஒலியில் ('em') தொடங்குவதால் 'an' பயன்படுத்தவும்.", "a → an (before vowel sound 'M')"),
    ("articles", "Ganges is the longest river.", "Ganges", "The Ganges", "The Ganges is the longest river.", "நதிகளின் பெயருக்கு முன் 'The' பயன்படுத்தவும்.", "Use 'the' before river names"),
    ("articles", "What lovely flower!", "lovely", "a lovely", "What a lovely flower!", "ஒருமைப் பெயர்ச்சொல்லுக்கு முன் 'a' தேவை.", "What + a/an + singular noun"),
    ("articles", "We should help poor.", "poor", "the poor", "We should help the poor.", "ஒரு வகுப்பு மக்களைக் குறிக்க 'the + adjective' பயன்படுத்தவும்.", "the + poor = poor people"),
    ("articles", "The Earth revolves round Sun.", "Sun", "the Sun", "The Earth revolves round the Sun.", "ஒன்றே ஒன்று உள்ளவற்றிற்கு முன் 'the' பயன்படுத்தவும்.", "Use 'the' for unique objects"),
    ("articles", "Kala is tallest girl in the class.", "tallest", "the tallest", "Kala is the tallest girl in the class.", "Superlative (-est) முன் எப்போதும் 'the' வர வேண்டும்.", "the + superlative (-est)"),
    ("articles", "Ramu is a honest man.", "a", "an", "Ramu is an honest man.", "'honest'-இல் 'h' அமைதியானது (vowel sound) → 'an'.", "Silent 'h' → an honest"),
    ("articles", "My uncle is richest man in the village.", "richest", "the richest", "My uncle is the richest man in the village.", "Superlative முன் எப்போதும் 'the' வர வேண்டும்.", "the + richest"),
    ("articles", "A American lives near my house.", "A", "An", "An American lives near my house.", "'American' உயிர் ஒலியில் தொடங்குவதால் 'An' பயன்படுத்தவும்.", "Vowel sound → An"),
    ("articles", "He left this place a hour ago.", "a", "an", "He left this place an hour ago.", "'hour'-இல் 'h' அமைதியானது → 'an hour'.", "Silent 'h' → an hour"),
    ("articles", "An university student has been injured in the accident.", "An", "A", "A university student has been injured in the accident.", "'university' 'yu' மெய் ஒலியில் தொடங்குவதால் 'A' பயன்படுத்தவும்.", "'yu' sound → A university"),
    ("articles", "We met an European yesterday.", "an", "a", "We met a European yesterday.", "'European' 'yu' ஒலியில் தொடங்குவதால் 'a' பயன்படுத்தவும்.", "'yu' sound → a European"),
    ("articles", "Mala is a M.A. in English.", "a", "an", "Mala is an M.A. in English.", "'M.A.' 'em' உயிர் ஒலியில் தொடங்குவதால் 'an' (PDF typo fixed).", "a → an (before 'M.A.')"),
    ("articles", "I am late by a hour.", "a", "an", "I am late by an hour.", "'hour'-இல் 'h' அமைதியானது → 'an'.", "Silent 'h' → an hour"),
    ("articles", "The elephant is largest living animal on land.", "largest", "the largest", "The elephant is the largest living animal on land.", "Superlative (-est) முன் 'the' பயன்படுத்தவும்.", "the + largest"),
    ("articles", "He is good athlete.", "good", "a good", "He is a good athlete.", "ஒருமைப் பெயர்ச்சொல்லுக்கு முன் 'a' தேவை.", "a/an + singular countable noun"),
    ("articles", "The sparrow is the most unique bird.", "the most", "a", "The sparrow is a unique bird.", "'unique' ஏற்கனவே முழுமையானது → 'the most' நீக்கி 'a' போடவும்.", "No 'most' before unique"),
    ("articles", "Faster you run, sooner you get tired.", "Faster", "The faster", "The faster you run, the sooner you get tired.", "இரு Comparatives இணைக்கும்போது இரண்டிற்கும் முன் 'the' தேவை.", "The + comp..., the + comp..."),

    # ===== PREPOSITIONS (17) =====
    ("prepositions", "I place great confidence on you.", "on", "in", "I place great confidence in you.", "'confidence' என்ற சொல்லுக்குப் பிறகு 'in' வரும்.", "confidence in (not on)"),
    ("prepositions", "Their marriage took place on April.", "on", "in", "Their marriage took place in April.", "மாதங்களுக்கு முன் 'in' பயன்படுத்தவும்.", "in + month (on + date)"),
    ("prepositions", "She congratulated him for his success.", "for", "on", "She congratulated him on his success.", "'congratulated' பிறகு 'on' பயன்படுத்தவும்.", "congratulate on (not for)"),
    ("prepositions", "He told to me a story.", "told to", "told", "He told me a story.", "'told' பிறகு 'to' வரக் கூடாது.", "told me (drop 'to')"),
    ("prepositions", "The dog fell along the river.", "along", "into", "The dog fell into the river.", "தண்ணீருக்குள் விழுவதைக் குறிக்க 'into' பயன்படுத்தவும்.", "fell into (motion inward)"),
    ("prepositions", "We discussed about the water problem at the meeting.", "about", "(remove)", "We discussed the water problem at the meeting.", "'discussed' பிறகு 'about' வரக் கூடாது.", "discuss + topic (drop 'about')"),
    ("prepositions", "Despite of his riches, he is unhappy.", "of", "(remove)", "Despite his riches, he is unhappy.", "'Despite' பிறகு 'of' வராது ('in spite of' மட்டுமே).", "Despite (no 'of')"),
    ("prepositions", "Ramesh went to abroad.", "to", "(remove)", "Ramesh went abroad.", "'abroad' முன் 'to' வரக் கூடாது.", "went abroad (drop 'to')"),
    ("prepositions", "The exams will be conducted from 2 p.m. and 5 p.m.", "and", "to", "The exams will be conducted from 2 p.m. to 5 p.m.", "'from' உடன் 'to' வர வேண்டும் ('and' அல்ல).", "from ... to ..."),
    ("prepositions", "I have been living in this house since five years.", "since", "for", "I have been living in this house for five years.", "கால அளவுக்கு (5 years) 'for' பயன்படுத்தவும்.", "for + duration / since + point"),
    ("prepositions", "They come to school by foot.", "by", "on", "They come to school on foot.", "நடந்து வருவதைக் குறிக்க 'on foot' பயன்படுத்தவும்.", "on foot (not by foot)"),
    ("prepositions", "They go to Chennai on car.", "on", "by", "They go to Chennai by car.", "வாகனத்தில் செல்வதைக் குறிக்க 'by car' பயன்படுத்தவும்.", "by + vehicle"),
    ("prepositions", "The boss had full confidence on his manager.", "on", "in", "The boss had full confidence in his manager.", "'confidence' பிறகு 'in' வரும்.", "confidence in"),
    ("prepositions", "After the complicated surgery, the patient hoped of complete recovery.", "of", "for", "After the complicated surgery, the patient hoped for complete recovery.", "'hoped' பிறகு 'for' வரும் (PDF typo fixed).", "hope for (not of)"),
    ("prepositions", "The scheme will bring relief to children suffering with tuberculosis.", "with", "from", "The scheme will bring relief to children suffering from tuberculosis.", "நோயால் பாதிக்கப்படுவதற்கு 'suffering from' பயன்படுத்தவும்.", "suffer from + disease"),
    ("prepositions", "My friend can type so fast as I.", "so", "as", "My friend can type as fast as I.", "நேர்மறை வாக்கியத்தில் 'as ... as' பயன்படுத்தவும்.", "as ... as (positive)"),
    ("prepositions", "Three years have passed when my cousin resigned his job.", "when", "since", "Three years have passed since my cousin resigned his job.", "கடந்த நேரத்தைத் தொடர 'since' பயன்படுத்தவும்.", "have passed + since"),

    # ===== CONCORD, VERBS, TENSES & TAGS (39) =====
    ("concord", "The quality of the books are not good.", "are", "is", "The quality of the books is not good.", "முக்கிய எழுவாய் 'quality' ஒருமை → 'is'.", "quality (singular) → is"),
    ("concord", "Maths are my favourite subject.", "are", "is", "Maths is my favourite subject.", "பாடப்பெயர்கள் ('Maths') ஒருமை → 'is'.", "Subjects take singular verb"),
    ("concord", "Everyone in our class like English.", "like", "likes", "Everyone in our class likes English.", "'Everyone' ஒருமை → 'likes'.", "Everyone + singular verb"),
    ("concord", "The news are read by Meena.", "are", "is", "The news is read by Meena.", "'news' எப்போதும் ஒருமை → 'is'.", "news (singular) → is"),
    ("concord", "Neither you nor I are rich.", "are", "am", "Neither you nor I am rich.", "'nor' பிறகு அருகில் உள்ள எழுவாய் 'I' → 'am'.", "Verb agrees with nearer subject"),
    ("concord", "One of his men were caught by the police.", "were", "was", "One of his men was caught by the police.", "'One of' ஒருமை → 'was'.", "One of + plural noun + singular verb"),
    ("concord", "Neither the secretary nor the manager were available.", "were", "was", "Neither the secretary nor the manager was available.", "'manager' ஒருமை → 'was'.", "Neither...nor + singular → was"),
    ("concord", "A kind teacher always makes us to learn better.", "to learn", "learn", "A kind teacher always makes us learn better.", "'make' பிறகு 'to' இல்லாமல் bare infinitive வர வேண்டும்.", "make + obj + V1 (no 'to')"),
    ("concord", "Time and tide wait for none.", "wait", "waits", "Time and tide waits for none.", "இணைந்த கருத்து என்பதால் ஒருமை 'waits' (TN12 key).", "Compound idiom → waits"),
    ("concord", "Each of the cycles are damaged.", "are", "is", "Each of the cycles is damaged.", "'Each of' எப்போதும் ஒருமை → 'is'.", "Each of + singular verb"),
    ("concord", "Many people behaves rudely nowadays.", "behaves", "behave", "Many people behave rudely nowadays.", "'Many people' பன்மை → 'behave'.", "Plural subject → behave"),
    ("concord", "Meena as well as her friend practise hard.", "practise", "practises", "Meena as well as her friend practises hard.", "'as well as' வரும்போது முதல் எழுவாய் 'Meena' (ஒருமை) → 'practises'.", "First subject governs verb"),
    ("concord", "A lot of questions has been omitted.", "has", "have", "A lot of questions have been omitted.", "'questions' பன்மை → 'have'.", "Plural noun → have"),
    ("concord", "I am absent yesterday.", "am", "was", "I was absent yesterday.", "'yesterday' இறந்தகாலம் → 'was'.", "yesterday → past tense"),
    ("concord", "Neither his parents nor Suresh know the truth.", "know", "knows", "Neither his parents nor Suresh knows the truth.", "அருகிலுள்ள எழுவாய் 'Suresh' ஒருமை → 'knows'.", "Nearer subject 'Suresh' → knows"),
    ("concord", "The cat drink milk.", "drink", "drinks", "The cat drinks milk.", "'The cat' ஒருமை → 'drinks'.", "3rd person singular → +s"),
    ("concord", "I am working here since 2000.", "am", "have been", "I have been working here since 2000.", "'since 2000' இருப்பதால் Present Perfect Continuous தேவை.", "since/for → have been + V-ing"),
    ("concord", "One of the newly constructed houses have developed a crack.", "have", "has", "One of the newly constructed houses has developed a crack.", "'One of' ஒருமை → 'has'.", "One of + singular verb"),
    ("concord", "Radha as well as Kala are skilled in crafts.", "are", "is", "Radha as well as Kala is skilled in crafts.", "முதல் எழுவாய் 'Radha' ஒருமை → 'is'.", "as well as → first subject"),
    ("concord", "One of the chairs are broken.", "are", "is", "One of the chairs is broken.", "'One of' ஒருமை → 'is'.", "One of + singular verb"),
    ("concord", "He asked me where I am going.", "am", "was", "He asked me where I was going.", "'asked' இறந்தகாலம் என்பதால் 'was going'.", "Indirect speech past tense"),
    ("concord", "If I was a bird, I would fly.", "was", "were", "If I were a bird, I would fly.", "கற்பனை If-வாக்கியத்தில் எப்போதும் 'were' வரும்.", "Imaginary If → were"),
    ("concord", "Bread and butter are available here.", "are", "is", "Bread and butter is available here.", "ஒன்றாக உண்ணப்படும் உணவு → ஒருமை 'is'.", "Single unit pair → is"),
    ("concord", "Neither Senthil nor Sree are available.", "are", "is", "Neither Senthil nor Sree is available.", "'Sree' ஒருமை → 'is'.", "Neither...nor + singular → is"),
    ("concord", "Stephen drive as rashly as Rafi.", "drive", "drives", "Stephen drives as rashly as Rafi.", "'Stephen' ஒருமை → 'drives'.", "3rd person singular → +s"),
    ("concord", "Let's organize a trip to Goa, can we?", "can", "shall", "Let's organize a trip to Goa, shall we?", "'Let's' question tag எப்போதும் 'shall we?'.", "Let's → shall we?"),
    ("concord", "He is having a large family.", "is having", "has", "He has a large family.", "உடைமையைக் குறிக்கும்போது 'has' மட்டுமே பயன்படுத்தவும்.", "State verb 'have' → has"),
    ("concord", "Money make many things.", "make", "makes", "Money makes many things.", "'Money' ஒருமை → 'makes'.", "Uncountable 'Money' → makes"),
    ("concord", "The police has made several arrests.", "has", "have", "The police have made several arrests.", "'police' எப்போதும் பன்மை → 'have'.", "police (plural) → have"),
    ("concord", "If I were rich, I will help the poor.", "will", "would", "If I were rich, I would help the poor.", "If + were உடன் 'would' வர வேண்டும்.", "If + were → would + V1"),
    ("concord", "Either Shyam or Ram have to pay the fine.", "have", "has", "Either Shyam or Ram has to pay the fine.", "'Ram' ஒருமை → 'has'.", "Either...or + singular → has"),
    ("concord", "Abdul as well as Karim deserve praise.", "deserve", "deserves", "Abdul as well as Karim deserves praise.", "முதல் எழுவாய் 'Abdul' ஒருமை → 'deserves'.", "as well as → first subject"),
    ("concord", "Ten thousand rupees a month are an insufficient income.", "are", "is", "Ten thousand rupees a month is an insufficient income.", "மொத்தத் தொகை ஒருமையாகக் கருதப்படும் → 'is'.", "Amount as single unit → is"),
    ("concord", "Many a student were awarded at the function.", "were", "was", "Many a student was awarded at the function.", "'Many a' எப்போதும் ஒருமை → 'was'.", "Many a + singular verb"),
    ("concord", "Neither Veena nor her sisters has been informed.", "has", "have", "Neither Veena nor her sisters have been informed.", "அருகிலுள்ள எழுவாய் 'sisters' பன்மை → 'have'.", "Nearer subject 'sisters' → have"),
    ("concord", "Mithra as well as her daughters enjoy singing.", "enjoy", "enjoys", "Mithra as well as her daughters enjoys singing.", "முதல் எழுவாய் 'Mithra' ஒருமை → 'enjoys'.", "as well as → first subject"),
    ("concord", "You, who is my friend, should help me.", "is", "are", "You, who are my friend, should help me.", "'who' 'You'-வைக் குறிப்பதால் 'are' வர வேண்டும்.", "You, who are..."),
    ("concord", "My scissors is missing.", "is", "are", "My scissors are missing.", "'scissors' எப்போதும் பன்மை → 'are'.", "scissors (plural) → are"),
    ("concord", "A variety of pleasing objects charm the eye.", "charm", "charms", "A variety of pleasing objects charms the eye.", "'A variety of' ஒருமை → 'charms'.", "A variety of → singular verb"),
    ("concord", "Sixty miles are a long distance.", "are", "is", "Sixty miles is a long distance.", "மொத்தத் தூரம் ஒருமை → 'is'.", "Distance as single unit → is"),
    ("concord", "She wants to continuing her studies abroad.", "continuing", "continue", "She wants to continue her studies abroad.", "'to' பிறகு எப்போதும் V1 வர வேண்டும்.", "to + V1"),
    ("concord", "She made me to cry.", "to cry", "cry", "She made me cry.", "'made' பிறகு 'to' நீக்க வேண்டும்.", "make + obj + V1"),
    ("concord", "My company has delayed to give a pay rise.", "to give", "giving", "My company has delayed giving a pay rise.", "'delayed' பிறகு V-ing (gerund) வர வேண்டும்.", "delay + V-ing"),
    ("concord", "It was a shame breaking up.", "breaking", "to break", "It was a shame to break up.", "'It was a shame' பிறகு 'to + V1' பயன்படுத்தவும்.", "It is a shame + to V1"),
    ("concord", "It will be a waste throwing the food away.", "throwing", "to throw", "It will be a waste to throw the food away.", "'It will be a waste' பிறகு 'to + V1' பயன்படுத்தவும்.", "It is a waste + to V1"),
    ("concord", "There's someone to talk on the phone, but they cannot hear me.", "to talk", "talking", "There's someone talking on the phone, but they cannot hear me.", "தற்போது நடக்கும் செயல் → 'talking'.", "someone + V-ing"),
    ("concord", "My friends and I were sitting in a cafe and to talk.", "to talk", "talking", "My friends and I were sitting in a cafe and talking.", "'sitting and talking' இணைச் சொற்கள் ஒரே வடிவம்.", "Parallel: sitting and talking"),
    ("concord", "To carry a heavy pile of books, she tripped and fell.", "To carry", "Carrying", "Carrying a heavy pile of books, she tripped and fell.", "நடந்த செயலின் காரணமாக → 'Carrying'.", "Participle: Carrying..."),
    ("concord", "The students along with their teacher has gone to the museum.", "has", "have", "The students along with their teacher have gone to the museum.", "'along with' வரும்போது முதல் எழுவாய் 'The students' (பன்மை) → 'have'.", "First subject 'students' → have"),

    # ===== DEGREES, ADJECTIVES & ADVERBS (18) =====
    ("degrees", "My sister is elder than me.", "than", "to", "My sister is elder to me.", "'elder' பிறகு எப்போதும் 'to' வர வேண்டும்.", "elder to (not than)"),
    ("degrees", "I prefer an English movie than a Hindi movie.", "than", "to", "I prefer an English movie to a Hindi movie.", "'prefer' பிறகு எப்போதும் 'to' வர வேண்டும்.", "prefer ... to ..."),
    ("degrees", "Ravi prefers novels than short stories.", "than", "to", "Ravi prefers novels to short stories.", "'prefer' பிறகு 'to' வரும்.", "prefer ... to ..."),
    ("degrees", "I prefer mangoes than grapes.", "than", "to", "I prefer mangoes to grapes.", "'prefer' பிறகு 'to' வரும்.", "prefer ... to ..."),
    ("degrees", "The deer runs fastly.", "fastly", "fast", "The deer runs fast.", "'fastly' என்ற சொல் இல்லை; 'fast' மட்டுமே சரி.", "fast (never 'fastly')"),
    ("degrees", "Arun is senior than Varun.", "than", "to", "Arun is senior to Varun.", "'senior / junior' பிறகு 'to' வர வேண்டும்.", "senior / junior to"),
    ("degrees", "She prefers reading than swimming.", "than", "to", "She prefers reading to swimming.", "'prefer' பிறகு 'to' வரும்.", "prefer ... to ..."),
    ("degrees", "Apples are not sweet as mangoes.", "sweet", "so sweet", "Apples are not so sweet as mangoes.", "எதிர்மறை வாக்கியத்தில் 'not so ... as' பயன்படுத்தவும்.", "not so ... as"),
    ("degrees", "I cannot drive as fast as Rahul.", "as fast", "so fast", "I cannot drive so fast as Rahul.", "எதிர்மறை ஒப்பீட்டில் 'so ... as' பயன்படுத்தவும்.", "negative → so ... as"),
    ("degrees", "My dress is old than yours.", "old", "older", "My dress is older than yours.", "'than' முன் comparative 'older' தேவை.", "comparative + than"),
    ("degrees", "No other road is more narrow as this one.", "more narrow", "so narrow", "No other road is so narrow as this one.", "'No other ... so/as narrow as' (positive degree).", "No other ... so + pos + as"),
    ("degrees", "I prefer milk than tea.", "than", "to", "I prefer milk to tea.", "'prefer' பிறகு 'to' வரும்.", "prefer ... to ..."),
    ("degrees", "Oxygen is more heavier than Hydrogen.", "more heavier", "heavier", "Oxygen is heavier than Hydrogen.", "இரட்டை comparative ('more heavier') கூடாது.", "No double comparative"),
    ("degrees", "Very few indoor games are more interesting as Chess.", "more interesting", "as interesting", "Very few indoor games are as interesting as Chess.", "'Very few ... as + positive + as' அமைப்பு.", "Very few ... as + pos + as"),
    ("degrees", "Henry is the most strongest of all the players.", "most strongest", "strongest", "Henry is the strongest of all the players.", "இரட்டை superlative ('most strongest') கூடாது.", "No double superlative"),
    ("degrees", "Diamond is more precious than any gem.", "any", "any other", "Diamond is more precious than any other gem.", "மற்ற கற்களுடன் ஒப்பிட 'any other' தேவை.", "than any other + singular"),
    ("degrees", "Mr. Sridhar is wiser than all men in our family.", "wiser than all", "the wisest of all", "Mr. Sridhar is the wisest of all men in our family.", "குடும்பத்தினர் அனைவருடனும் ஒப்பிட superlative 'the wisest'.", "Superlative with 'of all'"),
    ("degrees", "The Biology lab is spacious than the Chemistry lab.", "spacious", "more spacious", "The Biology lab is more spacious than the Chemistry lab.", "நீண்ட adjective-க்கு 'more + adj + than'.", "more + spacious + than"),
    ("degrees", "This is one of the busier streets in our town.", "busier", "busiest", "This is one of the busiest streets in our town.", "'one of the' பிறகு superlative 'busiest' வர வேண்டும்.", "one of the + superlative"),
    ("degrees", "Beema is stronger among the five Pandava brothers.", "stronger", "the strongest", "Beema is the strongest among the five Pandava brothers.", "2-க்கும் மேற்பட்டவர்களில் superlative 'the strongest'.", "3+ items → the strongest"),
    ("degrees", "An ounce is lesser than a gallon.", "lesser", "less", "An ounce is less than a gallon.", "'less than' மட்டுமே சரி.", "less than (not lesser)"),
    ("degrees", "Let me introduce my oldest daughter to you all.", "oldest", "eldest", "Let me introduce my eldest daughter to you all.", "குடும்ப உறவுகளுக்கு 'eldest' பயன்படுத்தவும்.", "family → elder / eldest"),
    ("degrees", "Of the two sisters, Helen is the prettiest.", "prettiest", "prettier", "Of the two sisters, Helen is the prettier.", "இருவரை மட்டும் ஒப்பிட comparative 'prettier'.", "2 items → prettier"),
    ("degrees", "This is the most least mark I have ever scored.", "most least", "least", "This is the least mark I have ever scored.", "இரட்டை superlative ('most least') கூடாது.", "Drop 'most' before least"),
    ("degrees", "Your neighbours are not so wicked like you think.", "like", "as", "Your neighbours are not so wicked as you think.", "'not so ... as' (like அல்ல).", "not so ... as"),

    # ===== SINGULAR / PLURAL & NOUNS (16) =====
    ("plurals", "He gave me a lot of advices.", "advices", "advice", "He gave me a lot of advice.", "'advice' எப்போதும் ஒருமை (s சேர்க்கக் கூடாது).", "advice (no plural -s)"),
    ("plurals", "One of the thief was caught by the police.", "thief", "thieves", "One of the thieves was caught by the police.", "'One of the' பிறகு பன்மை 'thieves'.", "One of the + plural noun"),
    ("plurals", "We sell wooden furnitures.", "furnitures", "furniture", "We sell wooden furniture.", "'furniture' எப்போதும் ஒருமை.", "furniture (no plural -s)"),
    ("plurals", "One of these cycle is defective.", "cycle", "cycles", "One of these cycles is defective.", "'One of these' பிறகு பன்மை 'cycles'.", "One of + plural noun"),
    ("plurals", "One of his painting was selected for the show.", "painting", "paintings", "One of his paintings was selected for the show.", "'One of his' பிறகு பன்மை 'paintings'.", "One of + plural noun"),
    ("plurals", "Chennai is one of the hottest city in Tamil Nadu.", "city", "cities", "Chennai is one of the hottest cities in Tamil Nadu.", "'one of the' பிறகு பன்மை 'cities'.", "one of the + plural noun"),
    ("plurals", "He has gray hairs.", "hairs", "hair", "He has gray hair.", "தலைமுடி பொதுவாக ஒருமை 'hair'.", "hair (uncountable)"),
    ("plurals", "He is one of the cleverest student in the class.", "student", "students", "He is one of the cleverest students in the class.", "'one of the' பிறகு பன்மை 'students'.", "one of the + plural noun"),
    ("plurals", "I have two sister-in-laws.", "sister-in-laws", "sisters-in-law", "I have two sisters-in-law.", "கூட்டுப் பெயரின் முக்கியச் சொல்லில் 's' சேர்க்கவும்.", "sisters-in-law"),
    ("plurals", "The sceneries was enchanting.", "sceneries", "scenery", "The scenery was enchanting.", "'scenery' எப்போதும் ஒருமை.", "scenery (no plural -s)"),
    ("plurals", "One of the boy is tall.", "boy", "boys", "One of the boys is tall.", "'One of the' பிறகு பன்மை 'boys'.", "One of the + plural noun"),
    ("plurals", "All his advices fell on deaf ears.", "advices", "advice", "All his advice fell on deaf ears.", "'advice' எப்போதும் ஒருமை.", "advice (no plural -s)"),
    ("plurals", "One of the child is weak.", "child", "children", "One of the children is weak.", "'One of the' பிறகு பன்மை 'children'.", "One of the + plural noun"),
    ("plurals", "He gave me a lot of advise.", "advise", "advice", "He gave me a lot of advice.", "'advise' வினைச்சொல்; பெயர்ச்சொல் 'advice'.", "noun = advice, verb = advise"),
    ("plurals", "I have two brother-in-laws.", "brother-in-laws", "brothers-in-law", "I have two brothers-in-law.", "முக்கியச் சொல்லான 'brother'-இல் 's' சேர்க்கவும்.", "brothers-in-law"),
    ("plurals", "One of the girl sang well.", "girl", "girls", "One of the girls sang well.", "'One of the' பிறகு பன்மை 'girls'.", "One of the + plural noun"),
    ("plurals", "Mississippi is one of the longest river in the world.", "river", "rivers", "Mississippi is one of the longest rivers in the world.", "'one of the' பிறகு பன்மை 'rivers'.", "one of the + plural noun"),
    ("plurals", "Suba is the tallest girls in the class.", "girls", "girl", "Suba is the tallest girl in the class.", "'Suba' ஒருவரே → ஒருமை 'girl'.", "Single person → girl"),
    ("plurals", "I had my evening meals in a restaurant.", "meals", "meal", "I had my evening meal in a restaurant.", "ஒருவேளை உணவு → ஒருமை 'meal'.", "evening meal (singular)"),
    ("plurals", "My grandfather is well-known for his nobel deeds.", "nobel", "noble", "My grandfather is well-known for his noble deeds.", "'noble' = சிறந்த ('Nobel' = பரிசு பெயர்).", "noble (virtuous)"),
    ("plurals", "He was able to launch his dream carrier.", "carrier", "career", "He was able to launch his dream career.", "'career' = தொழில் ('carrier' = சுமப்பது).", "career (profession)"),

    # ===== CONJUNCTIONS & STRUCTURE (11) =====
    ("conjunctions", "He is poor and he is happy.", "and", "but", "He is poor, but he is happy.", "முரண்பாட்டைக் கூற 'but' பயன்படுத்தவும்.", "Contrast → but"),
    ("conjunctions", "Though he is rich, but he is unhappy.", "but", "(remove)", "Though he is rich, he is unhappy.", "'Though' வந்தால் 'but' வரக் கூடாது.", "Though ... (no 'but')"),
    ("conjunctions", "As the child fell down, so it started crying.", "so", "(remove)", "As the child fell down, it started crying.", "'As' வந்தால் 'so' வரக் கூடாது.", "As ... (no 'so')"),
    ("conjunctions", "Looking through the window and he saw the stranger.", "and", "(remove)", "Looking through the window, he saw the stranger.", "Participle தொடருக்குப் பிறகு 'and' தேவையில்லை.", "V-ing..., S + V2 (drop 'and')"),
    ("conjunctions", "Neither Ramya is a singer nor a dancer.", "Neither Ramya is", "Ramya is neither", "Ramya is neither a singer nor a dancer.", "இரு இணையான சொற்களுக்கு முன் 'neither / nor' வைக்கவும்.", "neither + A + nor + B"),
    ("conjunctions", "Scarcely had the workers stepped out than the building collapsed.", "than", "when", "Scarcely had the workers stepped out when the building collapsed.", "'Scarcely / Hardly' உடன் 'when' வர வேண்டும்.", "Scarcely ... when"),
    ("conjunctions", "No sooner did the power resume when the children screamed.", "when", "than", "No sooner did the power resume than the children screamed.", "'No sooner' உடன் 'than' வர வேண்டும்.", "No sooner ... than"),
    ("conjunctions", "Sita had no other assignment but collecting the data.", "but", "than", "Sita had no other assignment than collecting the data.", "'no other' உடன் 'than' வர வேண்டும் (PDF typo fixed).", "no other ... than"),
    ("conjunctions", "Rekha cooks like her mother does.", "like", "as", "Rekha cooks as her mother does.", "வாக்கியம் ('her mother does') வரும்போது 'as' பயன்படுத்தவும்.", "Clause → as (not like)"),
    ("conjunctions", "Professor Usha is not only a writer but an orator.", "but", "but also", "Professor Usha is not only a writer but also an orator.", "'not only' உடன் 'but also' வர வேண்டும்.", "not only ... but also"),
    ("conjunctions", "The girl both won an award and a scholarship.", "both won", "won both", "The girl won both an award and a scholarship.", "இரு பெயர்ச்சொற்களுக்கு முன் 'both ... and' வைக்கவும்.", "won both A and B"),

    # ===== BONUS: IDENTIFY THE FIELD (PDF P49, Q.47a) (5) =====
    ("field", "The flight was cancelled owing to fog.", "fog", "weather", "Weather", "பனிமூட்டம் (fog) காரணமாக விமானம் ரத்து → வானிலை (Weather).", "Clue: fog → Weather"),
    ("field", "Cloning has proved that it is possible to replicate human beings.", "Cloning", "science", "Science", "குளோனிங் (Cloning) என்பது அறிவியல் (Science) துறை.", "Clue: Cloning → Science"),
    ("field", "An Indian is invited to referee the French Open.", "referee", "sports", "Sports", "நடுவர், பிரெஞ்சு ஓபன் → விளையாட்டு (Sports).", "Clue: referee / French Open → Sports"),
    ("field", "High oil prices have a negative impact on economic growth.", "economic", "commerce", "Commerce", "எண்ணெய் விலை, பொருளாதார வளர்ச்சி → வணிகம் (Commerce).", "Clue: oil prices / economic → Commerce"),
    ("field", "The committee discussed the ideal teacher training curriculum.", "curriculum", "education", "Education", "ஆசிரியர் பயிற்சிப் பாடத்திட்டம் → கல்வி (Education).", "Clue: teacher / curriculum → Education"),
]

FIELD_OPTIONS = ["Weather", "Science", "Sports", "Commerce", "Education"]

WRONG_RIGHT_DISTRACTORS = {
    "a": ["an", "the", "some", "a"],
    "an": ["a", "the", "no article", "an"],
    "the": ["a", "an", "no article", "the"],
    "in": ["on", "at", "into", "in"],
    "on": ["in", "at", "for", "on"],
    "to": ["than", "for", "with", "to"],
    "into": ["in", "along", "upon", "into"],
    "for": ["since", "from", "with", "for"],
    "from": ["with", "by", "of", "from"],
    "by": ["on", "with", "in", "by"],
    "is": ["are", "was", "were", "is"],
    "are": ["is", "was", "am", "are"],
    "am": ["is", "are", "was", "am"],
    "was": ["were", "is", "has", "was"],
    "were": ["was", "are", "had", "were"],
    "has": ["have", "had", "is", "has"],
    "have": ["has", "had", "are", "have"],
    "but": ["and", "so", "yet", "but"],
    "as": ["like", "than", "so", "as"],
    "when": ["than", "while", "since", "when"],
    "than": ["when", "to", "but", "than"],
    "since": ["for", "when", "from", "since"],
}


def build_options(category: str, wrong: str, right: str, slug: str) -> list[str]:
    rng = random.Random(f"spot-{slug}")
    if category == "field":
        others = [o for o in FIELD_OPTIONS if o.lower() != right.lower()]
        picks = rng.sample(others, k=3)
        opts = [right] + picks
        rng.shuffle(opts)
        return opts

    low = right.lower().strip()
    candidates: list[str] = []
    if low in WRONG_RIGHT_DISTRACTORS:
        candidates.extend(WRONG_RIGHT_DISTRACTORS[low])
    # Always include wrong_word as a tempting distractor unless removed
    if wrong and wrong != right and wrong.lower() != "(remove)":
        candidates.insert(0, wrong)
    # Generic safe fallbacks
    fallbacks = ["is", "are", "the", "to", "in", "of", "has", "have", "and", "but", "for", "more"]
    for fb in fallbacks:
        if fb not in candidates:
            candidates.append(fb)

    chosen: list[str] = []
    seen = {right.lower()}
    for c in candidates:
        if c.lower() not in seen:
            chosen.append(c)
            seen.add(c.lower())
        if len(chosen) == 3:
            break
    opts = [right] + chosen
    rng.shuffle(opts)
    return opts


def build_records() -> list[dict]:
    records: list[dict] = []
    counters: dict[str, int] = {}

    for idx, (cat, inc, wrong, right, corr, exp_ta, rule_tip) in enumerate(SPOT_ERROR_DATA):
        counters[cat] = counters.get(cat, 0) + 1
        slug = f"spot-{cat}-{counters[cat]:03d}"
        options = build_options(cat, wrong, right, slug)

        records.append(
            {
                "slug": slug,
                "category": cat,
                "order_index": idx + 1,
                "incorrect_sentence": inc,
                "wrong_word": wrong,
                "right_word": right,
                "corrected_sentence": corr,
                "explanation_ta": exp_ta,
                "rule_tip": rule_tip,
                "options": options,
                "status": "published",
            }
        )

    return records


def seed() -> None:
    records = build_records()
    db = SessionLocal()
    try:
        existing = {row.slug: row for row in db.scalars(select(SpotErrorItem)).all()}
        created = 0
        updated = 0
        for rec in records:
            if rec["slug"] in existing:
                row = existing[rec["slug"]]
                for k, v in rec.items():
                    setattr(row, k, v)
                updated += 1
            else:
                db.add(SpotErrorItem(**rec))
                created += 1
        db.commit()
        print(f"Seeded spot_error_items: total={len(records)}, created={created}, updated={updated}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
