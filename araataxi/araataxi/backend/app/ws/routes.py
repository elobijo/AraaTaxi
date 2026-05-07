"""WebSocket endpoints — riders, drivers and hospital ER dashboards subscribe here."""
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, HTTPException
from app.core.security import decode_token
from app.ws.manager import broker

router = APIRouter()


def _auth(token: str) -> dict:
    payload = decode_token(token)
    if not payload:
        raise HTTPException(401, "Bad token")
    return payload


@router.websocket("/ws/rider")
async def ws_rider(ws: WebSocket, token: str = Query(...)):
    payload = _auth(token)
    user_id = int(payload["sub"])
    await broker.connect_user(user_id, ws)
    try:
        while True:
            await ws.receive_text()  # heartbeat / ignored
    except WebSocketDisconnect:
        await broker.disconnect(ws)


@router.websocket("/ws/driver")
async def ws_driver(ws: WebSocket, token: str = Query(...)):
    payload = _auth(token)
    user_id = int(payload["sub"])
    await broker.connect_driver(user_id, ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        await broker.disconnect(ws)


@router.websocket("/ws/hospital/{hospital_id}")
async def ws_hospital(ws: WebSocket, hospital_id: int, token: str = Query(...)):
    _auth(token)
    await broker.connect_hospital(hospital_id, ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        await broker.disconnect(ws)
