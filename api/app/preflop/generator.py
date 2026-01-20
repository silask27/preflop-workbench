# api/app/preflop/generator.py
from __future__ import annotations

import random
from typing import Dict, List, Optional, Tuple
from uuid import uuid4

from .constants import (
    EP_POSITIONS,
    MP_POSITIONS,
    LP_POSITIONS,
    POSITIONS,
    Position,
    ScenarioType,
    SCENARIO_TILE_CYCLE,
    TileAction,
)
from .charts import (
    CHART_FAMILIES,
    ChartFamily,
    build_default_actions_for_all_tokens,
)
from .models import CastActor, MatrixState, PreflopRep, ScenarioMeta
from .villains import VillainProfile, hero_stack_bb, pick_random_villain, stack_bb_for_profile


# -----------------------------
# helpers
# -----------------------------

def _fmt_size_x(x: Optional[float]) -> str:
    if x is None:
        return ""
    if abs(x - round(x)) < 1e-6:
        return f"{int(round(x))}x"
    return f"{x:.1f}x"


def _action_label(verb: str, size_x: Optional[float] = None) -> str:
    if size_x is None:
        return verb
    return f"{verb} {_fmt_size_x(size_x)}"


def _rand_open_size_x() -> float:
    return random.choices(
        population=[2.5, 3.0, 3.5, 4.0],
        weights=[25, 35, 30, 10],
        k=1,
    )[0]


def _rand_iso_size_x() -> float:
    return random.choices(
        population=[4.0, 4.5, 5.0, 5.5],
        weights=[15, 30, 35, 20],
        k=1,
    )[0]


def _threebet_size_from_open(open_x: float) -> float:
    base = open_x * random.choice([2.8, 3.0, 3.2])
    return round(max(7.5, min(12.0, base)), 1)


def _pick_chart_family_id(scenario: Optional[ScenarioType] = None) -> str:
    """
    Pick a random chart family id.
    If scenario is provided, restrict selection to only chart families in that scenario group.
    """
    if scenario is None:
        return random.choice(list(CHART_FAMILIES.keys()))

    prefix_by_scenario: Dict[ScenarioType, str] = {
        "RFI": "rfi_",
        "ISO": "iso_",
        "3BET": "3bet_",
        "SQUEEZE": "squeeze_",
        "3BET_DEFEND": "defend_",
        "BB_DEFEND": "bb_defend_",
    }

    prefix = prefix_by_scenario.get(scenario)
    if not prefix:
        return random.choice(list(CHART_FAMILIES.keys()))

    allowed = [cid for cid in CHART_FAMILIES.keys() if cid.startswith(prefix)]
    if not allowed:
        raise ValueError(f"No chart families available for scenario={scenario}")

    return random.choice(allowed)


def _scenario_type_for_chart(chart_id: str) -> ScenarioType:
    if chart_id.startswith("rfi_"):
        return "RFI"
    if chart_id.startswith("iso_"):
        return "ISO"
    if chart_id.startswith("3bet_"):
        return "3BET"
    if chart_id.startswith("squeeze_"):
        return "SQUEEZE"
    if chart_id.startswith("defend_"):
        return "3BET_DEFEND"
    if chart_id.startswith("bb_defend_"):
        return "BB_DEFEND"
    raise ValueError(f"Unknown chart id: {chart_id}")


def _pick_hero_pos_for_chart(chart_id: str) -> Position:
    if chart_id == "rfi_ep":
        return random.choice(EP_POSITIONS)
    if chart_id == "rfi_mp":
        return random.choice(MP_POSITIONS)
    if chart_id == "rfi_lp":
        return random.choice(LP_POSITIONS)

    if chart_id == "iso_mp_vs_ep_limps":
        return random.choice(MP_POSITIONS)
    if chart_id == "iso_lp_vs_mp_limps":
        return random.choice(LP_POSITIONS)
    if chart_id == "iso_sb_vs_lp_limps":
        return "SB"

    if chart_id == "3bet_mp_vs_ep":
        return random.choice(MP_POSITIONS)
    if chart_id == "3bet_lp_vs_mp":
        return random.choice(LP_POSITIONS)
    if chart_id == "3bet_sb_vs_lp":
        return "SB"

    if chart_id == "squeeze_lp_vs_ep_open_mp_call":
        return random.choice(LP_POSITIONS)
    if chart_id == "squeeze_sb_vs_ep_open_mp_call_lp_call":
        return "SB"

    if chart_id in ("defend_mp_vs_lp_3bet", "defend_mp_vs_sb_3bet"):
        return random.choice(MP_POSITIONS)

    if chart_id.startswith("bb_defend_"):
        return "BB"

    raise ValueError(f"No hero position rule for chart {chart_id}")


def _pos_before(a: Position, b: Position) -> bool:
    return POSITIONS.index(a) < POSITIONS.index(b)


def _positions_between(start: Position, end: Position) -> List[Position]:
    si = POSITIONS.index(start)
    ei = POSITIONS.index(end)
    if si >= ei:
        return []
    return list(POSITIONS[si + 1 : ei])


def _make_actor(
    pos: Position,
    profile: VillainProfile,
    stack_bb: int,
    verb: str,
    size_x: Optional[float] = None,
) -> CastActor:
    return CastActor(
        pos=pos,
        name=profile.name,
        archetype=profile.archetype,
        stack_bb=stack_bb,
        action=_action_label(verb, size_x),
        verb=verb,      # optional structured
        size_x=size_x,  # optional structured
    )


def _brief(a: CastActor) -> str:
    # "SB Steve (Maniac) 210bb"
    return f"{a.pos} {a.name} ({a.archetype}) {a.stack_bb}bb"


def _assign_table_profiles(hero_pos: Position) -> Dict[Position, VillainProfile]:
    """
    Assign a villain profile to every non-hero seat.
    Duplicates allowed (realistic in a player pool).
    """
    out: Dict[Position, VillainProfile] = {}
    for pos in POSITIONS:
        if pos == hero_pos:
            continue
        out[pos] = pick_random_villain()
    return out


def _assign_table_stacks(hero_pos: Position, hero_stack: int, profiles: Dict[Position, VillainProfile]) -> Dict[Position, int]:
    """
    Assign a stack size to every seat (hero + villains).
    Hero: 150–500bb
    Villains: 25–500bb weighted by profile type
    """
    stacks: Dict[Position, int] = {hero_pos: hero_stack}
    for pos, prof in profiles.items():
        stacks[pos] = stack_bb_for_profile(prof)
    return stacks


# -----------------------------
# scenario builders
# -----------------------------

def _build_rfi(hero_pos: Position, hero_stack: int, profiles: Dict[Position, VillainProfile], stacks: Dict[Position, int]) -> Tuple[List[CastActor], List[CastActor], str, float]:
    open_x = _rand_open_size_x()

    before: List[CastActor] = []
    after: List[CastActor] = []

    # Everyone before hero folds
    for pos in POSITIONS:
        if pos == hero_pos:
            break
        prof = profiles[pos]
        before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

    # Everyone after hero is to act
    for pos in POSITIONS[POSITIONS.index(hero_pos) + 1 :]:
        prof = profiles[pos]
        after.append(_make_actor(pos, prof, stacks[pos], "TO_ACT"))

    # narrative
    parts = [f"{a.pos} folds" for a in before]
    behind_focus = [a for a in after if a.pos in ("SB", "BB")]
    behind_txt = ""
    if behind_focus:
        behind_txt = "; behind: " + ", ".join(_brief(a) for a in behind_focus)

    prompt = (
        f"{', '.join(parts)}, Hero {hero_pos} to act; "
        f"Hero {hero_stack}bb; open sizing {open_x}x"
        f"{behind_txt}."
    )
    return before, after, prompt, open_x


def _build_iso(hero_pos: Position, hero_stack: int, chart_id: str, profiles: Dict[Position, VillainProfile], stacks: Dict[Position, int]) -> Tuple[List[CastActor], List[CastActor], str, float]:
    iso_x = _rand_iso_size_x()

    if chart_id == "iso_mp_vs_ep_limps":
        candidates = ["UTG", "UTG+1", "UTG+2"]
        max_limpers = 3
    elif chart_id == "iso_lp_vs_mp_limps":
        candidates = ["LJ", "HJ"]
        max_limpers = 2
    elif chart_id == "iso_sb_vs_lp_limps":
        candidates = ["CO", "BTN"]
        max_limpers = 2
    else:
        raise ValueError(f"Unknown ISO family: {chart_id}")

    k = random.choices(
        population=list(range(1, max_limpers + 1)),
        weights=[55, 30, 15][:max_limpers],
        k=1,
    )[0]
    limpers = set(random.sample(candidates, k=k))

    before: List[CastActor] = []
    after: List[CastActor] = []

    for pos in POSITIONS:
        if pos == hero_pos:
            break
        prof = profiles[pos]
        if pos in limpers:
            before.append(_make_actor(pos, prof, stacks[pos], "LIMP"))
        else:
            before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

    for pos in POSITIONS[POSITIONS.index(hero_pos) + 1 :]:
        prof = profiles[pos]
        after.append(_make_actor(pos, prof, stacks[pos], "TO_ACT"))

    parts = []
    for a in before:
        parts.append(f"{a.pos} {'limps' if a.verb == 'LIMP' else 'folds'}")

    behind_focus = [a for a in after if a.pos in ("SB", "BB")]
    behind_txt = ""
    if behind_focus:
        behind_txt = "; behind: " + ", ".join(_brief(a) for a in behind_focus)

    prompt = (
        f"{', '.join(parts)}, Hero {hero_pos} to act; "
        f"Hero {hero_stack}bb; ISO sizing {iso_x}x"
        f"{behind_txt}."
    )
    return before, after, prompt, iso_x


def _build_3bet(hero_pos: Position, hero_stack: int, chart_id: str, profiles: Dict[Position, VillainProfile], stacks: Dict[Position, int]) -> Tuple[List[CastActor], List[CastActor], str, float, float]:
    open_x = _rand_open_size_x()
    threebet_x = _threebet_size_from_open(open_x)

    if chart_id == "3bet_mp_vs_ep":
        opener = random.choice(EP_POSITIONS)
    elif chart_id == "3bet_lp_vs_mp":
        opener = random.choice(MP_POSITIONS)
    elif chart_id == "3bet_sb_vs_lp":
        opener = random.choice(LP_POSITIONS)
    else:
        raise ValueError(f"Unknown 3BET family: {chart_id}")

    if not _pos_before(opener, hero_pos):
        valid_openers = [p for p in POSITIONS if _pos_before(p, hero_pos) and p not in ("SB", "BB")]
        opener = random.choice(valid_openers)

    before: List[CastActor] = []
    after: List[CastActor] = []

    for pos in POSITIONS:
        if pos == hero_pos:
            break
        prof = profiles[pos]
        if pos == opener:
            before.append(_make_actor(pos, prof, stacks[pos], "OPEN", open_x))
        else:
            before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

    for pos in POSITIONS[POSITIONS.index(hero_pos) + 1 :]:
        prof = profiles[pos]
        after.append(_make_actor(pos, prof, stacks[pos], "TO_ACT"))

    parts = []
    for a in before:
        if a.verb == "OPEN":
            parts.append(f"{a.pos} opens {open_x}x")
        else:
            parts.append(f"{a.pos} folds")

    behind_focus = [a for a in after if a.pos in ("SB", "BB")]
    behind_txt = ""
    if behind_focus:
        behind_txt = "; behind: " + ", ".join(_brief(a) for a in behind_focus)

    prompt = (
        f"{', '.join(parts)}, Hero {hero_pos} to act (3bet/call/fold); "
        f"Hero {hero_stack}bb; open {open_x}x, 3bet ~{threebet_x}x"
        f"{behind_txt}."
    )
    return before, after, prompt, open_x, threebet_x


def _build_squeeze(hero_pos: Position, hero_stack: int, chart_id: str, profiles: Dict[Position, VillainProfile], stacks: Dict[Position, int]) -> Tuple[List[CastActor], List[CastActor], str, float, float]:
    open_x = _rand_open_size_x()
    squeeze_x = _threebet_size_from_open(open_x)

    opener = random.choice(EP_POSITIONS)
    if not _pos_before(opener, hero_pos):
        opener = "UTG"

    if chart_id == "squeeze_lp_vs_ep_open_mp_call":
        possible_callers = list(MP_POSITIONS)
        caller_k = random.choices([1, 2], weights=[70, 30], k=1)[0]
        callers = set(random.sample(possible_callers, k=caller_k))

    elif chart_id == "squeeze_sb_vs_ep_open_mp_call_lp_call":
        mp_call_k = random.choices([1, 2], weights=[70, 30], k=1)[0]
        lp_call_k = random.choices([1, 2], weights=[60, 40], k=1)[0]
        callers = set(random.sample(list(MP_POSITIONS), k=mp_call_k) + random.sample(list(LP_POSITIONS), k=lp_call_k))
    else:
        raise ValueError(f"Unknown SQUEEZE family: {chart_id}")

    before: List[CastActor] = []
    after: List[CastActor] = []

    for pos in POSITIONS:
        if pos == hero_pos:
            break
        prof = profiles[pos]
        if pos == opener:
            before.append(_make_actor(pos, prof, stacks[pos], "OPEN", open_x))
        elif pos in callers:
            before.append(_make_actor(pos, prof, stacks[pos], "CALL"))
        else:
            before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

    for pos in POSITIONS[POSITIONS.index(hero_pos) + 1 :]:
        prof = profiles[pos]
        after.append(_make_actor(pos, prof, stacks[pos], "TO_ACT"))

    parts = []
    for a in before:
        if a.verb == "OPEN":
            parts.append(f"{a.pos} opens {open_x}x")
        elif a.verb == "CALL":
            parts.append(f"{a.pos} calls")
        else:
            parts.append(f"{a.pos} folds")

    prompt = (
        f"{', '.join(parts)}, Hero {hero_pos} to act (squeeze/call/fold); "
        f"Hero {hero_stack}bb; open {open_x}x, squeeze ~{squeeze_x}x."
    )
    return before, after, prompt, open_x, squeeze_x


def _build_3bet_defend(hero_pos: Position, hero_stack: int, chart_id: str, profiles: Dict[Position, VillainProfile], stacks: Dict[Position, int]) -> Tuple[List[CastActor], List[CastActor], str, float, float]:
    open_x = _rand_open_size_x()
    threebet_x = _threebet_size_from_open(open_x)

    if chart_id == "defend_mp_vs_lp_3bet":
        threebettor = random.choice(LP_POSITIONS)
    elif chart_id == "defend_mp_vs_sb_3bet":
        threebettor = "SB"
    else:
        raise ValueError(f"Unknown 3BET_DEFEND family: {chart_id}")

    before: List[CastActor] = []
    after: List[CastActor] = []

    # Everyone before hero folds (show real players + stacks)
    for pos in POSITIONS:
        if pos == hero_pos:
            break
        prof = profiles[pos]
        before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

    # Hero open already happened
    before.append(
        CastActor(
            pos=hero_pos,
            name="Hero",
            archetype="Hero",
            stack_bb=hero_stack,
            action=_action_label("OPEN", open_x),
            verb="OPEN",
            size_x=open_x,
        )
    )

    # Seats between hero and 3bettor fold
    for pos in _positions_between(hero_pos, threebettor):
        prof = profiles[pos]
        before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

    # 3bettor 3bets
    prof3 = profiles[threebettor]
    before.append(_make_actor(threebettor, prof3, stacks[threebettor], "3BET", threebet_x))

    # Seats after 3bettor fold (so action returns to Hero)
    for pos in POSITIONS[POSITIONS.index(threebettor) + 1 :]:
        if pos == hero_pos:
            continue
        prof = profiles[pos]
        before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

    prompt = (
        f"Hero {hero_pos} opens {open_x}x, {threebettor} 3bets {threebet_x}x, action back to Hero; "
        f"Hero {hero_stack}bb."
    )
    return before, after, prompt, open_x, threebet_x


def _build_bb_defend(hero_pos: Position, hero_stack: int, chart_id: str, profiles: Dict[Position, VillainProfile], stacks: Dict[Position, int]) -> Tuple[List[CastActor], List[CastActor], str, float]:
    open_x = _rand_open_size_x()

    before: List[CastActor] = []
    after: List[CastActor] = []

    if chart_id == "bb_defend_hu":
        opener = random.choice(("UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN"))

        for pos in POSITIONS:
            if pos == "BB":
                break
            prof = profiles[pos]
            if pos == opener:
                before.append(_make_actor(pos, prof, stacks[pos], "OPEN", open_x))
            else:
                before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

        opener_actor = next(a for a in before if a.pos == opener)
        prompt = (
            f"{opener} ({opener_actor.name}) opens {open_x}x, folds to Hero BB; Hero {hero_stack}bb."
        )
        return before, after, prompt, open_x

    if chart_id == "bb_defend_mw":
        opener = random.choice(("UTG", "UTG+1", "UTG+2", "LJ", "HJ"))
        possible_callers = ["CO", "BTN", "SB"]
        caller_k = random.choices([1, 2, 3], weights=[55, 30, 15], k=1)[0]
        callers = set(random.sample(possible_callers, k=caller_k))

        for pos in POSITIONS:
            if pos == "BB":
                break
            prof = profiles[pos]
            if pos == opener:
                before.append(_make_actor(pos, prof, stacks[pos], "OPEN", open_x))
            elif pos in callers:
                before.append(_make_actor(pos, prof, stacks[pos], "CALL"))
            else:
                before.append(_make_actor(pos, prof, stacks[pos], "FOLD"))

        caller_txt = ", ".join([c for c in ["CO", "BTN", "SB"] if c in callers])
        prompt = (
            f"{opener} opens {open_x}x, callers: {caller_txt}; Hero BB to act; Hero {hero_stack}bb."
        )
        return before, after, prompt, open_x

    raise ValueError(f"Unknown BB_DEFEND family: {chart_id}")


# -----------------------------
# public generator
# -----------------------------

def generate_rep(chart_family_id: Optional[str] = None, scenario: Optional[ScenarioType] = None) -> PreflopRep:
    chart_id = chart_family_id or _pick_chart_family_id(scenario=scenario)
    chart: ChartFamily = CHART_FAMILIES[chart_id]

    scenario_type: ScenarioType = _scenario_type_for_chart(chart_id)
    hero_pos: Position = _pick_hero_pos_for_chart(chart_id)

    hero_stack = hero_stack_bb()

    # assign profiles/stacks to all seats
    profiles = _assign_table_profiles(hero_pos)
    stacks = _assign_table_stacks(hero_pos, hero_stack, profiles)

    before: List[CastActor]
    after: List[CastActor]
    prompt: str

    open_x: Optional[float] = None
    threebet_x: Optional[float] = None

    if scenario_type == "RFI":
        before, after, prompt, open_x = _build_rfi(hero_pos, hero_stack, profiles, stacks)

    elif scenario_type == "ISO":
        before, after, prompt, open_x = _build_iso(hero_pos, hero_stack, chart_id, profiles, stacks)

    elif scenario_type == "3BET":
        before, after, prompt, open_x, threebet_x = _build_3bet(hero_pos, hero_stack, chart_id, profiles, stacks)

    elif scenario_type == "SQUEEZE":
        before, after, prompt, open_x, threebet_x = _build_squeeze(hero_pos, hero_stack, chart_id, profiles, stacks)

    elif scenario_type == "3BET_DEFEND":
        before, after, prompt, open_x, threebet_x = _build_3bet_defend(hero_pos, hero_stack, chart_id, profiles, stacks)

    elif scenario_type == "BB_DEFEND":
        before, after, prompt, open_x = _build_bb_defend(hero_pos, hero_stack, chart_id, profiles, stacks)

    else:
        raise ValueError(f"Unhandled scenario type: {scenario_type}")

    default_actions: Dict[str, TileAction] = build_default_actions_for_all_tokens(chart)
    current_actions: Dict[str, TileAction] = dict(default_actions)

    matrix = MatrixState(
        allowed_actions=list(SCENARIO_TILE_CYCLE[scenario_type]),
        default_actions=default_actions,
        current_actions=current_actions,
    )

    meta = ScenarioMeta(
        scenario_type=scenario_type,
        hero_pos=hero_pos,
        hero_stack_bb=hero_stack,
        open_size_x=open_x,
        threebet_size_x=threebet_x,
        chart_family_id=chart_id,
    )

    return PreflopRep(
        rep_id=str(uuid4()),
        meta=meta,
        prompt=prompt,
        before_hero=before,
        after_hero=after,
        matrix=matrix,
        delta=None,
    )
