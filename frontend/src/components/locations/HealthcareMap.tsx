import React, { useState, useEffect } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  InfoWindow,
  Pin
} from '@vis.gl/react-google-maps';
import {
  MapPin,
  Navigation,
  ExternalLink,
  Plus,
  Minus,
  Layers,
  Ambulance,
  Building2,
  Stethoscope,
  Info
} from 'lucide-react';
import { HealthcarePlace, MapConfig } from '../../lib/api';

interface HealthcareMapProps {
  places: HealthcarePlace[];
  selectedPlace: HealthcarePlace | null;
  userLocation: { lat: number; lng: number; address: string };
  mapConfig: MapConfig | null;
  onSelectPlace: (place: HealthcarePlace) => void;
  onGetDirections: (place: HealthcarePlace) => void;
}

export const HealthcareMap: React.FC<HealthcareMapProps> = ({
  places,
  selectedPlace,
  userLocation,
  mapConfig,
  onSelectPlace,
  onGetDirections
}) => {
  const [activeMarkerPlace, setActiveMarkerPlace] = useState<HealthcarePlace | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(13);

  useEffect(() => {
    if (selectedPlace) {
      setActiveMarkerPlace(selectedPlace);
    }
  }, [selectedPlace]);

  const clientKey = mapConfig?.client_api_key || "";
  const mapId = mapConfig?.map_id || "DEMO_MAP_ID";

  // If client API key is provided, render official Google Maps via @vis.gl/react-google-maps
  if (clientKey) {
    return (
      <div className="relative w-full h-full min-h-[400px] rounded-3xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950">
        <APIProvider apiKey={clientKey}>
          <Map
            mapId={mapId}
            defaultCenter={{ lat: userLocation.lat, lng: userLocation.lng }}
            defaultZoom={zoomLevel}
            center={{
              lat: selectedPlace ? selectedPlace.latitude : userLocation.lat,
              lng: selectedPlace ? selectedPlace.longitude : userLocation.lng
            }}
            gestureHandling="greedy"
            disableDefaultUI={false}
            internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
            className="w-full h-full"
          >
            {/* User GPS Location Marker */}
            <AdvancedMarker
              position={{ lat: userLocation.lat, lng: userLocation.lng }}
              title="Your Location"
            >
              <div className="relative flex items-center justify-center">
                <span className="animate-ping absolute inline-flex h-6 w-6 rounded-full bg-cyan-400 opacity-75"></span>
                <div className="relative h-4 w-4 rounded-full bg-cyan-500 border-2 border-white shadow-md"></div>
              </div>
            </AdvancedMarker>

            {/* Healthcare Facility Markers */}
            {places.map((place) => {
              const isSelected = selectedPlace?.id === place.id;
              const isDoctor = place.type === 'doctor';
              const isHospital = place.type === 'hospital';
              const isEmergency = place.emergency_verified;

              let pinColor = '#0d9488'; // teal for clinic
              if (isHospital) pinColor = isEmergency ? '#e11d48' : '#059669';
              if (isDoctor) pinColor = '#0284c7';

              return (
                <AdvancedMarker
                  key={place.id}
                  position={{ lat: place.latitude, lng: place.longitude }}
                  title={place.name}
                  onClick={() => {
                    setActiveMarkerPlace(place);
                    onSelectPlace(place);
                  }}
                >
                  <Pin
                    background={pinColor}
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                    scale={isSelected ? 1.3 : 1.0}
                  />
                </AdvancedMarker>
              );
            })}

            {/* Info Window */}
            {activeMarkerPlace && (
              <InfoWindow
                position={{ lat: activeMarkerPlace.latitude, lng: activeMarkerPlace.longitude }}
                onCloseClick={() => setActiveMarkerPlace(null)}
              >
                <div className="p-1 max-w-xs text-slate-900">
                  <div className="font-bold text-xs mb-0.5">{activeMarkerPlace.name}</div>
                  <div className="text-[10px] text-slate-600 mb-1">{activeMarkerPlace.specialty} • {activeMarkerPlace.distance_text}</div>
                  <button
                    onClick={() => onGetDirections(activeMarkerPlace)}
                    className="w-full mt-1 px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold"
                  >
                    Directions
                  </button>
                </div>
              </InfoWindow>
            )}
          </Map>
        </APIProvider>
      </div>
    );
  }

  // ── High-Quality Interactive Radar Map Fallback ────────────────────────────
  // When Google Maps client key is pending, renders an interactive coordinate canvas
  return (
    <div className="relative w-full h-full min-h-[420px] rounded-3xl overflow-hidden border border-slate-800 shadow-2xl bg-gradient-to-b from-slate-900 to-slate-950 flex flex-col justify-between p-4">
      
      {/* Top Map Control Bar */}
      <div className="flex items-center justify-between z-10">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 backdrop-blur-md shadow-md">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-white">
            Interactive Healthcare Map
          </span>
          <span className="text-[10px] text-slate-400">({places.length} facilities)</span>
        </div>

        {/* Google Maps External Launch */}
        <a
          href={`https://www.google.com/maps/search/hospitals+and+doctors/@${userLocation.lat},${userLocation.lng},13z`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors shadow-sm"
        >
          <span>Open Full Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5 text-cyan-400" />
        </a>
      </div>

      {/* Center Dynamic Radar & Pins Display */}
      <div className="relative flex-1 flex items-center justify-center my-4 overflow-hidden rounded-2xl bg-slate-950/60 border border-slate-800/80">
        
        {/* Radar Rings Background */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
          <div className="w-96 h-96 rounded-full border border-emerald-500/40 animate-pulse" />
          <div className="absolute w-72 h-72 rounded-full border border-teal-500/30" />
          <div className="absolute w-48 h-48 rounded-full border border-cyan-500/30" />
          <div className="absolute w-24 h-24 rounded-full border border-slate-600/40" />
          <div className="absolute w-full h-px bg-slate-800" />
          <div className="absolute h-full w-px bg-slate-800" />
        </div>

        {/* Center: User Location Pin */}
        <div className="absolute z-20 flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            <span className="animate-ping absolute inline-flex h-8 w-8 rounded-full bg-cyan-400 opacity-60"></span>
            <div className="relative p-2 rounded-full bg-cyan-500 text-white shadow-xl shadow-cyan-500/40 border-2 border-white">
              <Navigation className="w-3.5 h-3.5" />
            </div>
          </div>
          <span className="mt-1 px-2 py-0.5 rounded-md bg-slate-900/90 border border-cyan-500/40 text-[10px] font-bold text-cyan-300 whitespace-nowrap shadow-md">
            You (Center)
          </span>
        </div>

        {/* Surrounding Facility Markers plotted relative to user location */}
        {places.map((place, idx) => {
          const isSelected = selectedPlace?.id === place.id;
          const isEmergency = place.emergency_verified;
          const isDoctor = place.type === 'doctor';
          const isHospital = place.type === 'hospital';

          // Compute relative pixel offsets based on lat/lng delta
          const dLat = (place.latitude - userLocation.lat) * 2800;
          const dLng = (place.longitude - userLocation.lng) * 2800;

          // Clamp to stay inside view area
          const topPercent = Math.min(85, Math.max(15, 50 - dLat));
          const leftPercent = Math.min(85, Math.max(15, 50 + dLng));

          return (
            <button
              key={place.id}
              onClick={() => onSelectPlace(place)}
              style={{ top: `${topPercent}%`, left: `${leftPercent}%` }}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-transform group ${
                isSelected ? 'scale-125 z-30' : 'hover:scale-110'
              }`}
            >
              <div className={`relative flex items-center justify-center p-2 rounded-2xl shadow-xl transition-all ${
                isSelected
                  ? 'bg-emerald-500 text-white ring-4 ring-emerald-500/30'
                  : isEmergency
                  ? 'bg-rose-600 text-white animate-bounce ring-2 ring-rose-500/40'
                  : isHospital
                  ? 'bg-emerald-600 text-white ring-2 ring-emerald-500/30'
                  : isDoctor
                  ? 'bg-cyan-600 text-white ring-2 ring-cyan-500/30'
                  : 'bg-teal-600 text-white ring-2 ring-teal-500/30'
              }`}>
                {isEmergency ? (
                  <Ambulance className="w-4 h-4" />
                ) : isDoctor ? (
                  <Stethoscope className="w-4 h-4" />
                ) : (
                  <Building2 className="w-4 h-4" />
                )}
              </div>

              {/* Tooltip / Label */}
              <div className={`mt-1 px-2 py-0.5 rounded-lg text-[10px] font-bold whitespace-nowrap shadow-lg border transition-all ${
                isSelected
                  ? 'bg-slate-900 text-emerald-300 border-emerald-500'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800 group-hover:text-white'
              }`}>
                {place.name.split(' ')[0]} {place.distance_text ? `(${place.distance_text})` : ''}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Map Status & Legend */}
      <div className="flex items-center justify-between z-10 flex-wrap gap-2 text-xs pt-2 border-t border-slate-800">
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block"></span> Doctor
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span> Hospital
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span> 24/7 Emergency
          </span>
        </div>

        {selectedPlace && (
          <button
            onClick={() => onGetDirections(selectedPlace)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Navigate to {selectedPlace.name.split(' ')[0]}</span>
          </button>
        )}
      </div>

    </div>
  );
};
