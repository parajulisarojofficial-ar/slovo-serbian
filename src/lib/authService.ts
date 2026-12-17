import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export interface AuthActionResult {
  ok: boolean;
  message?: string;
  needsEmailVerification?: boolean;
  user?: User | null;
}

function getRedirectUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}/`;
}

function notConfiguredError(): AuthActionResult {
  return {
    ok: false,
    message:
      'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file (or continue as Guest).',
  };
}

export const authService = {
  isConfigured(): boolean {
    return isSupabaseConfigured;
  },

  async getSession(): Promise<Session | null> {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session ?? null;
  },

  onAuthStateChange(callback: (session: Session | null) => void): () => void {
    if (!supabase) return () => {};
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      callback(session);
    });
    return () => subscription.unsubscribe();
  },

  async signUp(email: string, password: string): Promise<AuthActionResult> {
    if (!supabase) return notConfiguredError();

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: getRedirectUrl(),
      },
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    // Supabase returns an empty identities array when email already exists
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return {
        ok: false,
        message: 'An account with this email already exists. Please log in instead.',
      };
    }

    const needsVerification = !data.session;
    return {
      ok: true,
      needsEmailVerification: needsVerification,
      user: data.user ?? null,
      message: needsVerification
        ? 'Verification email sent! Check your inbox to activate your account.'
        : 'Account created and signed in.',
    };
  },

  async signIn(email: string, password: string): Promise<AuthActionResult> {
    if (!supabase) return notConfiguredError();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      const msg = error.message.toLowerCase().includes('email not confirmed')
        ? 'Please verify your email first. Check your inbox or click Resend below.'
        : error.message;
      return { ok: false, message: msg };
    }

    return { ok: true, user: data.user ?? null };
  },

  async verifyOtp(email: string, token: string): Promise<AuthActionResult> {
    if (!supabase) return notConfiguredError();

    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'signup',
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    return {
      ok: true,
      user: data.user ?? null,
      message: 'Email verified! Loading your synced progress...',
    };
  },

  async resendVerification(email: string): Promise<AuthActionResult> {
    if (!supabase) return notConfiguredError();

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: getRedirectUrl(),
      },
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    return {
      ok: true,
      message: 'Verification email resent. Please check your inbox and spam folder.',
    };
  },

  async resetPassword(email: string): Promise<AuthActionResult> {
    if (!supabase) return notConfiguredError();

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getRedirectUrl(),
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    return {
      ok: true,
      message: 'Password reset link sent. Check your inbox.',
    };
  },

  async signOut(): Promise<void> {
    if (!supabase) return;
    await supabase.auth.signOut();
  },
};
