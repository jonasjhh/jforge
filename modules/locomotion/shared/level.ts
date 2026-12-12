// What a level is made of. The levels themselves are in levels.ts.
import type { Side } from "./geometry";
import type { Piece } from "./network";

export interface Station {
  id: string;
  name: string;
  /** The station's colour; a train bound for it wears it too. */
  colour: string;
}

export interface TrainSpec {
  id: string;
  /** The station whose platform it waits at when the level starts. */
  from: string;
  /** The station it must stop at. */
  target: string;
  /** Which way it leaves `from`: the side of the station it drives out of. */
  leaves: Side;
  /** Cars behind the locomotive; a tile holds three. */
  cars: number;
}

export interface Level {
  id: string;
  name: string;
  cols: number;
  rows: number;
  stations: Station[];
  pieces: Piece[];
  trains: TrainSpec[];
}
