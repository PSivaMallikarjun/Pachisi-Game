from __future__ import annotations

import asyncio
import random
import string
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Set
from fastapi import WebSocket

from app.ai import choose_ai_move
from app.board import get_render_coord
from app.engine import (
    STANDARD_COLOR_ORDER,
    append_event,
    apply_pawn_move,
    create_initial_game_state,
    create_pawns_for_color,
    get_current_player,
    perform_cowrie_throw,
)
from app.models import (
    AvatarStyle,
    CreateOfflineRoomRequest,
    CreateOnlineRoomRequest,
    GameMode,
    GamePhase,
    GameRulesConfig,
    GameState,
    JoinOnlineRoomRequest,
    PlayerColor,
    PlayerState,
    SeatConfig,
    TeamMode,
    TurnPhase,
    UpdateLobbyConfigRequest,
)


def _generate_room_code(existing: Set[str]) -> str:
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(100):
        code = "".join(random.choice(chars) for _ in range(6))
        if code not in existing:
            return code
    return "".join(random.choice(chars) for _ in range(8))


@dataclass
class RoomSession:
    state: GameState
    sockets: Dict[WebSocket, Optional[str]] = field(default_factory=dict)  # ws -> player_id
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    ai_task: Optional[asyncio.Task] = None
    created_at: float = field(default_factory=time.time)


class RoomManager:
    def __init__(self) -> None:
        self.rooms: Dict[str, RoomSession] = {}

    def get_room(self, room_id: str) -> Optional[RoomSession]:
        return self.rooms.get(room_id.upper())

    def create_online_room(self, req: CreateOnlineRoomRequest) -> tuple[RoomSession, str]:
        room_id = _generate_room_code(set(self.rooms.keys()))
        host_seat = SeatConfig(
            color=req.host_color,
            name=req.host_name.strip(),
            is_ai=False,
            avatar=req.host_avatar,
        )
        state = create_initial_game_state(
            room_id=room_id,
            mode=GameMode.ONLINE,
            seats=[host_seat],
            rules=req.rules,
            phase=GamePhase.LOBBY,
        )
        host_pid = state.players[req.host_color].player_id
        append_event(state, "info", f"{req.host_name} created room {room_id}.", req.host_color)
        session = RoomSession(state=state)
        self.rooms[room_id] = session
        return session, host_pid

    def create_offline_room(self, req: CreateOfflineRoomRequest) -> tuple[RoomSession, str]:
        colors = [s.color for s in req.seats]
        if len(set(colors)) != len(colors):
            raise ValueError("Each player seat must have a unique color.")

        room_id = _generate_room_code(set(self.rooms.keys()))
        state = create_initial_game_state(
            room_id=room_id,
            mode=GameMode.OFFLINE,
            seats=req.seats,
            rules=req.rules,
            phase=GamePhase.PLAYING,
        )
        first_color = state.turn_order[0]
        local_pid = state.players[first_color].player_id
        session = RoomSession(state=state)
        self.rooms[room_id] = session
        return session, local_pid

    async def join_online_room(self, room_id: str, req: JoinOnlineRoomRequest) -> tuple[RoomSession, str]:
        session = self.get_room(room_id)
        if not session:
            raise ValueError("Room not found.")

        async with session.lock:
            state = session.state
            if state.mode != GameMode.ONLINE:
                raise ValueError("Cannot join an offline local game.")
            if state.phase != GamePhase.LOBBY:
                raise ValueError("Game has already started.")

            taken = set(state.players.keys())
            available = [c for c in STANDARD_COLOR_ORDER if c not in taken]
            if not available:
                raise ValueError("Room is full (4 players max).")

            chosen_color = req.color if (req.color and req.color in available) else available[0]
            new_seat = SeatConfig(
                color=chosen_color,
                name=req.name.strip(),
                is_ai=False,
                avatar=req.avatar,
            )

            # Rebuild ordered players/turn_order
            seats = [
                SeatConfig(color=p.color, name=p.name, is_ai=p.is_ai, avatar=p.avatar)
                for p in state.players.values()
            ] + [new_seat]
            ordered = sorted(seats, key=lambda s: STANDARD_COLOR_ORDER.index(s.color))

            existing_pids = {c: p.player_id for c, p in state.players.items()}
            existing_hosts = {c: p.is_host for c, p in state.players.items()}

            import uuid
            new_pid = f"p-{chosen_color.value}-{uuid.uuid4().hex[:6]}"
            existing_pids[chosen_color] = new_pid
            existing_hosts[chosen_color] = False

            new_players: Dict[PlayerColor, PlayerState] = {}
            new_order: List[PlayerColor] = []
            for idx, s in enumerate(ordered):
                new_players[s.color] = PlayerState(
                    player_id=existing_pids[s.color],
                    color=s.color,
                    name=s.name,
                    avatar=s.avatar,
                    is_ai=s.is_ai,
                    is_host=existing_hosts[s.color],
                    connected=True,
                    seat_order=idx,
                    pawns=create_pawns_for_color(s.color),
                )
                new_order.append(s.color)

            state.players = new_players
            state.turn_order = new_order
            append_event(state, "info", f"{new_seat.name} joined as {chosen_color.value.title()}.", chosen_color)

        await self.broadcast_state(session)
        return session, new_pid

    async def update_lobby(self, room_id: str, req: UpdateLobbyConfigRequest) -> GameState:
        session = self.get_room(room_id)
        if not session:
            raise ValueError("Room not found.")

        async with session.lock:
            state = session.state
            host = next((p for p in state.players.values() if p.is_host), None)
            if not host or host.player_id != req.player_id:
                raise ValueError("Only the room host can update lobby settings.")
            if state.phase != GamePhase.LOBBY:
                raise ValueError("Game already started.")

            if req.rules is not None:
                state.rules = req.rules.model_copy()

            if req.add_ai_color is not None and req.add_ai_color not in state.players:
                import uuid
                ai_names = {
                    PlayerColor.RED: "Bot Vikram",
                    PlayerColor.GREEN: "Bot Meera",
                    PlayerColor.YELLOW: "Bot Chanakya",
                    PlayerColor.BLUE: "Bot Tara",
                }
                ai_avatars = {
                    PlayerColor.RED: AvatarStyle.SENAPATI,
                    PlayerColor.GREEN: AvatarStyle.RANI,
                    PlayerColor.YELLOW: AvatarStyle.VIDUSHAKA,
                    PlayerColor.BLUE: AvatarStyle.RAJA,
                }
                c = req.add_ai_color
                state.players[c] = PlayerState(
                    player_id=f"bot-{c.value}-{uuid.uuid4().hex[:4]}",
                    color=c,
                    name=ai_names[c],
                    avatar=ai_avatars[c],
                    is_ai=True,
                    is_host=False,
                    connected=True,
                    seat_order=STANDARD_COLOR_ORDER.index(c),
                    pawns=create_pawns_for_color(c),
                )
                state.turn_order = sorted(state.players.keys(), key=lambda col: STANDARD_COLOR_ORDER.index(col))
                for idx, col in enumerate(state.turn_order):
                    state.players[col].seat_order = idx
                append_event(state, "info", f"Added AI player {ai_names[c]} ({c.value.title()}).", c)

            if req.remove_color is not None and req.remove_color in state.players:
                target = state.players[req.remove_color]
                if target.is_host:
                    raise ValueError("Cannot remove the host.")
                del state.players[req.remove_color]
                state.turn_order = sorted(state.players.keys(), key=lambda col: STANDARD_COLOR_ORDER.index(col))
                for idx, col in enumerate(state.turn_order):
                    state.players[col].seat_order = idx
                append_event(state, "info", f"Removed {target.name} from the table.")

            if req.start_game:
                if len(state.players) < 2:
                    raise ValueError("At least 2 players are required to start.")
                if state.rules.team_mode == TeamMode.TEAMS and len(state.players) != 4:
                    state.rules.team_mode = TeamMode.FFA
                state.phase = GamePhase.PLAYING
                state.current_turn_index = 0
                state.turn_phase = TurnPhase.THROW
                first_p = get_current_player(state)
                append_event(state, "info", f"Match started! {first_p.name} goes first.", first_p.color)

        await self.broadcast_state(session)
        if state.phase == GamePhase.PLAYING:
            self.ensure_ai_runner(session)
        return state

    def _resolve_actor_color(self, state: GameState, player_id: Optional[str]) -> PlayerColor:
        current = get_current_player(state)
        if state.mode == GameMode.OFFLINE:
            # In offline pass-and-play mode, the local client controls any non-AI seat
            if current.is_ai:
                raise ValueError("Wait for the AI bot to finish its turn.")
            return current.color

        if not player_id:
            raise ValueError("Missing player_id.")
        actor = next((p for p in state.players.values() if p.player_id == player_id), None)
        if not actor:
            raise ValueError("Player not found in this room.")
        if actor.color != current.color:
            raise ValueError("It is not your turn.")
        return actor.color

    async def handle_ws_message(self, session: RoomSession, player_id: Optional[str], payload: dict) -> None:
        action = payload.get("action")
        if action == "throw_cowries":
            async with session.lock:
                actor_color = self._resolve_actor_color(session.state, player_id)
                throw_res = perform_cowrie_throw(session.state, actor_color)
                state_dump = session.state.model_dump(mode="json")

            await self.broadcast_json(session, {
                "type": "cowrie_throw",
                "color": actor_color.value,
                "throw": throw_res.model_dump(mode="json"),
                "state": state_dump,
            })
            self.ensure_ai_runner(session)

        elif action == "move_pawn":
            pawn_id = payload.get("pawn_id")
            throw_id = payload.get("throw_id")
            if not pawn_id or not throw_id:
                raise ValueError("pawn_id and throw_id are required.")

            async with session.lock:
                actor_color = self._resolve_actor_color(session.state, player_id)
                move_res = apply_pawn_move(session.state, actor_color, pawn_id, throw_id)
                state_dump = session.state.model_dump(mode="json")

            await self.broadcast_json(session, {
                "type": "pawn_move",
                "color": actor_color.value,
                "move": move_res.model_dump(mode="json"),
                "state": state_dump,
            })
            self.ensure_ai_runner(session)

        elif action == "emote":
            text = str(payload.get("message", "")).strip()[:80]
            if not text:
                return
            async with session.lock:
                sender = next((p for p in session.state.players.values() if p.player_id == player_id), None)
                sender_name = sender.name if sender else "Player"
                sender_color = sender.color if sender else None
                append_event(session.state, "emote", f"{sender_name}: {text}", sender_color)
                state_dump = session.state.model_dump(mode="json")
            await self.broadcast_json(session, {"type": "state", "state": state_dump})

        elif action == "rematch":
            async with session.lock:
                state = session.state
                if state.mode == GameMode.ONLINE:
                    sender = next((p for p in state.players.values() if p.player_id == player_id), None)
                    if not sender or not sender.is_host:
                        raise ValueError("Only the host can start a rematch.")
                for color, p in state.players.items():
                    p.pawns = create_pawns_for_color(color)
                    p.finished_count = 0
                    p.captures_made = 0
                state.phase = GamePhase.PLAYING
                state.current_turn_index = 0
                state.turn_phase = TurnPhase.THROW
                state.pending_throws = []
                state.last_throw = None
                state.consecutive_grace_count = 0
                state.bonus_throws_remaining = 0
                state.valid_moves = []
                state.winner_color = None
                state.winner_team = None
                state.turn_number = 1
                first_p = get_current_player(state)
                append_event(state, "info", f"Rematch started! {first_p.name} goes first.", first_p.color)
                state_dump = state.model_dump(mode="json")

            await self.broadcast_json(session, {"type": "state", "state": state_dump})
            self.ensure_ai_runner(session)

    def ensure_ai_runner(self, session: RoomSession) -> None:
        if session.ai_task and not session.ai_task.done():
            return
        if session.state.phase != GamePhase.PLAYING:
            return
        current = get_current_player(session.state)
        if not current.is_ai:
            return
        session.ai_task = asyncio.create_task(self._run_ai_turns(session))

    async def _run_ai_turns(self, session: RoomSession) -> None:
        try:
            while session.state.phase == GamePhase.PLAYING:
                current = get_current_player(session.state)
                if not current.is_ai:
                    break

                if session.state.turn_phase == TurnPhase.THROW:
                    await asyncio.sleep(0.95)
                    async with session.lock:
                        if session.state.phase != GamePhase.PLAYING:
                            break
                        cur = get_current_player(session.state)
                        if not cur.is_ai or session.state.turn_phase != TurnPhase.THROW:
                            continue
                        throw_res = perform_cowrie_throw(session.state, cur.color)
                        state_dump = session.state.model_dump(mode="json")
                    await self.broadcast_json(session, {
                        "type": "cowrie_throw",
                        "color": cur.color.value,
                        "throw": throw_res.model_dump(mode="json"),
                        "state": state_dump,
                    })
                    # Pause so 3D cowrie toss animation plays out clearly
                    await asyncio.sleep(1.35)

                elif session.state.turn_phase == TurnPhase.MOVE:
                    await asyncio.sleep(0.7)
                    async with session.lock:
                        if session.state.phase != GamePhase.PLAYING:
                            break
                        cur = get_current_player(session.state)
                        if not cur.is_ai or session.state.turn_phase != TurnPhase.MOVE:
                            continue
                        if not session.state.valid_moves:
                            break
                        chosen = choose_ai_move(session.state, cur.color)
                        move_res = apply_pawn_move(session.state, cur.color, chosen.pawn_id, chosen.throw_id)
                        state_dump = session.state.model_dump(mode="json")
                    await self.broadcast_json(session, {
                        "type": "pawn_move",
                        "color": cur.color.value,
                        "move": move_res.model_dump(mode="json"),
                        "state": state_dump,
                    })
                    await asyncio.sleep(0.85)
        except asyncio.CancelledError:
            pass
        except Exception as exc:
            print(f"[AI Runner Error] room={session.state.room_id}: {exc}")

    async def broadcast_state(self, session: RoomSession) -> None:
        await self.broadcast_json(session, {
            "type": "state",
            "state": session.state.model_dump(mode="json"),
        })

    async def broadcast_json(self, session: RoomSession, data: dict) -> None:
        dead: List[WebSocket] = []
        for ws in list(session.sockets.keys()):
            try:
                await ws.send_json(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            session.sockets.pop(ws, None)


room_manager = RoomManager()
