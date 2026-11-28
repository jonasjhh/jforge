export type Mode = "attack" | "skills" | "move";

const MODES: [Mode, string][] = [
  ["attack", "Attack"],
  ["skills", "Skill"],
  ["move", "Move"],
];

interface ModeTabsProps {
  mode: Mode;
  hasSkills: boolean;
  onChoose: (mode: Mode) => void;
}

/**
 * What a tap on the board will do: attack, pick a skill or move. A mode,
 * not an action, so it is a segmented control rather than buttons.
 */
export function ModeTabs({ mode, hasSkills, onChoose }: ModeTabsProps) {
  return (
    <div className="segmented mode-tabs" role="group" aria-label="Action">
      {MODES.map(([kind, label]) => (
        <button
          key={kind}
          type="button"
          className={kind === mode ? "selected" : ""}
          aria-pressed={kind === mode}
          disabled={kind === "skills" && !hasSkills}
          onClick={() => onChoose(kind)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
