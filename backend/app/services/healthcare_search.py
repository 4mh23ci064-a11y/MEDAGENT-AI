from typing import List, Dict, Any, Optional
from .maps_service import maps_service, DEFAULT_BANGALORE_COORDS

class DoctorSearchService:
    def search(
        self,
        query: str = "",
        specialty: Optional[str] = None,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        radius_km: float = 20.0,
        open_now: bool = False,
        min_rating: float = 0.0,
        sort_by: str = "nearest"  # nearest, rating
    ) -> List[Dict[str, Any]]:
        search_q = f"doctor {specialty or ''} {query}".strip()
        all_places = maps_service.search_places_text(search_q, lat, lng, int(radius_km * 1000))
        doctors = [p for p in all_places if p.get("type") == "doctor"]

        # Filter
        filtered = []
        for doc in doctors:
            if specialty and specialty.lower() not in doc.get("specialty", "").lower():
                continue
            if open_now and not doc.get("is_open_now", False):
                continue
            if min_rating and (doc.get("rating") or 0) < min_rating:
                continue
            filtered.append(doc)

        # Sort
        if sort_by == "rating":
            filtered.sort(key=lambda x: (x.get("rating") or 0), reverse=True)
        else:  # nearest
            filtered.sort(key=lambda x: x.get("distance_km", 999))

        return filtered


class ClinicSearchService:
    def search(
        self,
        query: str = "",
        specialty: Optional[str] = None,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        radius_km: float = 25.0,
        open_now: bool = False,
        min_rating: float = 0.0,
        sort_by: str = "nearest"
    ) -> List[Dict[str, Any]]:
        search_q = f"clinic {specialty or ''} {query}".strip()
        all_places = maps_service.search_places_text(search_q, lat, lng, int(radius_km * 1000))
        clinics = [p for p in all_places if p.get("type") == "clinic"]

        filtered = []
        for c in clinics:
            if specialty and specialty.lower() not in c.get("specialty", "").lower():
                continue
            if open_now and not c.get("is_open_now", False):
                continue
            if min_rating and (c.get("rating") or 0) < min_rating:
                continue
            filtered.append(c)

        if sort_by == "rating":
            filtered.sort(key=lambda x: (x.get("rating") or 0), reverse=True)
        else:
            filtered.sort(key=lambda x: x.get("distance_km", 999))

        return filtered


class HospitalSearchService:
    def search(
        self,
        query: str = "",
        specialty: Optional[str] = None,
        emergency_only: bool = False,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        radius_km: float = 35.0,
        open_now: bool = False,
        min_rating: float = 0.0,
        sort_by: str = "nearest"
    ) -> List[Dict[str, Any]]:
        search_q = f"hospital {specialty or ''} {query}".strip()
        all_places = maps_service.search_places_text(search_q, lat, lng, int(radius_km * 1000))
        hospitals = [p for p in all_places if p.get("type") == "hospital"]

        filtered = []
        for h in hospitals:
            if emergency_only and not h.get("emergency_verified", False):
                continue
            if specialty and specialty.lower() not in h.get("specialty", "").lower() and not any(specialty.lower() in s.lower() for s in h.get("services", [])):
                continue
            if open_now and not h.get("is_open_now", False):
                continue
            if min_rating and (h.get("rating") or 0) < min_rating:
                continue
            filtered.append(h)

        if sort_by == "rating":
            filtered.sort(key=lambda x: (x.get("rating") or 0), reverse=True)
        else:
            filtered.sort(key=lambda x: x.get("distance_km", 999))

        return filtered


class HealthcareSearchService:
    def __init__(self):
        self.doctor_service = DoctorSearchService()
        self.clinic_service = ClinicSearchService()
        self.hospital_service = HospitalSearchService()

    def search_all(
        self,
        query: str = "",
        facility_type: str = "all",  # all, doctor, clinic, hospital, diagnostic, pharmacy
        specialty: Optional[str] = None,
        emergency_only: bool = False,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        radius_km: float = 25.0,
        open_now: bool = False,
        min_rating: float = 0.0,
        gov_private: str = "all",
        sort_by: str = "nearest",
        limit: int = 15,
        offset: int = 0
    ) -> Dict[str, Any]:
        user_lat = lat or DEFAULT_BANGALORE_COORDS["lat"]
        user_lng = lng or DEFAULT_BANGALORE_COORDS["lng"]

        results: List[Dict[str, Any]] = []

        if facility_type in ["all", "hospital"] or emergency_only:
            results.extend(self.hospital_service.search(
                query=query, specialty=specialty, emergency_only=emergency_only,
                lat=user_lat, lng=user_lng, radius_km=radius_km, open_now=open_now,
                min_rating=min_rating, sort_by=sort_by
            ))

        if facility_type in ["all", "doctor"] and not emergency_only:
            results.extend(self.doctor_service.search(
                query=query, specialty=specialty,
                lat=user_lat, lng=user_lng, radius_km=radius_km, open_now=open_now,
                min_rating=min_rating, sort_by=sort_by
            ))

        if facility_type in ["all", "clinic"] and not emergency_only:
            results.extend(self.clinic_service.search(
                query=query, specialty=specialty,
                lat=user_lat, lng=user_lng, radius_km=radius_km, open_now=open_now,
                min_rating=min_rating, sort_by=sort_by
            ))

        if facility_type in ["all", "diagnostic", "pharmacy"] and not emergency_only:
            all_places = maps_service.search_places_text(
                f"{facility_type} {query}".strip(), user_lat, user_lng, int(radius_km * 1000)
            )
            for p in all_places:
                if p.get("type") in ("diagnostic", "pharmacy"):
                    if facility_type != "all" and p.get("type") != facility_type:
                        continue
                    if open_now and not p.get("is_open_now", False):
                        continue
                    if min_rating and (p.get("rating") or 0) < min_rating:
                        continue
                    results.append(p)

        # Deduplicate by id/name
        deduped: List[Dict[str, Any]] = []
        seen_ids = set()
        for item in results:
            key = (item.get("id") or item.get("name", "")).lower()
            if key not in seen_ids:
                seen_ids.add(key)
                if gov_private in ("government", "private"):
                    ht = (item.get("hospital_type") or "").lower()
                    if gov_private == "government" and "government" not in ht and "public" not in ht:
                        continue
                    if gov_private == "private" and "government" in ht:
                        continue
                deduped.append(item)

        # Overall sorting
        if sort_by == "rating":
            deduped.sort(key=lambda x: (x.get("rating") or 0), reverse=True)
        elif sort_by == "open_now":
            deduped.sort(key=lambda x: (1 if x.get("is_open_now") else 0, -(x.get("distance_km") or 999)), reverse=True)
        else:
            deduped.sort(key=lambda x: (x.get("distance_km") if x.get("distance_km") is not None else 999))

        paginated = deduped[offset: offset + limit]

        return {
            "total": len(deduped),
            "returned": len(paginated),
            "offset": offset,
            "search_center": {"lat": user_lat, "lng": user_lng},
            "radius_km": radius_km,
            "filters": {
                "facility_type": facility_type,
                "specialty": specialty,
                "emergency_only": emergency_only,
                "open_now": open_now,
                "min_rating": min_rating,
                "gov_private": gov_private,
                "sort_by": sort_by
            },
            "places": paginated
        }

    def get_place_by_id(self, place_id: str) -> Optional[Dict[str, Any]]:
        for p in maps_service.verified_places:
            if p.get("id") == place_id:
                return p
        return None

healthcare_search = HealthcareSearchService()
