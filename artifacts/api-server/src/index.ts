import http from "http";
import app from "./app";
import { logger } from "./lib/logger";
import { initWebSocket } from "./lib/websocket";
import { db } from "@workspace/db";
import { onlineUsersTable } from "@workspace/db";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

// On startup, purge stale online sessions left over from a previous run
// (in-memory heartbeat map is reset on each restart so all old sessions are invalid)
await db.delete(onlineUsersTable).catch(() => {});
logger.info("Cleared stale online_users on startup");

const server = http.createServer(app);
initWebSocket(server);

// Disable timeouts so long-lived streaming responses (radio proxy) are never cut off
server.headersTimeout = 0;
server.requestTimeout = 0;
server.timeout = 0;

server.listen(port, () => {
  logger.info({ port }, "Server listening");
});

server.on("error", (err) => {
  logger.error({ err }, "Server error");
  process.exit(1);
});
