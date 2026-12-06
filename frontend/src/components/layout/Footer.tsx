import React from 'react';
import { Shield } from 'lucide-react';

export const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  const handleAdminLink = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.history.pushState({}, '', '/admin/login');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <footer className="w-full border-t border-slate-800/80 light:border-slate-200 bg-slate-950/60 light:bg-white/80 backdrop-blur-md px-4 py-4 mt-8">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
        <div>
          © {currentYear} <span className="font-semibold text-slate-200">infiHeal AI</span>. All rights reserved.
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-medium text-slate-300">
            Made by <span className="font-semibold text-emerald-400">Prajwal DL</span> with love
          </span>
          <a
            href="/admin/login"
            onClick={handleAdminLink}
            className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-semibold transition-colors"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Admin Login</span>
          </a>
        </div>
      </div>
    </footer>
  );
};
