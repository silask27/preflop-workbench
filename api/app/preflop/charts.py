# api/app/preflop/charts.py
from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Iterable, List, Literal, Optional, Set, Tuple

from .constants import ALL_HAND_TOKENS, normalize_tokens, is_valid_token

TileAction = Literal["FOLD", "CALL", "RAISE"]


@dataclass(frozen=True)
class ChartFamily:
    """
    One of the 15 canonical default chart families.

    We only store Raise + Call (if any).
    Everything else is implicitly Fold.
    """
    id: str
    label: str
    raise_tokens: Tuple[str, ...]
    call_tokens: Tuple[str, ...] = ()

    def raise_set(self) -> Set[str]:
        return set(self.raise_tokens)

    def call_set(self) -> Set[str]:
        return set(self.call_tokens)


# -----------------------------
# Helpers
# -----------------------------

def _uniq(tokens: Iterable[str]) -> Tuple[str, ...]:
    """Deduplicate but preserve order."""
    seen: Set[str] = set()
    out: List[str] = []
    for t in tokens:
        if t in seen:
            continue
        seen.add(t)
        out.append(t)
    return tuple(out)


def _make_chart(
    *,
    chart_id: str,
    label: str,
    raise_tokens: List[str],
    call_tokens: Optional[List[str]] = None,
) -> ChartFamily:
    r = _uniq(normalize_tokens(raise_tokens))
    c = _uniq(normalize_tokens(call_tokens or []))

    # Ensure no overlaps (Raise wins if accidentally duplicated)
    overlap = set(r) & set(c)
    if overlap:
        c = tuple([t for t in c if t not in overlap])

    return ChartFamily(
        id=chart_id,
        label=label,
        raise_tokens=r,
        call_tokens=c,
    )


def validate_chart(chart: ChartFamily, strict: bool = True) -> List[str]:
    """
    Returns list of invalid tokens (not in the 169-token grid).
    If strict=True, raises ValueError if any invalid tokens exist.
    """
    invalid: List[str] = []
    for t in list(chart.raise_tokens) + list(chart.call_tokens):
        if not is_valid_token(t):
            invalid.append(t)

    if strict and invalid:
        raise ValueError(f"[charts] Chart {chart.id} has invalid tokens: {invalid}")
    return invalid


def build_default_actions_for_all_tokens(chart: ChartFamily) -> Dict[str, TileAction]:
    """
    Returns a full 169-token action map:
      - tokens in chart.raise_tokens => RAISE
      - tokens in chart.call_tokens => CALL
      - everything else => FOLD
    """
    out: Dict[str, TileAction] = {t: "FOLD" for t in ALL_HAND_TOKENS}

    for t in chart.call_tokens:
        out[t] = "CALL"
    for t in chart.raise_tokens:
        out[t] = "RAISE"

    return out


# -----------------------------
# 15 canonical chart families
# -----------------------------

# RFI (3)
RFI_EP = _make_chart(
    chart_id="rfi_ep",
    label="RFI — EP (UTG/UTG+1/UTG+2)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
        "88", "ATs", "KQs", "77", "KJs", "QJs", "KTs", "QTs", "JTs",
    ],
)

RFI_MP = _make_chart(
    chart_id="rfi_mp",
    label="RFI — MP (LJ/HJ)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
        "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
        "66", "A8s", "QTs", "JTs", "KJo", "A7s", "A5s", "K9s", "A4s",
        "A6s", "55", "Q9s", "A3s", "J9s", "T9s",
        "A2s", "44",
    ],
)

RFI_LP = _make_chart(
    chart_id="rfi_lp",
    label="RFI — LP (CO/BTN)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
        "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
        "ATo", "66", "A8s", "QTs", "JTs", "KJo", "A7s", "A5s", "K9s", "A4s",
        "A6s", "55", "Q9s", "A3s", "J9s", "KTo", "QJo", "A9o", "T9s", "K8s",
        "A2s", "K7s", "44", "A8o", "QTo", "Q8s", "JTo", "J8s", "K6s", "98s",
        "T8s", "K5s", "A7o", "K4s", "K9o", "A5o", "33", "K3s", "A4o", "Q9o",
        "87s", "Q7s", "T7s", "Q6s", "K2s", "J7s", "A6o", "97s", "Q5s", "J9o",
        "T9o", "22", "Q4s", "76s", "86s", "96s", "J6s", "J5s", "Q3s", "Q2s",
        "T6s", "65s", "75s",
    ],
)

# ISO (3)
ISO_MP_VS_EP_LIMPS = _make_chart(
    chart_id="iso_mp_vs_ep_limps",
    label="ISO — Hero MP vs EP Limp(s) (LJ/HJ vs UTG/UTG+1/UTG+2)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
        "88", "ATs", "KQs", "KJs", "QJs", "KTs",
    ],
)

ISO_LP_VS_MP_LIMPS = _make_chart(
    chart_id="iso_lp_vs_mp_limps",
    label="ISO — Hero LP vs MP Limp(s) (CO/BTN vs LJ/HJ)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
        "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
        "66", "A8s", "QTs", "JTs", "A7s", "A5s", "K9s", "A4s", "Q9s", "J9s",
        "T9s",
    ],
)

ISO_SB_VS_LP_LIMPS = _make_chart(
    chart_id="iso_sb_vs_lp_limps",
    label="ISO — Hero SB vs LP Limp(s) (SB vs CO/BTN)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
        "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
        "66", "A8s", "QTs", "JTs", "A7s", "A5s", "K9s", "A4s", "Q9s", "J9s",
        "T9s",
    ],
    call_tokens=[
        "22", "33", "44", "55", "A2s", "A3s",
    ],
)

# 3Bet (3)
THREEBET_MP_VS_EP = _make_chart(
    chart_id="3bet_mp_vs_ep",
    label="3Bet — Hero MP vs EP Open (LJ/HJ vs UTG/UTG+1/UTG+2)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "ATs",
        "KQs", "KJs", "KTs",
    ],
)

THREEBET_LP_VS_MP = _make_chart(
    chart_id="3bet_lp_vs_mp",
    label="3Bet — Hero LP vs MP Open (CO/BTN vs LJ/HJ)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
        "88", "ATs", "KQs", "KJs", "QJs", "KTs", "A9s", "A8s", "QTs", "JTs",
    ],
)

THREEBET_SB_VS_LP = _make_chart(
    chart_id="3bet_sb_vs_lp",
    label="3Bet — Hero SB vs LP Open (SB vs CO/BTN)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
        "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
        "66", "A8s", "QTs", "JTs", "A7s", "A5s", "K9s", "A4s",
    ],
)

# Squeeze (2)
SQUEEZE_LP_VS_EP_OPEN_MP_CALL = _make_chart(
    chart_id="squeeze_lp_vs_ep_open_mp_call",
    label="Squeeze — Hero LP vs EP Open + MP Call (CO/BTN squeeze)",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "AJs", "ATs",
        "KQs", "KJs", "KTs",
    ],
    call_tokens=[
        "22", "33", "44", "55", "66", "77", "88", "99",
    ],
)

SQUEEZE_SB_VS_EP_OPEN_MP_CALL_LP_CALL = _make_chart(
    chart_id="squeeze_sb_vs_ep_open_mp_call_lp_call",
    label="Squeeze — Hero SB vs EP Open + MP Call + LP Call",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "AJs", "KQs",
    ],
)

# 3Bet Defend (2)
DEFEND_MP_VS_LP_3BET = _make_chart(
    chart_id="defend_mp_vs_lp_3bet",
    label="3Bet Defend — Hero MP vs LP 3Bet (LJ/HJ opens, CO/BTN 3bets)",
    raise_tokens=[
        "AA", "KK", "QQ", "AKs", "AKo", "AQs",
    ],
    call_tokens=[
        "88", "99", "TT", "JJ", "KQs", "KJs", "AJs",
    ],
)

DEFEND_MP_VS_SB_3BET = _make_chart(
    chart_id="defend_mp_vs_sb_3bet",
    label="3Bet Defend — Hero MP vs SB 3Bet (LJ/HJ opens, SB 3bets)",
    raise_tokens=[
        "AA", "KK", "AKs",
    ],
    call_tokens=[
        "55", "66", "77", "88", "99", "TT", "JJ",
        "KQs", "KJs", "AJs", "QJs",
        "AKo", "AQs", "QQ", "KTs", "ATs",
    ],
)

# BB Defense (2)
BB_DEFEND_HU = _make_chart(
    chart_id="bb_defend_hu",
    label="BB Defend HU — Hero BB vs single RFI",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "AKo", "AQs",
    ],
    call_tokens=[
        "22", "33", "44", "55", "66", "77", "88", "99",
        "AJs", "ATs", "KQs", "KJs", "KTs", "AQo", "QTs", "JTs",
        "A9s", "K9s", "Q9s", "J9s", "T9s",
        "87s", "76s", "65s", "54s", "43s",
        "75s", "74s", "64s", "53s",
        "A5s", "A4s", "QJs",
    ],
)

BB_DEFEND_MW = _make_chart(
    chart_id="bb_defend_mw",
    label="BB Defend MW — Hero BB vs EP/MP RFI + callers behind",
    raise_tokens=[
        "AA", "KK", "QQ", "JJ", "AKs", "AKo", "AQs",
        "AJs", "TT", "ATs", "KTs", "KJs", "KQs",
    ],
    call_tokens=[
        "22", "33", "44", "55", "66", "77", "88", "99",
        "54s", "43s", "63s", "64s", "53s",
        "A5s", "A4s", "A3s",
    ],
)

# -----------------------------
# Public registry
# -----------------------------

CHART_FAMILIES: Dict[str, ChartFamily] = {
    c.id: c
    for c in (
        RFI_EP,
        RFI_MP,
        RFI_LP,
        ISO_MP_VS_EP_LIMPS,
        ISO_LP_VS_MP_LIMPS,
        ISO_SB_VS_LP_LIMPS,
        THREEBET_MP_VS_EP,
        THREEBET_LP_VS_MP,
        THREEBET_SB_VS_LP,
        SQUEEZE_LP_VS_EP_OPEN_MP_CALL,
        SQUEEZE_SB_VS_EP_OPEN_MP_CALL_LP_CALL,
        DEFEND_MP_VS_LP_3BET,
        DEFEND_MP_VS_SB_3BET,
        BB_DEFEND_HU,
        BB_DEFEND_MW,
    )
}

# Optional: group chart families by high-level scenario
FAMILIES_BY_SCENARIO: Dict[str, Tuple[str, ...]] = {
    "RFI": ("rfi_ep", "rfi_mp", "rfi_lp"),
    "ISO": ("iso_mp_vs_ep_limps", "iso_lp_vs_mp_limps", "iso_sb_vs_lp_limps"),
    "3BET": ("3bet_mp_vs_ep", "3bet_lp_vs_mp", "3bet_sb_vs_lp"),
    "SQUEEZE": ("squeeze_lp_vs_ep_open_mp_call", "squeeze_sb_vs_ep_open_mp_call_lp_call"),
    "3BET_DEFEND": ("defend_mp_vs_lp_3bet", "defend_mp_vs_sb_3bet"),
    "BB_DEFEND": ("bb_defend_hu", "bb_defend_mw"),
}


def get_chart(chart_id: str) -> ChartFamily:
    return CHART_FAMILIES[chart_id]


# -----------------------------
# Development-time sanity checks
# -----------------------------

def validate_all(strict: bool = True) -> Dict[str, List[str]]:
    """
    Validate all charts. Returns dict of chart_id -> invalid tokens list.
    If strict=True, raises on first bad chart.
    """
    results: Dict[str, List[str]] = {}
    for chart in CHART_FAMILIES.values():
        invalid = validate_chart(chart, strict=strict)
        results[chart.id] = invalid
    return results
