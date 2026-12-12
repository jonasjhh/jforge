import { useState } from "react";
import { LEVELS, type Level, type Speed } from "../shared";
import { PlayScreen } from "./PlayScreen";
import { loadSound, saveSound, useAllAboard } from "./sound";
import { StartScreen } from "./StartScreen";

export function App() {
  // Kept here so the chosen speed survives a level and coming back.
  const [speed, setSpeed] = useState<Speed>("normal");
  const [level, setLevel] = useState<Level | null>(null);
  const [sound, setSound] = useState(loadSound);
  useAllAboard(sound);

  const chooseSound = (on: boolean) => {
    saveSound(on);
    setSound(on);
  };

  if (level === null) {
    return (
      <StartScreen
        levels={LEVELS}
        speed={speed}
        onSpeed={setSpeed}
        sound={sound}
        onSound={chooseSound}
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
