import React, { useState, useEffect } from 'react';
import {
  User,
  Shield,
  Trash2,
  Save,
  CheckCircle,
  AlertTriangle,
  Heart,
  Plus,
  X,
  Lock,
  Camera,
  LogOut,
  LogIn,
  KeyRound,
  History,
  Bookmark,
  FileText
} from 'lucide-react';
import { api, HealthcarePlace, PatientProfileData, ReportHistoryItem, TriageHistoryItem } from '../../lib/api';
import { useLanguage } from '../../hooks/useLanguage';
import { useAuth } from '../../hooks/useAuth';
import { MedicalDisclaimer } from '../layout/MedicalDisclaimer';

interface PatientProfileProps {
  onProfileUpdated?: (profile: PatientProfileData) => void;
  onOpenAuth?: () => void;
}

export const PatientProfile: React.FC<PatientProfileProps> = ({ onProfileUpdated, onOpenAuth }) => {
  const { t } = useLanguage();
  const { user, isAuthenticated, logout, setUser } = useAuth();
  const [accountEditOpen, setAccountEditOpen] = useState(false);
  const [pwdEditOpen, setPwdEditOpen] = useState(false);
  const [accountMsg, setAccountMsg] = useState<string | null>(null);
  const [accountErr, setAccountErr] = useState<string | null>(null);
  const [triageHistory, setTriageHistory] = useState<TriageHistoryItem[]>([]);
  const [reportHistory, setReportHistory] = useState<ReportHistoryItem[]>([]);
  const [savedPlaces, setSavedPlaces] = useState<HealthcarePlace[]>([]);

  const [acctName, setAcctName] = useState('');
  const [acctMobile, setAcctMobile] = useState('');
  const [acctDob, setAcctDob] = useState('');
  const [acctGender, setAcctGender] = useState('');

  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confPwd, setConfPwd] = useState('');
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string | null>(null);
  const [profile, setProfile] = useState<PatientProfileData>({
    name: 'Anonymous User',
    age: 35,
    biological_sex: 'Male',
    allergies: ['Penicillin'],
    medications: ['Metformin 500mg'],
    chronic_conditions: ['Type 2 Diabetes'],
    emergency_contact: '+1 (555) 019-2834',
    consent_given: true,
    memory_enabled: true
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [newAllergy, setNewAllergy] = useState('');
  const [newMed, setNewMed] = useState('');
  const [newCondition, setNewCondition] = useState('');

  useEffect(() => {
    api.getPatientProfile()
      .then((res) => {
        setProfile(res);
      })
      .catch((e) => console.error(e));

    if (isAuthenticated && user) {
      setAcctName(user.full_name || '');
      setAcctMobile(user.mobile_number || '');
      setAcctDob(user.date_of_birth || '');
      setAcctGender(user.gender || '');
      api.getTriageHistory()
        .then((res) => setTriageHistory(res.history || []))
        .catch(() => setTriageHistory([]));
      api.getReportHistory()
        .then((res) => setReportHistory(res.history || []))
        .catch(() => setReportHistory([]));
      api.getSavedPlaces()
        .then((res) => setSavedPlaces(res.places || []))
        .catch(() => setSavedPlaces([]));
    } else {
      setTriageHistory([]);
      setReportHistory([]);
      setSavedPlaces([]);
    }
  }, [isAuthenticated, user?.id]);

  const handleAccountSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountErr(null);
    setAccountMsg(null);
    try {
      const res = await api.updateAccountProfile({
        full_name: acctName,
        mobile_number: acctMobile,
        date_of_birth: acctDob,
        gender: acctGender,
      });
      setUser(res.user);
      setAccountMsg('Account profile updated.');
      setAccountEditOpen(false);
    } catch (err: any) {
      setAccountErr(err.message || 'Update failed');
    }
  };

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAccountErr(null);
    setAccountMsg(null);
    if (pendingAvatarPreview) URL.revokeObjectURL(pendingAvatarPreview);
    setPendingAvatarFile(file);
    setPendingAvatarPreview(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleConfirmAvatarUpload = async () => {
    if (!pendingAvatarFile) return;
    setAccountErr(null);
    setAccountMsg(null);
    try {
      const res = await api.uploadAvatar(pendingAvatarFile);
      setUser(res.user);
      setAccountMsg('Profile picture updated.');
      if (pendingAvatarPreview) URL.revokeObjectURL(pendingAvatarPreview);
      setPendingAvatarFile(null);
      setPendingAvatarPreview(null);
    } catch (err: any) {
      setAccountErr(err.message || 'Avatar upload failed');
    }
  };

  const handleCancelAvatarPreview = () => {
    if (pendingAvatarPreview) URL.revokeObjectURL(pendingAvatarPreview);
    setPendingAvatarFile(null);
    setPendingAvatarPreview(null);
  };

  const handleRemoveAvatar = async () => {
    setAccountErr(null);
    setAccountMsg(null);
    try {
      const res = await api.removeAvatar();
      setUser(res.user);
      setAccountMsg('Profile picture removed.');
    } catch (err: any) {
      setAccountErr(err.message || 'Failed to remove profile picture');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountErr(null);
    setAccountMsg(null);
    try {
      const res = await api.changePassword({
        current_password: curPwd,
        new_password: newPwd,
        confirm_password: confPwd,
      });
      setAccountMsg(res.message);
      setCurPwd('');
      setNewPwd('');
      setConfPwd('');
      setPwdEditOpen(false);
    } catch (err: any) {
      setAccountErr(err.message || 'Password change failed');
    }
  };

  const handleSave = async () => {
    try {
      const res = await api.updatePatientProfile(profile);
      setSavedSuccess(true);
      onProfileUpdated?.(profile);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const handleWipe = async () => {
    if (confirm("Are you sure you want to permanently erase all stored patient context and health memory?")) {
      await api.wipeMemory();
      setProfile({
        name: 'Anonymous User',
        age: null,
        biological_sex: 'Not specified',
        allergies: [],
        medications: [],
        chronic_conditions: [],
        emergency_contact: null,
        consent_given: false,
        memory_enabled: false
      });
      alert("All memory and health context have been purged.");
    }
  };

  const addAllergy = () => {
    if (newAllergy.trim() && !profile.allergies.includes(newAllergy.trim())) {
      setProfile(prev => ({ ...prev, allergies: [...prev.allergies, newAllergy.trim()] }));
      setNewAllergy('');
    }
  };

  const removeAllergy = (a: string) => {
    setProfile(prev => ({ ...prev, allergies: prev.allergies.filter(item => item !== a) }));
  };

  const addMed = () => {
    if (newMed.trim() && !profile.medications.includes(newMed.trim())) {
      setProfile(prev => ({ ...prev, medications: [...prev.medications, newMed.trim()] }));
      setNewMed('');
    }
  };

  const removeMed = (m: string) => {
    setProfile(prev => ({ ...prev, medications: prev.medications.filter(item => item !== m) }));
  };

  const addCondition = () => {
    if (newCondition.trim() && !profile.chronic_conditions.includes(newCondition.trim())) {
      setProfile(prev => ({ ...prev, chronic_conditions: [...prev.chronic_conditions, newCondition.trim()] }));
      setNewCondition('');
    }
  };

  const removeCondition = (c: string) => {
    setProfile(prev => ({ ...prev, chronic_conditions: prev.chronic_conditions.filter(item => item !== c) }));
  };

  return (
    <div className="max-w-4xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-400">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Patient Profile & Health Context</h1>
            <p className="text-xs text-slate-400">Manage your allergies, active medications, memory consent, and privacy controls</p>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition-colors"
        >
          {savedSuccess ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>{savedSuccess ? 'Saved!' : 'Save Changes'}</span>
        </button>
      </div>

      {/* Authenticated User Account Card */}
      {!isAuthenticated || !user ? (
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-emerald-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-white">Sign in for a Personal infiHeal AI Account</div>
            <div className="text-xs text-slate-400 mt-0.5">
              Save your personal profile, avatar, private health context, and symptom triage history securely.
            </div>
          </div>
          {onOpenAuth && (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In / Create Account</span>
            </button>
          )}
        </div>
      ) : (
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                {(pendingAvatarPreview || user.avatar_url) ? (
                  <img
                    src={pendingAvatarPreview || user.avatar_url}
                    alt={user.full_name}
                    className="w-16 h-16 rounded-2xl object-cover border border-emerald-500/40"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                    <User className="w-8 h-8 text-emerald-400" />
                  </div>
                )}
                <label
                  title="Select profile picture"
                  className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-400 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarSelect} className="hidden" />
                </label>
              </div>
              <div>
                <div className="text-base font-bold text-white">{user.full_name}</div>
                <div className="text-xs text-slate-400">{user.email}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {user.mobile_number ? `${user.mobile_number} • ` : ''}
                  {user.gender || 'Gender not set'}
                  {user.date_of_birth ? ` • DOB: ${user.date_of_birth}` : ''}
                </div>
                <div className="text-[10px] text-slate-500">
                  Member since {new Date(user.created_at).toLocaleDateString()}
                </div>
                {pendingAvatarPreview ? (
                  <div className="flex items-center gap-2 mt-2">
                    <button type="button" onClick={handleConfirmAvatarUpload} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">
                      Save Photo
                    </button>
                    <button type="button" onClick={handleCancelAvatarPreview} className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px]">
                      Cancel
                    </button>
                  </div>
                ) : user.avatar_url ? (
                  <button type="button" onClick={handleRemoveAvatar} className="mt-1.5 text-[11px] text-red-400 hover:underline">
                    Remove Photo
                  </button>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => { setAccountEditOpen(!accountEditOpen); setPwdEditOpen(false); }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
              >
                Edit Account
              </button>
              <button
                type="button"
                onClick={() => { setPwdEditOpen(!pwdEditOpen); setAccountEditOpen(false); }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Change Password</span>
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-semibold"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </div>

          {accountErr && (
            <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs">{accountErr}</div>
          )}
          {accountMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs">{accountMsg}</div>
          )}

          {accountEditOpen && (
            <form onSubmit={handleAccountSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-800">
              <input
                type="text"
                required
                value={acctName}
                onChange={(e) => setAcctName(e.target.value)}
                placeholder="Full Name"
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="tel"
                value={acctMobile}
                onChange={(e) => setAcctMobile(e.target.value)}
                placeholder="Mobile Number"
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="date"
                value={acctDob}
                onChange={(e) => setAcctDob(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <select
                value={acctGender}
                onChange={(e) => setAcctGender(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="">Prefer not to say</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setAccountEditOpen(false)} className="px-3 py-1.5 rounded-xl text-xs text-slate-400">Cancel</button>
                <button type="submit" className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save Account</button>
              </div>
            </form>
          )}

          {pwdEditOpen && (
            <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-800">
              <input
                type="password"
                required
                value={curPwd}
                onChange={(e) => setCurPwd(e.target.value)}
                placeholder="Current Password"
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="password"
                required
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="New Strong Password"
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="password"
                required
                value={confPwd}
                onChange={(e) => setConfPwd(e.target.value)}
                placeholder="Confirm New Password"
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <button type="button" onClick={() => setPwdEditOpen(false)} className="px-3 py-1.5 rounded-xl text-xs text-slate-400">Cancel</button>
                <button type="submit" className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">Update Password</button>
              </div>
            </form>
          )}

          {triageHistory.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <History className="w-3.5 h-3.5 text-cyan-400" />
                <span>Your Private Symptom Triage History ({triageHistory.length})</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {triageHistory.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                    <span className="text-slate-200 font-medium truncate pr-2">{item.primary_symptom}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-emerald-300">
                        {item.triage_category}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {reportHistory.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <FileText className="w-3.5 h-3.5 text-purple-400" />
                <span>Your Medical Report History ({reportHistory.length})</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {reportHistory.map((rep) => (
                  <div key={rep.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                    <div className="truncate pr-2">
                      <span className="text-slate-200 font-medium">{rep.report_type}</span>
                      <span className="text-[11px] text-slate-500 ml-2">({rep.filename})</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-purple-300">
                        {rep.test_count} tests
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(rep.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {savedPlaces.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
                <span>Saved Hospitals & Doctors ({savedPlaces.length})</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {savedPlaces.map((pl) => (
                  <div key={pl.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                    <div className="truncate pr-2">
                      <div className="text-slate-200 font-medium truncate">{pl.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">{pl.address}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.removeSavedPlace(pl.id).catch(() => {});
                        setSavedPlaces((prev) => prev.filter((x) => x.id !== pl.id));
                      }}
                      className="text-[11px] text-red-400 hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Memory & Consent Controls */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-cyan-400" />
            <div>
              <div className="text-sm font-bold text-white">Health Memory & Consent</div>
              <div className="text-xs text-slate-400">Allow infiHeal AI to consider your allergies and medications during triage</div>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={profile.memory_enabled}
              onChange={(e) => setProfile(prev => ({ ...prev, memory_enabled: e.target.checked }))}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
          </label>
        </div>
      </div>

      {/* Basic Demographics */}
      <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">Basic Demographics</h2>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400">Display Name / Pseudonym</label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile(prev => ({ ...prev, name: e.target.value }))}
              className="w-full bg-slate-950 rounded-xl border border-slate-800 p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400">Age</label>
            <input
              type="number"
              value={profile.age || ''}
              onChange={(e) => setProfile(prev => ({ ...prev, age: parseInt(e.target.value) || null }))}
              className="w-full bg-slate-950 rounded-xl border border-slate-800 p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400">Biological Sex</label>
            <select
              value={profile.biological_sex}
              onChange={(e) => setProfile(prev => ({ ...prev, biological_sex: e.target.value }))}
              className="w-full bg-slate-950 rounded-xl border border-slate-800 p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other / Non-binary</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>
        </div>
      </div>

      {/* Known Drug Allergies */}
      <div className="p-6 rounded-3xl bg-slate-900/80 border border-red-500/20 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold text-red-300 uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span>Documented Drug & Food Allergies</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {profile.allergies.map((a, i) => (
            <span key={i} className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-200 font-semibold">
              <span>{a}</span>
              <button onClick={() => removeAllergy(a)} className="hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={newAllergy}
            onChange={(e) => setNewAllergy(e.target.value)}
            placeholder="Add allergy (e.g. Penicillin, Sulfa drugs, Peanuts)..."
            className="flex-1 bg-slate-950 rounded-xl border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500"
          />
          <button
            onClick={addAllergy}
            className="px-4 py-2 rounded-xl bg-red-600/80 hover:bg-red-500 text-white text-xs font-semibold"
          >
            Add Allergy
          </button>
        </div>
      </div>

      {/* Current Medications & Chronic Conditions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Active Meds */}
        <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="text-sm font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
            <Heart className="w-4 h-4 text-amber-400" />
            <span>Current Active Medications</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {profile.medications.map((m, i) => (
              <span key={i} className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200">
                <span>{m}</span>
                <button onClick={() => removeMed(m)} className="hover:text-white">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newMed}
              onChange={(e) => setNewMed(e.target.value)}
              placeholder="Add medication & dose..."
              className="flex-1 bg-slate-950 rounded-xl border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
            />
            <button onClick={addMed} className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold">
              Add
            </button>
          </div>
        </div>

        {/* Chronic Conditions */}
        <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="text-sm font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span>Diagnosed Chronic Conditions</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {profile.chronic_conditions.map((c, i) => (
              <span key={i} className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-xs text-cyan-200">
                <span>{c}</span>
                <button onClick={() => removeCondition(c)} className="hover:text-white">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newCondition}
              onChange={(e) => setNewCondition(e.target.value)}
              placeholder="Add condition (e.g. Hypertension, Asthma)..."
              className="flex-1 bg-slate-950 rounded-xl border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            />
            <button onClick={addCondition} className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold">
              Add
            </button>
          </div>
        </div>

      </div>

      {/* Data Erasure & Privacy */}
      <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
        <div>
          <div className="text-xs font-bold text-white">Privacy & Right to Erasure</div>
          <div className="text-[11px] text-slate-400">Permanently purge all patient history and clinical memory with zero retention</div>
        </div>
        <button
          onClick={handleWipe}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-semibold transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          <span>Purge All Health Data</span>
        </button>
      </div>

      {/* Clinical Disclaimer */}
      <MedicalDisclaimer />

    </div>
  );
};
