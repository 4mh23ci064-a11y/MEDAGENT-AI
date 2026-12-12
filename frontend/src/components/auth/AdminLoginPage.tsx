import React, { useState, useEffect } from 'react';
import { Shield, Lock, Mail, Eye, EyeOff, AlertTriangle, ArrowLeft, CheckCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { Footer } from '../layout/Footer';
import { PasswordStrengthChecker, evaluatePasswordStrength } from './PasswordStrengthChecker';

interface AdminLoginPageProps {
  onSuccess?: () => void;
  onBackToApp?: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onSuccess, onBackToApp }) => {
  const { login, logout } = useAuth();
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [adminExists, setAdminExists] = useState<boolean>(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [codeSent, setCodeSent] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.getAdminSetupStatus()
      .then((res) => setAdminExists(res.admin_exists))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const user = await login(email, password, false);
      if (user.role !== 'admin') {
        await logout();
        setError('Access denied: This account does not have administrator privileges.');
        return;
      }
      if (onSuccess) {
        onSuccess();
      } else {
        window.history.pushState({}, '', '/admin/dashboard');
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    } catch (err: any) {
      setError(err?.message || 'Invalid administrator credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(resetEmail.trim());
      setCodeSent(true);
      setSuccess(res.message || 'Verification code sent.');
    } catch (err: any) {
      setError(err?.message || 'Could not send verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!evaluatePasswordStrength(newPwd).isStrong) {
      setError('Please choose a Strong password that satisfies all 5 requirements.');
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await api.resetPassword({
        email: resetEmail.trim(),
        code: resetCode.trim(),
        new_password: newPwd,
        confirm_password: confirmNewPwd,
      });
      setSuccess('Password reset successfully. Please sign in.');
      setMode('login');
      setCodeSent(false);
    } catch (err: any) {
      setError(err?.message || 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-auth-page min-h-screen min-h-[100svh] w-full bg-slate-950 text-slate-100 flex flex-col justify-between px-3 py-5 sm:p-8 overflow-x-hidden">
      <div className="flex-1 min-w-0 flex items-center justify-center py-4">
        <div className="admin-auth-card w-full min-w-0 max-w-md mx-auto rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl p-4 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <div className="text-lg font-extrabold text-white tracking-tight">infiHeal AI</div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                  Administrator Access
                </div>
              </div>
            </div>
            {onBackToApp && (
              <button
                type="button"
                onClick={onBackToApp}
                className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>User Login</span>
              </button>
            )}
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-bold text-white">
              {mode === 'login' ? 'Administrator Sign-In' : 'Reset Admin Password'}
            </h1>
            <p className="text-xs text-slate-400">
              {mode === 'login'
                ? 'Secure access to infiHeal AI platform management and analytics.'
                : 'Verify your administrator email to set a new strong password.'}
            </p>
          </div>

          {!adminExists && (
            <div className="p-3.5 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 text-xs text-cyan-200 flex items-center justify-between gap-2">
              <span>No administrator account exists yet.</span>
              <button
                type="button"
                onClick={() => {
                  window.history.pushState({}, '', '/admin/register');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold shrink-0"
              >
                Create Admin Account
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleSubmit} className="w-full min-w-0 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Administrator Email</label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@infiheal.ai"
                    className="block w-full min-w-0 box-border text-left bg-slate-950 border border-slate-800 rounded-xl pl-11 pr-3 py-3 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Password</label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="block w-full min-w-0 box-border text-left bg-slate-950 border border-slate-800 rounded-xl pl-11 pr-11 py-3 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccess('');
                    setMode('forgot');
                  }}
                  className="text-cyan-400 hover:underline font-medium"
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white text-xs font-bold shadow-lg transition-all"
              >
                {submitting ? 'Verifying Admin Session...' : 'Login to Admin Dashboard'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {!codeSent ? (
                <form onSubmit={handleSendResetCode} className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Administrator Email</label>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="admin@infiheal.ai"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
                  >
                    {submitting ? 'Sending Code...' : 'Send Reset Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3">
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="Enter 6-digit verification code"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-100"
                  />
                  <input
                    type="password"
                    required
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="New strong password"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-100"
                  />
                  <input
                    type="password"
                    required
                    value={confirmNewPwd}
                    onChange={(e) => setConfirmNewPwd(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-100"
                  />
                  <PasswordStrengthChecker password={newPwd} confirmPassword={confirmNewPwd} />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    {submitting ? 'Resetting...' : 'Reset Admin Password'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-center text-xs text-cyan-400 hover:underline"
              >
                Back to Admin Login
              </button>
            </div>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
};
