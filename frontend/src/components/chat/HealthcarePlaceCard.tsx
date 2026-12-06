import React from 'react';
import {
  MapPin,
  Star,
  Navigation,
  Phone,
  Calendar,
  Ambulance,
  Stethoscope,
  Building2,
  ExternalLink
} from 'lucide-react';
import { HealthcarePlace } from '../../lib/api';

interface HealthcarePlaceCardProps {
  place: HealthcarePlace;
}

export const HealthcarePlaceCard: React.FC<HealthcarePlaceCardProps> = ({ place }) => {
  const isDoctor = place.type === 'doctor';
  const isHospital = place.type === 'hospital';

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`;

  return (
    <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-all text-left max-w-md shadow-md">
      
      {/* Top badges */}
      <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
          isDoctor
            ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
            : isHospital
            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
            : 'bg-teal-500/15 text-teal-300 border border-teal-500/30'
        }`}>
          {isDoctor ? <Stethoscope className="w-3 h-3" /> : <Building2 className="w-3 h-3" />}
          {isDoctor ? 'Doctor' : (isHospital ? 'Hospital' : 'Clinic')}
        </span>

        {place.emergency_verified && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
            <Ambulance className="w-3 h-3 text-rose-400" />
            24/7 Emergency
          </span>
        )}

        {place.rating > 0 && (
          <div className="flex items-center gap-1 text-[11px] font-bold text-amber-400">
            <Star className="w-3 h-3 fill-amber-400" />
            <span>{place.rating.toFixed(1)}</span>
          </div>
        )}
      </div>

      {/* Name */}
      <div className="font-bold text-xs text-white mb-0.5 line-clamp-1">{place.name}</div>

      {/* Specialty & Affiliation */}
      <div className="text-[11px] text-slate-300 mb-1">
        {place.specialty && <span className="font-medium text-emerald-400">{place.specialty}</span>}
        {place.qualification && <span className="text-slate-400 text-[10px] ml-1">({place.qualification})</span>}
        {place.hospital_name && <div className="text-slate-400 text-[10px] truncate">{place.hospital_name}</div>}
      </div>

      {/* Address & Distance */}
      <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-2">
        <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
        <span className="truncate">{place.address.split(',')[0]}</span>
        {place.distance_text && (
          <strong className="text-emerald-400 font-semibold shrink-0">• {place.distance_text}</strong>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-800">
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition-colors"
        >
          <Navigation className="w-3 h-3" />
          <span>Directions</span>
        </a>

        {place.phone && place.phone !== "Information unavailable" && (
          <a
            href={`tel:${place.phone.replace(/[^0-9+]/g, '')}`}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-[11px] transition-colors"
            title="Call facility"
          >
            <Phone className="w-3 h-3 text-cyan-400" />
            <span>Call</span>
          </a>
        )}

        {place.booking_url && (
          <a
            href={place.booking_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-[11px] transition-colors"
            title="Book appointment"
          >
            <Calendar className="w-3 h-3" />
            <span>Book</span>
          </a>
        )}
      </div>

    </div>
  );
};
