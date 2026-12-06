from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from .auth import require_regular_user
from ..services.auth_service import auth_service

router = APIRouter()

class PatientProfile(BaseModel):
    name: str = "Anonymous User"
    age: Optional[int] = 35
    biological_sex: Optional[str] = "Prefer not to say"
    allergies: List[str] = Field(default_factory=lambda: ["Penicillin"])
    medications: List[str] = Field(default_factory=lambda: ["Metformin 500mg"])
    chronic_conditions: List[str] = Field(default_factory=lambda: ["Type 2 Diabetes"])
    emergency_contact: Optional[str] = "+1 (555) 019-2834"
    consent_given: bool = True
    memory_enabled: bool = True

# In-memory session store for unauthenticated/guest backward compatibility
patient_store: Dict[str, Any] = {
    "default_user": PatientProfile().model_dump()
}

@router.get("/profile")
async def get_patient_profile(current_user: dict = Depends(require_regular_user)):
    user_prof = auth_service.get_patient_profile(current_user["id"])
    if user_prof:
        return user_prof
    return patient_store.get("default_user", PatientProfile().model_dump())

@router.put("/profile")
async def update_patient_profile(profile: PatientProfile, current_user: dict = Depends(require_regular_user)):
    auth_service.save_patient_profile(current_user["id"], profile.model_dump())
    return {"status": "success", "message": "Profile updated successfully.", "profile": profile.model_dump()}

@router.delete("/memory")
async def wipe_patient_memory(current_user: dict = Depends(require_regular_user)):
    wiped = {
        "name": current_user["full_name"],
        "age": None,
        "biological_sex": "Not specified",
        "allergies": [],
        "medications": [],
        "chronic_conditions": [],
        "emergency_contact": None,
        "consent_given": False,
        "memory_enabled": False
    }
    auth_service.save_patient_profile(current_user["id"], wiped)
    return {"status": "success", "message": "All patient memory and context have been completely purged."}
