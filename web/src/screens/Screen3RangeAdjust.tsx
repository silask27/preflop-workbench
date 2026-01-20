// web/src/screens/Screen3RangeAdjust.tsx
import React, { useEffect, useMemo, useState } from "react";
import type {
  CastActor,
  MatrixDelta,
  PreflopRep,
  PreflopSubmitIn,
  TileAction,
  ScenarioType,
} from "../api/preflopTypes";
import { fetchNextRep, submitRep } from "../api/preflopApi";
import { HandMatrix } from "../components/HandMatrix";
import { ModeSplitToggle, type TrainerMode } from "../components/ModeSplitToggle";
import { make13x13Grid } from "../utils/handGrid";

const SEAT_ORDER = ["UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN", "SB", "BB"] as const;

type Seat = (typeof SEAT_ORDER)[number];

type HoverMeta = {
  title: string;
  subtitle: string;
  description: string;
  iconText: string; // kept for fallback (should rarely show)
  avatarSrc?: string; // png headshot
};

const ARCHETYPE_META: Record<string, HoverMeta> = {
  Chaser: {
    title: "Dave",
    subtitle: "Chaser",
    description:
      "Limp/calls too wide because he wants to “hit” and see cards, overcalling flop/turn more than he should. He’s big-bet averse in absolute dollars and rarely bluffs—aggression is mostly strong/nutted value.",
    iconText: "🎯",
    avatarSrc: "/players/Dave.png",
  },
  Nit: {
    title: "Mike",
    subtitle: "Nit",
    description:
      "Tight and cautious with a strong, linear raising range and too much passive flatting. He’s very elastic versus sizing and underbluffs heavily; when he sizes up or shows aggression, it’s usually real strength.",
    iconText: "🔒",
    avatarSrc: "/players/Mike.png",
  },
  "Loose Reg": {
    title: "Blake",
    subtitle: "Loose Reg",
    description:
      "Understands the game but plays too many hands and overcontinues on early streets. Can stab, barrel, and bluff when opponents look weak, yet finds folds in big spots versus strong lines or big sizings.",
    iconText: "🧠",
    avatarSrc: "/players/Blake.png",
  },
  "Calling Station": {
    title: "Tom",
    subtitle: "Calling Station",
    description:
      "Very loose/passive preflop and arrives postflop with a huge range, then calls down relentlessly—even on rivers. Rarely bluffs and doesn’t value bet thin, so aggression is typically nutted value.",
    iconText: "☎️",
    avatarSrc: "/players/Tom.png",
  },
  Maniac: {
    title: "Steve",
    subtitle: "Maniac",
    description:
      "Overly loose and aggressively applies pressure—raises wide, barrels often, and attacks checks/small bets. High bluff frequency and fairly inelastic, so pots stay volatile and he shows up with air a lot.",
    iconText: "🔥",
    avatarSrc: "/players/Steve.png",
  },
  TAG: {
    title: "Erik",
    subtitle: "TAG",
    description:
      "Disciplined, thinking player with appropriate preflop ranges and coherent postflop plans. Mixes value and bluffs well, protects ranges, and can both apply pressure and make strong folds.",
    iconText: "🎓",
    avatarSrc: "/players/Erik.png",
  },
  "ABC Fit-or-Fold": {
    title: "Alex",
    subtitle: "ABC Fit-or-Fold",
    description:
      "Straightforward and “honest”—continues with pairs/strong draws and folds when he misses, with few multi-street bluffs. Somewhat big-bet averse unless strong; lines map cleanly to hand strength.",
    iconText: "📘",
    avatarSrc: "/players/Alex.png",
  },
  Hero: {
    title: "Hero",
    subtitle: "You",
    description:
      "This is you. Your job is to sculpt deviations from your defaults based on the scenario context and the players behind.",
    iconText: "⭐",
    avatarSrc: "/players/Hero.png",
  },
};

function computeDelta(
  defaultActions: Record<string, TileAction>,
  currentActions: Record<string, TileAction>
): MatrixDelta {
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];

  for (const token of Object.keys(defaultActions)) {
    const def = defaultActions[token] ?? "FOLD";
    const cur = currentActions[token] ?? "FOLD";
    if (def === cur) continue;

    const defIsFold = def === "FOLD";
    const curIsFold = cur === "FOLD";

    if (defIsFold && !curIsFold) added.push(token);
    else if (!defIsFold && curIsFold) removed.push(token);
    else changed.push(token);
  }

  added.sort();
  removed.sort();
  changed.sort();

  return { added, removed, changed };
}

function fmtSizeX(x?: number): string {
  if (x == null) return "";
  const isInt = Math.abs(x - Math.round(x)) < 1e-6;
  return isInt ? `${Math.round(x)}x` : `${x.toFixed(1)}x`;
}

function actionToDisplay(a: CastActor): { label: string; tone: "neutral" | "green" | "red" | "blue" } {
  const verb = a.verb as string | undefined;
  const sizeX = a.size_x as number | undefined;

  const raw = (verb ?? a.action ?? "").toUpperCase();

  if (raw.startsWith("OPEN"))
    return { label: `OPEN ${fmtSizeX(sizeX) || raw.replace("OPEN", "").trim()}`.trim(), tone: "red" };
  if (raw.startsWith("3BET"))
    return { label: `3BET ${fmtSizeX(sizeX) || raw.replace("3BET", "").trim()}`.trim(), tone: "red" };
  if (raw.startsWith("4BET"))
    return { label: `4BET ${fmtSizeX(sizeX) || raw.replace("4BET", "").trim()}`.trim(), tone: "red" };
  if (raw.startsWith("SQUEEZE")) return { label: `SQUEEZE ${fmtSizeX(sizeX)}`.trim(), tone: "red" };
  if (raw.startsWith("CALL")) return { label: "CALL", tone: "green" };
  if (raw.startsWith("LIMP")) return { label: "LIMP", tone: "green" };
  if (raw.startsWith("FOLD")) return { label: "FOLD", tone: "neutral" };
  if (raw.startsWith("TO ACT")) return { label: "TO ACT", tone: "blue" };

  return { label: a.action, tone: "neutral" };
}

function badgeStyle(tone: "neutral" | "green" | "red" | "blue", filled: boolean): React.CSSProperties {
  const tones = {
    neutral: {
      bg: filled ? "rgba(156, 163, 175, 0.18)" : "rgba(156, 163, 175, 0.10)",
      bd: "rgba(156, 163, 175, 0.28)",
      fg: "rgba(245,245,245,0.92)",
    },
    green: {
      bg: filled ? "rgba(33,176,107,0.34)" : "rgba(33,176,107,0.16)",
      bd: "rgba(33,176,107,0.55)",
      fg: "rgba(255,255,255,0.96)",
    },
    red: {
      bg: filled ? "rgba(210,74,74,0.34)" : "rgba(210,74,74,0.16)",
      bd: "rgba(210,74,74,0.58)",
      fg: "rgba(255,255,255,0.96)",
    },
    blue: {
      bg: filled ? "rgba(96,165,250,0.30)" : "rgba(96,165,250,0.14)",
      bd: "rgba(96,165,250,0.52)",
      fg: "rgba(255,255,255,0.96)",
    },
  }[tone];

  return {
    fontSize: 11.5,
    fontWeight: 950,
    letterSpacing: 0.35,
    padding: "6px 10px",
    borderRadius: 999,
    background: tones.bg,
    border: `1px solid ${tones.bd}`,
    color: tones.fg,
    textTransform: "uppercase",
    whiteSpace: "nowrap",
  };
}

function hoverMetaFor(a: CastActor, isHero: boolean): HoverMeta {
  // Keep ⭐ for Hero (requested)
  if (isHero) {
    return {
      ...ARCHETYPE_META["Hero"],
      avatarSrc: undefined, // force emoji star
      iconText: "⭐",
    };
  }

  const key = a.archetype;
  if (ARCHETYPE_META[key]) return ARCHETYPE_META[key];

  return {
    title: a.pos,
    subtitle: `${a.name} (${a.archetype})`,
    description: "Player profile details will be filled in later.",
    iconText: a.name?.slice(0, 1)?.toUpperCase() || "•",
    avatarSrc: undefined,
  };
}

function HoverCard(props: { meta: HoverMeta; children: React.ReactNode }) {
  const { meta, children } = props;

  return (
    <div style={{ position: "relative" }}>
      {children}
      <div
        style={{
          position: "absolute",
          left: -8,
          top: -100,
          transform: "translateX(-100%)",
          width: 320,
          zIndex: 50,
          opacity: 0,
          pointerEvents: "none",
          transition: "opacity 120ms ease, transform 120ms ease",
          filter: "drop-shadow(0 14px 32px rgba(0,0,0,0.45))",
        }}
        className="pw-hovercard"
      >
        <div
          style={{
            background: "rgba(20, 24, 32, 0.96)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 16,
            padding: 14,
            boxShadow: "0 12px 40px rgba(0,0,0,0.55)",
          }}
        >
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 999,
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.10)",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              title={meta.title}
            >
              {meta.avatarSrc ? (
                <img
                  src={meta.avatarSrc}
                  alt={meta.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <div style={{ fontSize: 22 }}>{meta.iconText}</div>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <div style={{ fontSize: 15.5, fontWeight: 950, color: "rgba(245, 245, 245, 0.98)" }}>
                {meta.title}
              </div>
              <div style={{ fontSize: 12.5, color: "rgba(200, 200, 200, 0.92)", fontWeight: 700 }}>
                {meta.subtitle}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.45, color: "rgba(230,230,230,0.92)" }}>
            {meta.description}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Full 9-max table cast in true action order.
 * - Folded players are faded.
 * - Hero is highlighted (action always on hero).
 * - Active (non-folded) rows have a subtle filled strip background.
 */
function TableCast(props: { rep: PreflopRep }) {
  const { rep } = props;

  const byPos = useMemo(() => {
    const m = new Map<string, CastActor>();

    for (const a of rep.before_hero) m.set(a.pos, a);
    for (const a of rep.after_hero) m.set(a.pos, a);

    m.set(rep.meta.hero_pos, {
      pos: rep.meta.hero_pos,
      name: "Hero",
      archetype: "Hero",
      stack_bb: rep.meta.hero_stack_bb,
      action: "TO ACT",
    });

    return m;
  }, [rep]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {SEAT_ORDER.map((pos) => {
        const a = byPos.get(pos);
        const isHero = pos === rep.meta.hero_pos;

        const actor: CastActor =
          a ??
          ({
            pos,
            name: "—",
            archetype: "—",
            stack_bb: 0,
            action: "",
          } as CastActor);

        const isFolded = (actor.action ?? "").toUpperCase().startsWith("FOLD");
        const isEmpty = actor.name === "—";
        const display = actionToDisplay(actor);

        const faded = isFolded || isEmpty;

        const rowFill =
          isHero
            ? "linear-gradient(90deg, rgba(96,165,250,0.16), rgba(96,165,250,0.06) 55%, rgba(0,0,0,0.0))"
            : !faded
            ? "linear-gradient(90deg, rgba(255,255,255,0.08), rgba(255,255,255,0.03) 55%, rgba(0,0,0,0.0))"
            : "rgba(17, 24, 39, 0.50)";

        const baseCard: React.CSSProperties = {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          padding: "12px 12px",
          borderRadius: 16,
          border: isHero ? "1px solid rgba(96, 165, 250, 0.55)" : "1px solid rgba(255,255,255,0.08)",
          background: rowFill,
          boxShadow: isHero ? "0 16px 42px rgba(0,0,0,0.42)" : "0 12px 34px rgba(0,0,0,0.28)",
          opacity: faded ? 0.45 : 1,
          transform: "translateZ(0)",
          position: "relative",
        };

        const heroGlow: React.CSSProperties = isHero
          ? {
              boxShadow:
                "0 0 0 1px rgba(96,165,250,0.22), 0 18px 48px rgba(0,0,0,0.48), 0 0 30px rgba(96,165,250,0.14)",
            }
          : {};

        const bubble: React.CSSProperties = {
          width: 52,
          height: 52,
          borderRadius: 999,
          background: "rgba(255,255,255,0.06)",
          border: isHero ? "2px solid rgba(96,165,250,0.85)" : "1px solid rgba(255,255,255,0.10)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 20,
          flex: "0 0 auto",
          overflow: "hidden",
        };

        const meta = hoverMetaFor(actor, isHero);

        return (
          <div
            key={pos}
            style={{ position: "relative" }}
            onMouseEnter={(e) => {
              const root = e.currentTarget.querySelector(".pw-hovercard") as HTMLDivElement | null;
              if (root) {
                root.style.opacity = "1";
                root.style.transform = "translateX(-100%) translateY(-2px)";
              }
            }}
            onMouseLeave={(e) => {
              const root = e.currentTarget.querySelector(".pw-hovercard") as HTMLDivElement | null;
              if (root) {
                root.style.opacity = "0";
                root.style.transform = "translateX(-100%)";
              }
            }}
          >
            <HoverCard meta={{ ...meta, title: pos, subtitle: isHero ? "Hero" : `${actor.name} (${actor.archetype})` }}>
              <div style={{ ...baseCard, ...heroGlow }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={bubble} title={meta.title}>
                    {/* Keep ⭐ for Hero (requested). Everyone else uses PNG when available. */}
                    {isHero ? (
                      "⭐"
                    ) : meta.avatarSrc ? (
                      <img
                        src={meta.avatarSrc}
                        alt={meta.title}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      meta.iconText
                    )}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{ fontSize: 14.5, fontWeight: 950, color: "rgba(245,245,245,0.96)" }}>{pos}</div>
                      {isHero && (
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 950,
                            padding: "4px 8px",
                            borderRadius: 999,
                            border: "1px solid rgba(96,165,250,0.45)",
                            background: "rgba(96,165,250,0.12)",
                            color: "rgba(230,240,255,0.95)",
                            letterSpacing: 0.35,
                            textTransform: "uppercase",
                          }}
                        >
                          Action on you
                        </div>
                      )}
                    </div>

                    <div style={{ fontSize: 12.5, color: "rgba(190, 196, 206, 0.95)", fontWeight: 750 }}>
                      {isHero ? "Hero" : actor.name}
                      {!isHero && actor.archetype !== "—" ? ` • ${actor.archetype}` : ""}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 7 }}>
                  <div style={{ fontSize: 12.5, color: "rgba(200, 205, 215, 0.92)", fontWeight: 800 }}>
                    {isEmpty ? "" : `${actor.stack_bb}bb`}
                  </div>

                  {display.label ? <div style={badgeStyle(display.tone, true)}>{display.label}</div> : null}
                </div>
              </div>
            </HoverCard>
          </div>
        );
      })}
    </div>
  );
}

function inferActionLabel(rep: PreflopRep): string {
  const s = `${rep.meta.scenario_type ?? ""} ${rep.meta.chart_family_id ?? ""}`.toUpperCase();

  if (s.includes("BB") && (s.includes("HU") || s.includes("HEADS"))) return "BB Defend HU";
  if (s.includes("BB") && (s.includes("MW") || s.includes("MULTI"))) return "BB Defend MW";
  if (s.includes("BB_DEFENSE_HU")) return "BB Defend HU";
  if (s.includes("BB_DEFENSE_MW")) return "BB Defend MW";

  if (s.includes("3BET") && (s.includes("DEFEND") || s.includes("VS_3BET") || s.includes("CALL_3BET") || s.includes("DEFENCE")))
    return "3Bet Defend";
  if (s.includes("3BET")) return "3Bet";
  if (s.includes("SQUEEZE")) return "Squeeze";
  if (s.includes("ISO")) return "ISO";
  if (s.includes("RFI") || s.includes("OPEN")) return "RFI";

  // Safe fallback
  return "RFI";
}

function firstActiveVillainPos(rep: PreflopRep): string {
  const byPos = new Map<string, CastActor>();

  for (const a of rep.before_hero) byPos.set(a.pos, a);
  for (const a of rep.after_hero) byPos.set(a.pos, a);

  for (const pos of SEAT_ORDER) {
    if (pos === rep.meta.hero_pos) continue;

    const a = byPos.get(pos);
    if (!a) continue;

    const name = (a.name ?? "").trim();
    if (!name || name === "—") continue;

    const act = (a.action ?? "").toUpperCase();
    if (!act) continue;
    if (act.startsWith("FOLD")) continue;

    return pos;
  }

  return "";
}

type ScenarioFilterLabel = "Any" | "RFI" | "ISO" | "3Bet" | "Squeeze" | "3Bet Defend" | "BB Defend";

const SCENARIO_FILTERS: ScenarioFilterLabel[] = [
  "Any",
  "RFI",
  "ISO",
  "3Bet",
  "Squeeze",
  "3Bet Defend",
  "BB Defend",
];

function toScenarioKey(label: ScenarioFilterLabel): ScenarioType | undefined {
  if (label === "Any") return undefined;
  if (label === "RFI") return "RFI";
  if (label === "ISO") return "ISO";
  if (label === "3Bet") return "3BET";
  if (label === "Squeeze") return "SQUEEZE";
  if (label === "3Bet Defend") return "3BET_DEFEND";
  if (label === "BB Defend") return "BB_DEFEND";
  return undefined;
}

/* -----------------------------
   STUDY: default charts (exact)
------------------------------ */

type StudyCategoryKey = "RFI" | "ISO" | "3BET" | "SQUEEZE" | "3BET_DEFEND" | "BB_DEFEND";

type ChartDef = {
  id: string;
  label: string;
  raise_tokens: string[];
  call_tokens?: string[];
};

type DeviationGroup = {
  title: string;
  bullets: string[];
};

const ALL_HAND_TOKENS: string[] = make13x13Grid().map((c) => c.token);

function buildDefaultActions(chart: ChartDef): Record<string, TileAction> {
  const out: Record<string, TileAction> = {};
  for (const t of ALL_HAND_TOKENS) out[t] = "FOLD";

  for (const t of chart.call_tokens ?? []) out[t] = "CALL";
  for (const t of chart.raise_tokens) out[t] = "RAISE";

  return out;
}

function shortStudyScenarioTitle(chart: ChartDef): string {
  const label = chart.label ?? chart.id ?? "";
  const parts = label.split("—").map((s) => s.trim());
  const scenario = parts[0] ?? label;
  const rest = parts[1]?.trim() ?? "";

  const allowed = new Set([
    "EP",
    "MP",
    "LP",
    "UTG",
    "UTG+1",
    "UTG+2",
    "LJ",
    "HJ",
    "CO",
    "BTN",
    "SB",
    "BB",
  ]);

  const restNoParen = rest.split("(")[0].trim();

  const vsMatch = restNoParen.match(/^([A-Za-z0-9+\/]+)\s+vs\s+([A-Za-z0-9+\/]+)/i);
  if (vsMatch) {
    const hero = vsMatch[1].toUpperCase();
    const vil = vsMatch[2].toUpperCase();

    if (allowed.has(hero) && allowed.has(vil)) {
      return `${scenario} ${hero} vs ${vil}`;
    }
  }

  const paren = rest.match(/\(([^)]+)\)/)?.[1] ?? "";
  const parenVs = paren.match(/([A-Za-z0-9+\/]+)\s+vs\s+([A-Za-z0-9+\/]+)/i);
  if (parenVs) {
    const hero = parenVs[1].toUpperCase();
    const vil = parenVs[2].toUpperCase();

    if (allowed.has(hero) && allowed.has(vil)) {
      return `${scenario} ${hero} vs ${vil}`;
    }
  }

  const firstWord = restNoParen.match(/^([A-Za-z0-9+\/]+)/)?.[1]?.toUpperCase() ?? "";
  if (firstWord && allowed.has(firstWord)) {
    return `${scenario} ${firstWord}`;
  }

  return scenario;
}

const STUDY_CHARTS: Record<string, ChartDef> = {
  // RFI
  rfi_ep: {
    id: "rfi_ep",
    label: "RFI — EP (UTG/UTG+1/UTG+2)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
      "88", "ATs", "KQs", "77", "KJs", "QJs", "KTs", "QTs", "JTs",
    ],
  },
  rfi_mp: {
    id: "rfi_mp",
    label: "RFI — MP (LJ/HJ)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
      "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
      "66", "A8s", "QTs", "JTs", "KJo", "A7s", "A5s", "K9s", "A4s",
      "A6s", "55", "Q9s", "A3s", "J9s", "T9s",
      "A2s", "44",
    ],
  },
  rfi_lp: {
    id: "rfi_lp",
    label: "RFI — LP (CO/BTN)",
    raise_tokens: [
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
  },

  // ISO
  iso_mp_vs_ep_limps: {
    id: "iso_mp_vs_ep_limps",
    label: "ISO — MP vs EP Limp(s) (LJ/HJ vs UTG/UTG+1/UTG+2)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
      "88", "ATs", "KQs", "KJs", "QJs", "KTs",
    ],
  },
  iso_lp_vs_mp_limps: {
    id: "iso_lp_vs_mp_limps",
    label: "ISO — LP vs MP Limp(s) (CO/BTN vs LJ/HJ)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
      "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
      "66", "A8s", "QTs", "JTs", "A7s", "A5s", "K9s", "A4s", "Q9s", "J9s",
      "T9s",
    ],
  },
  iso_sb_vs_lp_limps: {
    id: "iso_sb_vs_lp_limps",
    label: "ISO — SB vs LP Limp(s) (SB vs CO/BTN)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
      "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
      "66", "A8s", "QTs", "JTs", "A7s", "A5s", "K9s", "A4s", "Q9s", "J9s",
      "T9s",
    ],
    call_tokens: ["22", "33", "44", "55", "A2s", "A3s"],
  },

  // 3Bet
  "3bet_mp_vs_ep": {
    id: "3bet_mp_vs_ep",
    label: "3Bet — MP vs EP Open (LJ/HJ vs UTG/UTG+1/UTG+2)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "ATs",
      "KQs", "KJs", "KTs",
    ],
  },
  "3bet_lp_vs_mp": {
    id: "3bet_lp_vs_mp",
    label: "3Bet — LP vs MP Open (CO/BTN vs LJ/HJ)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
      "88", "ATs", "KQs", "KJs", "QJs", "KTs", "A9s", "A8s", "QTs", "JTs",
    ],
  },
  "3bet_sb_vs_lp": {
    id: "3bet_sb_vs_lp",
    label: "3Bet — SB vs LP Open (SB vs CO/BTN)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "99", "AJs", "AQo",
      "88", "ATs", "KQs", "AJo", "77", "KJs", "QJs", "KTs", "KQo", "A9s",
      "66", "A8s", "QTs", "JTs", "A7s", "A5s", "K9s", "A4s",
    ],
  },

  // Squeeze
  squeeze_lp_vs_ep_open_mp_call: {
    id: "squeeze_lp_vs_ep_open_mp_call",
    label: "Squeeze — LP vs EP Open + MP Call (CO/BTN squeeze)",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "AJs", "ATs",
      "KQs", "KJs", "KTs",
    ],
    call_tokens: ["22", "33", "44", "55", "66", "77", "88", "99"],
  },
  squeeze_sb_vs_ep_open_mp_call_lp_call: {
    id: "squeeze_sb_vs_ep_open_mp_call_lp_call",
    label: "Squeeze — SB vs EP Open + MP Call + LP Call",
    raise_tokens: ["AA", "KK", "QQ", "JJ", "AKs", "TT", "AKo", "AQs", "AJs", "KQs"],
  },

  // 3Bet Defend
  defend_mp_vs_lp_3bet: {
    id: "defend_mp_vs_lp_3bet",
    label: "3Bet Defend — OOP (MP vs LP 3Bet)",
    raise_tokens: ["AA", "KK", "QQ", "AKs", "AKo", "AQs"],
    call_tokens: ["88", "99", "TT", "JJ", "KQs", "KJs", "AJs"],
  },
  defend_mp_vs_sb_3bet: {
    id: "defend_mp_vs_sb_3bet",
    label: "3Bet Defend — IP (MP vs SB 3Bet)",
    raise_tokens: ["AA", "KK", "AKs"],
    call_tokens: [
      "55", "66", "77", "88", "99", "TT", "JJ",
      "KQs", "KJs", "AJs", "QJs",
      "AKo", "AQs", "QQ", "KTs", "ATs",
    ],
  },

  // BB Defend
  bb_defend_hu: {
    id: "bb_defend_hu",
    label: "BB Defend HU — BB vs single RFI",
    raise_tokens: ["AA", "KK", "QQ", "JJ", "AKs", "AKo", "AQs"],
    call_tokens: [
      "22", "33", "44", "55", "66", "77", "88", "99",
      "AJs", "ATs", "KQs", "KJs", "KTs", "AQo", "QTs", "JTs",
      "A9s", "K9s", "Q9s", "J9s", "T9s",
      "87s", "76s", "65s", "54s", "43s",
      "75s", "74s", "64s", "53s",
      "A5s", "A4s",
    ],
  },
  bb_defend_mw: {
    id: "bb_defend_mw",
    label: "BB Defend MW — BB vs EP/MP RFI + callers",
    raise_tokens: [
      "AA", "KK", "QQ", "JJ", "AKs", "AKo", "AQs",
      "AJs", "TT", "ATs", "KTs", "KJs", "KQs",
    ],
    call_tokens: [
      "22", "33", "44", "55", "66", "77", "88", "99",
      "54s", "43s", "74s", "64s", "53s",
      "A5s", "A4s", "A3s",
    ],
  },
};

const DEFAULT_ACTIONS_BY_CHART_ID: Record<string, Record<string, TileAction>> = Object.fromEntries(
  Object.values(STUDY_CHARTS).map((c) => [c.id, buildDefaultActions(c)])
) as Record<string, Record<string, TileAction>>;

const STUDY_CATEGORY_GROUPS: Array<{
  key: StudyCategoryKey;
  label: string;
  chartIds: string[];
}> = [
  { key: "RFI", label: "RFI", chartIds: ["rfi_ep", "rfi_mp", "rfi_lp"] },
  { key: "ISO", label: "ISO", chartIds: ["iso_mp_vs_ep_limps", "iso_lp_vs_mp_limps", "iso_sb_vs_lp_limps"] },
  { key: "3BET", label: "3Bet", chartIds: ["3bet_mp_vs_ep", "3bet_lp_vs_mp", "3bet_sb_vs_lp"] },
  { key: "SQUEEZE", label: "Squeeze", chartIds: ["squeeze_lp_vs_ep_open_mp_call", "squeeze_sb_vs_ep_open_mp_call_lp_call"] },
  { key: "3BET_DEFEND", label: "3Bet Defend", chartIds: ["defend_mp_vs_sb_3bet", "defend_mp_vs_lp_3bet"] },
  { key: "BB_DEFEND", label: "BB Defend", chartIds: ["bb_defend_hu", "bb_defend_mw"] },
];

const DEV_RFI: DeviationGroup[] = [
  {
    title: "When to open wider",
    bullets: ["With fish in blinds", "Passive table", "More fold equity", "Deep stack depth"],
  },
  {
    title: "When to open tighter",
    bullets: ["Regs in the blinds", "Aggressive table", "Shallow stack depth", "Less fold equity"],
  },
];

const DEV_ISO: DeviationGroup[] = [
  {
    title: "When to raise wider",
    bullets: ["Larger edge post-flop vs villain(s)", "Weaker opponent range(s)", "More fold equity", "Deep stack depth"],
  },
  {
    title: "When to raise tighter",
    bullets: ["Smaller post-flop edge vs villain(s)", "Stronger opponent range(s)", "Less fold equity", "Shallow stack depth"],
  },
  {
    title: "When to limp behind",
    bullets: ["Passive players/fish in the blinds", "Low pocket pairs", "Opponents have stronger limping ranges", "Deep stack depth"],
  },
];

const DEV_3BET: DeviationGroup[] = [
  {
    title: "When to raise wider",
    bullets: ["Larger edge post-flop vs villain", "Weaker opponent range", "More fold equity", "Deep stack depth"],
  },
  {
    title: "When to raise tighter",
    bullets: ["Smaller post-flop edge vs villain", "Stronger opponent range", "Less fold equity", "Shallow stack depth"],
  },
];

const DEV_SQUEEZE: DeviationGroup[] = [
  {
    title: "When to squeeze wider",
    bullets: ["Larger edge post-flop vs villains", "Weaker opponent ranges", "More fold equity", "Deep stack depth"],
  },
  {
    title: "When to squeeze tighter",
    bullets: ["Smaller post-flop edge vs villains", "Stronger opponent ranges", "Less fold equity", "Shallow stack depth"],
  },
  {
    title: "When to call behind",
    bullets: ["Passive players/fish in the blinds", "Low-mid pocket pairs", "Opponents have stronger raising/calling ranges", "Deep stack depth"],
  },
];

const DEV_3BET_DEFEND_IP: DeviationGroup[] = [
  {
    title: "When to raise wider",
    bullets: ["Balanced/Polar opponent range", "More fold equity"],
  },
  {
    title: "When to call wider",
    bullets: ["Larger post-flop edge vs villain", "Deep stack depth"],
  },
  {
    title: "When to fold more",
    bullets: ["Smaller post-flop edge vs villain", "Stronger opponent range", "Shallow stack depth"],
  },
];

const DEV_3BET_DEFEND_OOP: DeviationGroup[] = [
  {
    title: "When to raise wider",
    bullets: ["Balanced/Polar opponent range", "More fold equity"],
  },
  {
    title: "When to call wider",
    bullets: ["Larger post-flop edge vs villain", "Deep stack depth"],
  },
  {
    title: "When to fold more",
    bullets: ["Smaller post-flop edge vs villain", "Stronger opponent range", "Shallow stack depth"],
  },
];

const DEV_BB_DEFEND_HU: DeviationGroup[] = [
  {
    title: "When to raise wider",
    bullets: ["Weaker opponent range", "More fold equity"],
  },
  {
    title: "When to call wider",
    bullets: ["Larger post-flop edge vs villain", "Deep stack depth"],
  },
  {
    title: "When to fold more",
    bullets: ["Smaller post-flop edge vs villain", "Stronger opponent range", "Shallow stack depth"],
  },
];

const DEV_BB_DEFEND_MW: DeviationGroup[] = [
  {
    title: "When to raise wider",
    bullets: ["Weaker opponent ranges", "More fold equity"],
  },
  {
    title: "When to call wider",
    bullets: ["Larger post-flop edge vs villains", "Deep stack depth"],
  },
  {
    title: "When to fold more",
    bullets: ["Smaller post-flop edge vs villains", "Stronger opponent ranges", "Shallow stack depth"],
  },
];

const DEVIATIONS_BY_CHART_ID: Record<string, DeviationGroup[]> = {
  rfi_ep: DEV_RFI,
  rfi_mp: DEV_RFI,
  rfi_lp: DEV_RFI,

  iso_mp_vs_ep_limps: DEV_ISO,
  iso_lp_vs_mp_limps: DEV_ISO,
  iso_sb_vs_lp_limps: DEV_ISO,

  "3bet_mp_vs_ep": DEV_3BET,
  "3bet_lp_vs_mp": DEV_3BET,
  "3bet_sb_vs_lp": DEV_3BET,

  squeeze_lp_vs_ep_open_mp_call: DEV_SQUEEZE,
  squeeze_sb_vs_ep_open_mp_call_lp_call: DEV_SQUEEZE,

  defend_mp_vs_sb_3bet: DEV_3BET_DEFEND_IP,
  defend_mp_vs_lp_3bet: DEV_3BET_DEFEND_OOP,

  bb_defend_hu: DEV_BB_DEFEND_HU,
  bb_defend_mw: DEV_BB_DEFEND_MW,
};

function ChevronLeftIcon(props: { style?: React.CSSProperties }) {
  return (
    <svg style={props.style} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14.8 6.7L9.6 12l5.2 5.3"
        stroke="rgba(245,245,245,0.92)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRightIcon(props: { style?: React.CSSProperties }) {
  return (
    <svg style={props.style} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9.2 6.7L14.4 12l-5.2 5.3"
        stroke="rgba(245,245,245,0.92)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StudyHome(props: { onOpenCategory: (key: StudyCategoryKey) => void }) {
  const { onOpenCategory } = props;

  const cardStyle: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(17, 24, 39, 0.55)",
    boxShadow: "0 14px 38px rgba(0,0,0,0.42)",
    padding: 22,
    minHeight: 175, // UPDATED: taller cards (closer to square)
    cursor: "pointer",
    transition: "transform 120ms ease, background 120ms ease, border 120ms ease",
    userSelect: "none",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div
        style={{
          fontSize: 15.5,
          fontWeight: 900,
          color: "rgba(220,225,235,0.92)",
          letterSpacing: 0.25,
        }}
      >
        Choose a scenario category to review default charts and deviations.
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 12,
        }}
      >
        {STUDY_CATEGORY_GROUPS.map((g) => (
          <div
            key={g.key}
            style={cardStyle}
            onClick={() => onOpenCategory(g.key)}
            onMouseEnter={(e) => {
              const el = e.currentTarget as HTMLDivElement;
              el.style.transform = "translateY(-2px)";
              el.style.background = "rgba(255,255,255,0.06)";
              el.style.border = "1px solid rgba(96,165,250,0.22)";
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLDivElement;
              el.style.transform = "translateY(0px)";
              el.style.background = cardStyle.background as string;
              el.style.border = cardStyle.border as string;
            }}
            title={`Open ${g.label} study charts`}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ fontSize: 22, fontWeight: 980, color: "rgba(245,245,245,0.96)" }}>{g.label}</div>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: "rgba(200,205,215,0.88)" }}>
                  {g.chartIds.length} chart{g.chartIds.length === 1 ? "" : "s"}
                </div>
              </div>

              <div
                style={{
                  fontSize: 14,
                  fontWeight: 950,
                  padding: "8px 14px",
                  borderRadius: 999,
                  border: "1px solid rgba(96,165,250,0.22)",
                  background: "rgba(96,165,250,0.10)",
                  color: "rgba(230,240,255,0.95)",
                  letterSpacing: 0.25,
                }}
              >
                View
              </div>
            </div>
            <div style={{ marginTop: 14, fontSize: 14.5, color: "rgba(190,196,206,0.92)", fontWeight: 750 }}>
              Default charts + Deviations
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StudyModal(props: {
  categoryKey: StudyCategoryKey;
  chartIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const { categoryKey, chartIndex, onPrev, onNext, onClose } = props;

  const group = STUDY_CATEGORY_GROUPS.find((g) => g.key === categoryKey);
  if (!group) return null;

  const chartId = group.chartIds[chartIndex] ?? group.chartIds[0];
  const chart = STUDY_CHARTS[chartId];
  const defaultActions = DEFAULT_ACTIONS_BY_CHART_ID[chartId];
  const devs = DEVIATIONS_BY_CHART_ID[chartId] ?? [];

  const overlayStyle: React.CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.60)",
    backdropFilter: "blur(6px)",
    zIndex: 200,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 10, // UPDATED: more space for modal content
  };

  const panelStyle: React.CSSProperties = {
    width: "min(1320px, 98vw)", // UPDATED: slightly bigger modal
    maxHeight: "96vh", // UPDATED: slightly taller modal
    overflow: "hidden",
    borderRadius: 20,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(15, 20, 30, 0.98)",
    boxShadow: "0 24px 70px rgba(0,0,0,0.65)",
    display: "flex",
    flexDirection: "column",
  };

  const headerStyle: React.CSSProperties = {
    padding: 14,
    borderBottom: "1px solid rgba(255,255,255,0.08)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  };

  const iconBtn: React.CSSProperties = {
    width: 40,
    height: 40,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.06)",
    boxShadow: "0 10px 26px rgba(0,0,0,0.25)",
    cursor: "pointer",
    display: "grid",
    placeItems: "center",
    color: "rgba(245,245,245,0.95)",
  };

  const contentStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(560px, 1fr) 420px",
    gap: 12,
    padding: 12, // UPDATED: slightly tighter padding
    alignItems: "start",
    overflow: "auto",
  };

  const rightCardStyle: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(17, 24, 39, 0.55)",
    boxShadow: "0 14px 38px rgba(0,0,0,0.42)",
    padding: 12,
  };

  const title = shortStudyScenarioTitle(chart);

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={panelStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <div
              style={{
                fontSize: 28, // UPDATED: bigger title
                fontWeight: 990,
                color: "rgba(245,245,245,0.97)",
                letterSpacing: 0.2,
                lineHeight: 1.02,
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={title}
            >
              {title}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button style={iconBtn} onClick={onPrev} title="Previous chart">
              <ChevronLeftIcon style={{ width: 18, height: 18 }} />
            </button>

            <div style={{ fontSize: 12.5, fontWeight: 950, color: "rgba(200,205,215,0.90)" }}>
              {chartIndex + 1}/{group.chartIds.length}
            </div>

            <button style={iconBtn} onClick={onNext} title="Next chart">
              <ChevronRightIcon style={{ width: 18, height: 18 }} />
            </button>

            <button
              style={{
                ...iconBtn,
                width: 44,
                fontSize: 16,
                fontWeight: 950,
              }}
              onClick={onClose}
              title="Close"
            >
              ✕
            </button>
          </div>
        </div>

        <div style={contentStyle}>
          {/* Left: Default chart */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* Read-only matrix (same visuals as Train) */}
            <div style={{ pointerEvents: "none" }}>
              <HandMatrix
                allowedActions={["FOLD", "CALL", "RAISE"]}
                defaultActions={defaultActions}
                currentActions={defaultActions}
                showDefaultOverlay={false}
                title="Default Chart"
                titleFontSize={18}
                titleColor="rgba(245,245,245,0.97)"
                maxWidth={700}
                onChange={() => {}}
              />
            </div>
          </div>

          {/* Right: deviations */}
          <div style={rightCardStyle}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <div style={{ fontSize: 18, fontWeight: 990, color: "rgba(245,245,245,0.97)" }}>Deviations</div>
              <div style={{ fontSize: 13.5, color: "rgba(200,205,215,0.92)", fontWeight: 850 }}></div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {devs.map((g) => (
                <div
                  key={g.title}
                  style={{
                    borderRadius: 18,
                    border: "1px solid rgba(255,255,255,0.08)",
                    background: "rgba(255,255,255,0.04)",
                    padding: 16,
                  }}
                >
                  <div style={{ fontSize: 16, fontWeight: 980, color: "rgba(245,245,245,0.95)" }}>
                    {g.title}
                  </div>

                  <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                    {g.bullets.map((b) => (
                      <div
                        key={b}
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          color: "rgba(220,225,235,0.95)",
                          fontSize: 14.2,
                          lineHeight: 1.45,
                          fontWeight: 750,
                        }}
                      >
                        <div
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 999,
                            background: "rgba(96,165,250,0.70)",
                            flex: "0 0 auto",
                          }}
                        />
                        <div style={{ flex: 1 }}>{b}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Screen3RangeAdjust() {
  const [rep, setRep] = useState<PreflopRep | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showDefaultOverlay, setShowDefaultOverlay] = useState(true);

  // NEW: Train/Study mode
  const [mode, setMode] = useState<TrainerMode>("train");

  // NEW: Study modal state
  const [studyCategory, setStudyCategory] = useState<StudyCategoryKey | null>(null);
  const [studyChartIndex, setStudyChartIndex] = useState(0);

  // NEW: Hand History state
  const [handHistory, setHandHistory] = useState<
    Array<{
      id: string;
      title: string;
      rep: PreflopRep;
      savedAt: number;
    }>
  >([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  // NEW: Scenario Filter state
  const [scenarioFilter, setScenarioFilter] = useState<ScenarioFilterLabel>("Any");
  const [scenarioOpen, setScenarioOpen] = useState(false);

  async function loadNext(forceNew: boolean = true) {
    setLoading(true);
    setErr(null);
    try {
      const scenarioKey = toScenarioKey(scenarioFilter);
      const next = await fetchNextRep(forceNew, scenarioKey);
      setRep(next);
    } catch (e: any) {
      setErr(e?.message ?? String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNext(true);
  }, []);

  const scenarioTitle = useMemo(() => {
    if (!rep) return "";
    const action = inferActionLabel(rep);
    const hero = rep.meta.hero_pos;
    const vil = firstActiveVillainPos(rep);
    if (action === "RFI") return `${action} ${hero}`;
    return `${action} ${hero}${vil ? ` v ${vil}` : ""}`;
  }, [rep]);

  const delta = useMemo(() => {
    if (!rep) return null;
    return computeDelta(rep.matrix.default_actions, rep.matrix.current_actions);
  }, [rep]);

  async function onSubmit() {
    if (!rep) return;
    setLoading(true);
    setErr(null);

    try {
      // NEW: save snapshot to history BEFORE submit/next
      setHandHistory((prev) => {
        const snapshot: PreflopRep = JSON.parse(JSON.stringify(rep));
        const entry = {
          id: `${snapshot.rep_id}-${Date.now()}`,
          title: scenarioTitle,
          rep: snapshot,
          savedAt: Date.now(),
        };
        const next = [entry, ...prev];
        return next.slice(0, 10);
      });

      const payload: PreflopSubmitIn = {
        rep_id: rep.rep_id,
        meta: rep.meta,
        current_actions: rep.matrix.current_actions,
        delta: delta ?? undefined,
        notes: null,
      };

      const scenarioKey = toScenarioKey(scenarioFilter);
      if (scenarioKey) payload.next_scenario_type = scenarioKey;

      const next = await submitRep(payload);
      setRep(next);
      setHistoryOpen(false);
      setScenarioOpen(false);
    } catch (e: any) {
      setErr(e?.message ?? String(e));
    } finally {
      setLoading(false);
    }
  }

  const pageStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    padding: 14,
    width: "100%",
    boxSizing: "border-box",
  };

  const topCardStyle: React.CSSProperties = {
    width: "100%",
    background: "rgba(17, 24, 39, 0.55)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 18,
    padding: 12,
    boxShadow: "0 14px 38px rgba(0,0,0,0.42)",
  };

  const bodyRowStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(560px, 1fr) 460px",
    gap: 12,
    alignItems: "start",
  };

  const rightPanelStyle: React.CSSProperties = {
    background: "rgba(17, 24, 39, 0.55)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 18,
    padding: 12,
    boxShadow: "0 14px 38px rgba(0,0,0,0.42)",
    position: "sticky",
    top: 10,
  };

  const buttonStyle: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.06)",
    color: "rgba(245,245,245,0.95)",
    fontWeight: 900,
    cursor: "pointer",
    boxShadow: "0 10px 26px rgba(0,0,0,0.25)",
    whiteSpace: "nowrap",
  };

  const primaryButtonStyle: React.CSSProperties = {
    ...buttonStyle,
    background: "rgba(96,165,250,0.12)",
    border: "1px solid rgba(96,165,250,0.22)",
  };

  const historyMenuStyle: React.CSSProperties = {
    position: "absolute",
    top: "calc(100% + 8px)",
    right: 0,
    width: 360,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(15, 20, 30, 0.96)",
    boxShadow: "0 18px 46px rgba(0,0,0,0.55)",
    padding: 8,
    zIndex: 100,
  };

  const historyItemStyle: React.CSSProperties = {
    width: "100%",
    textAlign: "left",
    padding: "10px 10px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.04)",
    color: "rgba(245,245,245,0.95)",
    fontWeight: 900,
    cursor: "pointer",
  };

  // NEW: Scenario dropdown menu styles (match Hand History vibe)
  const scenarioMenuStyle: React.CSSProperties = {
    position: "absolute",
    top: "calc(100% + 8px)",
    right: 0,
    width: 240,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(15, 20, 30, 0.96)",
    boxShadow: "0 18px 46px rgba(0,0,0,0.55)",
    padding: 8,
    zIndex: 110,
  };

  const scenarioItemStyle: React.CSSProperties = {
    width: "100%",
    textAlign: "left",
    padding: "10px 10px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.04)",
    color: "rgba(245,245,245,0.95)",
    fontWeight: 900,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  };

  if (!rep) {
    return (
      <div style={pageStyle}>
        <div style={topCardStyle}>
          <div style={{ fontSize: 18, fontWeight: 950, color: "rgba(245,245,245,0.96)" }}>Loading…</div>
          <div style={{ marginTop: 10, color: "rgba(200, 205, 215, 0.92)" }}>
            {loading ? "Loading rep..." : "No rep loaded yet."}
          </div>
          {err && <div style={{ marginTop: 10, color: "rgba(248,113,113,0.95)", whiteSpace: "pre-wrap" }}>{err}</div>}
          <div style={{ marginTop: 12 }}>
            <button style={primaryButtonStyle} onClick={() => loadNext(true)} disabled={loading}>
              Load Rep
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        ...pageStyle,
        background: "radial-gradient(1200px 800px at 20% 10%, rgba(31,41,55,0.42), transparent 55%), #0b0f16",
      }}
      onClick={() => {
        // click-outside close (simple)
        if (historyOpen) setHistoryOpen(false);
        if (scenarioOpen) setScenarioOpen(false);
      }}
    >
      <div style={topCardStyle}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
            {/* Scenario title as main title; no meta pills below */}
            <div
              style={{
                fontSize: 30,
                fontWeight: 990,
                color: "rgba(245,245,245,0.97)",
                letterSpacing: 0.2,
                lineHeight: 1.02,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={mode === "train" ? scenarioTitle : "Study"}
            >
              {mode === "train" ? scenarioTitle : "Study"}
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center", position: "relative" }}>
            {/* Everything below remains EXACTLY the same in Train mode */}
            {mode === "train" ? (
              <>
                {/* NEW: Select Scenario button */}
                <div style={{ position: "relative" }} onClick={(e) => e.stopPropagation()}>
                  <button
                    style={buttonStyle}
                    onClick={() => {
                      setScenarioOpen((v) => !v);
                      setHistoryOpen(false);
                    }}
                    title="Choose which scenario group to generate"
                  >
                    Select Scenario{scenarioFilter !== "Any" ? ` • ${scenarioFilter}` : ""}
                  </button>

                  {scenarioOpen && (
                    <div style={scenarioMenuStyle}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "6px 6px 10px 6px",
                        }}
                      >
                        <div style={{ fontSize: 12.5, fontWeight: 950, color: "rgba(245,245,245,0.94)" }}>
                          Scenario Group
                        </div>
                        <div style={{ fontSize: 12, color: "rgba(200,205,215,0.90)", fontWeight: 800 }}>
                          {scenarioFilter}
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {SCENARIO_FILTERS.map((opt) => {
                          const active = opt === scenarioFilter;
                          return (
                            <button
                              key={opt}
                              style={{
                                ...scenarioItemStyle,
                                background: active ? "rgba(96,165,250,0.12)" : scenarioItemStyle.background,
                                border: active ? "1px solid rgba(96,165,250,0.22)" : scenarioItemStyle.border,
                              }}
                              onClick={() => {
                                setScenarioFilter(opt);
                                setScenarioOpen(false);
                              }}
                              title={opt === "Any" ? "No restrictions (all scenarios)" : `Only generate ${opt} scenarios`}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: 12.5,
                                    fontWeight: 950,
                                    color: "rgba(245,245,245,0.95)",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {opt}
                                </div>
                              </div>

                              <div
                                style={{
                                  fontSize: 13,
                                  fontWeight: 950,
                                  color: active ? "rgba(230,240,255,0.95)" : "rgba(200,205,215,0.85)",
                                }}
                              >
                                {active ? "✓" : ""}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>


                {/* Hand History button */}
                <div style={{ position: "relative" }} onClick={(e) => e.stopPropagation()}>
                  <button
                    style={buttonStyle}
                    onClick={() => {
                      setHistoryOpen((v) => !v);
                      setScenarioOpen(false);
                    }}
                    disabled={handHistory.length === 0}
                    title={handHistory.length === 0 ? "No saved hands yet (submit a hand to save it)" : "Open recent hands"}
                  >
                    Hand History
                  </button>

                  {historyOpen && (
                    <div style={historyMenuStyle}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "6px 6px 10px 6px",
                        }}
                      >
                        <div style={{ fontSize: 12.5, fontWeight: 950, color: "rgba(245,245,245,0.94)" }}>
                          Recent Hands
                        </div>
                        <div style={{ fontSize: 12, color: "rgba(200,205,215,0.90)", fontWeight: 800 }}>
                          {handHistory.length}/10
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {handHistory.slice(0, 10).map((h, idx) => (
                          <button
                            key={h.id}
                            style={historyItemStyle}
                            onClick={() => {
                              setRep(JSON.parse(JSON.stringify(h.rep)));
                              setHistoryOpen(false);
                            }}
                            title="Load this saved hand"
                          >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                              <div
                                style={{
                                  minWidth: 0,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {idx + 1}. {h.title}
                              </div>
                              <div style={{ fontSize: 11.5, color: "rgba(200,205,215,0.85)", fontWeight: 800 }}>
                                {new Date(h.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                

                <button style={primaryButtonStyle} onClick={onSubmit} disabled={loading}>
                  {loading ? "Saving..." : "Submit & Next"}
                </button>

                <button
                  style={buttonStyle}
                  onClick={() => loadNext(true)}
                  disabled={loading}
                  title={scenarioFilter === "Any" ? "Generate a random scenario" : `Generate a random ${scenarioFilter} scenario`}
                >
                  Random Scenario
                </button>
              </>
            ) : null}

            {/* UPDATED: Train/Study toggle moved to the far right */}
            <ModeSplitToggle
              mode={mode}
              onChange={(m) => {
                setMode(m);
                setHistoryOpen(false);
                setScenarioOpen(false);
                // close study modal when switching back to Train
                if (m === "train") setStudyCategory(null);
              }}
            />
          </div>
        </div>

        {err && <div style={{ marginTop: 10, color: "rgba(248,113,113,0.95)", whiteSpace: "pre-wrap" }}>{err}</div>}
      </div>

      {/* TRAIN mode = unchanged */}
      {mode === "train" ? (
        <div style={bodyRowStyle}>
          {/* Left column (matrix) */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <HandMatrix
              allowedActions={rep.matrix.allowed_actions}
              defaultActions={rep.matrix.default_actions}
              currentActions={rep.matrix.current_actions}
              showDefaultOverlay={showDefaultOverlay}
              onChange={(nextMap) => {
                setRep({
                  ...rep,
                  matrix: { ...rep.matrix, current_actions: nextMap },
                });
              }}
            />
          </div>

          {/* Right column (table cast) */}
          <div style={rightPanelStyle}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ fontSize: 14.5, fontWeight: 980, color: "rgba(245,245,245,0.95)" }}>Table Cast</div>
              <div style={{ fontSize: 12, color: "rgba(200,205,215,0.90)", fontWeight: 800 }}>9-max • action order</div>
            </div>

            <TableCast rep={rep} />
          </div>
        </div>
      ) : (
        // STUDY mode home screen
        <StudyHome
          onOpenCategory={(key) => {
            setStudyCategory(key);
            setStudyChartIndex(0);
          }}
        />
      )}

      {/* STUDY modal */}
      {mode === "study" && studyCategory ? (
        <StudyModal
          categoryKey={studyCategory}
          chartIndex={studyChartIndex}
          onPrev={() => {
            const group = STUDY_CATEGORY_GROUPS.find((g) => g.key === studyCategory);
            if (!group) return;
            const n = group.chartIds.length;
            setStudyChartIndex((i) => (i - 1 + n) % n);
          }}
          onNext={() => {
            const group = STUDY_CATEGORY_GROUPS.find((g) => g.key === studyCategory);
            if (!group) return;
            const n = group.chartIds.length;
            setStudyChartIndex((i) => (i + 1) % n);
          }}
          onClose={() => setStudyCategory(null)}
        />
      ) : null}
    </div>
  );
}

function DeltaPill(props: { label: string; count: number; color: string }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 8,
        alignItems: "center",
        padding: "6px 10px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.10)",
        background: "rgba(0,0,0,0.20)",
      }}
    >
      <div
        style={{
          width: 9,
          height: 9,
          borderRadius: 999,
          background: props.color,
          boxShadow: "0 0 0 2px rgba(0,0,0,0.20)",
        }}
      />
      <div style={{ fontSize: 12, fontWeight: 950, color: "rgba(245,245,245,0.92)" }}>{props.label}</div>
      <div style={{ fontSize: 12, color: "rgba(200,205,215,0.92)", fontWeight: 800 }}>{props.count}</div>
    </div>
  );
}
