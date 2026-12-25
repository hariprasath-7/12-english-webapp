import { useState } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, Headphones, Keyboard, LineChart, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { clearPersistedQueryCache } from '../utils/queryCache';
import { cn } from '../utils/cn';
import { initials } from '../utils/format';

const NAV_ITEMS = [
  { to: '/lessons', label: 'Study Materials', shortLabel: 'Materials', icon: BookOpen },
  { to: '/synonyms', label: 'Synonyms Practice', shortLabel: 'Synonyms', icon: Headphones },
  { to: '/spelling', label: 'Type Synonym', shortLabel: 'Type', icon: Keyboard },
  { to: '/progress', label: 'Tests & Progress', shortLabel: 'Progress', icon: LineChart },
];

export function BrandMark({ tone = 'light' }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30 ring-1 ring-brand-700/20">
        <BookOpen size={19} aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span
          className={cn('block text-[15px] font-extrabold tracking-tight', tone === 'dark' ? 'text-white' : 'text-ink')}
        >
          Padikkalam <span className="text-brand-600">12</span>
        </span>
        <span className={cn('block text-[11px] font-medium', tone === 'dark' ? 'text-white/60' : 'text-ink-muted')}>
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
          'relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all',
          isActive
            ? 'bg-brand-50 font-bold text-brand-800 shadow-[inset_0_0_0_1px_var(--color-brand-200)]'
            : 'text-ink-soft hover:bg-paper hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-brand-600" aria-hidden="true" />
          )}
          <Icon size={17} className={isActive ? 'text-brand-600' : 'text-ink-muted'} aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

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
    } finally {
      setTimeout(() => setRefreshing(false), 350);
    }
  };

  return (
    <div className="min-h-screen bg-paper md:flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-r md:border-line md:bg-white md:shadow-[2px_0_16px_rgba(24,28,39,0.03)]">
        <div className="flex h-16 items-center justify-between border-b border-line/80 px-4">
          <BrandMark />
          <button
            type="button"
            onClick={handleRefresh}
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-paper hover:text-brand-700"
            aria-label="Refresh cached data"
            title="Refresh data"
          >
            <RefreshCw size={15} className={cn(refreshing && 'animate-spin text-brand-600')} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main navigation">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-ink-muted uppercase">Learn</p>
            <SidebarLink to="/lessons" icon={BookOpen} label="Study Materials" />
            <SidebarLink to="/progress" icon={LineChart} label="Progress" />
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold tracking-widest text-ink-muted uppercase">Synonyms</p>
            <SidebarLink to="/synonyms" icon={Headphones} label="Synonyms Practice" />
            <SidebarLink to="/spelling" icon={Keyboard} label="Type Synonym" />
          </div>
        </nav>

        <div className="space-y-2 border-t border-line/80 bg-paper/40 p-3">
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-ink-soft shadow-[0_1px_2px_rgba(24,28,39,0.04)] transition hover:border-brand-300 hover:text-brand-700"
            >
              <ShieldCheck size={14} aria-hidden="true" /> Admin Panel
            </Link>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-line bg-white p-2 shadow-[0_1px_2px_rgba(24,28,39,0.04)]">
            <Link to="/profile" className="flex min-w-0 flex-1 items-center gap-2" aria-label="Open profile">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                {initials(user?.full_name || user?.email)}
              </span>
              <span className="truncate text-xs font-bold text-ink">{user?.full_name || 'Student'}</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="shrink-0 rounded-lg p-1.5 text-ink-muted transition hover:bg-paper-deep hover:text-rose-600"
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
        <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md md:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            <BrandMark />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRefresh}
                className="rounded-lg p-2 text-ink-muted hover:bg-paper hover:text-brand-700"
                aria-label="Refresh cached data"
                title="Refresh data"
              >
                <RefreshCw size={16} className={cn(refreshing && 'animate-spin text-brand-600')} aria-hidden="true" />
              </button>
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1 rounded-xl border border-line bg-white px-2.5 py-1.5 text-xs font-bold text-ink-soft"
                >
                  <ShieldCheck size={14} aria-hidden="true" /> Admin
                </Link>
              )}
              <Link
                to="/profile"
                className="flex items-center rounded-full border border-line bg-white p-0.5"
                aria-label="Open profile"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                  {initials(user?.full_name || user?.email)}
                </span>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-8 md:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 shadow-[0_-4px_16px_rgba(24,28,39,0.05)] backdrop-blur-md md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors',
                    isActive ? 'text-brand-700' : 'text-ink-muted hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                        isActive && 'bg-brand-50 ring-1 ring-brand-200',
                      )}
                    >
                      <Icon size={19} aria-hidden="true" />
                    </span>
                    <span className={cn(isActive && 'font-bold')}>{item.shortLabel || item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
