# api/app/routes/preflop.py
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter

from app.preflop.constants import ScenarioType
from app.preflop.models import PreflopRep, PreflopSubmitIn
from app.preflop.storage import get_next_rep, submit_rep as store_submit_rep

router = APIRouter()


@router.get("/next", response_model=PreflopRep)
def next_rep(force_new: bool = True, scenario_type: Optional[ScenarioType] = None) -> PreflopRep:
    """
    Returns the next training rep.

    force_new=True (default):
      - always generates a fresh rep

    force_new=False:
      - returns cached CURRENT_REP if present (useful for debugging)

    scenario_type (optional):
      - restricts generation to a single scenario group (RFI, ISO, 3BET, etc)
      - if omitted, allows all scenarios
    """
    return get_next_rep(force_new=force_new, scenario=scenario_type)


@router.post("/submit", response_model=PreflopRep)
def submit(payload: PreflopSubmitIn) -> PreflopRep:
    """
    Saves the submitted rep edits, then immediately returns the next rep.
    """
    store_submit_rep(payload)
    # storage.submit_rep() already advanced CURRENT_REP to a new rep
    return get_next_rep(force_new=False)
