import { Router } from "express";
import { db } from "@workspace/db";
import { onlineUsersTable } from "@workspace/db";
import { JoinChatBody, LeaveChatBody } from "@workspace/api-zod";
import { broadcastMessage } from "../lib/websocket";
import { v4 as uuidv4 } from "uuid";

const router = Router();

router.get("/users/online", async (req, res) => {
  const users = await db.select().from(onlineUsersTable);
  res.json(
    users.map((u) => ({
      id: u.id,
      username: u.username,
      joinedAt: u.joinedAt.toISOString(),
    }))
  );
});

router.post("/users/join", async (req, res) => {
  const parsed = JoinChatBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const sessionId = parsed.data.sessionId || uuidv4();
  const username = parsed.data.username;

  await db
    .insert(onlineUsersTable)
    .values({ id: sessionId, username })
    .onConflictDoNothing();

  const users = await db.select().from(onlineUsersTable);
  broadcastMessage({
    type: "users",
    data: users.map((u) => ({
      id: u.id,
      username: u.username,
      joinedAt: u.joinedAt.toISOString(),
    })),
  });

  res.json({ sessionId, username });
});

router.post("/users/leave", async (req, res) => {
  const parsed = LeaveChatBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { sessionId } = parsed.data;
  await db.delete(onlineUsersTable).where(
    (await import("drizzle-orm")).eq(onlineUsersTable.id, sessionId)
  );

  const users = await db.select().from(onlineUsersTable);
  broadcastMessage({
    type: "users",
    data: users.map((u) => ({
      id: u.id,
      username: u.username,
      joinedAt: u.joinedAt.toISOString(),
    })),
  });

  res.json({ success: true });
});

export default router;
