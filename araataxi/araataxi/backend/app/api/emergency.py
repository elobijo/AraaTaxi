"""Emergency / ambulance dispatch endpoint — the AraaTaxi differentiator."""
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from geoalchemy2.functions import ST_SetSRID, ST_MakePoint
from app.core.database import get_db
from app.api.deps import current_user
from app.models.user import User
from app.models.emergency import EmergencyRequest
from app.models.hospital import Hospital
from app.models.ride import Ride, RideStatus, RideType, PaymentMethod
from app.schemas.emergency import EmergencyRequestIn, EmergencyOut
from app.services.triage import auto_triage, hospital_capability_for
from app.services.matching import find_nearest_drivers, find_nearest_hospital
from app.services.osrm_client import osrm_client
from app.services.pricing import estimate_fare
from app.ws.manager import broker

router = APIRouter(prefix="/emergency", tags=["emergency"])


@router.post("/request", response_model=EmergencyOut, status_code=201)
async def request_ambulance(payload: EmergencyRequestIn,
                            db: Session = Depends(get_db),
                            user: User = Depends(current_user)):
    """Create an emergency request, auto-triage, find nearest hospital + ALS/BLS ambulance."""
    priority, recommended_vehicle = auto_triage(
        condition=payload.condition,
        consciousness=payload.consciousness,
        breathing=payload.breathing,
        bleeding=payload.bleeding,
        age=payload.patient_age,
    )

    # 1) Pick destination hospital (caller-chosen or auto by capability)
    hospital: Hospital | None = None
    if payload.target_hospital_id:
        hospital = db.query(Hospital).get(payload.target_hospital_id)
    if not hospital:
        caps = hospital_capability_for(payload.condition)
        hospital = find_nearest_hospital(
            db, lon=payload.incident_location.lon, lat=payload.incident_location.lat, **caps,
        )
    if not hospital:
        raise HTTPException(503, "No partner hospital available")

    # 2) Persist emergency record
    er = EmergencyRequest(
        requester_id=user.id,
        patient_name=payload.patient_name,
        patient_age=payload.patient_age,
        patient_gender=payload.patient_gender,
        is_caller_with_patient=payload.is_caller_with_patient,
        priority=priority,
        condition=payload.condition,
        symptoms=payload.symptoms,
        consciousness=payload.consciousness,
        breathing=payload.breathing,
        bleeding=payload.bleeding,
        incident_location=ST_SetSRID(
            ST_MakePoint(payload.incident_location.lon, payload.incident_location.lat), 4326),
        incident_address=payload.incident_address,
        landmark=payload.landmark,
        target_hospital_id=hospital.id,
        is_subsidy_eligible=payload.request_subsidy,  # operator/NGO confirms later
    )
    db.add(er); db.commit(); db.refresh(er)

    # 3) Compute route INCIDENT → HOSPITAL for fare + ETA
    # Hospital location is a PostGIS Geography — extract lon/lat
    h_lonlat = db.execute(
        "SELECT ST_X(location::geometry), ST_Y(location::geometry) FROM hospitals WHERE id=:hid",
        {"hid": hospital.id},
    ).first() if False else None  # avoided raw fragile call
    # Cleaner: use ORM-friendly extraction
    from sqlalchemy import text as _t
    h_row = db.execute(
        _t("SELECT ST_X(location::geometry) AS lon, ST_Y(location::geometry) AS lat FROM hospitals WHERE id=:hid"),
        {"hid": hospital.id},
    ).first()
    h_lon, h_lat = h_row[0], h_row[1]

    route = await osrm_client.route(
        (payload.incident_location.lon, payload.incident_location.lat),
        (h_lon, h_lat),
    )
    fare = estimate_fare(RideType.AMBULANCE, route["distance_km"], route["duration_min"],
                         subsidy_eligible=payload.request_subsidy)

    # 4) Create the corresponding ambulance Ride
    ride = Ride(
        rider_id=user.id,
        type=RideType.AMBULANCE,
        status=RideStatus.SEARCHING,
        pickup_location=ST_SetSRID(ST_MakePoint(payload.incident_location.lon, payload.incident_location.lat), 4326),
        pickup_address=payload.incident_address,
        dropoff_location=ST_SetSRID(ST_MakePoint(h_lon, h_lat), 4326),
        dropoff_address=hospital.name + " — " + hospital.address,
        route_polyline=route["polyline"],
        distance_km=route["distance_km"],
        duration_min=route["duration_min"],
        base_fare=fare.base_fare,
        distance_fare=fare.distance_fare,
        time_fare=fare.time_fare,
        subsidy_amount=fare.subsidy_amount,
        total_fare=fare.total,
        payment_method=PaymentMethod.NGO_SUBSIDY if payload.request_subsidy else PaymentMethod.CASH,
        is_emergency=True,
        emergency_request_id=er.id,
    )
    db.add(ride); db.commit(); db.refresh(ride)
    er.dispatched_at = datetime.utcnow()
    db.commit()

    # 5) Page nearest ambulances — P1 critical = ALS only
    require_als = priority.value == "p1_critical"
    candidates = find_nearest_drivers(
        db, ride_type=RideType.AMBULANCE,
        pickup_lon=payload.incident_location.lon,
        pickup_lat=payload.incident_location.lat,
        radius_km=20.0, limit=10, require_als=require_als,
    )
    for d in candidates:
        await broker.publish_to_driver(d.user_id, {
            "event": "emergency_dispatch",
            "ride_id": ride.id, "emergency_id": er.id,
            "priority": priority.value, "condition": payload.condition.value,
            "pickup": {"lat": payload.incident_location.lat,
                       "lon": payload.incident_location.lon,
                       "addr": payload.incident_address,
                       "landmark": payload.landmark},
            "destination": {"hospital_id": hospital.id, "name": hospital.name},
            "patient": {"age": payload.patient_age, "gender": payload.patient_gender},
        })

    # Also notify hospital admin so they can prep the ER
    await broker.publish_to_hospital(hospital.id, {
        "event": "incoming_patient",
        "ride_id": ride.id, "priority": priority.value,
        "condition": payload.condition.value, "eta_min": route["duration_min"],
    })

    er.ride = ride
    return EmergencyOut(
        id=er.id, priority=er.priority, condition=er.condition,
        incident_address=er.incident_address,
        target_hospital_id=er.target_hospital_id,
        is_subsidy_eligible=er.is_subsidy_eligible,
        ride_id=ride.id,
    )


@router.get("/hospitals", response_model=list[dict])
def list_hospitals(db: Session = Depends(get_db)):
    from sqlalchemy import text as _t
    rows = db.execute(_t("""
        SELECT id, name, address, phone_emergency,
               ST_X(location::geometry) AS lon, ST_Y(location::geometry) AS lat,
               has_trauma_center, has_maternity, has_pediatric, has_icu, is_24_7
        FROM hospitals WHERE is_active_partner = TRUE
    """)).all()
    return [dict(r._mapping) for r in rows]
