/**
 * Writing Guides content extracted from Kani Maths 12th English PDF (pages 35-37, 41-45).
 * Static client module for 0 ms load time and offline-ready practice.
 */

export const PROVERBS = [
  {
    id: 'prov-01',
    proverb: 'Never look a gift horse in the mouth.',
    blankPrompt: 'Never look a gift ______ in the mouth.',
    answerWord: 'horse',
    options: ['horse', 'box', 'article', 'mule'],
    meaningEn: 'Do not find fault with a gift you receive.',
    meaningTa: 'பரிசாகக் கிடைத்த பொருளில் குறை கண்டுபிடிக்கக் கூடாது.',
  },
  {
    id: 'prov-02',
    proverb: 'Too many cooks spoil the broth.',
    blankPrompt: 'Too many cooks spoil the ______.',
    answerWord: 'broth',
    options: ['broth', 'rice', 'house', 'plan'],
    meaningEn: 'Too many people managing one job ruins it.',
    meaningTa: 'அதிக நபர்கள் ஒரே வேலையில் தலையிட்டால் அது கெட்டுவிடும்.',
  },
  {
    id: 'prov-03',
    proverb: 'One flower makes no garland.',
    blankPrompt: 'One flower makes no ______.',
    answerWord: 'garland',
    options: ['garland', 'garden', 'tree', 'scent'],
    meaningEn: 'Teamwork is needed to achieve big things.',
    meaningTa: 'தனி ஒருவரால் பெரிய காரியத்தைச் சாதிக்க முடியாது.',
  },
  {
    id: 'prov-04',
    proverb: 'Still waters run deep.',
    blankPrompt: 'Still waters run ______.',
    answerWord: 'deep',
    options: ['deep', 'fast', 'cold', 'wide'],
    meaningEn: 'Quiet people often have deep thoughts and wisdom.',
    meaningTa: 'அமைதியானவர்களிடம் ஆழமான அறிவும் சிந்தனையும் இருக்கும்.',
  },
  {
    id: 'prov-05',
    proverb: 'Even Homer nods.',
    blankPrompt: 'Even Homer ______.',
    answerWord: 'nods',
    options: ['nods', 'runs', 'wins', 'sings'],
    meaningEn: 'Even great and wise people can make mistakes.',
    meaningTa: 'மிகப் பெரிய அறிஞர்களும் சில சமயம் தவறு செய்வார்கள்.',
  },
  {
    id: 'prov-06',
    proverb: 'All the world is a stage.',
    blankPrompt: 'All the world is a ______.',
    answerWord: 'stage',
    options: ['stage', 'book', 'road', 'city'],
    meaningEn: 'Life is like a play and we all play our roles.',
    meaningTa: 'இந்த உலகமே ஒரு நாடக மேடை போன்றது.',
  },
  {
    id: 'prov-07',
    proverb: 'Add fuel to the fire.',
    blankPrompt: 'Add ______ to the fire.',
    answerWord: 'fuel',
    options: ['fuel', 'water', 'sand', 'rain'],
    meaningEn: 'Do something that makes a bad situation worse.',
    meaningTa: 'எரிகிற நெருப்பில் எண்ணெய் ஊற்றுவது போலப் பிரச்சனையைப் பெரிதாக்குதல்.',
  },
  {
    id: 'prov-08',
    proverb: 'No man is an island.',
    blankPrompt: 'No man is an ______.',
    answerWord: 'island',
    options: ['island', 'ocean', 'eagle', 'enemy'],
    meaningEn: 'Everyone needs the help and support of others.',
    meaningTa: 'மனிதன் மற்றவர்களின் உதவி இல்லாமல் தனியாக வாழ முடியாது.',
  },
  {
    id: 'prov-09',
    proverb: 'Brevity is the soul of wit.',
    blankPrompt: 'Brevity is the soul of ______.',
    answerWord: 'wit',
    options: ['wit', 'war', 'art', 'joy'],
    meaningEn: 'Saying things briefly and clearly is smart.',
    meaningTa: 'சுருக்கமாகப் பேசுவதே அறிவின் அழகு.',
  },
  {
    id: 'prov-10',
    proverb: 'Blood is thicker than water.',
    blankPrompt: 'Blood is thicker than ______.',
    answerWord: 'water',
    options: ['water', 'milk', 'rain', 'gold'],
    meaningEn: 'Family relationships are stronger than other ties.',
    meaningTa: 'மற்ற உறவுகளை விடக் குடும்ப உறவே வலிமையானது.',
  },
  {
    id: 'prov-11',
    proverb: 'Look before you leap.',
    blankPrompt: 'Look before you ______.',
    answerWord: 'leap',
    options: ['leap', 'walk', 'sleep', 'talk'],
    meaningEn: 'Think carefully before taking any action.',
    meaningTa: 'எந்த ஒரு செயலையும் செய்யும் முன் நன்கு யோசிக்க வேண்டும்.',
  },
  {
    id: 'prov-12',
    proverb: 'The face is the index of the mind.',
    blankPrompt: 'The face is the index of the ______.',
    answerWord: 'mind',
    options: ['mind', 'body', 'soul', 'book'],
    meaningEn: "A person's face shows their feelings and thoughts.",
    meaningTa: 'அகத்தின் அழகு முகத்தில் தெரியும்.',
  },
  {
    id: 'prov-13',
    proverb: 'Make hay while the sun shines.',
    blankPrompt: 'Make hay while the ______ shines.',
    answerWord: 'sun',
    options: ['sun', 'moon', 'star', 'lamp'],
    meaningEn: 'Use a good opportunity while it lasts.',
    meaningTa: 'காற்றுள்ள போதே தூற்றிக்கொள் — வாய்ப்பைச் சரியாகப் பயன்படுத்து.',
  },
  {
    id: 'prov-14',
    proverb: 'The pot calls the kettle black.',
    blankPrompt: 'The pot calls the ______ black.',
    answerWord: 'kettle',
    options: ['kettle', 'plate', 'spoon', 'cup'],
    meaningEn: 'Blaming someone for a fault you also have.',
    meaningTa: 'தன் குறையை மறந்து மற்றவரைக் குறை கூறுவது.',
  },
  {
    id: 'prov-15',
    proverb: 'Actions speak louder than words.',
    blankPrompt: 'Actions speak louder than ______.',
    answerWord: 'words',
    options: ['words', 'songs', 'books', 'dreams'],
    meaningEn: 'What you do matters more than what you promise.',
    meaningTa: 'பேச்சை விடச் செயலே முக்கியம்.',
  },
  {
    id: 'prov-16',
    proverb: 'Rome was not built in a day.',
    blankPrompt: 'Rome was not built in a ______.',
    answerWord: 'day',
    options: ['day', 'week', 'month', 'hour'],
    meaningEn: 'Great things take time and patience to achieve.',
    meaningTa: 'பெரிய சாதனைகள் ஒரே நாளில் நடந்துவிடாது; பொறுமை தேவை.',
  },
  {
    id: 'prov-17',
    proverb: 'All that glitters is not gold.',
    blankPrompt: 'All that glitters is not ______.',
    answerWord: 'gold',
    options: ['gold', 'silver', 'glass', 'pure'],
    meaningEn: 'Everything that looks good outside is not always good inside.',
    meaningTa: 'மின்னுவதெல்லாம் பொன்னல்ல.',
  },
  {
    id: 'prov-18',
    proverb: 'Fortune favours the brave.',
    blankPrompt: 'Fortune favours the ______.',
    answerWord: 'brave',
    options: ['brave', 'lazy', 'rich', 'weak'],
    meaningEn: 'Good luck comes to people who act with courage.',
    meaningTa: 'துணிவு உள்ளவர்களுக்கே அதிர்ஷ்டம் துணை நிற்கும்.',
  },
  {
    id: 'prov-19',
    proverb: 'Familiarity breeds contempt.',
    blankPrompt: 'Familiarity breeds ______.',
    answerWord: 'contempt',
    options: ['contempt', 'love', 'fear', 'pride'],
    meaningEn: 'Being too close can sometimes reduce respect.',
    meaningTa: 'அளவுக்கு அதிகமான பழக்கம் மரியாதையைக் குறைக்கும்.',
  },
  {
    id: 'prov-20',
    proverb: 'Practice makes perfect.',
    blankPrompt: 'Practice makes ______.',
    answerWord: 'perfect',
    options: ['perfect', 'tired', 'famous', 'proud'],
    meaningEn: 'Doing something again and again makes you better at it.',
    meaningTa: 'தொடர் பயிற்சி முழுமையான வெற்றியைத் தரும்.',
  },
  {
    id: 'prov-21',
    proverb: 'Empty vessels make the most noise.',
    blankPrompt: 'Empty vessels make the most ______.',
    answerWord: 'noise',
    options: ['noise', 'food', 'work', 'help'],
    meaningEn: 'People with little knowledge often talk the most.',
    meaningTa: 'குறைந்த அறிவு உள்ளவர்களே அதிகமாகப் பேசுவார்கள்.',
  },
  {
    id: 'prov-22',
    proverb: "You can't judge a book by its cover.",
    blankPrompt: "You can't judge a ______ by its cover.",
    answerWord: 'book',
    options: ['book', 'house', 'movie', 'song'],
    meaningEn: 'Do not judge people or things only by how they look.',
    meaningTa: 'வெளித்தோற்றத்தை மட்டும் பார்த்து எதையும் எடைபோடக் கூடாது.',
  },
  {
    id: 'prov-23',
    proverb: 'Necessity is the mother of invention.',
    blankPrompt: 'Necessity is the mother of ______.',
    answerWord: 'invention',
    options: ['invention', 'courage', 'nature', 'history'],
    meaningEn: 'When we truly need something, we find a way to create it.',
    meaningTa: 'தேவையே புதிய கண்டுபிடிப்புகளின் தாய்.',
  },
  {
    id: 'prov-24',
    proverb: 'Better late than never.',
    blankPrompt: 'Better late than ______.',
    answerWord: 'never',
    options: ['never', 'early', 'always', 'today'],
    meaningEn: 'It is better to do something late than not do it at all.',
    meaningTa: 'செய்யாமல் இருப்பதை விடத் தாமதமாகச் செய்வதே மேல்.',
  },
  {
    id: 'prov-25',
    proverb: 'Do not cast pearls before swine.',
    blankPrompt: 'Do not cast ______ before swine.',
    answerWord: 'pearls',
    options: ['pearls', 'stones', 'seeds', 'coins'],
    meaningEn: 'Do not give valuable things to those who cannot value them.',
    meaningTa: 'மதிப்புத் தெரியாதவர்களிடம் விலைமதிப்பற்றதைக் கொடுக்கக் கூடாது.',
  },
];

export const PROCESSES = [
  {
    id: 'proc-apple',
    title: 'Preparation of Apple Juice',
    ta: 'ஆப்பிள் ஜூஸ் தயாரிக்கும் முறை',
    steps: [
      'Four or five apples are taken, washed and cut into pieces.',
      'Then the pieces are put into a mixer.',
      'Some milk is added.',
      'Sugar and ice cubes are added.',
      'Finally, it is served in cups.',
    ],
  },
  {
    id: 'proc-computer',
    title: 'Installation of a Computer',
    ta: 'கணினி இணைக்கும் முறை',
    steps: [
      'First, the computer parts are taken out of the box.',
      'The computer is set on a table or flat surface.',
      'The keyboard and mouse are connected.',
      'Check that all parts are connected to the CPU before turning on the power.',
      'Both the CPU and the monitor are plugged in with the power cord.',
      'Finally, the power is turned on.',
    ],
  },
  {
    id: 'proc-uppuma',
    title: 'Favourite Dish — Uppuma',
    ta: 'உப்புமா செய்யும் முறை',
    steps: [
      'Three teaspoons of oil is poured into a pan and heated.',
      'Chopped onions, green chillies, ginger and tomatoes are added.',
      'Three cups of water is added and boiled.',
      'Two cups of rava is added little by little along with required salt.',
      'It is allowed to boil and become semisolid.',
      'Finally, it is served hot with chutney.',
    ],
  },
];

export const NOTICE_CHECKLIST = [
  'Put the whole notice inside a neat box.',
  'Write School Name and City at the top centre.',
  'Write the Date on the left side.',
  'Write a clear Title (e.g. Dramatics Competition – Audition).',
  'End with your Name and Designation (e.g. Cultural Secretary).',
];

export const SUMMARY_STEPS = [
  {
    step: '1',
    title: 'Read twice & pick key ideas',
    ta: 'பத்தியை இருமுறை படித்து முக்கிய வார்த்தைகளைக் குறிக்கவும்.',
    tip: 'Underline names, main point, and reason.',
  },
  {
    step: '2',
    title: 'Write Rough Copy (≈ half length)',
    ta: 'முக்கிய வாக்கியங்களைச் சுருக்கி Rough Copy எழுதவும் (பென்சிலால் குறுக்குக் கோடு போடவும்).',
    tip: 'Strike it neatly with one diagonal pencil line.',
  },
  {
    step: '3',
    title: 'Write a Short Title + Fair Copy',
    ta: 'பொருத்தமான தலைப்பு + 1/3 அளவில் Fair Copy எழுதவும்.',
    tip: 'Aim for about 1/3 of the original passage words.',
  },
  {
    step: '4',
    title: 'Write Word Counts at the bottom',
    ta: 'கீழே வார்த்தை எண்ணிக்கையைக் குறிப்பிடவும்.',
    tip: 'Example: Words in passage: 90 · Words in summary: 30',
  },
];

export const SUMMARY_SAMPLE = {
  title: 'Joke – Telling',
  notes:
    'Jokes – by lay people – sole purpose to arouse laughter – moral obscenity – joke telling persists – folklorists thrive on it – effort to extricate meaning – events marked by nihilism – Germans cope with Holocaust.',
  fairCopy:
    'The sole purpose of jokes is to arouse laughter. Though it can feel like a moral obscenity, joke-telling persists and folklorists study it. Such jokes are an effort to find meaning in events marked by nihilism and helped Germans cope with the Holocaust.',
  wordsOriginal: 87,
  wordsFair: 46,
};

export const LETTER_TEMPLATES = [
  {
    id: 'job-biodata',
    title: 'Job Application + Bio-Data',
    tag: 'Formal · 5 Marks',
    subject: 'Applying for the post of Post Graduate English Teacher',
    from: 'XXX,\nYYY.',
    to: 'The Correspondent,\nABC Matric. Hr. Sec. School,\nRailway Feeder Road,\nRajapalayam – 626 117.',
    salutation: 'Respected Sir / Madam,',
    body: `I saw your advertisement in The Hindu newspaper dated [DATE]. I would like to apply for the post of [POST]. I have all the necessary qualifications and [YEARS] years of experience. If I am given this job, I will work with utmost sincerity and dedication.

I have enclosed my Bio-Data for your kind perusal.`,
    closing: 'Thank you,\nYours sincerely,\nXXX.',
    envelope: 'The Correspondent,\nABC Matric. Hr. Sec. School,\nRailway Feeder Road,\nRajapalayam – 626 117.',
    bioData: [
      ['Name', 'XXX'],
      ['Date of Birth', '[DD.MM.YYYY]'],
      ['Address', 'YYY'],
      ['Phone', '[PHONE NUMBER]'],
      ['Email', 'xxx@example.com'],
      ['Marital Status', 'Unmarried / Married'],
      ['Nationality', 'Indian'],
      ['Qualification', 'M.A., B.Ed.'],
      ['Hobbies', 'Reading'],
      ['Strengths', 'Good communication skills, Computer literate'],
      ['Languages Known', 'English, Tamil, Hindi'],
    ],
  },
  {
    id: 'complaint-juicer',
    title: 'Complaint — Replace Defective Juicer',
    tag: 'Formal · 5 Marks',
    subject: 'Replace Defective Juicer – Reg.',
    from: 'XXX,\nYYY.',
    to: 'The Manager,\n[SHOP NAME],\n[CITY].',
    salutation: 'Sir / Madam,',
    body: `I bought a juicer from your shop. It is not working properly. Kindly replace it at the earliest.

Details:
Problem          : Not working
Date of purchase : [DATE]
Receipt No.      : 120345
Model            : XYZ 120
Warranty         : 1 year`,
    closing: 'Thank you,\nYours faithfully,\nXXX.',
    envelope: 'The Manager,\n[SHOP NAME],\n[CITY].',
  },
  {
    id: 'enquiry-pilot',
    title: 'Enquiry — Pilot Course Details',
    tag: 'Formal · 5 Marks',
    subject: 'Enquiring about pilot course details – Reg.',
    from: 'XXX,\nYYY.',
    to: 'The Principal,\n[INSTITUTE NAME],\n[CITY].',
    salutation: 'Respected Sir / Madam,',
    body: `I wish to become a pilot and want to join the pilot course in your college. Kindly send me the following details:

• Duration of the course
• Fee structure
• Scholarships available
• Hostel facilities
• Placement details`,
    closing: 'Thank you,\nYours sincerely,\nXXX.',
    envelope: 'The Principal,\n[INSTITUTE NAME],\n[CITY].',
  },
  {
    id: 'informal-grandma',
    title: 'Personal Letter to Grandma',
    tag: 'Informal · 5 Marks',
    subject: '',
    from: 'YYY,\n[DATE].',
    to: '',
    salutation: 'Dear Grandma,',
    body: `I am fine here. How are you, Grandpa and everyone at home? I really enjoyed my stay in the village. I miss you very much, Grandma. I miss your stories, tasty food and caring words. Take good care of your health and convey my regards to all.`,
    closing: 'With love,\nXXX.',
    envelope: 'A. Raji,\n30, Kovil Street,\nMadurai – 625 106.',
  },
];
