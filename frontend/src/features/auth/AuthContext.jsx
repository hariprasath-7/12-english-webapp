import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { authService } from '../../services/authService';
import { clearToken, getToken, setToken } from '../../services/authStore';
import { supabase, isSupabaseConfigured } from '../../services/supabase';
import { clearPersistedQueryCache } from '../../utils/queryCache';
import { clearStudyProgress } from '../../utils/studyProgress';
import { clearAntonymProgress } from '../../utils/antonymSync';

const AuthContext = createContext(null);

const DEFAULT_CONFIG = {
  dev_auth_enabled: false,
  supabase_configured: isSupabaseConfigured,
};

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [authConfig, setAuthConfig] = useState(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return null;
    }
    try {
      const profile = await authService.getMe();
      setUser(profile);
      return profile;
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        clearToken();
        setUser(null);
        return null;
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        const config = await authService.getConfig().catch(() => DEFAULT_CONFIG);
        if (cancelled) return;
        setAuthConfig({ ...DEFAULT_CONFIG, ...config });

        if (supabase) {
          // Keep the backend token in sync with Supabase sessions (Google OAuth).
          supabase.auth.onAuthStateChange((_event, session) => {
            if (session?.access_token) {
              setToken(session.access_token);
              refreshUser().catch(() => {});
            }
          });
          const { data } = await supabase.auth.getSession();
          if (data?.session?.access_token) {
            setToken(data.session.access_token);
          }
        }

        if (getToken()) {
          await refreshUser().catch(() => {});
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  const loginWithDev = useCallback(async (email, fullName) => {
    const data = await authService.devLogin(email, fullName);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    await authService.loginWithGoogle();
  }, []);

  const completeGoogleLogin = useCallback(async () => {
    if (!supabase) throw new Error('Google sign-in is not configured.');
    const params = new URLSearchParams(window.location.search);
    const urlError = params.get('error_description') || params.get('error');
    if (urlError) throw new Error(urlError);

    const code = params.get('code');
    if (code) {
      window.history.replaceState({}, document.title, window.location.pathname);
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        const { data: fallback } = await supabase.auth.getSession();
        if (!fallback?.session?.access_token) throw error;
      }
    }

    const { data, error } = await supabase.auth.getSession();
    if (error || !data?.session?.access_token) {
      throw new Error('Google sign-in could not be completed. Please try again.');
    }
    setToken(data.session.access_token);
    const profile = await refreshUser();
    if (!profile) throw new Error('Your account could not be loaded. Please try again.');
    return profile;
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await authService.signOutSupabase();
    clearToken();
    clearPersistedQueryCache();
    clearStudyProgress();
    clearAntonymProgress();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const updateName = useCallback(async (fullName) => {
    const updated = await authService.updateMe({ full_name: fullName });
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      authConfig,
      supabaseClientConfigured: isSupabaseConfigured,
      isAdmin: user?.role === 'admin',
      loginWithDev,
      loginWithGoogle,
      completeGoogleLogin,
      logout,
      updateName,
      refreshUser,
    }),
    [user, loading, authConfig, loginWithDev, loginWithGoogle, completeGoogleLogin, logout, updateName, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
