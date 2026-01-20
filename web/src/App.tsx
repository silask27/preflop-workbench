// web/src/App.tsx
import React from "react";
import Screen3RangeAdjust from "./screens/Screen3RangeAdjust";

export default function App() {
  const appStyle: React.CSSProperties = {
    minHeight: "100vh",
    width: "100%",
    background: "var(--bg)",
    color: "var(--text)",
  };

  return (
    <div style={appStyle}>
      <Screen3RangeAdjust />
    </div>
  );
}
