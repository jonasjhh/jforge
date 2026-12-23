import { gearSummary, type Reward } from "../shared";

/** What the battle just won paid. */
export function RewardPanel({ reward }: { reward: Reward }) {
  return (
    <section className="panel reward" aria-label="Rewards">
      <h2>Victory</h2>
      <ul>
        <li>Everyone gains {reward.xp} XP</li>
        <li>The party gains {reward.gold} gold</li>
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
