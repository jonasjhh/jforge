# RACI

Keeps score of a putting tournament ("Putteturnering 2026"). The players
throw in real life; scorekeepers register what happened, and the app works
out who won, the points, handicaps, jackpot and bounty. It is shown in
Norwegian.

The rules are the organiser's. What the app had to settle beyond them is
listed under [Readings](#readings), and nowhere else: don't add to the
rules without asking.

## The rules

**Tournament.** Six rounds of one-on-one duels. The most points in total
wins.

**Round.** In round 1 the player thought to be best starts. After that,
whoever has the fewest points decides who is the first challenger. The
challenger picks anyone who hasn't played in the round yet. The winner of
a duel goes on and picks the next opponent; the loser is out. The loser of
duel _n_ gets _n_ points, the winner of the round 7.

**Duel.** Both choose a distance of 3–10 m in secret, reveal them, and
throw one putt each. If only one hits, they win. Otherwise the longest
counting distance (distance plus handicap) wins, and the challenger wins
a tie.

**Handicap.** Set from the totals before each round, for the whole round;
none in round 1. First place has −1 m, and each place below half a metre
more. Tied players share the average of the places they take up.

**Gambling.** A player knocked out picks one before the next duel:

| Choice  | From            | Hit                      | Miss           |
| ------- | --------------- | ------------------------ | -------------- |
| Bank    | —               | Keeps the round points   | —              |
| Gamble  | 8 m − handicap  | Doubles the round points | 0 round points |
| Jackpot | 10 m − handicap | Round points + jackpot   | 0 round points |

The winner of the round can't gamble.

**Jackpot.** Starts at 0 and takes in all round points lost by gambling.
It carries over between rounds, is emptied when won, and lapses at the end.

**Bounty.** The winner of a round has 3 points on their head, and 3 more
for each further round won in a row. Whoever knocks them out gets it all
as a bonus that can't be doubled or lost; the holder loses nothing.

**Shared first place.** Sudden death from 5 m without handicap, one putt
each. If anyone hits, those who missed are out; if all miss, all go on.
The distance grows by 1 m each time, to at most 10 m, until one is left.

## Readings

The rules are written for seven players but must work for any number (two
or more):

- **More than seven players:** the handicap goes on by half a metre per
  place, and the winner of a round gets as many points as there are
  players, so always more than the last loser. With seven or fewer it is 7.
- **Far down a very long table** a gambling distance would fall below 0 m;
  it stops at 0.
- **"The same distance"** in a duel means the same counting distance.

The app does not decide between several players who share last place: it
names them all, and they agree on the first challenger.

## How it works

- A tournament is a list of events (`shared/events.ts`): a registration, a
  pick, a duel's two putts, a choice. All scores come from replaying them
  (`shared/tournament.ts`), so undoing is dropping the last event.
- Each tournament is a Durable Object (`RACI_TOURNAMENT`, class
  `RaciTournament` in `worker/tournament.ts`) named by its five-character
  code. It checks each event against the rules, stores the list and sends
  it to every phone over a WebSocket.
- Every change has a revision. A message from a phone that hadn't seen the
  latest is refused, so two scorekeepers can't register the same duel twice.
- There are no accounts: anyone with the code can follow and register.
- The overview of all tournaments, and deleting them, takes a PIN. The
  first to open it chooses the PIN, and anyone who has it can change it. It
  is stored only as a salted hash. Ten wrong PINs within 15 minutes, from
  everyone together, shut the overview for the rest of them; tournaments go
  on regardless.
- A forgotten PIN can't be reset in the app, or anyone could: raise the
  number of the `PIN` key in `worker/registry.ts` and deploy, and the next
  to open the overview chooses a new one.
- The list is a Durable Object too (`RACI_REGISTRY`, class `RaciRegistry`
  in `worker/registry.ts`). It holds only codes, added when a tournament is
  opened, so one from before the list is on it once opened again. The
  overview shows the 200 newest.
- Any tournament can be deleted, finished or not, by typing its code to
  confirm. It is gone for good, and phones that have it open are told.
- Stored tournaments are replayed by the rules as they are now. Changing a
  rule changes the scores of tournaments under way, and one whose events
  are no longer allowed can't be shown.
