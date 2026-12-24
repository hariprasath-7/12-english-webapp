import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react';

import { useAuth } from '../../features/auth/AuthContext';
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Toast } from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';
import { formatDate, initials } from '../../utils/format';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter at least 2 characters').max(120, 'Name is too long'),
});

export default function ProfilePage() {
  const { user, updateName, logout } = useAuth();
  const navigate = useNavigate();
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(profileSchema), defaultValues: { fullName: user?.full_name || '' } });

  useEffect(() => {
    reset({ fullName: user?.full_name || '' });
  }, [user?.full_name, reset]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const onSubmit = async (values) => {
    setError('');
    try {
      await updateName(values.fullName);
      setToast('Your name has been updated.');
      reset({ fullName: values.fullName });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl animate-fade-up">
      <PageHeader
        eyebrow="Profile"
        title="Your account"
        description="Update how your name appears in the app, or sign out safely."
      />

      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-xl font-extrabold text-white shadow-sm shadow-brand-600/25">
            {initials(user?.full_name || user?.email)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-extrabold text-ink">{user?.full_name || 'Student'}</h2>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-ink-soft">
              <Mail size={14} aria-hidden="true" /> {user?.email}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge tone={user?.role === 'admin' ? 'sun' : 'brand'}>
                {user?.role === 'admin' ? 'Administrator' : 'Student'}
              </Badge>
              {user?.created_at && (
                <span className="text-[11px] text-ink-muted">Joined {formatDate(user.created_at)}</span>
              )}
            </div>
          </div>
          {user?.role === 'admin' && (
            <Link to="/admin" className="shrink-0">
              <Button variant="secondary" size="sm">
                <ShieldCheck size={15} aria-hidden="true" /> Admin dashboard
              </Button>
            </Link>
          )}
        </div>
      </Card>

      <Card className="mb-5 p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-ink">
          <UserRound size={17} className="text-brand-600" aria-hidden="true" /> Display name
        </h3>
        <p className="mt-1 text-sm text-ink-soft">This name is used for greetings on your dashboard.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4" noValidate>
          <Field label="Your name" htmlFor="profile-name" error={errors.fullName?.message} required>
            <Input id="profile-name" type="text" autoComplete="name" {...register('fullName')} />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
              Save name
            </Button>
            {!isDirty && <span className="text-xs text-ink-muted">No changes to save</span>}
          </div>
        </form>
      </Card>

      <Card className="p-5 sm:p-6">
        <h3 className="text-base font-extrabold text-ink">Sign out</h3>
        <p className="mt-1 text-sm text-ink-soft">
          You are signed in on this device. Sign out if you are using a shared phone or computer.
        </p>
        <Button variant="dangerSoft" className="mt-4" onClick={handleLogout} loading={signingOut}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </Button>
      </Card>

      <Toast message={toast} tone="success" onClose={() => setToast('')} />
    </div>
  );
}
