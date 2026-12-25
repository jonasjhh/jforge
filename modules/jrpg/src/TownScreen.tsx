import { useState, type ComponentType } from "react";
import {
  canAdvance,
  canTrain,
  levelWaiting,
  nextLevel,
  townName,
  type Run,
} from "../shared";
import { Apothecary } from "./Apothecary";
import { Blacksmith, Outfitter } from "./GearShop";
import { Inn } from "./Inn";
import { RunHeader, Screen } from "./Screen";
import { TrainingHall } from "./TrainingHall";

/** What every building is given. */
export interface BuildingProps {
  run: Run;
  onChange: (run: Run) => void;
}

interface Building {
  name: string;
  icon: string;
  /** What it is for, on its sign. */
  sign: string;
  Inside: ComponentType<BuildingProps>;
}

const BUILDINGS: Building[] = [
  {
    name: "Blacksmith",
    icon: "⚒",
    sign: "Buy weapons and shields, sell gear",
    Inside: Blacksmith,
  },
  {
    name: "Outfitter",
    icon: "♦",
    sign: "Buy armour, jewellery and trinkets, sell gear",
    Inside: Outfitter,
  },
  {
    name: "Apothecary",
    icon: "⚗",
    sign: "Buy potions and other consumables",
    Inside: Apothecary,
  },
  { name: "Inn", icon: "⌂", sign: "Change the party's gear", Inside: Inn },
  {
    name: "Training hall",
    icon: "▲",
    sign: "Level up, take on a new class and train skills",
    Inside: TrainingHall,
  },
];

/** The town after a level: its square, and the buildings around it. */
export function TownScreen({
  run,
  onChange,
  onAbandon,
}: BuildingProps & { onAbandon: () => void }) {
  const [inside, setInside] = useState<Building | null>(null);
  const waiting = run.party.filter((m) => levelWaiting(m) > m.level);
  const advancing = canAdvance(run);
  const training = canTrain(run);
  if (inside) {
    return (
      <Screen
        key={inside.name}
        title={inside.name}
        header={
          <>
            <button
              type="button"
              className="link"
              onClick={() => setInside(null)}
            >
              ← Town square
            </button>
            <span className="purse">{run.gold} gold</span>
          </>
        }
      >
        <inside.Inside run={run} onChange={onChange} />
      </Screen>
    );
  }
  return (
    <Screen
      key="square"
      title={townName(run)}
      header={<RunHeader onAbandon={onAbandon} />}
    >
      <p className="muted">
        Level {run.depth} is behind you. Get ready here: levels, gear and skills
        can't be changed on the road.
      </p>
      <p className="purse">{run.gold} gold</p>
      <nav className="town" aria-label="Town square">
        {BUILDINGS.map((building) => (
          <button
            key={building.name}
            type="button"
            className="building"
            onClick={() => setInside(building)}
          >
            <span className="building-icon" aria-hidden="true">
              {building.icon}
            </span>
            <span>
              <strong>{building.name}</strong>
              <span className="muted small">{building.sign}</span>
              {building.Inside === TrainingHall && waiting.length > 0 && (
                <span className="good small">
                  Can level up: {waiting.map((m) => m.name).join(", ")}
                </span>
              )}
              {building.Inside === TrainingHall && training.length > 0 && (
                <span className="good small">
                  Talent points to spend:{" "}
                  {training.map((m) => m.name).join(", ")}
                </span>
              )}
              {building.Inside === TrainingHall && advancing.length > 0 && (
                <span className="good small">
                  Can take on a new class:{" "}
                  {advancing.map((m) => m.name).join(", ")}
                </span>
              )}
            </span>
          </button>
        ))}
      </nav>
      <button
        type="button"
        className="primary"
        onClick={() => onChange(nextLevel(run))}
      >
        Depart for level {run.depth + 1}
      </button>
    </Screen>
  );
}
