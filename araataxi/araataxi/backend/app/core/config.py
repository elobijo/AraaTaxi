"""AraaTaxi — application configuration."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # ── App
    APP_NAME: str = "AraaTaxi"
    APP_ENV: str = "development"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = True
    SECRET_KEY: str = "change-me-in-production-please-use-a-very-long-random-string"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # ── Database (PostgreSQL + PostGIS)
    DATABASE_URL: str = "postgresql+psycopg2://araa:araa@localhost:5432/araataxi"

    # ── Redis (driver presence, ride queue, pub/sub)
    REDIS_URL: str = "redis://localhost:6379/0"

    # ── OpenStreetMap services (self-hosted or public demo)
    OSRM_URL: str = "https://router.project-osrm.org"           # routing
    NOMINATIM_URL: str = "https://nominatim.openstreetmap.org"  # geocoding
    OSM_TILE_URL: str = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"

    # ── Payment providers
    MTN_MOMO_API_KEY: str = ""
    MTN_MOMO_API_USER: str = ""
    MTN_MOMO_SUBSCRIPTION_KEY: str = ""
    MTN_MOMO_TARGET_ENVIRONMENT: str = "sandbox"  # or "mtnsouthsudan"
    MTN_MOMO_BASE_URL: str = "https://sandbox.momodeveloper.mtn.com"

    ZAIN_CASH_MERCHANT_ID: str = ""
    ZAIN_CASH_SECRET: str = ""
    ZAIN_CASH_BASE_URL: str = "https://api.zaincash.iq"

    STRIPE_API_KEY: str = ""

    # ── SMS / OTP (Africa's Talking — pan-Africa)
    AT_API_KEY: str = ""
    AT_USERNAME: str = "sandbox"

    # ── Pricing (SSP = South Sudanese Pound)
    BASE_FARE_TAXI: float = 1500.0
    PER_KM_TAXI: float = 800.0
    PER_MINUTE_TAXI: float = 100.0
    BASE_FARE_BODA: float = 800.0
    PER_KM_BODA: float = 400.0
    BASE_FARE_AMBULANCE: float = 5000.0
    PER_KM_AMBULANCE: float = 2000.0
    SUBSIDY_AMBULANCE_PCT: float = 0.50  # 50% subsidy via NGO fund

    # ── Geofence (Juba bounding box for MVP)
    JUBA_BBOX: tuple = (31.40, 4.70, 31.80, 5.00)  # (W, S, E, N)

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True, extra="ignore")


settings = Settings()
