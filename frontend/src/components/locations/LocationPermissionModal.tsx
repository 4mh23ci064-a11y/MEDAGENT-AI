import React, { useState } from 'react';
import {
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  X,
  Compass,
  AlertCircle
} from 'lucide-react';

interface LocationPermissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAddress: string;
  onRequestGPS: () => Promise<any>;
  onSelectLocality: (query: string) => Promise<any>;
}

export const LocationPermissionModal: React.FC<LocationPermissionModalProps> = ({
  isOpen,
  onClose,
  currentAddress,
  onRequestGPS,
  onSelectLocality
}) => {
  const [manualInput, setManualInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const quickLocalities = [
    { name: "560085 (Banashankari)", query: "560085" },
    { name: "560038 (Indiranagar)", query: "560038" },
    { name: "560034 (Koramangala)", query: "560034" },
    { name: "560066 (Whitefield)", query: "560066" },
    { name: "560102 (HSR Layout)", query: "560102" },
    { name: "560004 (Basavanagudi)", query: "560004" },
    { name: "577201 (Shimoga)", query: "577201" },
    { name: "Jayanagar", query: "Jayanagar, Bangalore" },
    { name: "Malleshwaram", query: "Malleshwaram, Bangalore" },
    { name: "New Delhi (110001)", query: "110001" },
    { name: "Mumbai (400001)", query: "400001" },
    { name: "Hyderabad (500001)", query: "500001" }
  ];

  const handleGPSClick = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      await onRequestGPS();
      onClose();
    } catch (err: any) {
      setErrorMessage("Browser location blocked or timed out. Please allow location in your browser's address bar lock 🔒 icon, or enter any 6-digit PIN code below.");
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      await onSelectLocality(manualInput.trim());
      onClose();
    } catch (err: any) {
      setErrorMessage("Could not geocode the specified location. Please try another city or pincode.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPill = async (query: string) => {
    setLoading(true);
    try {
      await onSelectLocality(query);
      onClose();
    } catch (err) {
      setErrorMessage("Failed to select locality.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-6 overflow-hidden">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Select Your Location</h3>
            <p className="text-xs text-slate-400">Find doctors, specialty clinics, and hospitals near you</p>
          </div>
        </div>

        {/* Current Location Badge */}
        <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-xs text-slate-300 flex items-center justify-between mb-5">
          <div className="flex items-center gap-2 overflow-hidden">
            <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">Current: <strong className="text-white">{currentAddress}</strong></span>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Option 1: Browser GPS */}
        <button
          onClick={handleGPSClick}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-xs shadow-lg shadow-emerald-900/20 transition-all disabled:opacity-50 mb-5"
        >
          <Navigation className="w-4 h-4" />
          <span>{loading ? "Detecting GPS..." : "Use Current GPS Location"}</span>
        </button>

        {/* Divider */}
        <div className="flex items-center gap-3 my-4">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">or search manually</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        {/* Option 2: Search Input */}
        <form onSubmit={handleManualSubmit} className="mb-5">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Enter locality, landmark, or 6-digit pincode..."
              className="w-full pl-10 pr-24 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            <button
              type="submit"
              disabled={loading || !manualInput.trim()}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors disabled:opacity-40"
            >
              Set
            </button>
          </div>
        </form>

        {/* Option 3: Quick Localities (India-First) */}
        <div>
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Popular Bangalore Localities & Cities:</div>
          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
            {quickLocalities.map((loc) => (
              <button
                key={loc.name}
                type="button"
                onClick={() => handleQuickPill(loc.query)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-[11px] text-slate-300 hover:text-white transition-colors"
              >
                {loc.name}
              </button>
            ))}
          </div>
        </div>

        {/* Privacy Note */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Location data is strictly used for real-time proximity calculation and is never persistently tracked.</span>
        </div>

      </div>
    </div>
  );
};
