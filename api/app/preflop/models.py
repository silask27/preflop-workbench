# api/app/preflop/models.py
from __future__ import annotations

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field

from .constants import Position, ScenarioType, TileAction


# -----------------------------
# Cast / Action Log
# -----------------------------

ActionVerb = Literal[
    "FOLD",
    "LIMP",
    "OPEN",
    "CALL",
    "3BET",
    "4BET",
    "SQUEEZE",
    "TO_ACT",
]


class CastActor(BaseModel):
    """
    One seat in the Before Hero / After Hero list.
    """
    pos: Position

    name: str
    archetype: str

    # Each player has their own stack size (bb)
    stack_bb: int

    # UI-friendly action label displayed as a badge
    # e.g. "FOLD", "LIMP", "OPEN 3.5x", "CALL", "3BET 10x", "TO ACT"
    action: str

    # Optional structured fields (nice later for consistent formatting)
    verb: Optional[ActionVerb] = None
    size_x: Optional[float] = None  # open/3bet size multiplier (e.g. 3.5, 10.0)


# -----------------------------
# Matrix Models
# -----------------------------

class MatrixState(BaseModel):
    """
    Current actions for all hand tokens.
    """
    allowed_actions: List[TileAction] = Field(default_factory=list)

    # token -> action (FOLD/CALL/RAISE)
    default_actions: Dict[str, TileAction] = Field(default_factory=dict)
    current_actions: Dict[str, TileAction] = Field(default_factory=dict)


class MatrixDelta(BaseModel):
    """
    Delta information vs default overlay.
    """
    added: List[str] = Field(default_factory=list)
    removed: List[str] = Field(default_factory=list)
    changed: List[str] = Field(default_factory=list)


# -----------------------------
# Rep Models
# -----------------------------

class ScenarioMeta(BaseModel):
    """
    Header details the top bar needs.
    NOTE: There is no singular effective stack. Each player has their own stack.
    """
    scenario_type: ScenarioType
    hero_pos: Position

    # Hero is always deep (150–500bb)
    hero_stack_bb: int

    # Optional sizing context (used when scenario includes opens/3bets)
    open_size_x: Optional[float] = None
    threebet_size_x: Optional[float] = None

    # Which chart family snapped
    chart_family_id: Optional[str] = None


class PreflopRep(BaseModel):
    """
    Full payload for a single training rep.
    """
    rep_id: str
    meta: ScenarioMeta
    prompt: str

    before_hero: List[CastActor] = Field(default_factory=list)
    after_hero: List[CastActor] = Field(default_factory=list)

    matrix: MatrixState
    delta: Optional[MatrixDelta] = None


# -----------------------------
# Submit Models
# -----------------------------

class PreflopSubmitIn(BaseModel):
    rep_id: str
    meta: ScenarioMeta

    # full map is simplest/safest
    current_actions: Dict[str, TileAction] = Field(default_factory=dict)

    delta: Optional[MatrixDelta] = None
    notes: Optional[str] = None

    # NEW: if set, the next generated rep is restricted to this scenario group
    next_scenario_type: Optional[ScenarioType] = None


class PreflopSubmitOut(BaseModel):
    ok: bool = True
    saved_rep_id: str
