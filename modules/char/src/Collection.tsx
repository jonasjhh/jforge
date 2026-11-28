import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Grouping } from "./groups";

interface Named {
  id: string;
  name: string;
}

interface CollectionProps<T extends Named> {
  /** What one item is called: "skill", "class". */
  noun: string;
  /** What the list is called, as on its tab: "Skills", "Classes". */
  title: string;
  items: T[];
  /** A short note under the name in the list; searched with the name. */
  note: (item: T) => string;
  /** A picture before the name, if items have one. */
  icon?: (item: T) => ReactNode;
  /** Groups the list under headings, in the grouping's order. */
  grouping?: Grouping<T>;
  /** The item open, or null for none. */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** What the open item shows. */
  children: (item: T) => ReactNode;
}

/** Whether an item's name or note contains the search, ignoring case. */
const matches = (query: string, ...texts: string[]) => {
  const q = query.trim().toLowerCase();
  return q === "" || texts.some((t) => t.toLowerCase().includes(q));
};

/**
 * A list of content and the page of the one picked. On a phone the page
 * takes the list's place, with a way back; on a wide screen they sit side
 * by side (see index.css). Read-only: content is changed in code.
 */
export function Collection<T extends Named>({
  noun,
  title,
  items,
  note,
  icon,
  grouping,
  selectedId,
  onSelect,
  children,
}: CollectionProps<T>) {
  const [query, setQuery] = useState("");
  const selected = items.find((item) => item.id === selectedId);
  const rank = (item: T) => {
    const at = grouping ? grouping.order.indexOf(grouping.groupOf(item)) : 0;
    return at < 0 ? grouping!.order.length : at;
  };
  const shown = items
    .filter((item) => matches(query, item.name, note(item)))
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index)
    .map(({ item }) => item);
  const headingOf = (item: T, at: number) => {
    if (!grouping) return null;
    const group = grouping.groupOf(item);
    const before = shown[at - 1];
    return before && grouping.groupOf(before) === group ? null : group;
  };
  const editor = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const lastOpen = useRef<string | null>(null);

  // Bring the page into view when an item opens, and the item back into
  // view in the list when its page closes.
  const openId = selected?.id ?? null;
  useEffect(() => {
    if (openId) {
      lastOpen.current = openId;
      const top = editor.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) editor.current?.scrollIntoView?.({ block: "start" });
    } else if (lastOpen.current) {
      list.current
        ?.querySelector(`[data-id="${CSS.escape(lastOpen.current)}"]`)
        ?.scrollIntoView?.({ block: "center" });
      lastOpen.current = null;
    }
  }, [openId]);

  return (
    <div className={`collection${selected ? " has-selection" : ""}`}>
      <div className="browse">
        <input
          type="search"
          className="search"
          aria-label={`Search ${title.toLowerCase()}`}
          placeholder={`Search ${items.length} ${title.toLowerCase()}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <ul className="items" aria-label={`${noun} list`} ref={list}>
          {shown.map((item, at) => {
            const heading = headingOf(item, at);
            return (
              <li key={item.id}>
                {heading && <h3 className="list-group">{heading}</h3>}
                <button
                  type="button"
                  data-id={item.id}
                  className={`item${item.id === selectedId ? " selected" : ""}`}
                  aria-pressed={item.id === selectedId}
                  onClick={() =>
                    onSelect(item.id === selectedId ? null : item.id)
                  }
                >
                  {icon && <span className="item-icon">{icon(item)}</span>}
                  <span className="item-text">
                    <span className="item-name">
                      {item.name || "(unnamed)"}
                    </span>
                    <span className="item-note">{note(item)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {items.length === 0 && <p className="muted">Nothing here yet.</p>}
        {items.length > 0 && shown.length === 0 && (
          <p className="muted">Nothing matches “{query.trim()}”.</p>
        )}
      </div>
      {selected ? (
        <section
          ref={editor}
          className="panel editor"
          aria-label={selected.name}
        >
          <button
            type="button"
            className="back-button"
            onClick={() => onSelect(null)}
          >
            ← {title}
          </button>
          {children(selected)}
        </section>
      ) : (
        <p className="panel no-selection muted">Pick a {noun} to see it.</p>
      )}
    </div>
  );
}
