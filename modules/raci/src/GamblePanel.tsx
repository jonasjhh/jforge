import { useState } from "react";
import {
  gambleDistance,
  jackpotDistance,
  type GambleChoice,
  type Player,
  type TournamentEvent,
} from "../shared";
import { HitToggle } from "./HitToggle";
import { metres, pointsText } from "./format";

interface Props {
  winner: Player;
  loser: Player;
  points: number;
  bounty: number;
  jackpot: number;
  send(event: TournamentEvent): void;
}

export function GamblePanel(props: Props) {
  const { winner, loser, points, bounty, jackpot, send } = props;
  const [choice, setChoice] = useState<GambleChoice | null>(null);
  const [hit, setHit] = useState<boolean | null>(null);

  const options: { choice: GambleChoice; title: string; text: string }[] = [
    {
      choice: "bank",
      title: "Banken",
      text: `Behold ${pointsText(points)}`,
    },
    {
      choice: "gamble",
      title: "Gamble",
      text: `${metres(gambleDistance(loser.handicap))}: treff gir ${pointsText(points * 2)}`,
    },
    {
      choice: "jackpot",
      title: "Jackpot",
      text: `${metres(jackpotDistance(loser.handicap))}: treff gir ${pointsText(points + jackpot)}`,
    },
  ];
  const needsPutt = choice === "gamble" || choice === "jackpot";
  const ready = choice === "bank" || (needsPutt && hit !== null);

  return (
    <section className="panel">
      <h2>{winner.name} vant duellen</h2>
      {bounty > 0 && (
        <p className="good">
          {winner.name} får dusøren på {pointsText(bounty)}.
        </p>
      )}
      <p>
        {loser.name} er ute med {pointsText(points)} og velger:
      </p>
      <div className="options" role="radiogroup" aria-label="Valg">
        {options.map((o) => (
          <button
            key={o.choice}
            role="radio"
            aria-checked={choice === o.choice}
            className={choice === o.choice ? "option selected" : "option"}
            onClick={() => {
              setChoice(o.choice);
              setHit(null);
            }}
          >
            <strong>{o.title}</strong>
            <span className="small">{o.text}</span>
          </button>
        ))}
      </div>
      {needsPutt && (
        <HitToggle
          label={`Putten til ${loser.name}`}
          hit={hit}
          onChange={setHit}
        />
      )}
      <button
        className="primary"
        disabled={!ready}
        onClick={() =>
          choice && send({ type: "gamble", choice, hit: hit ?? false })
        }
      >
        Registrer valget
      </button>
    </section>
  );
}
