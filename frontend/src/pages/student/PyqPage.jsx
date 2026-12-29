import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  Flag,
  Grid,
  History,
  Info,
  Play,
  RotateCcw,
  Save,
  Send,
  Trophy,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';

import { Badge, Button, Card } from '../../components/ui';
import PyqPieChart from '../../components/PyqPieChart';
import VoiceControls from '../../components/VoiceControls';
import { pyqService } from '../../services/pyqService';
import {
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioBatch,
  setSavedVoiceName,
  setSavedVoiceSpeed,
  speakTamil,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import { cn } from '../../utils/cn';

const PART_META = {
  PART_I: { label: 'Part I', short: 'Part I · 20m', marks: 20, desc: 'Q.1–20 MCQs' },
  PART_II: { label: 'Part II', short: 'Part II · 14m', marks: 14, desc: 'Poem & Grammar' },
  PART_III: { label: 'Part III', short: 'Part III · 21m', marks: 21, desc: 'ERC, Prose & Skills' },
  PART_IV: { label: 'Part IV', short: 'Part IV · 35m', marks: 35, desc: 'Long & Writing' },
};

const MODE_LABELS = {
  exam: 'Real Exam Mode (3h · /90)',
  practice: 'Practice Mode (All Qs)',
  part_I: 'Part I Quick Test (20m)',
  part_II: 'Part II Quick Test (14m)',
  part_III: 'Part III Quick Test (21m)',
  part_IV: 'Part IV Quick Test (35m)',
  retry: 'Retry Wrong / Weak Qs',
};

const MODE_PART_FILTER = {
  part_I: 'PART_I',
  part_II: 'PART_II',
  part_III: 'PART_III',
  part_IV: 'PART_IV',
};

function draftStorageKey(paperSlug, mode) {
  return `padikkalam_pyq_draft_v1_${paperSlug}_${mode}`;
}

function readLocalDraft(paperSlug, mode) {
  try {
    const raw = localStorage.getItem(draftStorageKey(paperSlug, mode));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalDraft(paperSlug, mode, payload) {
  try {
    localStorage.setItem(draftStorageKey(paperSlug, mode), JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues.
  }
}

function clearLocalDraft(paperSlug, mode) {
  try {
    localStorage.removeItem(draftStorageKey(paperSlug, mode));
  } catch {
    // Ignore.
  }
}

function formatTimer(totalSec) {
  if (totalSec == null || totalSec < 0) return '00:00';
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function renderPromptWithUnderline(prompt, underlinedText) {
  if (!prompt) return null;
  if (!underlinedText || !prompt.includes(underlinedText)) {
    return <span className="whitespace-pre-line">{prompt}</span>;
  }
  const idx = prompt.indexOf(underlinedText);
  const before = prompt.slice(0, idx);
  const after = prompt.slice(idx + underlinedText.length);
  return (
    <span className="whitespace-pre-line">
      {before}
      <strong className="font-extrabold text-brand-800 underline decoration-brand-500 decoration-2 underline-offset-4">
        {underlinedText}
      </strong>
      {after}
    </span>
  );
}

function wordCount(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function isQuestionAnswered(q, entry) {
  if (!entry) return false;
  if (q.part === 'PART_I') return Boolean(entry.option);
  return Boolean(String(entry.text || '').trim()) || ['full', 'half', 'zero'].includes(entry.self_mark);
}

function computeLocalBreakdown(questions, answers, mode) {
  const scoped = questions.filter((q) => {
    const filter = MODE_PART_FILTER[mode];
    return !filter || q.part === filter;
  });

  const parts = {
    PART_I: { earned: 0, max: 0 },
    PART_II: { earned: 0, max: 0 },
    PART_III: { earned: 0, max: 0 },
    PART_IV: { earned: 0, max: 0 },
  };

  const groupsMax = {};
  const groupsEarned = {};

  for (const q of scoped) {
    const entry = answers[q.slug] || {};
    if (q.part === 'PART_I') {
      parts.PART_I.max += q.marks;
      if (entry.option && q.correct_option && entry.option.toLowerCase() === q.correct_option.toLowerCase()) {
        parts.PART_I.earned += q.marks;
      }
    } else {
      const pts = entry.self_mark === 'full' ? q.marks : entry.self_mark === 'half' ? q.marks / 2 : 0;
      const hasEntry = isQuestionAnswered(q, entry);
      if (mode === 'practice' || mode === 'retry' || !q.choice_group || !q.required_count) {
        parts[q.part].max += q.marks;
        parts[q.part].earned += pts;
      } else {
        const gKey = `${q.part}__${q.choice_group}`;
        if (!groupsMax[gKey]) {
          groupsMax[gKey] = { part: q.part, max: q.required_count * q.marks, req: q.required_count };
          groupsEarned[gKey] = [];
        }
        if (hasEntry) {
          groupsEarned[gKey].push(pts);
        }
      }
    }
  }

  for (const [gKey, info] of Object.entries(groupsMax)) {
    parts[info.part].max += info.max;
    const best = (groupsEarned[gKey] || []).sort((a, b) => b - a).slice(0, info.req);
    parts[info.part].earned += best.reduce((s, v) => s + v, 0);
  }

  const totalEarned = Object.values(parts).reduce((s, p) => s + p.earned, 0);
  const totalMax = Object.values(parts).reduce((s, p) => s + p.max, 0);
  return { parts, totalEarned, totalMax };
}

function SpeakBtn({ text, lang = 'en', label = 'Listen', speed, voiceName, size = 'sm', className }) {
  const handleSpeak = (e) => {
    e.stopPropagation();
    if (!text) return;
    if (lang === 'ta') {
      speakTamil(text, { speed });
    } else {
      speakText(text, { speed, voiceName });
    }
  };
  return (
    <button
      type="button"
      onClick={handleSpeak}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-white font-bold text-ink-soft transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700',
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        className,
      )}
      aria-label={label}
      title={label}
    >
      <Volume2 size={size === 'xs' ? 12 : 14} aria-hidden="true" />
      {label && <span>{label}</span>}
    </button>
  );
}

export default function PyqPage() {
  const queryClient = useQueryClient();
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const [voiceName, setVoiceName] = useState(() => getSavedVoiceName());

  const [selectedSlug, setSelectedSlug] = useState(null);
  const [activeMode, setActiveMode] = useState(null); // 'exam' | 'practice' | 'part_I'..'part_IV' | 'retry'
  const [attemptId, setAttemptId] = useState(null);
  const [attemptStatus, setAttemptStatus] = useState('in_progress'); // 'in_progress' | 'submitted'
  const [answers, setAnswers] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [revealed, setRevealed] = useState({}); // Practice mode per-question reveal
  const [showPalette, setShowPalette] = useState(false);
  const [viewStage, setViewStage] = useState('hub'); // 'hub' | 'active' | 'marking' | 'result'
  const [retrySlugs, setRetrySlugs] = useState([]);
  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  const saveTimerRef = useRef(null);

  const papersQuery = useQuery({
    queryKey: ['pyq-papers'],
    queryFn: () => pyqService.listPapers(),
    staleTime: 60_000,
  });

  const detailQuery = useQuery({
    queryKey: ['pyq-paper', selectedSlug],
    queryFn: () => pyqService.getPaper(selectedSlug),
    enabled: Boolean(selectedSlug),
    staleTime: 60_000,
  });

  const handleSpeedChange = (s) => {
    setSpeed(s);
    setSavedVoiceSpeed(s);
  };
  const handleVoiceChange = (v) => {
    setVoiceName(v);
    setSavedVoiceName(v);
  };

  useEffect(() => () => stopSpeaking(), []);

  const scopedQuestions = useMemo(() => {
    const all = detailQuery.data?.questions || [];
    if (activeMode === 'retry' && retrySlugs.length > 0) {
      const wanted = new Set(retrySlugs);
      return all.filter((q) => wanted.has(q.slug));
    }
    const partFilter = MODE_PART_FILTER[activeMode];
    if (partFilter) return all.filter((q) => q.part === partFilter);
    return all;
  }, [detailQuery.data?.questions, activeMode, retrySlugs]);

  const currentQuestion = scopedQuestions[currentIdx] || null;

  // Quietly preload current & next PYQ explanations so taps play instantly without slowing initial load
  useEffect(() => {
    if (viewStage !== 'active' || !currentQuestion) return;
    const nextQ = scopedQuestions[currentIdx + 1];
    const items = [];
    for (const q of [currentQuestion, nextQ]) {
      if (!q) continue;
      if (q.explanation_en) items.push({ text: q.explanation_en, lang: 'en' });
      if (q.explanation_ta) items.push({ text: q.explanation_ta, lang: 'ta' });
    }
    if (items.length) preloadAudioBatch(items, { voiceName });
  }, [viewStage, currentQuestion, scopedQuestions, currentIdx, voiceName]);

  // Timer tick during active timed mode
  useEffect(() => {
    if (viewStage !== 'active' || attemptStatus !== 'in_progress' || remainingSeconds == null) return;
    if (remainingSeconds <= 0) return;
    const id = setInterval(() => {
      setRemainingSeconds((prev) => (prev != null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [viewStage, attemptStatus, remainingSeconds != null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-save debounce to Supabase + instant localStorage backup
  const scheduleSync = useCallback(
    (nextAnswers, nextRemaining = null) => {
      if (!selectedSlug || !activeMode || activeMode === 'retry') return;
      writeLocalDraft(selectedSlug, activeMode, {
        answers: nextAnswers,
        remainingSeconds: nextRemaining,
        updatedAt: Date.now(),
      });
      if (!attemptId) return;
      setSaveState('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        try {
          await pyqService.updateAttempt(attemptId, {
            answers: nextAnswers,
            remaining_seconds: attemptStatus === 'in_progress' ? nextRemaining : undefined,
          });
          setSaveState('saved');
        } catch {
          setSaveState('error');
        }
      }, 900);
    },
    [selectedSlug, activeMode, attemptId, attemptStatus],
  );

  useEffect(() => () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  }, []);

  const startPaperMode = async (paperSlug, mode, { resume = true } = {}) => {
    setActionError('');
    setStarting(true);
    stopSpeaking();
    try {
      setSelectedSlug(paperSlug);
      setActiveMode(mode);
      setCurrentIdx(0);
      setRevealed({});
      setRetrySlugs([]);

      // Ensure paper details load cleanly
      await queryClient.ensureQueryData({
        queryKey: ['pyq-paper', paperSlug],
        queryFn: () => pyqService.getPaper(paperSlug),
      });

      const attempt = await pyqService.createOrResumeAttempt(paperSlug, mode, resume);
      const localDraft = resume ? readLocalDraft(paperSlug, mode) : null;
      const mergedAnswers =
        localDraft && Object.keys(localDraft.answers || {}).length > Object.keys(attempt.answers || {}).length
          ? localDraft.answers
          : attempt.answers || {};

      setAttemptId(attempt.attempt_id);
      setAttemptStatus(attempt.status);
      setAnswers(mergedAnswers);
      setRemainingSeconds(attempt.remaining_seconds ?? null);
      setSaveState('saved');
      setViewStage('active');
      queryClient.invalidateQueries({ queryKey: ['pyq-papers'] });
    } catch (err) {
      setActionError(err?.message || 'Could not start this paper. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  const handleBackToHub = () => {
    stopSpeaking();
    setViewStage('hub');
    setActiveMode(null);
    setAttemptId(null);
    setActionError('');
    setShowPalette(false);
    queryClient.invalidateQueries({ queryKey: ['pyq-papers'] });
  };

  const updateAnswerEntry = (slug, patch) => {
    setAnswers((prev) => {
      const next = { ...prev, [slug]: { ...(prev[slug] || {}), ...patch } };
      scheduleSync(next, remainingSeconds);
      return next;
    });
  };

  const clearAnswerEntry = (slug) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[slug];
      scheduleSync(next, remainingSeconds);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (submitting) return;
    stopSpeaking();
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    if (activeMode === 'retry') {
      setViewStage('result');
      return;
    }

    setSubmitting(true);
    setActionError('');
    try {
      if (attemptId) {
        const res = await pyqService.submitAttempt(attemptId, {
          answers,
          remaining_seconds: remainingSeconds,
        });
        setAttemptStatus(res.status);
        setAnswers(res.answers || answers);
      }
      if (selectedSlug && activeMode) {
        clearLocalDraft(selectedSlug, activeMode);
      }
      queryClient.invalidateQueries({ queryKey: ['pyq-papers'] });
      queryClient.invalidateQueries({ queryKey: ['pyq-paper', selectedSlug] });

      const hasSubjective = scopedQuestions.some((q) => q.part !== 'PART_I');
      setViewStage(hasSubjective && activeMode !== 'practice' ? 'marking' : 'result');
    } catch (err) {
      setActionError(err?.message || 'Could not submit paper. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartRetry = () => {
    stopSpeaking();
    const wrong = scopedQuestions
      .filter((q) => {
        const entry = answers[q.slug] || {};
        if (q.part === 'PART_I') {
          return !entry.option || entry.option.toLowerCase() !== String(q.correct_option || '').toLowerCase();
        }
        return entry.self_mark === 'half' || entry.self_mark === 'zero';
      })
      .map((q) => q.slug);
    if (wrong.length === 0) return;
    setRetrySlugs(wrong);
    setActiveMode('retry');
    setCurrentIdx(0);
    setRevealed({});
    setViewStage('active');
  };

  // Choice-group stats (for official board cap indicators in Exam/Part modes)
  const choiceGroupStats = useMemo(() => {
    const map = {};
    for (const q of scopedQuestions) {
      if (!q.choice_group || !q.required_count) continue;
      if (!map[q.choice_group]) {
        map[q.choice_group] = { required: q.required_count, answeredSlugs: [], allSlugs: [] };
      }
      map[q.choice_group].allSlugs.push(q.slug);
      if (isQuestionAnswered(q, answers[q.slug])) {
        map[q.choice_group].answeredSlugs.push(q.slug);
      }
    }
    return map;
  }, [scopedQuestions, answers]);

  const breakdown = useMemo(
    () => computeLocalBreakdown(detailQuery.data?.questions || [], answers, activeMode || 'exam'),
    [detailQuery.data?.questions, answers, activeMode],
  );

  const papers = useMemo(() => papersQuery.data || [], [papersQuery.data]);
  const currentPaper = detailQuery.data || papers.find((p) => p.slug === selectedSlug);
  const nextPaper = useMemo(() => {
    if (!papers.length || !selectedSlug) return null;
    const idx = papers.findIndex((p) => p.slug === selectedSlug);
    return papers[(idx + 1) % papers.length];
  }, [papers, selectedSlug]);

  // =================== HUB VIEW ===================
  if (viewStage === 'hub') {
    return (
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge tone="brand">TN 12th Public Exam Papers</Badge>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              PYQ Papers <span className="text-brand-600">(90 Marks)</span>
            </h1>
            <p className="mt-1 text-sm font-medium text-ink-soft">
              Write official 2025 & 2026 board papers right inside the app — instant Part I grading, typed 2/3/5-mark
              answers, Model Answers & Tamil explanations.
            </p>
          </div>
          <Link
            to="/one-marks"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-brand-700 hover:underline"
          >
            Revise One-Marks first <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        {actionError && (
          <Card className="border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">{actionError}</Card>
        )}

        {papersQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-64 animate-pulse rounded-3xl bg-white/80" />
            <div className="h-64 animate-pulse rounded-3xl bg-white/80" />
          </div>
        ) : papersQuery.isError ? (
          <Card className="border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm font-bold text-rose-800">Could not load PYQ papers right now.</p>
            <Button className="mt-3" variant="secondary" onClick={() => papersQuery.refetch()}>
              Try Again
            </Button>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {papers.map((paper) => {
              const inProg = paper.in_progress_attempt;
              return (
                <Card key={paper.slug} className="flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="sun">{paper.year} Board Paper</Badge>
                          {paper.paper_code && <Badge tone="neutral">Code {paper.paper_code}</Badge>}
                        </div>
                        <h2 className="mt-2.5 text-xl font-extrabold text-ink">{paper.title}</h2>
                        <p className="mt-1 text-xs font-semibold text-ink-muted">
                          {paper.max_marks} Marks · {paper.duration_minutes / 60} Hours · Q.1–47 ({paper.question_count}{' '}
                          items incl. OR choices)
                        </p>
                      </div>
                      {paper.best_score != null && (
                        <div className="rounded-2xl bg-mint-50 px-3 py-2 text-center ring-1 ring-mint-200">
                          <p className="text-[10px] font-extrabold tracking-wide text-mint-700 uppercase">Best</p>
                          <p className="text-lg font-extrabold text-mint-800">
                            {paper.best_score}/{paper.max_marks}
                          </p>
                        </div>
                      )}
                    </div>

                    {inProg && (
                      <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-sun-200 bg-sun-50 px-3.5 py-2.5">
                        <div className="text-xs font-bold text-ink">
                          Unfinished {MODE_LABELS[inProg.mode] || inProg.mode}
                          {inProg.remaining_seconds != null && (
                            <span className="ml-1.5 text-ink-muted">
                              · {formatTimer(inProg.remaining_seconds)} left
                            </span>
                          )}
                        </div>
                        <Button
                          size="sm"
                          disabled={starting}
                          onClick={() => startPaperMode(paper.slug, inProg.mode, { resume: true })}
                        >
                          <Play size={14} aria-hidden="true" /> Resume
                        </Button>
                      </div>
                    )}

                    <div className="mt-5 grid gap-2 sm:grid-cols-2">
                      <Button
                        disabled={starting}
                        onClick={() => startPaperMode(paper.slug, 'exam', { resume: true })}
                        className="justify-center"
                      >
                        <Clock size={16} aria-hidden="true" /> Real Exam (3h)
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={starting}
                        onClick={() => startPaperMode(paper.slug, 'practice', { resume: true })}
                        className="justify-center"
                      >
                        <BookOpen size={16} aria-hidden="true" /> Practice All Qs
                      </Button>
                    </div>

                    <div className="mt-4">
                      <p className="mb-2 text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
                        Part-Wise Quick Tests
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(PART_META).map(([partKey, meta]) => {
                          const modeKey = `part_${partKey.split('_')[1]}`;
                          return (
                            <button
                              key={partKey}
                              type="button"
                              disabled={starting}
                              onClick={() => startPaperMode(paper.slug, modeKey, { resume: false })}
                              className="rounded-xl border border-line bg-paper px-2.5 py-1.5 text-xs font-bold text-ink-soft transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                            >
                              {meta.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-xs font-semibold text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <History size={13} aria-hidden="true" />
                      {paper.attempt_count} {paper.attempt_count === 1 ? 'attempt' : 'attempts'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-mint-700">
                      <CheckCircle2 size={13} aria-hidden="true" /> PDF Verified 90/90
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <Card className="bg-brand-50/60 p-5">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink">
            <Info size={16} className="text-brand-600" aria-hidden="true" />
            How to get the best score using PYQ Papers
          </h3>
          <div className="mt-2 grid gap-2 text-xs font-medium text-ink-soft sm:grid-cols-3">
            <p>
              <strong className="text-ink">1. Learn in Practice Mode:</strong> Read every question + Tamil hint +
              speaker button with no timer pressure.
            </p>
            <p>
              <strong className="text-ink">2. Type in Real Exam Mode:</strong> Official 3-hour timer & board choice
              rules (any 4 of 6, (a) or (b)).
            </p>
            <p>
              <strong className="text-ink">3. Self-Mark & Retry:</strong> Check keywords side-by-side with the Model
              Answer and retry weak questions.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  // =================== GUIDED MARKING SHEET (POST-EXAM) ===================
  if (viewStage === 'marking') {
    const subjectiveAttempted = scopedQuestions.filter(
      (q) => q.part !== 'PART_I' && isQuestionAnswered(q, answers[q.slug]),
    );
    const listToMark =
      subjectiveAttempted.length > 0 ? subjectiveAttempted : scopedQuestions.filter((q) => q.part !== 'PART_I');

    return (
      <div className="mx-auto max-w-4xl space-y-5 pb-14">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Badge tone="sun">Step 2 · Self-Marking Sheet</Badge>
              <h1 className="mt-1.5 text-xl font-extrabold text-ink">
                Check Your Parts II–IV Answers · Live Score:{' '}
                <span className="text-brand-600">
                  {breakdown.totalEarned} / {breakdown.totalMax}
                </span>
              </h1>
              <p className="mt-0.5 text-xs font-semibold text-ink-soft">
                Compare your typed answer with the Model Answer & mark each as Full, Half, or Zero.
              </p>
            </div>
            <Button onClick={() => setViewStage('result')}>
              <FileCheck2 size={16} aria-hidden="true" /> Finish & View Scorecard →
            </Button>
          </div>
        </Card>

        {listToMark.map((q) => {
          const entry = answers[q.slug] || {};
          const lowerText = String(entry.text || '').toLowerCase();
          const matchedKws = (q.keywords || []).filter((kw) => lowerText.includes(String(kw).toLowerCase()));
          return (
            <Card key={q.slug} className="space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">
                    Q.{q.q_number}
                    {q.sub_label ? `(${q.sub_label})` : ''}
                  </Badge>
                  <Badge tone="neutral">{q.marks} Marks</Badge>
                  {q.topic_tag && <Badge tone="sun">{q.topic_tag}</Badge>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'full', label: `Full (${q.marks})`, active: 'bg-mint-600 text-white border-mint-600' },
                    { key: 'half', label: `Half (${q.marks / 2})`, active: 'bg-sun-500 text-white border-sun-500' },
                    { key: 'zero', label: 'Zero (0)', active: 'bg-rose-600 text-white border-rose-600' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => updateAnswerEntry(q.slug, { self_mark: opt.key })}
                      className={cn(
                        'rounded-xl border px-3 py-1.5 text-xs font-extrabold transition',
                        entry.self_mark === opt.key
                          ? opt.active
                          : 'border-line bg-white text-ink-soft hover:border-brand-300',
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="whitespace-pre-line text-sm font-bold text-ink">{q.prompt}</p>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-2xl border border-line bg-paper p-3">
                  <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">Your Answer</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink">
                    {entry.text?.trim() || (
                      <span className="italic text-ink-muted">(Not typed — written in notebook / skipped)</span>
                    )}
                  </p>
                </div>
                <div className="rounded-2xl border border-mint-200 bg-mint-50/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-extrabold tracking-wide text-mint-800 uppercase">Model Answer</p>
                    <SpeakBtn text={q.model_answer} speed={speed} voiceName={voiceName} size="xs" label="Listen" />
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink">{q.model_answer}</p>
                </div>
              </div>

              {q.keywords?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-ink-muted uppercase">
                    Keywords ({matchedKws.length}/{q.keywords.length} matched):
                  </span>
                  {q.keywords.map((kw) => {
                    const hit = lowerText.includes(String(kw).toLowerCase());
                    return (
                      <span
                        key={kw}
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                          hit ? 'bg-mint-100 text-mint-800' : 'bg-paper text-ink-soft ring-1 ring-line',
                        )}
                      >
                        {hit ? '✓ ' : ''}
                        {kw}
                      </span>
                    );
                  })}
                </div>
              )}

              {q.explanation_ta && (
                <div className="flex items-start justify-between gap-2 rounded-xl bg-sun-50 px-3 py-2 text-xs font-semibold text-ink">
                  <span>{q.explanation_ta}</span>
                  <SpeakBtn text={q.explanation_ta} lang="ta" speed={speed} size="xs" label="தமிழ்" />
                </div>
              )}
            </Card>
          );
        })}

        <div className="flex justify-end">
          <Button size="lg" onClick={() => setViewStage('result')}>
            Finish & View Final Scorecard ({breakdown.totalEarned}/{breakdown.totalMax}) →
          </Button>
        </div>
      </div>
    );
  }

  // =================== SCORECARD / RESULT VIEW ===================
  if (viewStage === 'result') {
    const wrongItems = scopedQuestions.filter((q) => {
      const entry = answers[q.slug] || {};
      if (q.part === 'PART_I') {
        return !entry.option || entry.option.toLowerCase() !== String(q.correct_option || '').toLowerCase();
      }
      return entry.self_mark === 'half' || entry.self_mark === 'zero';
    });
    const pct = breakdown.totalMax > 0 ? Math.round((breakdown.totalEarned / breakdown.totalMax) * 100) : 0;

    return (
      <div className="mx-auto max-w-4xl space-y-5 pb-14">
        <section className="rounded-3xl bg-ink p-6 text-white shadow-soft sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-widest text-sun-400 uppercase">
                <Trophy size={14} aria-hidden="true" /> Paper Scorecard · {currentPaper?.year}
              </p>
              <h1 className="mt-2 text-4xl font-extrabold tracking-tight">
                {breakdown.totalEarned} <span className="text-xl text-white/60">/ {breakdown.totalMax}</span>
              </h1>
              <p className="mt-1 text-sm font-medium text-white/75">
                {pct >= 80
                  ? 'Excellent board-exam performance! Keep it up!'
                  : pct >= 55
                    ? 'Good progress! Retry your weak questions to jump past 80%.'
                    : 'Great start! Use Practice Mode & Tamil explanations, then retry.'}
              </p>
            </div>
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-white/10 text-3xl font-extrabold text-sun-400 ring-1 ring-white/15">
              {pct}%
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(PART_META).map(([partKey, meta]) => {
              const pData = breakdown.parts[partKey];
              if (!pData || pData.max === 0) return null;
              return (
                <div key={partKey} className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
                  <p className="text-[11px] font-bold text-white/60">{meta.label}</p>
                  <p className="mt-0.5 text-lg font-extrabold text-white">
                    {pData.earned} / {pData.max}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex flex-wrap gap-2">
          {wrongItems.length > 0 && (
            <Button onClick={handleStartRetry}>
              <RotateCcw size={16} aria-hidden="true" /> Retry {wrongItems.length} Wrong / Weak Qs
            </Button>
          )}
          <Button variant="secondary" onClick={handleBackToHub}>
            <ArrowLeft size={16} aria-hidden="true" /> All PYQ Papers
          </Button>
          {nextPaper && nextPaper.slug !== selectedSlug && (
            <Button
              variant="soft"
              onClick={() => startPaperMode(nextPaper.slug, 'practice', { resume: false })}
            >
              Try {nextPaper.year} Paper →
            </Button>
          )}
          <Link to="/one-marks">
            <Button variant="ghost">Continue to One-Marks →</Button>
          </Link>
        </div>

        <Card className="space-y-3 p-5">
          <h2 className="text-base font-extrabold text-ink">Question-by-Question Review</h2>
          <div className="divide-y divide-line">
            {scopedQuestions.map((q) => {
              const entry = answers[q.slug] || {};
              const isPartI = q.part === 'PART_I';
              const isRight =
                isPartI && entry.option && entry.option.toLowerCase() === String(q.correct_option || '').toLowerCase();
              const statusTone = isPartI
                ? isRight
                  ? 'mint'
                  : 'rose'
                : entry.self_mark === 'full'
                  ? 'mint'
                  : entry.self_mark === 'half'
                    ? 'sun'
                    : entry.self_mark === 'zero'
                      ? 'rose'
                      : 'neutral';
              return (
                <div key={q.slug} className="space-y-2 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusTone}>
                        Q.{q.q_number}
                        {q.sub_label ? `(${q.sub_label})` : ''}
                      </Badge>
                      <span className="text-xs font-bold text-ink-muted">{q.topic_tag || q.part}</span>
                    </div>
                    <Badge tone={statusTone}>
                      {isPartI
                        ? isRight
                          ? 'Correct (1/1)'
                          : `Wrong — Ans: (${q.correct_option?.toUpperCase()})`
                        : entry.self_mark
                          ? `${entry.self_mark.toUpperCase()} (${
                              entry.self_mark === 'full' ? q.marks : entry.self_mark === 'half' ? q.marks / 2 : 0
                            }/${q.marks})`
                          : 'Skipped / Choice'}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-ink">{q.prompt}</p>
                  <p className="text-xs font-bold text-mint-800">Answer: {q.model_answer}</p>
                  {q.board_note && (
                    <p className="rounded-lg bg-brand-50 px-2.5 py-1.5 text-[11px] font-semibold text-brand-800">
                      Note: {q.board_note}
                    </p>
                  )}
                  {q.explanation_ta && (
                    <div className="flex items-center justify-between gap-2 text-xs text-ink-soft">
                      <span>{q.explanation_ta}</span>
                      <SpeakBtn text={q.explanation_ta} lang="ta" speed={speed} size="xs" label="தமிழ்" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    );
  }

  // =================== ACTIVE WORKSPACE (EXAM / PRACTICE / PART / RETRY) ===================
  const isPractice = activeMode === 'practice' || activeMode === 'retry';
  const entry = currentQuestion ? answers[currentQuestion.slug] || {} : {};
  const isPartI = currentQuestion?.part === 'PART_I';
  const hasChosenMcq = Boolean(entry.option);
  const showAnswerNow = isPractice && (isPartI ? hasChosenMcq : Boolean(revealed[currentQuestion?.slug]));
  const qGroup = currentQuestion?.choice_group ? choiceGroupStats[currentQuestion.choice_group] : null;
  const overChoiceCap = !isPractice && qGroup && qGroup.answeredSlugs.length > qGroup.required;
  const lowerDraft = String(entry.text || '').toLowerCase();
  const matchedKeywords = (currentQuestion?.keywords || []).filter((kw) =>
    lowerDraft.includes(String(kw).toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-16">
      {/* Top Toolbar */}
      <Card className="p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" onClick={handleBackToHub}>
              <ArrowLeft size={16} aria-hidden="true" /> Papers
            </Button>
            <div>
              <p className="text-sm font-extrabold text-ink">
                {currentPaper?.year} Board Paper ·{' '}
                <span className="text-brand-600">{MODE_LABELS[activeMode] || activeMode}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink-muted">
                <span>
                  Q {currentIdx + 1} / {scopedQuestions.length}
                </span>
                {saveState === 'saving' && (
                  <span className="inline-flex items-center gap-1 text-sun-700">
                    <Save size={11} aria-hidden="true" /> Saving...
                  </span>
                )}
                {saveState === 'saved' && (
                  <span className="inline-flex items-center gap-1 text-mint-700">
                    <CheckCircle2 size={11} aria-hidden="true" /> Saved
                  </span>
                )}
                {saveState === 'error' && (
                  <span className="inline-flex items-center gap-1 text-rose-700">
                    <AlertCircle size={11} aria-hidden="true" /> Offline draft saved
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isPractice && remainingSeconds != null && (
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold ring-1',
                  remainingSeconds < 300
                    ? 'bg-rose-50 text-rose-700 ring-rose-200'
                    : 'bg-paper text-ink ring-line',
                )}
              >
                <Clock size={14} aria-hidden="true" /> {formatTimer(remainingSeconds)}
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={() => setShowPalette((v) => !v)}>
              <Grid size={14} aria-hidden="true" /> Palette
            </Button>
            <Button size="sm" disabled={submitting} onClick={handleSubmit}>
              <Send size={14} aria-hidden="true" /> {submitting ? 'Submitting...' : isPractice ? 'View Score' : 'Submit Paper'}
            </Button>
          </div>
        </div>

        <div className="mt-3 border-t border-line pt-3">
          <VoiceControls
            speed={speed}
            onSpeedChange={handleSpeedChange}
            voiceName={voiceName}
            onVoiceChange={handleVoiceChange}
          />
        </div>
      </Card>

      {actionError && (
        <Card className="border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">{actionError}</Card>
      )}

      {/* Question Palette (collapsible on all screens) */}
      {showPalette && (
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
              Jump to Question ({scopedQuestions.length})
            </p>
            <button
              type="button"
              onClick={() => setShowPalette(false)}
              className="rounded-lg p-1 text-ink-muted hover:bg-paper"
              aria-label="Close palette"
            >
              <X size={16} />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {scopedQuestions.map((q, idx) => {
              const e = answers[q.slug] || {};
              const done = isQuestionAnswered(q, e);
              const flagged = Boolean(e.flagged);
              const active = idx === currentIdx;
              return (
                <button
                  key={q.slug}
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setCurrentIdx(idx);
                    setShowPalette(false);
                  }}
                  className={cn(
                    'min-w-[44px] rounded-xl border px-2 py-1.5 text-xs font-extrabold transition',
                    active
                      ? 'border-ink bg-ink text-white'
                      : flagged
                        ? 'border-sun-400 bg-sun-100 text-ink'
                        : done
                          ? 'border-mint-300 bg-mint-50 text-mint-800'
                          : 'border-line bg-white text-ink-soft hover:border-brand-300',
                  )}
                >
                  {q.q_number}
                  {q.sub_label || ''}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Active Question Card */}
      {detailQuery.isLoading || !currentQuestion ? (
        <Card className="p-8 text-center text-sm font-semibold text-ink-muted">Loading question paper...</Card>
      ) : (
        <Card className="space-y-4 p-5 sm:p-7">
          {/* Section header + Choice tracker */}
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="brand">
                  Q.{currentQuestion.q_number}
                  {currentQuestion.sub_label ? `(${currentQuestion.sub_label})` : ''}
                </Badge>
                <Badge tone="sun">
                  {currentQuestion.marks} {currentQuestion.marks === 1 ? 'Mark' : 'Marks'}
                </Badge>
                {currentQuestion.topic_tag && <Badge tone="neutral">{currentQuestion.topic_tag}</Badge>}
              </div>
              {currentQuestion.section_title && (
                <p className="mt-1.5 text-xs font-bold text-ink-muted">{currentQuestion.section_title}</p>
              )}
              {currentQuestion.section_instruction && (
                <p className="mt-0.5 text-xs text-ink-soft">{currentQuestion.section_instruction}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!isPractice && qGroup && (
                <Badge tone={overChoiceCap ? 'rose' : qGroup.answeredSlugs.length === qGroup.required ? 'mint' : 'neutral'}>
                  Choice: {qGroup.answeredSlugs.length} / {qGroup.required}
                </Badge>
              )}
              <button
                type="button"
                onClick={() => updateAnswerEntry(currentQuestion.slug, { flagged: !entry.flagged })}
                className={cn(
                  'inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition',
                  entry.flagged
                    ? 'border-sun-400 bg-sun-100 text-ink'
                    : 'border-line bg-white text-ink-soft hover:bg-paper',
                )}
              >
                <Flag size={13} aria-hidden="true" /> {entry.flagged ? 'Flagged' : 'Mark'}
              </button>
            </div>
          </div>

          {overChoiceCap && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sun-300 bg-sun-50 px-3.5 py-2 text-xs font-bold text-ink">
              <span>
                Official rule: choose only <strong>{qGroup.required}</strong> here (you wrote {qGroup.answeredSlugs.length}
                ). Clear one, or the server counts your best {qGroup.required}.
              </span>
              {isQuestionAnswered(currentQuestion, entry) && (
                <button
                  type="button"
                  onClick={() => clearAnswerEntry(currentQuestion.slug)}
                  className="text-rose-700 underline"
                >
                  Clear this answer
                </button>
              )}
            </div>
          )}

          {/* Passage / Poem lines */}
          {currentQuestion.passage_or_lines && (
            <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold tracking-wide text-brand-700 uppercase">
                  {currentQuestion.question_type === 'poem_lines' || currentQuestion.question_type === 'erc'
                    ? 'Poem Lines'
                    : 'Passage'}
                </span>
                <SpeakBtn
                  text={currentQuestion.passage_or_lines}
                  speed={speed}
                  voiceName={voiceName}
                  size="xs"
                  label="Read"
                />
              </div>
              <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-ink italic">
                {currentQuestion.passage_or_lines}
              </p>
            </div>
          )}

          {/* Pie Chart (2025 Q.39) */}
          <PyqPieChart chartData={currentQuestion.chart_data} />

          {/* Main Prompt */}
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-extrabold leading-relaxed text-ink sm:text-lg">
              {renderPromptWithUnderline(currentQuestion.prompt, currentQuestion.underlined_text)}
            </h2>
            <SpeakBtn
              text={currentQuestion.prompt}
              speed={speed}
              voiceName={voiceName}
              label="Listen"
            />
          </div>

          {/* Part I Options */}
          {isPartI ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(currentQuestion.options || []).map((opt) => {
                const selected = entry.option === opt.code;
                const isCorrect = opt.code.toLowerCase() === String(currentQuestion.correct_option || '').toLowerCase();
                let cls = 'border-line bg-white hover:border-brand-300 hover:bg-brand-50/40';
                if (showAnswerNow) {
                  if (isCorrect) cls = 'border-mint-500 bg-mint-50 text-mint-900';
                  else if (selected && !isCorrect) cls = 'border-rose-400 bg-rose-50 text-rose-900';
                } else if (selected) {
                  cls = 'border-brand-600 bg-brand-50 text-brand-900 ring-2 ring-brand-200';
                }

                return (
                  <div
                    key={opt.code}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      updateAnswerEntry(currentQuestion.slug, { option: opt.code });
                      speakText(opt.text, { speed, voiceName });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        updateAnswerEntry(currentQuestion.slug, { option: opt.code });
                      }
                    }}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition',
                      cls,
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold uppercase',
                          showAnswerNow && isCorrect
                            ? 'bg-mint-600 text-white'
                            : showAnswerNow && selected && !isCorrect
                              ? 'bg-rose-600 text-white'
                              : selected
                                ? 'bg-brand-600 text-white'
                                : 'bg-paper text-ink',
                        )}
                      >
                        {opt.code}
                      </span>
                      <span className="text-sm font-bold">{opt.text}</span>
                    </div>
                    <SpeakBtn text={opt.text} speed={speed} voiceName={voiceName} size="xs" label="" />
                  </div>
                );
              })}
            </div>
          ) : (
            /* Parts II–IV Hybrid Answer Box */
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
                <span>Type your answer below (or write in your notebook & self-check)</span>
                <span>{wordCount(entry.text)} words</span>
              </div>
              <textarea
                rows={currentQuestion.marks >= 5 ? 7 : 4}
                value={entry.text || ''}
                onChange={(e) => updateAnswerEntry(currentQuestion.slug, { text: e.target.value })}
                placeholder={
                  currentQuestion.marks >= 5
                    ? 'Write your paragraph, letter, summary, or answers here...'
                    : 'Type your answer here...'
                }
                className="w-full rounded-2xl border-2 border-line bg-paper/50 p-4 text-sm font-medium leading-relaxed text-ink outline-none transition focus:border-brand-500 focus:bg-white"
              />
              {isPractice && !showAnswerNow && (
                <div className="flex justify-end">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setRevealed((r) => ({ ...r, [currentQuestion.slug]: true }));
                      if (currentQuestion.model_answer) {
                        speakText(currentQuestion.model_answer, { speed, voiceName });
                      }
                    }}
                  >
                    <Eye size={16} aria-hidden="true" /> Show Model Answer
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Practice Mode Instant Answer & Explanation */}
          {showAnswerNow && (
            <div className="space-y-3 rounded-2xl border-2 border-mint-200 bg-mint-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-mint-900">
                  {isPartI ? (
                    entry.option?.toLowerCase() === String(currentQuestion.correct_option || '').toLowerCase() ? (
                      <>
                        <CheckCircle2 size={18} className="text-mint-600" /> Correct!
                      </>
                    ) : (
                      <>
                        <XCircle size={18} className="text-rose-600" />
                        <span className="text-rose-800">
                          Correct Answer: ({currentQuestion.correct_option?.toUpperCase()})
                        </span>
                      </>
                    )
                  ) : (
                    <span>Model Answer & Keyword Checklist</span>
                  )}
                </div>
                <SpeakBtn text={currentQuestion.model_answer} speed={speed} voiceName={voiceName} label="Listen" />
              </div>

              <p className="whitespace-pre-line text-sm font-semibold text-ink">{currentQuestion.model_answer}</p>

              {!isPartI && currentQuestion.keywords?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-ink-muted uppercase">
                    Keywords ({matchedKeywords.length}/{currentQuestion.keywords.length}):
                  </span>
                  {currentQuestion.keywords.map((kw) => {
                    const hit = lowerDraft.includes(String(kw).toLowerCase());
                    return (
                      <span
                        key={kw}
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                          hit ? 'bg-mint-600 text-white' : 'bg-white text-ink-soft ring-1 ring-line',
                        )}
                      >
                        {hit ? '✓ ' : ''}
                        {kw}
                      </span>
                    );
                  })}
                </div>
              )}

              {currentQuestion.explanation_en && (
                <div className="flex items-start justify-between gap-2 rounded-xl bg-white/80 p-3 text-xs font-semibold text-ink">
                  <span>{currentQuestion.explanation_en}</span>
                  <SpeakBtn text={currentQuestion.explanation_en} speed={speed} voiceName={voiceName} size="xs" label="EN" />
                </div>
              )}

              {currentQuestion.explanation_ta && (
                <div className="flex items-start justify-between gap-2 rounded-xl bg-sun-50 p-3 text-xs font-semibold text-ink">
                  <span>{currentQuestion.explanation_ta}</span>
                  <SpeakBtn text={currentQuestion.explanation_ta} lang="ta" speed={speed} size="xs" label="தமிழ்" />
                </div>
              )}

              {currentQuestion.board_note && (
                <p className="rounded-xl bg-brand-50 px-3 py-2 text-[11px] font-bold text-brand-800">
                  Board paper note: {currentQuestion.board_note}
                </p>
              )}

              {!isPartI && (
                <div className="flex flex-wrap items-center gap-2 border-t border-mint-200 pt-2.5">
                  <span className="text-xs font-extrabold text-ink-soft">Self-Mark:</span>
                  {[
                    { key: 'full', label: `Full (${currentQuestion.marks})` },
                    { key: 'half', label: `Half (${currentQuestion.marks / 2})` },
                    { key: 'zero', label: 'Zero (0)' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => updateAnswerEntry(currentQuestion.slug, { self_mark: opt.key })}
                      className={cn(
                        'rounded-xl border px-3 py-1 text-xs font-extrabold transition',
                        entry.self_mark === opt.key
                          ? 'border-ink bg-ink text-white'
                          : 'border-line bg-white text-ink-soft hover:border-brand-300',
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Bottom Prev / Next Bar */}
          <div className="flex items-center justify-between border-t border-line pt-4">
            <Button
              variant="secondary"
              disabled={currentIdx === 0}
              onClick={() => {
                stopSpeaking();
                setCurrentIdx((i) => Math.max(0, i - 1));
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" /> Previous
            </Button>

            {currentIdx + 1 < scopedQuestions.length ? (
              <Button
                onClick={() => {
                  stopSpeaking();
                  setCurrentIdx((i) => Math.min(scopedQuestions.length - 1, i + 1));
                }}
              >
                Next Question <ArrowRight size={16} aria-hidden="true" />
              </Button>
            ) : (
              <Button disabled={submitting} onClick={handleSubmit}>
                <Send size={16} aria-hidden="true" /> {isPractice ? 'Finish & View Score' : 'Submit Paper'}
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
