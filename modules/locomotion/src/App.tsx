import { useState } from "react";
import { LEVELS, type Level, type Speed } from "../shared";
import { PlayScreen } from "./PlayScreen";
import { StartScreen } from "./StartScreen";

export function App() {
  // Kept here so the chosen speed survives a level and coming back.
  const [speed, setSpeed] = useState<Speed>("normal");
  const [level, setLevel] = useState<Level | null>(null);

  if (level === null) {
    return (
      <StartScreen
        levels={LEVELS}
        speed={speed}
        onSpeed={setSpeed}
        onPlay={setLevel}
      />
    );
  }
  return (
    <PlayScreen
      key={level.id}
      level={level}
      speed={speed}
      onLevels={() => setLevel(null)}
    />
  );
}
