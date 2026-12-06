import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Activity,
  Radio,
  ShieldAlert,
  FileCheck,
  Users,
  Pill,
  MapPin,
  Download,
  RefreshCw,
  Lock,
  AlertTriangle,
  Search,
  LogOut,
  TrendingUp
} from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';

interface AnalyticsDashboardProps {
  initialSection?: 'analytics' | 'users';
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ initialSection = 'analytics' }) => {
  const { logout } = useAuth();
  const [section, setSection] = useState<'analytics' | 'users'>(initialSection);
  const [data, setData] = useState<any | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [userRows, setUserRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [period, setPeriod] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [featureFilter, setFeatureFilter] = useState<string>('all');
  const [exporting, setExporting] = useState<string>('');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [metricsRes, logsRes, usersRes] = await Promise.all([
        api.getAnalytics({
          period,
          start_date: period === 'custom' ? startDate : undefined,
          end_date: period === 'custom' ? endDate : undefined,
          feature: featureFilter,
        }),
        api.getAuditLogs(30),
        api.getAdminUsers(50),
      ]);
      setData(metricsRes);
      setAuditLogs(logsRes.logs || []);
      setUserRows(usersRes.users || []);
    } catch (e: any) {
      setError(e?.message || 'Unable to load administrator analytics.');
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate, featureFilter]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExport = async (fmt: 'csv' | 'pdf') => {
    setExporting(fmt);
    try {
      const blob = await api.exportAnalytics(fmt, {
        period,
        start_date: period === 'custom' ? startDate : undefined,
        end_date: period === 'custom' ? endDate : undefined,
        feature: featureFilter,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `infiheal_analytics_${period}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e?.message || `Export ${fmt.toUpperCase()} failed.`);
    } finally {
      setExporting('');
    }
  };

  const handleAdminLogout = async () => {
    await logout();
    window.history.pushState({}, '', '/admin/login');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  if (error) {
    return (
      <div className="max-w-3xl mx-auto mt-10 p-6 rounded-3xl bg-rose-950/30 border border-rose-500/30 text-rose-200 space-y-2">
        <div className="flex items-center gap-2 font-bold text-sm">
          <Lock className="w-4 h-4 text-rose-400" />
          <span>Administrator Analytics Unavailable</span>
        </div>
        <p className="text-xs text-rose-300">{error}</p>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 text-sm">
        <Activity className="w-5 h-5 text-emerald-400 animate-spin mr-2" />
        <span>Loading infiHeal AI Admin Dashboard...</span>
      </div>
    );
  }

  const ov = data?.overview || {};
  const sa = data?.search_analytics || {};
  const userGrowth: Array<{ date: string; count: number }> = data?.user_growth || [];
  const dailyActivity: Array<{ date: string; count: number }> = data?.daily_activity || [];

  const renderTopList = (title: string, items: Array<{ term: string; count: number }>, emptyMsg: string) => (
    <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
      <div className="text-xs font-bold text-slate-200 flex items-center gap-2">
        <Search className="w-3.5 h-3.5 text-cyan-400" />
        <span>{title}</span>
      </div>
      {items && items.length > 0 ? (
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between text-xs border-b border-slate-800/60 pb-1.5 last:border-0">
              <span className="text-slate-300 truncate pr-2">{item.term}</span>
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-300 font-mono text-[11px]">{item.count}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-500 italic">{emptyMsg}</p>
      )}
    </div>
  );

  const renderBarChart = (title: string, items: Array<{ date: string; count: number }>, colorClass: string, emptyMsg: string) => {
    const maxVal = Math.max(1, ...items.map((i) => i.count));
    return (
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white uppercase tracking-wider">
          <TrendingUp className="w-4 h-4 text-cyan-400" />
          <span>{title}</span>
        </div>
        {items.length > 0 ? (
          <div className="flex items-end gap-2 h-32 pt-2">
            {items.map((item) => (
              <div key={item.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <span className="text-[10px] font-mono text-slate-400">{item.count}</span>
                <div className="w-full bg-slate-950 rounded-t-md flex items-end h-20 overflow-hidden">
                  <div
                    className={`w-full rounded-t-md ${colorClass}`}
                    style={{ height: `${Math.max(8, Math.round((item.count / maxVal) * 100))}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono text-slate-500 truncate w-full text-center">{item.date.slice(5)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic">{emptyMsg}</p>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-400">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">infiHeal AI Admin Dashboard</h1>
            <p className="text-xs text-slate-400">Real-time aggregated database metrics, user growth, search trends & security audit logs</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setSection('analytics');
              window.history.pushState({}, '', '/admin/analytics');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${section === 'analytics' ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
          >
            Analytics
          </button>
          <button
            onClick={() => {
              setSection('users');
              window.history.pushState({}, '', '/admin/users');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${section === 'users' ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
          >
            User Activity ({userRows.length})
          </button>
          <button
            onClick={loadAnalytics}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => handleExport('csv')}
            disabled={!!exporting}
            className="px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-xs text-emerald-300 hover:bg-emerald-600/30 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting === 'csv' ? 'Exporting...' : 'CSV'}</span>
          </button>
          <button
            onClick={() => handleExport('pdf')}
            disabled={!!exporting}
            className="px-3 py-1.5 rounded-xl bg-cyan-600/20 border border-cyan-500/30 text-xs text-cyan-300 hover:bg-cyan-600/30 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting === 'pdf' ? 'Exporting...' : 'PDF'}</span>
          </button>
          <button
            onClick={handleAdminLogout}
            className="px-3 py-1.5 rounded-xl bg-rose-600/20 border border-rose-500/30 text-xs text-rose-300 hover:bg-rose-600/30 flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="px-4 py-2.5 rounded-xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
        <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>{data?.privacy_notice}</span>
      </div>

      {section === 'users' ? (
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">User Activity Overview</h2>
            <p className="text-xs text-slate-400">Account status, auth provider, registration date, and last active timestamp (no credentials or medical records exposed).</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Auth Provider</th>
                  <th className="py-2 pr-3">Registered</th>
                  <th className="py-2">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {userRows.map((u) => (
                  <tr key={u.id} className="text-slate-300">
                    <td className="py-2 pr-3 font-semibold">{u.full_name}</td>
                    <td className="py-2 pr-3">{u.email}</td>
                    <td className="py-2 pr-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${u.role === 'admin' ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-300'}`}>
                        {u.role || 'user'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 capitalize">{u.auth_provider || 'email'}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">{(u.created_at || '').slice(0, 10)}</td>
                    <td className="py-2 font-mono text-[11px] text-slate-400">{(u.last_active_at || '').slice(0, 19).replace('T', ' ')}</td>
                  </tr>
                ))}
                {userRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">No users registered yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-400">Period:</span>
              {(['all', 'daily', 'weekly', 'monthly', 'custom'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize ${
                    period === p ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-slate-950 text-slate-400 border border-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            {period === 'custom' && (
              <div className="flex items-center gap-2 text-xs">
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-slate-200" />
                <span className="text-slate-500">to</span>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-slate-200" />
              </div>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-slate-400">Feature:</span>
              <select
                value={featureFilter}
                onChange={(e) => setFeatureFilter(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200"
              >
                <option value="all">All Features</option>
                <option value="medications">Medications</option>
                <option value="triage">Symptom Triage</option>
                <option value="locations">Find Care & Maps</option>
                <option value="reports">Report Analyzer</option>
                <option value="chat">Cheeku AI Chat</option>
                <option value="voice">Cheeku AI Voice</option>
              </select>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="text-slate-400 text-[10px] uppercase font-semibold flex items-center justify-between">
                <span>Users (Active 7d)</span>
                <Users className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-2xl font-extrabold text-white font-mono">
                {ov.total_registered_users ?? 0} <span className="text-sm text-emerald-400">({ov.active_users ?? 0})</span>
              </div>
              <div className="text-[10px] text-slate-400">Google: {ov.google_users_count ?? 0} · Email: {ov.email_users_count ?? 0}</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="text-slate-400 text-[10px] uppercase font-semibold flex items-center justify-between">
                <span>Medication Searches</span>
                <Pill className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="text-2xl font-extrabold text-white font-mono">{ov.medication_searches ?? 0}</div>
              <div className="text-[10px] text-amber-400">{ov.total_healthcare_searches ?? 0} total searches</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="text-slate-400 text-[10px] uppercase font-semibold flex items-center justify-between">
                <span>Find Care Searches</span>
                <MapPin className="w-3.5 h-3.5 text-cyan-400" />
              </div>
              <div className="text-2xl font-extrabold text-white font-mono">{(ov.hospital_searches ?? 0) + (ov.doctor_searches ?? 0)}</div>
              <div className="text-[10px] text-cyan-400">{ov.saved_places_total ?? 0} saved places</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="text-slate-400 text-[10px] uppercase font-semibold flex items-center justify-between">
                <span>Reports & Triage</span>
                <FileCheck className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div className="text-2xl font-extrabold text-white font-mono">{(ov.report_analyses_total ?? 0) + (ov.triage_assessments_total ?? 0)}</div>
              <div className="text-[10px] text-purple-400">{ov.report_analyses_total ?? 0} reports · {ov.triage_assessments_total ?? 0} triage</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="text-slate-400 text-[10px] uppercase font-semibold flex items-center justify-between">
                <span>Cheeku AI Chat</span>
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-2xl font-extrabold text-white font-mono">{ov.total_conversations ?? 0}</div>
              <div className="text-[10px] text-slate-400">{ov.doctor_handoffs_total ?? 0} doctor handoffs</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="text-slate-400 text-[10px] uppercase font-semibold flex items-center justify-between">
                <span>Cheeku AI Voice</span>
                <Radio className="w-3.5 h-3.5 text-cyan-400" />
              </div>
              <div className="text-2xl font-extrabold text-white font-mono">{ov.voice_sessions ?? 0}</div>
              <div className="text-[10px] text-cyan-400">Avg latency {ov.avg_response_latency_ms ?? 0} ms</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="text-slate-400 text-[10px] uppercase font-semibold flex items-center justify-between">
                <span>Failed Requests</span>
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              </div>
              <div className="text-2xl font-extrabold text-white font-mono">{ov.failed_requests ?? 0}</div>
              <div className="text-[10px] text-rose-400">{ov.error_rate_percent ?? 0}% error rate</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="text-slate-400 text-[10px] uppercase font-semibold flex items-center justify-between">
                <span>Auth Security</span>
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="text-2xl font-extrabold text-white font-mono">{ov.login_success_count ?? 0} / {ov.login_failed_count ?? 0}</div>
              <div className="text-[10px] text-slate-400">Success / Failed logins</div>
            </div>
          </div>

          {/* Growth & Activity Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renderBarChart('User Registration Growth', userGrowth, 'bg-emerald-500/80', 'No user registrations recorded yet.')}
            {renderBarChart('Daily Platform Activity', dailyActivity, 'bg-cyan-500/80', 'No platform activity recorded in this period.')}
          </div>

          {/* Search Trends Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {renderTopList('Most Searched Medicines', sa.top_medicines || [], 'No medication searches recorded yet.')}
            {renderTopList('Most Searched Symptoms', sa.top_symptoms || [], 'No symptom searches recorded yet.')}
            {renderTopList('Most Searched Specialties & Locations', [...(sa.top_hospital_specialties || []), ...(sa.top_locations || [])].slice(0, 8), 'No care or location searches recorded yet.')}
          </div>

          {/* Feature Usage & Triage Distribution */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Feature Usage Comparison</h2>
              {(data?.feature_usage || []).length > 0 ? (
                <div className="space-y-2">
                  {data.feature_usage.map((f: any) => (
                    <div key={f.feature} className="flex items-center justify-between text-xs">
                      <span className="capitalize text-slate-300">{f.feature}</span>
                      <span className="font-mono text-emerald-400">{f.count} events</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No feature events recorded in this period.</p>
              )}
            </div>

            <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Safety Triage Distribution</h2>
              {(data?.triage_distribution || []).length > 0 ? (
                <div className="space-y-2.5">
                  {data.triage_distribution.map((item: any) => (
                    <div key={item.code} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">{item.level}</span>
                        <span className="font-mono text-slate-400">{item.count} ({item.percentage}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${item.percentage}%`, backgroundColor: item.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No triage assessments recorded in this period.</p>
              )}
            </div>
          </div>

          {/* Operational Security Audit Logs */}
          <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Operational Security Audit Logs</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Target</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="text-slate-300">
                      <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">{(log.created_at || '').slice(0, 19).replace('T', ' ')}</td>
                      <td className="py-2 pr-3 font-semibold">{log.action}</td>
                      <td className="py-2 pr-3">{log.actor_email || 'system'}</td>
                      <td className="py-2 pr-3 text-slate-400">{log.target}</td>
                      <td className="py-2 pr-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${log.status === 'success' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2 text-slate-400">{log.details}</td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-500">No audit events recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
