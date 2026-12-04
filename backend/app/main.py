from __future__ import annotations

from typing import Optional
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.models import (
    CreateOfflineRoomRequest,
    CreateOnlineRoomRequest,
    GamePhase,
    JoinOnlineRoomRequest,
    UpdateLobbyConfigRequest,
)
from app.room_manager import room_manager

app = FastAPI(
    title="Pachisi 3D API",
    description="Authoritative backend & WebSocket multiplayer server for the ancient Indian game of Pachisi.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health_check() -> dict:
    return {"status": "ok", "active_rooms": len(room_manager.rooms)}


@app.post("/api/rooms/online")
async def create_online_room(req: CreateOnlineRoomRequest) -> dict:
    session, player_id = room_manager.create_online_room(req)
    return {
        "room_id": session.state.room_id,
        "player_id": player_id,
        "state": session.state.model_dump(mode="json"),
    }


@app.post("/api/rooms/offline")
async def create_offline_room(req: CreateOfflineRoomRequest) -> dict:
    try:
        session, player_id = room_manager.create_offline_room(req)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {
        "room_id": session.state.room_id,
        "player_id": player_id,
        "state": session.state.model_dump(mode="json"),
    }


@app.post("/api/rooms/{room_id}/join")
async def join_online_room(room_id: str, req: JoinOnlineRoomRequest) -> dict:
    try:
        session, player_id = await room_manager.join_online_room(room_id, req)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {
        "room_id": session.state.room_id,
        "player_id": player_id,
        "state": session.state.model_dump(mode="json"),
    }


@app.post("/api/rooms/{room_id}/lobby")
async def update_lobby(room_id: str, req: UpdateLobbyConfigRequest) -> dict:
    try:
        state = await room_manager.update_lobby(room_id, req)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"state": state.model_dump(mode="json")}


@app.get("/api/rooms/{room_id}")
async def get_room_state(room_id: str) -> dict:
    session = room_manager.get_room(room_id)
    if not session:
        raise HTTPException(status_code=404, detail="Room not found.")
    return {"state": session.state.model_dump(mode="json")}


@app.websocket("/ws/{room_id}")
async def room_websocket(
    websocket: WebSocket,
    room_id: str,
    player_id: Optional[str] = Query(default=None),
) -> None:
    session = room_manager.get_room(room_id)
    if not session:
        await websocket.close(code=4004, reason="Room not found")
        return

    await websocket.accept()
    session.sockets[websocket] = player_id

    # Mark player connected if matching player_id
    if player_id:
        for p in session.state.players.values():
            if p.player_id == player_id:
                p.connected = True
                break

    await websocket.send_json({
        "type": "state",
        "state": session.state.model_dump(mode="json"),
    })
    if session.state.phase == GamePhase.PLAYING:
        room_manager.ensure_ai_runner(session)

    try:
        while True:
            payload = await websocket.receive_json()
            try:
                await room_manager.handle_ws_message(session, player_id, payload)
            except ValueError as exc:
                await websocket.send_json({"type": "error", "message": str(exc)})
    except WebSocketDisconnect:
        session.sockets.pop(websocket, None)
        if player_id:
            still_connected = player_id in session.sockets.values()
            if not still_connected:
                for p in session.state.players.values():
                    if p.player_id == player_id:
                        p.connected = False
                        break
            await room_manager.broadcast_state(session)
