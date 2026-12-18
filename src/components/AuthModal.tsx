import { useState } from 'react';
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
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [awaitingResetOtp, setAwaitingResetOtp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetMessages = () => {
    setErrorMsg(null);
    setInfoMsg(null);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0A09]/90 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="slovo-modal-in w-full max-w-md rounded-2xl border border-[#26221E] bg-[#141210] p-6 text-[#F3EFEA] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#D4714A]">
              Slovo Cloud Sync
            </p>
            <h2 id="auth-modal-title" className="mt-1 font-serif text-xl font-semibold">
              {awaitingVerification
                ? 'Verify your email'
                : tab === 'login'
                  ? 'Log in to continue'
                  : tab === 'signup'
                    ? 'Create your account'
                    : 'Reset password'}
            </h2>
          </div>
          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#26221E] px-2.5 py-1 text-xs text-[#A89F94] hover:border-[#3D362F] hover:text-[#F3EFEA]"
            >
              Close
            </button>
          )}
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#A89F94]">
          Save your Serbian A0–C1 progress, streaks, and checkpoints across every device.
        </p>

        {!serviceReady && (
          <div className="mt-4 rounded-xl border border-[#D9A14A]/35 bg-[#D9A14A]/10 p-3 text-xs text-[#E8C078]">
            Account sync service is temporarily unavailable. You can still practice right now in Guest mode.
          </div>
        )}

        {serviceReady && !mailConfigured && (tab === 'signup' || tab === 'reset') && (
          <div className="mt-4 rounded-xl border border-[#D9A14A]/35 bg-[#D9A14A]/10 p-3 text-xs text-[#E8C078]">
            Email verification via <strong className="text-[#F3EFEA]">{fromEmail}</strong> is finishing Zoho OAuth setup. Existing accounts can log in, or continue as Guest.
          </div>
        )}

        {awaitingVerification ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#6FB587]/35 bg-[#6FB587]/10 p-3.5 text-xs leading-relaxed text-[#B9DEC5]">
              Enter the 6-digit code sent from{' '}
              <strong className="text-[#F3EFEA]">{fromEmail}</strong> to{' '}
              <strong className="text-[#F3EFEA]">{email}</strong>. Expires in 10 minutes.
            </div>

            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div>
                <label
                  htmlFor="otp-code"
                  className="mb-1 block text-xs text-[#A89F94]"
                >
                  6-digit verification code
                </label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-[#F3EFEA] placeholder-[#736B62] focus:border-[#D4714A] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-[#D96B6B]/40 bg-[#D96B6B]/10 px-3 py-2 text-xs text-[#E8A0A0]">
                  {errorMsg}
                </p>
              )}
              {infoMsg && (
                <p className="rounded-xl border border-[#6FB587]/40 bg-[#6FB587]/10 px-3 py-2 text-xs text-[#B9DEC5]">
                  {infoMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || otpCode.trim().length !== 6}
                className="w-full rounded-xl bg-[#F3EFEA] py-3 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white disabled:opacity-40"
              >
                {loading ? 'Verifying...' : 'Verify Code & Start'}
              </button>
            </form>

            <div className="flex items-center justify-between text-xs text-[#A89F94]">
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="underline hover:text-[#F3EFEA]"
              >
                Resend 6-digit code
              </button>
              <button
                type="button"
                onClick={() => {
                  setAwaitingVerification(false);
                  setTab('login');
                  resetMessages();
                }}
                className="hover:text-[#F3EFEA]"
              >
                Back to Log In
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[#26221E] bg-[#0B0A09] p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setAwaitingResetOtp(false);
                  resetMessages();
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                  tab === 'login'
                    ? 'bg-[#F3EFEA] text-[#0B0A09]'
                    : 'text-[#A89F94] hover:text-[#F3EFEA]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setAwaitingResetOtp(false);
                  resetMessages();
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                  tab === 'signup'
                    ? 'bg-[#F3EFEA] text-[#0B0A09]'
                    : 'text-[#A89F94] hover:text-[#F3EFEA]'
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {tab === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1 block text-xs text-[#A89F94]"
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
                    placeholder="Saroj Parajuli"
                    className="w-full rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F3EFEA] placeholder-[#736B62] focus:border-[#D4714A] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-xs text-[#A89F94]"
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
                  className="w-full rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F3EFEA] placeholder-[#736B62] focus:border-[#D4714A] focus:outline-none"
                />
              </div>

              {tab === 'reset' && awaitingResetOtp && (
                <div>
                  <label
                    htmlFor="reset-otp-code"
                    className="mb-1 block text-xs text-[#A89F94]"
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
                    className="w-full rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-[#F3EFEA] placeholder-[#736B62] focus:border-[#D4714A] focus:outline-none"
                  />
                </div>
              )}

              {(tab !== 'reset' || awaitingResetOtp) && (
                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1 block text-xs text-[#A89F94]"
                  >
                    {tab === 'reset' ? 'New password' : 'Password'}
                  </label>
                  <input
                    id="auth-password"
                    type="password"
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
                        : 'Min 8 chars, include a letter & number'
                    }
                    className="w-full rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F3EFEA] placeholder-[#736B62] focus:border-[#D4714A] focus:outline-none"
                  />
                </div>
              )}

              {(tab === 'signup' || (tab === 'reset' && awaitingResetOtp)) && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="mb-1 block text-xs text-[#A89F94]"
                  >
                    {tab === 'reset' ? 'Confirm new password' : 'Confirm password'}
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
                    className="w-full rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F3EFEA] placeholder-[#736B62] focus:border-[#D4714A] focus:outline-none"
                  />
                </div>
              )}

              {errorMsg && (
                <p className="rounded-xl border border-[#D96B6B]/40 bg-[#D96B6B]/10 px-3 py-2 text-xs text-[#E8A0A0]">
                  {errorMsg}
                </p>
              )}

              {infoMsg && (
                <p className="rounded-xl border border-[#6FB587]/40 bg-[#6FB587]/10 px-3 py-2 text-xs text-[#B9DEC5]">
                  {infoMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !serviceReady}
                className="w-full rounded-xl bg-[#F3EFEA] py-3 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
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

              <div className="flex items-center justify-between text-[11px] text-[#A89F94]">
                {tab === 'login' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('reset');
                      setAwaitingResetOtp(false);
                      resetMessages();
                    }}
                    className="hover:text-[#F3EFEA]"
                  >
                    Forgot password?
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('login');
                      setAwaitingResetOtp(false);
                      resetMessages();
                    }}
                    className="hover:text-[#F3EFEA]"
                  >
                    Back to Log In
                  </button>
                )}
                <span>Mail via {fromEmail}</span>
              </div>
            </form>
          </>
        )}

        <div className="mt-5 border-t border-[#26221E] pt-4">
          <div className="rounded-xl border border-[#D9A14A]/30 bg-[#D9A14A]/8 p-3 text-xs text-[#E8C078]">
            <strong>Guest mode notice:</strong> If you continue without logging in, your progress, XP, and level percentages will <strong>not</strong> be saved.
          </div>
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="mt-3 w-full rounded-xl border border-[#26221E] bg-[#0B0A09] py-2.5 text-xs font-semibold text-[#D4CEC6] transition-colors hover:border-[#3D362F] hover:text-[#F3EFEA]"
          >
            Continue as Guest (Progress Not Saved)
          </button>
        </div>
      </div>
    </div>
  );
}
