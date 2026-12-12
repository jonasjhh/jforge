import type { ModuleMeta } from "../../tooling/module-meta.ts";

export const meta: ModuleMeta = {
  name: "crazy-trains",
  title: "Crazy trains",
  description:
    "Flip the switches and lead every train to its station without a crash.",
  themeColor: "#16261c",
  devPort: 5185,
  // A board to play in landscape or portrait, with nothing in the way.
  display: "fullscreen",
  orientation: "any",
};
