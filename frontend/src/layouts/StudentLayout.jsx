import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import { BookOpen, Headphones, Keyboard, LineChart, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { cn } from '../utils/cn';
import { initials } from '../utils/format';

const NAV_ITEMS = [
  { to: '/lessons', label: 'Study Materials', shortLabel: 'Materials', icon: BookOpen },
  { to: '/synonyms', label: 'Synonyms Practice', shortLabel: 'Synonyms', icon: Headphones },
  { to: '/spelling', label: 'Listen & Spell', shortLabel: 'Spell', icon: Keyboard },
  { to: '/progress', label: 'Tests & Progress', shortLabel: 'Progress', icon: LineChart },
];

export function BrandMark({ tone = 'light' }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30">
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

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandMark />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-xl px-3 py-2 text-sm font-semibold transition-colors',
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-paper-deep hover:text-ink',
                  )
                }
              >
                {item.shortLabel === 'Progress' ? 'Progress' : item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="hidden items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-ink-soft hover:border-brand-200 hover:text-brand-700 sm:inline-flex"
              >
                <ShieldCheck size={14} aria-hidden="true" /> Admin
              </Link>
            )}
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-full border border-line bg-white p-1 pr-1 sm:pr-3"
              aria-label="Open profile"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                {initials(user?.full_name || user?.email)}
              </span>
              <span className="hidden max-w-[110px] truncate text-xs font-semibold text-ink-soft sm:block">
                {user?.full_name || 'Student'}
              </span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden rounded-xl p-2 text-ink-muted hover:bg-paper-deep hover:text-ink md:inline-flex"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 sm:px-6 sm:py-8 md:pb-12">
        <Outlet />
      </main>

      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur-md md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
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
                        isActive && 'bg-brand-50',
                      )}
                    >
                      <Icon size={19} aria-hidden="true" />
                    </span>
                    <span>{item.shortLabel || item.label}</span>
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
