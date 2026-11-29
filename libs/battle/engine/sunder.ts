// A sundering hit (the Berserker's Sunder) splits its target's armour: its
// defence is lower for a while. A strike's `leaves: "sunder"` (see
// StrikeMark), chop's signature effect.

/** What a sundering hit leaves on a target that survives it. */
export const SUNDER_DEFENCE = {
  name: "Sundered",
  stat: "defence",
  op: "mul",
  value: 0.7,
  duration: 150,
  harmful: true,
} as const;
