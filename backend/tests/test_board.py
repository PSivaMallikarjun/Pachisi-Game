from app.board import (
    CHARKHA_COORDS,
    PLAYER_PATHS,
    get_grid_coord,
    is_charkha,
    rotate_ccw,
)
from app.models import PlayerColor


def test_path_lengths_and_adjacency():
    for color, path in PLAYER_PATHS.items():
        assert len(path) == 83
        # Verify every consecutive step is adjacent (Manhattan distance 1 or Charkoni corner diagonal sqrt(2))
        for i in range(len(path) - 1):
            x1, z1 = path[i]
            x2, z2 = path[i + 1]
            dx = abs(x2 - x1)
            dz = abs(z2 - z1)
            assert (dx, dz) in {(1, 0), (0, 1), (1, 1)}, (
                f"{color} step {i+1} {path[i]} -> {i+2} {path[i+1]} not adjacent"
            )


def test_90_degree_ccw_symmetry():
    for step in range(1, 84):
        c_red = get_grid_coord(PlayerColor.RED, step)
        c_green = get_grid_coord(PlayerColor.GREEN, step)
        c_yellow = get_grid_coord(PlayerColor.YELLOW, step)
        c_blue = get_grid_coord(PlayerColor.BLUE, step)
        assert c_red is not None
        assert rotate_ccw(c_red, 1) == c_green
        assert rotate_ccw(c_red, 2) == c_yellow
        assert rotate_ccw(c_red, 3) == c_blue


def test_charkha_count_and_symmetry():
    assert len(CHARKHA_COORDS) == 12
    assert is_charkha((0, 6))
    assert is_charkha((6, 0))
    assert is_charkha((0, -6))
    assert is_charkha((-6, 0))
    assert not is_charkha((0, 9))
