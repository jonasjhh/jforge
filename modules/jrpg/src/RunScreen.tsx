import { inTown, type Run } from "../shared";
import { EncounterScreen } from "./EncounterScreen";
import { MapScreen } from "./MapScreen";
import { TownScreen } from "./TownScreen";

interface RunScreenProps {
  run: Run;
  /** Whether the party has gone from the map to the stop at hand. */
  entered: boolean;
  /** The party goes to the stop at hand; `run` is it standing there. */
  onEnter: (run: Run) => void;
  /** Back to the map from the stop at hand. */
  onBack: () => void;
  onChange: (run: Run) => void;
  onFight: () => void;
  onAbandon: () => void;
}

/** A run outside its battles: the map, the stop at hand or the town. */
export function RunScreen({
  run,
  entered,
  onEnter,
  onBack,
  onChange,
  onFight,
  onAbandon,
}: RunScreenProps) {
  if (inTown(run)) {
    return <TownScreen run={run} onChange={onChange} onAbandon={onAbandon} />;
  }
  if (entered && !run.defeated) {
    return (
      <EncounterScreen
        run={run}
        onChange={onChange}
        onFight={onFight}
        onBack={onBack}
      />
    );
  }
  return <MapScreen run={run} onEnter={onEnter} onAbandon={onAbandon} />;
}
