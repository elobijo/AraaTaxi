# AraaTaxi REST API · v0.1

Base URL: `http://localhost:8000/api/v1`  ·  Auth: `Authorization: Bearer <jwt>`

## Auth
| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/auth/register` | phone, full_name, password?, role | UserOut |
| POST | `/auth/login` | phone, password | TokenResponse |
| POST | `/auth/otp/request` | phone | `{sent: true, debug_code_dev_only}` |
| POST | `/auth/otp/verify` | phone, code | TokenResponse |
| GET  | `/auth/me` | — | UserOut |

## Rides
| Method | Path | Description |
|---|---|---|
| POST | `/rides/quote` | Get fare + distance + ETA + polyline (OSRM) |
| POST | `/rides/request` | Create a ride; matching engine pages nearest drivers |
| POST | `/rides/{id}/accept` | Driver accepts |
| POST | `/rides/{id}/arrived` | Driver arrived at pickup |
| POST | `/rides/{id}/start` | Trip starts (passenger on board) |
| POST | `/rides/{id}/complete` | Trip ends; payment row created |
| POST | `/rides/{id}/cancel` | Either party cancels |
| POST | `/rides/{id}/rate` | Rider rates 1-5 |
| GET  | `/rides/me` | Last 50 rides for current user |
| POST | `/rides/driver/location` | Driver pings GPS (every 5s) |

## Emergency / Ambulance
| Method | Path | Description |
|---|---|---|
| POST | `/emergency/request` | Triage + dispatch + hospital routing in one call |
| GET  | `/emergency/hospitals` | List partner hospitals + capabilities |

## Admin
| Method | Path | Description |
|---|---|---|
| GET  | `/admin/dashboard` | Live ops KPIs |
| GET  | `/admin/drivers` | Fleet listing with last-known locations |
| POST | `/admin/drivers/{id}/approve` | Approve onboarding |
| POST | `/admin/hospitals/seed` | Seed 5 Juba hospitals (one-shot) |

## WebSockets
| Path | Purpose |
|---|---|
| `/ws/rider?token=…` | Rider receives `ride_assigned`, `driver_arrived`, `driver_location`, `ride_completed` |
| `/ws/driver?token=…` | Driver receives `ride_offer`, `emergency_dispatch` |
| `/ws/hospital/{id}?token=…` | Hospital receives `incoming_patient` (ER prep alert) |

## Example: book a taxi (curl)
```bash
TOKEN="<jwt>"
curl -X POST http://localhost:8000/api/v1/rides/quote \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"pickup":{"lat":4.8517,"lon":31.5825},"dropoff":{"lat":4.8783,"lon":31.5705},"ride_type":"taxi"}'
```

## Example: dispatch an ambulance
```bash
curl -X POST http://localhost:8000/api/v1/emergency/request \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "incident_location": {"lat":4.8517,"lon":31.5825},
    "incident_address": "Konyo Konyo Market, Juba",
    "landmark": "Near the blue gate, opposite the bakery",
    "condition": "obstetric",
    "consciousness": "alert",
    "breathing": "labored",
    "bleeding": true,
    "patient_age": 28,
    "request_subsidy": true
  }'
```
