# api/app/preflop/villains.py
from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Dict, List, Literal, Optional, Sequence, Tuple

VillainId = Literal[
    "dave",
    "mike",
    "blake",
    "tom",
    "steve",
    "erik",
    "alex",
]

Archetype = Literal[
    "Chaser",
    "Nit",
    "Loose Reg",
    "Calling Station",
    "Maniac",
    "TAG",
    "ABC Fit-or-Fold",
]


@dataclass(frozen=True)
class VillainProfile:
    id: VillainId
    name: str
    archetype: Archetype
    description: str

    # Tendencies knobs (0..1)
    limp_freq: float
    call_freq: float
    raise_freq: float
    bluffiness: float
    elastic_vs_size: float
    stationiness: float


VILLAINS: Tuple[VillainProfile, ...] = (
    VillainProfile(
        id="dave",
        name="Dave",
        archetype="Chaser",
        description=(
            "Limp/calls too wide because he wants to “hit” and see cards, "
            "overcalling flop/turn more than he should. He’s big-bet averse in absolute dollars "
            "and rarely bluffs—aggression is mostly strong/nutted value."
        ),
        limp_freq=0.80,
        call_freq=0.70,
        raise_freq=0.20,
        bluffiness=0.15,
        elastic_vs_size=0.75,
        stationiness=0.70,
    ),
    VillainProfile(
        id="mike",
        name="Mike",
        archetype="Nit",
        description=(
            "Tight and cautious with a strong, linear raising range and too much passive flatting. "
            "He’s very elastic versus sizing and underbluffs heavily; when he sizes up or shows aggression, "
            "it’s usually real strength."
        ),
        limp_freq=0.10,
        call_freq=0.25,
        raise_freq=0.35,
        bluffiness=0.05,
        elastic_vs_size=0.95,
        stationiness=0.20,
    ),
    VillainProfile(
        id="blake",
        name="Blake",
        archetype="Loose Reg",
        description=(
            "Understands the game but plays too many hands and overcontinues on early streets. "
            "He can stab, barrel, and bluff when opponents look weak, yet he’ll still find folds "
            "in big spots versus strong lines or big sizings."
        ),
        limp_freq=0.15,
        call_freq=0.55,
        raise_freq=0.50,
        bluffiness=0.55,
        elastic_vs_size=0.55,
        stationiness=0.40,
    ),
    VillainProfile(
        id="tom",
        name="Tom",
        archetype="Calling Station",
        description=(
            "Very loose/passive preflop and arrives postflop with a huge range, then calls down relentlessly—even on rivers. "
            "He rarely bluffs and doesn’t value bet thin, so his aggression is typically nutted value."
        ),
        limp_freq=0.55,
        call_freq=0.85,
        raise_freq=0.15,
        bluffiness=0.08,
        elastic_vs_size=0.40,
        stationiness=0.95,
    ),
    VillainProfile(
        id="steve",
        name="Steve",
        archetype="Maniac",
        description=(
            "Overly loose and aggressively applies pressure on every street—raises wide, barrels often, and attacks checks/small bets. "
            "High bluff frequency and fairly inelastic, so pots stay volatile and he shows up with air a lot."
        ),
        limp_freq=0.20,
        call_freq=0.40,
        raise_freq=0.90,
        bluffiness=0.85,
        elastic_vs_size=0.20,
        stationiness=0.25,
    ),
    VillainProfile(
        id="erik",
        name="Erik",
        archetype="TAG",
        description=(
            "Disciplined, thinking player with appropriate preflop ranges and coherent postflop plans. "
            "Mixes value and bluffs well, protects ranges, and can both apply pressure and make strong folds."
        ),
        limp_freq=0.05,
        call_freq=0.40,
        raise_freq=0.65,
        bluffiness=0.45,
        elastic_vs_size=0.55,
        stationiness=0.30,
    ),
    VillainProfile(
        id="alex",
        name="Alex",
        archetype="ABC Fit-or-Fold",
        description=(
            "Straightforward and “honest”—continues with pairs/strong draws and folds when he misses, with few multi-street bluffs. "
            "Somewhat big-bet averse unless strong, and his lines tend to map cleanly to hand strength."
        ),
        limp_freq=0.20,
        call_freq=0.45,
        raise_freq=0.30,
        bluffiness=0.10,
        elastic_vs_size=0.70,
        stationiness=0.35,
    ),
)

VILLAIN_BY_ID: Dict[VillainId, VillainProfile] = {v.id: v for v in VILLAINS}

# Stack sizing rules:
# Villains: 25–500bb weighted by archetype (avg low -> high):
# Mike, Alex, Dave, Tom, Steve, Blake, Erik
ARCHETYPE_STACK_MODE: Dict[Archetype, int] = {
    "Nit": 85,                # Mike (lowest avg)
    "ABC Fit-or-Fold": 110,   # Alex
    "Chaser": 140,            # Dave
    "Calling Station": 165,   # Tom
    "Maniac": 190,            # Steve
    "Loose Reg": 230,         # Blake
    "TAG": 270,               # Erik (highest avg)
}


def get_villain(villain_id: VillainId) -> VillainProfile:
    return VILLAIN_BY_ID[villain_id]


def list_villains() -> List[VillainProfile]:
    return list(VILLAINS)


def pick_random_villain(exclude: Optional[Sequence[VillainId]] = None) -> VillainProfile:
    exclude_set = set(exclude or [])
    pool = [v for v in VILLAINS if v.id not in exclude_set]
    return random.choice(pool)


def stack_bb_for_profile(profile: VillainProfile) -> int:
    """
    Villain stacks: 25–500bb weighted by archetype using triangular distributions.
    """
    low = 25
    high = 500
    mode = ARCHETYPE_STACK_MODE.get(profile.archetype, 175)
    val = int(round(random.triangular(low, high, mode)))
    return max(low, min(high, val))


def hero_stack_bb() -> int:
    """
    Hero stacks: always deep 150–500bb.
    """
    low = 150
    high = 500
    mode = 325
    val = int(round(random.triangular(low, high, mode)))
    return max(low, min(high, val))
