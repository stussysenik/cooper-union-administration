import { Hono } from "hono";
import { createBunWebSocket } from "hono/bun";
import type { ServerWebSocket } from "bun";

const { upgradeWebSocket, websocket } = createBunWebSocket<ServerWebSocket>();

const app = new Hono();

app.get(
  "/ws",
  upgradeWebSocket(() => ({
    onOpen(_event, ws) {
      ws.send(JSON.stringify({ type: "connected", tick: 0 }));
    },
    onMessage(event) {
      console.log("ws message:", event.data);
    },
    onClose() {
      console.log("ws closed");
    },
  })),
);

export default {
  port: 3001,
  fetch: app.fetch,
  websocket,
};
