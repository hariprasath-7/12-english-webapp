import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  Headphones,
  ListChecks,
  Mail,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';

import {
  LETTER_TEMPLATES,
  NOTICE_CHECKLIST,
  PROCESSES,
  PROVERBS,
  SUMMARY_SAMPLE,
  SUMMARY_STEPS,
} from '../../data/writingGuides';
import { Badge, Button, Card } from '../../components/ui';
import MatchQuiz from '../../components/MatchQuiz';
import WritingLayoutDiagram from '../../components/WritingLayoutDiagram';
import VoiceControls from '../../components/VoiceControls';
import TravelAudioPlayer from '../../components/TravelAudioPlayer';
import {
  getSavedAutoPlay,
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioPriority,
  setSavedVoiceSpeed,
  speakAnswerThenTamil,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import { cn } from '../../utils/cn';

const TABS = [
  { id: 'proverbs', label: 'Proverbs (25)', icon: Sparkles },
  { id: 'process', label: 'Process Order (3)', icon: ListChecks },
  { id: 'notice', label: 'Notice Box', icon: FileText },
  { id: 'summary', label: 'Summary & Notes', icon: BookOpen },
  { id: 'letters', label: 'Letters & Bio-Data', icon: Mail },
];

function shuffleDeterministically(arr, seed) {
  const copy = arr.map((text, origIdx) => ({ text, origIdx }));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = (seed * (i + 3) + 1) % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Ensure it's not already in exact sorted order
  if (copy.every((x, i) => x.origIdx === i) && copy.length > 1) {
    [copy[0], copy[1]] = [copy[1], copy[0]];
  }
  return copy;
}

export default function WritingGuidesPage() {
  const [tab, setTab] = useState('proverbs');
  const [speed, setSpeed] = useState(getSavedVoiceSpeed);
  const [voiceName, setVoiceName] = useState(getSavedVoiceName);
  const [autoPlay, setAutoPlay] = useState(getSavedAutoPlay);
  const [travelOpen, setTravelOpen] = useState(false);

  // Proverbs state
  const [provMode, setProvMode] = useState('cards'); // 'cards' | 'quiz' | 'match'
  const [provIdx, setProvIdx] = useState(0);
  const [provPicked, setProvPicked] = useState(null);
  const [provScore, setProvScore] = useState({ right: 0, wrong: 0 });

  // Process Order state
  const [procId, setProcId] = useState(PROCESSES[0].id);
  const activeProc = useMemo(() => PROCESSES.find((p) => p.id === procId) || PROCESSES[0], [procId]);
  const [orderItems, setOrderItems] = useState(() => shuffleDeterministically(PROCESSES[0].steps, 2));
  const [procChecked, setProcChecked] = useState(false);

  // Notice Builder state
  const [noticeSchool, setNoticeSchool] = useState('ABC School, Chennai');
  const [noticeDate, setNoticeDate] = useState('30th March 2026');
  const [noticeTitle, setNoticeTitle] = useState('Dramatics Competition – Audition');
  const [noticeBody, setNoticeBody] = useState(
    'An Inter-School Dramatics Competition audition will be held on 5th April at 10.00 a.m. in the School Auditorium. Interested XII Std students may give their names on or before 2nd April.',
  );
  const [noticeName, setNoticeName] = useState('Roopa');
  const [noticeRole, setNoticeRole] = useState('Cultural Secretary');

  // Letter state
  const [letterId, setLetterId] = useState(LETTER_TEMPLATES[0].id);
  const [letterDate, setLetterDate] = useState('28.12.2026');
  const [copiedId, setCopiedId] = useState(null);

  const handleSpeedChange = useCallback((next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  }, []);

  useEffect(() => () => stopSpeaking(), []);

  const switchProc = (id) => {
    const next = PROCESSES.find((p) => p.id === id) || PROCESSES[0];
    setProcId(id);
    setOrderItems(shuffleDeterministically(next.steps, next.title.length));
    setProcChecked(false);
  };

  const moveStep = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= orderItems.length) return;
    setOrderItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setProcChecked(false);
  };

  const procAllRight = orderItems.every((item, idx) => item.origIdx === idx);

  const activeLetter = useMemo(
    () => LETTER_TEMPLATES.find((l) => l.id === letterId) || LETTER_TEMPLATES[0],
    [letterId],
  );
  const formatLetterText = (l) => {
    const body = l.body.replaceAll('[DATE]', letterDate);
    return [
      l.from ? `From\n${l.from}` : '',
      l.to ? `To\n${l.to}` : '',
      l.salutation,
      l.subject ? `Sub: ${l.subject}` : '',
      body,
      l.closing,
      l.envelope ? `\nAddress on the envelope\nTo\n${l.envelope}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  };

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard denial in restricted contexts
    }
  };

  const travelItems = useMemo(
    () =>
      PROVERBS.map((p) => ({
        word: p.proverb,
        answerLabel: p.meaningEn,
        answerList: [p.meaningEn],
        answerSpeech: p.meaningEn,
        tamil: p.meaningTa,
        example: '',
      })),
    [],
  );

  const currentProv = PROVERBS[provIdx];

  useEffect(() => {
    const items = [];
    for (const p of [PROVERBS[provIdx], PROVERBS[provIdx + 1]]) {
      if (!p) continue;
      if (p.proverb) items.push({ text: p.proverb, lang: 'en' });
      if (p.meaningEn) items.push({ text: p.meaningEn, lang: 'en' });
      if (p.meaningTa) items.push({ text: p.meaningTa, lang: 'ta' });
    }
    if (items.length) preloadAudioPriority(items, { voiceName });
  }, [provIdx, voiceName]);

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-widest text-brand-700 uppercase">
            3 &amp; 5-Mark Writing Guides · PDF P35–37 &amp; P41–45
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Writing Guides</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Hands-on templates, step-order games, and Tamil proverb cards so you never forget the format.
          </p>
        </div>
        <Button variant={travelOpen ? 'primary' : 'soft'} onClick={() => setTravelOpen((o) => !o)} className="shrink-0">
          <Headphones size={16} aria-hidden="true" />
          {travelOpen ? 'Close Listen' : 'Listen Proverbs 3×'}
        </Button>
      </div>

      {travelOpen && (
        <TravelAudioPlayer
          title="Proverbs · PDF P36–37"
          items={travelItems}
          speed={speed}
          voiceName={voiceName}
          defaultRepeat={3}
          onClose={() => setTravelOpen(false)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-xs">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setTab(t.id);
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition',
                  tab === t.id ? 'bg-ink text-white' : 'text-ink-soft hover:bg-paper hover:text-ink',
                )}
              >
                <Icon size={14} aria-hidden="true" /> {t.label}
              </button>
            );
          })}
        </div>

        <VoiceControls
          speed={speed}
          onSpeedChange={handleSpeedChange}
          voiceName={voiceName}
          onVoiceChange={setVoiceName}
          autoPlay={autoPlay}
          onAutoPlayChange={setAutoPlay}
          compact
        />
      </div>

      {/* Additive Visual Format Map (Notice / Formal Letter / Bio-Data / Summary) */}
      <WritingLayoutDiagram />

      {/* TAB 1: PROVERBS */}
      {tab === 'proverbs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-line bg-white p-1">
              <button
                type="button"
                onClick={() => setProvMode('cards')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
                  provMode === 'cards' ? 'bg-brand-600 text-white' : 'text-ink-soft hover:text-ink',
                )}
              >
                Tamil Cards ({PROVERBS.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setProvMode('quiz');
                  setProvPicked(null);
                }}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
                  provMode === 'quiz' ? 'bg-brand-600 text-white' : 'text-ink-soft hover:text-ink',
                )}
              >
                Fill-Blank Quiz
              </button>
              <button
                type="button"
                onClick={() => {
                  setProvMode('match');
                  setProvPicked(null);
                }}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
                  provMode === 'match' ? 'bg-brand-600 text-white' : 'text-ink-soft hover:text-ink',
                )}
              >
                Match Game
              </button>
            </div>
            {provMode === 'quiz' ? (
              <p className="text-xs font-bold text-ink-soft">
                <span className="text-mint-700">✓ {provScore.right}</span> ·{' '}
                <span className="text-rose-700">✕ {provScore.wrong}</span>
              </p>
            ) : (
              <Link
                to="/proverbs"
                className="text-xs font-extrabold text-brand-700 hover:underline"
              >
                Open Full Proverbs Hub (PYQ &amp; Un-Scramble) →
              </Link>
            )}
          </div>

          {provMode === 'cards' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {PROVERBS.map((p, i) => (
                <Card key={p.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Badge tone="brand">#{i + 1}</Badge>
                      <h3 className="mt-2 text-sm font-extrabold text-ink">{p.proverb}</h3>
                      <p className="mt-1 text-xs font-medium text-ink-soft">{p.meaningEn}</p>
                      <p className="mt-1 text-xs font-bold text-brand-700">{p.meaningTa}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakAnswerThenTamil(p.proverb, p.meaningTa, { speed, voiceName })}
                      className="shrink-0 rounded-xl bg-brand-50 p-2 text-brand-700 hover:bg-brand-100"
                      aria-label={`Listen to ${p.proverb}`}
                    >
                      <Volume2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          ) : provMode === 'quiz' ? (
            <Card className="p-6 sm:p-8">
              <p className="text-xs font-bold text-ink-soft">
                Proverb {provIdx + 1} of {PROVERBS.length}
              </p>
              <h2 className="mt-3 text-xl font-extrabold text-ink">{currentProv.blankPrompt}</h2>
              <p className="mt-1 text-xs font-medium text-ink-soft">{currentProv.meaningTa}</p>

              <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {currentProv.options.map((opt) => {
                  const picked = provPicked === opt;
                  const right = opt === currentProv.answerWord;
                  let cls = 'border-line bg-white hover:border-brand-400';
                  if (provPicked !== null) {
                    if (right) cls = 'border-mint-500 bg-mint-50';
                    else if (picked) cls = 'border-rose-500 bg-rose-50';
                    else cls = 'border-line bg-paper/40 opacity-70';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={provPicked !== null}
                      onClick={() => {
                        setProvPicked(opt);
                        const ok = opt === currentProv.answerWord;
                        setProvScore((s) => ({
                          right: s.right + (ok ? 1 : 0),
                          wrong: s.wrong + (ok ? 0 : 1),
                        }));
                        if (autoPlay) {
                          speakAnswerThenTamil(currentProv.proverb, currentProv.meaningTa, { speed, voiceName });
                        }
                      }}
                      className={cn(
                        'flex items-center justify-between rounded-xl border-2 px-4 py-3 text-left text-sm font-extrabold transition',
                        cls,
                      )}
                    >
                      <span>{opt}</span>
                      {provPicked !== null && right && <CheckCircle2 size={18} className="text-mint-600" />}
                      {provPicked !== null && picked && !right && <XCircle size={18} className="text-rose-600" />}
                    </button>
                  );
                })}
              </div>

              {provPicked !== null && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper/70 p-4">
                  <div>
                    <p className="text-sm font-extrabold text-ink">{currentProv.proverb}</p>
                    <p className="text-xs text-ink-soft">{currentProv.meaningEn}</p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      stopSpeaking();
                      setProvIdx((i) => (i + 1) % PROVERBS.length);
                      setProvPicked(null);
                    }}
                  >
                    Next Proverb →
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            <MatchQuiz
              pairs={PROVERBS.map((p) => ({
                id: p.id,
                left: p.proverb,
                right: p.meaningTa,
                note: p.meaningEn,
              }))}
              roundSize={5}
              seedPrefix="writing-proverbs-match"
              speed={speed}
              voiceName={voiceName}
              leftLabel="Proverb"
              rightLabel="Tamil Meaning"
              rightLang="ta"
            />
          )}
        </div>
      )}

      {/* TAB 2: PROCESS ORDER */}
      {tab === 'process' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {PROCESSES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => switchProc(p.id)}
                className={cn(
                  'rounded-full border px-4 py-1.5 text-xs font-extrabold transition',
                  procId === p.id
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-white text-ink-soft hover:border-brand-300',
                )}
              >
                {p.title}
              </button>
            ))}
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-ink">{activeProc.title}</h2>
                <p className="text-xs font-medium text-ink-soft">
                  {activeProc.ta} · Use ↑ / ↓ buttons to put the steps in the right order!
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => switchProc(activeProc.id)}>
                <RotateCcw size={14} aria-hidden="true" /> Shuffle
              </Button>
            </div>

            <div className="mt-4 space-y-2.5">
              {orderItems.map((item, idx) => {
                const isCorrectPos = procChecked && item.origIdx === idx;
                const isWrongPos = procChecked && item.origIdx !== idx;
                return (
                  <div
                    key={item.origIdx}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border-2 p-3 transition',
                      isCorrectPos
                        ? 'border-mint-400 bg-mint-50'
                        : isWrongPos
                          ? 'border-rose-400 bg-rose-50'
                          : 'border-line bg-paper/40',
                    )}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-ink shadow-xs">
                      {idx + 1}
                    </span>
                    <p className="flex-1 text-sm font-semibold text-ink">{item.text}</p>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => speakText(item.text, { speed, voiceName })}
                        className="rounded-lg p-1.5 text-brand-700 hover:bg-white"
                        aria-label="Listen step"
                      >
                        <Volume2 size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        disabled={idx === 0}
                        className="rounded-lg bg-white p-1.5 text-ink hover:bg-brand-50 disabled:opacity-35"
                        aria-label="Move up"
                      >
                        <ArrowUp size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        disabled={idx === orderItems.length - 1}
                        className="rounded-lg bg-white p-1.5 text-ink hover:bg-brand-50 disabled:opacity-35"
                        aria-label="Move down"
                      >
                        <ArrowDown size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                {procChecked && (
                  <p className={cn('text-sm font-extrabold', procAllRight ? 'text-mint-700' : 'text-rose-700')}>
                    {procAllRight ? 'Perfect order! Ready for 3/3 marks.' : 'Almost there! Fix the red steps.'}
                  </p>
                )}
              </div>
              <Button variant="primary" size="sm" onClick={() => setProcChecked(true)}>
                Check Order
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: NOTICE WRITING */}
      {tab === 'notice' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="space-y-3 p-5">
            <h2 className="text-base font-extrabold text-ink">Notice Builder (Fill &amp; Practice)</h2>
            {[
              ['School & City', noticeSchool, setNoticeSchool],
              ['Date', noticeDate, setNoticeDate],
              ['Title', noticeTitle, setNoticeTitle],
              ['Your Name', noticeName, setNoticeName],
              ['Designation', noticeRole, setNoticeRole],
            ].map(([label, val, setter]) => (
              <label key={label} className="block">
                <span className="text-xs font-bold text-ink-soft">{label}</span>
                <input
                  value={val}
                  onChange={(e) => setter(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-paper/40 px-3 py-2 text-sm text-ink focus:border-brand-400 focus:bg-white focus:outline-none"
                />
              </label>
            ))}
            <label className="block">
              <span className="text-xs font-bold text-ink-soft">Message</span>
              <textarea
                rows={4}
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
                className="mt-1 w-full rounded-xl border border-line bg-paper/40 px-3 py-2 text-sm text-ink focus:border-brand-400 focus:bg-white focus:outline-none"
              />
            </label>
          </Card>

          <div className="space-y-4">
            <Card className="border-2 border-ink p-6">
              <div className="text-center">
                <p className="text-xs font-extrabold tracking-widest text-brand-700 uppercase">NOTICE</p>
                <p className="mt-1 text-base font-extrabold text-ink">{noticeSchool}</p>
              </div>
              <p className="mt-3 text-xs font-bold text-ink-soft">{noticeDate}</p>
              <p className="mt-2 text-center text-sm font-extrabold text-ink underline underline-offset-4">
                {noticeTitle}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-ink">{noticeBody}</p>
              <div className="mt-6 text-sm font-bold text-ink">
                <p>{noticeName}</p>
                <p className="text-xs text-ink-soft">{noticeRole}</p>
              </div>
            </Card>

            <Card className="p-4">
              <h3 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">5-Point Exam Checklist</h3>
              <ul className="mt-2 space-y-1.5">
                {NOTICE_CHECKLIST.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs font-semibold text-ink-soft">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-mint-600" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: SUMMARY & NOTES */}
      {tab === 'summary' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SUMMARY_STEPS.map((s) => (
              <Card key={s.step} className="p-4">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-xs font-extrabold text-sun-400">
                  {s.step}
                </span>
                <h3 className="mt-2.5 text-sm font-extrabold text-ink">{s.title}</h3>
                <p className="mt-1 text-xs font-medium text-brand-700">{s.ta}</p>
                <p className="mt-1.5 text-[11px] text-ink-soft">{s.tip}</p>
              </Card>
            ))}
          </div>

          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-ink">Worked PDF Example: {SUMMARY_SAMPLE.title}</h2>
              <Badge tone="mint">
                {SUMMARY_SAMPLE.wordsOriginal} → {SUMMARY_SAMPLE.wordsFair} words
              </Badge>
            </div>
            <div className="rounded-xl bg-paper/60 p-4">
              <p className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">Make Notes</p>
              <p className="mt-1 text-sm leading-relaxed text-ink">{SUMMARY_SAMPLE.notes}</p>
            </div>
            <div className="rounded-xl border border-mint-200 bg-mint-50/50 p-4">
              <p className="text-[11px] font-extrabold tracking-wider text-mint-700 uppercase">
                Fair Copy (with Title)
              </p>
              <p className="mt-1 text-center text-sm font-extrabold text-ink">{SUMMARY_SAMPLE.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">{SUMMARY_SAMPLE.fairCopy}</p>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: LETTERS & BIO-DATA */}
      {tab === 'letters' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {LETTER_TEMPLATES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLetterId(l.id)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition',
                    letterId === l.id
                      ? 'border-ink bg-ink text-white'
                      : 'border-line bg-white text-ink-soft hover:border-brand-300',
                  )}
                >
                  {l.title}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
              <span>Date:</span>
              <input
                value={letterDate}
                onChange={(e) => setLetterDate(e.target.value)}
                className="w-28 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-bold text-ink"
              />
            </label>
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <Badge tone="brand">{activeLetter.tag}</Badge>
                <h2 className="mt-1.5 text-lg font-extrabold text-ink">{activeLetter.title}</h2>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleCopy(activeLetter.id, formatLetterText(activeLetter))}
              >
                {copiedId === activeLetter.id ? (
                  <>
                    <Check size={14} aria-hidden="true" /> Copied!
                  </>
                ) : (
                  <>
                    <ClipboardCopy size={14} aria-hidden="true" /> Copy Format
                  </>
                )}
              </Button>
            </div>

            <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-paper/60 p-4 font-sans text-sm leading-relaxed text-ink">
              {formatLetterText(activeLetter)}
            </pre>

            {activeLetter.bioData && (
              <div className="mt-5">
                <h3 className="text-sm font-extrabold text-ink">Bio-Data Format</h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                    <tbody>
                      {activeLetter.bioData.map(([k, v]) => (
                        <tr key={k} className="border-b border-line/60 last:border-0">
                          <td className="w-44 bg-paper/50 px-3 py-2 text-xs font-extrabold text-ink">{k}</td>
                          <td className="px-3 py-2 text-sm text-ink-soft">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
