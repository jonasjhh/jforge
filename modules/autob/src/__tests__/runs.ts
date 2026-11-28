import { autobLibrary } from "@jforge/content/autob";
import {
  BENCH_SIZE,
  SHOP_SIZE,
  startRun,
  type OwnedUnit,
  type Run,
} from "../../shared";

export const library = autobLibrary();

export const unit = (
  uid: string,
  stars = 1,
  characterId = "autob-class-knight",
): OwnedUnit => ({
  uid,
  characterId,
  stars,
});

/** A run of rich pockets, a shop of Knights and these units on the bench. */
export const runWith = (
  bench: OwnedUnit[] = [],
  changes: Partial<Run> = {},
): Run => ({
  ...startRun(library, 1),
  gold: 30,
  shop: Array.from({ length: SHOP_SIZE }, () => "autob-class-knight"),
  bench: Array.from({ length: BENCH_SIZE }, (_, i) => bench[i] ?? null),
  ...changes,
});
