import type { Reward } from "../shared";

/** What the battle just won paid. */
export function RewardPanel({ reward }: { reward: Reward }) {
  return (
    <section className="panel reward" aria-label="Rewards">
      <h2>Victory</h2>
      <ul>
        <li>Everyone gains {reward.xp} XP</li>
        <li>The party loots {reward.gold} gold</li>
      </ul>
    </section>
  );
}
