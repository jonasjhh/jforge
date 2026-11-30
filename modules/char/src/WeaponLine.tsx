import type { Weapon } from "@jforge/rules/core";

const reach = (n: number | "any") => (n === "any" ? "any" : String(n));

/** How a weapon attacks, in one line. */
export function WeaponLine({ weapon }: { weapon: Weapon }) {
  return (
    <p className="fact">
      <span className="fact-label">Attacks with</span>{" "}
      <strong>{weapon.name}</strong>: {weapon.kind}, {weapon.damageType} damage,
      reach {reach(weapon.columns)} across and {reach(weapon.depth)} deep.
      {weapon.bestOf &&
        ` Each hit deals whichever of ${[weapon.damageType, ...weapon.bestOf].join(", ")} its target takes most from.`}
      {weapon.close &&
        ` From the front row, on the enemy front row within a column, it strikes in melee for ${weapon.close} damage.`}
      {weapon.speedShare !== undefined &&
        ` Hits with attack plus ${Math.round(weapon.speedShare * 100)}% of speed.`}
    </p>
  );
}
