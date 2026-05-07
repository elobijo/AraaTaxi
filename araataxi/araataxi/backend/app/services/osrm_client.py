"""OpenStreetMap routing & geocoding client.

Uses public OSRM + Nominatim by default. For production, self-host OSRM
with the Africa OSM extract (geofabrik.de/africa/south-sudan-latest.osm.pbf)
to remove rate limits and dependency on third parties.
"""
from __future__ import annotations
import httpx
from typing import Any
from app.core.config import settings


class OSRMClient:
    def __init__(self):
        self.osrm = settings.OSRM_URL.rstrip("/")
        self.nominatim = settings.NOMINATIM_URL.rstrip("/")
        self.headers = {"User-Agent": f"AraaTaxi/{settings.APP_VERSION} (ops@araataxi.ss)"}

    async def route(self, origin: tuple[float, float], dest: tuple[float, float],
                    profile: str = "driving") -> dict[str, Any]:
        """Compute the optimal route between two lon/lat points.

        Returns: {"distance_km": float, "duration_min": float,
                  "polyline": str, "geometry": dict}
        """
        ox, oy = origin
        dx, dy = dest
        url = f"{self.osrm}/route/v1/{profile}/{ox},{oy};{dx},{dy}"
        params = {
            "overview": "full",
            "geometries": "polyline",
            "steps": "false",
            "alternatives": "false",
        }
        async with httpx.AsyncClient(timeout=15.0, headers=self.headers) as client:
            r = await client.get(url, params=params)
            r.raise_for_status()
            data = r.json()
        if data.get("code") != "Ok" or not data.get("routes"):
            raise ValueError(f"OSRM failed: {data.get('message', 'unknown')}")
        route = data["routes"][0]
        return {
            "distance_km": round(route["distance"] / 1000.0, 3),
            "duration_min": round(route["duration"] / 60.0, 2),
            "polyline": route["geometry"],
        }

    async def geocode(self, query: str, country: str = "ss") -> list[dict[str, Any]]:
        """Forward geocoding via Nominatim. Country defaults to South Sudan (ss)."""
        params = {
            "q": query, "format": "jsonv2", "limit": 8,
            "countrycodes": country, "addressdetails": 1,
        }
        async with httpx.AsyncClient(timeout=15.0, headers=self.headers) as client:
            r = await client.get(f"{self.nominatim}/search", params=params)
            r.raise_for_status()
            return [
                {
                    "display_name": item["display_name"],
                    "lat": float(item["lat"]),
                    "lon": float(item["lon"]),
                    "type": item.get("type"),
                    "importance": item.get("importance"),
                }
                for item in r.json()
            ]

    async def reverse(self, lat: float, lon: float) -> str:
        params = {"lat": lat, "lon": lon, "format": "jsonv2", "zoom": 18}
        async with httpx.AsyncClient(timeout=15.0, headers=self.headers) as client:
            r = await client.get(f"{self.nominatim}/reverse", params=params)
            r.raise_for_status()
            return r.json().get("display_name", f"{lat:.5f}, {lon:.5f}")


osrm_client = OSRMClient()
