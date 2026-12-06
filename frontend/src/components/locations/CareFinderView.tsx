import React, { useState } from 'react';
import {
  Search,
  MapPin,
  Filter,
  Navigation,
  Star,
  Clock,
  Ambulance,
  Building2,
  Stethoscope,
  Compass,
  ArrowUpDown,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown
} from 'lucide-react';
import { useHealthcareSearch } from '../../hooks/useHealthcareSearch';
import { HealthcareCard } from './HealthcareCard';
import { HealthcareMap } from './HealthcareMap';
import { PlaceDetailModal } from './PlaceDetailModal';
import { LocationPermissionModal } from './LocationPermissionModal';
import { HealthcarePlace } from '../../lib/api';

export const CareFinderView: React.FC = () => {
  const {
    userLocation,
    updateUserLocation,
    requestGPSLocation,
    setManualLocation,
    places,
    totalCount,
    isLoading,
    error,
    searchQuery,
    setSearchQuery,
    facilityType,
    setFacilityType,
    selectedSpecialty,
    setSelectedSpecialty,
    emergencyOnly,
    setEmergencyOnly,
    openNow,
    setOpenNow,
    minRating,
    setMinRating,
    govPrivate,
    setGovPrivate,
    radiusKm,
    setRadiusKm,
    loadMore,
    sortBy,
    setSortBy,
    selectedPlace,
    setSelectedPlace,
    activeDirections,
    fetchDirectionsToPlace,
    mapConfig
  } = useHealthcareSearch();

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [detailModalPlace, setDetailModalPlace] = useState<HealthcarePlace | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [isGpsLoading, setIsGpsLoading] = useState(false);
  const [pincodeInput, setPincodeInput] = useState('');
  const [locationSuccessMsg, setLocationSuccessMsg] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  React.useEffect(() => {
    import('../../lib/api').then(({ api }) => {
      api.getSavedPlaces()
        .then((res) => setSavedIds(new Set((res.places || []).map((p) => p.id))))
        .catch(() => {});
    });
  }, []);

  const handleToggleSavePlace = async (place: HealthcarePlace) => {
    const { api } = await import('../../lib/api');
    const next = new Set(savedIds);
    if (next.has(place.id)) {
      await api.removeSavedPlace(place.id).catch(() => {});
      next.delete(place.id);
    } else {
      await api.savePlace(place).catch(() => {});
      next.add(place.id);
    }
    setSavedIds(next);
  };

  const specialties = [
    "General Physician",
    "Cardiology",
    "Neurology",
    "Dermatology",
    "Orthopedics",
    "Pediatrics",
    "Gynecology",
    "Psychiatry",
    "ENT",
    "Ophthalmology",
    "Gastroenterology",
    "Nephrology",
    "Pulmonology",
    "Endocrinology",
    "Oncology",
    "Dentistry",
    "Urology",
    "Physiotherapy"
  ];

  const handleGetDirections = (place: HealthcarePlace) => {
    fetchDirectionsToPlace(place);
    const url = `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${place.latitude},${place.longitude}`;
    window.open(url, '_blank');
  };

  const handleDirectGPS = async () => {
    setIsGpsLoading(true);
    setLocationSuccessMsg(null);
    try {
      const loc = await requestGPSLocation();
      setLocationSuccessMsg(`📍 GPS active: ${loc.address.split(',')[0]}`);
      setTimeout(() => setLocationSuccessMsg(null), 4000);
    } catch (e) {
      setLocationModalOpen(true);
    } finally {
      setIsGpsLoading(false);
    }
  };

  const handleApplyPincode = async (pinOrCity?: string) => {
    const val = (pinOrCity || pincodeInput).trim();
    if (!val) return;
    try {
      const loc = await setManualLocation(val);
      if (loc) {
        setLocationSuccessMsg(`📍 Location updated: ${loc.address.split(',')[0]}`);
        setPincodeInput('');
        setTimeout(() => setLocationSuccessMsg(null), 4000);
      }
    } catch (e) {
      setLocationModalOpen(true);
    }
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    const trimmed = val.trim();
    if (/^\d{6}$/.test(trimmed)) {
      handleApplyPincode(trimmed);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const trimmed = searchQuery.trim();
      if (/^\d{6}$/.test(trimmed)) {
        e.preventDefault();
        handleApplyPincode(trimmed);
      }
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] max-w-7xl mx-auto w-full p-2 sm:p-4">
      
      {/* ── Top Header Toolbar ────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 p-4 rounded-3xl bg-slate-900/80 border border-slate-800/80 backdrop-blur-md mb-4 shrink-0 shadow-lg">
        
        {/* Row 1: Search Bar & Location Selector */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap sm:flex-nowrap">
          
          {/* Main Keyword Search Input */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search facilities, doctors, specialty (e.g. Apollo, Cardiologist)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition-colors shadow-inner"
            />
          </div>

          {/* Quick PIN / City Input Bar */}
          <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700/80 rounded-2xl px-2.5 py-1">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <input
              type="text"
              value={pincodeInput}
              onChange={(e) => setPincodeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyPincode();
                }
              }}
              placeholder="PIN or City (577201, 560085)..."
              className="w-28 sm:w-36 bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
            />
            <button
              onClick={() => handleApplyPincode()}
              className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-[11px] font-bold text-white transition-colors"
            >
              Set PIN
            </button>
          </div>

          {/* Direct Live GPS Button */}
          <button
            onClick={handleDirectGPS}
            disabled={isGpsLoading}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-xs font-semibold text-emerald-300 transition-all shrink-0 disabled:opacity-50"
            title="Detect current GPS location"
          >
            <Navigation className={`w-3.5 h-3.5 text-emerald-400 ${isGpsLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isGpsLoading ? "Detecting..." : "Live GPS"}</span>
          </button>

          {/* Location Badge Button */}
          <button
            onClick={() => setLocationModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-xs text-slate-200 transition-all shrink-0 max-w-[240px]"
            title="Change search location"
          >
            <span className="truncate font-medium">{userLocation.address.split(',')[0]}</span>
            <span className="text-[10px] text-emerald-400 font-bold ml-1 uppercase">Change</span>
          </button>

          {/* Mobile Tab Switcher */}
          <div className="flex sm:hidden p-1 rounded-xl bg-slate-800 border border-slate-700 shrink-0">
            <button
              onClick={() => setMobileView('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mobileView === 'list' ? 'bg-emerald-600 text-white' : 'text-slate-400'
              }`}
            >
              List
            </button>
            <button
              onClick={() => setMobileView('map')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mobileView === 'map' ? 'bg-emerald-600 text-white' : 'text-slate-400'
              }`}
            >
              Map
            </button>
          </div>

        </div>

        {locationSuccessMsg && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs animate-in fade-in">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="font-medium">{locationSuccessMsg}</span>
          </div>
        )}

        {/* Row 2: Facility Types & Filter Chips */}
        <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-slate-800/80">
          
          {/* Facility Type Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950/60 border border-slate-800 shrink-0 overflow-x-auto">
            {[
              { id: 'all', label: 'All Care' },
              { id: 'doctor', label: 'Doctors & Specialists' },
              { id: 'clinic', label: 'Specialty Clinics' },
              { id: 'hospital', label: 'Hospitals & Trauma' },
              { id: 'diagnostic', label: 'Diagnostic Centres' },
              { id: 'pharmacy', label: 'Pharmacies' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFacilityType(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                  facilityType === tab.id
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            
            {/* Specialty Dropdown */}
            <div className="relative">
              <select
                value={selectedSpecialty}
                onChange={(e) => setSelectedSpecialty(e.target.value)}
                className="appearance-none pl-3 pr-8 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-medium cursor-pointer focus:outline-none"
              >
                <option value="">All Specialties</option>
                {specialties.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
            </div>

            {/* Open Now Filter */}
            <button
              onClick={() => setOpenNow(!openNow)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                openNow
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              ● Open Now
            </button>

            {/* 24/7 Emergency Filter */}
            <button
              onClick={() => setEmergencyOnly(!emergencyOnly)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                emergencyOnly
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-sm shadow-rose-950'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              <Ambulance className="w-3.5 h-3.5 text-rose-400" />
              <span>24/7 Emergency</span>
            </button>

            {/* 4.5+ Rating Filter */}
            <button
              onClick={() => setMinRating(minRating === 4.5 ? 0 : 4.5)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                minRating > 0
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span>4.5+ Rating</span>
            </button>

            {/* Gov / Private Filter */}
            <select
              value={govPrivate}
              onChange={(e) => setGovPrivate(e.target.value)}
              className="pl-2.5 pr-6 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-medium cursor-pointer focus:outline-none"
              title="Filter Government or Private"
            >
              <option value="all">Gov & Private</option>
              <option value="government">Government</option>
              <option value="private">Private</option>
            </select>

            {/* Radius Filter */}
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="pl-2.5 pr-6 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-medium cursor-pointer focus:outline-none"
              title="Search radius"
            >
              <option value={10}>Within 10 km</option>
              <option value={25}>Within 25 km</option>
              <option value={50}>Within 50 km</option>
            </select>

            {/* Sort Toggle */}
            <button
              onClick={() => setSortBy(sortBy === 'nearest' ? 'rating' : 'nearest')}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300 transition-colors"
              title="Toggle sorting between nearest and highest rating"
            >
              <ArrowUpDown className="w-3 h-3 text-cyan-400" />
              <span>{sortBy === 'nearest' ? 'Nearest First' : 'Highest Rated'}</span>
            </button>

          </div>

        </div>

        {emergencyOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
            <span>
              <strong>Emergency Care:</strong> For life-threatening symptoms, call <strong>112</strong> or <strong>108</strong> (India) immediately. Bed availability is not pre-verified.
            </span>
            <a href="tel:112" className="px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] shrink-0">
              Call 112
            </a>
          </div>
        )}

      </div>

      {/* ── Main Split View ───────────────────────────────────────────────── */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
        
        {/* Left List Panel */}
        <div className={`lg:col-span-6 xl:col-span-5 flex flex-col overflow-hidden h-full ${
          mobileView === 'map' ? 'hidden lg:flex' : 'flex'
        }`}>
          
          {/* Result Count Header */}
          <div className="flex items-center justify-between px-2 mb-2 shrink-0">
            <div className="text-xs text-slate-400">
              Showing <strong className="text-white">{places.length}</strong> verified healthcare facilities
            </div>
            {isLoading && (
              <span className="text-xs text-emerald-400 animate-pulse font-semibold">
                Searching real-time...
              </span>
            )}
          </div>

          {/* Cards Scrollable List */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {places.map((place) => (
              <HealthcareCard
                key={place.id}
                place={place}
                isSelected={selectedPlace?.id === place.id}
                isSaved={savedIds.has(place.id)}
                onToggleSave={handleToggleSavePlace}
                onSelect={(p) => setSelectedPlace(p)}
                onGetDirections={handleGetDirections}
                onViewDetails={(p) => setDetailModalPlace(p)}
              />
            ))}

            {places.length < totalCount && (
              <div className="pt-2 flex justify-center">
                <button
                  onClick={loadMore}
                  disabled={isLoading}
                  className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-emerald-300 transition-colors"
                >
                  Load More ({places.length} of {totalCount})
                </button>
              </div>
            )}

            {places.length === 0 && !isLoading && (
              <div className="p-8 text-center rounded-3xl bg-slate-900/60 border border-slate-800 text-slate-400">
                <Building2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <h4 className="text-base font-bold text-white mb-1">No healthcare facilities found</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4">
                  Try adjusting your filters, clearing the specialty, or widening your search radius.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setFacilityType('all');
                    setSelectedSpecialty('');
                    setEmergencyOnly(false);
                    setOpenNow(false);
                    setMinRating(0);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                >
                  Reset All Filters
                </button>
              </div>
            )}
          </div>

        </div>

        {/* Right Interactive Map Panel */}
        <div className={`lg:col-span-6 xl:col-span-7 h-full flex flex-col ${
          mobileView === 'list' ? 'hidden lg:flex' : 'flex'
        }`}>
          <HealthcareMap
            places={places}
            selectedPlace={selectedPlace}
            userLocation={userLocation}
            mapConfig={mapConfig}
            onSelectPlace={(p) => setSelectedPlace(p)}
            onGetDirections={handleGetDirections}
          />
        </div>

      </div>

      {/* Location Permission Modal */}
      <LocationPermissionModal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        currentAddress={userLocation.address}
        onRequestGPS={requestGPSLocation}
        onSelectLocality={setManualLocation}
      />

      {/* Place Details Modal */}
      <PlaceDetailModal
        place={detailModalPlace}
        userLat={userLocation.lat}
        userLng={userLocation.lng}
        onClose={() => setDetailModalPlace(null)}
        onGetDirections={handleGetDirections}
      />

    </div>
  );
};
