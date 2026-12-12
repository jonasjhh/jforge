import {
  allCars,
  cellsOf,
  isLocked,
  pointAt,
  sidePoint,
  type Car,
  type Game,
  type Path,
  type Piece,
  type Point,
  type Side,
  type Station,
  type Switch,
} from "../shared";

interface BoardProps {
  game: Game;
  onFlip: (id: string) => void;
}

const SIDE_NAMES: Record<Side, string> = {
  N: "north",
  E: "east",
  S: "south",
  W: "west",
};

const line = (points: Point[]) =>
  points.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(" ");

/** The first `length` of a path, from its start or from its end. */
function stretch(path: Path, fromStart: boolean, length: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= 6; i++) {
    const d = (length * i) / 6;
    points.push(pointAt(path, fromStart ? d : path.length - d));
  }
  return points;
}

/** Trees and houses on the tiles with no track, the same every time. */
function scenery(game: Game) {
  const taken = new Set(
    game.network.pieces.flatMap(cellsOf).map((c) => `${c.col},${c.row}`),
  );
  const items = [];
  for (let row = 0; row < game.network.rows; row++) {
    for (let col = 0; col < game.network.cols; col++) {
      if (taken.has(`${col},${row}`)) continue;
      const kind = (col * 7 + row * 13) % 5;
      const x = col + 0.5;
      const y = row + 0.5;
      if (kind === 0 || kind === 1) {
        items.push(
          <circle
            key={`${col},${row}`}
            className="tree"
            cx={x}
            cy={y}
            r={0.22}
          />,
        );
        if (kind === 1) {
          items.push(
            <circle
              key={`${col},${row}+`}
              className="tree"
              cx={x + 0.22}
              cy={y + 0.18}
              r={0.15}
            />,
          );
        }
      } else if (kind === 2) {
        items.push(
          <rect
            key={`${col},${row}`}
            className="house"
            x={x - 0.18}
            y={y - 0.15}
            width={0.36}
            height={0.3}
            rx={0.03}
          />,
        );
      }
    }
  }
  return items;
}

const ROTATION: Record<Side, number> = { N: 0, E: 90, S: 180, W: -90 };

function StationPlatform({
  piece,
  station,
}: {
  piece: Extract<Piece, { kind: "station" }>;
  station: Station;
}) {
  const [first, last] = cellsOf(piece);
  const middle = {
    x: (first.col + last.col + 1) / 2,
    y: (first.row + last.row + 1) / 2,
  };
  const out = sidePoint({ col: 0, row: 0 }, piece.platform);
  const sign = {
    x: middle.x + (out.x - 0.5) * 2 * 0.72,
    y: middle.y + (out.y - 0.5) * 2 * 0.72,
  };
  return (
    <g className="station">
      <rect
        x={-0.7}
        y={-0.47}
        width={1.4}
        height={0.14}
        rx={0.03}
        fill={station.colour}
        transform={`translate(${middle.x} ${middle.y}) rotate(${ROTATION[piece.platform]})`}
      />
      <circle cx={sign.x} cy={sign.y} r={0.15} fill={station.colour} />
      <text className="station-name" x={sign.x} y={sign.y}>
        {station.name}
      </text>
    </g>
  );
}

function switchLabel(game: Game, sw: Switch, setting: number): string {
  const route = game.network.routes[sw.routes[setting]];
  const piece = game.network.pieces[route.piece];
  if (piece.kind === "station") {
    const station = game.level.stations.find((s) => s.id === piece.station)!;
    const choice = route.platform ? "into the platform" : "through";
    return `Station ${station.name}, ${SIDE_NAMES[sw.port.side]} switch: ${choice}`;
  }
  const far = route.ends.find((e) => e.side !== sw.port.side)!.side;
  const choice = setting === 0 ? "straight on" : `turning ${SIDE_NAMES[far]}`;
  return `Switch at column ${sw.port.cell.col + 1}, row ${sw.port.cell.row + 1}: ${choice}`;
}

function SwitchControl({
  game,
  sw,
  onFlip,
}: {
  game: Game;
  sw: Switch;
  onFlip: (id: string) => void;
}) {
  const setting = game.switches[sw.id];
  const route = game.network.routes[sw.routes[setting]];
  const fromStart =
    route.ends[0].side === sw.port.side &&
    route.ends[0].cell.col === sw.port.cell.col &&
    route.ends[0].cell.row === sw.port.cell.row;
  const locked = isLocked(game, sw);
  const over = game.status === "won" || game.status === "lost";
  return (
    <g className={`switch${locked ? " locked" : ""}`}>
      <polyline
        className="switch-set"
        points={line(stretch(route.path, fromStart, 0.45))}
      />
      <circle
        className="switch-hit"
        cx={sw.at.x}
        cy={sw.at.y}
        r={sw.radius}
        role="button"
        tabIndex={over ? -1 : 0}
        aria-label={switchLabel(game, sw, setting)}
        aria-disabled={locked || over}
        onClick={() => onFlip(sw.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onFlip(sw.id);
          }
        }}
      />
    </g>
  );
}

function TrainCar({ car, colour }: { car: Car; colour: string }) {
  const loco = car.index === 0;
  const length = loco ? 0.3 : 0.26;
  return (
    <g
      className={loco ? "loco" : "car"}
      transform={`translate(${car.point.x} ${car.point.y}) rotate(${car.heading})`}
    >
      <rect
        x={-length / 2}
        y={-0.1}
        width={length}
        height={0.2}
        rx={0.05}
        fill={colour}
      />
      {loco && (
        <rect
          className="cab"
          x={0.04}
          y={-0.07}
          width={0.08}
          height={0.14}
          rx={0.02}
        />
      )}
    </g>
  );
}

export function Board({ game, onFlip }: BoardProps) {
  const { network, level } = game;
  const stationOf = (id: string) => level.stations.find((s) => s.id === id)!;
  const colourOf = (id: string) => stationOf(id).colour;
  const stationName = (id: string) => stationOf(id).name;
  const tracks = network.routes.map((r) => line(r.path.points));
  const cars = allCars(game);
  const trains = game.trains.filter((t) => t.state !== "arrived");
  return (
    <svg
      className="board"
      viewBox={`0 0 ${network.cols} ${network.rows}`}
      role="group"
      aria-label="Railway"
    >
      <rect className="grass" width={network.cols} height={network.rows} />
      {scenery(game)}
      {tracks.map((points, i) => (
        <polyline key={`b${i}`} className="ballast" points={points} />
      ))}
      {tracks.map((points, i) => (
        <polyline key={`s${i}`} className="sleepers" points={points} />
      ))}
      {tracks.map((points, i) => (
        <g key={`r${i}`}>
          <polyline className="rails" points={points} />
          <polyline className="rail-gap" points={points} />
        </g>
      ))}
      {network.pieces.map((piece, i) =>
        piece.kind === "station" ? (
          <StationPlatform
            key={i}
            piece={piece}
            station={stationOf(piece.station)}
          />
        ) : null,
      )}
      {network.switches.map((sw) => (
        <SwitchControl key={sw.id} game={game} sw={sw} onFlip={onFlip} />
      ))}
      {trains.map((train) => {
        const own = cars.filter((c) => c.train === train.id);
        return (
          <g
            key={train.id}
            className="train"
            role="img"
            aria-label={`Train ${train.id} to ${stationName(train.target)}`}
          >
            {[...own].reverse().map((car) => (
              <TrainCar
                key={car.index}
                car={car}
                colour={colourOf(train.target)}
              />
            ))}
            <text className="train-name" x={own[0].point.x} y={own[0].point.y}>
              {train.id}
            </text>
          </g>
        );
      })}
      {game.crash && (
        <g
          className="explosion"
          role="img"
          aria-label="Crash"
          transform={`translate(${game.crash.x} ${game.crash.y})`}
        >
          <circle className="blast outer" r={0.45} />
          <circle className="blast middle" r={0.3} />
          <circle className="blast inner" r={0.15} />
        </g>
      )}
    </svg>
  );
}
