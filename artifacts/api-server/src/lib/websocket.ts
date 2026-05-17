import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage } from "http";
import { Server } from "http";
import { db, onlineUsersTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

let wss: WebSocketServer | null = null;
const clients = new Set<WebSocket>();

async function sendCurrentUsers(ws: WebSocket) {
  try {
    const rows = await db
      .select({
        id: onlineUsersTable.id,
        username: onlineUsersTable.username,
        joinedAt: onlineUsersTable.joinedAt,
        status: onlineUsersTable.status,
        role: usersTable.role,
      })
      .from(onlineUsersTable)
      .leftJoin(usersTable, eq(onlineUsersTable.username, usersTable.username));

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: "users",
        data: rows.map((r) => ({
          id: r.id,
          username: r.username,
          joinedAt: r.joinedAt.toISOString(),
          status: r.status ?? "online",
          role: r.role ?? "user",
        })),
      }));
    }
  } catch {
    // ignore
  }
}

export function initWebSocket(server: Server) {
  wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket, _req: IncomingMessage) => {
    clients.add(ws);

    // Send current online users immediately to the new client
    void sendCurrentUsers(ws);

    ws.on("close", () => {
      clients.delete(ws);
    });

    ws.on("error", () => {
      clients.delete(ws);
    });
  });

  return wss;
}

export function broadcastMessage(payload: object) {
  const data = JSON.stringify(payload);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}
