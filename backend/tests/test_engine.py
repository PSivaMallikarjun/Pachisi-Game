import random
from fastapi.testclient import TestClient

from app.ai import choose_ai_move
from app.board import get_grid_coord, get_render_coord
from app.engine import (
    apply_pawn_move,
    compute_valid_moves,
    create_initial_game_state,
    perform_cowrie_throw,
    score_cowries,
)
from app.main import app
from app.models import (
    CowrieThrowResult,
    GameMode,
    GamePhase,
    GameRulesConfig,
    PlayerColor,
    SeatConfig,
    TeamMode,
    TurnPhase,
)


def _two_player_state(first_piece_free: bool = True):
    seats = [
        SeatConfig(color=PlayerColor.RED, name="Raju", is_ai=False),
        SeatConfig(color=PlayerColor.YELLOW, name="Priya", is_ai=False),
    ]
    return create_initial_game_state(
        room_id="TEST01",
        mode=GameMode.OFFLINE,
        seats=seats,
        rules=GameRulesConfig(first_piece_free=first_piece_free),
    )


def test_cowrie_scoring_6_and_7():
    assert score_cowries([False] * 6) == (25, "Pachisi! (25)", True)
    assert score_cowries([True] + [False] * 5) == (10, "Dasa! (10)", True)
    assert score_cowries([True] * 2 + [False] * 4) == (2, "Do (2)", False)
    assert score_cowries([True] * 3 + [False] * 3) == (3, "Teen (3)", False)
    assert score_cowries([True] * 4 + [False] * 2) == (4, "Chaar (4)", False)
    assert score_cowries([True] * 5 + [False]) == (5, "Paanch (5)", False)
    assert score_cowries([True] * 6) == (6, "Chhah! (6)", True)

    assert score_cowries([False] * 7) == (7, "Saat! (7)", True)
    assert score_cowries([True] * 5 + [False] * 2) == (25, "Pachisi! (25)", True)
    assert score_cowries([True] * 6 + [False]) == (30, "Tees! (30)", True)


def test_grace_throw_and_max_consecutive_cap():
    state = _two_player_state()
    # Deterministic RNG that always rolls 0 mouth-up (25, grace)
    always_zero_rng = random.Random()
    always_zero_rng.random = lambda: 0.99  # > COWRIE_MOUTH_UP_PROB => False

    r1 = perform_cowrie_throw(state, PlayerColor.RED, rng=always_zero_rng)
    assert r1.value == 25 and r1.is_grace
    assert state.turn_phase == TurnPhase.THROW
    assert state.bonus_throws_remaining == 1

    r2 = perform_cowrie_throw(state, PlayerColor.RED, rng=always_zero_rng)
    assert r2.value == 25
    assert state.turn_phase == TurnPhase.THROW

    # 3rd grace hits max_consecutive_grace=3 -> moves to MOVE phase
    r3 = perform_cowrie_throw(state, PlayerColor.RED, rng=always_zero_rng)
    assert r3.value == 25
    assert state.turn_phase == TurnPhase.MOVE
    assert len(state.pending_throws) == 3


def test_capture_on_unsafe_square_vs_safe_charkha():
    state = _two_player_state()
    # Put Yellow pawn at Red's step 9 = (1, 9) which is NOT a Charkha
    # Yellow's path step for (1, 9):
    yellow_step = None
    for s in range(1, 84):
        if get_grid_coord(PlayerColor.YELLOW, s) == (1, 9):
            yellow_step = s
            break
    assert yellow_step is not None

    state.players[PlayerColor.YELLOW].pawns[0].progress = yellow_step
    state.players[PlayerColor.YELLOW].pawns[0].coord = get_render_coord(PlayerColor.YELLOW, 0, yellow_step)

    # Red pawn at step 6 -> throws 3 -> lands on step 9 = (1, 9)
    state.players[PlayerColor.RED].pawns[0].progress = 6
    state.turn_phase = TurnPhase.MOVE
    throw = CowrieThrowResult(
        throw_id="t1", shells=[True, True, True, False, False, False],
        mouth_up_count=3, value=3, label="Teen (3)", is_grace=False,
    )
    state.pending_throws = [throw]
    state.valid_moves = compute_valid_moves(state, PlayerColor.RED)
    move = next(m for m in state.valid_moves if m.pawn_id == "red-0")
    assert move.will_capture == ["yellow-0"]

    apply_pawn_move(state, PlayerColor.RED, "red-0", "t1")
    assert state.players[PlayerColor.YELLOW].pawns[0].progress == 0
    assert state.players[PlayerColor.RED].captures_made == 1
    # Capture grants bonus throw
    assert state.turn_phase == TurnPhase.THROW
    assert state.turn_order[state.current_turn_index] == PlayerColor.RED

    # Now test Charkha square (1, 6): step 12 for Red
    yellow_charkha_step = None
    for s in range(1, 84):
        if get_grid_coord(PlayerColor.YELLOW, s) == (1, 6):
            yellow_charkha_step = s
            break
    assert yellow_charkha_step is not None
    state.players[PlayerColor.YELLOW].pawns[0].progress = yellow_charkha_step
    state.players[PlayerColor.RED].pawns[0].progress = 9
    state.turn_phase = TurnPhase.MOVE
    state.bonus_throws_remaining = 0
    throw2 = CowrieThrowResult(
        throw_id="t2", shells=[True, True, True, False, False, False],
        mouth_up_count=3, value=3, label="Teen (3)", is_grace=False,
    )
    state.pending_throws = [throw2]
    state.valid_moves = compute_valid_moves(state, PlayerColor.RED)
    move2 = next(m for m in state.valid_moves if m.pawn_id == "red-0")
    assert move2.will_capture == []
    assert move2.is_safe_landing is True


def test_jodi_protection_blocks_capture():
    state = _two_player_state()
    yellow_step = next(s for s in range(1, 84) if get_grid_coord(PlayerColor.YELLOW, s) == (1, 9))
    state.players[PlayerColor.YELLOW].pawns[0].progress = yellow_step
    state.players[PlayerColor.YELLOW].pawns[1].progress = yellow_step

    state.players[PlayerColor.RED].pawns[0].progress = 6
    state.turn_phase = TurnPhase.MOVE
    t = CowrieThrowResult(
        throw_id="t1", shells=[True, True, True, False, False, False],
        mouth_up_count=3, value=3, label="Teen (3)", is_grace=False,
    )
    state.pending_throws = [t]
    state.valid_moves = compute_valid_moves(state, PlayerColor.RED)
    move = next(m for m in state.valid_moves if m.pawn_id == "red-0")
    assert move.will_capture == []


def test_exact_finish_and_victory():
    state = _two_player_state()
    for i in range(3):
        state.players[PlayerColor.RED].pawns[i].progress = 84
    state.players[PlayerColor.RED].finished_count = 3
    state.players[PlayerColor.RED].pawns[3].progress = 81
    state.turn_phase = TurnPhase.MOVE

    # Overshoot (4) should NOT be valid
    t_over = CowrieThrowResult(
        throw_id="tover", shells=[True]*4 + [False]*2,
        mouth_up_count=4, value=4, label="Chaar (4)", is_grace=False,
    )
    state.pending_throws = [t_over]
    assert compute_valid_moves(state, PlayerColor.RED) == []

    # Exact (3) finishes and wins!
    t_exact = CowrieThrowResult(
        throw_id="texact", shells=[True]*3 + [False]*3,
        mouth_up_count=3, value=3, label="Teen (3)", is_grace=False,
    )
    state.pending_throws = [t_exact]
    state.valid_moves = compute_valid_moves(state, PlayerColor.RED)
    best = choose_ai_move(state, PlayerColor.RED)
    assert best.will_finish is True
    apply_pawn_move(state, PlayerColor.RED, best.pawn_id, "texact")
    assert state.phase == GamePhase.FINISHED
    assert state.winner_color == PlayerColor.RED


def test_2v2_teams_mode():
    seats = [
        SeatConfig(color=PlayerColor.RED, name="R", is_ai=False),
        SeatConfig(color=PlayerColor.GREEN, name="G", is_ai=False),
        SeatConfig(color=PlayerColor.YELLOW, name="Y", is_ai=False),
        SeatConfig(color=PlayerColor.BLUE, name="B", is_ai=False),
    ]
    state = create_initial_game_state(
        room_id="TEAM1",
        mode=GameMode.OFFLINE,
        seats=seats,
        rules=GameRulesConfig(team_mode=TeamMode.TEAMS),
    )
    # Red finishes all 4; Yellow still has 1 piece at 81
    for i in range(4):
        state.players[PlayerColor.RED].pawns[i].progress = 84
    state.players[PlayerColor.RED].finished_count = 4
    for i in range(3):
        state.players[PlayerColor.YELLOW].pawns[i].progress = 84
    state.players[PlayerColor.YELLOW].finished_count = 3
    state.players[PlayerColor.YELLOW].pawns[3].progress = 81

    # On Red's turn, Red plays for partner Yellow!
    state.turn_phase = TurnPhase.MOVE
    t = CowrieThrowResult(
        throw_id="twin", shells=[True]*3 + [False]*3,
        mouth_up_count=3, value=3, label="Teen (3)", is_grace=False,
    )
    state.pending_throws = [t]
    state.valid_moves = compute_valid_moves(state, PlayerColor.RED)
    assert len(state.valid_moves) == 1
    assert state.valid_moves[0].pawn_id == "yellow-3"

    apply_pawn_move(state, PlayerColor.RED, "yellow-3", "twin")
    assert state.phase == GamePhase.FINISHED
    assert state.winner_team is not None and "Suryavanshi" in state.winner_team


def test_rest_and_websocket_flow():
    client = TestClient(app)
    res = client.post("/api/rooms/online", json={
        "host_name": "Siva",
        "host_color": "red",
        "host_avatar": "raja",
    })
    assert res.status_code == 200
    data = res.json()
    room_id = data["room_id"]
    host_pid = data["player_id"]

    join_res = client.post(f"/api/rooms/{room_id}/join", json={
        "name": "Ananya",
        "color": "yellow",
        "avatar": "rani",
    })
    assert join_res.status_code == 200
    join_pid = join_res.json()["player_id"]

    start_res = client.post(f"/api/rooms/{room_id}/lobby", json={
        "player_id": host_pid,
        "start_game": True,
    })
    assert start_res.status_code == 200
    assert start_res.json()["state"]["phase"] == "playing"

    with client.websocket_connect(f"/ws/{room_id}?player_id={host_pid}") as ws1, \
         client.websocket_connect(f"/ws/{room_id}?player_id={join_pid}") as ws2:
        init1 = ws1.receive_json()
        init2 = ws2.receive_json()
        assert init1["type"] == "state"
        assert init2["type"] == "state"

        ws1.send_json({"action": "throw_cowries"})
        ev1 = ws1.receive_json()
        ev2 = ws2.receive_json()
        assert ev1["type"] == "cowrie_throw"
        assert ev2["type"] == "cowrie_throw"
        assert ev1["throw"]["value"] == ev2["throw"]["value"]
