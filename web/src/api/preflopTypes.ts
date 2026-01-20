// web/src/api/preflopTypes.ts

export type Position =
  | "UTG"
  | "UTG+1"
  | "UTG+2"
  | "LJ"
  | "HJ"
  | "CO"
  | "BTN"
  | "SB"
  | "BB";

export type ScenarioType =
  | "RFI"
  | "ISO"
  | "3BET"
  | "SQUEEZE"
  | "3BET_DEFEND"
  | "BB_DEFEND";

export type TileAction = "FOLD" | "CALL" | "RAISE";

export type ActionVerb =
  | "FOLD"
  | "LIMP"
  | "OPEN"
  | "CALL"
  | "3BET"
  | "4BET"
  | "SQUEEZE"
  | "TO_ACT";

export type CastActor = {
  pos: Position;
  name: string;
  archetype: string;
  stack_bb: number;

  // UI badge string like:
  // "FOLD", "LIMP", "OPEN 3.5x", "CALL", "3BET 10x", "TO ACT"
  action: string;

  // Optional structured fields (nice-to-have)
  verb?: ActionVerb;
  size_x?: number;
};

export type MatrixState = {
  allowed_actions: TileAction[];
  default_actions: Record<string, TileAction>; // 169 tokens
  current_actions: Record<string, TileAction>; // 169 tokens
};

export type MatrixDelta = {
  added: string[];
  removed: string[];
  changed: string[];
};

export type ScenarioMeta = {
  scenario_type: ScenarioType;
  hero_pos: Position;

  // Hero is always deep (150–500bb)
  hero_stack_bb: number;

  open_size_x?: number;
  threebet_size_x?: number;

  // one of the 15 chart families
  chart_family_id?: string;
};

export type PreflopRep = {
  rep_id: string;
  meta: ScenarioMeta;
  prompt: string;

  before_hero: CastActor[];
  after_hero: CastActor[];

  matrix: MatrixState;

  delta?: MatrixDelta | null;
};

export type PreflopSubmitIn = {
  rep_id: string;
  meta: ScenarioMeta;

  // full current action map is easiest/safest
  current_actions: Record<string, TileAction>;

  delta?: MatrixDelta | null;
  notes?: string | null;

  // NEW: if set, backend generates the next rep only within this scenario group
  next_scenario_type?: ScenarioType;
};
