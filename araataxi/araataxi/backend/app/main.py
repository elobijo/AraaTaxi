"""AraaTaxi FastAPI entrypoint."""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.core.config import settings
from app.core.database import engine, Base
from app.api import auth, rides, emergency, admin
from app.ws import routes as ws_routes


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure PostGIS extension; create tables (use Alembic in real deploy)
    with engine.begin() as conn:
        try:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
        except Exception:
            pass
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    version=settings.APP_VERSION,
    description="""
    🚕 AraaTaxi — ride-hailing + ambulance dispatch for Africa.

    Built on FastAPI · PostGIS · OpenStreetMap · OSRM · Redis · WebSockets.
    Launch market: South Sudan (Juba pilot).
    """,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PREFIX = "/api/v1"
app.include_router(auth.router, prefix=PREFIX)
app.include_router(rides.router, prefix=PREFIX)
app.include_router(emergency.router, prefix=PREFIX)
app.include_router(admin.router, prefix=PREFIX)
app.include_router(ws_routes.router)


@app.get("/")
def root():
    return {
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "tagline": "Araa — come, hurry. Ride or ambulance, one tap.",
        "docs": "/docs",
        "country": "🇸🇸 South Sudan (pilot) → 🌍 Pan-African",
    }


@app.get("/health")
def health():
    return {"status": "ok"}
