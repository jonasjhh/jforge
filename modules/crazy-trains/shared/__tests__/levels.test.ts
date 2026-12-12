import { describe, expect, it } from "vitest";
import { newGame } from "../game";
import { LEVELS } from "../levels";
import { across, buildNetwork } from "../network";
import { autoplay, waysHome, type Way } from "./autopilot";

/**
 * For each level, which of its trains' shortest ways home (by rank) the
 * autopilot drives them on: a plan that wins, found by trying them.
 */
const PLANS: Record<string, number[]> = {
  "1": [1, 0],
  "2": [2, 0, 0, 0, 0],
};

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

    it("given any track, driven either way, when a way to each station is looked for, then there is one", () => {
      const legs = network.routes.flatMap((r) =>
        [true, false].map((forward) => ({ route: r, forward })),
      );

      const stuck = legs.flatMap(({ route, forward }) =>
        level.stations
          .filter((s) => !route.platform || route.platform === s.id)
          .filter(
            (s) =>
              waysHome(network, { route: route.id, forward }, s.id, 1)
                .length === 0,
          )
          .map((s) => `${route.id}${forward ? ">" : "<"}${s.id}`),
      );

      expect(stuck).toEqual([]);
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

    it("given its switches left as they start, when it is played, then it is lost", () => {
      const game = newGame(level, "normal");

      const after = autoplay(game, {}, 120, false);

      expect(after.status).toBe("lost");
    });

    it.each(["slow", "normal", "fast"] as const)(
      "given its plan at %s speed, when the autopilot sets the switches ahead of each train, then every train gets home",
      (speed) => {
        const game = newGame(level, speed);
        const ways: Record<string, Way> = {};
        game.trains.forEach((t, i) => {
          ways[t.id] = waysHome(game.network, t.leg, t.target, 6)[
            PLANS[level.id][i]
          ];
        });

        const after = autoplay(game, ways);

        expect(after.status).toBe("won");
      },
    );
  },
);
