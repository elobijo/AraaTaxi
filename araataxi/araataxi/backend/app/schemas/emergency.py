"""Pydantic schemas for ambulance / emergency requests."""
from pydantic import BaseModel, Field
from app.models.emergency import EmergencyPriority, MedicalCondition
from app.schemas.ride import LatLon


class EmergencyRequestIn(BaseModel):
    incident_location: LatLon
    incident_address: str
    landmark: str | None = None

    # Patient info
    patient_name: str | None = None
    patient_age: int | None = Field(None, ge=0, le=130)
    patient_gender: str | None = None
    is_caller_with_patient: bool = True

    # Triage answers
    condition: MedicalCondition = MedicalCondition.OTHER
    symptoms: str | None = None
    consciousness: str | None = None
    breathing: str | None = None
    bleeding: bool = False

    # Optional: requester pre-selects target hospital, otherwise auto
    target_hospital_id: int | None = None
    request_subsidy: bool = False


class EmergencyOut(BaseModel):
    id: int
    priority: EmergencyPriority
    condition: MedicalCondition
    incident_address: str
    target_hospital_id: int | None
    is_subsidy_eligible: bool
    ride_id: int | None

    class Config:
        from_attributes = True
