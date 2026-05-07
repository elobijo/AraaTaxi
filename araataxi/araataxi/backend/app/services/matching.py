"""Driver / ambulance matching engine — uses PostGIS for nearest-neighbor."""
from __future__ import annotations
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.models.driver import Driver, DriverStatus, VehicleType
from app.models.hospital import Hospital
from app.models.ride import RideType


def _vehicle_filter_for(ride_type: RideType) -> list[str]:
    if ride_type == RideType.TAXI:
        return [VehicleType.TAXI.value, VehicleType.XL.value]
    if ride_type == RideType.BODA:
        return [VehicleType.BODA.value]
    if ride_type == RideType.XL:
        return [VehicleType.XL.value]
    if ride_type == RideType.AMBULANCE:
        return [VehicleType.AMBULANCE_BLS.value, VehicleType.AMBULANCE_ALS.value]
    return [VehicleType.TAXI.value]


def find_nearest_drivers(
    db: Session,
    *,
    ride_type: RideType,
    pickup_lon: float,
    pickup_lat: float,
    radius_km: float = 8.0,
    limit: int = 5,
    require_als: bool = False,
) -> list[Driver]:
    """Return up to `limit` ONLINE drivers ordered by distance from pickup."""
    vehicle_types = _vehicle_filter_for(ride_type)
    if ride_type == RideType.AMBULANCE and require_als:
        vehicle_types = [VehicleType.AMBULANCE_ALS.value]

    sql = text("""
        SELECT d.id,
               ST_Distance(d.last_location,
                           ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography) AS dist_m
        FROM drivers d
        JOIN vehicles v ON v.driver_id = d.id
        WHERE d.status = :status
          AND d.is_approved = TRUE
          AND v.type = ANY(:vtypes)
          AND d.last_location IS NOT NULL
          AND ST_DWithin(
                d.last_location,
                ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography,
                :radius_m
          )
        ORDER BY dist_m ASC
        LIMIT :lim
    """)
    rows = db.execute(sql, {
        "lon": pickup_lon, "lat": pickup_lat,
        "status": DriverStatus.ONLINE.value,
        "vtypes": vehicle_types,
        "radius_m": radius_km * 1000.0,
        "lim": limit,
    }).all()
    ids = [r[0] for r in rows]
    if not ids:
        return []
    return db.query(Driver).filter(Driver.id.in_(ids)).all()


def find_nearest_hospital(
    db: Session,
    *,
    lon: float,
    lat: float,
    needs_trauma: bool = False,
    needs_maternity: bool = False,
    needs_pediatric: bool = False,
    needs_icu: bool = False,
) -> Hospital | None:
    """Find closest hospital matching capability requirements."""
    conditions = ["h.is_active_partner = TRUE"]
    if needs_trauma:
        conditions.append("h.has_trauma_center = TRUE")
    if needs_maternity:
        conditions.append("h.has_maternity = TRUE")
    if needs_pediatric:
        conditions.append("h.has_pediatric = TRUE")
    if needs_icu:
        conditions.append("h.has_icu = TRUE")
    where = " AND ".join(conditions)

    sql = text(f"""
        SELECT h.id
        FROM hospitals h
        WHERE {where}
        ORDER BY ST_Distance(h.location,
                             ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography) ASC
        LIMIT 1
    """)
    row = db.execute(sql, {"lon": lon, "lat": lat}).first()
    if not row:
        return None
    return db.query(Hospital).get(row[0])
