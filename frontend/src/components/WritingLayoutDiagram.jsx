import { useState } from 'react';
import { LayoutTemplate, Volume2 } from 'lucide-react';

import { speakTamil } from '../utils/tts';
import { cn } from '../utils/cn';

const LAYOUTS = [
  {
    id: 'notice',
    label: 'Notice Box',
    labelTa: 'அறிவிப்புப் பெட்டி',
    tipTa: 'அறிவிப்பு எப்போதும் ஒரு கட்டத்திற்குள் (பெட்டிக்குள்) இருக்க வேண்டும்.',
    rows: [
      { name: 'SCHOOL NAME', ta: 'பள்ளியின் பெயர் (நடுவில், பெரிய எழுத்து)', tone: 'bg-brand-100 text-brand-900' },
      { name: 'NOTICE · DATE', ta: 'தலைப்பு மற்றும் தேதி', tone: 'bg-sun-100 text-ink' },
      { name: 'EVENT DETAILS', ta: 'என்ன? எங்கே? எப்போது? (3–4 வரிகள்)', tone: 'bg-paper text-ink' },
      { name: 'NAME & DESIGNATION', ta: 'கையொப்பம் மற்றும் பதவி', tone: 'bg-mint-100 text-mint-900' },
    ],
  },
  {
    id: 'letter',
    label: 'Formal Letter',
    labelTa: 'அலுவலகக் கடிதம்',
    tipTa: 'அனுப்புநர், பெறுநர், பொருள், செய்தி, நன்றி என்ற வரிசையைப் பின்பற்றினால் முழு மதிப்பெண் உறுதி.',
    rows: [
      { name: 'FROM / TO', ta: 'அனுப்புநர் மற்றும் பெறுநர் முகவரி', tone: 'bg-brand-100 text-brand-900' },
      { name: 'SIR / SUBJECT', ta: 'மதிப்பிற்குரிய ஐயா + சுருக்கமான பொருள்', tone: 'bg-sun-100 text-ink' },
      { name: 'BODY (2 short paras)', ta: 'பிரச்சினை + வேண்டுகோள் (எளிய வாக்கியங்கள்)', tone: 'bg-paper text-ink' },
      { name: 'THANK YOU + YOURS FAITHFULLY', ta: 'நன்றி மற்றும் கையொப்பம்', tone: 'bg-mint-100 text-mint-900' },
    ],
  },
  {
    id: 'biodata',
    label: 'Bio-Data',
    labelTa: 'சுயவிவரம்',
    tipTa: 'தனிப்பட்ட தகவல்கள், கல்வித் தகுதி, அனுபவம், உறுதிமொழி எனத் தெளிவான அட்டவணையில் எழுதவும்.',
    rows: [
      { name: 'NAME · DOB · ADDRESS', ta: 'பெயர், பிறந்த தேதி, முகவரி', tone: 'bg-brand-100 text-brand-900' },
      { name: 'QUALIFICATION TABLE', ta: 'படிப்பு, பள்ளி/கல்லூரி, ஆண்டு, மதிப்பெண்', tone: 'bg-sun-100 text-ink' },
      { name: 'SKILLS & EXPERIENCE', ta: 'திறன்கள் மற்றும் பணி அனுபவம்', tone: 'bg-paper text-ink' },
      { name: 'DECLARATION', ta: 'உண்மை உறுதிமொழி + கையொப்பம்', tone: 'bg-mint-100 text-mint-900' },
    ],
  },
  {
    id: 'summary',
    label: 'Note / Summary',
    labelTa: 'சுருக்கக் குறிப்பு',
    tipTa: 'முதல் நகல், அடித்தல், இறுதி நகல், சொற்களின் எண்ணிக்கை என 4 பாகம் கட்டாயம்.',
    rows: [
      { name: 'TITLE', ta: 'பொருத்தமான தலைப்பு', tone: 'bg-brand-100 text-brand-900' },
      { name: 'ROUGH COPY', ta: 'முதல் நகல் (குறுக்குக் கோடு இட்டு அடிக்கவும்)', tone: 'bg-rose-50 text-rose-900' },
      { name: 'FAIR COPY', ta: 'இறுதி நகல் (சுருக்கமாக எழுதவும்)', tone: 'bg-mint-100 text-mint-900' },
      { name: 'WORD COUNT', ta: 'கொடுக்கப்பட்ட சொற்கள் / எழுதிய சொற்கள்', tone: 'bg-sun-100 text-ink' },
    ],
  },
];

export default function WritingLayoutDiagram() {
  const [activeId, setActiveId] = useState('notice');
  const active = LAYOUTS.find((l) => l.id === activeId) || LAYOUTS[0];

  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LayoutTemplate size={18} className="text-brand-600" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-extrabold text-ink">Visual Format Map (5 Marks)</h2>
            <p className="text-[11px] font-semibold text-ink-soft">படம் போல் வடிவமைப்பை நினைவில் கொள்ளுங்கள்</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => speakTamil(active.tipTa)}
          className="inline-flex items-center gap-1 rounded-full border border-sun-300 bg-sun-50 px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-sun-100"
        >
          <Volume2 size={12} aria-hidden="true" /> தமிழ்
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {LAYOUTS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setActiveId(l.id)}
            className={cn(
              'rounded-xl border px-3 py-1.5 text-xs font-bold transition',
              activeId === l.id
                ? 'border-ink bg-ink text-white'
                : 'border-line bg-paper text-ink-soft hover:border-brand-300',
            )}
          >
            {l.label} <span className="opacity-75">· {l.labelTa}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-2 rounded-2xl border-2 border-dashed border-ink/25 bg-paper/40 p-3">
        {active.rows.map((r, i) => (
          <div key={r.name} className={cn('flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2', r.tone)}>
            <span className="text-xs font-extrabold">
              {i + 1}. {r.name}
            </span>
            <span className="text-[11px] font-bold opacity-90">{r.ta}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs font-semibold text-ink-soft">{active.tipTa}</p>
    </div>
  );
}
