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

/**
 * Clean outlined crossed-swords icon (more realistic / drawn feel).
 * Styled to look like your reference image but optimized for dark UI.
 */
function SwordIcon(props: { style?: React.CSSProperties }) {
  return (
    <svg style={props.style} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {/* left sword */}
      <path
        d="M4.2 18.7l5.3-5.3"
        stroke="rgba(245,248,252,0.95)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M7.1 21.6l-2.7-2.7c-.4-.4-.4-1.1 0-1.5l1.1-1.1c.4-.4 1.1-.4 1.5 0l2.7 2.7c.4.4.4 1.1 0 1.5l-1.1 1.1c-.4.4-1.1.4-1.5 0z"
        stroke="rgba(245,248,252,0.95)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.8 13.1L6.9 10.2c-.3-.3-.3-.8 0-1.1l7.7-7.7c.3-.3.8-.3 1.1 0l2.9 2.9c.3.3.3.8 0 1.1l-7.7 7.7c-.3.3-.8.3-1.1 0z"
        stroke="rgba(245,248,252,0.95)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* right sword */}
      <path
        d="M19.8 18.7l-5.3-5.3"
        stroke="rgba(245,248,252,0.95)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M16.9 21.6l2.7-2.7c.4-.4.4-1.1 0-1.5l-1.1-1.1c-.4-.4-1.1-.4-1.5 0l-2.7 2.7c-.4.4-.4 1.1 0 1.5l1.1 1.1c.4.4 1.1.4 1.5 0z"
        stroke="rgba(245,248,252,0.95)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14.2 13.1l2.9-2.9c.3-.3.3-.8 0-1.1l-7.7-7.7c-.3-.3-.8-.3-1.1 0L5.4 4.3c-.3.3-.3.8 0 1.1l7.7 7.7c.3.3.8.3 1.1 0z"
        stroke="rgba(245,248,252,0.65)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* subtle inner slashes (like reference icon lines) */}
      <path
        d="M10.8 6.4l1.7 1.7"
        stroke="rgba(245,248,252,0.55)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M13.2 6.1l-1.7 1.7"
        stroke="rgba(245,248,252,0.55)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Clean open-book icon (outlined, drawn feel).
 * Matches your reference but reads well on dark UI.
 */
function BookIcon(props: { style?: React.CSSProperties }) {
  return (
    <svg style={props.style} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.8 6.3c0-1 0.8-1.8 1.8-1.8h4.6c1.1 0 2.1.5 2.8 1.2.7-.7 1.7-1.2 2.8-1.2h4.6c1 0 1.8.8 1.8 1.8v12.3c0 .9-.8 1.6-1.7 1.5-2.1-.3-4.4-.2-6 .5-.6.3-1.3.3-1.9 0-1.6-.7-3.9-.8-6-.5-.9.1-1.7-.6-1.7-1.5V6.3z"
        stroke="rgba(245,248,252,0.95)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 6.2v14.7"
        stroke="rgba(245,248,252,0.65)"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M7.3 8.3h3.4"
        stroke="rgba(245,248,252,0.55)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M7.3 10.6h3.4"
        stroke="rgba(245,248,252,0.45)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M16.7 8.3h-3.4"
        stroke="rgba(245,248,252,0.55)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M16.7 10.6h-3.4"
        stroke="rgba(245,248,252,0.45)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
