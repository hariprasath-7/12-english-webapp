import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  BookText,
  CheckCircle2,
  FileText,
  GitBranch,
  GraduationCap,
  Headphones,
  Keyboard,
  Layers,
  PenTool,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

import { useAuth } from '../../features/auth/AuthContext';
import { Badge, Button, Card } from '../../components/ui';

const HARD_SOURCES = [
  { key: 'padikkalam_onemarks_v1', label: 'One-Marks', to: '/one-marks', tone: 'brand' },
  { key: 'padikkalam_prose_qa_v1', label: 'Prose Q&A', to: '/prose-qa', tone: 'mint' },
  { key: 'padikkalam_grammar_v1', label: 'Grammar', to: '/grammar', tone: 'sun' },
  { key: 'padikkalam_spot_errors_v1', label: 'Spot Errors', to: '/spot-errors', tone: 'rose' },
  { key: 'padikkalam_proverbs_v1', label: 'Proverbs', to: '/proverbs', tone: 'brand' },
];

function readProgressStore(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      mastered: Array.isArray(parsed.mastered) ? parsed.mastered.length : 0,
      hard: Array.isArray(parsed.hard) ? parsed.hard.length : 0,
    };
  } catch {
    return { mastered: 0, hard: 0 };
  }
}

const DAILY_STEPS = [
  {
    step: 'Step 1',
    time: '3 min',
    title: 'Learn 5 Easy Synonyms',
    ta: 'முதலில் 5 எளிய ஒத்தசொற்களைக் கேட்டுப் பழகுங்கள்.',
    to: '/synonyms',
    cta: 'Start Synonyms',
    icon: Headphones,
    strip: 'bg-brand-500',
  },
  {
    step: 'Step 2',
    time: '3 min',
    title: 'One-Marks or Spot Errors',
    ta: 'ஒரு மதிப்பெண் அல்லது பிழை திருத்தத்தில் 5 கேள்விகள்.',
    to: '/spot-errors',
    cta: 'Tap & Fix Errors',
    icon: AlertTriangle,
    strip: 'bg-mint-500',
  },
  {
    step: 'Step 3',
    time: '4 min',
    title: 'Read 1 Short Q&A or Proverb',
    ta: 'ஒரு சிறு வினா-விடை அல்லது பழமொழியைப் படியுங்கள்.',
    to: '/prose-qa',
    cta: 'Open Prose Q&A',
    icon: BookText,
    strip: 'bg-sun-400',
  },
];

const MARK_GROUPS = [
  {
    title: '1-Mark Section',
    ta: 'அதிக மதிப்பெண் எளிதில் பெற',
    tone: 'brand',
    links: [
      { to: '/synonyms', label: 'Synonyms', desc: '109 PDF words', icon: Headphones },
      { to: '/antonyms', label: 'Antonyms', desc: '60 opposite pairs', icon: ArrowLeftRight },
      { to: '/one-marks', label: 'One-Marks Hub', desc: '535 items · 15 topics', icon: Layers },
      { to: '/spelling', label: 'Spelling Test', desc: 'Synonyms, Antonyms & One-Marks', icon: Keyboard },
    ],
  },
  {
    title: '2-Mark & Error Spotting',
    ta: 'பாடப் பகுதி & இலக்கணம்',
    tone: 'mint',
    links: [
      { to: '/poetry', label: 'Poem Q&A & ERC', desc: '93 items · 6 poems', icon: Sparkles },
      { to: '/prose-qa', label: 'Prose Q&A', desc: '94 items · Units 1–6', icon: BookText },
      { to: '/grammar', label: 'Grammar 2-Marks', desc: '59 rules & sentences', icon: GitBranch },
      { to: '/spot-errors', label: 'Spot the Errors', desc: '146 clean PDF items', icon: AlertTriangle },
    ],
  },
  {
    title: '3 & 5-Mark Writing',
    ta: 'எழுதுதல் & கட்டுரைகள்',
    tone: 'sun',
    links: [
      { to: '/writing', label: 'Writing Guides', desc: 'Process, Notice, Letters', icon: PenTool },
      { to: '/proverbs', label: 'Proverbs Hub (PYQ)', desc: '35 proverbs · 12 Board', icon: BookOpen },
      { to: '/paragraphs', label: '5-Mark Paragraphs', desc: 'Prose, Poem, Supp.', icon: FileText },
      { to: '/pyq', label: 'PYQ Papers', desc: '2022–2026 Board (90m)', icon: GraduationCap },
      { to: '/cheat-sheets', label: 'Visual Cheat Sheets', desc: '12 posters & formats', icon: Sparkles },
    ],
  },
];

export default function HomePage() {
  const { user } = useAuth();
  const firstName = (user?.full_name || 'Student').split(/\s+/)[0];

  const stats = useMemo(() => {
    const bySource = HARD_SOURCES.map((src) => ({ ...src, ...readProgressStore(src.key) }));
    const totalHard = bySource.reduce((sum, s) => sum + s.hard, 0);
    const totalMastered = bySource.reduce((sum, s) => sum + s.mastered, 0);
    return { bySource, totalHard, totalMastered };
  }, []);

  return (
    <div className="animate-fade-up space-y-6">
      {/* Friendly Hero — dark midnight ink section (never overridden by Card's bg-white) */}
      <section className="overflow-hidden rounded-3xl bg-ink p-6 text-white shadow-soft sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-extrabold tracking-widest text-sun-400 uppercase">Today&apos;s Plan</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Hi {firstName}! Ready to learn?
            </h1>
            <p className="mt-1.5 text-sm text-white/80">
              Just 10 easy minutes a day. Follow these 3 small steps — no rush, no confusion.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 rounded-2xl bg-white/12 px-4 py-3">
            <CheckCircle2 size={22} className="text-mint-400" aria-hidden="true" />
            <div>
              <p className="text-lg font-extrabold leading-none text-white">{stats.totalMastered}</p>
              <p className="text-[11px] font-semibold text-white/75">Mastered locally</p>
            </div>
          </div>
        </div>
      </section>

      {/* Today's 3 Easy Steps */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-ink">Today&apos;s 3 Easy Steps</h2>
            <p className="text-xs font-medium text-ink-soft">இன்றைய 3 எளிய படிகள்</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {DAILY_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="flex flex-col overflow-hidden p-0">
                <div className={`h-1.5 w-full ${item.strip}`} />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between">
                    <Badge tone="brand">
                      {item.step} · {item.time}
                    </Badge>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-paper text-ink">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-extrabold text-ink">{item.title}</h3>
                  <p className="mt-1 flex-1 text-xs font-medium text-ink-soft">{item.ta}</p>
                  <Link to={item.to} className="mt-4">
                    <Button variant="primary" size="sm" className="w-full justify-between">
                      <span>{item.cta}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Revise My Hard Items */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <RotateCcw size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-ink">Revise My Hard Items</h2>
              <p className="text-xs font-medium text-ink-soft">
                {stats.totalHard > 0
                  ? `You have ${stats.totalHard} item${stats.totalHard === 1 ? '' : 's'} marked Hard across your modules.`
                  : 'Tap "Hard" on any card while studying and it will appear right here for quick revision!'}
              </p>
            </div>
          </div>
          {stats.totalHard > 0 && <Badge tone="rose">{stats.totalHard} to revise</Badge>}
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {stats.bySource.map((src) => (
            <Link
              key={src.key}
              to={src.to}
              className="flex items-center justify-between rounded-xl border border-line bg-paper/50 px-3.5 py-2.5 transition hover:border-brand-300 hover:bg-brand-50/40"
            >
              <div>
                <p className="text-xs font-extrabold text-ink">{src.label}</p>
                <p className="text-[11px] font-medium text-ink-soft">{src.mastered} mastered</p>
              </div>
              <Badge tone={src.hard > 0 ? 'rose' : 'mint'}>{src.hard > 0 ? `${src.hard} Hard` : 'Clean'}</Badge>
            </Link>
          ))}
        </div>
      </Card>

      {/* Exam Marks Map */}
      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-ink">Study by Exam Marks</h2>
        <div className="space-y-4">
          {MARK_GROUPS.map((group) => (
            <Card key={group.title} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-ink">{group.title}</h3>
                  <p className="text-xs text-ink-soft">{group.ta}</p>
                </div>
                <Badge tone={group.tone}>{group.links.length} modules</Badge>
              </div>
              <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {group.links.map((l) => {
                  const Icon = l.icon;
                  return (
                    <Link
                      key={l.to}
                      to={l.to}
                      className="flex items-center gap-3 rounded-xl border border-line bg-paper/40 p-3 transition hover:border-brand-300 hover:bg-brand-50/40"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-ink shadow-xs">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-ink">{l.label}</p>
                        <p className="truncate text-[11px] text-ink-soft">{l.desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
