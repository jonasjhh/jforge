import type { ReactNode } from "react";

interface HeroProps {
  name: string;
  /** A picture beside the name, if it has one. */
  icon?: ReactNode;
  /** Enemies get the enemy's colours. */
  foe?: boolean;
  /** Short facts under the name: its kind, row, traits. */
  badges: string[];
}

/** The top of an item's page: its picture, name and short facts. */
export function Hero({ name, icon, foe = false, badges }: HeroProps) {
  const shown = badges.filter(Boolean);
  return (
    <header className={`hero${foe ? " foe" : ""}`}>
      {icon && <div className="hero-icon">{icon}</div>}
      <div className="hero-text">
        <h2>{name}</h2>
        {shown.length > 0 && (
          <ul className="badges" aria-label="About">
            {shown.map((badge) => (
              <li key={badge} className="badge">
                {badge}
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}
