import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  BookMarked,
  BookOpen,
  ClipboardCheck,
  FileStack,
  FileUp,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { clearPersistedQueryCache } from '../utils/queryCache';
import { cn } from '../utils/cn';
import { initials } from '../utils/format';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/students', label: 'Students', icon: Users },
  { to: '/admin/vocabulary', label: 'Vocabulary', icon: Languages },
  { to: '/admin/textbooks', label: 'Textbooks', icon: FileUp },
  { to: '/admin/jobs', label: 'Processing jobs', icon: FileStack },
  { to: '/admin/chapters', label: 'Chapters', icon: BookMarked },
  { to: '/admin/questions', label: 'Question bank', icon: BookOpen },
  { to: '/admin/review', label: 'Review queue', icon: ClipboardCheck },
  { to: '/admin/publishing', label: 'Publishing', icon: Send },
];

function AdminNavLinks({ onNavigate }) {
  return (
    <nav className="space-y-1" aria-label="Admin navigation">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                isActive ? 'bg-white/12 text-white' : 'text-white/65 hover:bg-white/8 hover:text-white',
              )
            }
          >
            <Icon size={18} aria-hidden="true" />
            {item.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

function Brand({ tone = 'dark' }) {
  return (
    <Link to="/admin" className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sun-400 text-ink">
        <BookOpen size={19} aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span
          className={cn('block text-[15px] font-extrabold tracking-tight', tone === 'dark' ? 'text-white' : 'text-ink')}
        >
          Padikkalam <span className="text-sun-400">Admin</span>
        </span>
        <span className={cn('block text-[11px] font-medium', tone === 'dark' ? 'text-white/55' : 'text-ink-muted')}>
          Content management
        </span>
      </span>
    </Link>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  useBodyScrollLock(drawerOpen);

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
    <div className="min-h-screen bg-paper">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-paper/90 px-4 backdrop-blur-md lg:hidden">
        <Brand tone="light" />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            className="rounded-xl border border-line bg-white p-2 text-ink-soft"
            aria-label="Refresh cached data"
            title={refreshTitle}
          >
            <RefreshCw size={17} className={cn(refreshing && 'animate-spin text-brand-600')} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-xl border border-line bg-white p-2 text-ink-soft"
            aria-label="Open admin menu"
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-ink px-4 py-5 lg:flex">
        <div className="flex items-center justify-between px-2">
          <Brand />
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
        <div className="mt-8 flex-1">
          <AdminNavLinks />
        </div>
        <div className="space-y-2 border-t border-white/10 pt-4">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/65 hover:bg-white/8 hover:text-white"
          >
            <BookOpen size={17} aria-hidden="true" /> Student app
          </Link>
          <div className="flex items-center gap-3 rounded-xl bg-white/6 px-3 py-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sun-400 text-xs font-bold text-ink">
              {initials(user?.full_name || user?.email, 'A')}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{user?.full_name || 'Administrator'}</p>
              <p className="truncate text-[11px] text-white/55">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 touch-none overscroll-none lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
        >
          <button
            type="button"
            className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
          />
          <div className="absolute inset-y-0 left-0 flex h-dvh w-72 max-w-[85vw] flex-col touch-auto bg-ink px-4 py-5 shadow-lift">
            <div className="flex shrink-0 items-center justify-between px-2">
              <Brand />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-white/70 hover:bg-white/10"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-8 min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
              <AdminNavLinks onNavigate={() => setDrawerOpen(false)} />
            </div>
            <div className="space-y-2 border-t border-white/10 pt-4">
              <Link
                to="/"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/70 hover:bg-white/8"
              >
                <BookOpen size={17} aria-hidden="true" /> Student app
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/70 hover:bg-white/8"
              >
                <LogOut size={17} aria-hidden="true" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
