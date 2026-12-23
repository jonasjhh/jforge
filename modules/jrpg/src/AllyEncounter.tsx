import { archetypeOf, type Character } from "@jforge/rules/core";
import {
  canRecruit,
  gearOf,
  recruitOf,
  resolveAlly,
  type Run,
} from "../shared";

/** A traveller met on the road: welcome them, or let them go. */
export function AllyEncounter({
  run,
  character: offered,
  step,
  onChange,
}: {
  run: Run;
  /** The traveller the encounter offers. */
  character: Character;
  /** Where on the level this is: "3 of 8". */
  step: string;
  onChange: (run: Run) => void;
}) {
  const character = recruitOf(run) ?? { ...offered, level: 1 };
  const type = archetypeOf(run.library, character);
  const room = canRecruit(run);
  const kit = Object.values(character.gear).flatMap(
    (id) => gearOf(run, id)?.name ?? [],
  );
  return (
    <section className="panel" aria-label="Encounter">
      <h2>
        A traveller <span className="muted small">{step}</span>
      </h2>
      <p>
        {type?.name === character.name ? "A " : ""}
        <strong>{character.name}</strong>
        {type && type.name !== character.name
          ? `, a level ${character.level} ${type.name},`
          : ""}{" "}
        offers to join you.
      </p>
      {kit.length > 0 && (
        <p className="muted small">Brings along: {kit.join(", ")}.</p>
      )}
      {room ? (
        <div className="button-row">
          <button
            type="button"
            className="primary"
            onClick={() => onChange(resolveAlly(run, true))}
          >
            Welcome {character.name}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => onChange(resolveAlly(run, false))}
          >
            Move on
          </button>
        </div>
      ) : (
        <>
          <p className="muted small">
            Your party is full. {character.name} can take someone's place: they
            leave, and their gear goes in the bag.
          </p>
          <div className="choices">
            {run.party.map((member) => (
              <button
                key={member.id}
                type="button"
                className="secondary"
                onClick={() => onChange(resolveAlly(run, true, member.id))}
              >
                Replace {member.name}
              </button>
            ))}
            <button
              type="button"
              className="secondary"
              onClick={() => onChange(resolveAlly(run, false))}
            >
              Move on
            </button>
          </div>
        </>
      )}
    </section>
  );
}
