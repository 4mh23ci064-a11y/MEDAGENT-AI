import React, { useState } from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  Mic,
  Stethoscope,
  FileText,
  Pill,
  ClipboardList,
  Sparkles,
  BarChart3,
  User,
  Settings,
  ShieldCheck,
  MapPin,
  Palette,
  MoreHorizontal,
  X
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { useAuth } from '../../hooks/useAuth';

export type NavTab =
  | 'dashboard'
  | 'chat'
  | 'voice'
  | 'locations'
  | 'symptom'
  | 'reports'
  | 'medications'
  | 'summary'
  | 'demo'
  | 'design'
  | 'analytics'
  | 'patient'
  | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onStartVoice: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onTabChange, onStartVoice }) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [moreOpen, setMoreOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'chat', label: 'Cheeku AI Chat', icon: MessageSquare, badge: 'Live' },
    { id: 'voice', label: 'Cheeku AI Voice', icon: Mic, isVoiceAction: true, badge: 'HD' },
    { id: 'locations', label: 'Find Care & Maps', icon: MapPin, badge: 'New' },
    { id: 'symptom', label: 'Symptom Triage', icon: Stethoscope },
    { id: 'reports', label: 'Report Analyzer', icon: FileText },
    { id: 'medications', label: 'Medication Info', icon: Pill },
    { id: 'summary', label: 'Doctor Handoff', icon: ClipboardList },
    { id: 'design', label: 'UI & Design System', icon: Palette, badge: 'UI Kit' },
    { id: 'demo', label: 'Demo Showcase', icon: Sparkles, highlight: true },
    ...(isAdmin ? [{ id: 'analytics', label: 'Admin Analytics', icon: BarChart3, badge: 'Admin' }] : []),
    { id: 'patient', label: 'Patient Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const activateItem = (item: (typeof navItems)[number]) => {
    if (item.isVoiceAction) {
      onStartVoice();
    } else {
      onTabChange(item.id as NavTab);
    }
    setMoreOpen(false);
  };

  const mobilePrimaryItems = navItems.filter((item) =>
    ['dashboard', 'chat', 'locations'].includes(item.id)
  );
  const mobileMoreItems = navItems.filter((item) =>
    !['dashboard', 'chat', 'voice', 'locations'].includes(item.id)
  );

  return (
    <>
      {/* Desktop navigation: preserve the existing sidebar layout. */}
      <aside className="w-64 border-r border-slate-800/80 bg-slate-950/60 backdrop-blur-md flex flex-col justify-between shrink-0 hidden md:flex h-[calc(100vh-4rem)]">
        <div className="p-3 space-y-1 overflow-y-auto">
          <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Core Healthcare AI
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => activateItem(item)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all group ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-500/15 to-teal-500/10 text-emerald-300 border border-emerald-500/20 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/80'
                } ${item.highlight ? 'border border-cyan-500/20 bg-cyan-500/5 text-cyan-300' : ''}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-1.5 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-slate-900 text-slate-400 group-hover:text-slate-200 group-hover:bg-slate-800'
                  } ${item.highlight ? 'bg-cyan-500/20 text-cyan-400' : ''}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="truncate">{item.label}</span>
                </div>

                {item.badge && (
                  <span className={`ml-2 shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    item.badge === 'HD'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-slate-900">
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <div className="font-semibold text-slate-300">HIPAA Aware</div>
              <div className="text-[10px] text-slate-400">Zero persistent PHI storage</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile navigation: compact bottom bar replaces the hidden desktop sidebar. */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-700/80 bg-slate-950/95 backdrop-blur-xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {moreOpen && (
          <>
            <button
              aria-label="Close navigation menu"
              className="fixed inset-0 z-40 bg-black/50"
              onClick={() => setMoreOpen(false)}
            />
            <div className="absolute bottom-full left-3 right-3 z-50 mb-3 max-h-[55vh] overflow-y-auto rounded-2xl border border-cyan-500/20 bg-slate-950/98 p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">More features</span>
                <button
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close more features"
                  className="touch-target-44 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {mobileMoreItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => activateItem(item)}
                      className={`flex min-h-12 min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium ${
                        isActive
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-800 bg-slate-900/80 text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        <div className="grid grid-cols-5 items-center px-1 pt-1.5">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => activateItem(item)}
                aria-current={isActive ? 'page' : undefined}
                className={`touch-target-44 flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[10px] font-medium ${
                  isActive ? 'text-emerald-300' : 'text-slate-400'
                }`}
              >
                <Icon className={`h-5 w-5 ${isActive ? 'text-emerald-400' : ''}`} />
                <span>{item.id === 'locations' ? 'Care' : item.label}</span>
              </button>
            );
          })}

          <button
            onClick={onStartVoice}
            className="touch-target-44 flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[10px] font-medium text-slate-400"
          >
            <Mic className="h-5 w-5" />
            <span>Voice</span>
          </button>

          <button
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
            aria-label="More navigation options"
            className={`touch-target-44 flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[10px] font-medium ${
              moreOpen || mobileMoreItems.some((item) => item.id === activeTab)
                ? 'text-emerald-300'
                : 'text-slate-400'
            }`}
          >
            {moreOpen ? <X className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
};
