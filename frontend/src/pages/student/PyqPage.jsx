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
  Flame,
  Grid,
  HelpCircle,
  History,
  Info,
  Layers,
  Lightbulb,
  Play,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Square,
  Target,
  Trophy,
  Volume2,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';

import { Badge, Button, Card } from '../../components/ui';
import PyqPieChart from '../../components/PyqPieChart';
import VoiceControls from '../../components/VoiceControls';
import { InteractiveTamilText, ReadInTamilToggle } from '../../components/TamilReadingHelper';
import { getSavedReadTamilAid, setSavedReadTamilAid } from '../../data/tamilWordGlossary';
import { pyqService } from '../../services/pyqService';
import {
  buildTopicDrills,
  getFiftyFiftyRemoved,
  getPartITamilClue,
  getPassLadderStatus,
  getSentenceStarter,
  pickWarmupQuestions,
} from '../../utils/pyqHelpers';
import {
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioBatch,
  setSavedVoiceName,
  setSavedVoiceSpeed,
  speakTamil,
  speakText,
  stopSpeaking,
  subscribeAudioState,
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
  warmup: '5-Min Warmup (5 MCQs)',
  topic_drill: 'Topic Drill (2022–2026)',
  mini_mock: '34-Mark Scoring Mini-Mock',
  retry: 'Retry Wrong / Weak Qs',
};

const MODE_PART_FILTER = {
  part_I: 'PART_I',
  part_II: 'PART_II',
  part_III: 'PART_III',
  part_IV: 'PART_IV',
};

const CLIENT_ONLY_MODES = new Set(['warmup', 'topic_drill', 'mini_mock', 'retry']);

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
    if (filter) return q.part === filter;
    if (mode === 'mini_mock') return q.part === 'PART_I' || q.part === 'PART_II';
    return true;
  });

  const parts = {
    PART_I: { earned: 0, max: 0 },
    PART_II: { earned: 0, max: 0 },
    PART_III: { earned: 0, max: 0 },
    PART_IV: { earned: 0, max: 0 },
  };

  const groupsMax = {};
  const groupsEarned = {};
  const flatMode = mode === 'practice' || mode === 'retry' || mode === 'warmup' || mode === 'topic_drill';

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
      if (flatMode || !q.choice_group || !q.required_count) {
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
  const [audioState, setAudioState] = useState({ status: 'idle', text: '' });

  useEffect(() => subscribeAudioState(setAudioState), []);

  const isThisPlaying = Boolean(text) && audioState.status !== 'idle' && audioState.text === String(text);

  const handleSpeak = (e) => {
    e.stopPropagation();
    if (!text) return;
    if (isThisPlaying) {
      stopSpeaking();
      return;
    }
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
        'inline-flex shrink-0 items-center gap-1 rounded-full border font-bold transition',
        isThisPlaying
          ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
          : 'border-line bg-white text-ink-soft hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700',
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        className,
      )}
      aria-label={isThisPlaying ? 'Stop reading' : label || 'Listen'}
      title={isThisPlaying ? 'Stop reading' : label || 'Listen'}
    >
      {isThisPlaying ? (
        <Square size={size === 'xs' ? 10 : 12} className="fill-current" aria-hidden="true" />
      ) : (
        <Volume2 size={size === 'xs' ? 12 : 14} aria-hidden="true" />
      )}
      {(isThisPlaying || label) && <span>{isThisPlaying ? 'Stop' : label}</span>}
    </button>
  );
}

export default function PyqPage() {
  const queryClient = useQueryClient();
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const [voiceName, setVoiceName] = useState(() => getSavedVoiceName());
  const [readTamilAid, setReadTamilAid] = useState(() => getSavedReadTamilAid());

  const [selectedSlug, setSelectedSlug] = useState(null);
  const [activeMode, setActiveMode] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [attemptStatus, setAttemptStatus] = useState('in_progress');
  const [answers, setAnswers] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [revealed, setRevealed] = useState({});
  const [showPalette, setShowPalette] = useState(false);
  const [viewStage, setViewStage] = useState('hub'); // 'hub' | 'active' | 'marking' | 'result'
  const [retrySlugs, setRetrySlugs] = useState([]);
  const [customQuestions, setCustomQuestions] = useState([]);
  const [customTitle, setCustomTitle] = useState('');
  const [warmupRequeued, setWarmupRequeued] = useState(0);
  const [warmupMastered, setWarmupMastered] = useState({});
  const [clueOpen, setClueOpen] = useState({});
  const [fiftyFiftyOpen, setFiftyFiftyOpen] = useState({});
  const [writeHelperOpen, setWriteHelperOpen] = useState({});
  const [showTopicBrowser, setShowTopicBrowser] = useState(false);
  const [topicFilter, setTopicFilter] = useState('');
  const [miniMockYear, setMiniMockYear] = useState('');
  const [saveState, setSaveState] = useState('idle');
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  const saveTimerRef = useRef(null);

  const papersQuery = useQuery({
    queryKey: ['pyq-papers'],
    queryFn: () => pyqService.listPapers(),
    staleTime: 60_000,
  });

  const papers = useMemo(() => papersQuery.data || [], [papersQuery.data]);
  const paperSlugsKey = useMemo(() => papers.map((p) => p.slug).join(','), [papers]);

  const allPapersQuery = useQuery({
    queryKey: ['pyq-all-papers-detail', paperSlugsKey],
    queryFn: async () => {
      const results = await Promise.all(
        papers.map((p) =>
          queryClient.ensureQueryData({
            queryKey: ['pyq-paper', p.slug],
            queryFn: () => pyqService.getPaper(p.slug),
            staleTime: 5 * 60_000,
          }),
        ),
      );
      return results;
    },
    enabled: papers.length > 0,
    staleTime: 5 * 60_000,
  });

  const detailQuery = useQuery({
    queryKey: ['pyq-paper', selectedSlug],
    queryFn: () => pyqService.getPaper(selectedSlug),
    enabled: Boolean(selectedSlug),
    staleTime: 60_000,
  });

  const topicDrills = useMemo(() => buildTopicDrills(allPapersQuery.data || []), [allPapersQuery.data]);

  const filteredTopics = useMemo(() => {
    const q = topicFilter.trim().toLowerCase();
    if (!q) return topicDrills;
    return topicDrills.filter((t) => t.topic.toLowerCase().includes(q));
  }, [topicDrills, topicFilter]);

  const selectedMiniMockSlug = miniMockYear || papers[0]?.slug || '';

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
    if (activeMode === 'warmup' || activeMode === 'topic_drill' || activeMode === 'mini_mock') {
      return customQuestions;
    }
    if (activeMode === 'retry' && customQuestions.length > 0) {
      return customQuestions;
    }
    const all = detailQuery.data?.questions || [];
    if (activeMode === 'retry' && retrySlugs.length > 0) {
      const wanted = new Set(retrySlugs);
      return all.filter((q) => wanted.has(q.slug));
    }
    const partFilter = MODE_PART_FILTER[activeMode];
    if (partFilter) return all.filter((q) => q.part === partFilter);
    return all;
  }, [detailQuery.data?.questions, activeMode, retrySlugs, customQuestions]);

  const currentQuestion = scopedQuestions[currentIdx] || null;

  // Quietly preload active & next PYQ prompt, options, model answer & explanations
  useEffect(() => {
    if (viewStage !== 'active' || !currentQuestion) return;
    const nextQ = scopedQuestions[currentIdx + 1];
    const items = [];
    for (const q of [currentQuestion, nextQ]) {
      if (!q) continue;
      if (q.prompt) items.push({ text: q.prompt, lang: 'en' });
      if (Array.isArray(q.options)) {
        for (const opt of q.options) {
          if (opt?.text) items.push({ text: opt.text, lang: 'en' });
        }
      }
      if (q.model_answer) items.push({ text: q.model_answer, lang: 'en' });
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
      if (!selectedSlug || !activeMode || CLIENT_ONLY_MODES.has(activeMode)) return;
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

  useEffect(
    () => () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    [],
  );

  const resetSessionHelpers = () => {
    setClueOpen({});
    setFiftyFiftyOpen({});
    setWriteHelperOpen({});
    setRevealed({});
    setCurrentIdx(0);
    setShowPalette(false);
    setActionError('');
  };

  const ensureAllDetailsLoaded = async () => {
    if (allPapersQuery.data && allPapersQuery.data.length > 0) return allPapersQuery.data;
    const results = await Promise.all(
      papers.map((p) =>
        queryClient.ensureQueryData({
          queryKey: ['pyq-paper', p.slug],
          queryFn: () => pyqService.getPaper(p.slug),
        }),
      ),
    );
    return results;
  };

  const startWarmup = async () => {
    setStarting(true);
    stopSpeaking();
    try {
      const loaded = await ensureAllDetailsLoaded();
      const picks = pickWarmupQuestions(loaded, 5);
      if (!picks.length) {
        setActionError('No Part I questions available yet.');
        return;
      }
      resetSessionHelpers();
      setSelectedSlug(null);
      setAttemptId(null);
      setAttemptStatus('in_progress');
      setAnswers({});
      setRemainingSeconds(null);
      setCustomQuestions(picks);
      setCustomTitle('5-Min Warmup · Mixed 2022–2026');
      setWarmupRequeued(0);
      setWarmupMastered({});
      setActiveMode('warmup');
      setSaveState('idle');
      setViewStage('active');
    } catch (err) {
      setActionError(err?.message || 'Could not load warmup questions.');
    } finally {
      setStarting(false);
    }
  };

  const startTopicDrill = (bucket) => {
    stopSpeaking();
    resetSessionHelpers();
    setSelectedSlug(null);
    setAttemptId(null);
    setAttemptStatus('in_progress');
    setAnswers({});
    setRemainingSeconds(null);
    setCustomQuestions(bucket.questions);
    setCustomTitle(`${bucket.topic} · Repeated in ${bucket.yearCount}/${bucket.totalPapers} Papers`);
    setActiveMode('topic_drill');
    setSaveState('idle');
    setViewStage('active');
  };

  const startMiniMock = async (paperSlug) => {
    if (!paperSlug) return;
    setStarting(true);
    stopSpeaking();
    try {
      const detail = await queryClient.ensureQueryData({
        queryKey: ['pyq-paper', paperSlug],
        queryFn: () => pyqService.getPaper(paperSlug),
      });
      const qs = (detail.questions || []).filter((q) => q.part === 'PART_I' || q.part === 'PART_II');
      resetSessionHelpers();
      setSelectedSlug(paperSlug);
      setAttemptId(null);
      setAttemptStatus('in_progress');
      setAnswers({});
      setRemainingSeconds(60 * 60); // 60 minutes for 34-mark scoring mini-mock
      setCustomQuestions(qs);
      setCustomTitle(`${detail.year} Scoring Mini-Mock (Parts I + II · 34 Marks)`);
      setActiveMode('mini_mock');
      setSaveState('idle');
      setViewStage('active');
    } catch (err) {
      setActionError(err?.message || 'Could not start Mini-Mock.');
    } finally {
      setStarting(false);
    }
  };

  const startPaperMode = async (paperSlug, mode, { resume = true } = {}) => {
    setActionError('');
    setStarting(true);
    stopSpeaking();
    try {
      resetSessionHelpers();
      setCustomQuestions([]);
      setCustomTitle('');
      setSelectedSlug(paperSlug);
      setActiveMode(mode);
      setRetrySlugs([]);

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
    setCustomQuestions([]);
    setCustomTitle('');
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

  const handleSelectMcqOption = (q, optCode) => {
    updateAnswerEntry(q.slug, { option: optCode });
    if (activeMode === 'warmup') {
      const isRight = optCode.toLowerCase() === String(q.correct_option || '').toLowerCase();
      if (isRight) {
        setWarmupMastered((prev) => ({ ...prev, [q.slug]: true }));
      } else {
        // Re-queue wrong question inside Warmup so student gets another chance until right
        const baseKey = q._baseSlug || q.slug;
        setCustomQuestions((prev) => {
          const alreadyPendingAfter = prev
            .slice(currentIdx + 1)
            .some((item) => (item._baseSlug || item.slug) === baseKey);
          if (alreadyPendingAfter) return prev;
          setWarmupRequeued((n) => n + 1);
          return [...prev, { ...q, _baseSlug: baseKey, _isRetryLoop: true }];
        });
      }
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    stopSpeaking();
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    if (CLIENT_ONLY_MODES.has(activeMode)) {
      const hasSubjective = scopedQuestions.some((q) => q.part !== 'PART_I');
      setViewStage(activeMode === 'mini_mock' && hasSubjective ? 'marking' : 'result');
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
    const wrong = scopedQuestions.filter((q) => {
      const entry = answers[q.slug] || {};
      if (q.part === 'PART_I') {
        return !entry.option || entry.option.toLowerCase() !== String(q.correct_option || '').toLowerCase();
      }
      return entry.self_mark === 'half' || entry.self_mark === 'zero';
    });
    if (wrong.length === 0) return;
    // Deduplicate by slug if warmup had loop copies
    const seen = new Set();
    const uniqueWrong = wrong.filter((q) => {
      if (seen.has(q.slug)) return false;
      seen.add(q.slug);
      return true;
    });
    resetSessionHelpers();
    setCustomQuestions(uniqueWrong);
    setCustomTitle('Retry Wrong / Weak Questions');
    setRetrySlugs(uniqueWrong.map((q) => q.slug));
    setActiveMode('retry');
    setViewStage('active');
  };

  const appendToAnswer = (qSlug, snippet) => {
    setAnswers((prev) => {
      const existing = prev[qSlug] || {};
      const cur = String(existing.text || '');
      const sep = cur && !cur.endsWith('\n') && !cur.endsWith(' ') ? (snippet.includes('\n') ? '\n\n' : ' ') : '';
      const nextText = `${cur}${sep}${snippet}`;
      const next = { ...prev, [qSlug]: { ...existing, text: nextText } };
      scheduleSync(next, remainingSeconds);
      return next;
    });
  };

  // Choice-group stats (for official board cap indicators in Exam/Part/Mini-Mock modes)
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

  const breakdownQuestions = useMemo(() => {
    if (CLIENT_ONLY_MODES.has(activeMode)) {
      const seen = new Set();
      return scopedQuestions.filter((q) => {
        const key = q._baseSlug || q.slug;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    return detailQuery.data?.questions || [];
  }, [activeMode, scopedQuestions, detailQuery.data?.questions]);

  const breakdown = useMemo(
    () => computeLocalBreakdown(breakdownQuestions, answers, activeMode || 'exam'),
    [breakdownQuestions, answers, activeMode],
  );

  const currentPaper = detailQuery.data || papers.find((p) => p.slug === selectedSlug);
  const nextPaper = useMemo(() => {
    if (!papers.length || !selectedSlug) return null;
    const idx = papers.findIndex((p) => p.slug === selectedSlug);
    return papers[(idx + 1) % papers.length];
  }, [papers, selectedSlug]);

  // =================== HUB VIEW ===================
  if (viewStage === 'hub') {
    const totalPapersCount = papers.length || 5;
    const topRepeated = topicDrills.slice(0, 6);

    return (
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge tone="brand">TN 12th Public Exam Papers · 2022–2026</Badge>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              PYQ Papers <span className="text-brand-600">(5 Years · 90 Marks)</span>
            </h1>
            <p className="mt-1 text-sm font-medium text-ink-soft">
              Start small with the Easy Pass Ladder, drill the most repeated questions across {totalPapersCount} years,
              or write a full official 90-mark board paper.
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

        {/* 4-Step Easy Pass Ladder */}
        <section className="rounded-3xl bg-ink p-5 text-white shadow-soft sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-widest text-sun-400 uppercase">
                <Sparkles size={13} aria-hidden="true" /> Easy Pass Ladder
              </p>
              <h2 className="mt-1 text-lg font-extrabold text-white sm:text-xl">
                4 simple steps from zero fear to high marks
              </h2>
            </div>
            <Badge tone="sun">35 Pass · 50 Safe · 70+ Star</Badge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* Step 1: 5-Min Warmup */}
            <div className="flex flex-col justify-between rounded-2xl bg-white/8 p-4 ring-1 ring-white/12">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-sun-400 px-2 py-0.5 text-[10px] font-extrabold text-ink uppercase">
                    Step 1
                  </span>
                  <Flame size={16} className="text-sun-400" aria-hidden="true" />
                </div>
                <h3 className="mt-2.5 text-sm font-extrabold text-white">5-Min Warmup</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-white/70">
                  5 easy Part I MCQs with Tamil Clue, 50/50 lifeline & auto-retry until right.
                </p>
              </div>
              <Button
                size="sm"
                className="mt-3 w-full justify-center bg-sun-400 text-ink hover:bg-sun-300"
                disabled={starting || papersQuery.isLoading || papers.length === 0}
                onClick={startWarmup}
              >
                <Play size={14} aria-hidden="true" /> Start 5 Qs
              </Button>
            </div>

            {/* Step 2: Topic Drills */}
            <div className="flex flex-col justify-between rounded-2xl bg-white/8 p-4 ring-1 ring-white/12">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-brand-400 px-2 py-0.5 text-[10px] font-extrabold text-ink uppercase">
                    Step 2
                  </span>
                  <Layers size={16} className="text-brand-300" aria-hidden="true" />
                </div>
                <h3 className="mt-2.5 text-sm font-extrabold text-white">Topic Drills (5 Yrs)</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-white/70">
                  Most repeated questions grouped across {totalPapersCount} papers with Tamil help.
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3 w-full justify-center border-white/20 bg-white/12 text-white hover:bg-white/20"
                disabled={papers.length === 0}
                onClick={() => setShowTopicBrowser((v) => !v)}
              >
                <Target size={14} aria-hidden="true" /> {showTopicBrowser ? 'Hide Topics' : 'Browse Topics'}
              </Button>
            </div>

            {/* Step 3: 34-Mark Mini-Mock */}
            <div className="flex flex-col justify-between rounded-2xl bg-white/8 p-4 ring-1 ring-white/12">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-mint-400 px-2 py-0.5 text-[10px] font-extrabold text-ink uppercase">
                    Step 3
                  </span>
                  <Clock size={16} className="text-mint-400" aria-hidden="true" />
                </div>
                <h3 className="mt-2.5 text-sm font-extrabold text-white">34-Mark Mini-Mock</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-white/70">
                  Parts I + II (20 + 14 = 34m) — fast practice right next to Pass Mark!
                </p>
                {papers.length > 0 && (
                  <select
                    aria-label="Choose year for Mini-Mock"
                    value={selectedMiniMockSlug}
                    onChange={(e) => setMiniMockYear(e.target.value)}
                    className="mt-2 w-full rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold text-white outline-none ring-1 ring-white/20"
                  >
                    {papers.map((p) => (
                      <option key={p.slug} value={p.slug} className="text-ink">
                        {p.year} Paper (34 Marks)
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3 w-full justify-center border-white/20 bg-white/12 text-white hover:bg-white/20"
                disabled={starting || !selectedMiniMockSlug}
                onClick={() => startMiniMock(selectedMiniMockSlug)}
              >
                <Play size={14} aria-hidden="true" /> Start 34m Mock
              </Button>
            </div>

            {/* Step 4: Full Board Exam */}
            <div className="flex flex-col justify-between rounded-2xl bg-white/8 p-4 ring-1 ring-white/12">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-ink uppercase">
                    Step 4
                  </span>
                  <Trophy size={16} className="text-sun-400" aria-hidden="true" />
                </div>
                <h3 className="mt-2.5 text-sm font-extrabold text-white">Full Board Exam</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-white/70">
                  All {totalPapersCount} official 90-mark papers below with 3h timer & self-marking.
                </p>
              </div>
              <a
                href="#full-papers"
                className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-ink transition hover:bg-sun-50"
              >
                Pick a Year ↓
              </a>
            </div>
          </div>
        </section>

        {/* Expandable Topic Drills Browser (2022–2026 Most Repeated First) */}
        {(showTopicBrowser || topRepeated.length > 0) && (
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Badge tone="brand">Step 2 · Most Repeated First</Badge>
                <h2 className="mt-1 text-base font-extrabold text-ink">
                  Topic Drills ({papers.length > 0 ? '2022–2026 Combined' : 'Loading...'})
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {showTopicBrowser && (
                  <input
                    type="search"
                    value={topicFilter}
                    onChange={(e) => setTopicFilter(e.target.value)}
                    placeholder="Search topic..."
                    className="rounded-xl border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink outline-none focus:border-brand-500"
                  />
                )}
                <Button variant="ghost" size="sm" onClick={() => setShowTopicBrowser((v) => !v)}>
                  {showTopicBrowser ? 'Show Top 6' : `View All (${topicDrills.length})`}
                </Button>
              </div>
            </div>

            {allPapersQuery.isLoading ? (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 animate-pulse rounded-2xl bg-paper" />
                ))}
              </div>
            ) : (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {(showTopicBrowser ? filteredTopics : topRepeated).map((bucket) => (
                  <button
                    key={bucket.topic}
                    type="button"
                    onClick={() => startTopicDrill(bucket)}
                    className="flex flex-col items-start justify-between gap-2 rounded-2xl border border-line bg-paper/50 p-3.5 text-left transition hover:border-brand-400 hover:bg-brand-50/40"
                  >
                    <div className="flex w-full items-start justify-between gap-2">
                      <span className="text-sm font-extrabold text-ink">{bucket.topic}</span>
                      <Badge tone={bucket.yearCount >= bucket.totalPapers ? 'rose' : bucket.yearCount >= 3 ? 'sun' : 'neutral'}>
                        Repeated in {bucket.yearCount} / {bucket.totalPapers}
                      </Badge>
                    </div>
                    <div className="flex w-full items-center justify-between text-[11px] font-semibold text-ink-muted">
                      <span>
                        {bucket.questionCount} Qs · {bucket.years.join(', ')}
                      </span>
                      <span className="font-extrabold text-brand-700">Drill →</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Step 4: Individual Year Papers */}
        <div id="full-papers" className="scroll-mt-6 space-y-3">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-ink">Step 4 · Full Board Papers (90 Marks)</h2>
              <p className="text-xs font-medium text-ink-soft">
                Official verified papers with 3-hour Real Exam Mode, Practice Mode, and Part-Wise Quick Tests.
              </p>
            </div>
          </div>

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
                          <h3 className="mt-2.5 text-xl font-extrabold text-ink">{paper.title}</h3>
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
        </div>

        <Card className="bg-brand-50/60 p-5">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink">
            <Info size={16} className="text-brand-600" aria-hidden="true" />
            How to get the best score using PYQ Papers
          </h3>
          <div className="mt-2 grid gap-2 text-xs font-medium text-ink-soft sm:grid-cols-3">
            <p>
              <strong className="text-ink">1. Warmup & Topic Drills:</strong> Use Tamil Clues, 50/50 lifeline, and
              sentence starters with zero panic.
            </p>
            <p>
              <strong className="text-ink">2. 34-Mark Mini-Mock:</strong> Practice Parts I + II first so you lock in
              your pass mark quickly.
            </p>
            <p>
              <strong className="text-ink">3. Real Exam Mode:</strong> Official 3-hour timer with helpers turned off,
              then self-mark with Model Answers.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  // =================== GUIDED MARKING SHEET (POST-EXAM / MINI-MOCK) ===================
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
                Check Your Answers · Live Score:{' '}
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
    const wrongItems = breakdownQuestions.filter((q) => {
      const entry = answers[q.slug] || {};
      if (q.part === 'PART_I') {
        return !entry.option || entry.option.toLowerCase() !== String(q.correct_option || '').toLowerCase();
      }
      return entry.self_mark === 'half' || entry.self_mark === 'zero';
    });
    const pct = breakdown.totalMax > 0 ? Math.round((breakdown.totalEarned / breakdown.totalMax) * 100) : 0;
    const ladder = getPassLadderStatus(breakdown.totalEarned, breakdown.totalMax);
    const passPct = Math.round((ladder.passMark / (breakdown.totalMax || 90)) * 100);
    const safePct = Math.round((ladder.safeZone / (breakdown.totalMax || 90)) * 100);
    const starPct = Math.round((ladder.starZone / (breakdown.totalMax || 90)) * 100);

    return (
      <div className="mx-auto max-w-4xl space-y-5 pb-14">
        <section className="rounded-3xl bg-ink p-6 text-white shadow-soft sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-widest text-sun-400 uppercase">
                <Trophy size={14} aria-hidden="true" /> Paper Scorecard ·{' '}
                {customTitle || currentPaper?.year || 'PYQ'}
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-3">
                <h1 className="text-4xl font-extrabold tracking-tight">
                  {breakdown.totalEarned} <span className="text-xl text-white/60">/ {breakdown.totalMax}</span>
                </h1>
                <Badge tone={ladder.tone}>{ladder.badge}</Badge>
              </div>
              <p className="mt-1.5 text-sm font-medium text-white/80">{ladder.en}</p>
              <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-sun-300">
                <span>{ladder.ta}</span>
                <SpeakBtn text={ladder.ta} lang="ta" speed={speed} size="xs" label="தமிழ்" />
              </div>
            </div>
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-white/10 text-3xl font-extrabold text-sun-400 ring-1 ring-white/15">
              {pct}%
            </div>
          </div>

          {/* Pass & High-Score Ladder Meter */}
          <div className="mt-6 rounded-2xl bg-white/8 p-4 ring-1 ring-white/12">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-white/80">
              <span>Pass & High-Score Ladder</span>
              <span className="text-sun-300">
                {ladder.passMark} = Pass! · {ladder.safeZone} = Safe Zone! · {ladder.starZone}+ = Star!
              </span>
            </div>
            <div className="relative mt-3 h-4 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-500',
                  ladder.tier === 'star'
                    ? 'bg-mint-400'
                    : ladder.tier === 'safe'
                      ? 'bg-brand-400'
                      : ladder.tier === 'pass'
                        ? 'bg-sun-400'
                        : 'bg-rose-400',
                )}
                style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
              />
              <span
                className="absolute inset-y-0 w-0.5 bg-white/75"
                style={{ left: `${passPct}%` }}
                title={`Pass: ${ladder.passMark}`}
              />
              <span
                className="absolute inset-y-0 w-0.5 bg-white/75"
                style={{ left: `${safePct}%` }}
                title={`Safe Zone: ${ladder.safeZone}`}
              />
              <span
                className="absolute inset-y-0 w-0.5 bg-sun-300"
                style={{ left: `${starPct}%` }}
                title={`Star: ${ladder.starZone}`}
              />
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px] font-bold text-white/70">
              <span className={breakdown.totalEarned >= ladder.passMark ? 'text-sun-300' : undefined}>
                {ladder.passMark}/{breakdown.totalMax} Pass
              </span>
              <span className={breakdown.totalEarned >= ladder.safeZone ? 'text-brand-200' : undefined}>
                {ladder.safeZone}/{breakdown.totalMax} Safe
              </span>
              <span className={breakdown.totalEarned >= ladder.starZone ? 'text-mint-300' : undefined}>
                {ladder.starZone}+ Star
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            <Button variant="soft" onClick={() => startPaperMode(nextPaper.slug, 'practice', { resume: false })}>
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
            {breakdownQuestions.map((q) => {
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
                      {q._paperYear && <Badge tone="neutral">{q._paperYear}</Badge>}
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

  // =================== ACTIVE WORKSPACE ===================
  const isStrictExam = activeMode === 'exam';
  const isPractice =
    activeMode === 'practice' || activeMode === 'retry' || activeMode === 'warmup' || activeMode === 'topic_drill';
  const showPartIHelpers = isPractice; // Strictly hidden in Real Exam / Mini-Mock / Part Quick Tests
  const showWriteHelper = activeMode !== 'exam'; // Hidden in Real Exam Mode only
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
  const removedCodes =
    isPartI && currentQuestion && fiftyFiftyOpen[currentQuestion.slug] ? getFiftyFiftyRemoved(currentQuestion) : [];
  const clueTextTa = isPartI && currentQuestion ? getPartITamilClue(currentQuestion) : '';
  const starterFrame = !isPartI && currentQuestion ? getSentenceStarter(currentQuestion) : null;
  const warmupDoneCount = Object.keys(warmupMastered).length;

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
                {customTitle || (
                  <>
                    {currentPaper?.year} Board Paper ·{' '}
                    <span className="text-brand-600">{MODE_LABELS[activeMode] || activeMode}</span>
                  </>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink-muted">
                <span>
                  Q {currentIdx + 1} / {scopedQuestions.length}
                </span>
                {activeMode === 'warmup' && (
                  <span className="text-mint-700">
                    {warmupDoneCount}/5 Mastered
                    {warmupRequeued > 0 ? ` · ${warmupRequeued} retry queued` : ''}
                  </span>
                )}
                {!CLIENT_ONLY_MODES.has(activeMode) && saveState === 'saving' && (
                  <span className="inline-flex items-center gap-1 text-sun-700">
                    <Save size={11} aria-hidden="true" /> Saving...
                  </span>
                )}
                {!CLIENT_ONLY_MODES.has(activeMode) && saveState === 'saved' && (
                  <span className="inline-flex items-center gap-1 text-mint-700">
                    <CheckCircle2 size={11} aria-hidden="true" /> Saved
                  </span>
                )}
                {!CLIENT_ONLY_MODES.has(activeMode) && saveState === 'error' && (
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
                  remainingSeconds < 300 ? 'bg-rose-50 text-rose-700 ring-rose-200' : 'bg-paper text-ink ring-line',
                )}
              >
                <Clock size={14} aria-hidden="true" /> {formatTimer(remainingSeconds)}
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={() => setShowPalette((v) => !v)}>
              <Grid size={14} aria-hidden="true" /> Palette
            </Button>
            <Button size="sm" disabled={submitting} onClick={handleSubmit}>
              <Send size={14} aria-hidden="true" />{' '}
              {submitting ? 'Submitting...' : isPractice ? 'View Score' : 'Submit Paper'}
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <VoiceControls
            speed={speed}
            onSpeedChange={handleSpeedChange}
            voiceName={voiceName}
            onVoiceChange={handleVoiceChange}
          />
          {!isStrictExam && (
            <ReadInTamilToggle
              enabled={readTamilAid}
              onToggle={(v) => {
                setReadTamilAid(v);
                setSavedReadTamilAid(v);
              }}
            />
          )}
        </div>
      </Card>

      {actionError && (
        <Card className="border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">{actionError}</Card>
      )}

      {/* Question Palette */}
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
                  key={`${q.slug}-${idx}`}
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
                  {q._paperYear ? `${String(q._paperYear).slice(-2)}·` : ''}
                  {q.q_number}
                  {q.sub_label || ''}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Active Question Card */}
      {detailQuery.isLoading && !currentQuestion ? (
        <Card className="p-8 text-center text-sm font-semibold text-ink-muted">Loading question paper...</Card>
      ) : !currentQuestion ? (
        <Card className="p-8 text-center text-sm font-semibold text-ink-muted">No questions found.</Card>
      ) : (
        <Card className="space-y-4 p-5 sm:p-7">
          {/* Section header + Choice tracker */}
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {currentQuestion._paperYear && <Badge tone="sun">{currentQuestion._paperYear} Paper</Badge>}
                {currentQuestion._isRetryLoop && <Badge tone="rose">Try Again!</Badge>}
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
                <InteractiveTamilText
                  text={currentQuestion.passage_or_lines}
                  enabled={readTamilAid && !isStrictExam}
                  hoverMode={!isStrictExam}
                  speed={speed}
                  voiceName={voiceName}
                />
              </p>
            </div>
          )}

          {/* Pie Chart OR Data Table (2022–2025) */}
          <PyqPieChart chartData={currentQuestion.chart_data} />

          {/* Main Prompt (click/hover any word for audio + EN/TA meaning outside Real Exam Mode) */}
          <div className="flex items-start justify-between gap-3 pb-1">
            <h2 className="min-w-0 flex-1 whitespace-pre-line text-base font-extrabold leading-loose text-ink sm:text-lg">
              {isStrictExam ? (
                renderPromptWithUnderline(currentQuestion.prompt, currentQuestion.underlined_text)
              ) : (
                <InteractiveTamilText
                  text={currentQuestion.prompt}
                  enabled={readTamilAid}
                  hoverMode={true}
                  underlinedText={currentQuestion.underlined_text}
                  speed={speed}
                  voiceName={voiceName}
                />
              )}
            </h2>
            <SpeakBtn text={currentQuestion.prompt} speed={speed} voiceName={voiceName} label="Listen" />
          </div>

          {/* Part I Anti-Panic Helpers (Warmup / Practice / Topic Drill only — hidden in Real Exam!) */}
          {isPartI && showPartIHelpers && !isStrictExam && (
            <div className="relative z-10 mt-1 space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setClueOpen((prev) => ({ ...prev, [currentQuestion.slug]: !prev[currentQuestion.slug] }))}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition',
                    clueOpen[currentQuestion.slug]
                      ? 'border-sun-400 bg-sun-100 text-ink'
                      : 'border-line bg-paper text-ink-soft hover:border-sun-300 hover:bg-sun-50',
                  )}
                >
                  <Lightbulb size={14} aria-hidden="true" /> Tamil Clue
                </button>
                <button
                  type="button"
                  disabled={Boolean(fiftyFiftyOpen[currentQuestion.slug]) || hasChosenMcq}
                  onClick={() => setFiftyFiftyOpen((prev) => ({ ...prev, [currentQuestion.slug]: true }))}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition',
                    fiftyFiftyOpen[currentQuestion.slug]
                      ? 'border-brand-300 bg-brand-50 text-brand-700'
                      : 'border-line bg-paper text-ink-soft hover:border-brand-300 hover:bg-brand-50 disabled:opacity-50',
                  )}
                >
                  <HelpCircle size={14} aria-hidden="true" />{' '}
                  {fiftyFiftyOpen[currentQuestion.slug] ? '50/50 Used' : '50/50 Remove 2 Wrong'}
                </button>
              </div>
              {clueOpen[currentQuestion.slug] && clueTextTa && (
                <div className="flex items-start justify-between gap-2 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-xs font-bold text-ink">
                  <span>{clueTextTa}</span>
                  <SpeakBtn text={clueTextTa} lang="ta" speed={speed} size="xs" label="தமிழ்" />
                </div>
              )}
            </div>
          )}

          {/* Part I Options */}
          {isPartI ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(currentQuestion.options || []).map((opt) => {
                const selected = entry.option === opt.code;
                const isRemoved = removedCodes.includes(String(opt.code || '').toLowerCase());
                const isCorrect = opt.code.toLowerCase() === String(currentQuestion.correct_option || '').toLowerCase();
                let cls = 'border-line bg-white hover:border-brand-300 hover:bg-brand-50/40';
                if (isRemoved && !showAnswerNow) {
                  cls = 'border-dashed border-line bg-paper/40 opacity-40 line-through pointer-events-none';
                } else if (showAnswerNow) {
                  if (isCorrect) cls = 'border-mint-500 bg-mint-50 text-mint-900';
                  else if (selected && !isCorrect) cls = 'border-rose-400 bg-rose-50 text-rose-900';
                } else if (selected) {
                  cls = 'border-brand-600 bg-brand-50 text-brand-900 ring-2 ring-brand-200';
                }

                return (
                  <div
                    key={opt.code}
                    role="button"
                    aria-disabled={isRemoved && !showAnswerNow ? true : undefined}
                    tabIndex={isRemoved && !showAnswerNow ? -1 : 0}
                    onClick={() => {
                      if (isRemoved && !showAnswerNow) return;
                      handleSelectMcqOption(currentQuestion, opt.code);
                      speakText(opt.text, { speed, voiceName });
                    }}
                    onKeyDown={(e) => {
                      if (isRemoved && !showAnswerNow) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectMcqOption(currentQuestion, opt.code);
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
            /* Parts II–IV Hybrid Answer Box + Help Me Write */
            <div className="space-y-3">
              {showWriteHelper && (
                <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setWriteHelperOpen((prev) => ({
                          ...prev,
                          [currentQuestion.slug]: !prev[currentQuestion.slug],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-800"
                    >
                      <Wand2 size={14} aria-hidden="true" /> Help Me Write{' '}
                      <span className="font-semibold text-brand-600">
                        ({writeHelperOpen[currentQuestion.slug] ? 'Hide' : 'Tamil clue · Starter · Keywords'})
                      </span>
                    </button>
                    {starterFrame && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => appendToAnswer(currentQuestion.slug, starterFrame.template)}
                      >
                        + Insert {starterFrame.label}
                      </Button>
                    )}
                  </div>

                  {writeHelperOpen[currentQuestion.slug] && (
                    <div className="mt-3 space-y-2.5 border-t border-brand-200/70 pt-3">
                      {currentQuestion.explanation_ta && !/[A-Za-z]/.test(currentQuestion.explanation_ta) && (
                        <div className="flex items-start justify-between gap-2 rounded-xl bg-sun-50 px-3 py-2 text-xs font-bold text-ink">
                          <span>{currentQuestion.explanation_ta}</span>
                          <SpeakBtn text={currentQuestion.explanation_ta} lang="ta" speed={speed} size="xs" label="தமிழ்" />
                        </div>
                      )}
                      {currentQuestion.keywords?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-extrabold text-ink-muted uppercase">Tap to insert:</span>
                          {currentQuestion.keywords.map((kw) => (
                            <button
                              key={kw}
                              type="button"
                              onClick={() => appendToAnswer(currentQuestion.slug, kw)}
                              className="rounded-full border border-brand-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-brand-800 transition hover:bg-brand-600 hover:text-white"
                            >
                              + {kw}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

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
                          {activeMode === 'warmup' ? ' · Will ask again at the end!' : ''}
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
