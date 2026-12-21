import { useCallback, useEffect, useState } from 'react';
import { authService } from '../lib/authService';
import { AUTH_SENDER_EMAIL } from '../lib/supabaseClient';

interface AuthModalProps {
  isOpen: boolean;
  canDismiss: boolean;
  mailConfigured?: boolean;
  serviceReady?: boolean;
  fromEmail?: string;
  onClose: () => void;
  onContinueAsGuest: () => void;
  onAuthSuccess: () => void;
}

type AuthTab = 'login' | 'signup' | 'reset';

export function AuthModal({
  isOpen,
  canDismiss,
  mailConfigured = true,
  serviceReady = true,
  fromEmail = AUTH_SENDER_EMAIL,
  onClose,
  onContinueAsGuest,
  onAuthSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [awaitingResetOtp, setAwaitingResetOtp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleDismiss = useCallback(() => {
    if (canDismiss) {
      onClose();
    } else {
      onContinueAsGuest();
    }
  }, [canDismiss, onClose, onContinueAsGuest]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setInfoMsg(null);
      setPassword('');
      setConfirmPassword('');
      setOtpCode('');
      setShowPassword(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDismiss, isOpen]);

  if (!isOpen) return null;

  const resetMessages = () => {
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const switchAuthTab = (next: AuthTab) => {
    setTab(next);
    setAwaitingResetOtp(false);
    setAwaitingVerification(false);
    resetMessages();
  };

  const validateStrongPassword = (pw: string): string | null => {
    if (pw.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
      return 'Password must include at least one letter and one number.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    if (tab === 'reset') {
      if (!awaitingResetOtp) {
        setLoading(true);
        const res = await authService.requestPasswordReset(email);
        setLoading(false);
        if (!res.ok) {
          setErrorMsg(res.message ?? 'Could not send password reset code.');
        } else {
          setAwaitingResetOtp(true);
          setOtpCode('');
          setPassword('');
          setConfirmPassword('');
          setInfoMsg(
            res.message ??
              `If a verified account matches ${email.trim()}, a 6-digit code was sent from ${fromEmail}.`
          );
        }
        return;
      }

      const cleanCode = otpCode.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanCode)) {
        setErrorMsg('Please enter the 6-digit reset code from your email.');
        return;
      }
      const pwErr = validateStrongPassword(password);
      if (pwErr) {
        setErrorMsg(pwErr);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }

      setLoading(true);
      const res = await authService.resetPassword(email, cleanCode, password);
      setLoading(false);
      if (!res.ok) {
        setErrorMsg(res.message ?? 'Could not reset password.');
        return;
      }
      setAwaitingResetOtp(false);
      onAuthSuccess();
      return;
    }

    if (tab === 'signup') {
      if (!displayName.trim()) {
        setErrorMsg('Please enter your name.');
        return;
      }
      const pwErr = validateStrongPassword(password);
      if (pwErr) {
        setErrorMsg(pwErr);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }

      setLoading(true);
      const res = await authService.signUp(displayName, email, password);
      setLoading(false);
      if (!res.ok) {
        setErrorMsg(res.message ?? 'Sign up failed.');
        return;
      }
      if (res.needsEmailVerification) {
        setAwaitingVerification(true);
        setOtpCode('');
        setInfoMsg(
          res.message ??
            `6-digit verification code sent from ${fromEmail} to ${email.trim()}.`
        );
      } else {
        onAuthSuccess();
      }
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setLoading(true);
    const res = await authService.signIn(email, password);
    setLoading(false);
    if (!res.ok) {
      if (res.needsEmailVerification) {
        setAwaitingVerification(true);
        setOtpCode('');
      }
      setErrorMsg(res.message ?? 'Invalid email or password.');
      return;
    }
    onAuthSuccess();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const cleanCode = otpCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    const res = await authService.verifyOtp(email, cleanCode);
    setLoading(false);

    if (!res.ok) {
      setErrorMsg(res.message ?? 'Invalid or expired verification code.');
      return;
    }
    setAwaitingVerification(false);
    onAuthSuccess();
  };

  const handleResend = async () => {
    resetMessages();
    setLoading(true);
    const res = await authService.resendVerification(
      email,
      tab === 'reset' ? 'reset' : 'signup'
    );
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.message ?? 'Could not resend verification code.');
    } else {
      setInfoMsg(res.message ?? 'A new 6-digit code has been sent.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/90 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
    >
      <div className="slovo-modal-in flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-[#262626] bg-[#0D0D0D] text-[#FFFFFF] shadow-2xl sm:max-h-[90vh] sm:max-w-lg sm:rounded-2xl">
        {/* Scrollable Primary Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#F59E0B]">
                Slovo Cloud Sync
              </p>
              <h2
                id="auth-modal-title"
                className="mt-0.5 font-display text-xl font-extrabold text-[#FFFFFF]"
              >
                {awaitingVerification
                  ? 'Verify your email'
                  : tab === 'login'
                    ? 'Log in to continue'
                    : tab === 'signup'
                      ? 'Create your account'
                      : 'Reset password'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close login modal"
              className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[#262626] bg-[#161616] px-3.5 text-xs font-semibold text-[#B3B3B3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF]"
            >
              Close
            </button>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-[#B3B3B3]">
            Save your Serbian A0–C1 progress, streaks, and checkpoints across every device.
          </p>

          {!serviceReady && (
            <div className="mt-3 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#FCD34D]">
              Account sync service is temporarily unavailable. You can still practice right now in Guest mode.
            </div>
          )}

          {serviceReady &&
            !mailConfigured &&
            (tab === 'signup' || tab === 'reset') && (
              <div className="mt-3 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#FCD34D]">
                Email verification via <strong className="text-[#FFFFFF]">{fromEmail}</strong> is finishing setup. Existing accounts can log in, or continue as Guest.
              </div>
            )}

          {awaitingVerification ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3 text-xs leading-relaxed text-[#D1FAE5]">
                Enter the 6-digit code sent from{' '}
                <strong className="text-[#FFFFFF]">{fromEmail}</strong> to{' '}
                <strong className="text-[#FFFFFF]">{email}</strong>. Expires in 10 minutes.
              </div>

              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div>
                  <label
                    htmlFor="otp-code"
                    className="mb-1 block text-xs text-[#B3B3B3]"
                  >
                    6-digit verification code
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="123456"
                    className="min-h-[48px] w-full rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-[#FFFFFF] placeholder-[#A3A3A3] focus:border-[#F59E0B]"
                  />
                </div>

                {errorMsg && (
                  <p className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                    {errorMsg}
                  </p>
                )}
                {infoMsg && (
                  <p className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 text-xs text-[#D1FAE5]">
                    {infoMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || otpCode.trim().length !== 6}
                  className="min-h-[48px] w-full rounded-xl bg-[#F59E0B] text-sm font-bold text-[#000000] transition-all active:scale-[0.985] hover:bg-[#FBBF24] disabled:opacity-40"
                >
                  {loading ? 'Verifying...' : 'Verify Code & Start'}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs text-[#B3B3B3]">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={loading}
                  className="min-h-[44px] min-w-[44px] px-1 underline hover:text-[#FFFFFF]"
                >
                  Resend 6-digit code
                </button>
                <button
                  type="button"
                  onClick={() => switchAuthTab('login')}
                  className="min-h-[44px] min-w-[44px] px-1 hover:text-[#FFFFFF]"
                >
                  Back to Log In
                </button>
              </div>
            </div>
          ) : (
            <>
              {tab !== 'reset' && (
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="relative mt-3 grid grid-cols-2 rounded-xl border border-[#262626] bg-[#000000] p-1"
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-[#FFFFFF] transition-transform duration-200 ease-out ${
                      tab === 'signup' ? 'translate-x-full' : 'translate-x-0'
                    }`}
                  />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    onClick={() => switchAuthTab('login')}
                    className={`relative z-10 min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
                      tab === 'login'
                        ? 'text-[#000000]'
                        : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                    }`}
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'signup'}
                    onClick={() => switchAuthTab('signup')}
                    className={`relative z-10 min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
                      tab === 'signup'
                        ? 'text-[#000000]'
                        : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                    }`}
                  >
                    Sign Up
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-3 space-y-3">
                {/* Name + Email row (2 columns on desktop for Sign Up so 720p laptops never scroll) */}
                <div
                  className={
                    tab === 'signup'
                      ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
                      : 'space-y-3'
                  }
                >
                  {tab === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="mb-1 block text-xs text-[#B3B3B3]"
                      >
                        Your name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        maxLength={80}
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your full name"
                        className="min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2 text-base text-[#FFFFFF] placeholder-[#A3A3A3] focus:border-[#F59E0B] sm:text-sm"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1 block text-xs text-[#B3B3B3]"
                    >
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2 text-base text-[#FFFFFF] placeholder-[#A3A3A3] focus:border-[#F59E0B] sm:text-sm"
                    />
                  </div>
                </div>

                {tab === 'reset' && awaitingResetOtp && (
                  <div>
                    <label
                      htmlFor="reset-otp-code"
                      className="mb-1 block text-xs text-[#B3B3B3]"
                    >
                      6-digit reset code
                    </label>
                    <input
                      id="reset-otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) =>
                        setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="123456"
                      className="min-h-[48px] w-full rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-[#FFFFFF] placeholder-[#A3A3A3] focus:border-[#F59E0B]"
                    />
                  </div>
                )}

                {/* Password + Confirm row (2 columns on desktop for Sign Up / Reset) */}
                {(tab !== 'reset' || awaitingResetOtp) && (
                  <div
                    className={
                      tab === 'signup' || (tab === 'reset' && awaitingResetOtp)
                        ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
                        : ''
                    }
                  >
                    <div>
                      <label
                        htmlFor="auth-password"
                        className="mb-1 block text-xs text-[#B3B3B3]"
                      >
                        {tab === 'reset' ? 'New password' : 'Password'}
                      </label>
                      <div className="relative">
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={tab === 'login' ? 1 : 8}
                          autoComplete={
                            tab === 'signup' || tab === 'reset'
                              ? 'new-password'
                              : 'current-password'
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={
                            tab === 'login'
                              ? 'Enter your password'
                              : 'Min 8 chars (letter + number)'
                          }
                          className="min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#000000] py-2 pl-3.5 pr-16 text-base text-[#FFFFFF] placeholder-[#A3A3A3] focus:border-[#F59E0B] sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-1 my-auto flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-2 text-xs font-semibold text-[#B3B3B3] hover:text-[#FFFFFF]"
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>

                    {(tab === 'signup' || (tab === 'reset' && awaitingResetOtp)) && (
                      <div>
                        <label
                          htmlFor="auth-confirm-password"
                          className="mb-1 block text-xs text-[#B3B3B3]"
                        >
                          {tab === 'reset'
                            ? 'Confirm new password'
                            : 'Confirm password'}
                        </label>
                        <input
                          id="auth-confirm-password"
                          type="password"
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat password"
                          className="min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2 text-base text-[#FFFFFF] placeholder-[#A3A3A3] focus:border-[#F59E0B] sm:text-sm"
                        />
                      </div>
                    )}
                  </div>
                )}

                {errorMsg && (
                  <p className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                    {errorMsg}
                  </p>
                )}

                {infoMsg && (
                  <p className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 text-xs text-[#D1FAE5]">
                    {infoMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || !serviceReady}
                  className="min-h-[48px] w-full rounded-xl bg-[#F59E0B] text-sm font-bold text-[#000000] transition-all active:scale-[0.985] hover:bg-[#FBBF24] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {loading
                    ? 'Please wait...'
                    : tab === 'login'
                      ? 'Log In & Sync Progress'
                      : tab === 'signup'
                        ? 'Sign Up & Send 6-Digit Code'
                        : awaitingResetOtp
                          ? 'Reset Password & Sign In'
                          : 'Send 6-Digit Reset Code'}
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B3B3B3]">
                  {tab === 'login' ? (
                    <button
                      type="button"
                      onClick={() => switchAuthTab('reset')}
                      className="min-h-[44px] min-w-[44px] px-1 text-left hover:text-[#FFFFFF]"
                    >
                      Forgot password?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchAuthTab('login')}
                      className="min-h-[44px] min-w-[44px] px-1 text-left hover:text-[#FFFFFF]"
                    >
                      Back to Log In
                    </button>
                  )}
                  <span>Mail via {fromEmail}</span>
                </div>
              </form>
            </>
          )}
        </div>

        {/* Sticky Guest Footer — always reachable on small mobile screens without scrolling */}
        <div className="sticky bottom-0 shrink-0 border-t border-[#262626] bg-[#0A0A0A] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5">
          <p className="text-xs leading-snug text-[#FCD34D]">
            <strong>Guest mode:</strong> Progress, XP, and level percentages will{' '}
            <strong>not</strong> be saved.
          </p>
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="mt-2.5 min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#161616] px-4 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040] hover:bg-[#1F1F1F]"
          >
            Continue as Guest (Progress Not Saved)
          </button>
        </div>
      </div>
    </div>
  );
}
