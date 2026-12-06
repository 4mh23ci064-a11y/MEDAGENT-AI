import React from 'react';
import {
  MapPin,
  Star,
  Clock,
  Phone,
  Globe,
  Calendar,
  Navigation,
  ShieldCheck,
  AlertTriangle,
  Stethoscope,
  Building2,
  Ambulance,
  ExternalLink,
  ChevronRight,
  Bookmark
} from 'lucide-react';
import { HealthcarePlace } from '../../lib/api';

interface HealthcareCardProps {
  place: HealthcarePlace;
  isSelected?: boolean;
  isSaved?: boolean;
  onToggleSave?: (place: HealthcarePlace) => void;
  onSelect: (place: HealthcarePlace) => void;
  onGetDirections: (place: HealthcarePlace) => void;
  onViewDetails: (place: HealthcarePlace) => void;
}

export const HealthcareCard: React.FC<HealthcareCardProps> = ({
  place,
  isSelected,
  isSaved,
  onToggleSave,
  onSelect,
  onGetDirections,
  onViewDetails
}) => {
  const isDoctor = place.type === 'doctor';
  const isHospital = place.type === 'hospital';
  const isDiagnostic = place.type === 'diagnostic';
  const isPharmacy = place.type === 'pharmacy';

  const getTypeIcon = () => {
    if (isDoctor) return <Stethoscope className="w-4 h-4 text-cyan-400" />;
    if (isHospital) return <Building2 className="w-4 h-4 text-emerald-400" />;
    if (isDiagnostic) return <ShieldCheck className="w-4 h-4 text-purple-400" />;
    if (isPharmacy) return <Building2 className="w-4 h-4 text-amber-400" />;
    return <Building2 className="w-4 h-4 text-teal-400" />;
  };

  const getTypeBadge = () => {
    if (isDoctor) return "Doctor";
    if (isHospital) return "Hospital";
    if (isDiagnostic) return "Diagnostic Centre";
    if (isPharmacy) return "Pharmacy";
    return "Specialty Clinic";
  };

  return (
    <div
      onClick={() => onSelect(place)}
      className={`relative p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer bg-slate-900/80 backdrop-blur-md hover:shadow-lg ${
        isSelected
          ? 'border-emerald-500 bg-slate-900 ring-2 ring-emerald-500/20 shadow-emerald-950/40'
          : 'border-slate-800 hover:border-slate-700'
      }`}
    >
      {/* Top Bar: Type, Specialty, and Rating */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
            isDoctor
              ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/20'
              : isHospital
              ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
              : 'bg-teal-500/10 text-teal-300 border border-teal-500/20'
          }`}>
            {getTypeIcon()}
            {getTypeBadge()}
          </span>

          {place.specialty && (
            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[11px] font-medium text-slate-300 border border-slate-700/60">
              {place.specialty}
            </span>
          )}

          {/* Emergency Tag: ONLY when verified! */}
          {place.emergency_verified && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-[10px] font-bold text-rose-300 border border-rose-500/30">
              <Ambulance className="w-3 h-3 text-rose-400" />
              24/7 Emergency Verified
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(place.rating ?? 0) > 0 && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20 text-xs font-bold">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{Number(place.rating).toFixed(1)}</span>
              {(place.review_count ?? 0) > 0 && (
                <span className="text-[10px] text-slate-400">({place.review_count})</span>
              )}
            </div>
          )}
          {onToggleSave && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onToggleSave(place); }}
              title={isSaved ? 'Remove from saved' : 'Save to profile'}
              className={`p-1.5 rounded-lg border transition-colors ${
                isSaved
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-emerald-400' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Verified Photograph (only when available from provider) */}
      {place.photo_url && (
        <div className="mb-2.5 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 h-28">
          <img
            src={place.photo_url}
            alt={place.name}
            loading="lazy"
            onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = 'none'; }}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Place / Doctor Name */}
      <h4 className="text-base font-bold text-white mb-1 leading-snug">
        {place.name}
      </h4>

      {/* Doctor Qualifications & Affiliation */}
      {isDoctor && (
        <div className="text-xs text-slate-300 mb-2 space-y-0.5">
          {place.qualification && (
            <div className="text-[11px] font-medium text-slate-400">{place.qualification}</div>
          )}
          {place.hospital_name && (
            <div className="text-slate-300 font-medium">{place.hospital_name}</div>
          )}
          <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-0.5">
            {place.experience_years && (
              <span>{place.experience_years}+ yrs experience</span>
            )}
            {place.consultation_fee && (
              <span className="text-emerald-400 font-semibold">Fee: {place.consultation_fee}</span>
            )}
          </div>
        </div>
      )}

      {/* Address & Distance */}
      <div className="flex items-start gap-1.5 text-xs text-slate-400 mb-2.5">
        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
        <span className="line-clamp-2">
          {place.address}
          {place.distance_text && (
            <strong className="text-emerald-400 font-semibold ml-1.5">• {place.distance_text}</strong>
          )}
        </span>
      </div>

      {/* Timings / Availability Status */}
      <div className="flex items-center gap-3 text-[11px] text-slate-400 mb-4 flex-wrap">
        {place.opening_hours && (
          <div className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>{place.opening_hours}</span>
          </div>
        )}

        {place.is_open_now !== undefined && (
          <span className={`font-semibold ${place.is_open_now ? 'text-emerald-400' : 'text-slate-400'}`}>
            {place.is_open_now ? "● Open Now" : "○ Closed"}
          </span>
        )}

        {place.verified_timestamp && (
          <span className="text-[10px] text-slate-400">
            Updated: {place.verified_timestamp.slice(0, 10)}
          </span>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-800/80">
        
        {/* Get Directions */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onGetDirections(place);
          }}
          className="flex-1 min-w-[120px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-colors"
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>Get Directions</span>
        </button>

        {/* Call (if phone available) */}
        {place.phone && place.phone !== "Information unavailable" && (
          <a
            href={`tel:${place.phone.replace(/[^0-9+]/g, '')}`}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
            title={`Call ${place.phone}`}
          >
            <Phone className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Call</span>
          </a>
        )}

        {/* Book Appointment (if booking link available) */}
        {place.booking_url && (
          <a
            href={place.booking_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 text-xs font-medium border border-cyan-500/30 transition-colors"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Book</span>
          </a>
        )}

        {/* View Full Details */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails(place);
          }}
          className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-colors"
          title="View full facility details"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

    </div>
  );
};
