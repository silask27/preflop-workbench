// web/src/utils/matrixNormalize.ts
import type { MatrixState, TileAction } from "../api/preflopTypes";
import { make13x13Grid } from "./handGrid";

/**
 * Canonical token list (169 tokens) matching the 13×13 matrix.
 */
const ALL_TOKENS: string[] = make13x13Grid().map((c) => c.token);

/**
 * Ensures:
 * - default_actions has all 169 tokens (missing => FOLD)
 * - current_actions has all 169 tokens (missing => default[token])
 * - allowed_actions always includes FOLD
 */
export function normalizeMatrixState(matrix: MatrixState): MatrixState {
  const default_actions: Record<string, TileAction> = { ...matrix.default_actions };
  const current_actions: Record<string, TileAction> = { ...matrix.current_actions };

  for (const token of ALL_TOKENS) {
    const def = default_actions[token] ?? "FOLD";
    default_actions[token] = def;

    const cur = current_actions[token];
    current_actions[token] = cur ?? def;
  }

  // Keep strict typing here so production builds (tsc) don't fail on widened string[] inference.
  const allowed: TileAction[] = matrix.allowed_actions?.length ? matrix.allowed_actions : ["FOLD"];
  const allowed_actions: TileAction[] = allowed.includes("FOLD") ? allowed : ["FOLD", ...allowed];

  return {
    ...matrix,
    allowed_actions,
    default_actions,
    current_actions,
  };
}
