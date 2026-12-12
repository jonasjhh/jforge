import { Hono } from "hono";

// Crazy trains' API, mounted by the shared Worker at /api/crazy-trains. The
// game runs in the browser; the API only answers the health check.
export const crazyTrainsApi = new Hono();

crazyTrainsApi.get("/health", (c) =>
  c.json({ module: "crazy-trains", status: "ok" }),
);
