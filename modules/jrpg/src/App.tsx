import { useState } from "react";
import { BattleScreen } from "@jforge/battle/screen";
import {
  battleFor,
  battleSeed,
  commitBattle,
  leaveBattle,
  loseBattle,
  startRun,
  winBattle,
  type Reward,
  type Run,
} from "../shared";
import { RunScreen } from "./RunScreen";
import { StartScreen } from "./StartScreen";
import { VictoryScreen } from "./VictoryScreen";
import { loadRun, saveRun } from "./storage";

/** The stop the party is at, told apart from every other of the run. */
const stopKey = (run: Run) => `${run.depth}-${run.position}`;

const BATTLE_LABELS = {
  exit: "← Retreat",
  exitCommitted: "Give up",
  won: "Collect rewards",
  lost: "End of the run",
  back: null,
};

/**
 * The game's screens, in the order a run goes through them: start, then map
 * and encounter (a battle ends on the victory screen) in turn to the end of
 * the level, the town, and the next level's map.
 */
export function App() {
  const [run, setRun] = useState<Run | null>(loadRun);
  // On the battle screen. A fight the party has acted in is never left
  // standing, so a run saved in one opens in it (from its start).
  const [fighting, setFighting] = useState(() => run?.committed === true);
  // The stop the party went to from the map; once it is past, that is the
  // map's again.
  const [entered, setEntered] = useState<string | null>(null);
  // Times the battle at hand was started over; a new one remounts it.
  const [attempt, setAttempt] = useState(0);
  // What the last battle paid, shown until the player goes on.
  const [reward, setReward] = useState<Reward | null>(null);

  const update = (next: Run | null) => {
    saveRun(next);
    setRun(next);
  };

  if (run === null) {
    // A run draws from its game's content (@jforge/content).
    const library = null;
    return (
      <StartScreen
        library={library}
        onStart={(seed, chosen) => update(startRun(library, seed, chosen))}
      />
    );
  }

  const setup = fighting ? battleFor(run) : null;
  if (setup) {
    return (
      <BattleScreen
        key={`${stopKey(run)}-${attempt}`}
        setup={setup}
        seed={battleSeed(run)}
        labels={{
          ...BATTLE_LABELS,
          // A battle reopened after a reload is already committed.
          ...(run.committed ? { exit: BATTLE_LABELS.exitCommitted } : {}),
        }}
        onCommit={() => update(commitBattle(run))}
        onRetry={() => setAttempt(attempt + 1)}
        onRestart={(won, items) => {
          const result = won ? winBattle(run, items) : null;
          setReward(result?.reward ?? null);
          update(result ? result.run : loseBattle(run));
          setFighting(false);
        }}
        onExit={() => {
          if (run.committed && !window.confirm("Give up? The run ends here.")) {
            return;
          }
          update(leaveBattle(run));
          setFighting(false);
        }}
      />
    );
  }

  if (reward) {
    return (
      <VictoryScreen
        run={run}
        reward={reward}
        onContinue={() => setReward(null)}
      />
    );
  }

  return (
    <RunScreen
      run={run}
      entered={entered === stopKey(run)}
      onEnter={(next) => {
        update(next);
        setEntered(stopKey(next));
      }}
      onBack={() => setEntered(null)}
      onChange={update}
      onFight={() => setFighting(true)}
      onAbandon={() => {
        setEntered(null);
        update(null);
      }}
    />
  );
}
