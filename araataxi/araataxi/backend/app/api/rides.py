"""Ride lifecycle endpoints — quote, request, accept, complete, rate."""
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from geoalchemy2.functions import ST_SetSRID, ST_MakePoint
from app.core.database import get_db
from app.api.deps import current_user, require_role
from app.models.user import User, UserRole
from app.models.driver import Driver, DriverStatus
from app.models.ride import Ride, RideStatus, RideType, Payment, PaymentMethod, PaymentStatus
from app.schemas.ride import QuoteRequest, FareEstimate, RideRequestIn, RideOut, RideRatingIn, DriverLocationUpdate
from app.services.osrm_client import osrm_client
from app.services.pricing import estimate_fare
from app.services.matching import find_nearest_drivers
from app.ws.manager import broker

router = APIRouter(prefix="/rides", tags=["rides"])


@router.post("/quote", response_model=FareEstimate)
async def quote(req: QuoteRequest):
    route = await osrm_client.route((req.pickup.lon, req.pickup.lat),
                                    (req.dropoff.lon, req.dropoff.lat))
    fare = estimate_fare(req.ride_type, route["distance_km"], route["duration_min"])
    return FareEstimate(
        ride_type=req.ride_type,
        distance_km=route["distance_km"],
        duration_min=route["duration_min"],
        polyline=route["polyline"],
        **fare.dict(),
    )


@router.post("/request", response_model=RideOut, status_code=201)
async def request_ride(payload: RideRequestIn, db: Session = Depends(get_db),
                       user: User = Depends(current_user)):
    route = await osrm_client.route((payload.pickup.lon, payload.pickup.lat),
                                    (payload.dropoff.lon, payload.dropoff.lat))
    fare = estimate_fare(payload.ride_type, route["distance_km"], route["duration_min"])

    ride = Ride(
        rider_id=user.id,
        type=payload.ride_type,
        status=RideStatus.SEARCHING,
        pickup_location=ST_SetSRID(ST_MakePoint(payload.pickup.lon, payload.pickup.lat), 4326),
        pickup_address=payload.pickup_address,
        dropoff_location=ST_SetSRID(ST_MakePoint(payload.dropoff.lon, payload.dropoff.lat), 4326),
        dropoff_address=payload.dropoff_address,
        route_polyline=route["polyline"],
        distance_km=route["distance_km"],
        duration_min=route["duration_min"],
        base_fare=fare.base_fare,
        distance_fare=fare.distance_fare,
        time_fare=fare.time_fare,
        surge_multiplier=fare.surge_multiplier,
        subsidy_amount=fare.subsidy_amount,
        total_fare=fare.total,
        payment_method=payload.payment_method,
    )
    db.add(ride); db.commit(); db.refresh(ride)

    # Find nearest drivers and broadcast offer to them
    candidates = find_nearest_drivers(db, ride_type=payload.ride_type,
                                      pickup_lon=payload.pickup.lon,
                                      pickup_lat=payload.pickup.lat)
    for d in candidates:
        await broker.publish_to_driver(d.user_id, {
            "event": "ride_offer",
            "ride_id": ride.id,
            "type": ride.type.value,
            "pickup": {"lat": payload.pickup.lat, "lon": payload.pickup.lon, "addr": payload.pickup_address},
            "dropoff": {"addr": payload.dropoff_address},
            "distance_km": ride.distance_km,
            "fare": ride.total_fare,
        })
    return ride


@router.post("/{ride_id}/accept", response_model=RideOut)
async def accept_ride(ride_id: int, db: Session = Depends(get_db),
                      user: User = Depends(require_role(UserRole.DRIVER, UserRole.MEDIC))):
    ride = db.query(Ride).get(ride_id)
    if not ride or ride.status != RideStatus.SEARCHING:
        raise HTTPException(409, "Ride not available")
    driver = db.query(Driver).filter(Driver.user_id == user.id).first()
    if not driver:
        raise HTTPException(403, "Driver profile missing")

    ride.driver_id = driver.id
    ride.status = RideStatus.ASSIGNED
    ride.assigned_at = datetime.utcnow()
    driver.status = DriverStatus.ON_TRIP
    db.commit(); db.refresh(ride)

    await broker.publish_to_user(ride.rider_id, {
        "event": "ride_assigned", "ride_id": ride.id,
        "driver": {"id": driver.id, "name": user.full_name, "rating": driver.rating},
    })
    return ride


@router.post("/{ride_id}/arrived", response_model=RideOut)
async def driver_arrived(ride_id: int, db: Session = Depends(get_db),
                         user: User = Depends(require_role(UserRole.DRIVER, UserRole.MEDIC))):
    ride = db.query(Ride).get(ride_id)
    if not ride or ride.status != RideStatus.ASSIGNED:
        raise HTTPException(409, "Invalid state")
    ride.status = RideStatus.ARRIVED
    ride.arrived_at = datetime.utcnow()
    db.commit(); db.refresh(ride)
    await broker.publish_to_user(ride.rider_id, {"event": "driver_arrived", "ride_id": ride.id})
    return ride


@router.post("/{ride_id}/start", response_model=RideOut)
async def start_ride(ride_id: int, db: Session = Depends(get_db),
                     user: User = Depends(require_role(UserRole.DRIVER, UserRole.MEDIC))):
    ride = db.query(Ride).get(ride_id)
    if not ride or ride.status != RideStatus.ARRIVED:
        raise HTTPException(409, "Invalid state")
    ride.status = RideStatus.IN_PROGRESS
    ride.started_at = datetime.utcnow()
    db.commit(); db.refresh(ride)
    await broker.publish_to_user(ride.rider_id, {"event": "ride_started", "ride_id": ride.id})
    return ride


@router.post("/{ride_id}/complete", response_model=RideOut)
async def complete_ride(ride_id: int, db: Session = Depends(get_db),
                        user: User = Depends(require_role(UserRole.DRIVER, UserRole.MEDIC))):
    ride = db.query(Ride).get(ride_id)
    if not ride or ride.status != RideStatus.IN_PROGRESS:
        raise HTTPException(409, "Invalid state")
    ride.status = RideStatus.COMPLETED
    ride.completed_at = datetime.utcnow()

    # Create payment record
    pay = Payment(ride_id=ride.id, method=ride.payment_method, amount=ride.total_fare,
                  status=PaymentStatus.PENDING if ride.payment_method == PaymentMethod.CASH else PaymentStatus.AUTHORIZED)
    db.add(pay)

    # Free up driver
    driver = db.query(Driver).get(ride.driver_id)
    if driver:
        driver.status = DriverStatus.ONLINE
        driver.total_trips = (driver.total_trips or 0) + 1
    db.commit(); db.refresh(ride)
    await broker.publish_to_user(ride.rider_id, {"event": "ride_completed", "ride_id": ride.id, "fare": ride.total_fare})
    return ride


@router.post("/{ride_id}/cancel", response_model=RideOut)
async def cancel_ride(ride_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    ride = db.query(Ride).get(ride_id)
    if not ride:
        raise HTTPException(404, "Not found")
    if ride.status in {RideStatus.COMPLETED, RideStatus.CANCELLED_BY_RIDER, RideStatus.CANCELLED_BY_DRIVER}:
        raise HTTPException(409, "Already finalized")
    if user.id == ride.rider_id:
        ride.status = RideStatus.CANCELLED_BY_RIDER
    elif ride.driver and ride.driver.user_id == user.id:
        ride.status = RideStatus.CANCELLED_BY_DRIVER
    else:
        raise HTTPException(403, "Not your ride")
    db.commit(); db.refresh(ride)
    return ride


@router.post("/{ride_id}/rate", response_model=RideOut)
def rate_ride(ride_id: int, payload: RideRatingIn, db: Session = Depends(get_db),
              user: User = Depends(current_user)):
    ride = db.query(Ride).get(ride_id)
    if not ride or ride.status != RideStatus.COMPLETED:
        raise HTTPException(409, "Cannot rate")
    if user.id == ride.rider_id:
        ride.rider_rating = payload.rating
        ride.rider_comment = payload.comment
        # update driver rolling avg
        if ride.driver:
            d = ride.driver
            d.rating = round(((d.rating or 5.0) * (d.total_trips or 1) + payload.rating) / ((d.total_trips or 1) + 1), 2)
    db.commit(); db.refresh(ride)
    return ride


@router.get("/me", response_model=list[RideOut])
def my_rides(db: Session = Depends(get_db), user: User = Depends(current_user)):
    q = db.query(Ride)
    if user.role == UserRole.RIDER:
        q = q.filter(Ride.rider_id == user.id)
    elif user.role in {UserRole.DRIVER, UserRole.MEDIC}:
        driver = db.query(Driver).filter(Driver.user_id == user.id).first()
        if driver:
            q = q.filter(Ride.driver_id == driver.id)
    return q.order_by(Ride.requested_at.desc()).limit(50).all()


@router.post("/driver/location")
async def update_driver_location(payload: DriverLocationUpdate,
                                 db: Session = Depends(get_db),
                                 user: User = Depends(require_role(UserRole.DRIVER, UserRole.MEDIC))):
    driver = db.query(Driver).filter(Driver.user_id == user.id).first()
    if not driver:
        raise HTTPException(404, "Driver profile not found")
    driver.last_location = ST_SetSRID(ST_MakePoint(payload.lon, payload.lat), 4326)
    driver.last_location_at = datetime.utcnow()
    db.commit()
    # Push to any active ride's rider
    active = db.query(Ride).filter(Ride.driver_id == driver.id,
                                   Ride.status.in_([RideStatus.ASSIGNED, RideStatus.ARRIVING,
                                                    RideStatus.IN_PROGRESS])).first()
    if active:
        await broker.publish_to_user(active.rider_id, {
            "event": "driver_location", "ride_id": active.id,
            "lat": payload.lat, "lon": payload.lon, "heading": payload.heading,
        })
    return {"ok": True}
