"""Hospital partners + independent ambulance providers (hybrid model)."""
import enum
from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum as SAEnum, Text
from sqlalchemy.orm import relationship
from geoalchemy2 import Geography
from app.core.database import Base


class AmbulanceProvider(str, enum.Enum):
    HOSPITAL_PARTNER = "hospital_partner"   # owned by a hospital we partner with
    INDEPENDENT = "independent"             # private ambulance operator
    NGO = "ngo"                             # MSF, Red Cross, UNICEF
    GOVERNMENT = "government"


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True)
    name = Column(String(150), nullable=False)
    provider_type = Column(SAEnum(AmbulanceProvider), default=AmbulanceProvider.HOSPITAL_PARTNER)
    address = Column(Text, nullable=False)
    city = Column(String(80), default="Juba")
    country = Column(String(80), default="South Sudan")
    phone_emergency = Column(String(20), nullable=False)
    phone_office = Column(String(20), nullable=True)
    location = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    # Capabilities
    has_emergency_room = Column(Boolean, default=True)
    has_trauma_center = Column(Boolean, default=False)
    has_maternity = Column(Boolean, default=False)
    has_pediatric = Column(Boolean, default=False)
    has_icu = Column(Boolean, default=False)
    bed_capacity = Column(Integer, default=0)
    # Operational
    is_24_7 = Column(Boolean, default=True)
    is_active_partner = Column(Boolean, default=True)
    accepts_subsidy = Column(Boolean, default=True)  # accepts NGO subsidy program
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    ambulances = relationship("Vehicle", back_populates="hospital")
