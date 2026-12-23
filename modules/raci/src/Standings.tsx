import {
  ROUNDS,
  gambleDistance,
  jackpotDistance,
  standings,
  type Tournament,
} from "../shared";
import { metres, signedMetres } from "./format";

const ROUND_NUMBERS = Array.from({ length: ROUNDS }, (_, i) => i + 1);

export function Standings({ tournament }: { tournament: Tournament }) {
  const players = standings(tournament);
  const place = (total: number) =>
    players.findIndex((p) => p.total === total) + 1;

  return (
    <>
      <section className="panel">
        <h2>Sammenlagt</h2>
        <table aria-label="Sammenlagt">
          <thead>
            <tr>
              <th>#</th>
              <th className="name">Navn</th>
              <th>Poeng</th>
              <th>Handikap</th>
              <th>Gamble</th>
              <th>Jackpot</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id} className={p.out ? "out" : ""}>
                <td>{place(p.total)}</td>
                <th scope="row" className="name">
                  {p.name}
                </th>
                <td>
                  <strong>{p.total}</strong>
                </td>
                <td>{signedMetres(p.handicap)}</td>
                <td>{metres(gambleDistance(p.handicap))}</td>
                <td>{metres(jackpotDistance(p.handicap))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">
          Handikapet gjelder hele runden. Nedtonede spillere er ute av runden.
        </p>
      </section>

      <section className="panel">
        <h2>Poeng per runde</h2>
        <table aria-label="Poeng per runde">
          <thead>
            <tr>
              <th className="name">Navn</th>
              {ROUND_NUMBERS.map((n) => (
                <th key={n}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="name">
                  {p.name}
                </th>
                {ROUND_NUMBERS.map((n) => (
                  <td key={n}>{p.rounds[n - 1] ?? "–"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
