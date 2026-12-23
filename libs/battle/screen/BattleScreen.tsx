import { useCallback, useState } from "react";
import {
  getUnit,
  type BattleSetup,
  type Cell,
  type Command,
  type Item,
  type Unit,
} from "../engine";
import {
  loadBattleSpeed,
  nextSpeed,
  saveBattleSpeed,
  type BattleSpeed,
} from "./battleSpeed";
import { BattleHeader } from "./BattleHeader";
import { Grid } from "./Grid";
import { resultText } from "./labels";
import {
  actionName,
  aimedArea,
  ATTACK,
  canTarget,
  emphasized,
  incomingCells,
  previewFor,
  tap,
  turnKey,
  type Menu,
} from "./turnMenu";
import { TurnCommands } from "./TurnCommands";
import { TurnOrder } from "./TurnOrder";
import { UnitDetails } from "./UnitDetails";
import { coveredAfterMove, coveredFrom } from "./cover";
import { useBattle } from "./useBattle";
import { usePauseControls } from "./usePauseControls";

interface BattleScreenProps {
  setup: BattleSetup;
  seed: number;
  /**
   * After a battle: `won` starts a new encounter, otherwise a retry.
   * `items` is what the party has left of what it brought.
   */
  onRestart: (won: boolean, items: Item[]) => void;
  onExit: () => void;
  /** Called once, when the player gives the battle's first command. */
  onCommit?: () => void;
  /** Starts the battle over; offered once the player has given a command. */
  onRetry?: () => void;
  /** Wording for a host other than melee's own start screen (jrpg). */
  labels?: Partial<BattleLabels>;
}

export interface BattleLabels {
  /** The way out, in the header. */
  exit: string;
  /** The way out once the player has given a command (default: `exit`). */
  exitCommitted?: string;
  /** The main button after a victory, and after a defeat or draw. */
  won: string;
  lost: string;
  /** The second button once the battle is over; null leaves it out. */
  back: string | null;
}

const MELEE_LABELS: BattleLabels = {
  exit: "← Melee",
  won: "Next battle",
  lost: "Try again",
  back: "Back",
};

export function BattleScreen({
  setup,
  seed,
  onRestart,
  onExit,
  onCommit,
  onRetry,
  labels,
}: BattleScreenProps) {
  const text = { ...MELEE_LABELS, ...labels };
  // Whether the player has given a command in this battle yet.
  const [committed, setCommitted] = useState(false);
  // The unit whose details are open; time stands still meanwhile.
  const [inspected, setInspected] = useState<string | null>(null);
  // Paused by the player, or because they left the app.
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<BattleSpeed>(loadBattleSpeed);
  const toggleSpeed = () => {
    const next = nextSpeed(speed);
    setSpeed(next);
    saveBattleSpeed(next);
  };
  const {
    state,
    log,
    hits,
    actorId,
    lastAction,
    actionArea,
    coveredIds,
    command: send,
  } = useBattle(setup, seed, paused || inspected !== null, speed);
  const command = (given: Command) => {
    if (!committed) {
      setCommitted(true);
      onCommit?.();
    }
    send(given);
  };
  const over = state.phase.kind === "over";
  const showPaused = paused && !over;
  usePauseControls(setPaused, over);
  const inspectedUnit = inspected ? getUnit(state, inspected) : null;
  const closeDetails = useCallback(() => setInspected(null), []);
  const { phase } = state;
  const active =
    phase.kind === "awaitingCommand" ? getUnit(state, phase.unitId) : null;

  // The menu belongs to one turn; every turn starts on Attack.
  const turn = turnKey(state, active);
  const [chosen, setChosen] = useState<{ turn: string; menu: Menu } | null>(
    null,
  );
  const menu = turn && chosen?.turn === turn ? chosen.menu : ATTACK;
  const choose = (next: Menu) => turn && setChosen({ turn, menu: next });

  const onTarget = (cell: Cell) => {
    if (!active) return;
    const result = tap(state, active, menu, cell);
    if (result?.type === "aim") choose(result.menu);
    else if (result) command(result.command);
  };

  const aim = menu.kind === "skill" ? menu.aim : null;
  const gridProps = {
    state,
    hits,
    activeId: active?.id ?? null,
    actorId,
    canTarget: (cell: Cell) => canTarget(state, active, menu, cell),
    onTarget,
    actionName: actionName(menu),
    area: aimedArea(state, active, menu) ?? actionArea,
    aim,
    incoming: incomingCells(state),
    emphasize: (unit: Unit) => emphasized(active, menu, unit),
    onInspect: (unit: Unit) => setInspected(unit.id),
    preview: (unit: Unit) => previewFor(state, active, menu, unit),
    covered: (unit: Unit) =>
      coveredIds.includes(unit.id) || coveredFrom(state, active, menu, unit),
    coveredCell: (cell: Cell) => coveredAfterMove(state, active, menu, cell),
  };

  return (
    <main className="battle">
      <BattleHeader
        exitLabel={committed ? (text.exitCommitted ?? text.exit) : text.exit}
        onExit={onExit}
        seed={seed}
        over={over}
        onRetry={committed ? onRetry : undefined}
        speed={speed}
        onToggleSpeed={toggleSpeed}
        onPause={() => setPaused(true)}
      />

      <TurnOrder state={state} />
      <p className="side-label">Enemies</p>
      <div className="board">
        <Grid side="enemy" {...gridProps} />
        <div className="frontline" aria-hidden="true" />
        <Grid side="player" {...gridProps} />
      </div>
      <p className="side-label">Party</p>

      <section className="commands">
        <p
          className={`last-action${actorId ? " fresh" : ""}`}
          aria-live="polite"
        >
          {lastAction ?? "Time is moving…"}
        </p>

        {active && (
          <TurnCommands
            state={state}
            active={active}
            menu={menu}
            choose={choose}
            command={command}
          />
        )}

        {phase.kind === "over" && (
          <>
            <p className={`result result-${phase.winner ?? "draw"}`}>
              {resultText(phase.winner)}
            </p>
            <div className="command-list">
              <button
                type="button"
                className="command action"
                onClick={() =>
                  onRestart(phase.winner === "player", state.items)
                }
              >
                {phase.winner === "player" ? text.won : text.lost}
              </button>
              {text.back !== null && (
                <button type="button" className="command" onClick={onExit}>
                  {text.back}
                </button>
              )}
            </div>
          </>
        )}
      </section>

      <ol className="log" aria-label="Battle log">
        {log.slice(0, 6).map((line, i) => (
          <li key={log.length - i}>{line}</li>
        ))}
      </ol>
      {showPaused && (
        <button
          type="button"
          className="pause-overlay"
          onClick={() => setPaused(false)}
          autoFocus
        >
          <span className="pause-title">Paused</span>
          <span className="pause-hint">Tap to resume</span>
        </button>
      )}
      {inspectedUnit && (
        <UnitDetails
          unit={inspectedUnit}
          time={state.time}
          speed={speed}
          onClose={closeDetails}
        />
      )}
    </main>
  );
}
