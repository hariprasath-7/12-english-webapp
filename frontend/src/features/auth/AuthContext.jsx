import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { authService } from '../../services/authService';
import { practiceService } from '../../services/practiceService';
import { antonymService } from '../../services/antonymService';
import {
  clearToken,
  getToken,
  isTokenExpired,
  registerAuthExpiredHandler,
  registerTokenRefresher,
  setToken,
} from '../../services/authStore';
import { supabase, isSupabaseConfigured } from '../../services/supabase';
import { clearPersistedQueryCache } from '../../utils/queryCache';
import { clearStudyProgress } from '../../utils/studyProgress';
import { clearAntonymProgress } from '../../utils/antonymSync';
import { warmupVoices } from '../../utils/tts';

const USER_CACHE_KEY = 'padikkalam_user_v1';

function readCachedUser() {
  if (typeof window === 'undefined' || !getToken()) return null;
  try {
    const raw = window.localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedUser(profile) {
  if (typeof window === 'undefined') return;
  try {
    if (profile) window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(profile));
    else window.localStorage.removeItem(USER_CACHE_KEY);
  } catch {
    // Ignore quota/private-mode errors.
  }
}

const AuthContext = createContext(null);

const DEFAULT_CONFIG = {
  dev_auth_enabled: false,
  supabase_configured: isSupabaseConfigured,
};

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(() => readCachedUser());
  const [authConfig, setAuthConfig] = useState(DEFAULT_CONFIG);
  // Instant 0ms shell when user profile & unexpired token are cached locally;
  // if token is missing or expired, wait for silent Supabase session sync first (prevents 401 flash).
  const [loading, setLoading] = useState(() => {
    const cached = readCachedUser();
    const token = getToken();
    if (!cached) return Boolean(token);
    return !token || isTokenExpired(token);
  });

  const persistUser = useCallback((profile) => {
    writeCachedUser(profile);
    setUser(profile);
  }, []);

  const prefetchStudentData = useCallback(() => {
    queryClient.prefetchQuery({
      queryKey: ['practice', 'lessons'],
      queryFn: practiceService.listLessons,
      staleTime: 5 * 60_000,
    });
    queryClient.prefetchQuery({
      queryKey: ['practice', 'words', 'all'],
      queryFn: () => practiceService.listWords(),
      staleTime: 30 * 60_000,
    });
    queryClient.prefetchQuery({
      queryKey: ['antonyms', 'sets'],
      queryFn: antonymService.listSets,
      staleTime: 5 * 60_000,
    });
    queryClient.prefetchQuery({
      queryKey: ['antonyms', 'words', 'all'],
      queryFn: () => antonymService.listWords(),
      staleTime: 30 * 60_000,
    });
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      persistUser(null);
      return null;
    }
    try {
      const profile = await authService.getMe();
      persistUser(profile);
      return profile;
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        clearToken();
        persistUser(null);
        return null;
      }
      throw error;
    }
  }, [persistUser]);

  // Wire apiClient's automatic Supabase token refresh + 401 session-expired cleanup.
  useEffect(() => {
    registerTokenRefresher(async () => {
      if (!supabase) return null;
      const { data: current } = await supabase.auth.getSession();
      const existing = current?.session?.access_token;
      if (existing && !isTokenExpired(existing)) {
        return existing;
      }
      const { data: refreshed, error } = await supabase.auth.refreshSession();
      if (error || !refreshed?.session?.access_token) return null;
      return refreshed.session.access_token;
    });
    registerAuthExpiredHandler(() => {
      clearToken();
      writeCachedUser(null);
      clearPersistedQueryCache();
      setUser(null);
      queryClient.removeQueries({ queryKey: ['admin'] });
    });
    return () => {
      registerTokenRefresher(null);
      registerAuthExpiredHandler(null);
    };
  }, [queryClient]);

  useEffect(() => {
    let cancelled = false;
    let subscription = null;
    warmupVoices();

    const init = async () => {
      try {
        // Run config fetch & token verification in parallel instead of sequentially.
        const configPromise = authService.getConfig().catch(() => DEFAULT_CONFIG);
        const sessionPromise = (async () => {
          if (supabase) {
            const { data: subData } = supabase.auth.onAuthStateChange((event, session) => {
              if (event === 'SIGNED_OUT') {
                clearToken();
                persistUser(null);
                return;
              }
              if (session?.access_token) {
                setToken(session.access_token);
                if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
                  refreshUser().catch(() => {});
                }
              }
            });
            subscription = subData?.subscription || null;
            const { data } = await supabase.auth.getSession();
            if (data?.session?.access_token) {
              setToken(data.session.access_token);
            } else if (getToken() && isTokenExpired(getToken())) {
              const { data: refreshed } = await supabase.auth.refreshSession();
              if (refreshed?.session?.access_token) {
                setToken(refreshed.session.access_token);
              }
            }
          }
          if (getToken()) {
            const profile = await refreshUser().catch(() => null);
            if (profile) prefetchStudentData();
          } else {
            persistUser(null);
          }
        })();

        const [config] = await Promise.all([configPromise, sessionPromise]);
        if (!cancelled) {
          setAuthConfig({ ...DEFAULT_CONFIG, ...config });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    init();
    return () => {
      cancelled = true;
      subscription?.unsubscribe?.();
    };
  }, [refreshUser, prefetchStudentData, persistUser]);

  const loginWithDev = useCallback(
    async (email, fullName) => {
      const data = await authService.devLogin(email, fullName);
      setToken(data.access_token);
      persistUser(data.user);
      prefetchStudentData();
      return data.user;
    },
    [persistUser, prefetchStudentData],
  );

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
    prefetchStudentData();
    return profile;
  }, [refreshUser, prefetchStudentData]);

  const logout = useCallback(async () => {
    await authService.signOutSupabase();
    clearToken();
    writeCachedUser(null);
    clearPersistedQueryCache();
    clearStudyProgress();
    clearAntonymProgress();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const updateName = useCallback(
    async (fullName) => {
      const updated = await authService.updateMe({ full_name: fullName });
      persistUser(updated);
      return updated;
    },
    [persistUser],
  );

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
