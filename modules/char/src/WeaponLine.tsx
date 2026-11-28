import type { Weapon } from "@jforge/rules/core";

const reach = (n: number | "any") => (n === "any" ? "any" : String(n));

/** How a weapon attacks, in one line. */
export function WeaponLine({ weapon }: { weapon: Weapon }) {
  return (
    <p className="fact">
      <span className="fact-label">Attacks with</span>{" "}
      <strong>{weapon.name}</strong>: {weapon.kind}, {weapon.damageType} damage,
      reach {reach(weapon.columns)} across and {reach(weapon.depth)} deep.
    </p>
  );
}
