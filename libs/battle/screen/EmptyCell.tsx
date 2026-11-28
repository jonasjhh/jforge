import { CoverMark } from "./CoverMark";

/** A cell with nobody in it: a place to step to or aim at. */
interface EmptyCellProps {
  label: string;
  targetable: boolean;
  inArea: boolean;
  aimed: boolean;
  incoming: boolean;
  /** A step here would end in cover. */
  covered: boolean;
  onClick: () => void;
}

export function EmptyCell({
  label,
  targetable,
  inArea,
  aimed,
  incoming,
  covered,
  onClick,
}: EmptyCellProps) {
  const classes = [
    "cell",
    "empty",
    targetable ? "targetable" : "",
    inArea ? "in-area" : "",
    aimed ? "aimed" : "",
    incoming ? "incoming" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return targetable ? (
    <button
      type="button"
      className={classes}
      role="gridcell"
      aria-label={label}
      onClick={onClick}
    >
      {covered && <CoverMark />}
    </button>
  ) : (
    <div className={classes} role="gridcell" />
  );
}
