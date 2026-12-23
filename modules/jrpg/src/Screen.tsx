import { useEffect, type ReactNode } from "react";

/** One screen of the run, opened at its top: a way back and what it shows. */
export function Screen({
  title,
  header,
  children,
}: {
  title: string;
  /** What the top line holds: the way back first. */
  header?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    // Not returned: some browsers give a promise, which is no clean-up.
    void window.scrollTo(0, 0);
  }, []);
  return (
    <main className="page">
      {header && <header className="run-header">{header}</header>}
      <h1>{title}</h1>
      {children}
    </main>
  );
}

/** The top line of the screens a run can be left from. */
export function RunHeader({
  defeated = false,
  onAbandon,
}: {
  defeated?: boolean;
  onAbandon: () => void;
}) {
  return (
    <>
      <a className="back" href="/">
        ← jforge
      </a>
      <button type="button" className="link" onClick={onAbandon}>
        {defeated ? "New run" : "Abandon run"}
      </button>
    </>
  );
}
