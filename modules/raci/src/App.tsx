import { useEffect, useState } from "react";
import { parseCode } from "../shared";
import { HomeScreen } from "./HomeScreen";
import { lastCode } from "./lastCode";
import { TournamentScreen } from "./TournamentScreen";

const HOME = "/raci/";

const codeInUrl = () => parseCode(location.pathname.slice(HOME.length));

export function App() {
  const [code, setCode] = useState(codeInUrl);

  useEffect(() => {
    const onPop = () => setCode(codeInUrl());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (code) lastCode.set(code);
  }, [code]);

  const go = (next: string | null) => {
    history.pushState(null, "", HOME + (next ?? ""));
    setCode(next);
  };

  return code ? (
    <TournamentScreen key={code} code={code} onLeave={() => go(null)} />
  ) : (
    <HomeScreen onOpen={go} />
  );
}
