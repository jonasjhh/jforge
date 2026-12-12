# Locomotion: rules

Locomotion is a game of trains on a map of square tiles. The trains drive
on their own; the player throws the switches that send them one way or
the other, to lead every train to its station without a crash. It is a
game of its own: it uses none of jforge's content and imports only
`@jforge/look`. Its levels are code in `modules/locomotion/shared/levels.ts`.

## The map

A level is a grid of tiles (`cols` × `rows`). A tile holds one piece of
track, or nothing (scenery). The pieces (`network.ts`):

- **Straight**: across the tile, side to side.
- **Curve**: between two sides that meet at a corner.
- **Junction**: a straight from the `stem` side to the opposite side, and
  a curve from the `stem` to the `branch` side. A train coming in at the
  stem takes the way the switch is set to; a train coming in at either
  other side joins the stem, whatever the setting.
- **Crossing**: two straights that cross without meeting.
- **Station**: two tiles in a row (`along` "EW" or "NS"). Each end has a
  Y with a switch: one way is the **through** track, the other the
  **platform** track on the `platform` side; the two join again at the
  other end, so a station has one way in and out at each end and four
  tracks inside it. A switch decides only for trains coming in at its end.

Track joins where two tiles' sides meet. Every route of a level must lead
on to another (`levels.test.ts`): the network is closed, with loops, so
every train can reach every tile, turn round and reach every station.

## Trains

- A train is a locomotive and `cars` cars behind it (0 to start with; a
  tile holds three, so the longest train is a locomotive and five cars).
  Its colour is its target station's colour.
- Every train starts waiting on a platform of its `from` station, facing
  the end it `leaves` by, and is bound for its `target` station.
- Trains only drive forwards, at the level's speed in tiles per second
  (`TILES_PER_SECOND`: Slow 0.5, Normal 0.7, Fast 1, chosen on the start
  screen). They turn round only by driving round a loop.
- Play starts with **Start**. Switches may be thrown before it.

## Switches

- A switch is wherever a train coming in has a choice: the stem of a
  junction and each end of a station. Tapping it (or Enter or Space on it)
  throws it to its next way; the way it is set to is lit up.
- A switch is **locked** while any car stands on its points (on one of its
  ways, within 0.75 tiles of where they split), and cannot be thrown. A
  train starting near its station's exit locks that end's switch.
- Nothing can be thrown once the level is won or lost.

## Arriving and crashing

- A train led onto its **target's platform** stops short of its far end,
  waits a second (`STOP_SECONDS`) and leaves the map.
- A train led onto **another station's platform** crashes there: the
  platform is a stop, not a way through. Sent along the through track, a
  train passes any station.
- A train crashes when it runs off its track (a dead end or the edge of
  the map), and two trains crash when cars of each come within 0.3 tiles
  of each other.
- A crash ends the level as lost, after a small explosion; every train
  arrived wins it. Either way the player can retry or go back to the
  levels.

## Difficulty

Each of these can be raised as levels go on: the speed, the number of
stations, the number of trains at once, and the trains' length.

## Levels

1. **Two stations** (9 × 7): stations A and B, train 1 from A to B and
   train 2 from B to A, both leaving east. A loop round the edge, a
   cross through the middle and four junctions give more than one way to
   lead them home; left alone, they meet head on.

There is no saved data yet.
