"""Admin & operator endpoints — fleet, hospitals, analytics."""
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy import func, text
from sqlalchemy.orm import Session
from geoalchemy2.functions import ST_SetSRID, ST_MakePoint
from app.core.database import get_db
from app.api.deps import require_role
from app.models.user import UserRole, User
from app.models.driver import Driver, Vehicle, VehicleType, DriverStatus
from app.models.hospital import Hospital, AmbulanceProvider
from app.models.ride import Ride, RideStatus, RideType
from app.models.emergency import EmergencyRequest

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db),
              user=Depends(require_role(UserRole.ADMIN, UserRole.OPERATOR))):
    today = datetime.utcnow() - timedelta(days=1)
    return {
        "active_drivers": db.query(Driver).filter(Driver.status != DriverStatus.OFFLINE).count(),
        "online_now": db.query(Driver).filter(Driver.status == DriverStatus.ONLINE).count(),
        "on_trip": db.query(Driver).filter(Driver.status == DriverStatus.ON_TRIP).count(),
        "total_drivers": db.query(Driver).count(),
        "total_riders": db.query(User).filter(User.role == UserRole.RIDER).count(),
        "rides_24h": db.query(Ride).filter(Ride.requested_at >= today).count(),
        "rides_completed_24h": db.query(Ride).filter(
            Ride.status == RideStatus.COMPLETED, Ride.completed_at >= today
        ).count(),
        "emergencies_24h": db.query(EmergencyRequest).filter(
            EmergencyRequest.created_at >= today).count(),
        "revenue_24h_ssp": db.query(func.coalesce(func.sum(Ride.total_fare), 0)).filter(
            Ride.status == RideStatus.COMPLETED, Ride.completed_at >= today
        ).scalar() or 0,
        "hospitals_active": db.query(Hospital).filter(Hospital.is_active_partner == True).count(),
    }


@router.get("/drivers")
def list_drivers(db: Session = Depends(get_db),
                 user=Depends(require_role(UserRole.ADMIN, UserRole.OPERATOR))):
    rows = db.execute(text("""
        SELECT d.id, u.full_name, u.phone, d.status, d.is_approved,
               d.rating, d.total_trips, v.type, v.plate_number,
               ST_X(d.last_location::geometry) AS lon,
               ST_Y(d.last_location::geometry) AS lat
        FROM drivers d
        JOIN users u ON u.id = d.user_id
        LEFT JOIN vehicles v ON v.driver_id = d.id
        ORDER BY d.id DESC
        LIMIT 500
    """)).all()
    return [dict(r._mapping) for r in rows]


@router.post("/drivers/{driver_id}/approve")
def approve_driver(driver_id: int, db: Session = Depends(get_db),
                   user=Depends(require_role(UserRole.ADMIN))):
    d = db.query(Driver).get(driver_id)
    if not d:
        return {"ok": False}
    d.is_approved = True
    db.commit()
    return {"ok": True}


@router.post("/hospitals/seed")
def seed_juba_hospitals(db: Session = Depends(get_db),
                        user=Depends(require_role(UserRole.ADMIN))):
    """Populate Juba hospital partners — for demo / launch."""
    seed = [
        ("Juba Teaching Hospital", "Juba, Hai Malakal", "+211921000111",
         31.5933, 4.8517, True, True, True, True),
        ("Al Sabbah Children's Hospital", "Juba, Hai Cinema", "+211921000222",
         31.5907, 4.8425, False, False, True, False),
        ("Dr. John Garang Memorial Hospital", "Juba, Munuki", "+211921000333",
         31.5705, 4.8783, True, True, False, True),
        ("Juba Military Hospital", "Bilpam Road", "+211921000444",
         31.6080, 4.8702, True, False, False, False),
        ("Nile International Hospital", "Tongping", "+211921000555",
         31.6210, 4.8590, False, True, True, True),
    ]
    created = 0
    for name, addr, phone, lon, lat, trauma, mat, ped, icu in seed:
        if db.query(Hospital).filter(Hospital.name == name).first():
            continue
        h = Hospital(
            name=name, address=addr, phone_emergency=phone,
            location=ST_SetSRID(ST_MakePoint(lon, lat), 4326),
            has_trauma_center=trauma, has_maternity=mat,
            has_pediatric=ped, has_icu=icu,
            provider_type=AmbulanceProvider.HOSPITAL_PARTNER,
        )
        db.add(h); created += 1
    db.commit()
    return {"created": created}
