"""WebSocket connection broker — drivers, riders, hospital ER dashboards."""
from __future__ import annotations
import asyncio
import json
from collections import defaultdict
from typing import Any
from fastapi import WebSocket


class ConnectionBroker:
    """In-process pub/sub. For multi-instance deployments, swap to Redis pub/sub."""
    def __init__(self):
        self._user: dict[int, set[WebSocket]] = defaultdict(set)
        self._driver: dict[int, set[WebSocket]] = defaultdict(set)
        self._hospital: dict[int, set[WebSocket]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def connect_user(self, user_id: int, ws: WebSocket):
        await ws.accept()
        async with self._lock:
            self._user[user_id].add(ws)

    async def connect_driver(self, user_id: int, ws: WebSocket):
        await ws.accept()
        async with self._lock:
            self._driver[user_id].add(ws)

    async def connect_hospital(self, hospital_id: int, ws: WebSocket):
        await ws.accept()
        async with self._lock:
            self._hospital[hospital_id].add(ws)

    async def disconnect(self, ws: WebSocket):
        async with self._lock:
            for bucket in (self._user, self._driver, self._hospital):
                for k in list(bucket):
                    bucket[k].discard(ws)
                    if not bucket[k]:
                        bucket.pop(k, None)

    async def _send_many(self, sockets: set[WebSocket], data: Any):
        msg = json.dumps(data, default=str)
        dead = []
        for ws in list(sockets):
            try:
                await ws.send_text(msg)
            except Exception:
                dead.append(ws)
        for ws in dead:
            sockets.discard(ws)

    async def publish_to_user(self, user_id: int, data: Any):
        await self._send_many(self._user.get(user_id, set()), data)

    async def publish_to_driver(self, user_id: int, data: Any):
        await self._send_many(self._driver.get(user_id, set()), data)

    async def publish_to_hospital(self, hospital_id: int, data: Any):
        await self._send_many(self._hospital.get(hospital_id, set()), data)


broker = ConnectionBroker()
