import { useState, useEffect, useCallback, useRef } from 'react';
import { api, HealthcarePlace, DirectionsResult, MapConfig } from '../lib/api';

const DEFAULT_BANGALORE = {
  lat: 12.9716,
  lng: 77.5946,
  address: "Bengaluru, Karnataka, India"
};

export function useHealthcareSearch() {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; address: string }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('medagent_user_location');
        if (saved) return JSON.parse(saved);
      } catch (_) {}
    }
    return DEFAULT_BANGALORE;
  });

  const [places, setPlaces] = useState<HealthcarePlace[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [facilityType, setFacilityType] = useState<string>('all');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('');
  const [emergencyOnly, setEmergencyOnly] = useState<boolean>(false);
  const [openNow, setOpenNow] = useState<boolean>(false);
  const [minRating, setMinRating] = useState<number>(0);
  const [govPrivate, setGovPrivate] = useState<string>('all');
  const [radiusKm, setRadiusKm] = useState<number>(25);
  const [sortBy, setSortBy] = useState<string>('nearest');
  const [limitCount, setLimitCount] = useState<number>(20);

  // Selected item & Directions
  const [selectedPlace, setSelectedPlace] = useState<HealthcarePlace | null>(null);
  const [activeDirections, setActiveDirections] = useState<DirectionsResult | null>(null);
  const [isLoadingDirections, setIsLoadingDirections] = useState<boolean>(false);

  // Map configuration
  const [mapConfig, setMapConfig] = useState<MapConfig | null>(null);

  // Fetch map config once
  useEffect(() => {
    api.getMapConfig()
      .then(cfg => setMapConfig(cfg))
      .catch(e => console.warn('Could not load map config:', e));
  }, []);

  // Persist user location if changed
  const updateUserLocation = useCallback((loc: { lat: number; lng: number; address: string }) => {
    setUserLocation(loc);
    try {
      localStorage.setItem('medagent_user_location', JSON.stringify(loc));
    } catch (_) {}
  }, []);

  // Request browser GPS location
  const requestGPSLocation = useCallback((): Promise<{ lat: number; lng: number; address: string }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation not supported by browser."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          try {
            const geo = await api.geocodeLocation(`${lat},${lng}`);
            const loc = {
              lat,
              lng,
              address: geo.formatted_address || "Current Location"
            };
            updateUserLocation(loc);
            resolve(loc);
          } catch (_) {
            const loc = { lat, lng, address: "Current Location" };
            updateUserLocation(loc);
            resolve(loc);
          }
        },
        (err) => {
          reject(err);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
      );
    });
  }, [updateUserLocation]);

  // Set manual locality / pincode
  const setManualLocation = useCallback(async (query: string) => {
    try {
      setIsLoading(true);
      const geo = await api.geocodeLocation(query);
      const loc = {
        lat: geo.lat,
        lng: geo.lng,
        address: geo.formatted_address
      };
      updateUserLocation(loc);
      return loc;
    } finally {
      setIsLoading(false);
    }
  }, [updateUserLocation]);

  // Execute Search
  const executeSearch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.searchHealthcarePlaces({
        q: searchQuery,
        type: facilityType,
        specialty: selectedSpecialty || undefined,
        emergency_only: emergencyOnly,
        open_now: openNow,
        min_rating: minRating,
        gov_private: govPrivate,
        radius_km: radiusKm,
        sort_by: sortBy,
        lat: userLocation.lat,
        lng: userLocation.lng,
        limit: limitCount
      });
      setPlaces(data.places || []);
      setTotalCount(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Failed to search healthcare locations');
      setPlaces([]);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, facilityType, selectedSpecialty, emergencyOnly, openNow, minRating, govPrivate, radiusKm, sortBy, limitCount, userLocation]);

  // Trigger search when key filter criteria change
  useEffect(() => {
    executeSearch();
  }, [executeSearch]);

  // Fetch directions to a place
  const fetchDirectionsToPlace = useCallback(async (place: HealthcarePlace, mode: string = 'DRIVE') => {
    setIsLoadingDirections(true);
    try {
      const dirs = await api.getDirections(
        userLocation.lat,
        userLocation.lng,
        place.latitude,
        place.longitude,
        mode
      );
      setActiveDirections(dirs);
      setSelectedPlace(place);
    } catch (e: any) {
      console.warn("Directions calculation error:", e);
      // Fallback local object
      const dist = api.getDirections(userLocation.lat, userLocation.lng, place.latitude, place.longitude, mode);
    } finally {
      setIsLoadingDirections(false);
    }
  }, [userLocation]);

  return {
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
    loadMore: () => setLimitCount((prev) => prev + 20),
    sortBy,
    setSortBy,
    selectedPlace,
    setSelectedPlace,
    activeDirections,
    setActiveDirections,
    isLoadingDirections,
    fetchDirectionsToPlace,
    mapConfig,
    executeSearch
  };
}
