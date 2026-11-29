import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { PORTRAITS } from "@jforge/look";

describe("portraits", () => {
  it("given every class, enemy and summon in the catalogue, when their portraits are looked up, then each has its own icon", () => {
    const portraits = catalogue().archetypes.map((a) => a.portrait);

    const missing = portraits.filter((p) => !PORTRAITS[p]);
    const shared = portraits.filter((p, i) => portraits.indexOf(p) !== i);

    expect(missing).toEqual([]);
    expect(shared).toEqual([]);
  });
});
