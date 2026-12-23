import { useEffect, useState } from "react";
import { parseCode } from "../shared";
import { HomeScreen } from "./HomeScreen";
import { TournamentScreen } from "./TournamentScreen";

const HOME = "/raci/";
const LAST_CODE = "raci:last-code";

const codeInUrl = () => parseCode(location.pathname.slice(HOME.length));

export function App() {
  const [code, setCode] = useState(codeInUrl);

  useEffect(() => {
    const onPop = () => setCode(codeInUrl());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (code) localStorage.setItem(LAST_CODE, code);
  }, [code]);

  const go = (next: string | null) => {
    history.pushState(null, "", HOME + (next ?? ""));
    setCode(next);
  };

  return code ? (
    <TournamentScreen key={code} code={code} onLeave={() => go(null)} />
  ) : (
    <HomeScreen
      lastCode={parseCode(localStorage.getItem(LAST_CODE) ?? "")}
      onOpen={go}
    />
  );
}
