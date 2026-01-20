# api/app/preflop/storage.py
from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional

from .constants import ScenarioType
from .generator import generate_rep
from .models import PreflopRep, PreflopSubmitIn


@dataclass
class StoredSubmission:
    rep_id: str
    payload: PreflopSubmitIn


# In-memory state (dev-mode only)
CURRENT_REP: Optional[PreflopRep] = None
SUBMISSIONS_BY_REP_ID: Dict[str, StoredSubmission] = {}
HISTORY: List[str] = []  # submitted rep_ids in order


def get_next_rep(force_new: bool = True, scenario: Optional[ScenarioType] = None) -> PreflopRep:
    """
    Returns the current rep (cached) or generates a new one.
    For the "rapid reps" experience, we usually want force_new=True.
    """
    global CURRENT_REP

    if CURRENT_REP is None or force_new:
        CURRENT_REP = generate_rep(scenario=scenario)
    return CURRENT_REP


def submit_rep(payload: PreflopSubmitIn) -> None:
    """
    Store the submission in memory.
    """
    global CURRENT_REP

    SUBMISSIONS_BY_REP_ID[payload.rep_id] = StoredSubmission(
        rep_id=payload.rep_id,
        payload=payload,
    )
    HISTORY.append(payload.rep_id)

    # Advance immediately to next rep (fast workbench loop)
    CURRENT_REP = generate_rep(scenario=payload.next_scenario_type)


def get_submission(rep_id: str) -> Optional[StoredSubmission]:
    return SUBMISSIONS_BY_REP_ID.get(rep_id)


def last_n_submissions(n: int = 10) -> List[StoredSubmission]:
    ids = HISTORY[-n:]
    out: List[StoredSubmission] = []
    for rid in reversed(ids):
        stored = SUBMISSIONS_BY_REP_ID.get(rid)
        if stored:
            out.append(stored)
    return out
