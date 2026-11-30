import { useMemo } from "react";
import type { CSSProperties } from "react";
import { useTheme } from "./theme";

/**
 * Colours and tooltip styling for recharts, resolved from the app theme.
 *
 * Charts are SVG, so they do not inherit CSS classes; every colour has to be
 * passed as a prop. Keeping the two palettes in one place stops the pages from
 * hard-coding a dark tooltip that turns into a black slab on the white theme.
 */
export type ChartTheme = {
  /** Axis line and tick-label colour. */
  axis: string;
  /** Props to spread onto a recharts <Tooltip>. */
  tooltip: {
    contentStyle: CSSProperties;
    labelStyle: CSSProperties;
    itemStyle: CSSProperties;
    cursor: { fill: string };
  };
};

const DARK: ChartTheme = {
  axis: "#94a3b8",
  tooltip: {
    contentStyle: {
      background: "rgba(15, 23, 42, 0.92)",
      border: "1px solid rgba(255, 255, 255, 0.12)",
      borderRadius: 12,
      boxShadow: "0 8px 32px rgba(0, 0, 0, 0.35)",
      backdropFilter: "blur(12px)",
      color: "#e2e8f0",
      fontSize: 12,
      padding: "8px 10px",
    },
    labelStyle: { color: "#f8fafc", fontWeight: 600, marginBottom: 4 },
    itemStyle: { color: "#e2e8f0" },
    cursor: { fill: "rgba(255, 255, 255, 0.06)" },
  },
};

const LIGHT: ChartTheme = {
  axis: "#64748b",
  tooltip: {
    contentStyle: {
      background: "rgba(255, 255, 255, 0.96)",
      border: "1px solid rgba(15, 23, 42, 0.1)",
      borderRadius: 12,
      boxShadow: "0 8px 32px rgba(15, 23, 42, 0.12)",
      backdropFilter: "blur(12px)",
      color: "#0f172a",
      fontSize: 12,
      padding: "8px 10px",
    },
    labelStyle: { color: "#0f172a", fontWeight: 600, marginBottom: 4 },
    itemStyle: { color: "#334155" },
    cursor: { fill: "rgba(15, 23, 42, 0.04)" },
  },
};

export function useChartTheme(): ChartTheme {
  const { theme } = useTheme();
  return useMemo(() => (theme === "light" ? LIGHT : DARK), [theme]);
}
