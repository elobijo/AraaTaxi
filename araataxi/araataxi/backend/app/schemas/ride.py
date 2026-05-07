"""Pydantic schemas for rides & quotes."""
from datetime import datetime
from pydantic import BaseModel, Field
from app.models.ride import RideType, RideStatus, PaymentMethod


class LatLon(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)


class QuoteRequest(BaseModel):
    pickup: LatLon
    dropoff: LatLon
    ride_type: RideType = RideType.TAXI


class FareEstimate(BaseModel):
    ride_type: RideType
    distance_km: float
    duration_min: float
    base_fare: float
    distance_fare: float
    time_fare: float
    surge_multiplier: float
    subtotal: float
    subsidy_amount: float
    total: float
    currency: str = "SSP"
    polyline: str


class RideRequestIn(BaseModel):
    pickup: LatLon
    pickup_address: str
    dropoff: LatLon
    dropoff_address: str
    ride_type: RideType = RideType.TAXI
    payment_method: PaymentMethod = PaymentMethod.CASH
    notes: str | None = None


class RideOut(BaseModel):
    id: int
    rider_id: int
    driver_id: int | None
    type: RideType
    status: RideStatus
    pickup_address: str
    dropoff_address: str
    distance_km: float | None
    duration_min: float | None
    total_fare: float
    payment_method: PaymentMethod
    requested_at: datetime
    completed_at: datetime | None
    is_emergency: bool

    class Config:
        from_attributes = True


class RideRatingIn(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: str | None = None


class DriverLocationUpdate(BaseModel):
    lat: float
    lon: float
    heading: float | None = None
    speed_kmh: float | None = None
