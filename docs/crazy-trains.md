# Crazy trains: rules

Crazy trains is a game of trains on a map of square tiles. The trains drive
on their own; the player throws the switches that send them one way or
the other, to lead every train to its station without a crash. It is a
game of its own: it uses none of jforge's content and imports only
`@jforge/look`. Its levels are code in `modules/crazy-trains/shared/levels.ts`.

## The map

A level is a grid of tiles (`cols` × `rows`). A tile holds one piece of
track, or nothing (scenery). The pieces (`network.ts`):

- **Straight**: across the tile, side to side.
- **Curve**: between two sides that meet at a corner.
- **Junction**: a straight from the `stem` side to the opposite side, and
  a curve from the `stem` to the `branch` side. Its switch is set
  straight on or to the branch.
- **Wye**: two curves from the `stem` side, one to each side at right
  angles to it. Its switch is set to one or the other.
- **Three-way switch**: from the `stem` side, a straight on and a curve to
  each side at right angles. Its switch has three settings: straight on,
  then each turn.
- **Crossing**: two straights that cross without meeting. No switch.
- **Slip crossing**: a crossing that can also turn. Its `turn` names two
  sides at a corner; set to **turning**, a curve joins those two and
  another the two sides opposite them, and set to **crossing**, it is a
  plain crossing.
- **Station**: two tiles in a row (`along` "EW" or "NS"), with a
  **through** track and a **platform** track on the `platform` side,
  which split in a Y at each end. One switch sets both Ys at once:
  through, or into the platform.

Every piece has at most one switch, which opens some of its tracks and
closes the others; pieces with no switch have every track open.

Track joins where two tiles' sides meet. Every route of a level must lead
on to another (`levels.test.ts`): the network is closed, with loops, so
every train can reach every tile, turn round and reach every station.

## Trains

- A train is a locomotive and `cars` cars behind it (a tile holds three,
  so the longest train is a locomotive and five cars).
  Its colour is its target station's colour.
- Every train starts waiting on a platform of its `from` station, facing
  the end it `leaves` by, and is bound for its `target` station.
- Trains only drive forwards, at the level's speed in tiles per second
  (`TILES_PER_SECOND`: Slow 0.5, Normal 0.7, Fast 1, chosen on the start
  screen). They turn round only by driving round a loop.
- Play starts with **Start**. Switches may be thrown before it.

## Switches

- Tapping a switch's tile (or Enter or Space on it) throws it to its next
  setting; the tracks it opens are lit up. A switch counts from whichever
  side a train comes: a train must find an open track where it comes in,
  so a junction set to its branch also closes the straight to a train
  coming back along it (see crashes below).
- A switch is **locked** while any car stands anywhere on its piece, and
  cannot be thrown.
- At the start every switch is at its first setting (straight on, the
  first turn, crossing, or through), except a station a train starts at,
  which is set into the platform for it to leave by.
- Nothing can be thrown once the level is won or lost.

## Arriving and crashing

- A train led onto its **target's platform** stops short of its far end,
  waits a second (`STOP_SECONDS`) and leaves the map.
- A train led onto **another station's platform** crashes there: the
  platform is a stop, not a way through. Sent along the through track, a
  train passes any station.
- A train crashes when it comes into a piece where its switch leaves no
  open track from that side: a switch set the other way.
- A train crashes when it runs off its track (a dead end or the edge of
  the map), and two trains crash when cars of each come within 0.3 tiles
  of each other.
- A crash ends the level as lost, after a small explosion, and says in a
  sentence what went wrong (`crashMessage`): which train drove into which
  switch set the other way, pulled in at the wrong platform, ran off the
  track, or ran into which other train. Every train arrived wins it.
  Either way the player can retry or go back to the levels.

## The screen

The play screen fills the window with the board, which shows the whole
map scaled to fit, whatever the screen: a small map is drawn large and a
big one small, with no scrolling or zoom. A few small buttons float over
its corners: back to the levels (top left), Full screen where the
browser has it (top right), the trains in (bottom left) and Start
(bottom right). The level's name and how to play are on the start
screen.

While the play screen is open it asks the phone to let it turn either
way, even inside the jforge app, which is otherwise portrait only, and
gives the screen back when it closes. Full screen hides the browser's
bars and turns to landscape; leaving it lets the screen turn either way
again. The browser then shows its own note on how to leave full screen,
which a page can't hide. Installed on its own, the game opens full
screen with no Full screen button, and turns with the phone (`display`
"fullscreen", `orientation` "any" in `meta.ts`).

When the game opens, a conductor calls "All aboard!" once. Opened from
jforge, the tap that opened it lets the browser play it at once;
otherwise it plays on the first tap or key. A Sound switch on the start
screen turns it off, and the game remembers the choice. The clip is
cached with the rest of the game, so it plays offline too.

## Difficulty

Each of these can be raised as levels go on: the speed, the number of
stations, the number of trains at once, and the trains' length.

## Levels

1. **Two stations** (9 × 7): stations A and B, train 1 from A to B and
   train 2 from B to A, both leaving east. A loop round the edge, a
   cross through the middle and four junctions give more than one way to
   lead them home; left alone, they meet head on. Trains of a locomotive
   alone.
2. **Five stations** (16 × 10): stations A to E, five trains of a
   locomotive and two cars, all waiting at the start (A to D, B to C,
   C to E, D to B, E to A). A loop round the edge with A and B on top, C
   and D below and E on the west side, a track across the middle and
   three down it, joined by junctions, a wye, a crossing, a slip crossing
   and a three-way switch.

There is no saved data yet.
