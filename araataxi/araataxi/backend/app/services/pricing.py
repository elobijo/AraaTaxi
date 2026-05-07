"""Fare calculation engine.

Pricing model (transparent — shown to riders before they confirm):
    fare = base_fare + (per_km * distance_km) + (per_min * duration_min)
    fare *= surge_multiplier
    if ambulance + subsidy_eligible: fare -= subsidy_amount
"""
from dataclasses import dataclass, asdict
from app.core.config import settings
from app.models.ride import RideType


@dataclass
class FareBreakdown:
    base_fare: float
    distance_fare: float
    time_fare: float
    surge_multiplier: float
    subtotal: float
    subsidy_amount: float
    total: float
    currency: str = "SSP"

    def dict(self) -> dict:
        return asdict(self)


def _params_for(ride_type: RideType) -> tuple[float, float, float]:
    """Return (base, per_km, per_minute) for ride type."""
    if ride_type == RideType.TAXI:
        return settings.BASE_FARE_TAXI, settings.PER_KM_TAXI, settings.PER_MINUTE_TAXI
    if ride_type == RideType.BODA:
        return settings.BASE_FARE_BODA, settings.PER_KM_BODA, 0.0
    if ride_type == RideType.XL:
        return settings.BASE_FARE_TAXI * 1.4, settings.PER_KM_TAXI * 1.3, settings.PER_MINUTE_TAXI
    if ride_type == RideType.AMBULANCE:
        return settings.BASE_FARE_AMBULANCE, settings.PER_KM_AMBULANCE, 0.0
    return settings.BASE_FARE_TAXI, settings.PER_KM_TAXI, settings.PER_MINUTE_TAXI


def estimate_fare(
    ride_type: RideType,
    distance_km: float,
    duration_min: float,
    *,
    surge: float = 1.0,
    subsidy_eligible: bool = False,
) -> FareBreakdown:
    base, per_km, per_min = _params_for(ride_type)
    distance_fare = round(per_km * distance_km, 2)
    time_fare = round(per_min * duration_min, 2)
    subtotal = round((base + distance_fare + time_fare) * surge, 2)

    subsidy = 0.0
    if ride_type == RideType.AMBULANCE and subsidy_eligible:
        subsidy = round(subtotal * settings.SUBSIDY_AMBULANCE_PCT, 2)

    total = round(subtotal - subsidy, 2)
    return FareBreakdown(
        base_fare=base,
        distance_fare=distance_fare,
        time_fare=time_fare,
        surge_multiplier=surge,
        subtotal=subtotal,
        subsidy_amount=subsidy,
        total=total,
    )
