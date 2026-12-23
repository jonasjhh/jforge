import { inTown, type Reward, type Run } from "../shared";
import { LevelMap } from "./LevelMap";
import { PartyPanel } from "./PartyPanel";
import { EncounterPanel } from "./EncounterPanel";
import { RewardPanel } from "./RewardPanel";
import { TownScreen } from "./TownScreen";

interface RunScreenProps {
  run: Run;
  /** What the battle just won paid, if the party has not moved on yet. */
  reward: Reward | null;
  onChange: (run: Run) => void;
  onFight: () => void;
  onAbandon: () => void;
}

/**
 * The map: the level's encounters, the one at hand, and the party. After
 * the level, the town.
 */
export function RunScreen({
  run,
  reward,
  onChange,
  onFight,
  onAbandon,
}: RunScreenProps) {
  return (
    <main className="page">
      <header className="run-header">
        <a className="back" href="/">
          ← jforge
        </a>
        <button type="button" className="link" onClick={onAbandon}>
          {run.defeated ? "New run" : "Abandon run"}
        </button>
      </header>
      {inTown(run) ? (
        <TownScreen run={run} reward={reward} onChange={onChange} />
      ) : (
        <>
          <h1>Level {run.depth}</h1>
          <LevelMap run={run} onChange={onChange} />
          {reward && <RewardPanel reward={reward} />}
          <EncounterPanel
            run={run}
            onChange={onChange}
            onFight={onFight}
            onAbandon={onAbandon}
          />
          <PartyPanel run={run} />
        </>
      )}
    </main>
  );
}
