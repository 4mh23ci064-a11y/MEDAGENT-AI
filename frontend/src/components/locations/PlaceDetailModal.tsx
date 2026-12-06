import React from 'react';
import {
  X,
  MapPin,
  Phone,
  Globe,
  Calendar,
  Navigation,
  Clock,
  Star,
  ShieldCheck,
  Ambulance,
  Stethoscope,
  Building2,
  ExternalLink,
  AlertCircle
} from 'lucide-react';
import { HealthcarePlace } from '../../lib/api';

interface PlaceDetailModalProps {
  place: HealthcarePlace | null;
  userLat?: number;
  userLng?: number;
  onClose: () => void;
  onGetDirections: (place: HealthcarePlace) => void;
}

export const PlaceDetailModal: React.FC<PlaceDetailModalProps> = ({
  place,
  userLat,
  userLng,
  onClose,
  onGetDirections
}) => {
  if (!place) return null;

  const isDoctor = place.type === 'doctor';
  const isHospital = place.type === 'hospital';

  const googleMapsUrl = (
    userLat && userLng
      ? `https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${place.latitude},${place.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name + ' ' + place.address)}`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-6 sm:p-7 max-h-[90vh] overflow-y-auto">
        
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Badges */}
        <div className="flex items-center gap-2 flex-wrap mb-3 pr-8">
          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
            isDoctor
              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/20'
              : isHospital
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
              : 'bg-teal-500/15 text-teal-300 border border-teal-500/20'
          }`}>
            {isDoctor ? "Doctor / Specialist" : (isHospital ? "Hospital" : "Specialty Clinic")}
          </span>

          {place.specialty && (
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-medium text-slate-200 border border-slate-700">
              {place.specialty}
            </span>
          )}

          {place.emergency_verified && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 text-xs font-bold text-rose-300 border border-rose-500/30">
              <Ambulance className="w-3.5 h-3.5 text-rose-400" />
              Verified 24/7 Emergency & ICU
            </span>
          )}
        </div>

        {/* Title */}
        <h2 className="text-xl sm:text-2xl font-bold text-white mb-2 leading-tight">
          {place.name}
        </h2>

        {/* Doctor Specific Subtitle */}
        {isDoctor && (
          <div className="mb-4 text-sm text-slate-300 space-y-1">
            {place.qualification && (
              <div className="text-xs font-semibold text-emerald-400">{place.qualification}</div>
            )}
            {place.hospital_name && (
              <div className="text-slate-300 font-medium">Affiliated: {place.hospital_name}</div>
            )}
            <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
              {place.experience_years && <span>Experience: {place.experience_years}+ Years</span>}
              {place.consultation_fee && <span>Fee: <strong className="text-emerald-400">{place.consultation_fee}</strong></span>}
            </div>
          </div>
        )}

        {/* Rating & Distance Bar */}
        <div className="flex items-center gap-4 p-3 rounded-2xl bg-slate-800/60 border border-slate-700/60 mb-5 flex-wrap">
          {place.rating > 0 && (
            <div className="flex items-center gap-1.5 text-sm font-bold text-amber-400">
              <Star className="w-4 h-4 fill-amber-400" />
              <span>{place.rating.toFixed(1)} / 5.0</span>
              <span className="text-xs text-slate-400 font-normal">({place.review_count} reviews)</span>
            </div>
          )}

          {place.distance_text && (
            <div className="text-xs font-semibold text-emerald-400">
              📍 {place.distance_text} from your location
            </div>
          )}

          {place.is_open_now !== undefined && (
            <div className={`text-xs font-bold ${place.is_open_now ? 'text-emerald-400' : 'text-slate-400'}`}>
              {place.is_open_now ? "● Open Now" : "○ Closed"}
            </div>
          )}
        </div>

        {/* Key Information Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          
          {/* Address */}
          <div className="p-3.5 rounded-2xl bg-slate-800/40 border border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>Full Address</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{place.address}</p>
          </div>

          {/* Timings */}
          <div className="p-3.5 rounded-2xl bg-slate-800/40 border border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span>Operating Hours</span>
            </div>
            <p className="text-xs text-slate-200">{place.opening_hours || "Information unavailable"}</p>
            {place.appointment_status && (
              <p className="text-[11px] text-emerald-400 mt-1">{place.appointment_status}</p>
            )}
          </div>

          {/* Contact Numbers */}
          <div className="p-3.5 rounded-2xl bg-slate-800/40 border border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
              <Phone className="w-3.5 h-3.5 text-teal-400" />
              <span>Contact Phone</span>
            </div>
            <p className="text-xs font-medium text-slate-200">{place.phone || "Information unavailable"}</p>
            {place.emergency_phone && place.emergency_phone !== "Information unavailable" && (
              <p className="text-[11px] text-rose-400 font-bold mt-1">🚨 Emergency: {place.emergency_phone}</p>
            )}
          </div>

          {/* Facility / Clinic Type */}
          <div className="p-3.5 rounded-2xl bg-slate-800/40 border border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
              <Building2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Facility Category</span>
            </div>
            <p className="text-xs text-slate-200">{place.hospital_type || "Clinical Care Facility"}</p>
          </div>

        </div>

        {/* Clinical Services / Specialties */}
        {place.services && place.services.length > 0 && (
          <div className="mb-5">
            <div className="text-xs font-semibold text-slate-300 mb-2">Verified Medical Departments & Services:</div>
            <div className="flex flex-wrap gap-1.5">
              {place.services.map((s, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-300 border border-slate-700/80"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Safety & Freshness Banner */}
        <div className="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 text-[11px] text-slate-400 flex items-start gap-2.5 mb-6">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-slate-300">Verified Clinical Data</div>
            <div>Information sourced from verified healthcare directories. Emergency availability and ICU beds require on-site confirmation by the facility.</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => {
              onGetDirections(place);
              onClose();
            }}
            className="flex-1 min-w-[150px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-900/20 transition-all"
          >
            <Navigation className="w-4 h-4" />
            <span>Show Route on Map</span>
          </button>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {place.phone && place.phone !== "Information unavailable" && (
            <a
              href={`tel:${place.phone.replace(/[^0-9+]/g, '')}`}
              className="flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 text-xs font-semibold border border-cyan-500/30 transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span>Call Now</span>
            </a>
          )}

          {place.website && place.website !== "Information unavailable" && (
            <a
              href={place.website}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
            >
              <Globe className="w-4 h-4" />
              <span>Website</span>
            </a>
          )}
        </div>

      </div>
    </div>
  );
};
