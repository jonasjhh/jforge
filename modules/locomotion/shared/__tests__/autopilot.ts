// Test tooling: a player that drives every train along a way planned for
// it, setting each switch for the train that gets there next. It proves a
// level can be won; it is no part of the game.
import { flip, isLocked, isOpen, start, step, type Game } from "../game";
import { across, portKey, routesAt, switchOn, type Network } from "../network";

interface Node {
  route: number;
  forward: boolean;
}

const key = (n: Node) => `${n.route}${n.forward ? ">" : "<"}`;

/** The legs that may follow `from`: any route on, but no other platform. */
function nextLegs(network: Network, from: Node, target: string): Node[] {
  const route = network.routes[from.route];
  const exit = from.forward ? route.ends[1] : route.ends[0];
  const next = across(network, exit);
  if (!next) return [];
  return routesAt(network, next)
    .filter((r) => r.platform === undefined || r.platform === target)
    .map((r) => ({
      route: r.id,
      forward: portKey(r.ends[0]) === portKey(next),
    }));
}

export type Way = Node[];

/**
 * The `k` shortest ways (no leg twice) from a leg onto the target's
 * platform, each the legs after `from` (Yen's algorithm).
 */
export function waysHome(
  network: Network,
  from: Node,
  target: string,
  k: number,
): Way[] {
  const length = (way: Way) =>
    way.reduce((sum, n) => sum + network.routes[n.route].path.length, 0);
  const shortest = (start: Node, banned: Set<string>, edges: Set<string>) => {
    const best = new Map<string, number>([[key(start), 0]]);
    const back = new Map<string, Node>();
    const open: { node: Node; d: number }[] = [{ node: start, d: 0 }];
    while (open.length > 0) {
      open.sort((a, b) => a.d - b.d);
      const { node, d } = open.shift()!;
      if (d > best.get(key(node))!) continue;
      if (d > 0 && network.routes[node.route].platform === target) {
        const way: Node[] = [];
        for (let n: Node | undefined = node; n && key(n) !== key(start);) {
          way.unshift(n);
          n = back.get(key(n));
        }
        return way;
      }
      for (const next of nextLegs(network, node, target)) {
        if (banned.has(key(next)) || edges.has(key(node) + key(next))) {
          continue;
        }
        const nd = d + network.routes[next.route].path.length;
        if (nd < (best.get(key(next)) ?? Infinity)) {
          best.set(key(next), nd);
          back.set(key(next), node);
          open.push({ node: next, d: nd });
        }
      }
    }
    return null;
  };
  const first = shortest(from, new Set([key(from)]), new Set());
  if (!first) return [];
  const found: Way[] = [first];
  const candidates: Way[] = [];
  while (found.length < k) {
    const last = [from, ...found[found.length - 1]];
    for (let i = 0; i < last.length - 1; i++) {
      const root = last.slice(0, i + 1);
      const edges = new Set<string>();
      for (const way of found) {
        const full = [from, ...way];
        if (
          full
            .slice(0, i + 1)
            .map(key)
            .join() === root.map(key).join()
        ) {
          edges.add(key(full[i]) + key(full[i + 1]));
        }
      }
      const banned = new Set(root.slice(0, -1).map(key));
      banned.add(key(from));
      const spur = shortest(root[i], banned, edges);
      if (!spur) continue;
      const way = [...root.slice(1), ...spur];
      const id = way.map(key).join();
      if (![...found, ...candidates].some((w) => w.map(key).join() === id)) {
        candidates.push(way);
      }
    }
    if (candidates.length === 0) break;
    candidates.sort((a, b) => length(a) - length(b));
    found.push(candidates.shift()!);
  }
  return found;
}

/** For each switch, the route the train due there soonest needs open. */
function wanted(game: Game, ways: Record<string, Way>): Map<string, number> {
  const due = new Map<string, { route: number; d: number }>();
  for (const train of game.trains.filter((t) => t.state === "running")) {
    const way = ways[train.id];
    const at = way.findIndex((n) => key(n) === key(train.leg));
    let d = game.network.routes[train.leg.route].path.length - train.distance;
    for (const leg of way.slice(at + 1)) {
      const sw = switchOn(game.network, game.network.routes[leg.route].piece);
      if (sw && d < (due.get(sw.id)?.d ?? Infinity)) {
        due.set(sw.id, { route: leg.route, d });
      }
      d += game.network.routes[leg.route].path.length;
    }
  }
  return new Map([...due].map(([id, { route }]) => [id, route]));
}

/** Sets every free switch for the train whose way reaches it next. */
export function steer(game: Game, ways: Record<string, Way>): Game {
  let next = game;
  for (const [id, route] of wanted(game, ways)) {
    const sw = next.network.switches.find((s) => s.id === id)!;
    for (let i = 0; i < sw.settings.length; i++) {
      if (isOpen(next, next.network.routes[route]) || isLocked(next, sw)) {
        break;
      }
      next = flip(next, id);
    }
  }
  return next;
}

/** Plays each train along its way until the level is over, or time is up. */
export function autoplay(
  game: Game,
  ways: Record<string, Way>,
  seconds = 300,
  steering = true,
): Game {
  const drive = (g: Game) => (steering ? steer(g, ways) : g);
  let g = start(drive(game));
  for (let t = 0; t < seconds && g.status === "running"; t += 0.05) {
    g = step(drive(g), 0.05);
  }
  return g;
}
