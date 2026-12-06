import os
from fastapi import APIRouter, Query, HTTPException
from typing import Optional
from ..services.auth_service import auth_service
from ..services.healthcare_search import healthcare_search
from ..services.maps_service import maps_service, DEFAULT_BANGALORE_COORDS, INTERNAL_USAGE_ATTRIBUTION_ID

router = APIRouter()

@router.get("/search")
async def search_healthcare_places(
    q: str = Query(default="", description="Search query or keyword (e.g. cardiologist, hospital)"),
    type: str = Query(default="all", description="Facility type: all, doctor, clinic, hospital, diagnostic, pharmacy"),
    specialty: Optional[str] = Query(default=None, description="Medical specialty filter"),
    lat: Optional[float] = Query(default=None, description="User latitude"),
    lng: Optional[float] = Query(default=None, description="User longitude"),
    radius_km: float = Query(default=25.0, description="Search radius in kilometers"),
    open_now: bool = Query(default=False, description="Filter for currently open facilities"),
    emergency_only: bool = Query(default=False, description="Filter for verified 24/7 emergency facilities"),
    min_rating: float = Query(default=0.0, description="Minimum star rating (e.g. 4.0)"),
    gov_private: str = Query(default="all", description="Category: all, government, private"),
    sort_by: str = Query(default="nearest", description="Sorting: nearest, rating, open_now"),
    limit: int = Query(default=20, description="Max results to return"),
    offset: int = Query(default=0, description="Pagination offset")
):
    try:
        results = healthcare_search.search_all(
            query=q,
            facility_type=type,
            specialty=specialty,
            emergency_only=emergency_only,
            lat=lat,
            lng=lng,
            radius_km=radius_km,
            open_now=open_now,
            min_rating=min_rating,
            gov_private=gov_private,
            sort_by=sort_by,
            limit=limit,
            offset=offset
        )
        auth_service.log_analytics_event("care_search", "locations", (specialty or q or type)[:80], "locations", "ok", 0)
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error searching healthcare locations: {str(e)}")


@router.get("/doctors")
async def get_doctors(
    q: str = Query(default=""),
    specialty: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None),
    lng: Optional[float] = Query(default=None),
    radius_km: float = Query(default=20.0),
    open_now: bool = Query(default=False),
    min_rating: float = Query(default=0.0),
    sort_by: str = Query(default="nearest")
):
    doctors = healthcare_search.doctor_service.search(
        query=q,
        specialty=specialty,
        lat=lat or DEFAULT_BANGALORE_COORDS["lat"],
        lng=lng or DEFAULT_BANGALORE_COORDS["lng"],
        radius_km=radius_km,
        open_now=open_now,
        min_rating=min_rating,
        sort_by=sort_by
    )
    return {"total": len(doctors), "doctors": doctors}


@router.get("/clinics")
async def get_clinics(
    q: str = Query(default=""),
    specialty: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None),
    lng: Optional[float] = Query(default=None),
    radius_km: float = Query(default=25.0),
    open_now: bool = Query(default=False),
    min_rating: float = Query(default=0.0),
    sort_by: str = Query(default="nearest")
):
    clinics = healthcare_search.clinic_service.search(
        query=q,
        specialty=specialty,
        lat=lat or DEFAULT_BANGALORE_COORDS["lat"],
        lng=lng or DEFAULT_BANGALORE_COORDS["lng"],
        radius_km=radius_km,
        open_now=open_now,
        min_rating=min_rating,
        sort_by=sort_by
    )
    return {"total": len(clinics), "clinics": clinics}


@router.get("/hospitals")
async def get_hospitals(
    q: str = Query(default=""),
    specialty: Optional[str] = Query(default=None),
    emergency_only: bool = Query(default=False),
    lat: Optional[float] = Query(default=None),
    lng: Optional[float] = Query(default=None),
    radius_km: float = Query(default=35.0),
    open_now: bool = Query(default=False),
    min_rating: float = Query(default=0.0),
    sort_by: str = Query(default="nearest")
):
    hospitals = healthcare_search.hospital_service.search(
        query=q,
        specialty=specialty,
        emergency_only=emergency_only,
        lat=lat or DEFAULT_BANGALORE_COORDS["lat"],
        lng=lng or DEFAULT_BANGALORE_COORDS["lng"],
        radius_km=radius_km,
        open_now=open_now,
        min_rating=min_rating,
        sort_by=sort_by
    )
    return {"total": len(hospitals), "hospitals": hospitals}


@router.get("/details/{place_id}")
async def get_place_details(place_id: str):
    place = healthcare_search.get_place_by_id(place_id)
    if not place:
        raise HTTPException(status_code=404, detail="Healthcare facility not found")
    return place


@router.get("/directions")
async def get_directions(
    origin_lat: float = Query(..., description="User latitude"),
    origin_lng: float = Query(..., description="User longitude"),
    dest_lat: float = Query(..., description="Destination latitude"),
    dest_lng: float = Query(..., description="Destination longitude"),
    mode: str = Query(default="DRIVE", description="DRIVE, WALK, TRANSIT")
):
    try:
        return maps_service.compute_directions(
            origin_lat=origin_lat,
            origin_lng=origin_lng,
            dest_lat=dest_lat,
            dest_lng=dest_lng,
            travel_mode=mode
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error computing directions: {str(e)}")


@router.get("/geocode")
async def geocode_location(
    query: str = Query(..., description="Location query (e.g. Indiranagar, 560038, Koramangala)")
):
    try:
        result = maps_service.geocode(query)
        auth_service.log_analytics_event("geocode_search", "locations", query[:80], "locations", "ok", 0)
        if not result:
            return {
                "lat": DEFAULT_BANGALORE_COORDS["lat"],
                "lng": DEFAULT_BANGALORE_COORDS["lng"],
                "formatted_address": "Bengaluru, Karnataka, India",
                "source": "fallback"
            }
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error geocoding location: {str(e)}")


@router.get("/config")
async def get_map_config():
    """
    Returns public Google Maps client configuration.
    API key is never directly revealed; client receives mapId and attribution info.
    """
    return {
        "google_maps_configured": maps_service.is_api_configured(),
        "default_center": DEFAULT_BANGALORE_COORDS,
        "default_zoom": 13,
        "attribution_id": INTERNAL_USAGE_ATTRIBUTION_ID,
        "map_id": os.getenv("GOOGLE_MAPS_MAP_ID", "DEMO_MAP_ID"),
        # Only expose public web client key if explicitly set for frontend, otherwise client uses backend proxy
        "client_api_key": os.getenv("GOOGLE_MAPS_CLIENT_KEY", "")
    }
