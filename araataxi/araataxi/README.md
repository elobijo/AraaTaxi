# 🚕 AraaTaxi — Ride-Hailing & Ambulance Platform for Africa

> **"Araa"** means *"come"* / *"hurry"* in Arabic — fitting for both a taxi and an emergency service.
> Built for South Sudan first, designed to scale across Africa.

AraaTaxi is a full-stack, open-source ride-hailing platform with a unique twist: **integrated ambulance dispatch**. The platform uses **OpenStreetMap (OSM) + OSRM** instead of Google Maps to keep costs near-zero — critical for emerging African markets.

---

## 🌟 Unique Value Proposition

| Feature | Uber / Bolt | **AraaTaxi** |
|---|---|---|
| Standard taxi rides | ✅ | ✅ |
| Boda-boda (motorbike) rides | ❌ | ✅ |
| **Ambulance dispatch (24/7)** | ❌ | ✅ |
| **Hospital partner network** | ❌ | ✅ |
| Mobile money (MTN MoMo, Zain Cash) | Partial | ✅ Native |
| Cash payments | Limited | ✅ First-class |
| Works on 2G/3G networks | ❌ | ✅ Optimized |
| Available in South Sudan | ❌ | ✅ |
| Open-source maps (OSM/OSRM) | ❌ Google Maps | ✅ Zero map costs |
| Arabic + English + Juba Arabic | Partial | ✅ |

---

## 🏗️ Architecture Overview

```
                   ┌──────────────────────────────────────┐
                   │   AraaTaxi Platform (FastAPI Core)   │
                   └──────────────────────────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        │                           │                           │
   ┌────▼────┐               ┌──────▼──────┐             ┌──────▼──────┐
   │  Rider  │               │   Driver    │             │  Hospital / │
   │   App   │               │     App     │             │  Admin Web  │
   │ (RN/PWA)│               │   (RN/PWA)  │             │   (React)   │
   └─────────┘               └─────────────┘             └─────────────┘
        │                           │                           │
        └────────── WebSocket / REST over HTTPS ─────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        │                           │                           │
   ┌────▼────────┐         ┌────────▼────────┐         ┌────────▼────────┐
   │ PostgreSQL  │         │  OSRM Routing   │         │ Payment Gateways│
   │ + PostGIS   │         │  + Nominatim    │         │ MoMo / ZainCash │
   │ (geo data)  │         │  (OpenStreetMap)│         │ Stripe / Cash   │
   └─────────────┘         └─────────────────┘         └─────────────────┘
```

### Tech Stack
- **Backend**: Python 3.11 + FastAPI + SQLAlchemy + Alembic
- **Database**: PostgreSQL 15 + PostGIS (geospatial queries for nearest driver / hospital)
- **Real-time**: WebSockets (driver location stream, ride status, dispatch)
- **Maps**: OpenStreetMap tiles + OSRM (routing) + Nominatim (geocoding) — all self-hostable
- **Cache / Pub-Sub**: Redis (driver presence, ride matching queue)
- **Web Admin**: React + Vite + Leaflet.js + TailwindCSS
- **Mobile**: React Native (Expo) — works as PWA fallback for low-end Android
- **Payments**: MTN MoMo API · Zain Cash · Stripe · Cash on delivery
- **Auth**: JWT + OTP via SMS (Africa's Talking / Twilio)
- **Deployment**: Docker Compose → Kubernetes-ready

---

## 📂 Repository Layout

```
araataxi/
├── backend/              # FastAPI core service
│   ├── app/
│   │   ├── main.py
│   │   ├── core/         # config, security, database
│   │   ├── models/       # SQLAlchemy models
│   │   ├── schemas/      # Pydantic schemas
│   │   ├── api/          # REST endpoints
│   │   ├── services/     # business logic (matching, pricing, dispatch)
│   │   └── ws/           # WebSocket managers
│   ├── alembic/          # DB migrations
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
├── web-admin/            # React admin dashboard (operators, hospitals, fleet)
├── mobile-rider/         # React Native rider app
├── mobile-driver/        # React Native driver/ambulance-medic app
├── deployment/           # docker-compose, k8s manifests, OSRM setup
└── docs/                 # API docs, business plan, roadmap
```

---

## 🚀 Quick Start

```bash
git clone <this-repo> araataxi && cd araataxi
docker compose -f deployment/docker-compose.yml up -d   # API + DB + OSRM + Redis
cd web-admin && npm install && npm run dev              # admin on :5173
cd mobile-rider && npm install && npx expo start        # rider on :19000
cd mobile-driver && npm install && npx expo start       # driver on :19001
```

Default admin credentials:  `admin@araataxi.ss / ChangeMeNow!2026`

---

## 🇸🇸 South Sudan Launch Plan (Phase 1)

1. **Pilot in Juba** — taxi + ambulance, 50 drivers, 3 hospital partners (Juba Teaching Hospital, Al Sabbah, Dr. John Garang Memorial)
2. Mobile money integration: **MTN MoMo + Zain Cash** day-one
3. Driver onboarding in Arabic + English + Juba Arabic
4. **Ambulance subsidy fund** — partner with NGOs (UNICEF, MSF, Red Cross) for free emergency rides for vulnerable groups
5. Expand to **Wau** and **Malakal** in month 6
6. Cross-border to **Uganda (Kampala)** and **Kenya (Nairobi)** in year 2

---

## 📜 License
MIT — fork it, ship it, save lives.
