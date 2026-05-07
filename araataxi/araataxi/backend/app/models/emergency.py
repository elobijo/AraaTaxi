"""Emergency / ambulance request — separate flow from regular rides."""
import enum
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Boolean, DateTime, ForeignKey, Text,
    Enum as SAEnum,
)
from sqlalchemy.orm import relationship
from geoalchemy2 import Geography
from app.core.database import Base


class EmergencyPriority(str, enum.Enum):
    P1_CRITICAL = "p1_critical"      # life-threatening, dispatch ALS
    P2_URGENT = "p2_urgent"          # serious but stable, BLS ok
    P3_ROUTINE = "p3_routine"        # transfer between facilities
    P4_NON_EMERGENCY = "p4_non_emergency"


class MedicalCondition(str, enum.Enum):
    ACCIDENT_TRAUMA = "accident_trauma"
    CARDIAC = "cardiac"
    STROKE = "stroke"
    OBSTETRIC = "obstetric"           # labor / pregnancy
    PEDIATRIC = "pediatric"
    RESPIRATORY = "respiratory"
    POISONING = "poisoning"
    BURN = "burn"
    GUNSHOT = "gunshot"
    OTHER = "other"


class EmergencyRequest(Base):
    __tablename__ = "emergency_requests"

    id = Column(Integer, primary_key=True)
    requester_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    # Patient (may differ from requester — bystanders can call for someone)
    patient_name = Column(String(120), nullable=True)
    patient_age = Column(Integer, nullable=True)
    patient_gender = Column(String(10), nullable=True)
    is_caller_with_patient = Column(Boolean, default=True)

    # Triage
    priority = Column(SAEnum(EmergencyPriority), default=EmergencyPriority.P2_URGENT)
    condition = Column(SAEnum(MedicalCondition), default=MedicalCondition.OTHER)
    symptoms = Column(Text, nullable=True)
    consciousness = Column(String(30), nullable=True)  # alert/confused/unconscious
    breathing = Column(String(30), nullable=True)      # normal/labored/none
    bleeding = Column(Boolean, default=False)

    # Location
    incident_location = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    incident_address = Column(Text, nullable=False)
    landmark = Column(Text, nullable=True)             # crucial in South Sudan

    # Dispatch
    target_hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True)
    dispatched_at = Column(DateTime, nullable=True)
    on_scene_at = Column(DateTime, nullable=True)
    at_hospital_at = Column(DateTime, nullable=True)

    # Subsidy
    is_subsidy_eligible = Column(Boolean, default=False)
    subsidy_program = Column(String(80), nullable=True)  # e.g. "UNICEF Maternal Care"

    created_at = Column(DateTime, default=datetime.utcnow)

    requester = relationship("User", back_populates="emergency_requests")
    ride = relationship("Ride", back_populates="emergency_request",
                        foreign_keys="Ride.emergency_request_id", uselist=False)
