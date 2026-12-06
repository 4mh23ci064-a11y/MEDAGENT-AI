import React from 'react';
import { Check, Circle } from 'lucide-react';

export interface PasswordStrengthResult {
  score: number;
  level: 'Weak' | 'Medium' | 'Strong';
  isStrong: boolean;
  checks: {
    minLength: boolean;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    special: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const level: 'Weak' | 'Medium' | 'Strong' =
    score === 5 ? 'Strong' : score >= 3 ? 'Medium' : 'Weak';
  return {
    score,
    level,
    isStrong: score === 5,
    checks,
  };
}

interface PasswordStrengthCheckerProps {
  password: string;
  confirmPassword?: string;
}

export const PasswordStrengthChecker: React.FC<PasswordStrengthCheckerProps> = ({
  password,
  confirmPassword,
}) => {
  if (!password && !confirmPassword) return null;

  const { score, level, checks } = evaluatePasswordStrength(password);

  const badgeClass =
    level === 'Strong'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
      : level === 'Medium'
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
      : 'bg-rose-500/20 text-rose-300 border-rose-500/40';

  const barClass =
    level === 'Strong'
      ? 'bg-emerald-500'
      : level === 'Medium'
      ? 'bg-amber-500'
      : 'bg-rose-500';

  const items = [
    { key: 'minLength', label: 'At least 8 characters', ok: checks.minLength },
    { key: 'uppercase', label: 'Uppercase letter', ok: checks.uppercase },
    { key: 'lowercase', label: 'Lowercase letter', ok: checks.lowercase },
    { key: 'number', label: 'Number', ok: checks.number },
    { key: 'special', label: 'Special character', ok: checks.special },
  ];

  const hasConfirm = typeof confirmPassword === 'string' && confirmPassword.length > 0;
  const matches = hasConfirm && password === confirmPassword;

  return (
    <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 text-[11px]">
      <div className="flex items-center justify-between">
        <span className="text-slate-400 font-medium">Password Strength</span>
        <span className={`px-2 py-0.5 rounded-md font-bold border ${badgeClass}`}>{level}</span>
      </div>

      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${barClass}`}
          style={{ width: `${Math.max(12, (score / 5) * 100)}%` }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-0.5">
        {items.map((item) => (
          <div
            key={item.key}
            className={`flex items-center gap-1.5 ${item.ok ? 'text-emerald-400' : 'text-slate-500'}`}
          >
            {item.ok ? <Check className="w-3 h-3 shrink-0" /> : <Circle className="w-3 h-3 shrink-0" />}
            <span>{item.label}</span>
          </div>
        ))}
      </div>

      {hasConfirm && (
        <div className={`pt-1 border-t border-slate-800/80 font-medium ${matches ? 'text-emerald-400' : 'text-rose-400'}`}>
          {matches ? '✓ Passwords match' : '✕ Passwords do not match'}
        </div>
      )}
    </div>
  );
};
