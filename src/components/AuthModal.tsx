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

    // tab === 'login'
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#1F1F1F] bg-[#0D0D0D] p-6 text-[#F5F5F5] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#8A8A8A]">
              Slovo Cloud Sync
            </p>
            <h2 id="auth-modal-title" className="mt-1 text-xl font-bold">
              {awaitingVerification
                ? 'Verify Your Email'
                : tab === 'login'
                  ? 'Log In to Continue'
                  : tab === 'signup'
                    ? 'Create Your Account'
                    : 'Reset Password'}
            </h2>
          </div>
          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#1F1F1F] px-2.5 py-1 text-xs text-[#8A8A8A] hover:border-[#3A3A3A] hover:text-white"
            >
              Close
            </button>
          )}
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#8A8A8A]">
          Sync your Serbian A0–C1 progress, streaks, and checkpoints across every device via Supabase &amp; Zoho Mail verification.
        </p>

        {!serviceReady && (
          <div className="mt-4 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#FCD34D]">
            Account sync service is temporarily unavailable. You can still practice right now in Guest Mode.
          </div>
        )}

        {serviceReady && !mailConfigured && (tab === 'signup' || tab === 'reset') && (
          <div className="mt-4 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#FCD34D]">
            Email verification via <strong className="text-white">{fromEmail}</strong> is finishing Zoho OAuth setup. Existing accounts can log in, or continue in Guest Mode.
          </div>
        )}

        {awaitingVerification ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3.5 text-xs leading-relaxed text-[#A7F3D0]">
              Enter the 6-digit code sent from{' '}
              <strong className="text-white">{fromEmail}</strong> to{' '}
              <strong className="text-white">{email}</strong>. Expires in 10 minutes.
            </div>

            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div>
                <label
                  htmlFor="otp-code"
                  className="mb-1 block text-xs text-[#8A8A8A]"
                >
                  6-Digit Verification Code
                </label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-[#F5F5F5] placeholder-[#525252] focus:border-white focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                  {errorMsg}
                </p>
              )}
              {infoMsg && (
                <p className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 text-xs text-[#A7F3D0]">
                  {infoMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || otpCode.trim().length !== 6}
                className="w-full rounded-xl bg-white py-3 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                {loading ? 'Verifying...' : 'Verify Code & Start'}
              </button>
            </form>

            <div className="flex items-center justify-between text-xs text-[#8A8A8A]">
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="underline hover:text-white"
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
                className="hover:text-white"
              >
                Back to Log In
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[#1F1F1F] bg-black p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setAwaitingResetOtp(false);
                  resetMessages();
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  tab === 'login'
                    ? 'bg-white text-black'
                    : 'text-[#8A8A8A] hover:text-white'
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
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  tab === 'signup'
                    ? 'bg-white text-black'
                    : 'text-[#8A8A8A] hover:text-white'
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
                    className="mb-1 block text-xs text-[#8A8A8A]"
                  >
                    Your Name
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
                    className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder-[#525252] focus:border-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-xs text-[#8A8A8A]"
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
                  className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder-[#525252] focus:border-white focus:outline-none"
                />
              </div>

              {tab === 'reset' && awaitingResetOtp && (
                <div>
                  <label
                    htmlFor="reset-otp-code"
                    className="mb-1 block text-xs text-[#8A8A8A]"
                  >
                    6-Digit Reset Code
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
                    className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-[#F5F5F5] placeholder-[#525252] focus:border-white focus:outline-none"
                  />
                </div>
              )}

              {(tab !== 'reset' || awaitingResetOtp) && (
                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1 block text-xs text-[#8A8A8A]"
                  >
                    {tab === 'reset' ? 'New Password' : 'Password'}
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
                    className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder-[#525252] focus:border-white focus:outline-none"
                  />
                </div>
              )}

              {(tab === 'signup' || (tab === 'reset' && awaitingResetOtp)) && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="mb-1 block text-xs text-[#8A8A8A]"
                  >
                    {tab === 'reset' ? 'Confirm New Password' : 'Confirm Password'}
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
                    className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder-[#525252] focus:border-white focus:outline-none"
                  />
                </div>
              )}

              {errorMsg && (
                <p className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                  {errorMsg}
                </p>
              )}

              {infoMsg && (
                <p className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 text-xs text-[#A7F3D0]">
                  {infoMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !serviceReady}
                className="w-full rounded-xl bg-white py-3 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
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

              <div className="flex items-center justify-between text-[11px] text-[#8A8A8A]">
                {tab === 'login' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('reset');
                      setAwaitingResetOtp(false);
                      resetMessages();
                    }}
                    className="hover:text-white"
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
                    className="hover:text-white"
                  >
                    Back to Log In
                  </button>
                )}
                <span>Mail via {fromEmail}</span>
              </div>
            </form>
          </>
        )}

        <div className="mt-5 border-t border-[#1F1F1F] pt-4">
          <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3 text-xs text-[#FCD34D]">
            <strong>Guest Mode Warning:</strong> If you continue without logging in, your learning progress, XP, and level percentages will <strong>not</strong> be tracked or saved.
          </div>
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="mt-3 w-full rounded-xl border border-[#1F1F1F] bg-black py-2.5 text-xs font-semibold text-[#D4D4D4] transition-colors hover:border-[#3A3A3A] hover:text-white"
          >
            Continue as Guest (Progress Not Saved)
          </button>
        </div>
      </div>
    </div>
  );
}
