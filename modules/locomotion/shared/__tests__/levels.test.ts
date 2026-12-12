import { describe, expect, it } from "vitest";
import { LEVELS } from "../levels";
import { across, buildNetwork } from "../network";

describe.each(LEVELS.map((level) => [level.name, level] as const))(
  "the level %s",
  (_, level) => {
    const network = buildNetwork(level.cols, level.rows, level.pieces);

    it("given its track, when every route's ends are followed, then each goes on to more track: there is no dead end", () => {
      const deadEnds = network.routes
        .flatMap((r) => r.ends)
        .filter((end) => !across(network, end));

      expect(deadEnds).toEqual([]);
    });

    it("given its pieces, when they are laid, then all lie on the map", () => {
      const outside = level.pieces.filter(
        (p) =>
          p.at.col < 0 ||
          p.at.row < 0 ||
          p.at.col >=
            level.cols - (p.kind === "station" && p.along === "EW" ? 1 : 0) ||
          p.at.row >=
            level.rows - (p.kind === "station" && p.along === "NS" ? 1 : 0),
      );

      expect(outside).toEqual([]);
    });

    it("given its trains, when their stations are looked up, then each starts and ends at a station on the map", () => {
      const platforms = network.routes.flatMap((r) =>
        r.platform ? [r.platform] : [],
      );

      const missing = level.trains
        .flatMap((t) => [t.from, t.target])
        .filter((id) => !platforms.includes(id));

      expect(missing).toEqual([]);
    });

    it("given its stations, when they are listed, then each has a platform on the map", () => {
      const platforms = network.routes.flatMap((r) =>
        r.platform ? [r.platform] : [],
      );

      expect(platforms.sort()).toEqual(level.stations.map((s) => s.id).sort());
    });
  },
);
