from __future__ import annotations

from enum import Enum
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class PlayerColor(str, Enum):
    RED = "red"       # Arm 0 - South (+Z)
    GREEN = "green"   # Arm 1 - East (+X)
    YELLOW = "yellow" # Arm 2 - North (-Z)
    BLUE = "blue"     # Arm 3 - West (-X)


class AvatarStyle(str, Enum):
    RAJA = "raja"           # Royal turban with jewel
    RANI = "rani"           # Royal crown & veil
    SENAPATI = "senapati"   # Warrior crest
    VIDUSHAKA = "vidushaka" # Scholar / courtier cap


class GameMode(str, Enum):
    ONLINE = "online"
    OFFLINE = "offline"


class TeamMode(str, Enum):
    FFA = "ffa"       # Free-for-all (first to get all 4 pieces home wins)
    TEAMS = "teams"   # 2v2 Teams (Red+Yellow vs Green+Blue)


class GamePhase(str, Enum):
    LOBBY = "lobby"
    PLAYING = "playing"
    FINISHED = "finished"


class TurnPhase(str, Enum):
    THROW = "throw"   # Current player needs to throw cowries
    MOVE = "move"     # Current player has pending throw(s) to assign to pieces


class SeatConfig(BaseModel):
    color: PlayerColor
    name: str = Field(..., min_length=1, max_length=24)
    is_ai: bool = False
    avatar: AvatarStyle = AvatarStyle.RAJA


class GameRulesConfig(BaseModel):
    cowrie_count: Literal[6, 7] = 6
    first_piece_free: bool = True   # 1st pawn can enter on any throw; others need grace (6, 10, 25 / 7, 12, 30)
    team_mode: TeamMode = TeamMode.FFA
    max_consecutive_grace: int = 3  # Classic Teen-Trik cap to avoid infinite loops
    jodi_protection: bool = True    # 2+ own pawns stacked on same cell cannot be captured by single pawn


class PawnState(BaseModel):
    id: str                         # e.g. "red-0"
    color: PlayerColor
    index: int                      # 0..3
    progress: int = 0               # 0 = in start Charkoni, 1..83 = on path, 84 = finished home
    coord: List[float]              # [gx, gz] for rendering (includes home/charkoni resting coords)


class PlayerState(BaseModel):
    player_id: str
    color: PlayerColor
    name: str
    avatar: AvatarStyle
    is_ai: bool = False
    is_host: bool = False
    connected: bool = True
    seat_order: int
    pawns: List[PawnState]
    finished_count: int = 0
    captures_made: int = 0


class CowrieThrowResult(BaseModel):
    throw_id: str
    shells: List[bool]              # True = mouth-up (slit visible), False = mouth-down
    mouth_up_count: int
    value: int
    label: str                      # e.g. "Pachisi!", "Dasa!", "Teen"
    is_grace: bool                  # Grants bonus throw + allows entering piece from start
    used: bool = False


class ValidMoveOption(BaseModel):
    pawn_id: str
    throw_id: str
    from_progress: int
    to_progress: int
    will_capture: List[str] = Field(default_factory=list)
    will_finish: bool = False
    is_safe_landing: bool = False


class GameEvent(BaseModel):
    id: str
    timestamp: float
    kind: Literal["info", "throw", "move", "capture", "grace", "win", "emote"]
    color: Optional[PlayerColor] = None
    message: str


class GameState(BaseModel):
    room_id: str
    mode: GameMode
    phase: GamePhase
    rules: GameRulesConfig
    players: Dict[PlayerColor, PlayerState]
    turn_order: List[PlayerColor]
    current_turn_index: int = 0
    turn_phase: TurnPhase = TurnPhase.THROW
    pending_throws: List[CowrieThrowResult] = Field(default_factory=list)
    last_throw: Optional[CowrieThrowResult] = None
    consecutive_grace_count: int = 0
    bonus_throws_remaining: int = 0
    valid_moves: List[ValidMoveOption] = Field(default_factory=list)
    winner_color: Optional[PlayerColor] = None
    winner_team: Optional[str] = None
    turn_number: int = 1
    events: List[GameEvent] = Field(default_factory=list)


# --- REST Request Schemas ---

class CreateOnlineRoomRequest(BaseModel):
    host_name: str = Field(..., min_length=1, max_length=24)
    host_color: PlayerColor = PlayerColor.RED
    host_avatar: AvatarStyle = AvatarStyle.RAJA
    rules: GameRulesConfig = Field(default_factory=GameRulesConfig)


class JoinOnlineRoomRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=24)
    color: Optional[PlayerColor] = None
    avatar: AvatarStyle = AvatarStyle.RANI


class CreateOfflineRoomRequest(BaseModel):
    seats: List[SeatConfig] = Field(..., min_length=2, max_length=4)
    rules: GameRulesConfig = Field(default_factory=GameRulesConfig)


class UpdateLobbyConfigRequest(BaseModel):
    player_id: str
    rules: Optional[GameRulesConfig] = None
    add_ai_color: Optional[PlayerColor] = None
    remove_color: Optional[PlayerColor] = None
    start_game: bool = False
