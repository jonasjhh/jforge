import type { ReactNode } from "react";

interface Linked {
  id: string;
  name: string;
}

interface LinksProps<T extends Linked> {
  /** What the list is, for screen readers: "Skills". */
  label: string;
  items: T[];
  /** Shown when the list is empty. */
  none: string;
  /** A short note under a name; with notes, the list is one per row. */
  note?: (item: T) => string;
  /** A picture before a name. */
  icon?: (item: T) => ReactNode;
  /** Something on the far right of a row: a cost. */
  aside?: (item: T) => string;
  onOpen: (item: T) => void;
}

/**
 * A list of other content, each opening where it is shown: rows with
 * notes, or chips without.
 */
export function Links<T extends Linked>({
  label,
  items,
  none,
  note,
  icon,
  aside,
  onOpen,
}: LinksProps<T>) {
  if (items.length === 0) return <p className="muted small">{none}</p>;
  return (
    <ul className={note ? "link-rows" : "link-chips"} aria-label={label}>
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className={note ? "link-row" : "link-chip"}
            aria-label={`Open ${item.name}`}
            onClick={() => onOpen(item)}
          >
            {icon && <span className="link-icon">{icon(item)}</span>}
            <span className="link-text">
              <span className="link-name">{item.name}</span>
              {note && <span className="link-note">{note(item)}</span>}
            </span>
            {aside && <span className="link-aside">{aside(item)}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
