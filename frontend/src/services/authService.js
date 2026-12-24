import { apiFetch } from './apiClient';
import { supabase, isSupabaseConfigured } from './supabase';

export const authService = {
  getConfig: () => apiFetch('/auth/config'),
  getMe: () => apiFetch('/auth/me'),
  updateMe: (data) => apiFetch('/auth/me', { method: 'PATCH', body: data }),
  devLogin: (email, fullName) =>
    apiFetch('/auth/dev-login', { method: 'POST', body: { email, full_name: fullName || undefined } }),
  async loginWithGoogle() {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Google sign-in is not configured for this deployment yet.');
    }
    const redirectTo = `${window.location.origin}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, queryParams: { prompt: 'select_account' } },
    });
    if (error) throw error;
  },
  async signOutSupabase() {
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore network failures on sign out; local session is cleared anyway.
      }
    }
  },
};
