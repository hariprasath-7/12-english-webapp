import { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  BookText,
  FileText,
  GitBranch,
  GraduationCap,
  Headphones,
  Home,
  Keyboard,
  Layers,
  LineChart,
  LogOut,
  Menu,
  PenTool,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import GlobalAudioBar from '../components/GlobalAudioBar';
import { clearPersistedQueryCache } from '../utils/queryCache';
import { getSavedVoiceName, idleWarmupVoice } from '../utils/tts';
import { cn } from '../utils/cn';
import { initials } from '../utils/format';

const EXAM_DRAWER_ITEMS = [
  {
    to: '/one-marks',
    label: 'One-Marks Hub (15 Topics)',
    desc: 'Abbreviations, Compound, Idioms, Plurals & more',
    icon: Layers,
  },
  {
    to: '/poetry',
    label: 'Poem Q&A, Figures & ERC',
    desc: '6 Poems · Q.21–26 & Q.31–33',
    icon: Sparkles,
  },
  {
    to: '/prose-qa',
    label: 'Prose Q&A (2 Marks)',
    desc: 'Units 1–6 · Q.34–36 with keywords',
    icon: BookText,
  },
  {
    to: '/grammar',
    label: 'Grammar (2 Marks)',
    desc: 'Conditional, Voice & Transform · Q.28–30',
    icon: GitBranch,
  },
  {
    to: '/spot-errors',
    label: 'Spot the Errors',
    desc: '141 Q.46 sentences + 5 Field Match',
    icon: AlertTriangle,
  },
  {
    to: '/writing',
    label: 'Writing Guides (3 & 5 Marks)',
    desc: 'Proverbs, Process, Notice, Letters & Bio-Data',
    icon: PenTool,
  },
  {
    to: '/paragraphs',
    label: '5-Mark Paragraphs',
    desc: 'Prose · Poem · Supplementary',
    icon: FileText,
  },
  {
    to: '/pyq',
    label: 'PYQ Papers (90 Marks)',
    desc: '2022–2026 Public Exam papers',
    icon: GraduationCap,
  },
  {
    to: '/spelling',
    label: 'Spelling Test',
    desc: 'Synonyms, Antonyms & One-Marks dictation',
    icon: Keyboard,
  },
  {
    to: '/proverbs',
    label: 'Proverbs Hub (PYQ)',
    desc: '35 proverbs · 12 Board · Un-Scramble & Match',
    icon: BookOpen,
  },
  {
    to: '/cheat-sheets',
    label: 'Visual Cheat Sheets',
    desc: 'Printable 12 story scenes, rules & formats',
    icon: Sparkles,
  },
];

export function BrandMark({ tone = 'dark' }) {
  return (
    <Link to="/synonyms" className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sun-400 text-ink">
        <BookOpen size={19} aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span
          className={cn('block text-[15px] font-extrabold tracking-tight', tone === 'dark' ? 'text-white' : 'text-ink')}
        >
          Padikkalam <span className={tone === 'dark' ? 'text-sun-400' : 'text-sun-600'}>12</span>
        </span>
        <span className={cn('block text-[11px] font-medium', tone === 'dark' ? 'text-white/55' : 'text-ink-muted')}>
          12th English, made simple
        </span>
      </span>
    </Link>
  );
}

function SidebarLink({ to, icon: Icon, label }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
          isActive ? 'bg-white/12 text-white' : 'text-white/65 hover:bg-white/8 hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={18} className={isActive ? 'text-sun-400' : undefined} aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [examDrawerOpen, setExamDrawerOpen] = useState(false);
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);

  // Lock background page scroll whenever a mobile menu or sheet is open (Issue #17).
  useBodyScrollLock(navDrawerOpen || examDrawerOpen);

  // Quietly warm up voice audio once after the page is idle (zero slowdown on first paint)
  useEffect(() => {
    idleWarmupVoice(getSavedVoiceName());
  }, []);
  const isExamActive = [
    '/one-marks',
    '/poetry',
    '/prose-qa',
    '/grammar',
    '/spot-errors',
    '/writing',
    '/paragraphs',
    '/pyq',
    '/spelling',
  ].some((p) => location.pathname.startsWith(p));

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    clearPersistedQueryCache();
    try {
      await queryClient.invalidateQueries();
      setLastSyncedAt(new Date());
    } finally {
      setTimeout(() => setRefreshing(false), 350);
    }
  };

  const refreshTitle = lastSyncedAt
    ? `Synced at ${lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — click to refresh`
    : 'Refresh cached data';

  return (
    <div className="min-h-screen bg-paper md:flex">
      {/* Desktop Left Sidebar — matching Admin midnight ink + warm gold aesthetic */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:bg-ink md:px-4 md:py-5">
        <div className="flex items-center justify-between px-2">
          <BrandMark tone="dark" />
          <button
            type="button"
            onClick={handleRefresh}
            className="rounded-lg p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white"
            aria-label="Refresh cached data"
            title={refreshTitle}
          >
            <RefreshCw size={15} className={cn(refreshing && 'animate-spin text-sun-400')} aria-hidden="true" />
          </button>
        </div>

        <nav className="mt-8 flex-1 space-y-5 overflow-y-auto" aria-label="Main navigation">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">Start Here</p>
            <SidebarLink to="/home" icon={Home} label="Today's Plan" />
            <SidebarLink to="/cheat-sheets" icon={BookOpen} label="Cheat Sheets" />
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">1-Mark</p>
            <SidebarLink to="/synonyms" icon={Headphones} label="Synonyms" />
            <SidebarLink to="/antonyms" icon={ArrowLeftRight} label="Antonyms" />
            <SidebarLink to="/one-marks" icon={Layers} label="One-Marks" />
            <SidebarLink to="/spelling" icon={Keyboard} label="Spelling Test" />
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">
              2-Mark &amp; Errors
            </p>
            <SidebarLink to="/poetry" icon={Sparkles} label="Poem Q&A" />
            <SidebarLink to="/prose-qa" icon={BookText} label="Prose Q&A" />
            <SidebarLink to="/grammar" icon={GitBranch} label="Grammar" />
            <SidebarLink to="/spot-errors" icon={AlertTriangle} label="Spot Errors" />
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">
              3 &amp; 5-Mark
            </p>
            <SidebarLink to="/writing" icon={PenTool} label="Writing Guides" />
            <SidebarLink to="/proverbs" icon={BookOpen} label="Proverbs (PYQ)" />
            <SidebarLink to="/paragraphs" icon={FileText} label="5-Mark Paragraphs" />
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">
              Full Papers
            </p>
            <SidebarLink to="/pyq" icon={GraduationCap} label="PYQ Papers" />
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">My Score</p>
            <SidebarLink to="/progress" icon={LineChart} label="Progress" />
          </div>
        </nav>

        <div className="space-y-2 border-t border-white/10 pt-4">
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/65 transition hover:bg-white/8 hover:text-white"
            >
              <ShieldCheck size={17} aria-hidden="true" /> Admin Panel
            </Link>
          )}
          <div className="flex items-center gap-3 rounded-xl bg-white/6 px-3 py-2.5">
            <Link to="/profile" className="flex min-w-0 flex-1 items-center gap-3" aria-label="Open profile">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sun-400 text-xs font-bold text-ink">
                {initials(user?.full_name || user?.email)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-white">{user?.full_name || 'Student'}</p>
                <p className="truncate text-[11px] text-white/55">{user?.email}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="shrink-0 rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-40 border-b border-white/10 bg-ink md:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setNavDrawerOpen(true)}
                className="rounded-xl p-2 text-white/80 hover:bg-white/10 hover:text-white"
                aria-label="Open navigation menu"
              >
                <Menu size={21} aria-hidden="true" />
              </button>
              <BrandMark tone="dark" />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRefresh}
                className="rounded-lg p-2 text-white/65 hover:bg-white/10 hover:text-white"
                aria-label="Refresh cached data"
                title="Refresh data"
              >
                <RefreshCw size={16} className={cn(refreshing && 'animate-spin text-sun-400')} aria-hidden="true" />
              </button>
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white"
                >
                  <ShieldCheck size={14} aria-hidden="true" /> Admin
                </Link>
              )}
              <Link to="/profile" className="flex items-center rounded-full p-0.5" aria-label="Open profile">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sun-400 text-xs font-bold text-ink">
                  {initials(user?.full_name || user?.email)}
                </span>
              </Link>
            </div>
          </div>
        </header>

        {/* Mobile Full Slide-Out Navbar Drawer (all divisions) */}
        {navDrawerOpen && (
          <div
            className="fixed inset-0 z-50 flex touch-none overscroll-none bg-ink/60 backdrop-blur-[2px] md:hidden"
            onClick={() => setNavDrawerOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="All divisions navigation"
          >
            <aside
              className="flex h-dvh w-72 max-w-[85vw] flex-col touch-auto bg-ink px-4 py-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between px-1">
                <BrandMark tone="dark" />
                <button
                  type="button"
                  onClick={() => setNavDrawerOpen(false)}
                  className="rounded-xl p-2 text-white/70 hover:bg-white/10 hover:text-white"
                  aria-label="Close navigation menu"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <nav
                className="mt-6 min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]"
                aria-label="Mobile all divisions"
                onClick={() => setNavDrawerOpen(false)}
              >
                <div className="space-y-1">
                  <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">
                    Start Here
                  </p>
                  <SidebarLink to="/home" icon={Home} label="Today's Plan" />
                  <SidebarLink to="/cheat-sheets" icon={BookOpen} label="Cheat Sheets" />
                </div>
                <div className="space-y-1">
                  <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">1-Mark</p>
                  <SidebarLink to="/synonyms" icon={Headphones} label="Synonyms" />
                  <SidebarLink to="/antonyms" icon={ArrowLeftRight} label="Antonyms" />
                  <SidebarLink to="/one-marks" icon={Layers} label="One-Marks" />
                  <SidebarLink to="/spelling" icon={Keyboard} label="Spelling Test" />
                </div>
                <div className="space-y-1">
                  <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">
                    2-Mark &amp; Errors
                  </p>
                  <SidebarLink to="/poetry" icon={Sparkles} label="Poem Q&A" />
                  <SidebarLink to="/prose-qa" icon={BookText} label="Prose Q&A" />
                  <SidebarLink to="/grammar" icon={GitBranch} label="Grammar" />
                  <SidebarLink to="/spot-errors" icon={AlertTriangle} label="Spot Errors" />
                </div>
                <div className="space-y-1">
                  <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">
                    3 &amp; 5-Mark
                  </p>
                  <SidebarLink to="/writing" icon={PenTool} label="Writing Guides" />
                  <SidebarLink to="/proverbs" icon={BookOpen} label="Proverbs (PYQ)" />
                  <SidebarLink to="/paragraphs" icon={FileText} label="5-Mark Paragraphs" />
                </div>
                <div className="space-y-1">
                  <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">
                    Full Papers
                  </p>
                  <SidebarLink to="/pyq" icon={GraduationCap} label="PYQ Papers" />
                </div>
                <div className="space-y-1">
                  <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-white/40 uppercase">
                    My Score
                  </p>
                  <SidebarLink to="/progress" icon={LineChart} label="Progress" />
                </div>
              </nav>

              <div className="space-y-2 border-t border-white/10 pt-4">
                {user?.role === 'admin' && (
                  <Link
                    to="/admin"
                    onClick={() => setNavDrawerOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/75 hover:bg-white/10 hover:text-white"
                  >
                    <ShieldCheck size={17} aria-hidden="true" /> Admin Panel
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/75 hover:bg-white/10 hover:text-white"
                >
                  <LogOut size={17} aria-hidden="true" /> Sign out
                </button>
              </div>
            </aside>
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-8 md:pb-12">
          <Outlet />
        </main>
        <GlobalAudioBar />
      </div>

      {/* Mobile Exam Drawer */}
      {examDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex touch-none overscroll-none items-end bg-ink/50 backdrop-blur-[2px] md:hidden"
          onClick={() => setExamDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Exam Practice menu"
        >
          <div
            className="safe-bottom flex max-h-[85dvh] w-full flex-col touch-auto rounded-t-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold tracking-wider text-brand-700 uppercase">Exam Practice</p>
                <h2 className="text-lg font-extrabold text-ink">Choose what to study</h2>
              </div>
              <button
                type="button"
                onClick={() => setExamDrawerOpen(false)}
                className="rounded-xl p-2 text-ink-soft hover:bg-paper hover:text-ink"
                aria-label="Close Exam menu"
              >
                <X size={20} />
              </button>
            </div>
            <div className="mt-4 min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
              {EXAM_DRAWER_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setExamDrawerOpen(false)}
                    className="flex items-center gap-3.5 rounded-2xl border border-line bg-paper/60 p-3.5 transition hover:border-brand-300 hover:bg-brand-50/40"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-sun-400">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-ink">{item.label}</p>
                      <p className="text-xs font-medium text-ink-soft">{item.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/98 backdrop-blur-md md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
          {[
            { to: '/home', label: 'Home', icon: Home },
            { to: '/synonyms', label: 'Synonyms', icon: Headphones },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setExamDrawerOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors',
                    isActive ? 'text-sun-400' : 'text-white/60 hover:text-white',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                        isActive && 'bg-white/12',
                      )}
                    >
                      <Icon size={19} aria-hidden="true" />
                    </span>
                    <span className={cn(isActive && 'font-bold text-white')}>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setExamDrawerOpen((o) => !o)}
            className={cn(
              'flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors',
              isExamActive || examDrawerOpen ? 'text-sun-400' : 'text-white/60 hover:text-white',
            )}
          >
            <span
              className={cn(
                'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                (isExamActive || examDrawerOpen) && 'bg-white/12',
              )}
            >
              <GraduationCap size={19} aria-hidden="true" />
            </span>
            <span className={cn((isExamActive || examDrawerOpen) && 'font-bold text-white')}>Exam</span>
          </button>

          <NavLink
            to="/progress"
            onClick={() => setExamDrawerOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors',
                isActive ? 'text-sun-400' : 'text-white/60 hover:text-white',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                    isActive && 'bg-white/12',
                  )}
                >
                  <LineChart size={19} aria-hidden="true" />
                </span>
                <span className={cn(isActive && 'font-bold text-white')}>Progress</span>
              </>
            )}
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
