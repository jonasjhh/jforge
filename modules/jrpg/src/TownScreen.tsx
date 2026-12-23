import {
  levelWaiting,
  nextLevel,
  townName,
  type Reward,
  type Run,
} from "../shared";
import { RewardPanel } from "./RewardPanel";
import { ShopPanel } from "./ShopPanel";
import { TownParty } from "./TownParty";

/** The town after a level: levelling, gear, skills and the shop. */
export function TownScreen({
  run,
  reward,
  onChange,
}: {
  run: Run;
  /** What the level's last battle paid, if the party has just arrived. */
  reward: Reward | null;
  onChange: (run: Run) => void;
}) {
  const waiting = run.party.filter((m) => levelWaiting(m) > m.level);
  return (
    <>
      <h1>{townName(run)}</h1>
      <p className="muted">
        Level {run.depth} is behind you. Levels, gear and skills can only be
        changed here, so get ready before you leave.
      </p>
      {reward && <RewardPanel reward={reward} />}
      <TownParty run={run} onChange={onChange} />
      <ShopPanel run={run} onChange={onChange} />
      <section className="panel" aria-label="Setting out">
        {waiting.length > 0 && (
          <p className="muted small">
            Can still level up: {waiting.map((m) => m.name).join(", ")}.
          </p>
        )}
        <button
          type="button"
          className="primary"
          onClick={() => onChange(nextLevel(run))}
        >
          Set out for level {run.depth + 1}
        </button>
      </section>
    </>
  );
}
