import type { UserProgressState } from './storageService';

export interface SlovoUser {
  id: string;
  email: string;
  displayName: string;
  createdAt?: string;
}

export interface AuthSessionSnapshot {
  authenticated: boolean;
  user: SlovoUser | null;
  progress: UserProgressState | null;
  mailConfigured: boolean;
  serviceReady: boolean;
  fromEmail: string;
}

export interface AuthActionResult {
  ok: boolean;
  message?: string;
  needsEmailVerification?: boolean;
  mailNotConfigured?: boolean;
  email?: string;
  user?: SlovoUser | null;
  progress?: UserProgressState | null;
}

type AuthListener = (snapshot: AuthSessionSnapshot) => void;
const listeners = new Set<AuthListener>();

let latestSnapshot: AuthSessionSnapshot = {
  authenticated: false,
  user: null,
  progress: null,
  mailConfigured: true,
  serviceReady: true,
  fromEmail: 'alert@sarojparajuli.com.np',
};

function notifyListeners(snapshot: AuthSessionSnapshot): void {
  latestSnapshot = snapshot;
  for (const listener of listeners) {
    listener(snapshot);
  }
}

async function requestAuthJson(
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch('/api/slovo-auth', {
    method,
    credentials: 'include',
    headers:
      method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
    body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  return { status: res.status, data };
}

export const authService = {
  getLatestSnapshot(): AuthSessionSnapshot {
    return latestSnapshot;
  },

  async getSession(): Promise<AuthSessionSnapshot> {
    try {
      const { status, data } = await requestAuthJson('GET');
      if (status >= 400 || typeof data.authenticated !== 'boolean') {
        const unavailable: AuthSessionSnapshot = {
          ...latestSnapshot,
          authenticated: false,
          user: null,
          progress: null,
          serviceReady: false,
        };
        latestSnapshot = unavailable;
        return unavailable;
      }
      const snapshot: AuthSessionSnapshot = {
        authenticated: Boolean(data.authenticated && data.user),
        user: (data.user as SlovoUser | null) ?? null,
        progress: (data.progress as UserProgressState | null) ?? null,
        mailConfigured:
          typeof data.mailConfigured === 'boolean' ? data.mailConfigured : true,
        serviceReady:
          typeof data.serviceReady === 'boolean' ? data.serviceReady : true,
        fromEmail:
          typeof data.fromEmail === 'string' && data.fromEmail
            ? data.fromEmail
            : 'alert@sarojparajuli.com.np',
      };
      latestSnapshot = snapshot;
      return snapshot;
    } catch {
      const fallback: AuthSessionSnapshot = {
        ...latestSnapshot,
        authenticated: false,
        user: null,
        progress: null,
        serviceReady: false,
      };
      latestSnapshot = fallback;
      return fallback;
    }
  },

  onAuthStateChange(callback: AuthListener): () => void {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  },

  async signUp(
    displayName: string,
    email: string,
    password: string
  ): Promise<AuthActionResult> {
    try {
      const { status, data } = await requestAuthJson('POST', {
        action: 'signup',
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });

      if (status >= 400 || !data.success) {
        return {
          ok: false,
          mailNotConfigured: data.code === 'MAILER_NOT_CONFIGURED',
          message:
            (data.error as string) || 'Sign up failed. Please try again.',
        };
      }

      return {
        ok: true,
        needsEmailVerification: Boolean(data.needsVerification),
        email: (data.email as string) || email.trim(),
        message:
          (data.message as string) ||
          '6-digit verification code sent! Check your inbox.',
      };
    } catch {
      return {
        ok: false,
        message: 'Network error while contacting Slovo auth service.',
      };
    }
  },

  async signIn(email: string, password: string): Promise<AuthActionResult> {
    try {
      const { status, data } = await requestAuthJson('POST', {
        action: 'login',
        email: email.trim(),
        password,
      });

      if (status >= 400 || !data.authenticated) {
        return {
          ok: false,
          needsEmailVerification: Boolean(data.needsVerification),
          email: (data.email as string) || email.trim(),
          message: (data.error as string) || 'Invalid email or password.',
        };
      }

      const user = (data.user as SlovoUser) ?? null;
      const progress = (data.progress as UserProgressState | null) ?? null;
      notifyListeners({
        ...latestSnapshot,
        authenticated: true,
        user,
        progress,
      });

      return { ok: true, user, progress };
    } catch {
      return {
        ok: false,
        message: 'Network error while signing in.',
      };
    }
  },

  async verifyOtp(email: string, token: string): Promise<AuthActionResult> {
    try {
      const { status, data } = await requestAuthJson('POST', {
        action: 'verify',
        email: email.trim(),
        code: token.trim(),
      });

      if (status >= 400 || !data.authenticated) {
        return {
          ok: false,
          message:
            (data.error as string) || 'Invalid or expired verification code.',
        };
      }

      const user = (data.user as SlovoUser) ?? null;
      const progress = (data.progress as UserProgressState | null) ?? null;
      notifyListeners({
        ...latestSnapshot,
        authenticated: true,
        user,
        progress,
      });

      return {
        ok: true,
        user,
        progress,
        message:
          (data.message as string) ||
          'Email verified! Loading your synced progress...',
      };
    } catch {
      return {
        ok: false,
        message: 'Network error while verifying code.',
      };
    }
  },

  async resendVerification(
    email: string,
    purpose: 'signup' | 'reset' = 'signup'
  ): Promise<AuthActionResult> {
    try {
      const { status, data } = await requestAuthJson('POST', {
        action: 'resend',
        email: email.trim(),
        purpose,
      });

      if (status >= 400 || !data.success) {
        return {
          ok: false,
          mailNotConfigured: data.code === 'MAILER_NOT_CONFIGURED',
          message:
            (data.error as string) || 'Could not resend verification code.',
        };
      }

      return {
        ok: true,
        message:
          (data.message as string) ||
          'A new 6-digit verification code has been sent.',
      };
    } catch {
      return {
        ok: false,
        message: 'Network error while resending verification code.',
      };
    }
  },

  async requestPasswordReset(email: string): Promise<AuthActionResult> {
    try {
      const { status, data } = await requestAuthJson('POST', {
        action: 'request_reset',
        email: email.trim(),
      });

      if (status >= 400 || !data.success) {
        return {
          ok: false,
          mailNotConfigured: data.code === 'MAILER_NOT_CONFIGURED',
          message:
            (data.error as string) || 'Could not send password reset code.',
        };
      }

      return {
        ok: true,
        message:
          (data.message as string) ||
          'If a verified account exists, a 6-digit reset code has been sent.',
      };
    } catch {
      return {
        ok: false,
        message: 'Network error while requesting password reset.',
      };
    }
  },

  async resetPassword(
    email: string,
    code: string,
    newPassword: string
  ): Promise<AuthActionResult> {
    try {
      const { status, data } = await requestAuthJson('POST', {
        action: 'reset_password',
        email: email.trim(),
        code: code.trim(),
        newPassword,
      });

      if (status >= 400 || !data.authenticated) {
        return {
          ok: false,
          message:
            (data.error as string) || 'Could not reset password. Check code.',
        };
      }

      const user = (data.user as SlovoUser) ?? null;
      const progress = (data.progress as UserProgressState | null) ?? null;
      notifyListeners({
        ...latestSnapshot,
        authenticated: true,
        user,
        progress,
      });

      return {
        ok: true,
        user,
        progress,
        message:
          (data.message as string) ||
          'Password updated! You are now signed in.',
      };
    } catch {
      return {
        ok: false,
        message: 'Network error while resetting password.',
      };
    }
  },

  async signOut(): Promise<void> {
    try {
      await requestAuthJson('POST', { action: 'logout' });
    } catch {
      // Clear client state even if request fails
    }
    notifyListeners({
      ...latestSnapshot,
      authenticated: false,
      user: null,
      progress: null,
    });
  },
};
