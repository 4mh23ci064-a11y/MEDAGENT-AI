import React, { useState, useEffect } from 'react';
import { Shield, User, Mail, Lock, Eye, EyeOff, AlertTriangle, CheckCircle, KeyRound, ArrowLeft } from 'lucide-react';
import { api } from '../../lib/api';
import { Footer } from '../layout/Footer';
import { PasswordStrengthChecker, evaluatePasswordStrength } from './PasswordStrengthChecker';

interface AdminRegisterPageProps {
  onSuccess?: () => void;
  onGoToLogin?: () => void;
  onBackToApp?: () => void;
}

export const AdminRegisterPage: React.FC<AdminRegisterPageProps> = ({
  onSuccess,
  onGoToLogin,
  onBackToApp,
}) => {
  const [checking, setChecking] = useState(true);
  const [adminExists, setAdminExists] = useState(false);
  const [requiresToken, setRequiresToken] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showCpwd, setShowCpwd] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.getAdminSetupStatus()
      .then((res) => {
        setAdminExists(res.admin_exists);
        setRequiresToken(res.requires_setup_token);
      })
      .catch(() => setError('Unable to verify administrator setup status.'))
      .finally(() => setChecking(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!evaluatePasswordStrength(password).isStrong) {
      setError('Please choose a Strong password that satisfies all 5 requirements.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api.registerInitialAdmin({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
        setup_token: setupToken.trim(),
      });
      setSuccess('Administrator account created successfully! Redirecting to Admin Login...');
      setTimeout(() => {
        if (onSuccess) {
          onSuccess();
        } else {
          window.history.pushState({}, '', '/admin/login');
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
      }, 900);
    } catch (err: any) {
      setError(err?.message || 'Could not create administrator account.');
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
                  Initial Admin Setup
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
                <span>App</span>
              </button>
            )}
          </div>

          {checking ? (
            <div className="py-8 text-center text-xs text-slate-400">Checking administrator setup status...</div>
          ) : adminExists ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 space-y-1.5">
                <div className="font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Initial Setup Already Completed</span>
                </div>
                <p>
                  An administrator account already exists for infiHeal AI. Public admin registration is disabled for security.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onGoToLogin) onGoToLogin();
                  else {
                    window.history.pushState({}, '', '/admin/login');
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-emerald-600 text-white text-xs font-bold"
              >
                Go to Admin Login
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <h1 className="text-xl font-bold text-white">Create Administrator Account</h1>
                <p className="text-xs text-slate-400">
                  One-time owner setup. Once created, initial registration locks automatically.
                </p>
              </div>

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

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Full Name *</label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Prajwal DL"
                      className="block w-full min-w-0 box-border text-left bg-slate-950 border border-slate-800 rounded-xl pl-11 pr-3 py-3 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Administrator Email *</label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@infiheal.ai"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/50"
                    />
                  </div>
                </div>

                {requiresToken && (
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Owner Setup Token *</label>
                    <div className="relative flex items-center">
                      <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5" />
                      <input
                        type="password"
                        required
                        value={setupToken}
                        onChange={(e) => setSetupToken(e.target.value)}
                        placeholder="Enter server setup token"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/50"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Password *</label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5" />
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd(!showPwd)}
                      className="absolute right-3 text-slate-500 hover:text-slate-300"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Confirm Password *</label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5" />
                    <input
                      type={showCpwd ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCpwd(!showCpwd)}
                      className="absolute right-3 text-slate-500 hover:text-slate-300"
                    >
                      {showCpwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <PasswordStrengthChecker password={password} confirmPassword={confirmPassword} />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white text-xs font-bold shadow-lg transition-all disabled:opacity-50"
                >
                  {submitting ? 'Creating Admin Account...' : 'Create Admin Account'}
                </button>
              </form>

              <div className="text-center text-xs text-slate-400 pt-2 border-t border-slate-800">
                Already have an admin account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    if (onGoToLogin) onGoToLogin();
                    else {
                      window.history.pushState({}, '', '/admin/login');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                  }}
                  className="text-cyan-400 hover:underline font-semibold"
                >
                  Sign In
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
};
