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
  which split in a Y at each end. It has no switch: a train bound for
  the station takes the platform, and every other train the through
  track.

Every piece but a station has at most one switch, which opens some of
its tracks and closes the others; pieces with no switch have every track
open.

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
  first turn, or crossing).
- Nothing can be thrown once the level is won or lost.

## Arriving and crashing

- A train led to its **target** pulls in at the platform on its own,
  stops short of its far end, waits a second (`STOP_SECONDS`) and leaves
  the map. At every other station it passes on the through track.
- A train crashes when it comes into a piece where its switch leaves no
  open track from that side: a switch set the other way.
- A train crashes when it runs off its track (a dead end or the edge of
  the map), and two trains crash when cars of each come within 0.3 tiles
  of each other.
- A crash ends the level as lost, after a small explosion, and says in a
  sentence what went wrong (`crashMessage`): which train drove into which
  switch set the other way, ran off the track, or ran into which other train. Every train arrived wins it.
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

## Level design

What makes a level good to play. The rules marked **(test)** hold for
every level in `levels.test.ts` (measured by `__tests__/survey.ts`); the
rest are guidelines.

Lengths are counted in tiles (a curve counts as one), and a train's
length is its locomotive and cars, three to a tile.

- **Turning round (test).** Every track, driven either way, reaches
  every station: every train can turn round and reach every station.
- **No long way round (test).** Each train's shortest way home is at
  most 60% of the level's track.
- **Room (test).** At least 16 train lengths of track per train, so the
  board does not feel cramped.
- **Not too much room.** At most about 13 × 1.6ⁿ tiles of track for n
  trains (33 for two, 53 for three, 136 for five), so the board does
  not feel empty. The track a level needs grows faster than its trains,
  since every pair of trains can meet: more trains need more lanes and
  loops to pass and wait in. A guideline being tried, not a test.
- **Staggered starts (test).** Each train's distance to the first
  switch it meets differs from every other train's by at least a tile,
  so the first choices come one after the other, not all at once.
- **Prime stretches (test).** Each stretch of plain track between
  neighbouring switches and stations is 0, 1 or a prime number of tiles
  (2, 3, 5, 7, 11, 13 or 17), and no length takes more than a third of
  the stretches. Different lengths make trains reach the same switch at
  different times; prime lengths keep their meetings from repeating in
  step.
- **Choices (test).** Each train has at least three ways home no longer
  than twice its shortest, and its three shortest differ by at least
  half a tile, so a choice of way is also a choice of timing.
- **A puzzle (test).** Left alone, the level is lost; and it has a plan
  (`PLANS`) that wins at every speed.
- Local loops give a train somewhere to turn round or to wait while
  another goes by, so not every train must share the same lanes.
- Loops whose lengths share no factor keep trains going round them from
  meeting at the same place each time.
- Stations sit off the way trains go when left alone, or trains meet
  head on, so the player must steer.
- The first switch of an early level leaves at least a second to throw
  it.

## Levels

1. **Two stations** (9 × 7): stations A and B, train 1 from A to B and
   train 2 from B to A, locomotives alone, both leaving west. A loop
   round the edge, two tracks across the middle and one down the west
   side, crossing them; each track across turns a train round. Left
   alone, they run into each other on the west side.
2. **Three stations** (13 × 10): stations A, B and C, three trains of a
   locomotive and two cars (A to B, B to C, C to A). A loop with A on
   top and B on the east side, a track down the middle, a track across
   the east half, and a track inside the west from the bottom up past C
   and across to the middle, joined to the west side; C is off the loop.
3. **Five stations** (18 × 11): stations A to E, five trains of a
   locomotive and two cars (A to E, B to C, C to D, D to B, E to A). An
   outer loop with A on top, B on the east side, D below and E on the
   west side; and an inner loop with C on its west side, joined to the
   outer twice on top, twice below, once on the west and once on the
   east.
4. **Rush hour** (20 × 14): stations A to E, five trains of a
   locomotive and two cars (A to D, B to A, C to E, D to B, E to C),
   on 104 tiles of track, drawn lopsided on purpose. A loop round the
   edge, cut away in the south-west, with A on top, B on the east side
   and E below. A track steps down from the top to a track across the
   middle; C is on a loop hanging off its west end, D on a track from
   the east side to the bottom, and a short link joins D's track to
   E's. Harder than level 3: only about one plan in a hundred gets
   every train home.

There is no saved data yet.
