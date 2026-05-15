import { Router } from "express";
import { db } from "@workspace/db";
import { messagesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { SendMessageBody, GetMessagesQueryParams } from "@workspace/api-zod";
import { broadcastMessage } from "../lib/websocket";

const router = Router();

router.get("/messages", async (req, res) => {
  const parsed = GetMessagesQueryParams.safeParse(req.query);
  const room = parsed.success && parsed.data.room ? parsed.data.room : "sohbet";

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.room, room))
    .orderBy(desc(messagesTable.createdAt))
    .limit(100);

  res.json(
    messages.reverse().map((m) => ({
      id: m.id,
      username: m.username,
      text: m.text,
      room: m.room,
      createdAt: m.createdAt.toISOString(),
    }))
  );
});

router.post("/messages", async (req, res) => {
  const parsed = SendMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const [msg] = await db
    .insert(messagesTable)
    .values({
      username: parsed.data.username,
      text: parsed.data.text,
      room: parsed.data.room,
    })
    .returning();

  const payload = {
    id: msg.id,
    username: msg.username,
    text: msg.text,
    room: msg.room,
    createdAt: msg.createdAt.toISOString(),
  };

  broadcastMessage({ type: "message", data: payload });

  res.status(201).json(payload);
});

router.delete("/messages/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { username } = req.body as { username?: string };

  if (!id || !username) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const [msg] = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.id, id));

  if (!msg) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  if (msg.username !== username) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db.delete(messagesTable).where(eq(messagesTable.id, id));

  broadcastMessage({ type: "delete", data: { id } });

  res.json({ ok: true });
});

export default router;
