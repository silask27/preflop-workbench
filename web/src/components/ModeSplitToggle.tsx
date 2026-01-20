// web/src/components/ModeSplitToggle.tsx
import React from "react";

export type TrainerMode = "train" | "study";

type Props = {
  mode: TrainerMode;
  onChange: (mode: TrainerMode) => void;
};

export function ModeSplitToggle(props: Props) {
  const { mode, onChange } = props;

  // Hero-style blue highlight (matches Table Cast vibe)
  const HERO_BLUE_BG = "rgba(96,165,250,0.16)";
  const HERO_BLUE_BORDER = "rgba(96,165,250,0.55)";
  const HERO_BLUE_GLOW = "rgba(96,165,250,0.14)";

  const wrapStyle: React.CSSProperties = {
    height: 42,
    display: "flex",
    alignItems: "stretch",
    borderRadius: 16,
    overflow: "hidden",
    border: "1px solid rgba(96,165,250,0.22)",
    background:
      "linear-gradient(180deg, rgba(255,255,255,0.07), rgba(255,255,255,0.04))",
    boxShadow:
      "0 16px 34px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.04) inset, 0 0 0 1px rgba(96,165,250,0.18), 0 0 26px rgba(96,165,250,0.14)",
    transform: "translateZ(0)",
  };

  const dividerStyle: React.CSSProperties = {
    width: 1,
    background: "rgba(255,255,255,0.10)",
  };

  const halfStyle = (active: boolean): React.CSSProperties => {
    const activeBg = HERO_BLUE_BG;

    const activeBorderGlow = `0 0 0 1px ${HERO_BLUE_BORDER} inset, 0 0 0 1px rgba(96,165,250,0.35), 0 0 34px ${HERO_BLUE_GLOW}`;

    return {
      flex: 1,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
      padding: "0 14px",
      cursor: "pointer",
      userSelect: "none",
      background: active ? activeBg : "rgba(0,0,0,0)",
      boxShadow: active ? activeBorderGlow : "none",
      color: active ? "rgba(245,248,252,0.98)" : "rgba(200,207,220,0.86)",
      fontWeight: active ? 990 : 950,
      fontSize: 13.2,
      letterSpacing: 0.35,
      textShadow: active ? "0 2px 14px rgba(0,0,0,0.45)" : "none",
    };
  };

  const emojiStyle: React.CSSProperties = {
    fontSize: 17,
    lineHeight: 1,
    transform: "translateY(-0.5px)",
    filter: "drop-shadow(0 2px 10px rgba(0,0,0,0.55))",
    flex: "0 0 auto",
  };

  const labelStyle: React.CSSProperties = {
    lineHeight: 1,
    transform: "translateY(0.5px)",
  };

  return (
    <div style={wrapStyle} aria-label="Trainer mode toggle">
      <div
        style={halfStyle(mode === "train")}
        onClick={() => onChange("train")}
        title="Train mode"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onChange("train");
        }}
      >
        <span style={emojiStyle} aria-hidden="true">
          ⚔️
        </span>
        <span style={labelStyle}>Train</span>
      </div>

      <div style={dividerStyle} />

      <div
        style={halfStyle(mode === "study")}
        onClick={() => onChange("study")}
        title="Study mode"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onChange("study");
        }}
      >
        <span style={emojiStyle} aria-hidden="true">
          📖
        </span>
        <span style={labelStyle}>Study</span>
      </div>
    </div>
  );
}