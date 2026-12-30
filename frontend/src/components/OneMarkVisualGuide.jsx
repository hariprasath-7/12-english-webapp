import { useState } from 'react';
import { Eye, EyeOff, Volume2 } from 'lucide-react';

import { speakTamil } from '../utils/tts';

/**
 * Pure-additive visual cheat cards for One-Marks topics (other than Compound Words,
 * which already has PartsOfSpeechSheet). Uses clean color-coded blocks — zero clutter,
 * collapsible so strong students keep a compact screen.
 * Strictly zero English letters inside Tamil `tipTa` explanations.
 */
const TOPIC_GUIDES = {
  blended: {
    title: 'How Blended Words Work',
    titleTa: 'இரு சொற்களின் பகுதிகள் இணைந்து புதிய சொல் உருவாகும்',
    tipTa: 'முதல் சொல்லின் முன் பகுதியையும் இரண்டாம் சொல்லின் பின் பகுதியையும் சேர்க்கவும்.',
    blocks: [
      { left: 'break', leftCut: 'fast', right: 'unch', rightCut: 'l', result: 'brunch', meaningTa: 'காலை + மதிய உணவு' },
      { left: 'motor', leftCut: 'way', right: 'otel', rightCut: 'h', result: 'motel', meaningTa: 'சாலை ஓர விடுதி' },
    ],
  },
  clipped: {
    title: 'How Clipped Words Work',
    titleTa: 'பெரிய சொல்லின் பகுதியை வெட்டி எளிதாக்கும் சொற்கள்',
    tipTa: 'தேவையில்லாத பகுதியை வெட்டினால் சுருக்கமான அன்றாடச் சொல் கிடைக்கும்.',
    blocks: [
      { left: 'aero', leftCut: 'plane', right: '', rightCut: '', result: 'plane', meaningTa: 'விமானம்' },
      { left: 're', leftCut: 'frige', right: 'rator', rightCut: '', result: 'fridge', meaningTa: 'குளிர்பதனப் பெட்டி' },
    ],
  },
  prefix: {
    title: 'Prefix Puzzle Block (Front)',
    titleTa: 'சொல்லின் முன் சேரும் எழுத்துகள் முன்னொட்டு ஆகும்',
    tipTa: 'முன்னொட்டு சேர்ந்தால் சொல்லின் பொருள் எதிர் அல்லது புதிய பொருளாக மாறும்.',
    pills: [
      { add: 'un-', root: 'happy', out: 'unhappy', ta: 'மகிழ்ச்சியற்ற' },
      { add: 'dis-', root: 'honest', out: 'dishonest', ta: 'நேர்மையற்ற' },
      { add: 'im-', root: 'possible', out: 'impossible', ta: 'முடியாத' },
    ],
  },
  suffix: {
    title: 'Suffix Puzzle Block (End)',
    titleTa: 'சொல்லின் பின் சேரும் எழுத்துகள் பின்னொட்டு ஆகும்',
    tipTa: 'பின்னொட்டு சொல்லின் இலக்கண வகையை மாற்ற உதவும்.',
    pills: [
      { root: 'kind', add: '-ness', out: 'kindness', ta: 'கருணை' },
      { root: 'beauty', add: '-ful', out: 'beautiful', ta: 'அழகான' },
      { root: 'manage', add: '-ment', out: 'management', ta: 'மேலாண்மை' },
    ],
  },
  syllabification: {
    title: 'Clap & Count Syllables',
    titleTa: 'கை தட்டி அசைகளை எளிதாக எண்ணலாம்',
    tipTa: 'ஒவ்வொரு உயிர் ஒலியும் ஒரு கை தட்டலாகும்; அதை எண்ணி விடையைத் தேர்ந்தெடுக்கவும்.',
    claps: [
      { word: 'book', parts: ['book'], count: '1 அசை (ஓரசை)' },
      { word: 'teacher', parts: ['tea', 'cher'], count: '2 அசை (ஈரசை)' },
      { word: 'beautiful', parts: ['beau', 'ti', 'ful'], count: '3 அசை (மூவசை)' },
      { word: 'education', parts: ['e', 'du', 'ca', 'tion'], count: '4 அசை (நாலசை)' },
    ],
  },
  singular_plural: {
    title: 'One vs Many Pattern',
    titleTa: 'ஒருமைக்கும் பன்மைக்கும் உள்ள எளிய மாற்றங்கள்',
    tipTa: 'சில சொற்களின் கடைசி எழுத்து மாறும்; சில சொற்கள் மாறவே மாறாது.',
    pills: [
      { root: 'child (1)', add: '→', out: 'children (பல)', ta: 'குழந்தைகள்' },
      { root: 'criterion (1)', add: '→', out: 'criteria (பல)', ta: 'அளவுகோல்கள்' },
      { root: 'sheep (1)', add: '→', out: 'sheep (பல)', ta: 'ஆடுகள் (மாறாது)' },
    ],
  },
  british_american: {
    title: 'UK vs US Same Thing',
    titleTa: 'ஒரே பொருளுக்கு இரு வேறு நாடுகளின் சொற்கள்',
    tipTa: 'பிரிட்டிஷ் மற்றும் அமெரிக்க இணைச் சொற்களை ஜோடியாக நினைவில் கொள்ளவும்.',
    pills: [
      { root: 'UK: lift', add: '↔', out: 'US: elevator', ta: 'மின் தூக்கி' },
      { root: 'UK: pavement', add: '↔', out: 'US: sidewalk', ta: 'நடைபாதை' },
      { root: 'UK: colour', add: '↔', out: 'US: color', ta: 'நிறம்' },
    ],
  },
  relative_pronoun: {
    title: 'Easy Relative Pronoun Picker',
    titleTa: 'முன் உள்ள பெயர்ச்சொல்லைப் பார்த்துத் தேர்ந்தெடுக்கவும்',
    tipTa: 'மனிதரா, பொருளா, இடமா, உடைமையா என்று பார்த்துப் பொருத்தவும்.',
    pills: [
      { root: 'Person', add: '→', out: 'who / whom', ta: 'மனிதர்களுக்கு' },
      { root: 'Thing / Animal', add: '→', out: 'which / that', ta: 'பொருள் மற்றும் விலங்கு' },
      { root: 'Belonging / Place', add: '→', out: 'whose / where', ta: 'உடைமை மற்றும் இடம்' },
    ],
  },
  idiom: {
    title: 'Hidden Meaning Picture',
    titleTa: 'நேரடி அர்த்தம் அல்ல; மறைமுக அர்த்தத்தை நினைவில் கொள்ளவும்',
    tipTa: 'மரபுத்தொடரைக் காட்சியாகக் கற்பனை செய்தால் எளிதாக நினைவு நிற்கும்.',
    pills: [
      { root: 'Once in a blue moon', add: '→', out: 'Very rarely', ta: 'மிக அரிதாக' },
      { root: 'Under the weather', add: '→', out: 'Feeling sick', ta: 'உடல்நலக் குறைவு' },
    ],
  },
  phrasal_verb: {
    title: 'Verb + Small Word = New Meaning',
    titleTa: 'வினைச்சொல் மற்றும் சிறிய சொல் சேர்ந்து புதிய பொருள் தரும்',
    tipTa: 'பின்னாலே வரும் சிறிய சொல்லைக் கவனித்தால் பொருள் மாறுவது புரியும்.',
    pills: [
      { root: 'give up', add: '=', out: 'stop trying', ta: 'விட்டுவிடுதல்' },
      { root: 'put off', add: '=', out: 'postpone', ta: 'தள்ளிவைத்தல்' },
      { root: 'look after', add: '=', out: 'take care', ta: 'கவனித்துக்கொள்ளல்' },
    ],
  },
  polite: {
    title: 'Soft & Polite English',
    titleTa: 'கடுமையான சொல்லுக்குப் பதில் மென்மையான சொல்',
    tipTa: 'பிறர் மனம் நோகாமல் சொல்லப் பயன்படுத்தும் மரியாதையான சொற்கள்.',
    pills: [
      { root: 'old', add: '→', out: 'senior citizen', ta: 'முதியவர்' },
      { root: 'poor', add: '→', out: 'underprivileged', ta: 'பொருளாதாரம் குறைந்தவர்' },
    ],
  },
  foreign: {
    title: 'Borrowed World Words',
    titleTa: 'பிற மொழிகளில் இருந்து ஆங்கிலத்தில் கலந்த சொற்கள்',
    tipTa: 'அன்றாடச் செய்திகளிலும் பள்ளிப் பாடங்களிலும் வரும் முக்கியப் பிறமொழிச் சொற்கள்.',
    pills: [
      { root: 'bon voyage', add: '→', out: 'happy journey', ta: 'இனிய பயணம்' },
      { root: 'resume', add: '→', out: 'bio-data / summary', ta: 'சுயவிவரம்' },
    ],
  },
  definition: {
    title: 'One Word for a Long Meaning',
    titleTa: 'நீண்ட விளக்கத்திற்கு ஒரே சொல்',
    tipTa: 'சொல்லின் கடைசிப் பகுதியைப் பார்த்தால் எளிதில் அடையாளம் காணலாம்.',
    pills: [
      { root: '-phobia', add: '=', out: 'fear of', ta: 'பயம்' },
      { root: '-logy', add: '=', out: 'study of', ta: 'படிப்பு, அறிவியல்' },
      { root: '-ist', add: '=', out: 'person who', ta: 'செய்பவர்' },
    ],
  },
  abbreviation: {
    title: 'First Letters = Short Form',
    titleTa: 'ஒவ்வொரு சொல்லின் முதல் எழுத்தைச் சேர்த்து உருவாக்கப்படுகிறது',
    tipTa: 'ஒவ்வொரு எழுத்துக்கும் தொடர்புடைய துறையை நினைவில் வைத்தால் தவறு வராது.',
    pills: [
      { root: 'I · E · L · T · S', add: '→', out: 'English Exam', ta: 'ஆங்கிலத் தகுதித் தேர்வு' },
      { root: 'G · S · T', add: '→', out: 'Tax System', ta: 'சரக்கு மற்றும் சேவை வரி' },
    ],
  },
};

export default function OneMarkVisualGuide({ topic }) {
  const [open, setOpen] = useState(true);
  const guide = TOPIC_GUIDES[topic];
  if (!guide) return null;

  return (
    <div className="mb-4 rounded-2xl border border-brand-200 bg-brand-50/50 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-brand-900">Visual Rule Card · {guide.title}</p>
          <p className="text-[11px] font-bold text-ink-soft">{guide.titleTa}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => speakTamil(guide.tipTa)}
            className="inline-flex items-center gap-1 rounded-full border border-sun-300 bg-sun-50 px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-sun-100"
          >
            <Volume2 size={12} aria-hidden="true" /> தமிழ்
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-bold text-ink-soft hover:bg-paper"
          >
            {open ? <EyeOff size={12} aria-hidden="true" /> : <Eye size={12} aria-hidden="true" />}
            {open ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-3 space-y-2">
          {guide.blocks && (
            <div className="grid gap-2 sm:grid-cols-2">
              {guide.blocks.map((b) => (
                <div
                  key={b.result}
                  className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold"
                >
                  <span className="rounded bg-brand-100 px-1.5 py-0.5 text-brand-900">{b.left}</span>
                  {b.leftCut && <span className="text-rose-400 line-through">{b.leftCut}</span>}
                  {b.rightCut && <span className="text-rose-400 line-through">{b.rightCut}</span>}
                  {b.right && <span className="rounded bg-mint-100 px-1.5 py-0.5 text-mint-900">{b.right}</span>}
                  <span className="text-ink-muted">=</span>
                  <span className="rounded bg-sun-200 px-2 py-0.5 font-extrabold text-ink">{b.result}</span>
                  <span className="w-full text-[11px] font-semibold text-ink-soft">{b.meaningTa}</span>
                </div>
              ))}
            </div>
          )}

          {guide.claps && (
            <div className="grid gap-2 sm:grid-cols-2">
              {guide.claps.map((c) => (
                <div key={c.word} className="rounded-xl border border-line bg-white px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {c.parts.map((pt, i) => (
                      <span
                        key={`${c.word}-${i}`}
                        className="rounded-lg bg-brand-100 px-2 py-0.5 text-xs font-extrabold text-brand-900"
                      >
                        {pt}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] font-bold text-ink-soft">
                    {c.parts.length} × clap · {c.count}
                  </p>
                </div>
              ))}
            </div>
          )}

          {guide.pills && (
            <div className="flex flex-wrap gap-2">
              {guide.pills.map((p) => (
                <div
                  key={`${p.root}-${p.out}`}
                  className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold"
                >
                  <span className="rounded bg-brand-100 px-1.5 py-0.5 text-brand-900">{p.root}</span>
                  <span className="text-sun-700">{p.add}</span>
                  <span className="rounded bg-mint-100 px-1.5 py-0.5 text-mint-900">{p.out}</span>
                  <span className="text-[11px] font-semibold text-ink-soft">({p.ta})</span>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] font-semibold text-ink-soft">{guide.tipTa}</p>
        </div>
      )}
    </div>
  );
}
