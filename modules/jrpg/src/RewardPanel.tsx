import { gearSummary, type Reward } from "../shared";

/** What the battle just won paid. */
export function RewardPanel({ reward }: { reward: Reward }) {
  return (
    <section className="panel reward" aria-label="Rewards">
      <h2>Victory</h2>
      <ul>
        <li>Everyone gains {reward.xp} XP</li>
        {reward.levelUps.map((up) => (
          <li key={up.name} className="good">
            {up.name} reaches level {up.level}
          </li>
        ))}
        {reward.loot && (
          <li>
            Found <strong>{reward.loot.name}</strong> (
            {gearSummary(reward.loot)}), now in the bag
          </li>
        )}
      </ul>
    </section>
  );
}
