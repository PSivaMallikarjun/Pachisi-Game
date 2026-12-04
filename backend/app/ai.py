from __future__ import annotations

from app.board import TOTAL_STEPS, get_grid_coord, is_charkha
from app.models import GameState, PlayerColor, ValidMoveOption


def choose_ai_move(state: GameState, actor_color: PlayerColor) -> ValidMoveOption:
    """Score valid moves heuristically so AI bots play smart, authentic Pachisi."""
    if not state.valid_moves:
        raise ValueError("No valid moves available for AI.")

    def score_move(m: ValidMoveOption) -> float:
        score = 0.0

        # Highest priority: winning / reaching home Charkoni
        if m.will_finish:
            score += 120.0

        # Capturing opponent pieces is huge (plus grants a bonus throw)
        if m.will_capture:
            score += 95.0 * len(m.will_capture)

        # Entering a new piece onto the board
        if m.from_progress == 0:
            score += 42.0

        # Landing on a safe Charkha square or private home stretch
        if m.is_safe_landing:
            score += 36.0

        # Entering private home stretch (steps 77..83)
        if m.from_progress < 77 <= m.to_progress < TOTAL_STEPS:
            score += 55.0

        # Prefer advancing pieces that are further along (to bring them home safely)
        score += m.to_progress * 0.35

        # Slight bonus if escaping an unsafe square
        curr_coord = get_grid_coord(actor_color, m.from_progress)
        if 1 <= m.from_progress <= 76 and not is_charkha(curr_coord):
            score += 10.0

        return score

    return max(state.valid_moves, key=score_move)
