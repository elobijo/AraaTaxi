"""User model — riders, drivers, hospital staff, admins all share this base."""
import enum
from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum as SAEnum
from sqlalchemy.orm import relationship
from app.core.database import Base


class UserRole(str, enum.Enum):
    RIDER = "rider"
    DRIVER = "driver"
    MEDIC = "medic"               # ambulance medical staff
    HOSPITAL_ADMIN = "hospital_admin"
    OPERATOR = "operator"         # AraaTaxi support / dispatcher
    ADMIN = "admin"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    phone = Column(String(20), unique=True, nullable=False, index=True)  # +211...
    email = Column(String(120), unique=True, nullable=True, index=True)
    full_name = Column(String(120), nullable=False)
    password_hash = Column(String(200), nullable=True)  # nullable for OTP-only users
    role = Column(SAEnum(UserRole), default=UserRole.RIDER, nullable=False)
    preferred_language = Column(String(10), default="en")  # en | ar | jub (Juba Arabic)
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    avatar_url = Column(String(300), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    rides_as_rider = relationship("Ride", back_populates="rider", foreign_keys="Ride.rider_id")
    driver_profile = relationship("Driver", back_populates="user", uselist=False)
    emergency_requests = relationship("EmergencyRequest", back_populates="requester")
