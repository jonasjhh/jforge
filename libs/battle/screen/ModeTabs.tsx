type Mode = "attack" | "skills" | "items" | "move";

const MODES: [Mode, string][] = [
  ["attack", "Attack"],
  ["skills", "Skill"],
  ["items", "Item"],
  ["move", "Move"],
];

interface ModeTabsProps {
  mode: Mode;
  hasSkills: boolean;
  /** Items left to use; undefined in a battle without any, with no tab. */
  itemsLeft?: number;
  onChoose: (mode: Mode) => void;
}

/**
 * What a tap on the board will do: attack, pick a skill or item, or move. A mode,
 * not an action, so it is a segmented control rather than buttons.
 */
export function ModeTabs({
  mode,
  hasSkills,
  itemsLeft,
  onChoose,
}: ModeTabsProps) {
  return (
    <div className="segmented mode-tabs" role="group" aria-label="Action">
      {MODES.filter(
        ([kind]) => kind !== "items" || itemsLeft !== undefined,
      ).map(([kind, label]) => (
        <button
          key={kind}
          type="button"
          className={kind === mode ? "selected" : ""}
          aria-pressed={kind === mode}
          disabled={
            (kind === "skills" && !hasSkills) ||
            (kind === "items" && !itemsLeft)
          }
          onClick={() => onChoose(kind)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
