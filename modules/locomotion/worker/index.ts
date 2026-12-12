import { Hono } from "hono";

// Locomotion's API, mounted by the shared Worker at /api/locomotion. The
// game runs in the browser; the API only answers the health check.
export const locomotionApi = new Hono();

locomotionApi.get("/health", (c) =>
  c.json({ module: "locomotion", status: "ok" }),
);
