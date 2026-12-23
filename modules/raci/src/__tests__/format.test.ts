import { describe, expect, it } from "vitest";
import { metres, names, parseDistance, signedMetres } from "../format";

describe("format", () => {
  it.each([
    [1.5, "+1,5 m"],
    [-0.25, "−0,25 m"],
    [0, "0 m"],
  ])("given a handicap of %d, when shown, then it reads %s", (n, text) => {
    const result = signedMetres(n);

    expect(result).toBe(text);
  });

  it("given quarter metres, when shown, then none of it is rounded off", () => {
    const result = metres(8.25);

    expect(result).toBe("8,25 m");
  });

  it("given three players, when named, then the last comes after og", () => {
    const result = names([{ name: "Kari" }, { name: "Ola" }, { name: "Per" }]);

    expect(result).toBe("Kari, Ola og Per");
  });

  it.each([
    ["7,5", 7.5],
    [" 7.5 ", 7.5],
    ["10", 10],
    ["", null],
    ["7,", null],
    ["-4", null],
    ["1e1", null],
  ])("given %j typed, when read as a distance, then it is %j", (text, n) => {
    const result = parseDistance(text);

    expect(result).toBe(n);
  });
});
