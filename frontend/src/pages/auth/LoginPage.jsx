import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Languages, ShieldCheck, Sparkles, Target } from 'lucide-react';

import { useAuth } from '../../features/auth/AuthContext';
import { Alert, Button, Field, Input, Spinner } from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';

const devLoginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  fullName: z.string().trim().max(120, 'Name is too long').optional(),
});

const HIGHLIGHTS = [
  {
    icon: Languages,
    title: 'Simple English + தமிழ் explanations',
    text: 'Every answer is explained in easy English and in Tamil, so nothing feels confusing.',
  },
  {
    icon: Sparkles,
    title: 'Learn one question at a time',
    text: 'In Study Mode you can try, see why every option is right or wrong, and go at your own pace.',
  },
  {
    icon: Target,
    title: 'Practice tests without the fear',
    text: 'Tests look like the real thing, hide answers until you submit, and give clear feedback.',
  },
];

export default function LoginPage() {
  const { authConfig, supabaseClientConfigured, loginWithDev, loginWithGoogle, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [devError, setDevError] = useState('');
  const [googleError, setGoogleError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState('');
  // Google sign-in needs VITE_SUPABASE_* in the frontend build AND Supabase configured on the backend.
  const googleConfigured = Boolean(authConfig?.supabase_configured && supabaseClientConfigured);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(devLoginSchema), defaultValues: { email: '', fullName: '' } });

  const finishLogin = (profile) => {
    const from = location.state?.from;
    const target = profile.role === 'admin' ? '/admin' : from && !String(from).startsWith('/admin') ? from : '/';
    navigate(target, { replace: true });
  };

  const onSubmitDev = async (values) => {
    setDevError('');
    try {
      const profile = await loginWithDev(values.email, values.fullName);
      finishLogin(profile);
    } catch (error) {
      setDevError(getErrorMessage(error));
    }
  };

  const handleGoogle = async () => {
    setGoogleError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch (error) {
      setGoogleError(getErrorMessage(error));
      setGoogleLoading(false);
    }
  };

  const handleDemo = async (email, name) => {
    setDevError('');
    setDemoLoading(email);
    try {
      const profile = await loginWithDev(email, name);
      finishLogin(profile);
    } catch (error) {
      setDevError(getErrorMessage(error));
    } finally {
      setDemoLoading('');
    }
  };

  return (
    <div className="min-h-screen bg-paper">
      <div className="mx-auto grid min-h-screen max-w-6xl lg:grid-cols-[1.05fr_1fr]">
        {/* Story panel */}
        <section className="relative overflow-hidden bg-brand-700 px-6 py-8 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:rounded-r-[2.5rem] lg:px-12 lg:py-12">
          <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
          <div className="relative">
            <div className="inline-flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                <BookOpen size={21} aria-hidden="true" />
              </span>
              <div className="leading-tight">
                <p className="text-base font-extrabold tracking-tight">Padikkalam 12</p>
                <p className="text-xs text-white/65">12th English, made simple</p>
              </div>
            </div>

            <div className="mt-10 max-w-lg lg:mt-16">
              <p className="font-tamil text-sm font-medium text-sun-300">தமிழ் விளக்கத்துடன் ஆங்கிலம் கற்போம்</p>
              <h1 className="mt-2 text-3xl leading-[1.15] font-extrabold tracking-tight text-balance sm:text-4xl lg:text-[2.75rem]">
                English புரியும்.
                <br />
                பயம் இல்லாமல்.
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/75 sm:text-base">
                A calm, friendly space to learn Tamil Nadu State Board 12th Standard English — one question at a time.
              </p>
            </div>

            <ul className="mt-8 hidden space-y-4 lg:block">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex gap-3.5">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-sun-300">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="mt-0.5 max-w-xs text-xs leading-relaxed text-white/65">{item.text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="relative mt-8 text-[11px] text-white/45">
            Built for one subject: Tamil Nadu State Board 12th English.
          </p>
        </section>

        {/* Login panel */}
        <section className="flex items-center justify-center px-4 py-10 sm:px-8 lg:py-12">
          <div className="w-full max-w-md">
            <div className="mb-6 lg:mb-8">
              <h2 className="text-2xl font-extrabold tracking-tight text-ink">Welcome back!</h2>
              <p className="mt-1.5 text-sm text-ink-soft">Sign in to continue studying and see your progress.</p>
            </div>

            {googleError && (
              <Alert tone="error" className="mb-4">
                {googleError}
              </Alert>
            )}

            {googleConfigured && (
              <div className="space-y-4">
                <Button variant="secondary" size="lg" className="w-full" onClick={handleGoogle} loading={googleLoading}>
                  {!googleLoading && (
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.5 12.3c0-.9-.1-1.5-.2-2.2H12v4.1h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.8 2.9c2.2-2.1 3.6-5.1 3.6-8.6z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.8-2.9c-1 .7-2.4 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.4v3C3.4 21.4 7.4 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.3 14.4c-.3-.7-.4-1.5-.4-2.4s.2-1.7.4-2.4v-3H1.4C.5 8.4 0 10.1 0 12s.5 3.6 1.4 5.4l3.9-3z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.7c2.2 0 3.7.9 4.6 1.8l3.4-3.3C17.9 1.2 15.2 0 12 0 7.4 0 3.4 2.6 1.4 6.6l3.9 3c.9-2.9 3.6-4.9 6.7-4.9z"
                      />
                    </svg>
                  )}
                  Continue with Google
                </Button>
                <p className="text-center text-xs text-ink-muted">Use your Google account to sign in securely.</p>
              </div>
            )}

            {googleConfigured && authConfig?.dev_auth_enabled && (
              <div className="my-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-line" />
                <span className="text-[11px] font-bold tracking-wide text-ink-muted uppercase">
                  or local dev sign-in
                </span>
                <span className="h-px flex-1 bg-line" />
              </div>
            )}

            {authConfig?.dev_auth_enabled && (
              <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                <form onSubmit={handleSubmit(onSubmitDev)} className="space-y-4" noValidate>
                  <Field label="Email" htmlFor="login-email" error={errors.email?.message} required>
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...register('email')}
                    />
                  </Field>
                  <Field label="Your name" htmlFor="login-name" error={errors.fullName?.message}>
                    <Input
                      id="login-name"
                      type="text"
                      autoComplete="name"
                      placeholder="How should we greet you?"
                      {...register('fullName')}
                    />
                  </Field>
                  {devError && <Alert tone="error">{devError}</Alert>}
                  <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                    {!isSubmitting && <ArrowRight size={17} aria-hidden="true" />}
                    Sign in
                  </Button>
                </form>

                <div className="mt-5 border-t border-dashed border-line pt-4">
                  <p className="mb-2.5 text-[11px] font-bold tracking-wide text-ink-muted uppercase">
                    Local demo accounts
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDemo('student@example.com', 'Kavya')}
                      loading={demoLoading === 'student@example.com'}
                      disabled={Boolean(demoLoading)}
                    >
                      <CheckCircle2 size={14} aria-hidden="true" /> Student demo
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDemo('admin@example.com', 'Admin Teacher')}
                      loading={demoLoading === 'admin@example.com'}
                      disabled={Boolean(demoLoading)}
                    >
                      <ShieldCheck size={14} aria-hidden="true" /> Admin demo
                    </Button>
                  </div>
                  <p className="mt-2.5 text-[11px] leading-relaxed text-ink-muted">
                    Local development sign-in is enabled by{' '}
                    <code className="rounded bg-paper-deep px-1">AUTH_DEV_MODE=true</code>. The admin demo account only
                    becomes an administrator when its email is listed in{' '}
                    <code className="rounded bg-paper-deep px-1">ADMIN_EMAILS</code>.
                  </p>
                </div>
              </div>
            )}

            {!authConfig?.dev_auth_enabled && !googleConfigured && (
              <Alert tone="warning" title="Sign-in is not configured yet">
                Add <code className="rounded bg-white/60 px-1">VITE_SUPABASE_URL</code> and{' '}
                <code className="rounded bg-white/60 px-1">VITE_SUPABASE_ANON_KEY</code> to the frontend environment and{' '}
                <code className="rounded bg-white/60 px-1">SUPABASE_URL</code> and{' '}
                <code className="rounded bg-white/60 px-1">SUPABASE_ANON_KEY</code> to the backend environment (and
                configure Supabase Google OAuth) to enable Google sign-in.
              </Alert>
            )}

            {!user && googleConfigured && !authConfig?.dev_auth_enabled && (
              <p className="mt-6 text-center text-xs text-ink-muted">
                Having trouble signing in?{' '}
                <Link to="/login" className="font-semibold text-brand-700">
                  Reload this page
                </Link>
                .
              </p>
            )}

            {!authConfig && (
              <div className="mt-6 flex items-center justify-center gap-2 text-sm text-ink-muted">
                <Spinner size={16} /> Checking sign-in options…
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
