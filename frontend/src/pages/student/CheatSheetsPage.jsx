import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  FileText,
  Layers,
  Printer,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';

import { Badge, Button, Card } from '../../components/ui';
import OneMarkVisualGuide from '../../components/OneMarkVisualGuide';
import WritingLayoutDiagram from '../../components/WritingLayoutDiagram';
import { POEM_VISUALS, PROSE_VISUALS } from '../../data/lessonVisuals';
import { speakSequence } from '../../utils/tts';
import { cn } from '../../utils/cn';

const SECTIONS = [
  { id: 'all', label: 'All Posters' },
  { id: 'prose', label: '6 Prose Units' },
  { id: 'poems', label: '6 Poems' },
  { id: 'onemarks', label: 'One-Marks Rules' },
  { id: 'writing', label: 'Writing Formats' },
];

const ONE_MARK_KEYS = [
  'abbreviation',
  'blended',
  'clipped',
  'prefix',
  'suffix',
  'syllabification',
  'singular_plural',
  'british_american',
  'relative_pronoun',
  'idiom',
  'phrasal_verb',
  'polite',
  'foreign',
  'definition',
];

function LessonPosterGrid({ title, subtitle, visuals, to, badgeLabel }) {
  return (
    <section className="space-y-3 break-inside-avoid">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-ink">{title}</h2>
          <p className="text-xs font-semibold text-ink-soft">{subtitle}</p>
        </div>
        <Link
          to={to}
          className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-700 hover:underline print:hidden"
        >
          Practice now <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(visuals).map(([num, item]) => (
          <Card key={num} className="overflow-hidden p-0">
            <img
              src={item.image}
              alt={item.title}
              loading="lazy"
              className="h-32 w-full object-cover"
            />
            <div className="space-y-1.5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <Badge tone="brand">
                  {badgeLabel} {num}
                </Badge>
                <span className="text-[11px] font-bold text-ink-muted">{item.authorTa}</span>
              </div>
              <h3 className="text-sm font-extrabold text-ink">{item.title}</h3>
              <p className="text-xs font-bold text-brand-700">{item.titleTa}</p>
              <p className="text-[11px] leading-relaxed font-medium text-ink-soft">{item.summaryTa}</p>
              <div className="flex items-start justify-between gap-2 rounded-xl bg-sun-50 px-2.5 py-1.5">
                <span className="text-[11px] font-bold text-ink">{item.memoryTipTa}</span>
                <button
                  type="button"
                  onClick={() =>
                    speakSequence([
                      { text: item.titleTa, lang: 'ta' },
                      { text: item.summaryTa, lang: 'ta' },
                    ])
                  }
                  className="shrink-0 rounded-full bg-white p-1 text-ink shadow-xs hover:bg-sun-100 print:hidden"
                  aria-label={`Listen Tamil summary for ${item.title}`}
                >
                  <Volume2 size={12} aria-hidden="true" />
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default function CheatSheetsPage() {
  const [section, setSection] = useState('all');
  const show = (id) => section === 'all' || section === id;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-14">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone="sun">Morning-of-Exam Revision Poster</Badge>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Visual Cheat Sheets <span className="text-brand-600">(தமிழ் + படங்கள்)</span>
          </h1>
          <p className="mt-1 text-sm font-medium text-ink-soft">
            One calm printable page with all 12 story scenes, One-Mark rule blocks, and 5-Mark writing formats.
          </p>
        </div>
        <Button variant="secondary" onClick={() => window.print()} className="shrink-0 print:hidden">
          <Printer size={15} aria-hidden="true" /> Print / Save PDF
        </Button>
      </div>

      {/* Exam Pass Ladder Quick Strip */}
      <section className="rounded-3xl bg-ink p-5 text-white shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy size={22} className="text-sun-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-extrabold tracking-wider text-sun-400 uppercase">Easy Pass Target</p>
              <p className="text-sm font-bold text-white">
                35 / 90 = Pass · 50 / 90 = Safe Zone · 70+ / 90 = Star Score!
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-extrabold">
            <span className="rounded-full bg-white/12 px-3 py-1">Part I: 20m</span>
            <span className="rounded-full bg-white/12 px-3 py-1">Part II: 14m</span>
            <span className="rounded-full bg-white/12 px-3 py-1">Part III: 21m</span>
            <span className="rounded-full bg-white/12 px-3 py-1">Part IV: 35m</span>
          </div>
        </div>
      </section>

      {/* Section Filter Pills */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            className={cn(
              'rounded-xl border px-3 py-1.5 text-xs font-extrabold transition',
              section === s.id
                ? 'border-ink bg-ink text-white'
                : 'border-line bg-white text-ink-soft hover:border-brand-300',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {show('prose') && (
        <LessonPosterGrid
          title="6 Prose Units — Story Pictures"
          subtitle="ஆறு உரைநடைப் பாடங்களின் எளிய கதைப் படங்கள் மற்றும் நினைவுக் குறிப்புகள்"
          visuals={PROSE_VISUALS}
          to="/prose-qa"
          badgeLabel="Unit"
        />
      )}

      {show('poems') && (
        <LessonPosterGrid
          title="6 Poems — Memory Pictures"
          subtitle="ஆறு கவிதைகளின் எளிய காட்சிப் படங்கள் மற்றும் ஆசிரியர் பெயர்கள்"
          visuals={POEM_VISUALS}
          to="/poetry"
          badgeLabel="Poem"
        />
      )}

      {show('onemarks') && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers size={18} className="text-brand-600" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-extrabold text-ink">One-Marks Visual Rule Cards</h2>
                <p className="text-xs font-semibold text-ink-soft">
                  ஒரு மதிப்பெண் பகுதிகளின் எளிய விதி அட்டைகள் (வண்ணக் குறிப்புகளுடன்)
                </p>
              </div>
            </div>
            <Link
              to="/one-marks"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-700 hover:underline print:hidden"
            >
              Open One-Marks Hub <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {ONE_MARK_KEYS.map((key) => (
              <OneMarkVisualGuide key={key} topic={key} />
            ))}
          </div>
        </section>
      )}

      {show('writing') && (
        <section className="space-y-3 break-inside-avoid">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText size={18} className="text-brand-600" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-extrabold text-ink">5-Mark Writing Format Maps</h2>
                <p className="text-xs font-semibold text-ink-soft">
                  கடிதம், அறிவிப்பு, சுயவிவரம் மற்றும் சுருக்கக் குறிப்பின் வரைபட வடிவமைப்பு
                </p>
              </div>
            </div>
            <Link
              to="/writing"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-700 hover:underline print:hidden"
            >
              Open Writing Guides <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <WritingLayoutDiagram />
        </section>
      )}

      {/* Quick jump footer */}
      <Card className="flex flex-wrap items-center justify-between gap-3 bg-brand-50/50 p-4 print:hidden">
        <div className="flex items-center gap-2 text-xs font-bold text-ink">
          <Sparkles size={15} className="text-brand-600" aria-hidden="true" />
          <span>Ready to test yourself on real board papers?</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/pyq">
            <Button size="sm">
              <BookOpen size={14} aria-hidden="true" /> Try PYQ Easy Pass Ladder →
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
