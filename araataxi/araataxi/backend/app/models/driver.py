"""Driver, Vehicle and presence models."""
import enum
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Boolean, DateTime, ForeignKey, Float,
    Enum as SAEnum,
)
from sqlalchemy.orm import relationship
from geoalchemy2 import Geography
from app.core.database import Base


class VehicleType(str, enum.Enum):
    TAXI = "taxi"             # standard car
    BODA = "boda"             # motorbike (very common in East Africa)
    XL = "xl"                 # 6-seater / family
    AMBULANCE_BLS = "ambulance_bls"  # Basic Life Support
    AMBULANCE_ALS = "ambulance_als"  # Advanced Life Support


class DriverStatus(str, enum.Enum):
    OFFLINE = "offline"
    ONLINE = "online"
    ON_TRIP = "on_trip"
    BREAK = "break"
    UNAVAILABLE = "unavailable"


class Driver(Base):
    __tablename__ = "drivers"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    license_number = Column(String(60), unique=True, nullable=False)
    license_expiry = Column(DateTime, nullable=False)
    rating = Column(Float, default=5.0)
    total_trips = Column(Integer, default=0)
    is_approved = Column(Boolean, default=False)        # admin must approve
    is_medic_certified = Column(Boolean, default=False) # for ambulance drivers
    status = Column(SAEnum(DriverStatus), default=DriverStatus.OFFLINE)
    # Last known position — PostGIS Point for geospatial nearest-driver queries
    last_location = Column(Geography(geometry_type="POINT", srid=4326), nullable=True)
    last_location_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="driver_profile")
    vehicle = relationship("Vehicle", back_populates="driver", uselist=False)
    rides = relationship("Ride", back_populates="driver", foreign_keys="Ride.driver_id")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(Integer, primary_key=True)
    driver_id = Column(Integer, ForeignKey("drivers.id", ondelete="CASCADE"), unique=True, nullable=False)
    type = Column(SAEnum(VehicleType), nullable=False)
    plate_number = Column(String(20), unique=True, nullable=False)
    make = Column(String(50), nullable=True)
    model = Column(String(50), nullable=True)
    year = Column(Integer, nullable=True)
    color = Column(String(30), nullable=True)
    capacity = Column(Integer, default=4)
    insurance_expiry = Column(DateTime, nullable=True)
    inspection_expiry = Column(DateTime, nullable=True)
    photo_url = Column(String(300), nullable=True)
    # Ambulance-only fields
    has_oxygen = Column(Boolean, default=False)
    has_defibrillator = Column(Boolean, default=False)
    has_stretcher = Column(Boolean, default=False)
    hospital_partner_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True)

    driver = relationship("Driver", back_populates="vehicle")
    hospital = relationship("Hospital", back_populates="ambulances")
