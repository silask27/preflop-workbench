// web/src/components/HandMatrix.tsx
import React, { useMemo, useState } from "react";
import type { TileAction } from "../api/preflopTypes";
import { make13x13Grid } from "../utils/handGrid";

type DeltaKind = "none" | "added" | "removed" | "changed";

type Props = {
  allowedActions: TileAction[]; // e.g. ["FOLD","RAISE"] or ["FOLD","CALL","RAISE"]
  defaultActions: Record<string, TileAction>;
  currentActions: Record<string, TileAction>;

  showDefaultOverlay: boolean;
  maxWidth?: number; // OPTIONAL: lets parent slightly shrink matrix size

  title?: string;
  titleFontSize?: number;
  titleColor?: string;

  onChange: (next: Record<string, TileAction>) => void;
};

function cycleAction(current: TileAction, allowed: TileAction[]): TileAction {
  const idx = allowed.indexOf(current);
  if (idx === -1) return allowed[0];
  return allowed[(idx + 1) % allowed.length];
}

function getDeltaKind(def: TileAction, cur: TileAction): DeltaKind {
  if (def === cur) return "none";

  const defIsFold = def === "FOLD";
  const curIsFold = cur === "FOLD";

  if (defIsFold && !curIsFold) return "added";
  if (!defIsFold && curIsFold) return "removed";
  return "changed"; // CALL <-> RAISE
}

/**
 * Solid, non-opaque tile palette (matches the screenshot feel).
 * We’ll later move these into CSS vars in index.css, but keeping here for now
 * so the matrix immediately looks right.
 */
function bgForAction(action: TileAction): string {
  if (action === "RAISE") return "#D24A4A"; // muted red
  if (action === "CALL") return "#21B06B"; // muted green
  return "#3C4553"; // grey fold
}

function borderForAction(action: TileAction): string {
  if (action === "RAISE") return "rgba(210, 74, 74, 0.90)";
  if (action === "CALL") return "rgba(33, 176, 107, 0.90)";
  return "rgba(255,255,255,0.10)";
}

function textForAction(action: TileAction): string {
  // Slightly dim fold text, keep call/raise crisp
  if (action === "FOLD") return "rgba(235, 240, 248, 0.78)";
  return "rgba(245, 248, 252, 0.92)";
}

export function HandMatrix(props: Props) {
  const { allowedActions, defaultActions, currentActions, showDefaultOverlay, onChange } = props;

  const cells = useMemo(() => make13x13Grid(), []);
  const [hoverToken, setHoverToken] = useState<string | null>(null);

  // NEW: dims unchanged tiles when enabled
  const [showChangesOnly, setShowChangesOnly] = useState<boolean>(false);

  function handleClick(token: string) {
    const cur = currentActions[token] ?? "FOLD";
    const nextAction = cycleAction(cur, allowedActions);

    const nextMap: Record<string, TileAction> = {
      ...currentActions,
      [token]: nextAction,
    };

    onChange(nextMap);
  }

  function handleReset() {
    // Reset back to the provided default map (full canonical reset)
    onChange({ ...defaultActions });
  }

  const containerStyle: React.CSSProperties = {
    width: "100%",
    background: "rgba(17, 24, 39, 0.55)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 18,
    padding: 12,
    boxShadow: "0 14px 38px rgba(0,0,0,0.42)",
  };

  // NEW: header row inside the matrix card
  const headerRowStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 10,
  };

  const headerRightStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
  };

  const smallBtnStyle: React.CSSProperties = {
    padding: "8px 10px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.06)",
    color: "rgba(245,248,252,0.92)",
    fontWeight: 900,
    fontSize: 12,
    cursor: "pointer",
    userSelect: "none",
  };

  const toggleBtnStyle = (on: boolean): React.CSSProperties => ({
    ...smallBtnStyle,
    background: on ? "rgba(33, 176, 107, 0.18)" : "rgba(255,255,255,0.06)",
    border: on ? "1px solid rgba(33, 176, 107, 0.45)" : "1px solid rgba(255,255,255,0.10)",
  });

  // This is the key: always a square area, and scale the grid inside it.
  const squareWrapStyle: React.CSSProperties = {
    width: "100%",
    maxWidth: props.maxWidth ?? 740, // NEW: allows parent override
    aspectRatio: "1 / 1",
    margin: "0 auto",
  };


  const gridStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    display: "grid",
    gridTemplateColumns: "repeat(13, minmax(0, 1fr))",
    gridTemplateRows: "repeat(13, minmax(0, 1fr))",
    gap: 6,
  };

  return (
    <div style={containerStyle}>
      {/* NEW: Matrix header controls */}
      <div style={headerRowStyle}>
        <div
          style={{
            fontSize: props.titleFontSize ?? 14.5,
            fontWeight: 900,
            color: props.titleColor ?? "rgba(200,205,215,0.92)",
          }}
        >
          {props.title ?? "Range Matrix"}
        </div>

        <div style={headerRightStyle}>
          <button
            style={toggleBtnStyle(showChangesOnly)}
            onClick={() => setShowChangesOnly((v) => !v)}
            title="Dim unchanged tiles so only deviations pop"
          >
            Show Changes
          </button>

          <button style={smallBtnStyle} onClick={handleReset} title="Revert matrix back to default">
            Reset
          </button>
        </div>
      </div>

      <div style={squareWrapStyle}>
        <div style={gridStyle}>
          {cells.map((cell) => {
            const token = cell.token;
            const cur = currentActions[token] ?? "FOLD";
            const def = defaultActions[token] ?? "FOLD";
            const deltaKind = getDeltaKind(def, cur);

            const isHover = hoverToken === token;
            const isChanged = def !== cur;
            const dimTile = showChangesOnly && !isChanged;

            // NEW: small default corner marker size (instead of 50/50 split)
            const cornerSize = 20; // px: "just the top-left corner"

            const tileStyle: React.CSSProperties = {
              position: "relative",
              borderRadius: 10,
              border: `1px solid ${borderForAction(cur)}`,
              background: bgForAction(cur),
              cursor: "pointer",
              userSelect: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial",
              fontSize: 12.25,
              letterSpacing: 0.2,
              color: textForAction(cur),
              fontWeight: 800,
              transition: "transform 90ms ease, box-shadow 120ms ease, filter 120ms ease, opacity 120ms ease",
              transform: isHover ? "translateY(-1px)" : "translateY(0)",
              filter: isHover ? "brightness(1.05)" : "brightness(1)",
              opacity: dimTile ? 0.28 : 1,
              boxShadow: isHover ? "0 14px 26px rgba(0,0,0,0.42)" : "0 10px 18px rgba(0,0,0,0.28)",
              overflow: "hidden",
            };

            // Default overlay outlines (kept for unchanged tiles)
            const showRaiseGhost = showDefaultOverlay && !isChanged && def === "RAISE";
            const showCallGhost = showDefaultOverlay && !isChanged && def === "CALL";

            const tooltip = def === cur ? token : `${token}  •  Default: ${def} → Now: ${cur}`;

            // NEW: default-corner marker (only when changed)
            const defaultCornerStyle: React.CSSProperties = {
              position: "absolute",
              top: 0,
              left: 0,
              width: cornerSize,
              height: cornerSize,
              background: bgForAction(def),
              clipPath: "polygon(0 0, 100% 0, 0 100%)",
              pointerEvents: "none",
              opacity: 1,
            };

            // NEW: subtle corner border divider to improve readability
            const defaultCornerOutline: React.CSSProperties = {
              position: "absolute",
              top: 0,
              left: 0,
              width: cornerSize,
              height: cornerSize,
              clipPath: "polygon(0 0, 100% 0, 0 100%)",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.22)",
              pointerEvents: "none",
              opacity: 0.55,
            };

            // NEW: top-right delta icons (+ / − / →)
            const deltaIcon = deltaKind === "added" ? "+" : deltaKind === "removed" ? "−" : deltaKind === "changed" ? "→" : null;

            return (
              <div
                key={`${cell.row}-${cell.col}`}
                style={tileStyle}
                title={tooltip}
                onClick={() => handleClick(token)}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setHoverToken(token)}
                onMouseLeave={() => setHoverToken(null)}
              >
                {/* NEW: small default corner marker when changed */}
                {isChanged && (
                  <>
                    <div style={defaultCornerStyle} />
                    <div style={defaultCornerOutline} />
                  </>
                )}

                {/* default overlay ghost outline (only when NOT changed) */}
                {showRaiseGhost && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 6,
                      borderRadius: 8,
                      border: "1px solid rgba(210, 74, 74, 0.75)",
                      boxShadow: "inset 0 0 0 1px rgba(210, 74, 74, 0.25)",
                      pointerEvents: "none",
                      opacity: 0.55,
                    }}
                  />
                )}

                {showCallGhost && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 6,
                      borderRadius: 8,
                      border: "1px solid rgba(33, 176, 107, 0.75)",
                      boxShadow: "inset 0 0 0 1px rgba(33, 176, 107, 0.22)",
                      pointerEvents: "none",
                      opacity: 0.55,
                    }}
                  />
                )}

                {/* NEW: delta icon top-right for added/removed/changed */}
                {deltaIcon && (
                  <div
                    style={{
                      position: "absolute",
                      top: 2,
                      right: 7,
                      fontSize: 13,
                      lineHeight: "12px",
                      color: "rgba(245, 248, 252, 0.95)",
                      fontWeight: 950,
                      textShadow: "0 1px 10px rgba(0,0,0,0.65)",
                      pointerEvents: "none",
                    }}
                  >
                    {deltaIcon}
                  </div>
                )}

                <span style={{ position: "relative" }}>{token}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* legend */}
      <div
        style={{
          marginTop: 12,
          display: "flex",
          gap: 10,
          alignItems: "center",
          justifyContent: "space-between",
          color: "rgba(200,205,215,0.92)",
          fontSize: 12,
        }}
      >
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <LegendDot label="Fold" color="#3C4553" />
          <LegendDot label="Call/Limp" color="#21B06B" />
          <LegendDot label="Raise" color="#D24A4A" />
        </div>

        {/* UPDATED: delta legend to match new icons */}
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <LegendIcon label="Added" icon="+" />
          <LegendIcon label="Removed" icon="−" />
          <LegendIcon label="Changed" icon="→" />
        </div>
      </div>
    </div>
  );
}

function LegendDot(props: { label: string; color: string }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <div
        style={{
          width: 10,
          height: 10,
          borderRadius: 999,
          background: props.color,
          boxShadow: "0 0 0 2px rgba(0,0,0,0.20)",
        }}
      />
      <span>{props.label}</span>
    </div>
  );
}

// NEW: legend icon pill for + / − / →
function LegendIcon(props: { label: string; icon: string }) {
  return (
    <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
      <div
        style={{
          width: 16,
          height: 16,
          borderRadius: 6,
          border: "1px solid rgba(255,255,255,0.14)",
          background: "rgba(0,0,0,0.18)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "rgba(245,248,252,0.92)",
          fontWeight: 950,
          fontSize: 12,
          lineHeight: "12px",
          boxShadow: "0 0 0 2px rgba(0,0,0,0.16)",
        }}
      >
        {props.icon}
      </div>
      <span>{props.label}</span>
    </div>
  );
}

function LegendBadge(props: { label: string; color: string }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <div
        style={{
          width: 10,
          height: 10,
          borderRadius: 4,
          background: props.color,
          boxShadow: "0 0 0 2px rgba(0,0,0,0.18)",
        }}
      />
      <span>{props.label}</span>
    </div>
  );
}
