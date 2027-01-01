import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { requestOtp } from '../../api/auth.js';
import Button from '../../components/Button.jsx';
import SessionLimitModal from '../../components/SessionLimitModal.jsx';
import toast from 'react-hot-toast';

const RESEND_COOLDOWN = 60;

/**
 * OTP-based login page.
 * Step 1: Enter email, send OTP.
 * Step 2: Enter 6-digit OTP with countdown timer for resend.
 * On success: cookies set by browser, user profile stored in AuthContext.
 * @returns {JSX.Element}
 */
export default function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [sessionLimitSessions, setSessionLimitSessions] = useState(null);
  const otpInputRef = useRef(null);
  const pendingOtp = useRef(null);

  const from = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (user) {
      navigate(from, { replace: true });
    }
  }, [user, navigate, from]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendOtp = useCallback(async (e) => {
    e?.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    try {
      await requestOtp(email.trim().toLowerCase());
      toast.success('Verification code sent to your email');
      setStep('otp');
      setOtp('');
      setCountdown(RESEND_COOLDOWN);
      setTimeout(() => otpInputRef.current?.focus(), 100);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send verification code');
    } finally {
      setLoading(false);
    }
  }, [email]);

  const handleResend = useCallback(async () => {
    if (countdown > 0) return;
    setLoading(true);
    try {
      await requestOtp(email.trim().toLowerCase());
      toast.success('New verification code sent');
      setOtp('');
      setCountdown(RESEND_COOLDOWN);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to resend code');
    } finally {
      setLoading(false);
    }
  }, [email, countdown]);

  const handleVerifyOtp = useCallback(async (e) => {
    e?.preventDefault();
    const currentOtp = otp || pendingOtp.current;
    if (!currentOtp || currentOtp.length !== 6) return;

    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), currentOtp);
      pendingOtp.current = null;
      navigate(from, { replace: true });
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.code === 'AUTH_SESSION_LIMIT') {
        pendingOtp.current = currentOtp;
        setSessionLimitSessions(err.response.data.activeSessions || []);
      } else {
        const msg = err.response?.data?.error || 'Verification failed';
        toast.error(msg);
        setOtp('');
        pendingOtp.current = null;
        otpInputRef.current?.focus();
      }
    } finally {
      setLoading(false);
    }
  }, [email, otp, login, navigate, from]);

  const handleSessionLimitRetry = useCallback(() => {
    setSessionLimitSessions(null);
    handleVerifyOtp();
  }, [handleVerifyOtp]);

  const handleOtpChange = useCallback((e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(value);
  }, []);

  const handleBackToEmail = useCallback(() => {
    setStep('email');
    setOtp('');
    setCountdown(0);
  }, []);

  if (step === 'email') {
    return (
      <>
        {sessionLimitSessions && (
          <SessionLimitModal
            sessions={sessionLimitSessions}
            onRetry={handleSessionLimitRetry}
            onCancel={() => { setSessionLimitSessions(null); pendingOtp.current = null; }}
          />
        )}
        <form onSubmit={handleSendOtp} className="space-y-5 rounded-lg bg-white p-8 shadow">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            autoFocus
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>
        <Button type="submit" disabled={loading || !email.trim()} className="w-full">
          {loading ? 'Sending...' : 'Send verification code'}
        </Button>
      </form>
      </>
    );
  }

  return (
    <>
      {sessionLimitSessions && (
        <SessionLimitModal
          sessions={sessionLimitSessions}
          onRetry={handleSessionLimitRetry}
          onCancel={() => { setSessionLimitSessions(null); pendingOtp.current = null; }}
        />
      )}
      <form onSubmit={handleVerifyOtp} className="space-y-5 rounded-lg bg-white p-8 shadow">
      <div className="text-center">
        <p className="text-sm text-gray-600">
          We sent a 6-digit code to
        </p>
        <p className="font-medium text-gray-900">{email}</p>
      </div>

      <div>
        <label htmlFor="otp" className="block text-sm font-medium text-gray-700">
          Verification code
        </label>
        <input
          ref={otpInputRef}
          id="otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          maxLength={6}
          value={otp}
          onChange={handleOtpChange}
          placeholder="000000"
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-center text-2xl font-mono tracking-[0.5em] focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
      </div>

      <Button type="submit" disabled={loading || otp.length !== 6} className="w-full">
        {loading ? 'Verifying...' : 'Verify and sign in'}
      </Button>

      <div className="flex items-center justify-between text-sm">
        <button
          type="button"
          onClick={handleBackToEmail}
          className="text-primary-600 hover:underline"
        >
          Change email
        </button>
        {countdown > 0 ? (
          <span className="text-gray-400">
            Resend in {countdown}s
          </span>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            disabled={loading}
            className="text-primary-600 hover:underline disabled:text-gray-400"
          >
            Resend code
          </button>
        )}
      </div>
    </form>
    </>
  );
}
