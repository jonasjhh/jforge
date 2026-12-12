import { describe, expect, it } from "vitest";
import {
  across,
  buildNetwork,
  cellsOf,
  portKey,
  routesAt,
  switchFor,
  type Piece,
} from "../network";

const junction: Piece = {
  kind: "junction",
  at: { col: 1, row: 1 },
  stem: "W",
  branch: "S",
};

const station = (along: "EW" | "NS"): Piece => ({
  kind: "station",
  at: { col: 1, row: 1 },
  station: "A",
  along,
  platform: along === "EW" ? "N" : "E",
});

const ends = (network: ReturnType<typeof buildNetwork>, id: number) =>
  network.routes[id].ends.map(portKey);

describe("cellsOf", () => {
  it.each([
    [
      "EW",
      [
        { col: 1, row: 1 },
        { col: 2, row: 1 },
      ],
    ],
    [
      "NS",
      [
        { col: 1, row: 1 },
        { col: 1, row: 2 },
      ],
    ],
  ] as const)(
    "given a station along %s, when its tiles are asked for, then it takes two in that direction",
    (along, expected) => {
      const piece = station(along);

      const cells = cellsOf(piece);

      expect(cells).toEqual(expected);
    },
  );

  it("given a junction, when its tiles are asked for, then it takes its own", () => {
    const cells = cellsOf(junction);

    expect(cells).toEqual([{ col: 1, row: 1 }]);
  });
});

describe("buildNetwork", () => {
  it("given two pieces on one tile, when the network is laid, then it is refused", () => {
    const pieces: Piece[] = [station("EW"), junction];

    const lay = () => buildNetwork(4, 4, pieces);

    expect(lay).toThrow("Two pieces on tile 1,1");
  });

  it("given a straight and a curve, when the network is laid, then each is one route with no switch", () => {
    const pieces: Piece[] = [
      { kind: "straight", at: { col: 0, row: 0 }, ends: ["E", "W"] },
      { kind: "curve", at: { col: 1, row: 0 }, ends: ["W", "S"] },
    ];

    const network = buildNetwork(4, 4, pieces);

    expect(network.routes.map((r) => r.ends.map(portKey))).toEqual([
      ["0,0,E", "0,0,W"],
      ["1,0,W", "1,0,S"],
    ]);
    expect(network.routes[0].path.length).toBeCloseTo(1);
    expect(network.routes[1].path.length).toBeCloseTo(Math.PI / 4, 1);
    expect(network.switches).toEqual([]);
  });

  it("given a junction, when the network is laid, then its stem has a switch set first to straight on, then to the branch", () => {
    const network = buildNetwork(4, 4, [junction]);

    const [sw] = network.switches;

    expect(sw).toMatchObject({ id: "1,1,W", at: { x: 1.5, y: 1.5 } });
    expect(sw.routes.map((id) => ends(network, id))).toEqual([
      ["1,1,W", "1,1,E"],
      ["1,1,W", "1,1,S"],
    ]);
  });

  it("given a crossing, when the network is laid, then it is two routes across with no switch", () => {
    const network = buildNetwork(4, 4, [
      { kind: "crossing", at: { col: 0, row: 0 } },
    ]);

    const routes = network.routes.map((r) => r.ends.map(portKey));

    expect(routes).toEqual([
      ["0,0,N", "0,0,S"],
      ["0,0,W", "0,0,E"],
    ]);
    expect(network.switches).toEqual([]);
  });

  it.each(["EW", "NS"] as const)(
    "given a station along %s, when the network is laid, then it is a through track and a platform with a switch at each end",
    (along) => {
      const network = buildNetwork(4, 4, [station(along)]);

      const switches = network.switches.map((s) => s.id);

      expect(network.routes.map((r) => r.platform)).toEqual([undefined, "A"]);
      expect(switches).toEqual(
        along === "EW" ? ["1,1,W", "2,1,E"] : ["1,1,N", "1,2,S"],
      );
      expect(network.switches.map((s) => s.routes)).toEqual([
        [0, 1],
        [0, 1],
      ]);
    },
  );

  it("given a station with its platform to the north, when the network is laid, then the platform runs north of the through track", () => {
    const network = buildNetwork(4, 4, [station("EW")]);

    const [through, platform] = network.routes.map((r) => r.path);

    expect(platform.points[13].y).toBeCloseTo(1.3);
    expect(through.points[13].y).toBeCloseTo(1.7);
    expect(platform.length).toBeGreaterThan(2);
  });

  it("given a station, when the network is laid, then its switches sit on the Ys at its ends", () => {
    const network = buildNetwork(4, 4, [station("EW")]);

    const spots = network.switches.map((s) => [s.at, s.radius]);

    expect(spots).toEqual([
      [{ x: 1.3, y: 1.5 }, 0.3],
      [{ x: 2.7, y: 1.5 }, 0.3],
    ]);
  });
});

describe("finding the way", () => {
  const network = buildNetwork(3, 1, [
    { kind: "straight", at: { col: 0, row: 0 }, ends: ["W", "E"] },
    junction,
  ]);

  it("given a port, when its routes are asked for, then they are the ones that start or end there", () => {
    const routes = routesAt(network, { cell: { col: 1, row: 1 }, side: "W" });

    expect(routes.map((r) => r.id)).toEqual([1, 2]);
  });

  it("given no track on the next tile, when a train leaves by a port, then there is no way on", () => {
    const next = across(network, { cell: { col: 1, row: 1 }, side: "E" });

    expect(next).toBeUndefined();
  });

  it("given two tiles of track in a row, when a train leaves the first, then it comes in at the second", () => {
    const line = buildNetwork(2, 1, [
      { kind: "straight", at: { col: 0, row: 0 }, ends: ["W", "E"] },
      { kind: "straight", at: { col: 1, row: 0 }, ends: ["W", "E"] },
    ]);

    const next = across(line, { cell: { col: 0, row: 0 }, side: "E" });

    expect(next).toEqual({ cell: { col: 1, row: 0 }, side: "W" });
  });

  it("given a junction's stem and its branch, when their switch is asked for, then only the stem has one", () => {
    const stem = switchFor(network, { cell: { col: 1, row: 1 }, side: "W" });
    const branch = switchFor(network, { cell: { col: 1, row: 1 }, side: "S" });

    expect([stem?.id, branch]).toEqual(["1,1,W", undefined]);
  });
});
