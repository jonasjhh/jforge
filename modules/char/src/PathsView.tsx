import { sourcesOf, type Archetype, type Library } from "@jforge/rules/core";
import { pathColumns, pathRows } from "./paths";

interface PathsViewProps {
  library: Library;
  onOpenClass: (id: string) => void;
}

/**
 * The class graph as a table: a column per tier, base classes (tier 0)
 * first, a row per path; a class's cell spans every path through it.
 */
export function PathsView({ library, onOpenClass }: PathsViewProps) {
  const { columns, apart } = pathColumns(library);
  const rows = pathRows(library);
  const card = (a: Archetype, note?: string) => (
    <button
      type="button"
      className="class-card"
      onClick={() => onOpenClass(a.id)}
    >
      <span className="class-card-name">{a.name}</span>
      {note && <span className="class-card-note">{note}</span>}
    </button>
  );
  const alsoFrom = (a: Archetype, from?: Archetype) => {
    const others = sourcesOf(library, a)
      .filter((s) => s.id !== from?.id)
      .map((s) => s.name);
    return others.length > 0 ? `also from ${others.join(" or ")}` : undefined;
  };
  return (
    <div className="paths">
      {columns.length === 0 && (
        <p className="muted">No class here leads to another.</p>
      )}
      {rows.length > 0 && (
        <div className="path-table-scroll">
          <table className="path-table" aria-label="Class paths">
            <thead>
              <tr>
                {columns.map((_, tier) => (
                  <th key={tier} scope="col">
                    {tier === 0 ? "Base" : `Tier ${tier}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell) => (
                    <td
                      key={cell.tier}
                      rowSpan={cell.span > 1 ? cell.span : undefined}
                    >
                      {cell.archetype &&
                        card(
                          cell.archetype,
                          alsoFrom(cell.archetype, cell.from),
                        )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {apart.length > 0 && (
        <section className="panel" aria-label="Not on a path">
          <h2>Not on a path yet</h2>
          <div className="chips">
            {apart.map((a) => (
              <span key={a.id}>{card(a)}</span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
