import { useState } from 'react';
import { Eye, EyeOff, Loader2, Sparkles } from 'lucide-react';
import type { AuthUser } from '../types';
import {
  confirmPasswordReset,
  IS_COGNITO_ACTIVE,
  requestPasswordReset,
  resendVerificationCode,
  signInAccount,
  signUpAccount,
  verifyEmailCode,
} from '../lib/auth';
import { toSafeError } from '../lib/errors';
import {
  validateConfirmPassword,
  validateEmail,
  validatePassword,
} from '../lib/validation';

type AuthMode = 'welcome' | 'signin' | 'signup' | 'verify' | 'forgot' | 'reset';

interface AuthGateProps {
  onAuthenticated: (user: AuthUser) => void;
  onNotify: (tone: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export function AuthGate({ onAuthenticated, onNotify }: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('welcome');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setBannerError(null);
    setFieldErrors({});
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;
    if (!password) errs.password = 'Enter your password.';
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setBusy(true);
    setBannerError(null);
    try {
      const user = await signInAccount(email, password);
      onNotify('success', `Welcome back to the kingdom, ${user.name}.`);
      onAuthenticated(user);
    } catch (raw) {
      const err = toSafeError(raw);
      if (err.code === 'EMAIL_UNVERIFIED') {
        setMode('verify');
        setBannerError(err.message);
      } else {
        setBannerError(err.message);
        if (Object.keys(err.fieldErrors).length) setFieldErrors(err.fieldErrors);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Tell the kingdom what to call you.';
    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;
    const passErr = validatePassword(password);
    if (passErr) errs.password = passErr;
    const confErr = validateConfirmPassword(password, confirm);
    if (confErr) errs.confirm = confErr;
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setBusy(true);
    setBannerError(null);
    try {
      const result = await signUpAccount(name, email, password);
      if (result.needsVerification) {
        onNotify('info', 'We sent a verification code to your email.');
        switchMode('verify');
      } else if (result.user) {
        onNotify('success', `Your seal is forged. Welcome, ${result.user.name}.`);
        onAuthenticated(result.user);
      }
    } catch (raw) {
      const err = toSafeError(raw);
      setBannerError(err.message);
      if (Object.keys(err.fieldErrors).length) setFieldErrors(err.fieldErrors);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setFieldErrors({ code: 'Enter the verification code from your email.' });
      return;
    }
    setBusy(true);
    setBannerError(null);
    try {
      await verifyEmailCode(email, code);
      onNotify('success', 'Email verified. You may now sign in.');
      switchMode('signin');
    } catch (raw) {
      setBannerError(toSafeError(raw).message);
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldErrors({ email: emailErr });
      return;
    }
    setBusy(true);
    setBannerError(null);
    try {
      await requestPasswordReset(email);
      onNotify(
        'info',
        IS_COGNITO_ACTIVE
          ? 'If that account exists, a reset code is on its way.'
          : 'Local mode: enter a new password below to reset your account.',
      );
      switchMode('reset');
    } catch (raw) {
      setBannerError(toSafeError(raw).message);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (IS_COGNITO_ACTIVE && !code.trim()) errs.code = 'Enter the reset code.';
    const passErr = validatePassword(password);
    if (passErr) errs.password = passErr;
    const confErr = validateConfirmPassword(password, confirm);
    if (confErr) errs.confirm = confErr;
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setBusy(true);
    setBannerError(null);
    try {
      await confirmPasswordReset(email, code, password);
      onNotify('success', 'Your password has been updated. Sign in to continue.');
      setPassword('');
      setConfirm('');
      setCode('');
      switchMode('signin');
    } catch (raw) {
      setBannerError(toSafeError(raw).message);
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'welcome') {
    return (
      <section className="hero-overlay">
        <div className="hero-inner">
          <p className="eyebrow">A Winter Kingdom of Thoughtful Gifting</p>
          <h1 className="hero-title">
            Secret Santa,
            <br />
            <em>Sorted</em>
          </h1>
          <p className="hero-lead">
            Gather your circle beneath falling snow. Weave private matches that respect every rule,
            trade whispers from Messenger&apos;s Tower, and seal a song beneath the stars.
          </p>
          <div className="hero-actions">
            <button type="button" className="btn-gold" onClick={() => switchMode('signin')}>
              <Sparkles size={15} strokeWidth={1.6} />
              Enter the Kingdom
            </button>
            <button type="button" className="btn-ghost" onClick={() => switchMode('signup')}>
              Create Account
            </button>
          </div>
          {!IS_COGNITO_ACTIVE && (
            <p className="quiet-note">
              Local development mode active — accounts and exchanges are stored on this device.
              Configure Cognito &amp; SAM to enable live AWS authentication.
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="chamber-overlay auth-overlay" aria-label="Authentication">
      <div className="auth-stage">
        <button type="button" className="link-quiet" onClick={() => switchMode('welcome')}>
          ← Back to the Gate
        </button>

        <div className="ornament-rule" aria-hidden="true" />
        <p className="eyebrow">
          {mode === 'signin' && 'Welcome Back'}
          {mode === 'signup' && 'Forge Your Seal'}
          {mode === 'verify' && 'Confirm Your Lantern'}
          {mode === 'forgot' && 'Lost Your Key?'}
          {mode === 'reset' && 'Renew Your Seal'}
        </p>
        <h2 className="chamber-title">
          {mode === 'signin' && 'Sign In to the Kingdom'}
          {mode === 'signup' && 'Create Your Account'}
          {mode === 'verify' && 'Verify Your Email'}
          {mode === 'forgot' && 'Recover Access'}
          {mode === 'reset' && 'Choose a New Password'}
        </h2>

        {!IS_COGNITO_ACTIVE && (
          <p className="inline-notice tone-info">
            Local development mode — credentials are kept strictly on this device, not sent to AWS Cognito.
          </p>
        )}

        {bannerError && (
          <p className="inline-notice tone-error" role="alert">
            {bannerError}
          </p>
        )}

        {mode === 'signin' && (
          <form onSubmit={handleSignIn} noValidate className="fantasy-form">
            <label className="field">
              <span>Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="clara@example.com"
                disabled={busy}
              />
              {fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}
            </label>

            <label className="field">
              <span>Password</span>
              <div className="input-row">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  disabled={busy}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}
            </label>

            <div className="form-actions">
              <button type="submit" className="btn-gold" disabled={busy}>
                {busy ? <Loader2 size={15} className="spin" /> : null}
                {busy ? 'Opening the Gate…' : 'Sign In'}
              </button>
              <button type="button" className="link-quiet" onClick={() => switchMode('forgot')}>
                Forgot password?
              </button>
            </div>

            <div className="ornament-rule subtle" aria-hidden="true" />
            <p className="switch-line">
              New to the kingdom?{' '}
              <button type="button" className="link-gold" onClick={() => switchMode('signup')}>
                Create an account
              </button>
            </p>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={handleSignUp} noValidate className="fantasy-form">
            <label className="field">
              <span>Display Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                placeholder="How friends know you"
                disabled={busy}
              />
              {fieldErrors.name && <small className="field-error">{fieldErrors.name}</small>}
            </label>

            <label className="field">
              <span>Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="clara@example.com"
                disabled={busy}
              />
              {fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}
            </label>

            <label className="field">
              <span>Password</span>
              <div className="input-row">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="8+ chars, uppercase & number"
                  disabled={busy}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}
            </label>

            <label className="field">
              <span>Confirm Password</span>
              <input
                type={showPass ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                placeholder="Repeat password"
                disabled={busy}
              />
              {fieldErrors.confirm && <small className="field-error">{fieldErrors.confirm}</small>}
            </label>

            <div className="form-actions">
              <button type="submit" className="btn-gold" disabled={busy}>
                {busy ? <Loader2 size={15} className="spin" /> : null}
                {busy ? 'Forging Your Seal…' : 'Create Account'}
              </button>
            </div>

            <div className="ornament-rule subtle" aria-hidden="true" />
            <p className="switch-line">
              Already have an account?{' '}
              <button type="button" className="link-gold" onClick={() => switchMode('signin')}>
                Sign in
              </button>
            </p>
          </form>
        )}

        {mode === 'verify' && (
          <form onSubmit={handleVerify} noValidate className="fantasy-form">
            <p className="chamber-copy">
              Enter the verification code sent to <strong>{email || 'your email'}</strong>.
            </p>
            <label className="field">
              <span>Verification Code</span>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6-digit code"
                disabled={busy}
              />
              {fieldErrors.code && <small className="field-error">{fieldErrors.code}</small>}
            </label>
            <div className="form-actions">
              <button type="submit" className="btn-gold" disabled={busy}>
                {busy ? <Loader2 size={15} className="spin" /> : null}
                Confirm Email
              </button>
              <button
                type="button"
                className="link-quiet"
                onClick={async () => {
                  try {
                    await resendVerificationCode(email);
                    onNotify('info', 'A fresh verification code has been sent.');
                  } catch (raw) {
                    setBannerError(toSafeError(raw).message);
                  }
                }}
              >
                Resend code
              </button>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} noValidate className="fantasy-form">
            <p className="chamber-copy">
              Enter your registered email and we will prepare a reset path.
            </p>
            <label className="field">
              <span>Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="clara@example.com"
                disabled={busy}
              />
              {fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}
            </label>
            <div className="form-actions">
              <button type="submit" className="btn-gold" disabled={busy}>
                {busy ? <Loader2 size={15} className="spin" /> : null}
                Send Reset Instructions
              </button>
              <button type="button" className="link-quiet" onClick={() => switchMode('signin')}>
                Back to sign in
              </button>
            </div>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset} noValidate className="fantasy-form">
            {IS_COGNITO_ACTIVE && (
              <label className="field">
                <span>Reset Code</span>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Code from email"
                  disabled={busy}
                />
                {fieldErrors.code && <small className="field-error">{fieldErrors.code}</small>}
              </label>
            )}
            <label className="field">
              <span>New Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8+ chars, uppercase & number"
                disabled={busy}
              />
              {fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}
            </label>
            <label className="field">
              <span>Confirm New Password</span>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat new password"
                disabled={busy}
              />
              {fieldErrors.confirm && <small className="field-error">{fieldErrors.confirm}</small>}
            </label>
            <div className="form-actions">
              <button type="submit" className="btn-gold" disabled={busy}>
                {busy ? <Loader2 size={15} className="spin" /> : null}
                Update Password
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
