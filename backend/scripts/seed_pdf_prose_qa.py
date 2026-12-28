"""Seed Prose 2-Mark Q&A (Q.34-36, PDF pages 27-35) — Units 1 to 6 (94 items).

Includes simple Tamil explanations, 2-4 highlighted exam keywords per answer,
and deterministic 4-option MCQs for Quick Quiz.

Run from backend/: ../.venv/Scripts/python.exe scripts/seed_pdf_prose_qa.py
"""

import random
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.models.exam import ProseQaItem  # noqa: E402

UNITS = {
    1: ("Two Gentlemen of Verona", "A. J. Cronin"),
    2: ("A Nice Cup of Tea", "George Orwell"),
    3: ("In Celebration of Being Alive", "Dr. Christiaan Barnard"),
    4: ("The Summit", "Edmund Hillary"),
    5: ("The Chair", "Ki. Rajanarayanan"),
    6: ("On the Rule of the Road", "A. G. Gardiner"),
}

# Tuple: (unit_number, question, answer, answer_ta, keywords)
PROSE_QA_DATA: list[tuple[int, str, str, str, list[str]]] = [
    # ===== UNIT 1: Two Gentlemen of Verona (16) =====
    (
        1,
        "Who did the narrator meet at the outskirts of Verona?",
        "The narrator met the brothers Nicola and Jacopo at the outskirts of Verona.",
        "வெரோனா நகரின் புறநகரில் ஆசிரியர் நிக்கோலா மற்றும் ஜாக்கோபோ என்ற சகோதரர்களைச் சந்தித்தார்.",
        ["brothers", "Nicola", "Jacopo", "Verona"],
    ),
    (
        1,
        "Why did the driver not approve of the narrator buying fruits from the boys?",
        "The driver did not approve of the narrator buying fruits from the boys because of their shabby appearance.",
        "சிறுவர்களின் பழைய, அழுக்கான தோற்றத்தைப் பார்த்து ஓட்டுநர் பழங்கள் வாங்குவதை விரும்பவில்லை.",
        ["shabby appearance", "buying fruits", "driver"],
    ),
    (
        1,
        "The boys did not spend much on clothes. Why?",
        "The boys were in need of money for the treatment of their sister.",
        "தங்கள் சகோதரியின் சிகிச்சைக்குப் பணம் தேவைப்பட்டதால் அவர்கள் துணிகளுக்கு அதிகம் செலவிடவில்லை.",
        ["money", "treatment", "sister"],
    ),
    (
        1,
        "Were the boys saving money to go to the States? How do you know?",
        "No. The boys were committed to saving the life of their sister, so they were not saving money to go to the States.",
        "இல்லை. அவர்கள் தங்கள் சகோதரியின் உயிரைக் காப்பாற்றப் பணம் சேமித்தார்கள்; அமெரிக்கா செல்ல அல்ல.",
        ["saving the life", "sister", "not saving money"],
    ),
    (
        1,
        "Why did the author avoid going to Lucia's room?",
        "The author did not like to disturb the happy family party.",
        "சந்தோஷமான அந்தக் குடும்பச் சந்திப்பைத் தொந்தரவு செய்ய ஆசிரியர் விரும்பவில்லை.",
        ["disturb", "happy family party"],
    ),
    (
        1,
        "What was Lucia suffering from?",
        "Lucia was suffering from tuberculosis of the spine.",
        "லூசியா முதுகெலும்பு காசநோயால் (tuberculosis of the spine) பாதிக்கப்பட்டிருந்தார்.",
        ["tuberculosis", "spine"],
    ),
    (
        1,
        "What made the boys join the resistance movement against the Germans?",
        "The Germans killed the boys' father and made them homeless. This made the boys join the resistance movement.",
        "ஜெர்மானியர்கள் சிறுவர்களின் தந்தையைக் கொன்று வீடற்றவர்களாக ஆக்கியதால் அவர்கள் எதிர்ப்பு இயக்கத்தில் சேர்ந்தனர்.",
        ["Germans killed", "father", "homeless", "resistance movement"],
    ),
    (
        1,
        "What made the boys work so hard?",
        "Their desire to save the life of their sister made the boys work so hard.",
        "தங்கள் சகோதரியின் உயிரைக் காப்பாற்ற வேண்டும் என்ற ஆசையே அவர்களைக் கடினமாக உழைக்க வைத்தது.",
        ["desire", "save the life", "sister"],
    ),
    (
        1,
        "Why didn't the boys disclose their problem to the author?",
        "The boys didn't disclose their problem as they did not like to gain sympathy.",
        "மற்றவர்களிடம் இரக்கம் (sympathy) பெற விரும்பாததால் அவர்கள் தங்கள் பிரச்சனையைக் கூறவில்லை.",
        ["disclose", "gain sympathy"],
    ),
    (
        1,
        "Describe the appearance of Nicola and Jacopo.",
        "Nicola wore a worn-out jersey and cut-off khaki pants. Jacopo wore a shortened army tunic. They had brown skin, tangled hair and dark earnest eyes.",
        "நிக்கோலா பழைய ஜெர்சியும் வெட்டிய காக்கி பேண்ட்டும், ஜாக்கோபோ குட்டையான ராணுவச் சட்டையும் அணிந்திருந்தனர். பழுப்பு நிறத் தோல், கலைந்த முடி, ஆழமான கண்கள் கொண்டிருந்தனர்.",
        ["worn-out jersey", "army tunic", "tangled hair", "earnest eyes"],
    ),
    (
        1,
        "What were the various jobs undertaken by the little boys?",
        "The little boys sold fruits, shined shoes, hawked newspapers and even worked as tourist guides.",
        "அவர்கள் பழம் விற்றனர், ஷூ பாலிஷ் செய்தனர், செய்தித்தாள் விற்றனர், சுற்றுலா வழிகாட்டிகளாகவும் வேலை செய்தனர்.",
        ["sold fruits", "shined shoes", "hawked newspapers", "tourist guides"],
    ),
    (
        1,
        "How did the narrator help the boys on Sundays?",
        "The narrator gave the boys a lift in his car on Sundays to a nearby village, Poleta, 30 km from Verona.",
        "ஞாயிற்றுக்கிழமைகளில் 30 கி.மீ தூரத்தில் உள்ள பொலேட்டா கிராமத்திற்கு ஆசிரியர் தனது காரில் அவர்களை அழைத்துச் சென்றார்.",
        ["lift in his car", "Sundays", "Poleta", "30 km"],
    ),
    (
        1,
        "Who took the author to the cubicle?",
        "A nurse at the hospital took the narrator to the cubicle.",
        "மருத்துவமனையில் இருந்த ஒரு செவிலியர் (nurse) ஆசிரியரை அந்த அறைக்கு அழைத்துச் சென்றார்.",
        ["nurse", "hospital", "cubicle"],
    ),
    (
        1,
        "Describe the girl with whom the boys were talking in the cubicle.",
        "The girl was about twenty years old. She was propped up on pillows, wearing a pretty lace jacket. Her eyes were soft and tender.",
        "அந்தப் பெண்ணுக்குச் சுமார் 20 வயது. தலையணையில் சாய்ந்து, அழகிய லேஸ் ஜாக்கெட் அணிந்து, மென்மையான கண்களுடன் இருந்தாள்.",
        ["twenty years", "pillows", "lace jacket", "soft and tender"],
    ),
    (
        1,
        "Recount the untold sufferings undergone by the siblings after they were rendered homeless.",
        "The boys' father, a widower, died in a war. A bomb destroyed their home. They suffered from starvation and cold winter, and lived amidst the rubble in a shelter built by themselves.",
        "அவர்களின் தந்தை போரில் இறந்தார்; குண்டுவெடிப்பில் வீடு இடிந்தது. பசியிலும் குளிரிலும் வாடி இடிபாடுகளுக்கு நடுவே தாங்களே கட்டிய குடிசையில் வாழ்ந்தனர்.",
        ["died in a war", "bomb destroyed", "starvation", "rubble"],
    ),
    (
        1,
        "The narrator did not utter a word and preferred to keep the secret to himself. Why?",
        "The narrator observed that the brothers preferred to keep their problem a secret. He appreciated their devotion, so he too kept everything a secret.",
        "சகோதரர்கள் தங்கள் ரகசியத்தைக் காக்க விரும்பினர். அவர்களின் அர்ப்பணிப்பைப் பாராட்டி ஆசிரியரும் எதுவும் பேசாமல் ரகசியமாக வைத்தார்.",
        ["secret", "appreciated", "devotion"],
    ),
    # ===== UNIT 2: A Nice Cup of Tea (18) =====
    (
        2,
        "What seems curious to the author?",
        "That the preparation of tea is not mentioned in cookery books seems curious to the author.",
        "சமையல் புத்தகங்களில் டீ தயாரிக்கும் முறை பற்றி இல்லாதது ஆசிரியருக்கு விசித்திரமாகத் தோன்றுகிறது.",
        ["preparation of tea", "cookery books", "curious"],
    ),
    (
        2,
        "Why does the author say that it is important to include a tea recipe in cookery books?",
        "Tea is one of the mainstays of civilization, and the best manner of making tea is a subject of dispute all over the world. So it is important to include a tea recipe in cookery books.",
        "டீ நாகரிகத்தின் முக்கிய அங்கம். டீ தயாரிக்கும் சிறந்த முறை பற்றி உலகம் முழுவதும் கருத்து வேறுபாடு உள்ளதால் சமையல் புத்தகத்தில் சேர்க்க வேண்டும் என்கிறார்.",
        ["mainstays of civilization", "subject of dispute", "tea recipe"],
    ),
    (
        2,
        "Mention the countries in which tea is a part of civilization.",
        "In countries like India, Europe, Australia and New Zealand, tea is a part of their civilization.",
        "இந்தியா, ஐரோப்பா, ஆஸ்திரேலியா மற்றும் நியூசிலாந்து போன்ற நாடுகளில் டீ நாகரிகத்தின் ஒரு பகுதியாகும்.",
        ["India", "Europe", "Australia", "New Zealand"],
    ),
    (
        2,
        "Which tea does the author prefer — China tea or Indian tea?",
        "The author prefers Indian tea to China tea.",
        "ஆசிரியர் சீன டீயை விட இந்திய டீயையே விரும்புகிறார்.",
        ["Indian tea", "China tea"],
    ),
    (
        2,
        "According to the author, what does the phrase 'a nice cup of tea' refer to?",
        "According to the author, 'a nice cup of tea' refers to Indian tea.",
        "ஆசிரியரின் கூற்றுப்படி 'a nice cup of tea' என்பது இந்திய டீயைக் குறிக்கிறது.",
        ["Indian tea"],
    ),
    (
        2,
        "What is the second golden rule in the preparation of tea?",
        "The second rule is that tea should be made in a teapot in small quantities, not in an urn or a cauldron.",
        "இரண்டாவது விதி: டீயை பெரிய பாத்திரம் (urn/cauldron) அல்லாமல் டீபாட்டில் சிறிய அளவில் தயாரிக்க வேண்டும்.",
        ["teapot", "small quantities", "urn", "cauldron"],
    ),
    (
        2,
        "How does army tea taste?",
        "Army tea made in a cauldron tastes of grease and whitewash.",
        "பெரிய அண்டாவில் (cauldron) தயாரிக்கப்படும் ராணுவ டீ கிரீஸ் மற்றும் சுண்ணாம்பு சுவை போல் இருக்கும்.",
        ["cauldron", "grease", "whitewash"],
    ),
    (
        2,
        "Do tea lovers generally like strong tea or weak tea?",
        "Tea lovers generally like strong tea.",
        "டீ பிரியர்கள் பொதுவாகக் கடுமையான (strong) டீயையே விரும்புகிறார்கள்.",
        ["strong tea"],
    ),
    (
        2,
        "Why should tea be directly added to the pot?",
        "The dangling baskets under the spout to catch stray leaves are harmful. So tea should be directly added to the pot.",
        "வடிகட்டும் கூடைகள் (dangling baskets) டீயின் சுவையைப் பாதிக்கும் என்பதால் டீத்தூளை நேரடியாக டீபாட்டில் போட வேண்டும்.",
        ["dangling baskets", "harmful", "directly added"],
    ),
    (
        2,
        "Why does the author prefer a cylindrical cup to a flat cup?",
        "In a flat cup, tea is half cold before one starts to drink. So the author recommends a cylindrical cup.",
        "தட்டையான கோப்பையில் குடிக்கத் தொடங்கும் முன்பே டீ ஆறிவிடும். அதனால் உருளை (cylindrical) கோப்பையைப் பரிந்துரைக்கிறார்.",
        ["flat cup", "half cold", "cylindrical cup"],
    ),
    (
        2,
        "What should be poured into a cup first — tea or milk?",
        "Only the tea should be poured into the cup first.",
        "கோப்பையில் முதலில் டீயை மட்டுமே ஊற்ற வேண்டும்.",
        ["tea", "first"],
    ),
    (
        2,
        "Why does the author advise removing cream from the milk?",
        "The author advises removing the cream because it gives tea a sickly taste.",
        "பாலின் ஆடை (cream) டீக்குத் திகட்டும் சுவையைக் கொடுக்கும் என்பதால் அதை நீக்க வேண்டும் என்கிறார்.",
        ["cream", "sickly taste"],
    ),
    (
        2,
        "Does the author like drinking tea with sugar? Give reasons.",
        "No. The author does not like drinking tea with sugar because sugar destroys the flavour of tea.",
        "இல்லை. சர்க்கரை டீயின் இயற்கைச் சுவையை அழித்துவிடும் என்பதால் ஆசிரியர் சர்க்கரையுடன் டீ குடிக்க மாட்டார்.",
        ["sugar destroys", "flavour of tea"],
    ),
    (
        2,
        "Why does the author refer to himself as being in 'a minority'?",
        "The author refers to himself as being in a minority because a majority of people drink tea with sugar, while he does not.",
        "பெரும்பாலானோர் சர்க்கரை போட்டு டீ குடிக்கிறார்கள்; இவர் சர்க்கரை இல்லாமல் குடிப்பதால் தன்னைச் சிறுபான்மையினர் என்கிறார்.",
        ["majority", "with sugar", "minority"],
    ),
    (
        2,
        "Whom does the author call 'misguided people'? What is his advice to them?",
        "People who drink tea for stimulation and add sugar to take the taste away are called 'misguided people'. He advises them to drink tea without sugar.",
        "உற்சாகத்திற்காக டீ குடித்துவிட்டு, சுவைக்காகச் சர்க்கரை சேர்ப்பவர்களை வழிதவறியவர்கள் என்கிறார். சர்க்கரை இல்லாமல் குடிக்க அறிவுறுத்துகிறார்.",
        ["stimulation", "misguided people", "without sugar"],
    ),
    (
        2,
        "What are the author's views on China tea?",
        "According to the author, China tea is economical and can be drunk without milk, but there is not much stimulation in it.",
        "சீன டீ சிக்கனமானது, பால் இல்லாமல் குடிக்கலாம்; ஆனால் அதில் அதிக உற்சாகம் (stimulation) இல்லை என்கிறார்.",
        ["economical", "without milk", "stimulation"],
    ),
    (
        2,
        "How does adding sugar affect the taste of tea?",
        "Adding sugar destroys the flavour of tea. It is Russian style. It would be reasonable to add salt and pepper instead of sugar.",
        "சர்க்கரை டீயின் சுவையை அழிக்கிறது. அது ரஷ்ய முறை. சர்க்கரைக்குப் பதிலாக உப்பும் மிளகும் போட்டால் கூட பரவாயில்லை என்கிறார்.",
        ["destroys the flavour", "Russian style", "salt and pepper"],
    ),
    (
        2,
        "Elucidate the author's idea about teapots.",
        "Tea should be made in small quantities in a teapot. Urn tea is tasteless and cauldron tea tastes of grease and whitewash. Silver teapots are inferior, enamel pots are the worst, earthenware pots are the best, and pewter pots are not so bad.",
        "மண்பாண்ட (earthenware) டீபாட் மிகச் சிறந்தது. எனாமல் மோசமானது, வெள்ளி தரத்தில் குறைந்தது. பியூட்டர் (pewter) ஓரளவு பரவாயில்லை.",
        ["earthenware", "best", "enamel", "worst", "silver"],
    ),
    # ===== UNIT 3: In Celebration of Being Alive (21) =====
    (
        3,
        "What thoughts troubled Dr. Barnard as he neared the end of his career as a heart surgeon?",
        "The thought of why people should suffer troubled Dr. Barnard.",
        "மக்கள் ஏன் துன்பப்பட வேண்டும் என்ற எண்ணம் டாக்டர் பர்னார்டை வாட்டியது.",
        ["why people should suffer", "troubled"],
    ),
    (
        3,
        "What were Dr. Barnard's feelings when he was hospitalized after the accident?",
        "Dr. Barnard wondered why he and his wife had to suffer.",
        "தானும் தன் மனைவியும் ஏன் துன்பப்பட வேண்டும் என்று டாக்டர் பர்னார்ட் வேதனையுடன் நினைத்தார்.",
        ["wife", "suffer", "hospitalized"],
    ),
    (
        3,
        "When and where did the accident occur?",
        "The accident occurred while Dr. Barnard and his wife were crossing the street.",
        "டாக்டர் பர்னார்டும் அவரது மனைவியும் சாலையைக் கடக்கும்போது விபத்து நடந்தது.",
        ["crossing the street", "accident"],
    ),
    (
        3,
        "How did the hospitalization of Dr. Barnard and his wife affect their routine?",
        "Dr. Barnard could not attend to his patients and his wife could not take care of their young baby.",
        "டாக்டர் பர்னார்டால் நோயாளிகளைக் கவனிக்க முடியவில்லை; மனைவியால் தங்கள் சிறு குழந்தையைப் பார்க்க முடியவில்லை.",
        ["patients", "young baby"],
    ),
    (
        3,
        "How was Dr. Barnard's attitude to suffering different from that of his father's?",
        "His father believed suffering makes a person morally noble and better, but Dr. Barnard disagreed with that view.",
        "துன்பம் மனிதனைச் சிறந்தவனாக்கும் என்று அவரின் தந்தை நம்பினார்; ஆனால் டாக்டர் பர்னார்ட் அதை ஏற்கவில்லை.",
        ["father's view", "morally noble", "different"],
    ),
    (
        3,
        "How was the unattended trolley put to use?",
        "The unattended trolley was commandeered by two differently-abled young boys who were patients in the hospital.",
        "மருத்துவமனையில் இருந்த மாற்றுத்திறனாளி சிறுவர்கள் இருவர் அந்தத் தள்ளுவண்டியை (trolley) எடுத்து விளையாடினர்.",
        ["commandeered", "differently-abled", "young boys"],
    ),
    (
        3,
        "What roles did the duo take up?",
        "One boy took the role of a driver and the other took the role of a mechanic.",
        "ஒரு சிறுவன் ஓட்டுநராகவும் (driver), மற்றொருவன் மெக்கானிக்காகவும் (mechanic) நடித்தனர்.",
        ["driver", "mechanic"],
    ),
    (
        3,
        "Why did the choice of roles prove to be easy for them?",
        "The mechanic was totally blind and the driver had only one arm, so the roles suited them well.",
        "மெக்கானிக் பார்வையற்றவன்; ஓட்டுநருக்கு ஒரு கை மட்டுமே இருந்தது. எனவே அந்தப் பாத்திரங்கள் அவர்களுக்குப் பொருந்தின.",
        ["totally blind", "one arm", "suited"],
    ),
    (
        3,
        "Who encouraged them and how?",
        "The rest of the patients encouraged them by laughing and shouting.",
        "மற்ற நோயாளிகள் சிரித்தும் கத்தியும் அவர்களை உற்சாகப்படுத்தினர்.",
        ["patients", "laughing", "shouting"],
    ),
    (
        3,
        "What does Dr. Barnard compare this entertainment to?",
        "Dr. Barnard compares this entertainment to the Indianapolis 500 car race.",
        "டாக்டர் பர்னார்ட் இந்த விளையாட்டை இண்டியானாபோலிஸ் 500 கார் பந்தயத்துடன் ஒப்பிடுகிறார்.",
        ["Indianapolis 500", "car race"],
    ),
    (
        3,
        "What happened in the grand finale?",
        "The grand finale ended with the scattering of plates and silverware.",
        "இறுதியில் தட்டுகளும் வெள்ளிப் பாத்திரங்களும் சிதறி விழுந்தன.",
        ["scattering", "plates", "silverware"],
    ),
    (
        3,
        "How did Dr. Barnard know the boy who played the trolley's driver?",
        "Dr. Barnard had treated the driver for a heart problem and closed a hole in his heart.",
        "டாக்டர் பர்னார்ட் அந்தச் சிறுவனின் இதயத்தில் இருந்த ஓட்டையை அறுவை சிகிச்சை மூலம் மூடியிருந்தார்.",
        ["heart problem", "closed a hole"],
    ),
    (
        3,
        "What was the profound lesson that Dr. Barnard learnt from the boys?",
        "The profound lesson he learnt was that the business of living is the celebration of being alive.",
        "வாழ்வது என்பது உயிரோடு இருப்பதைக் கொண்டாடுவதே ஆகும் என்ற ஆழமான பாடத்தை அவர் கற்றுக்கொண்டார்.",
        ["business of living", "celebration of being alive"],
    ),
    (
        3,
        "Detail the statistics Dr. Barnard provided in his speech.",
        "Out of 125 million children born that year, 12 million would not reach age one, 6 million would die before age five, and many others would end up as mental or physical cripples.",
        "பிறந்த 125 மில்லியன் குழந்தைகளில் 12 மில்லியன் பேர் 1 வயதையும், 6 மில்லியன் பேர் 5 வயதையும் தாண்ட மாட்டார்கள் என அவர் கூறினார்.",
        ["125 million", "12 million", "6 million", "cripples"],
    ),
    (
        3,
        "What happened when the doctor couple were crossing the street?",
        "A car hit Dr. Barnard and knocked him into his wife, who was then struck by a car coming from the opposite direction.",
        "ஒரு கார் டாக்டர் மீது மோதி அவரை மனைவி மீது தள்ளியது; எதிர் திசையில் வந்த கார் மனைவி மீது மோதியது.",
        ["car hit", "knocked him", "opposite direction"],
    ),
    (
        3,
        "What injuries did they sustain in the accident?",
        "Dr. Barnard broke his ribs and had a perforated lung. His wife had a badly fractured shoulder.",
        "டாக்டரின் விலா எலும்புகள் உடைந்து நுரையீரலில் துளை விழுந்தது; மனைவியின் தோள்பட்டை பலமாக முறிந்தது.",
        ["broken his ribs", "perforated lung", "fractured shoulder"],
    ),
    (
        3,
        "Dr. Barnard couldn't find any nobility in suffering. Why?",
        "He could not believe that a patient thrashing in bed or a lonely child crying in a ward were acts of nobility.",
        "படுக்கையில் துடிக்கும் நோயாளியையும் தனியாக அழும் குழந்தையையும் பார்த்துத் துன்பத்தில் பெருமை இருப்பதாக அவரால் நம்ப முடியவில்லை.",
        ["thrashing", "child crying", "nobility"],
    ),
    (
        3,
        "Why does Dr. Barnard find the suffering of children heartbreaking?",
        "Children place total trust in doctors and nurses, and if doctors fail, they accept it as their fate. So their suffering is heartbreaking.",
        "குழந்தைகள் மருத்துவர்களை முழுமையாக நம்புகிறார்கள்; தோல்வியடைந்தாலும் விதியாக ஏற்கிறார்கள். அது டாக்டரின் மனதை உடைக்கிறது.",
        ["total trust", "doctors and nurses", "fate"],
    ),
    (
        3,
        "How did the boy who played the mechanic lose his eyesight?",
        "His drunken mother threw a lantern at his father. It missed, broke, and burnt the boy's face.",
        "குடிபோதையில் இருந்த தாய் தந்தை மீது விளக்கை வீச, அது தவறிச் சிறுவனின் முகத்தில் பட்டு எரிந்தது.",
        ["drunken mother", "lantern", "burnt"],
    ),
    (
        3,
        "Why does Dr. Barnard describe the blind boy as a 'walking horror'?",
        "His face was disfigured by the fire, a flap of skin hung from his neck, and his lower jaw was gripped in fibrous tissue. This made him look like a walking horror.",
        "தீ விபத்தால் முகம் சிதைந்து, கழுத்தில் தோல் தொங்கியதாலும் தாடை இறுகியதாலும் அவரை 'walking horror' என்றார்.",
        ["disfigured", "flap of skin", "lower jaw", "walking horror"],
    ),
    (
        3,
        "What problems did the trolley driver suffer from?",
        "He had a hole in his heart that Dr. Barnard closed. Later he returned with a malignant bone tumour, and his shoulder and arm were amputated.",
        "அவனுக்கு இதய ஓட்டை இருந்தது; பிறகு எலும்பு புற்றுநோய் வந்ததால் தோள்பட்டையும் கையும் அகற்றப்பட்டன.",
        ["hole in his heart", "malignant tumour", "amputated"],
    ),
    # ===== UNIT 4: The Summit (13) =====
    (
        4,
        "What did Hillary do with his wet boots?",
        "Hillary cooked his wet boots over the fierce flame of the primus stove to soften them.",
        "ஈரமான பூட்ஸ்களை மிருதுவாக்க ஹிலாரி அவற்றைப் பிரைமஸ் அடுப்பின் தீயில் சூடுபடுத்தினார்.",
        ["wet boots", "primus", "soften"],
    ),
    (
        4,
        "Name the equipment and tools carried by the climbers during their expedition.",
        "The climbers carried oxygen sets, ice hammers and crampons.",
        "ஏறுபவர்கள் ஆக்சிஜன் செட், பனி சுத்தியல்கள் (ice hammers), கிராம்பான்கள் (crampons) எடுத்துச் சென்றனர்.",
        ["oxygen sets", "ice hammers", "crampons"],
    ),
    (
        4,
        "Why did Hillary become clumsy-fingered and slow-moving?",
        "Hillary became clumsy-fingered and slow-moving due to lack of oxygen.",
        "ஆக்சிஜன் குறைபாட்டால் ஹிலாரியின் விரல்களும் இயக்கமும் மந்தமாயின.",
        ["lack of oxygen", "clumsy-fingered"],
    ),
    (
        4,
        "What did Hillary find in a tiny hollow?",
        "Hillary found two oxygen bottles left behind by Evans and Bourdillon.",
        "எவன்ஸ் மற்றும் போர்டில்லன் விட்டுச் சென்ற இரண்டு ஆக்சிஜன் பாட்டில்களை ஹிலாரி கண்டார்.",
        ["two oxygen bottles", "Evans", "Bourdillon"],
    ),
    (
        4,
        "When did Hillary feel a sense of freedom and well-being?",
        "When his oxygen bottle became lighter in weight as he cut steps down off the South Summit, he felt a sense of freedom and well-being.",
        "தெற்கு சிகரத்திலிருந்து கீழே இறங்கும்போது ஆக்சிஜன் பாட்டில் லேசானதால் அவருக்கு நிம்மதியும் சுதந்திரமும் ஏற்பட்டன.",
        ["lighter in weight", "South Summit", "freedom"],
    ),
    (
        4,
        "What did Hillary mean by 'We had had enough to do the job, but by no means too much'?",
        "They could carry only the exact number of oxygen bottles needed for their expedition, with none to spare.",
        "பயணத்திற்குச் சரியாகப் போதுமான அளவு மட்டுமே ஆக்சிஜன் பாட்டில்கள் கொண்டு செல்ல முடிந்தது.",
        ["exact number", "oxygen bottles", "expedition"],
    ),
    (
        4,
        "How did the mountaineers belay?",
        "They moved one at a time. One cut a 40-foot line of steps while the other belayed him by looping the rope around his ice-axe shaft, and then they took turns.",
        "ஒருவர் 40 அடி படிகள் வெட்டும்போது மற்றவர் கயிற்றை இறுக்கிப் பிடிப்பார்; மாறி மாறி இவ்வாறு ஏறினர்.",
        ["one at a time", "40-foot line", "belayed", "turns"],
    ),
    (
        4,
        "Why was the original zest fading away?",
        "The never-ending ridges curved away — whenever one hump was crossed, another swung into view. This made their original zest fade away.",
        "ஒரு முகட்டைத் தாண்டினால் அடுத்த முகடு தோன்றியதால், முடிவில்லா மலைத்தொடர் அவர்களின் உற்சாகத்தைக் குறைத்தது.",
        ["never-ending ridges", "another swung into view", "zest fade away"],
    ),
    (
        4,
        "What did Hillary do to escape the large overhanging ice cornices?",
        "Hillary jammed his way into the crack, sank his crampon spikes into the frozen snow behind him, and levered himself off the ground.",
        "ஹிலாரி ஒரு பிளவுக்குள் புகுந்து, கிராம்பான் கூர்முனைகளைப் பனியில் அழுத்தி மேலே தன்னை உயர்த்தினார்.",
        ["crack", "crampon spikes", "frozen snow", "levered"],
    ),
    (
        4,
        "What did Tenzing and Hillary gift to the god of the lofty summit? How did they do it?",
        "They offered a bar of chocolate, a packet of biscuits and lollies by placing them in a little hollow in the snow.",
        "சாக்லேட், பிஸ்கட் மற்றும் இனிப்புகளைப் பனியில் இருந்த சிறிய குழியில் வைத்துக் கடவுளுக்குப் படைத்தனர்.",
        ["chocolate", "biscuits", "lollies", "hollow in the snow"],
    ),
    (
        4,
        "What did the photograph portray?",
        "The photograph portrayed the North Col and the old route made famous by climbers during the 1920s and 1930s.",
        "அந்தப் புகைப்படம் 1920–30களில் ஏறுபவர்கள் பிரபலப்படுத்திய நார்த் கோல் மற்றும் பழைய பாதையைக் காட்டியது.",
        ["North Col", "old route", "1920s and 1930s"],
    ),
    (
        4,
        "The soft snow was difficult and dangerous. Why?",
        "Soft snow cannot give a strong hold. When struck with an axe, it gives way and collapses.",
        "மென்மையான பனி உறுதியான பிடிப்பைத் தராது; கோடரியால் அடித்தால் இடிந்து விழுந்துவிடும்.",
        ["strong hold", "gives way", "collapses"],
    ),
    (
        4,
        "How did the firm snow at the higher regions fill them with hope?",
        "Whacks of their axes into the firm snow gave them a good grip to stand up and move toward the summit, filling them with hope.",
        "உறுதியான பனியில் கோடரி நன்றாகப் பிடித்துக்கொண்டு ஏற உதவியதால் அவர்களுக்கு நம்பிக்கை பிறந்தது.",
        ["firm snow", "good grip", "hope"],
    ),
    # ===== UNIT 5: The Chair (14) =====
    (
        5,
        "What was put on the family agenda?",
        "Buying a chair was put on the family agenda.",
        "ஒரு நாற்காலி வாங்குவது குடும்பத்தின் முக்கிய முடிவாக (agenda) இருந்தது.",
        ["Buying a chair", "family agenda"],
    ),
    (
        5,
        "Who visited the family?",
        "A family friend, who was a sub-judge, visited the family.",
        "குடும்ப நண்பரான ஒரு சப்-ஜட்ஜ் (துணை நீதிபதி) வீட்டிற்கு வந்தார்.",
        ["family friend", "sub-judge"],
    ),
    (
        5,
        "Describe the stool that the narrator's family had.",
        "The stool had three legs and measured three-fourth of a foot. Grandmother mainly used it to churn curd.",
        "அந்த முக்காலிக்கு மூன்று கால்களும் முக்கால் அடி உயரமும் இருந்தது; பாட்டி தயிர் கடையப் பயன்படுத்தினார்.",
        ["three legs", "three-fourth of a foot", "churn curd"],
    ),
    (
        5,
        "What was Pedanna's suggestion to their father?",
        "Pedanna suggested that they could buy a chair from the town.",
        "நகரத்திலிருந்து ஒரு நாற்காலி வாங்கலாம் என்று பெதன்னா யோசனை கூறினார்.",
        ["buy a chair", "town"],
    ),
    (
        5,
        "What was offered to Mammanar by their mother?",
        "A silver tumbler of buttermilk seasoned with asafoetida was offered to Mammanar by their mother.",
        "அம்மா மாமனார்க்குப் பெருங்காயம் கலந்த மோரை வெள்ளித் தம்ளரில் கொடுத்தார்.",
        ["silver tumbler", "buttermilk", "asafoetida"],
    ),
    (
        5,
        "Why were the chairs compared to Rama and Lakshmana?",
        "A carpenter in the village made two chairs that looked similar, so they were compared to Rama and Lakshmana.",
        "தச்சர் ஒரே மாதிரியான இரண்டு நாற்காலிகள் செய்ததால் அவை ராமன், லட்சுமணனுடன் ஒப்பிடப்பட்டன.",
        ["two chairs", "similar", "Rama and Lakshmana"],
    ),
    (
        5,
        "When did the children shy away from the chair?",
        "When the chair was used to place a corpse in the village, the children shied away from it in fear.",
        "கிராமத்தில் இறந்தவரின் உடலை வைக்க நாற்காலி பயன்படுத்தப்பட்டபோது குழந்தைகள் அதைக் கண்டு பயந்து ஒதுங்கினர்.",
        ["corpse", "shied away"],
    ),
    (
        5,
        "How did Mammanar handle the chair at home?",
        "He did not allow anyone to sit on it. Every morning he wiped it, and whenever he moved it, he carried it gently like a mud pot brimming with water.",
        "யாரையும் உட்கார விட மாட்டார். தினமும் காலையில் துடைத்து, தண்ணீர் நிறைந்த மண்பானை போல மெதுவாகத் தூக்கி வைப்பார்.",
        ["wiped", "mud pot", "brimming with water"],
    ),
    (
        5,
        "What happened to the visitor when he sat on the stool?",
        "The visitor fell down with a thud and rolled over when he sat on the stool.",
        "விருந்தினர் முக்காலியில் உட்கார்ந்ததும் தொப்பென்று கீழே விழுந்து உருண்டார்.",
        ["fell down", "thud", "rolled over"],
    ),
    (
        5,
        "Why did the family find it difficult to make a chair?",
        "There was neither a single chair to show as a model nor a single carpenter who knew how to make a chair.",
        "மாதிரியாகக் காட்ட ஒரு நாற்காலியும் இல்லை, செய்யத் தெரிந்த ஒரு தச்சரும் இல்லை.",
        ["model", "carpenter"],
    ),
    (
        5,
        "What was grandmother's suggestion of wood? Why?",
        "Grandmother suggested teak wood because it would be both lightweight and sturdy.",
        "தேக்கு மரம் (teak wood) எடை குறைவாகவும் உறுதியாகவும் இருக்கும் என்று பாட்டி கூறினார்.",
        ["teak wood", "lightweight", "sturdy"],
    ),
    (
        5,
        "How was the chair made and how did the villagers react to it?",
        "It was made of blackwood with a mirror-like gleam, shaped front legs and curved back legs. Villagers arrived in hordes to see and stroke it, and an old man found it heavy and sturdy.",
        "கண்ணாடி போல் மின்னும் கருங்காலி மரத்தில் அழகாகச் செய்யப்பட்டது. ஊர் மக்கள் கூட்டமாக வந்து தடவிப் பார்த்தனர்.",
        ["blackwood", "mirror-like gleam", "hordes", "heavy and sturdy"],
    ),
    (
        5,
        "When did the children get over the fear of sitting on the chair?",
        "One day Suganthi came from the neighbouring street and put her baby brother on the chair. After that, the children got over their fear.",
        "பக்கத்துத் தெரு சுகந்தி தன் தம்பி குழந்தையை நாற்காலியில் உட்கார வைத்த பிறகே குழந்தைகளின் பயம் நீங்கியது.",
        ["Suganthi", "baby brother", "got over their fear"],
    ),
    (
        5,
        "Why did Mammanar hand over the chair to the villagers to retain it?",
        "The chair often went to houses where death occurred. He did not want to use it after placing a corpse on it, so he handed it over to the villagers.",
        "இறந்தவர்களை வைக்க அந்த நாற்காலி அடிக்கடி சென்றதால், அதன் பிறகு அதைப் பயன்படுத்த விரும்பாமல் ஊர் மக்களிடமே கொடுத்துவிட்டார்.",
        ["death occurred", "placing a corpse", "villagers"],
    ),
    # ===== UNIT 6: On the Rule of the Road (12) =====
    (
        6,
        "Why did the lady think she was entitled to walk down the middle of the road?",
        "The lady thought that she had the liberty to walk wherever she liked.",
        "தனக்கு விருப்பமான இடத்தில் நடக்கச் சுதந்திரம் (liberty) இருக்கிறது என்று அந்தப் பெண் நினைத்தார்.",
        ["liberty", "wherever she liked"],
    ),
    (
        6,
        "What would be the consequence of the old lady's action?",
        "The consequence of the old lady's action would be universal confusion.",
        "அந்தப் பெண்ணின் செயல் உலகளாவிய குழப்பத்தை (universal confusion) உருவாக்கும்.",
        ["universal confusion"],
    ),
    (
        6,
        "What does the 'rule of the road' mean?",
        "It means that in order to preserve the liberties of all, the liberties of everybody must be curtailed.",
        "அனைவரின் சுதந்திரத்தையும் காக்க ஒவ்வொருவரின் சுதந்திரமும் ஓரளவு கட்டுப்படுத்தப்பட வேண்டும் என்பதே இதன் பொருள்.",
        ["preserve the liberties", "curtailed"],
    ),
    (
        6,
        "Why should individual liberty be curtailed?",
        "Individual liberty should be curtailed in order to enjoy a social order that makes one's liberty a reality.",
        "சமூக ஒழுங்கைப் பாதுகாத்து உண்மையான சுதந்திரத்தை அனுபவிக்கத் தனிநபர் சுதந்திரம் கட்டுப்படுத்தப்பட வேண்டும்.",
        ["social order", "reality"],
    ),
    (
        6,
        "How would a reasonable person react when his actions affect another person's liberty?",
        "A reasonable person would accommodate his liberty to the liberties of others.",
        "புரிதலுள்ள ஒருவர் தனது சுதந்திரத்தை மற்றவர்களின் சுதந்திரத்திற்கு ஏற்பச் சரிசெய்து கொள்வார்.",
        ["reasonable person", "accommodate"],
    ),
    (
        6,
        "Define 'Liberty' as perceived by the author.",
        "Liberty is not only a personal affair but also a social contract.",
        "சுதந்திரம் என்பது தனிப்பட்ட விஷயம் மட்டுமல்ல; அது ஒரு சமூக ஒப்பந்தமும் ஆகும்.",
        ["personal affair", "social contract"],
    ),
    (
        6,
        "According to the author, what are we more conscious of?",
        "We are more conscious of the imperfections of others than of our own.",
        "நமது குறைகளை விட மற்றவர்களின் குறைகளையே நாம் அதிகம் கவனிக்கிறோம்.",
        ["imperfections of others"],
    ),
    (
        6,
        "What is the foundation of social conduct?",
        "A reasonable consideration for the rights or feelings of others is the foundation of social conduct.",
        "மற்றவர்களின் உரிமைகளையும் உணர்வுகளையும் மதிப்பதே சமூக நடத்தைக்கு அடிப்படை ஆகும்.",
        ["reasonable consideration", "rights or feelings"],
    ),
    (
        6,
        "How can we sweeten our life's journey?",
        "We can sweeten our life's journey by the habit of commonplace courtesies and communion that make up the great sum of life.",
        "அன்றாடச் சிறிய மரியாதை மற்றும் நற்பழக்கங்களால் வாழ்க்கைப் பயணத்தை இனிமையாக்கலாம்.",
        ["commonplace", "communion", "great sum of life"],
    ),
    (
        6,
        "What does the traffic policeman symbolize?",
        "The traffic policeman symbolizes liberty.",
        "போக்குவரத்துக் காவலர் சுதந்திரத்தின் (liberty) அடையாளமாக விளங்குகிறார்.",
        ["symbolizes liberty"],
    ),
    (
        6,
        "What is liberty according to the old lady?",
        "Although the pavement is meant for pedestrians, according to the old lady, liberty means walking wherever she likes, even in the middle of the road.",
        "நடைபாதை இருந்தாலும், நடுரோட்டில் உட்படத் தான் விரும்பிய இடத்தில் நடப்பதே சுதந்திரம் என்று அந்தப் பெண் கூறினார்.",
        ["pavement", "pedestrians", "middle of the road"],
    ),
    (
        6,
        "How would liberty cause universal chaos?",
        "If everyone thought they had the liberty to walk down the middle of the road instead of on the pavement, it would end in universal chaos.",
        "எல்லோரும் நடைபாதையை விட்டு நடுரோட்டில் நடந்தால் அது உலகளாவிய குழப்பத்தில் (universal chaos) முடியும்.",
        ["middle of the road", "pavement", "universal chaos"],
    ),
]


def build_records() -> list[dict]:
    by_unit: dict[int, list[str]] = {}
    for unit_no, _q, ans, _ta, _kw in PROSE_QA_DATA:
        by_unit.setdefault(unit_no, []).append(ans)

    records: list[dict] = []
    unit_counters: dict[int, int] = {}

    for idx, (unit_no, question, answer, answer_ta, keywords) in enumerate(PROSE_QA_DATA):
        unit_counters[unit_no] = unit_counters.get(unit_no, 0) + 1
        q_num = unit_counters[unit_no]
        unit_title, author = UNITS[unit_no]
        slug = f"prose-u{unit_no}-q{q_num:02d}"

        pool = [a for a in by_unit[unit_no] if a != answer]
        rng = random.Random(f"prose-{slug}")
        distractors = rng.sample(pool, k=min(3, len(pool)))
        options = [answer] + distractors
        rng.shuffle(options)

        records.append(
            {
                "slug": slug,
                "unit_number": unit_no,
                "unit_title": unit_title,
                "author": author,
                "order_index": idx + 1,
                "question": question,
                "answer": answer,
                "answer_ta": answer_ta,
                "keywords": keywords,
                "options": options,
                "status": "published",
            }
        )

    return records


def seed() -> None:
    records = build_records()
    db = SessionLocal()
    try:
        existing = {row.slug: row for row in db.scalars(select(ProseQaItem)).all()}
        created = 0
        updated = 0
        for rec in records:
            if rec["slug"] in existing:
                row = existing[rec["slug"]]
                for k, v in rec.items():
                    setattr(row, k, v)
                updated += 1
            else:
                db.add(ProseQaItem(**rec))
                created += 1
        db.commit()
        print(f"Seeded prose_qa_items: total={len(records)}, created={created}, updated={updated}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
