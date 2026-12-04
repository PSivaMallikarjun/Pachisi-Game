from __future__ import annotations

import random
import time
import uuid
from typing import Dict, List, Optional, Tuple

from app.board import (
    TOTAL_STEPS,
    get_grid_coord,
    get_render_coord,
    is_charkha,
)
from app.models import (
    CowrieThrowResult,
    GameEvent,
    GameMode,
    GamePhase,
    GameRulesConfig,
    GameState,
    PawnState,
    PlayerColor,
    PlayerState,
    SeatConfig,
    TeamMode,
    TurnPhase,
    ValidMoveOption,
)

# Standard seat ordering clockwise/counter-clockwise around the cross:
# Red (South) -> Green (East) -> Yellow (North) -> Blue (West)
STANDARD_COLOR_ORDER: List[PlayerColor] = [
    PlayerColor.RED,
    PlayerColor.GREEN,
    PlayerColor.YELLOW,
    PlayerColor.BLUE,
]

TEAM_PARTNER: Dict[PlayerColor, PlayerColor] = {
    PlayerColor.RED: PlayerColor.YELLOW,
    PlayerColor.YELLOW: PlayerColor.RED,
    PlayerColor.GREEN: PlayerColor.BLUE,
    PlayerColor.BLUE: PlayerColor.GREEN,
}

TEAM_NAMES: Dict[PlayerColor, str] = {
    PlayerColor.RED: "Suryavanshi (Red & Yellow)",
    PlayerColor.YELLOW: "Suryavanshi (Red & Yellow)",
    PlayerColor.GREEN: "Chandravanshi (Green & Blue)",
    PlayerColor.BLUE: "Chandravanshi (Green & Blue)",
}

# Mouth-up probability for a real cowrie shell (~44% mouth-up)
COWRIE_MOUTH_UP_PROB = 0.44


def _make_event(kind: str, message: str, color: Optional[PlayerColor] = None) -> GameEvent:
    return GameEvent(
        id=uuid.uuid4().hex[:8],
        timestamp=time.time(),
        kind=kind,  # type: ignore[arg-type]
        color=color,
        message=message,
    )


def append_event(state: GameState, kind: str, message: str, color: Optional[PlayerColor] = None) -> None:
    state.events.append(_make_event(kind, message, color))
    if len(state.events) > 60:
        state.events = state.events[-60:]


def create_pawns_for_color(color: PlayerColor) -> List[PawnState]:
    return [
        PawnState(
            id=f"{color.value}-{i}",
            color=color,
            index=i,
            progress=0,
            coord=get_render_coord(color, i, 0),
        )
        for i in range(4)
    ]


def create_initial_game_state(
    room_id: str,
    mode: GameMode,
    seats: List[SeatConfig],
    rules: GameRulesConfig,
    host_player_id: Optional[str] = None,
    phase: GamePhase = GamePhase.PLAYING,
) -> GameState:
    ordered_seats = sorted(seats, key=lambda s: STANDARD_COLOR_ORDER.index(s.color))
    players: Dict[PlayerColor, PlayerState] = {}
    turn_order: List[PlayerColor] = []

    for idx, seat in enumerate(ordered_seats):
        pid = host_player_id if (idx == 0 and host_player_id) else f"p-{seat.color.value}-{uuid.uuid4().hex[:6]}"
        players[seat.color] = PlayerState(
            player_id=pid,
            color=seat.color,
            name=seat.name,
            avatar=seat.avatar,
            is_ai=seat.is_ai,
            is_host=(idx == 0),
            connected=True,
            seat_order=idx,
            pawns=create_pawns_for_color(seat.color),
        )
        turn_order.append(seat.color)

    # Team mode requires 4 players
    effective_rules = rules.model_copy()
    if effective_rules.team_mode == TeamMode.TEAMS and len(players) != 4:
        effective_rules.team_mode = TeamMode.FFA

    state = GameState(
        room_id=room_id,
        mode=mode,
        phase=phase,
        rules=effective_rules,
        players=players,
        turn_order=turn_order,
        current_turn_index=0,
        turn_phase=TurnPhase.THROW,
    )
    if phase == GamePhase.PLAYING and turn_order:
        first_player = players[turn_order[0]]
        append_event(state, "info", f"Game started! {first_player.name}'s turn to throw cowries.", first_player.color)
    return state


def score_cowries(shells: List[bool]) -> Tuple[int, str, bool]:
    """Convert cowrie mouth-up booleans into (value, label, is_grace)."""
    count = len(shells)
    up = sum(1 for s in shells if s)
    if count == 6:
        table: Dict[int, Tuple[int, str, bool]] = {
            0: (25, "Pachisi! (25)", True),
            1: (10, "Dasa! (10)", True),
            2: (2, "Do (2)", False),
            3: (3, "Teen (3)", False),
            4: (4, "Chaar (4)", False),
            5: (5, "Paanch (5)", False),
            6: (6, "Chhah! (6)", True),
        }
    else:
        # 7 cowries traditional rules
        table = {
            0: (7, "Saat! (7)", True),
            1: (10, "Dasa! (10)", True),
            2: (2, "Do (2)", False),
            3: (3, "Teen (3)", False),
            4: (4, "Chaar (4)", False),
            5: (25, "Pachisi! (25)", True),
            6: (30, "Tees! (30)", True),
            7: (12, "Baara! (12)", True),
        }
    return table[up]


def roll_cowrie_shells(cowrie_count: int, rng: Optional[random.Random] = None) -> CowrieThrowResult:
    r = rng or random
    shells = [r.random() < COWRIE_MOUTH_UP_PROB for _ in range(cowrie_count)]
    up = sum(1 for s in shells if s)
    value, label, is_grace = score_cowries(shells)
    return CowrieThrowResult(
        throw_id=uuid.uuid4().hex[:8],
        shells=shells,
        mouth_up_count=up,
        value=value,
        label=label,
        is_grace=is_grace,
        used=False,
    )


def get_current_player(state: GameState) -> PlayerState:
    color = state.turn_order[state.current_turn_index]
    return state.players[color]


def _are_teammates(state: GameState, c1: PlayerColor, c2: PlayerColor) -> bool:
    if c1 == c2:
        return True
    if state.rules.team_mode == TeamMode.TEAMS and len(state.players) == 4:
        return TEAM_PARTNER[c1] == c2
    return False


def _get_controllable_color(state: GameState, actor_color: PlayerColor) -> PlayerColor:
    """In 2v2 Team mode, if a player finished all 4 pawns, they move their partner's pawns."""
    actor = state.players[actor_color]
    if actor.finished_count < 4:
        return actor_color
    if state.rules.team_mode == TeamMode.TEAMS and len(state.players) == 4:
        partner_color = TEAM_PARTNER[actor_color]
        if state.players[partner_color].finished_count < 4:
            return partner_color
    return actor_color


def _find_capturable_pawns(
    state: GameState,
    mover_color: PlayerColor,
    dest_coord: Tuple[int, int],
) -> List[PawnState]:
    if is_charkha(dest_coord):
        return []

    by_color: Dict[PlayerColor, List[PawnState]] = {}
    for color, player in state.players.items():
        if _are_teammates(state, mover_color, color):
            continue
        for pawn in player.pawns:
            if 1 <= pawn.progress <= 83:
                p_coord = get_grid_coord(color, pawn.progress)
                if p_coord == dest_coord:
                    by_color.setdefault(color, []).append(pawn)

    capturable: List[PawnState] = []
    for color, opp_pawns in by_color.items():
        if state.rules.jodi_protection and len(opp_pawns) >= 2:
            # Protected Jodi pair cannot be captured by a single pawn
            continue
        capturable.extend(opp_pawns)
    return capturable


def compute_valid_moves(state: GameState, actor_color: PlayerColor) -> List[ValidMoveOption]:
    if state.phase != GamePhase.PLAYING or state.turn_phase != TurnPhase.MOVE:
        return []

    target_color = _get_controllable_color(state, actor_color)
    player = state.players[target_color]
    all_at_start = all(p.progress == 0 for p in player.pawns)

    options: List[ValidMoveOption] = []
    for throw in state.pending_throws:
        if throw.used:
            continue
        for pawn in player.pawns:
            if pawn.progress >= TOTAL_STEPS:
                continue

            if pawn.progress == 0:
                can_enter = throw.is_grace or (state.rules.first_piece_free and all_at_start)
                if not can_enter:
                    continue
                to_progress = throw.value
            else:
                to_progress = pawn.progress + throw.value

            if to_progress > TOTAL_STEPS:
                continue

            will_finish = to_progress == TOTAL_STEPS
            dest_coord = get_grid_coord(target_color, to_progress)
            capturable = _find_capturable_pawns(state, target_color, dest_coord) if dest_coord else []
            safe_landing = will_finish or is_charkha(dest_coord) or to_progress >= 77

            options.append(
                ValidMoveOption(
                    pawn_id=pawn.id,
                    throw_id=throw.throw_id,
                    from_progress=pawn.progress,
                    to_progress=to_progress,
                    will_capture=[p.id for p in capturable],
                    will_finish=will_finish,
                    is_safe_landing=safe_landing,
                )
            )
    return options


def _advance_turn(state: GameState) -> None:
    state.pending_throws = []
    state.valid_moves = []
    state.consecutive_grace_count = 0
    state.bonus_throws_remaining = 0
    state.turn_phase = TurnPhase.THROW
    state.turn_number += 1

    num_players = len(state.turn_order)
    for _ in range(num_players):
        state.current_turn_index = (state.current_turn_index + 1) % num_players
        next_color = state.turn_order[state.current_turn_index]
        next_player = state.players[next_color]
        if next_player.finished_count < 4:
            return
        if state.rules.team_mode == TeamMode.TEAMS and len(state.players) == 4:
            partner = state.players[TEAM_PARTNER[next_color]]
            if partner.finished_count < 4:
                return


def _check_victory(state: GameState, mover_color: PlayerColor) -> bool:
    player = state.players[mover_color]
    if player.finished_count < 4:
        return False

    if state.rules.team_mode == TeamMode.TEAMS and len(state.players) == 4:
        partner_color = TEAM_PARTNER[mover_color]
        partner = state.players[partner_color]
        if partner.finished_count == 4:
            state.phase = GamePhase.FINISHED
            state.winner_color = mover_color
            state.winner_team = TEAM_NAMES[mover_color]
            state.valid_moves = []
            append_event(state, "win", f"{state.winner_team} won the Pachisi match!", mover_color)
            return True
        return False

    state.phase = GamePhase.FINISHED
    state.winner_color = mover_color
    state.valid_moves = []
    append_event(state, "win", f"{player.name} won the Pachisi match!", mover_color)
    return True


def perform_cowrie_throw(
    state: GameState,
    actor_color: PlayerColor,
    rng: Optional[random.Random] = None,
) -> CowrieThrowResult:
    if state.phase != GamePhase.PLAYING:
        raise ValueError("Game is not currently playing.")
    current = get_current_player(state)
    if current.color != actor_color:
        raise ValueError("It is not your turn.")
    if state.turn_phase != TurnPhase.THROW:
        raise ValueError("You must move a piece before throwing again.")

    if state.bonus_throws_remaining > 0:
        state.bonus_throws_remaining -= 1

    result = roll_cowrie_shells(state.rules.cowrie_count, rng=rng)
    state.last_throw = result
    state.pending_throws.append(result)

    if result.is_grace:
        state.consecutive_grace_count += 1
        if state.consecutive_grace_count < state.rules.max_consecutive_grace:
            state.bonus_throws_remaining += 1
            append_event(
                state,
                "grace",
                f"{current.name} threw {result.label} — Grace! Throw again!",
                actor_color,
            )
            # Stay in THROW phase so player accumulates bonus throws cleanly
            return result
        else:
            append_event(
                state,
                "throw",
                f"{current.name} threw {result.label} (max grace streak reached).",
                actor_color,
            )
    else:
        append_event(
            state,
            "throw",
            f"{current.name} threw {result.label}.",
            actor_color,
        )

    # Check if more bonus throws remain (e.g. from a previous capture)
    if state.bonus_throws_remaining > 0:
        return result

    # Transition to MOVE phase and compute valid moves
    state.turn_phase = TurnPhase.MOVE
    state.valid_moves = compute_valid_moves(state, actor_color)

    if not state.valid_moves:
        append_event(
            state,
            "info",
            f"No valid moves for {current.name}. Turn passes.",
            actor_color,
        )
        _advance_turn(state)

    return result


def apply_pawn_move(
    state: GameState,
    actor_color: PlayerColor,
    pawn_id: str,
    throw_id: str,
) -> ValidMoveOption:
    if state.phase != GamePhase.PLAYING:
        raise ValueError("Game is not currently playing.")
    current = get_current_player(state)
    if current.color != actor_color:
        raise ValueError("It is not your turn.")
    if state.turn_phase != TurnPhase.MOVE:
        raise ValueError("Throw the cowries first.")

    matching = [m for m in state.valid_moves if m.pawn_id == pawn_id and m.throw_id == throw_id]
    if not matching:
        raise ValueError("Invalid move selected.")
    chosen = matching[0]

    # Mark throw used
    for t in state.pending_throws:
        if t.throw_id == throw_id:
            t.used = True
            break

    target_color = _get_controllable_color(state, actor_color)
    target_player = state.players[target_color]
    pawn = next(p for p in target_player.pawns if p.id == pawn_id)

    pawn.progress = chosen.to_progress
    pawn.coord = get_render_coord(target_color, pawn.index, pawn.progress)

    # Handle captures
    captured_names: List[str] = []
    if chosen.will_capture:
        for cap_id in chosen.will_capture:
            cap_color_str, cap_idx_str = cap_id.split("-")
            cap_color = PlayerColor(cap_color_str)
            cap_idx = int(cap_idx_str)
            opp_pawn = state.players[cap_color].pawns[cap_idx]
            opp_pawn.progress = 0
            opp_pawn.coord = get_render_coord(cap_color, opp_pawn.index, 0)
            captured_names.append(state.players[cap_color].name)

        current.captures_made += len(chosen.will_capture)
        state.bonus_throws_remaining += 1
        append_event(
            state,
            "capture",
            f"{current.name} captured {', '.join(set(captured_names))}'s piece! +1 Bonus Throw!",
            actor_color,
        )

    if chosen.will_finish:
        target_player.finished_count = sum(1 for p in target_player.pawns if p.progress >= TOTAL_STEPS)
        if not chosen.will_capture:
            state.bonus_throws_remaining += 1
        append_event(
            state,
            "move",
            f"{target_player.name}'s piece reached Charkoni Home! ({target_player.finished_count}/4)",
            target_color,
        )
        if _check_victory(state, target_color):
            return chosen
    elif not chosen.will_capture:
        action_word = "entered the board" if chosen.from_progress == 0 else f"moved to step {chosen.to_progress}"
        append_event(state, "move", f"{target_player.name}'s piece {action_word}.", target_color)

    # Check remaining unused throws
    state.valid_moves = compute_valid_moves(state, actor_color)
    if state.valid_moves:
        return chosen

    # No more valid moves with remaining throws
    if state.bonus_throws_remaining > 0:
        state.pending_throws = [t for t in state.pending_throws if not t.used]
        state.pending_throws = []
        state.valid_moves = []
        state.consecutive_grace_count = 0
        state.turn_phase = TurnPhase.THROW
        append_event(state, "info", f"{current.name} gets a bonus throw!", actor_color)
    else:
        _advance_turn(state)

    return chosen
