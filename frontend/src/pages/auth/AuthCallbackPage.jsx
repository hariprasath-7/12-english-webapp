import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext';
import { Alert, Spinner } from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';

export default function AuthCallbackPage() {
  const { completeGoogleLogin } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const profile = await completeGoogleLogin();
        navigate(profile.role === 'admin' ? '/admin' : '/', { replace: true });
      } catch (err) {
        setError(getErrorMessage(err));
      }
    })();
  }, [completeGoogleLogin, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="w-full max-w-md rounded-3xl border border-line bg-white p-8 text-center shadow-soft">
        {error ? (
          <>
            <h1 className="text-lg font-extrabold text-ink">We could not finish signing you in</h1>
            <Alert tone="error" className="mt-4 text-left">
              {error}
            </Alert>
            <Link to="/login" className="mt-6 inline-flex text-sm font-bold text-brand-700 hover:underline">
              Back to sign in
            </Link>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 text-ink-muted" role="status">
            <Spinner size={28} />
            <p className="text-sm font-semibold">Signing you in with Google…</p>
          </div>
        )}
      </div>
    </div>
  );
}
