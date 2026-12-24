import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PING,
  PONG,
  replay,
  type ClientMessage,
  type ServerMessage,
  type Tournament,
  type TournamentEvent,
  type TournamentLog,
} from "../shared";

const RETRY_MS = 1500;
const PING_MS = 15_000;
/** How long the server may take to answer before the line counts as dead. */
const ANSWER_MS = 5000;

export type Connection = "connecting" | "live" | "missing" | "deleted";

export interface LiveTournament {
  connection: Connection;
  log: TournamentLog | null;
  tournament: Tournament | null;
  /** The last thing sent was refused: another phone came first. */
  rejected: boolean;
  /** Sent, and not answered yet. */
  busy: boolean;
  send(event: TournamentEvent): void;
  undo(): void;
}

const apiUrl = (code: string) => `/api/raci/tournaments/${code}`;

function socketUrl(code: string): string {
  const url = new URL(apiUrl(code), location.href);
  url.protocol = url.protocol.replace("http", "ws");
  return url.href;
}

/** Follows the tournament over a socket, and connects again when the line
 * drops or the phone wakes up. The server's log is the only state: nothing
 * is shown before the server has accepted it. */
export function useTournament(code: string): LiveTournament {
  const [connection, setConnection] = useState<Connection>("connecting");
  const [log, setLog] = useState<TournamentLog | null>(null);
  const [rejected, setRejected] = useState(false);
  const [busy, setBusy] = useState(false);
  const post = useRef<(message: string) => void>(() => {});

  useEffect(() => {
    let socket: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    let gone = false;

    const hangUp = () => {
      clearTimeout(retry);
      clearTimeout(deadline);
      deadline = undefined;
      if (!socket) return;
      socket.onmessage = socket.onclose = null;
      socket.close();
      socket = null;
    };

    /** There is no tournament to come back to, so stop trying. */
    const giveUp = (why: "missing" | "deleted") => {
      gone = true;
      hangUp();
      setConnection(why);
    };

    const lost = () => {
      hangUp();
      setConnection("connecting");
      setBusy(false);
      retry = setTimeout(() => void connect(), RETRY_MS);
      // A socket can't tell a code nobody has from a bad line, so ask.
      fetch(apiUrl(code)).then(
        (response) => {
          if (response.status === 404 && !gone) giveUp("missing");
        },
        () => {},
      );
    };

    const connect = () => {
      if (gone) return;
      hangUp();
      socket = new WebSocket(socketUrl(code));
      socket.onclose = lost;
      deadline = setTimeout(lost, ANSWER_MS);
      socket.onmessage = ({ data }) => {
        clearTimeout(deadline);
        deadline = undefined;
        if (data === PONG) return;
        const message = JSON.parse(data as string) as ServerMessage;
        if (message.type === "deleted") return giveUp("deleted");
        setLog({ revision: message.revision, events: message.events });
        setRejected(message.type === "rejected");
        setBusy(false);
        setConnection("live");
      };
    };

    post.current = (message) => {
      if (socket?.readyState !== WebSocket.OPEN) return;
      deadline ??= setTimeout(lost, ANSWER_MS);
      socket.send(message);
    };

    // A phone that slept may hold a dead socket that still looks open.
    const wake = () => {
      if (document.visibilityState === "visible") connect();
    };

    connect();
    const pinging = setInterval(() => post.current(PING), PING_MS);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      hangUp();
      clearInterval(pinging);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [code]);

  const revision = log?.revision ?? 0;
  const request = useCallback((message: ClientMessage) => {
    setBusy(true);
    setRejected(false);
    post.current(JSON.stringify(message));
  }, []);

  return {
    connection,
    log,
    tournament: useMemo(() => log && replay(log.events), [log]),
    rejected,
    busy,
    send: (event) => request({ type: "event", revision, event }),
    undo: () => request({ type: "undo", revision }),
  };
}
