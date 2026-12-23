import {
  inTown,
  levelWaiting,
  townName,
  type Reward,
  type Run,
} from "../shared";
import { Screen } from "./Screen";

/** After a won battle: what it paid, then on to the map or the town. */
export function VictoryScreen({
  run,
  reward,
  onContinue,
}: {
  /** The run with the reward already in it. */
  run: Run;
  reward: Reward;
  onContinue: () => void;
}) {
  const ready = run.party.filter((m) => levelWaiting(m) > m.level);
  return (
    <Screen title="Victory">
      <section className="panel reward" aria-label="Rewards">
        <ul>
          {new Set(reward.xp).size === 1 ? (
            <li>Everyone gains {reward.xp[0]} XP</li>
          ) : (
            run.party.map((m, i) => (
              <li key={m.id}>
                {m.name} gains {reward.xp[i]} XP
              </li>
            ))
          )}
          <li>
            The party loots {reward.gold} gold and now has {run.gold}
          </li>
        </ul>
        {ready.length > 0 && (
          <p className="good small">
            Ready to level up in town: {ready.map((m) => m.name).join(", ")}
          </p>
        )}
        <button type="button" className="primary" onClick={onContinue}>
          {inTown(run) ? `Enter ${townName(run)}` : "Back to the map"}
        </button>
      </section>
    </Screen>
  );
}
