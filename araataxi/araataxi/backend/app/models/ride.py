"""Ride + Payment models."""
import enum
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Boolean, DateTime, ForeignKey, Float, Text,
    Enum as SAEnum,
)
from sqlalchemy.orm import relationship
from geoalchemy2 import Geography
from app.core.database import Base


class RideType(str, enum.Enum):
    TAXI = "taxi"
    BODA = "boda"
    XL = "xl"
    AMBULANCE = "ambulance"
    SCHEDULED = "scheduled"


class RideStatus(str, enum.Enum):
    REQUESTED = "requested"        # rider just tapped 'request'
    SEARCHING = "searching"        # matching engine looking for drivers
    ASSIGNED = "assigned"          # driver accepted
    ARRIVING = "arriving"          # driver heading to pickup
    ARRIVED = "arrived"            # driver at pickup point
    IN_PROGRESS = "in_progress"    # passenger on board
    COMPLETED = "completed"
    CANCELLED_BY_RIDER = "cancelled_by_rider"
    CANCELLED_BY_DRIVER = "cancelled_by_driver"
    NO_DRIVERS = "no_drivers"      # no driver found within timeout
    FAILED = "failed"


class PaymentMethod(str, enum.Enum):
    CASH = "cash"
    MTN_MOMO = "mtn_momo"
    ZAIN_CASH = "zain_cash"
    STRIPE = "stripe"
    NGO_SUBSIDY = "ngo_subsidy"   # for emergency rides covered by donors


class PaymentStatus(str, enum.Enum):
    PENDING = "pending"
    AUTHORIZED = "authorized"
    CAPTURED = "captured"
    FAILED = "failed"
    REFUNDED = "refunded"


class Ride(Base):
    __tablename__ = "rides"

    id = Column(Integer, primary_key=True)
    rider_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    driver_id = Column(Integer, ForeignKey("drivers.id"), nullable=True, index=True)
    type = Column(SAEnum(RideType), default=RideType.TAXI, nullable=False)
    status = Column(SAEnum(RideStatus), default=RideStatus.REQUESTED, nullable=False, index=True)

    # Geo
    pickup_location = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    pickup_address = Column(Text, nullable=False)
    dropoff_location = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    dropoff_address = Column(Text, nullable=False)

    # Routing snapshot from OSRM (cached at request time)
    route_polyline = Column(Text, nullable=True)         # encoded polyline
    distance_km = Column(Float, nullable=True)
    duration_min = Column(Float, nullable=True)

    # Pricing (SSP)
    base_fare = Column(Float, default=0)
    distance_fare = Column(Float, default=0)
    time_fare = Column(Float, default=0)
    surge_multiplier = Column(Float, default=1.0)
    subsidy_amount = Column(Float, default=0)            # negative line for ambulance
    total_fare = Column(Float, default=0)

    payment_method = Column(SAEnum(PaymentMethod), default=PaymentMethod.CASH)

    # Timeline
    requested_at = Column(DateTime, default=datetime.utcnow)
    assigned_at = Column(DateTime, nullable=True)
    arrived_at = Column(DateTime, nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)

    # Feedback
    rider_rating = Column(Integer, nullable=True)  # 1-5
    driver_rating = Column(Integer, nullable=True)
    rider_comment = Column(Text, nullable=True)

    # Special flags
    is_emergency = Column(Boolean, default=False)
    emergency_request_id = Column(Integer, ForeignKey("emergency_requests.id"), nullable=True)

    rider = relationship("User", back_populates="rides_as_rider", foreign_keys=[rider_id])
    driver = relationship("Driver", back_populates="rides", foreign_keys=[driver_id])
    payment = relationship("Payment", back_populates="ride", uselist=False)
    emergency_request = relationship("EmergencyRequest", back_populates="ride", foreign_keys=[emergency_request_id])


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True)
    ride_id = Column(Integer, ForeignKey("rides.id"), unique=True, nullable=False)
    method = Column(SAEnum(PaymentMethod), nullable=False)
    status = Column(SAEnum(PaymentStatus), default=PaymentStatus.PENDING)
    amount = Column(Float, nullable=False)
    currency = Column(String(3), default="SSP")
    provider_reference = Column(String(120), nullable=True)  # MoMo / Zain transaction id
    failure_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    captured_at = Column(DateTime, nullable=True)

    ride = relationship("Ride", back_populates="payment")
