from __future__ import annotations

from typing import Dict, List, Optional, Tuple
from app.models import PlayerColor

GridCoord = Tuple[int, int]

COLOR_TO_ARM: Dict[PlayerColor, int] = {
    PlayerColor.RED: 0,     # South (+Z)
    PlayerColor.GREEN: 1,   # East (+X)
    PlayerColor.YELLOW: 2,  # North (-Z)
    PlayerColor.BLUE: 3,    # West (-X)
}

ARM_TO_COLOR: Dict[int, PlayerColor] = {v: k for k, v in COLOR_TO_ARM.items()}


def rotate_ccw(coord: GridCoord, times: int) -> GridCoord:
    """Rotate (gx, gz) counter-clockwise by 90 degrees `times` times.
    In X-right, Z-down coordinates, 90° CCW is (gx, gz) -> (gz, -gx).
    """
    gx, gz = coord
    for _ in range(times % 4):
        gx, gz = gz, -gx
    return (gx, gz)


def _build_arm0_path() -> List[GridCoord]:
    """Build the 83 on-board grid steps (indices 1..83) for Arm 0 (South, +Z).
    Index 0 is Charkoni start, index 84 is Charkoni finish.
    """
    path: List[GridCoord] = []

    # 1..8: Outward along South center column (gx=0, gz=2..9)
    for gz in range(2, 10):
        path.append((0, gz))

    # 9..16: Inward along South East-side column (gx=1, gz=9..2)
    for gz in range(9, 1, -1):
        path.append((1, gz))

    # 17..24: Outward along East South-side column (gx=2..9, gz=1)
    for gx in range(2, 10):
        path.append((gx, 1))

    # 25: East tip center
    path.append((9, 0))

    # 26..33: Inward along East North-side column (gx=9..2, gz=-1)
    for gx in range(9, 1, -1):
        path.append((gx, -1))

    # 34..41: Outward along North East-side column (gx=1, gz=-2..-9)
    for gz in range(-2, -10, -1):
        path.append((1, gz))

    # 42: North tip center
    path.append((0, -9))

    # 43..50: Inward along North West-side column (gx=-1, gz=-9..-2)
    for gz in range(-9, -1):
        path.append((-1, gz))

    # 51..58: Outward along West North-side column (gx=-2..-9, gz=-1)
    for gx in range(-2, -10, -1):
        path.append((gx, -1))

    # 59: West tip center
    path.append((-9, 0))

    # 60..67: Inward along West South-side column (gx=-9..-2, gz=1)
    for gx in range(-9, -1):
        path.append((gx, 1))

    # 68..75: Outward along South West-side column (gx=-1, gz=2..9)
    for gz in range(2, 10):
        path.append((-1, gz))

    # 76..83: Inward along South center column returning home (gx=0, gz=9..2)
    for gz in range(9, 1, -1):
        path.append((0, gz))

    assert len(path) == 83, f"Expected 83 path steps, got {len(path)}"
    return path


_ARM0_PATH: List[GridCoord] = _build_arm0_path()

# Precompute 83-step path for each PlayerColor (index 0 in list = progress 1)
PLAYER_PATHS: Dict[PlayerColor, List[GridCoord]] = {
    color: [rotate_ccw(c, arm) for c in _ARM0_PATH]
    for color, arm in COLOR_TO_ARM.items()
}

# 12 Traditional Charkha (Safe Castle) squares: row 5th from Charkoni (coord ±6) across all 3 cols of each arm
_ARM0_CHARKHAS: List[GridCoord] = [(-1, 6), (0, 6), (1, 6)]
CHARKHA_COORDS: set[GridCoord] = {
    rotate_ccw(c, arm)
    for arm in range(4)
    for c in _ARM0_CHARKHAS
}

TOTAL_STEPS = 84  # 0 = start Charkoni, 1..83 = track, 84 = finished Charkoni


def get_grid_coord(color: PlayerColor, progress: int) -> Optional[GridCoord]:
    """Return integer (gx, gz) for progress 1..83, or None if in start/finished Charkoni."""
    if 1 <= progress <= 83:
        return PLAYER_PATHS[color][progress - 1]
    return None


def get_render_coord(color: PlayerColor, pawn_index: int, progress: int) -> List[float]:
    """Return exact [x, z] floating-point board coordinate for a pawn."""
    if 1 <= progress <= 83:
        gx, gz = PLAYER_PATHS[color][progress - 1]
        return [float(gx), float(gz)]

    # Resting positions inside the 3x3 Charkoni center (each arm owns one triangular quadrant)
    arm = COLOR_TO_ARM[color]
    if progress == 0:
        # Waiting in outer edge of player's Charkoni quadrant
        offsets = [
            (-0.72, 1.02),
            (-0.24, 1.15),
            (0.24, 1.15),
            (0.72, 1.02),
        ]
    else:
        # Finished (progress == 84) - nestled near inner Charkoni mandala
        offsets = [
            (-0.48, 0.56),
            (-0.16, 0.68),
            (0.16, 0.68),
            (0.48, 0.56),
        ]
    ox, oz = offsets[pawn_index % 4]
    # Rotate float offset CCW by arm * 90°
    for _ in range(arm):
        ox, oz = oz, -ox
    return [round(ox, 3), round(oz, 3)]


def is_charkha(coord: Optional[GridCoord]) -> bool:
    return coord is not None and coord in CHARKHA_COORDS


def is_opponent_capture_immune(color: PlayerColor, progress: int) -> bool:
    """Private home-stretch (progress 77..83) cannot be reached by opponents anyway,
    and Charkha squares are safe for everyone.
    """
    if progress <= 0 or progress >= 84:
        return True
    coord = get_grid_coord(color, progress)
    return is_charkha(coord)
