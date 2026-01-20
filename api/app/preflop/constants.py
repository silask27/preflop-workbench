# api/app/preflop/constants.py
from __future__ import annotations

from typing import Dict, Iterable, List, Literal, Tuple

# -----------------------------
# Seat model (9-max, action order)
# -----------------------------

Position = Literal[
    "UTG",
    "UTG+1",
    "UTG+2",
    "LJ",
    "HJ",
    "CO",
    "BTN",
    "SB",
    "BB",
]

POSITIONS: Tuple[Position, ...] = (
    "UTG",
    "UTG+1",
    "UTG+2",
    "LJ",
    "HJ",
    "CO",
    "BTN",
    "SB",
    "BB",
)

EP_POSITIONS: Tuple[Position, ...] = ("UTG", "UTG+1", "UTG+2")
MP_POSITIONS: Tuple[Position, ...] = ("LJ", "HJ")
LP_POSITIONS: Tuple[Position, ...] = ("CO", "BTN")
BLIND_POSITIONS: Tuple[Position, ...] = ("SB", "BB")

PositionGroup = Literal["EP", "MP", "LP", "BLINDS"]

POSITION_GROUP: Dict[Position, PositionGroup] = {
    "UTG": "EP",
    "UTG+1": "EP",
    "UTG+2": "EP",
    "LJ": "MP",
    "HJ": "MP",
    "CO": "LP",
    "BTN": "LP",
    "SB": "BLINDS",
    "BB": "BLINDS",
}


# -----------------------------
# Hand grid (13x13 matrix tokens)
# -----------------------------

Rank = Literal["A", "K", "Q", "J", "T", "9", "8", "7", "6", "5", "4", "3", "2"]

RANKS: Tuple[Rank, ...] = (
    "A",
    "K",
    "Q",
    "J",
    "T",
    "9",
    "8",
    "7",
    "6",
    "5",
    "4",
    "3",
    "2",
)

HandToken = str  # e.g. "AA", "AKs", "AKo"


def hand_token_at(row_rank: Rank, col_rank: Rank) -> HandToken:
    """
    Standard 13x13 chart token mapping:

    - Diagonal: pairs ("AA", "KK", ...)
    - Above diagonal: suited ("AKs", "QJs", ...)
    - Below diagonal: offsuit ("AKo", "QJo", ...)

    We use rows/cols ordered by RANKS (A..2).
    """
    if row_rank == col_rank:
        return f"{row_rank}{col_rank}"

    ri = RANKS.index(row_rank)
    ci = RANKS.index(col_rank)

    if ri < ci:
        # above diagonal => suited, high rank first
        return f"{row_rank}{col_rank}s"
    else:
        # below diagonal => offsuit, high rank first
        return f"{col_rank}{row_rank}o"


def build_hand_grid() -> List[List[HandToken]]:
    """Returns a 13x13 grid of tokens in display order."""
    grid: List[List[HandToken]] = []
    for r in RANKS:
        row: List[HandToken] = []
        for c in RANKS:
            row.append(hand_token_at(r, c))
        grid.append(row)
    return grid


HAND_GRID: List[List[HandToken]] = build_hand_grid()

ALL_HAND_TOKENS: Tuple[HandToken, ...] = tuple(
    token for row in HAND_GRID for token in row
)


# -----------------------------
# Scenario types + allowed tile cycles
# -----------------------------

ScenarioType = Literal[
    "RFI",
    "ISO",
    "3BET",
    "SQUEEZE",
    "3BET_DEFEND",
    "BB_DEFEND",
]

TileAction = Literal["FOLD", "CALL", "RAISE"]

# This controls what actions a tile is allowed to cycle through in the UI.
# (You described these exact rules in the spec.)
SCENARIO_TILE_CYCLE: Dict[ScenarioType, Tuple[TileAction, ...]] = {
    # RFI: Fold <-> Raise
    "RFI": ("FOLD", "RAISE"),
    # ISO: Fold <-> Limp/Call <-> Raise
    "ISO": ("FOLD", "CALL", "RAISE"),
    # 3Bet: Fold <-> Call <-> 3Bet
    "3BET": ("FOLD", "CALL", "RAISE"),
    # Squeeze: Fold <-> Call <-> Squeeze
    "SQUEEZE": ("FOLD", "CALL", "RAISE"),
    # 3Bet Defend: Fold <-> Call <-> 4Bet
    "3BET_DEFEND": ("FOLD", "CALL", "RAISE"),
    # BB Defend: Fold <-> Call <-> 3Bet
    "BB_DEFEND": ("FOLD", "CALL", "RAISE"),
}

# UI helper: green action label depends on scenario type
GREEN_ACTION_LABEL: Dict[ScenarioType, str] = {
    "RFI": "—",
    "ISO": "Limp/Overlimp",
    "3BET": "Call (Flat)",
    "SQUEEZE": "Call",
    "3BET_DEFEND": "Call",
    "BB_DEFEND": "Call",
}


# -----------------------------
# Token normalization helpers
# -----------------------------

def normalize_token(token: str) -> str:
    """
    Cleans up tokens coming from human-entered lists:
    - trims whitespace
    - removes fancy quotes
    """
    t = token.strip()
    t = t.replace("“", '"').replace("”", '"').replace("’", "'")
    t = t.strip('"').strip("'").strip()
    return t


def normalize_tokens(tokens: Iterable[str]) -> List[str]:
    out: List[str] = []
    for tok in tokens:
        t = normalize_token(tok)
        if t:
            out.append(t)
    return out


def is_valid_token(token: str) -> bool:
    """Returns True if token is one of the 169 chart tokens."""
    return token in ALL_HAND_TOKENS
