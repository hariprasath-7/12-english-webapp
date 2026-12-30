import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  Lightbulb,
  Puzzle,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  Volume2,
  XCircle,
} from 'lucide-react';

import { usePoetryItems } from '../../features/exam/hooks';
import { examService } from '../../services/examService';
import { Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
import VoiceControls from '../../components/VoiceControls';
import TravelAudioPlayer from '../../components/TravelAudioPlayer';
import { LessonVisualBanner } from '../../components/TamilReadingHelper';
import { getPoemVisual } from '../../data/lessonVisuals';
import {
  getSavedAutoPlay,
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioPriority,
  setSavedVoiceSpeed,
  speakAnswerThenTamil,
  speakTamil,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import { cn } from '../../utils/cn';

const SET_SIZE = 5;

const POEM_ACCENTS = {
  1: 'bg-brand-500',
  2: 'bg-mint-500',
  3: 'bg-sun-400',
  4: 'bg-rose-500',
  5: 'bg-brand-500',
  6: 'bg-mint-500',
};

const FIGURE_CHEAT_SHEET = [
  { name: 'Simile', clue: 'like / as / -like', ta: "'like' அல்லது 'as' வந்தால் Simile (உவமை)" },
  { name: 'Metaphor', clue: 'direct X is Y (no like/as)', ta: "'like/as' இல்லாமல் நேரடி ஒப்பீடு (உருவகம்)" },
  { name: 'Personification', clue: 'human action on thing/nature', ta: 'மனிதச் செயலை பொருள்/இயற்கைக்குச் சொன்னால்' },
  { name: 'Alliteration', clue: 'same starting consonant sound', ta: 'ஒரே எழுத்து/ஒலியில் தொடங்கும் சொற்கள்' },
  { name: 'Rhetorical question', clue: 'ends with ? (no answer expected)', ta: 'பதில் எதிர்பார்க்காத கேள்வி (?)' },
  { name: 'Repetition', clue: 'same word repeated', ta: 'ஒரே சொல் மீண்டும் மீண்டும் வந்தால்' },
  { name: 'Transferred Epithet', clue: 'feeling moved to nearby noun', ta: 'மனித உணர்வு அருகிலுள்ள பொருளுக்கு மாற்றம்' },
];

function chunkArray(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function stableShuffle(items, seedStr) {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function highlightKeywords(text, keywords = []) {
  if (!text || !keywords.length) return text;
  const escaped = [...new Set(keywords.filter(Boolean).map((k) => k.trim()))]
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escaped.length) return text;
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={`${part}-${idx}`} className="rounded bg-sun-200 px-1 py-0.5 font-extrabold text-ink">
        {part}
      </mark>
    ) : (
      <span key={`${part}-${idx}`}>{part}</span>
    ),
  );
}

function CheatSheetModal({ onClose }) {
  return (
    <Card className="border-sun-300 bg-sun-50/60 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold tracking-wide text-sun-800 uppercase">Exam Free-Marks Cheat Sheet</p>
          <h2 className="mt-0.5 text-lg font-extrabold text-ink">Figures of Speech — 10-Second Clue Trick</h2>
          <p className="font-tamil text-xs text-ink-soft">இந்த 1 சின்ன குறிப்பைப் பார்த்தாலே 2 மதிப்பெண் நிச்சயம்!</p>
        </div>
        <Button size="sm" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {FIGURE_CHEAT_SHEET.map((row) => (
          <div key={row.name} className="rounded-xl border border-sun-200 bg-white px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-ink">{row.name}</span>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                {row.clue}
              </span>
            </div>
            <p className="font-tamil mt-1 text-xs text-ink-soft">{row.ta}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function PoetryPage() {
  const queryClient = useQueryClient();
  const poetryQuery = usePoetryItems();
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const [voiceName, setVoiceName] = useState(() => getSavedVoiceName());
  const [showCheatSheet, setShowCheatSheet] = useState(false);
  const [travelPlaylist, setTravelPlaylist] = useState(null);
  const [selectedPoemNum, setSelectedPoemNum] = useState(null);
  const [activeTab, setActiveTab] = useState('qa'); // 'qa' | 'figure' | 'erc'

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  const allItems = useMemo(() => (Array.isArray(poetryQuery.data) ? poetryQuery.data : []), [poetryQuery.data]);

  const poems = useMemo(() => {
    const map = new Map();
    for (const item of allItems) {
      if (!map.has(item.poem_number)) {
        map.set(item.poem_number, {
          poem_number: item.poem_number,
          poem_title: item.poem_title,
          poet: item.poet,
          qa: [],
          figure: [],
          erc: [],
        });
      }
      const entry = map.get(item.poem_number);
      if (item.item_type === 'qa') entry.qa.push(item);
      else if (item.item_type === 'figure') entry.figure.push(item);
      else if (item.item_type === 'erc') entry.erc.push(item);
    }
    return [...map.values()].sort((a, b) => a.poem_number - b.poem_number);
  }, [allItems]);

  const recordAttempt = useCallback(
    (item, activityType, isCorrect, score = null, maxScore = null) => {
      // 0ms optimistic React Query cache update
      queryClient.setQueryData(['exam', 'poetry'], (old) => {
        if (!Array.isArray(old)) return old;
        return old.map((row) => {
          if (row.poetry_id !== item.poetry_id) return row;
          const nextSteps =
            isCorrect && !row.completed_steps.includes(activityType)
              ? [...row.completed_steps, activityType]
              : row.completed_steps;
          return {
            ...row,
            completed_steps: nextSteps,
            correct_count: (row.correct_count || 0) + (isCorrect ? 1 : 0),
            wrong_count: (row.wrong_count || 0) + (isCorrect ? 0 : 1),
          };
        });
      });
      examService
        .recordBatchAttempts([
          {
            item_kind: 'poetry_qa',
            item_id: item.poetry_id,
            activity_type: activityType,
            score,
            max_score: maxScore,
            is_correct: isCorrect,
          },
        ])
        .catch(() => {});
    },
    [queryClient],
  );

  const openTravel = useCallback(
    (poemNum, title) => {
      const source = poemNum ? allItems.filter((i) => i.poem_number === poemNum) : allItems;
      const qaAndErc = source.filter((i) => i.item_type === 'qa' || i.item_type === 'erc');
      if (!qaAndErc.length) return;
      setTravelPlaylist({
        title,
        items: qaAndErc.map((item) => {
          const ans = item.item_type === 'erc' ? `${item.poem_title} by ${item.poet}` : item.answer;
          return {
            key: item.poetry_id,
            word: item.item_type === 'erc' ? `ERC: ${item.poem_title}` : item.question,
            answerLabel: ans,
            answerSpeech: ans,
            answerList: [],
            meaningTa: item.answer_ta || '',
            exampleEn: item.item_type === 'erc' ? item.clue_tip || '' : item.prompt_line.replace(/ \/ /g, '. '),
          };
        }),
      });
    },
    [allItems],
  );

  const activePoem = selectedPoemNum ? poems.find((p) => p.poem_number === selectedPoemNum) : null;

  // Eagerly preload visible poem Q&A & ERC audio into RAM so speakers play in 1-5 ms
  useEffect(() => {
    if (!activePoem) return;
    const batch = [];
    for (const item of activePoem.qa.slice(0, 5)) {
      batch.push({ text: item.question, lang: 'en' });
      batch.push({ text: item.answer, lang: 'en' });
      if (item.answer_ta) batch.push({ text: item.answer_ta, lang: 'ta' });
    }
    for (const e of activePoem.erc) {
      if (e.clue_tip) batch.push({ text: e.clue_tip, lang: 'en' });
      if (e.answer_ta) batch.push({ text: e.answer_ta, lang: 'ta' });
    }
    preloadAudioPriority(batch, { voiceName });
  }, [activePoem, voiceName]);

  if (poetryQuery.isLoading) return <PageLoader label="Loading Poem Q&A, Figures & ERC…" />;
  const totalQa = allItems.filter((i) => i.item_type === 'qa').length;
  const masteredQa = allItems.filter((i) => i.item_type === 'qa' && i.completed_steps?.includes('mcq')).length;
  const totalFig = allItems.filter((i) => i.item_type === 'figure').length;
  const totalErc = allItems.filter((i) => i.item_type === 'erc').length;

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {activePoem && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                stopSpeaking();
                setSelectedPoemNum(null);
              }}
              className="mt-0.5 shrink-0"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Poems
            </Button>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {activePoem ? `Poem ${activePoem.poem_number}: ${activePoem.poem_title}` : 'Poem Q&A, Figures & ERC'}
            </h1>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">
              {activePoem
                ? `${activePoem.poet} · Q.21–26 & Q.31–33 — எளிமையாகக் கற்று 2 மதிப்பெண் எடுங்கள்!`
                : 'PDF பக்கங்கள் 15–27 · 6 பாடல்கள் · கேள்வி-பதில், Figures of Speech மற்றும் ERC குறிப்புகள்.'}
            </p>
          </div>
        </div>
        <VoiceControls
          speed={speed}
          onSpeedChange={handleSpeedChange}
          voiceName={voiceName}
          onVoiceChange={setVoiceName}
        />
      </div>

      {travelPlaylist && (
        <TravelAudioPlayer
          title={travelPlaylist.title}
          items={travelPlaylist.items}
          speed={speed}
          voiceName={voiceName}
          defaultRepeat={1}
          showRepeatToggle={false}
          onClose={() => setTravelPlaylist(null)}
        />
      )}

      {allItems.length === 0 ? (
        <EmptyState icon={BookOpen} title="No poetry items published yet" description="Please check back soon." />
      ) : !activePoem ? (
        <div className="space-y-4">
          {/* Summary + Travel + Cheat Sheet */}
          <Card className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">Q.21–26 & Q.31–33</Badge>
                  <span className="text-xs font-semibold text-ink-soft">
                    {totalQa} Q&A · {totalFig} Figures · {totalErc} ERC
                  </span>
                </div>
                <p className="mt-1.5 text-lg font-extrabold text-ink">
                  {masteredQa} / {totalQa} Q&A mastered
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setShowCheatSheet((v) => !v)}>
                  <Lightbulb size={15} aria-hidden="true" /> Cheat Sheet
                </Button>
                <Button size="sm" onClick={() => openTravel(null, 'All 6 Poems · Q&A & ERC')}>
                  <Headphones size={15} aria-hidden="true" /> Listen All (Travel)
                </Button>
              </div>
            </div>
            <div className="mt-3">
              <ProgressBar value={totalQa ? (masteredQa / totalQa) * 100 : 0} />
            </div>
          </Card>

          {showCheatSheet && <CheatSheetModal onClose={() => setShowCheatSheet(false)} />}

          {/* 6 Poem Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {poems.map((poem) => {
              const qaDone = poem.qa.filter((q) => q.completed_steps?.includes('mcq')).length;
              const figDone = poem.figure.filter((f) => f.completed_steps?.includes('figure_mcq')).length;
              const ercDone = poem.erc.some((e) => e.completed_steps?.includes('erc_spot'));
              const totalDone = qaDone + figDone + (ercDone ? 1 : 0);
              const totalAll = poem.qa.length + poem.figure.length + poem.erc.length;
              const pct = totalAll ? Math.round((totalDone / totalAll) * 100) : 0;

              return (
                <Card key={poem.poem_number} className="overflow-hidden p-0">
                  <div className={cn('h-1.5 w-full', POEM_ACCENTS[poem.poem_number] || 'bg-brand-500')} />
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                          Poem {poem.poem_number}
                        </span>
                        <h2 className="mt-1.5 text-base font-extrabold text-ink">{poem.poem_title}</h2>
                        {getPoemVisual(poem.poem_number)?.titleTa && (
                          <p className="text-[11px] font-bold text-brand-700">{getPoemVisual(poem.poem_number).titleTa}</p>
                        )}
                        <p className="text-xs font-medium text-ink-muted">{poem.poet}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openTravel(poem.poem_number, `Poem ${poem.poem_number}: ${poem.poem_title}`)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line bg-paper px-2 py-1 text-[11px] font-bold text-ink-soft hover:border-brand-300 hover:text-brand-700"
                        title="Listen All (Travel)"
                      >
                        <Headphones size={13} aria-hidden="true" /> Listen
                      </button>
                    </div>
                    {getPoemVisual(poem.poem_number)?.image && (
                      <img
                        src={getPoemVisual(poem.poem_number).image}
                        alt={poem.poem_title}
                        loading="lazy"
                        className="h-28 w-full rounded-xl object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}

                    <div className="flex flex-wrap gap-1.5 text-[11px] font-bold text-ink-soft">
                      <span className="rounded-md bg-paper px-2 py-0.5">
                        Q&A {qaDone}/{poem.qa.length}
                      </span>
                      {poem.figure.length > 0 && (
                        <span className="rounded-md bg-paper px-2 py-0.5">
                          Figures {figDone}/{poem.figure.length}
                        </span>
                      )}
                      <span className={cn('rounded-md px-2 py-0.5', ercDone ? 'bg-mint-50 text-mint-800' : 'bg-paper')}>
                        ERC {ercDone ? '✓' : `0/${poem.erc.length}`}
                      </span>
                    </div>

                    <ProgressBar value={pct} />

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedPoemNum(poem.poem_number);
                          setActiveTab('qa');
                        }}
                      >
                        <BookOpen size={14} aria-hidden="true" /> 1. Q&A
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSelectedPoemNum(poem.poem_number);
                          setActiveTab(poem.figure.length > 0 ? 'figure' : 'erc');
                        }}
                      >
                        <Sparkles size={14} aria-hidden="true" /> {poem.figure.length > 0 ? 'Figures' : 'ERC Trick'}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Additive story-scene illustration & Tamil memory hook */}
          <LessonVisualBanner visual={getPoemVisual(activePoem.poem_number)} />

          {/* 3 Big Tabs inside Poem */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-sm">
              {[
                { key: 'qa', label: `Stanza Q&A (${activePoem.qa.length})`, icon: BookOpen },
                { key: 'figure', label: `Figures (${activePoem.figure.length})`, icon: Sparkles },
                { key: 'erc', label: `ERC Trick (${activePoem.erc.length})`, icon: ClipboardCheck },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setActiveTab(tab.key);
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition sm:text-sm',
                      active ? 'bg-ink text-white shadow-sm' : 'text-ink-soft hover:bg-paper hover:text-ink',
                    )}
                  >
                    <Icon size={15} className={active ? 'text-sun-400' : undefined} aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              {activeTab === 'figure' && (
                <Button size="sm" variant="secondary" onClick={() => setShowCheatSheet((v) => !v)}>
                  <Lightbulb size={15} aria-hidden="true" /> Cheat Sheet
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  openTravel(activePoem.poem_number, `Poem ${activePoem.poem_number}: ${activePoem.poem_title}`)
                }
              >
                <Headphones size={15} aria-hidden="true" /> Listen All
              </Button>
            </div>
          </div>

          {showCheatSheet && activeTab === 'figure' && <CheatSheetModal onClose={() => setShowCheatSheet(false)} />}

          {activeTab === 'qa' && (
            <PoemQASection
              items={activePoem.qa}
              speed={speed}
              voiceName={voiceName}
              onRecord={recordAttempt}
              onSwitchTab={(t) => setActiveTab(t)}
              hasFigures={activePoem.figure.length > 0}
            />
          )}

          {activeTab === 'figure' &&
            (activePoem.figure.length > 0 ? (
              <FiguresSection items={activePoem.figure} speed={speed} voiceName={voiceName} onRecord={recordAttempt} />
            ) : (
              <Card className="p-6 text-center">
                <p className="text-sm font-bold text-ink">
                  Figures of Speech for this poem are practiced inside its Stanza Q&A!
                </p>
                <p className="font-tamil mt-1 text-xs text-ink-soft">
                  இந்தப் பாடலின் Figures of Speech கேள்விகள் Stanza Q&A பகுதியில் உள்ளன.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button size="sm" onClick={() => setActiveTab('qa')}>
                    Go to Stanza Q&A
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setActiveTab('erc')}>
                    Try ERC Trick
                  </Button>
                </div>
              </Card>
            ))}

          {activeTab === 'erc' && (
            <ErcSection items={activePoem.erc} speed={speed} voiceName={voiceName} onRecord={recordAttempt} />
          )}
        </div>
      )}
    </div>
  );
}

function PoemQASection({ items, speed, voiceName, onRecord, onSwitchTab, hasFigures }) {
  const sets = useMemo(() => chunkArray(items, SET_SIZE), [items]);
  const [setIdx, setSetIdx] = useState(0);
  const [step, setStep] = useState('card'); // 'card' | 'mcq' | 'build' | 'test'

  const activeSet = sets[setIdx] || sets[0] || [];

  const switchSet = (idx) => {
    stopSpeaking();
    setSetIdx(idx);
    setStep('card');
  };

  if (!activeSet.length) return null;

  return (
    <div className="space-y-4">
      {/* Set selector + 4-step path */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {sets.map((s, idx) => (
            <button
              key={`set-${idx}`}
              type="button"
              onClick={() => switchSet(idx)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
                idx === setIdx
                  ? 'bg-brand-600 text-white'
                  : 'border border-line bg-white text-ink-soft hover:border-brand-300',
              )}
            >
              Set {idx + 1} ({s.length})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'card', label: '1. Easy Card' },
            { key: 'mcq', label: '2. Quick MCQ' },
            { key: 'build', label: '3. Build Answer' },
            { key: 'test', label: '4. 2-Mark Test' },
          ].map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={() => {
                stopSpeaking();
                setStep(st.key);
              }}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-bold transition',
                step === st.key ? 'bg-sun-400 text-ink' : 'bg-white text-ink-soft ring-1 ring-line hover:text-ink',
              )}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {step === 'card' && (
        <EasyCardStep
          key={`card-${setIdx}`}
          items={activeSet}
          speed={speed}
          voiceName={voiceName}
          onRecord={onRecord}
          onDone={() => setStep('mcq')}
        />
      )}
      {step === 'mcq' && (
        <RepeatMcqStep
          key={`mcq-${setIdx}`}
          items={activeSet}
          activityType="mcq"
          speed={speed}
          voiceName={voiceName}
          onRecord={onRecord}
          doneLabel="Next: Build Answer →"
          onDone={() => setStep('build')}
        />
      )}
      {step === 'build' && (
        <BuildAnswerStep
          key={`build-${setIdx}`}
          items={activeSet}
          speed={speed}
          voiceName={voiceName}
          onRecord={onRecord}
          onDone={() => setStep('test')}
        />
      )}
      {step === 'test' && (
        <SelfCheckTestStep
          key={`test-${setIdx}`}
          items={activeSet}
          speed={speed}
          voiceName={voiceName}
          onRecord={onRecord}
          onNextSet={
            setIdx + 1 < sets.length ? () => switchSet(setIdx + 1) : () => onSwitchTab(hasFigures ? 'figure' : 'erc')
          }
          nextLabel={
            setIdx + 1 < sets.length
              ? `Next: Set ${setIdx + 2} →`
              : hasFigures
                ? 'Next: Figures of Speech →'
                : 'Next: ERC Trick →'
          }
        />
      )}
    </div>
  );
}

function EasyCardStep({ items, speed, voiceName, onRecord, onDone }) {
  const [queue, setQueue] = useState(() => items);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState(0);
  const [hardIds, setHardIds] = useState(() => new Set());

  const current = queue[0];
  if (!current) {
    return (
      <Card className="p-6 text-center">
        <CheckCircle2 className="mx-auto text-mint-600" size={38} aria-hidden="true" />
        <h3 className="mt-2 text-lg font-extrabold text-ink">All {items.length} cards learned!</h3>
        <p className="font-tamil mt-1 text-xs text-ink-soft">சிறப்பு! இப்போது Quick Quiz மூலம் சோதிக்கலாம்.</p>
        <Button className="mt-4" onClick={onDone}>
          Start Quick MCQ →
        </Button>
      </Card>
    );
  }

  const handleGotIt = () => {
    stopSpeaking();
    onRecord(current, 'easy_card', true);
    setMastered((m) => m + 1);
    setQueue((q) => q.slice(1));
    setFlipped(false);
  };

  const handleHard = () => {
    stopSpeaking();
    onRecord(current, 'easy_card', false);
    setHardIds((prev) => new Set(prev).add(current.poetry_id));
    setQueue((q) => [...q.slice(1), current]);
    setFlipped(false);
  };

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-soft">
        <span>
          Stanza ({current.stanza_label || 'a'}) · {mastered}/{items.length} Got It
        </span>
        {hardIds.has(current.poetry_id) && <Badge tone="sun">Marked Hard</Badge>}
      </div>
      <ProgressBar value={(mastered / items.length) * 100} />

      <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4">
        <p className="text-[11px] font-extrabold tracking-wide text-brand-700 uppercase">Poem Lines</p>
        <p className="mt-1 text-sm font-medium italic text-ink-soft whitespace-pre-line">
          {current.prompt_line.replace(/ \/ /g, '\n')}
        </p>
        <p className="mt-3 text-lg font-extrabold text-ink">{current.question}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => speakText(current.question, { speed, voiceName })}>
            <Volume2 size={15} aria-hidden="true" /> Listen Question
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => speakText(current.prompt_line.replace(/ \/ /g, '. '), { speed, voiceName })}
          >
            <Volume2 size={15} aria-hidden="true" /> Listen Lines
          </Button>
        </div>
      </div>

      {!flipped ? (
        <button
          type="button"
          onClick={() => {
            setFlipped(true);
            if (getSavedAutoPlay() && current.answer) {
              speakAnswerThenTamil(current.answer, current.answer_ta, { speed, voiceName });
            }
          }}
          className="w-full rounded-2xl border-2 border-dashed border-brand-200 bg-white px-4 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/30"
        >
          <p className="text-sm font-extrabold text-brand-700">Tap to see Answer + Tamil Meaning</p>
          <p className="font-tamil mt-1 text-xs text-ink-soft">பதில் மற்றும் தமிழ் அர்த்தம் பார்க்க அழுத்தவும்</p>
        </button>
      ) : (
        <div className="space-y-3 rounded-2xl border border-mint-200 bg-mint-50/50 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold tracking-wide text-mint-800 uppercase">
                Answer · Yellow = Must-Write Keywords
              </p>
              <p className="mt-1 text-base font-bold text-ink">{highlightKeywords(current.answer, current.keywords)}</p>
            </div>
            <button
              type="button"
              onClick={() => speakText(current.answer, { speed, voiceName })}
              className="rounded-lg border border-mint-200 bg-white p-2 text-mint-800 hover:bg-mint-100"
              aria-label="Listen answer"
            >
              <Volume2 size={16} />
            </button>
          </div>
          {current.answer_ta && (
            <div className="flex items-start justify-between gap-2 border-t border-mint-200/70 pt-2.5">
              <p className="font-tamil text-sm font-bold text-ink">தமிழ்: {current.answer_ta}</p>
              <button
                type="button"
                onClick={() => speakTamil(current.answer_ta)}
                className="rounded-lg border border-mint-200 bg-white p-1.5 text-ink-soft hover:text-ink"
                aria-label="Listen Tamil meaning"
              >
                <Volume2 size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={handleHard}>
          <RotateCcw size={15} aria-hidden="true" /> Hard
        </Button>
        <Button onClick={handleGotIt}>
          <ThumbsUp size={15} aria-hidden="true" /> Got It
        </Button>
      </div>
    </Card>
  );
}

function RepeatMcqStep({ items, activityType, speed, voiceName, onRecord, doneLabel, onDone }) {
  const [queue, setQueue] = useState(() => items);
  const [mastered, setMastered] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const [picked, setPicked] = useState(null);
  const [showHint, setShowHint] = useState(false);

  const current = queue[0];
  const shuffledOpts = useMemo(
    () => (current ? stableShuffle(current.options || [], `${current.poetry_id}-${queue.length}`) : []),
    [current, queue.length],
  );

  if (!current) {
    return (
      <Card className="p-6 text-center">
        <CheckCircle2 className="mx-auto text-mint-600" size={38} aria-hidden="true" />
        <h3 className="mt-2 text-lg font-extrabold text-ink">
          Mastered {items.length} / {items.length}!
        </h3>
        <p className="font-tamil mt-1 text-xs text-ink-soft">
          {retryCount === 0
            ? 'அருமை! முதல் முயற்சியிலேயே எல்லாம் சரி!'
            : `${retryCount} முறை திருப்பிப் பயிற்சி செய்து வென்றீர்கள்!`}
        </p>
        <Button className="mt-4" onClick={onDone}>
          {doneLabel}
        </Button>
      </Card>
    );
  }

  const isCorrect = picked !== null && picked === current.answer;

  const choose = (opt) => {
    if (picked !== null) return;
    const ok = opt === current.answer;
    setPicked(opt);
    onRecord(current, activityType, ok);
    if (!ok) setRetryCount((c) => c + 1);
  };

  const next = () => {
    stopSpeaking();
    const ok = picked === current.answer;
    if (ok) {
      setMastered((m) => m + 1);
      setQueue((q) => q.slice(1));
    } else {
      // Repeat wrong question inside this set until answered right!
      setQueue((q) => [...q.slice(1), current]);
    }
    setPicked(null);
    setShowHint(false);
  };

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="text-ink-soft">
          {mastered} / {items.length} mastered
        </span>
        <div className="flex items-center gap-2">
          {retryCount > 0 && <Badge tone="sun">To retry: {queue.length - 1 >= 0 ? queue.length : 0}</Badge>}
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="inline-flex items-center gap-1 rounded-full bg-sun-50 px-2.5 py-1 text-[11px] font-bold text-sun-800 ring-1 ring-sun-200 hover:bg-sun-100"
          >
            <Lightbulb size={12} aria-hidden="true" /> Hint (தமிழ்)
          </button>
        </div>
      </div>
      <ProgressBar value={(mastered / items.length) * 100} />

      <div className="rounded-2xl border border-line bg-paper/70 p-4">
        <p className="text-xs font-semibold italic text-ink-soft whitespace-pre-line">
          {current.prompt_line.replace(/ \/ /g, '\n')}
        </p>
        <div className="mt-2 flex items-start justify-between gap-2">
          <p className="text-lg font-extrabold text-ink">{current.question}</p>
          <button
            type="button"
            onClick={() => speakText(current.question, { speed, voiceName })}
            className="shrink-0 rounded-lg border border-line bg-white p-2 text-ink-soft hover:text-brand-700"
            aria-label="Listen question"
          >
            <Volume2 size={16} />
          </button>
        </div>
        {showHint && current.clue_tip_ta && (
          <p className="font-tamil mt-2 rounded-lg bg-sun-50 px-3 py-1.5 text-xs font-bold text-sun-900">
            குறிப்பு: {current.clue_tip_ta}
          </p>
        )}
        {showHint && !current.clue_tip_ta && current.keywords?.length > 0 && (
          <p className="mt-2 rounded-lg bg-sun-50 px-3 py-1.5 text-xs font-bold text-sun-900">
            Key word hint: {current.keywords[0]}
          </p>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {shuffledOpts.map((opt, i) => {
          const selected = picked === opt;
          const correctOpt = opt === current.answer;
          let cls = 'border-line bg-white text-ink hover:border-brand-300 hover:bg-brand-50/40';
          if (picked !== null) {
            if (correctOpt) cls = 'border-mint-500 bg-mint-50 text-mint-900';
            else if (selected) cls = 'border-rose-400 bg-rose-50 text-rose-800';
            else cls = 'border-line bg-paper/50 text-ink-muted';
          }
          return (
            <button
              key={`${opt}-${i}`}
              type="button"
              onClick={() => choose(opt)}
              disabled={picked !== null}
              className={cn(
                'flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left text-sm font-bold transition',
                cls,
              )}
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-paper text-[11px] font-extrabold text-ink-soft">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1">{opt}</span>
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div
          className={cn(
            'space-y-2 rounded-2xl border p-4',
            isCorrect ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              className={cn(
                'inline-flex items-center gap-1.5 text-sm font-extrabold',
                isCorrect ? 'text-mint-800' : 'text-rose-800',
              )}
            >
              {isCorrect ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
              {isCorrect ? 'Correct!' : 'Not yet — this question will come back!'}
            </p>
            <Button size="sm" onClick={next}>
              {queue.length === 1 && isCorrect ? 'Finish →' : 'Next →'}
            </Button>
          </div>
          {!isCorrect && <p className="text-sm font-bold text-ink">Right answer: {current.answer}</p>}
          {current.answer_ta && <p className="font-tamil text-xs font-bold text-ink-soft">தமிழ்: {current.answer_ta}</p>}
          {current.clue_tip && <p className="text-xs font-medium text-ink-soft">Tip: {current.clue_tip}</p>}
        </div>
      )}
    </Card>
  );
}

function BuildAnswerStep({ items, speed, voiceName, onRecord, onDone }) {
  const [index, setIndex] = useState(0);
  const [pickedIndices, setPickedIndices] = useState([]);
  const [status, setStatus] = useState(null); // null | 'correct' | 'wrong'

  const current = items[index];
  const chunks = useMemo(() => current?.answer_chunks || [], [current]);
  const shuffledOrder = useMemo(
    () =>
      current
        ? stableShuffle(
            chunks.map((text, idx) => ({ text, idx })),
            current.poetry_id,
          )
        : [],
    [current, chunks],
  );

  if (!current) {
    return (
      <Card className="p-6 text-center">
        <Puzzle className="mx-auto text-brand-600" size={38} aria-hidden="true" />
        <h3 className="mt-2 text-lg font-extrabold text-ink">All {items.length} answers built!</h3>
        <p className="font-tamil mt-1 text-xs text-ink-soft">எழுத்துப் பிழை இல்லாமல் வாக்கியங்களை அமைத்துவிட்டீர்கள்!</p>
        <Button className="mt-4" onClick={onDone}>
          Next: 2-Mark Exam Test →
        </Button>
      </Card>
    );
  }

  const assembled = pickedIndices.map((i) => chunks[i]).join(' ');
  const expected = chunks.join(' ');

  const checkBuild = () => {
    const ok = assembled === expected;
    setStatus(ok ? 'correct' : 'wrong');
    onRecord(current, 'build_answer', ok);
  };

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex items-center justify-between text-xs font-bold text-ink-soft">
        <span>
          Build Answer · {index + 1} / {items.length}
        </span>
        <span className="font-tamil">துண்டுகளை சரியான வரிசையில் தட்டுங்கள்</span>
      </div>
      <ProgressBar value={((index + (status === 'correct' ? 1 : 0)) / items.length) * 100} />

      <div className="rounded-2xl border border-line bg-paper/70 p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-base font-extrabold text-ink">{current.question}</p>
          <button
            type="button"
            onClick={() => speakText(current.question, { speed, voiceName })}
            className="rounded-lg border border-line bg-white p-1.5 text-ink-soft hover:text-brand-700"
            aria-label="Listen question"
          >
            <Volume2 size={15} />
          </button>
        </div>
        {current.answer_ta && <p className="font-tamil mt-1 text-xs text-ink-soft">தமிழ்: {current.answer_ta}</p>}
      </div>

      {/* Answer construction slot */}
      <div className="min-h-[60px] rounded-2xl border-2 border-dashed border-brand-200 bg-white p-3">
        {pickedIndices.length === 0 ? (
          <p className="py-2 text-center text-xs font-semibold text-ink-muted">Tap the word blocks below in order…</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {pickedIndices.map((chunkIdx, pos) => (
              <button
                key={`picked-${chunkIdx}-${pos}`}
                type="button"
                onClick={() => {
                  if (status === 'correct') return;
                  setStatus(null);
                  setPickedIndices((prev) => prev.filter((_, p) => p !== pos));
                }}
                className="rounded-xl bg-brand-600 px-3 py-1.5 text-sm font-bold text-white shadow-sm hover:bg-brand-700"
              >
                {chunks[chunkIdx]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Available word blocks */}
      <div className="flex flex-wrap gap-2">
        {shuffledOrder.map((block) => {
          const used = pickedIndices.includes(block.idx);
          return (
            <button
              key={`opt-${block.idx}`}
              type="button"
              disabled={used}
              onClick={() => {
                setStatus(null);
                setPickedIndices((prev) => [...prev, block.idx]);
              }}
              className={cn(
                'rounded-xl border px-3 py-2 text-sm font-bold transition',
                used
                  ? 'border-line bg-paper/40 text-ink-muted opacity-40'
                  : 'border-line bg-white text-ink hover:border-brand-400 hover:bg-brand-50',
              )}
            >
              {block.text}
            </button>
          );
        })}
      </div>

      {status === 'wrong' && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm">
          <p className="font-bold text-rose-800">Not quite the right order — tap a block to remove it and try again!</p>
          <p className="mt-1 text-xs font-semibold text-ink">Hint: starts with &ldquo;{chunks[0]}&rdquo;</p>
        </div>
      )}

      {status === 'correct' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-mint-200 bg-mint-50 px-4 py-3">
          <p className="inline-flex items-center gap-1.5 text-sm font-extrabold text-mint-800">
            <CheckCircle2 size={17} /> Perfect! {current.answer}
          </p>
          <Button
            size="sm"
            onClick={() => {
              setIndex((i) => i + 1);
              setPickedIndices([]);
              setStatus(null);
            }}
          >
            {index + 1 === items.length ? 'Finish →' : 'Next →'}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setPickedIndices([]);
            setStatus(null);
          }}
        >
          Clear
        </Button>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setPickedIndices(chunks.map((_, i) => i));
              setStatus('correct');
            }}
          >
            Show Order
          </Button>
          <Button size="sm" disabled={pickedIndices.length !== chunks.length} onClick={checkBuild}>
            Check Answer
          </Button>
        </div>
      </div>
    </Card>
  );
}

function SelfCheckTestStep({ items, speed, voiceName, onRecord, onNextSet, nextLabel }) {
  const [checkedIds, setCheckedIds] = useState(() => new Set());
  const [revealedIds, setRevealedIds] = useState(() => new Set());
  const [saved, setSaved] = useState(false);

  const toggleReveal = (id) => {
    const opening = !revealedIds.has(id);
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (opening && getSavedAutoPlay()) {
      const item = items.find((i) => i.poetry_id === id);
      if (item?.answer) speakAnswerThenTamil(item.answer, item.answer_ta, { speed, voiceName });
    }
  };

  const toggleChecked = (id) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const saveScore = () => {
    items.forEach((it) => {
      onRecord(it, 'self_check', checkedIds.has(it.poetry_id), checkedIds.has(it.poetry_id) ? 2 : 0, 2);
    });
    setSaved(true);
  };

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div>
        <h3 className="text-base font-extrabold text-ink">2-Mark Self-Check Test</h3>
        <p className="font-tamil text-xs text-ink-soft">
          மனதில் அல்லது நோட்டில் பதில் எழுதி, முக்கிய சொற்கள் (yellow keywords) சரியாக உள்ளதா என டிக் செய்யுங்கள்.
        </p>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const revealed = revealedIds.has(item.poetry_id);
          const ticked = checkedIds.has(item.poetry_id);
          return (
            <div
              key={item.poetry_id}
              className={cn(
                'rounded-2xl border p-4 transition',
                ticked ? 'border-mint-300 bg-mint-50/40' : 'border-line bg-white',
              )}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={ticked}
                  onChange={() => toggleChecked(item.poetry_id)}
                  className="mt-1 h-4 w-4 accent-mint-600"
                  aria-label={`Mark question ${idx + 1} as known`}
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-extrabold text-ink">
                      {idx + 1}. {item.question}
                    </p>
                    <button
                      type="button"
                      onClick={() => speakText(item.question, { speed, voiceName })}
                      className="rounded-md p-1 text-ink-soft hover:text-brand-700"
                      aria-label="Listen question"
                    >
                      <Volume2 size={14} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleReveal(item.poetry_id)}
                    className="text-xs font-bold text-brand-700 hover:underline"
                  >
                    {revealed ? 'Hide answer' : 'Show answer & keywords'}
                  </button>
                  {revealed && (
                    <div className="rounded-xl bg-paper p-3">
                      <p className="text-sm font-bold text-ink">{highlightKeywords(item.answer, item.keywords)}</p>
                      {item.answer_ta && (
                        <p className="font-tamil mt-1 text-xs font-bold text-ink-soft">தமிழ்: {item.answer_ta}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {saved ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-mint-200 bg-mint-50 px-4 py-3">
          <p className="text-sm font-extrabold text-mint-800">
            Saved! You ticked {checkedIds.size} / {items.length} answers ready for the exam.
          </p>
          <Button size="sm" onClick={onNextSet}>
            {nextLabel}
          </Button>
        </div>
      ) : (
        <div className="flex justify-end">
          <Button onClick={saveScore}>
            Save Score ({checkedIds.size}/{items.length})
          </Button>
        </div>
      )}
    </Card>
  );
}

function FiguresSection({ items, speed, voiceName, onRecord }) {
  const [done, setDone] = useState(false);
  if (done) {
    return (
      <Card className="p-6 text-center">
        <Sparkles className="mx-auto text-sun-500" size={38} aria-hidden="true" />
        <h3 className="mt-2 text-lg font-extrabold text-ink">All {items.length} Figures of Speech mastered!</h3>
        <Button className="mt-4" onClick={() => setDone(false)}>
          Practice Again
        </Button>
      </Card>
    );
  }
  return (
    <RepeatMcqStep
      items={items}
      activityType="figure_mcq"
      speed={speed}
      voiceName={voiceName}
      onRecord={onRecord}
      doneLabel="Practice Figures Again"
      onDone={() => setDone(true)}
    />
  );
}

function ErcSection({ items, speed, voiceName, onRecord }) {
  const [picked, setPicked] = useState({});
  return (
    <div className="space-y-4">
      {items.map((item) => {
        const chosen = picked[item.poetry_id];
        const ok = chosen === item.answer;
        return (
          <Card key={item.poetry_id} className="space-y-4 p-5 sm:p-6">
            <div>
              <Badge tone="sun">Q.31–33 ERC · Free 3-Mark Trick</Badge>
              <h3 className="mt-2 text-lg font-extrabold text-ink">Spot the Poem & Poet from Clue Words!</h3>
              <p className="font-tamil text-xs text-ink-soft">
                தேர்வில் இந்த ஒரு வார்த்தை வந்தாலே போதும் — உடனே பாடல் & கவிஞர் பெயர் எழுதி மதிப்பெண் எடுங்கள்!
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(item.keywords || []).map((kw) => (
                <span
                  key={kw}
                  className="rounded-lg border border-sun-300 bg-sun-50 px-2.5 py-1 text-xs font-extrabold text-ink"
                >
                  {kw}
                </span>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {(item.options || []).map((opt) => {
                const isThis = chosen === opt;
                const isRight = opt === item.answer;
                let cls = 'border-line bg-white text-ink hover:border-brand-300';
                if (chosen) {
                  if (isRight) cls = 'border-mint-500 bg-mint-50 text-mint-900';
                  else if (isThis) cls = 'border-rose-400 bg-rose-50 text-rose-800';
                  else cls = 'border-line bg-paper/50 text-ink-muted';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      if (chosen) return;
                      setPicked((p) => ({ ...p, [item.poetry_id]: opt }));
                      onRecord(item, 'erc_spot', opt === item.answer);
                    }}
                    className={cn('rounded-xl border px-3.5 py-2.5 text-left text-sm font-bold transition', cls)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {chosen && (
              <div
                className={cn(
                  'space-y-2 rounded-2xl border p-4',
                  ok ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
                )}
              >
                <p className={cn('text-sm font-extrabold', ok ? 'text-mint-800' : 'text-rose-800')}>
                  {ok ? `Correct! ${item.answer}` : `Answer: ${item.answer}`}
                </p>
                {item.clue_tip && (
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{item.clue_tip}</p>
                    <button
                      type="button"
                      onClick={() => speakText(item.clue_tip, { speed, voiceName })}
                      className="rounded-lg border border-line bg-white p-1.5 text-ink-soft hover:text-ink"
                      aria-label="Listen ERC explanation"
                    >
                      <Volume2 size={14} />
                    </button>
                  </div>
                )}
                {item.answer_ta && (
                  <div className="flex items-start justify-between gap-2 border-t border-line/50 pt-2">
                    <p className="font-tamil text-xs font-bold text-ink-soft">தமிழ்: {item.answer_ta}</p>
                    <button
                      type="button"
                      onClick={() => speakTamil(item.answer_ta)}
                      className="rounded-lg border border-line bg-white p-1.5 text-ink-soft hover:text-ink"
                      aria-label="Listen Tamil explanation"
                    >
                      <Volume2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
