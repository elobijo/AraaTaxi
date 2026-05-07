# AraaTaxi Quickstart

## 1) Backend (FastAPI + PostGIS)

```bash
cd araataxi
cp backend/.env.example backend/.env

# Spin up Postgres+PostGIS, Redis, OSRM, FastAPI, Admin in one go
docker compose -f deployment/docker-compose.yml up -d

# (Optional, recommended for production routing in South Sudan):
bash deployment/scripts/init-osrm.sh
```

Once up:
- API docs (Swagger UI): http://localhost:8000/docs
- Web admin: http://localhost:5173

## 2) Seed demo data

```bash
# Register an admin
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"phone":"+211921000000","full_name":"Ops Admin","password":"admin123","role":"admin"}'

# Login → grab the token
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"+211921000000","password":"admin123"}' | jq -r .access_token)

# Seed the 5 Juba partner hospitals
curl -X POST http://localhost:8000/api/v1/admin/hospitals/seed \
  -H "Authorization: Bearer $TOKEN"
```

## 3) Run the mobile apps

```bash
cd mobile-rider && npm install && npx expo start
# Press 'a' for Android emulator or scan QR with Expo Go on your phone

cd ../mobile-driver && npm install && npx expo start
```

## 4) End-to-end demo flow

1. **Driver app** — sign in with phone, toggle "Online", grant location permissions.
2. **Rider app** — sign in with another phone, tap **Taxi**, search "Juba Teaching Hospital", get quote, confirm.
3. The **driver app** receives an offer modal — tap *Accept*.
4. Watch the rider's map update in real time as the driver moves (WebSocket → live polyline).
5. Tap *Arrived* → *Start trip* → *Complete* on the driver side.
6. **Try the emergency flow**: rider taps the red 🚨 banner, fills triage form, taps DISPATCH AMBULANCE → ALS-equipped driver receives the priority offer.

## 5) Production checklist

- [ ] Run `bash deployment/scripts/init-osrm.sh` to self-host OSRM with the South Sudan PBF (removes rate limits)
- [ ] Replace public Nominatim with self-hosted (or Pelias) once volume > 1 req/s
- [ ] Configure `.env` with real MTN MoMo, Zain Cash, Stripe, Africa's Talking keys
- [ ] Set up Alembic migrations (replace `Base.metadata.create_all` in `app/main.py`)
- [ ] Use Redis pub/sub for WebSocket fan-out across multiple API instances
- [ ] Add CDN + nginx in front; force HTTPS with Let's Encrypt
- [ ] Wire up Sentry + Prometheus/Grafana
- [ ] EAS build the mobile apps for Android (`eas build -p android`)
