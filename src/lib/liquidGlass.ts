import liquidGL from "liquid-gl";

/**
 * Turns an empty element into a liquidGL refracting pane.
 *
 * `target` must be fixed or sticky and must not contain the content that should
 * stay readable on top — put it behind the panel and mark that panel
 * `data-liquid-ignore`, otherwise the page snapshot captures the panel's own
 * text and the lens draw it a second time (ghosted, doubled labels).
 *
 * Dynamic import keeps the ~300 kB shader bundle out of the entry chunk.
 */
export function mountLiquidGlass(
  target: Element,
  theme: "light" | "dark"
): { destroy: () => void } | null {
  target.setAttribute("data-liquid-lens", "");
  try {
    return liquidGL({
      target: "[data-liquid-lens]",
      snapshot: "body",
      resolution: 2,
      zIndex: 1,
      reveal: "none",
      refraction: 0.02,
      aberration: 0,
      bevelDepth: 0.045,
      bevelWidth: 0.12,
      frost: theme === "light" ? 0.35 : 0.18,
      specular: true,
      shadow: false,
      tilt: false,
      draggable: false,
      interaction: "none",
      // On white there is nothing to refract, so the pane leans on frost and a
      // faint slate dye; on dark it stays almost clear and lets the orbs through.
      tint: theme === "light" ? "rgba(15, 23, 42, 0.05)" : "rgba(255, 255, 255, 0.05)",
    });
  } catch (err) {
    target.removeAttribute("data-liquid-lens");
    console.warn("[liquidGL] initialisation failed, keeping the CSS glass:", err);
    return null;
  }
}
