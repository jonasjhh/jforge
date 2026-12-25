import { describe, expect, it } from "vitest";
import { autobLibrary } from "../autob";
import { catalogue } from "../catalogue";

describe("autobLibrary", () => {
  it.each([
    ["haste", 150, 240],
    ["shield-wall", 150, 300],
  ])(
    "given %s, when autob's library and the catalogue are read, then it lasts %i in the one and %i in the other",
    (id, autob, elsewhere) => {
      const lasting = [autobLibrary(), catalogue()].map((library) => {
        const effect = library.skills.find((s) => s.id === id)!.effect;
        return effect.type === "modify" ? effect.modifier.duration : null;
      });

      expect(lasting).toEqual([autob, elsewhere]);
    },
  );
});
