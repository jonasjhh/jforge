import { archetypeOf, type Library } from "@jforge/rules/core";
import {
  ADVANCE_LEVELS,
  MIN_LEVEL_LENGTH,
  START_LEVEL,
  runLibrary,
  startingParty,
} from "../shared";
import { meta } from "../meta";

const newSeed = () => Math.floor(Math.random() * 1_000_000);

interface StartScreenProps {
  /** The content to start from; null for the game's own. */
  library: Library | null;
  onStart: (seed: number) => void;
}

/** Before a run: who sets out, one hero of each base class. */
export function StartScreen({ library, onStart }: StartScreenProps) {
  const world = runLibrary(library);
  return (
    <main className="page">
      <a className="back" href="/">
        ← jforge
      </a>
      <h1>{meta.title}</h1>
      <p className="muted">
        Travel levels {MIN_LEVEL_LENGTH} or more stops long, choosing your road
        where it splits: battles, allies to meet, gear to find and places to
        train. Battles pay experience and gold. Lose one and the run is over.
      </p>

      <section className="panel" aria-label="Setting out">
        <h2>Setting out</h2>
        <ul className="setting-out">
          {startingParty(library).map((hero) => (
            <li key={hero.id}>
              <strong>{hero.name}</strong>{" "}
              <span className="muted small">
                {archetypeOf(world, hero)?.name} · Level {START_LEVEL}
              </span>
            </li>
          ))}
        </ul>
        <p className="muted small">
          In town they can take on a new class at level {ADVANCE_LEVELS[0]} and
          specialise at level {ADVANCE_LEVELS[1]}. Others may join on the road.{" "}
          <a href="/char/">Char</a> shows every class and where it leads.
        </p>
        <button
          type="button"
          className="primary"
          onClick={() => onStart(newSeed())}
        >
          Set out
        </button>
      </section>
    </main>
  );
}
