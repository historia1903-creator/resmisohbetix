import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { messagesTable, messageReadsTable, onlineUsersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { SendMessageBody, GetMessagesQueryParams } from "@workspace/api-zod";
import { broadcastMessage } from "../lib/websocket";
import { radioRelay } from "../lib/radio";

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

// ── GET /api/messages/reads ── return per-user last read IDs for a room ──
router.get("/messages/reads", async (req: Request, res: Response) => {
  const room = String(req.query["room"] ?? "sohbet");
  const rows = await db
    .select({ username: messageReadsTable.username, lastMessageId: messageReadsTable.lastMessageId })
    .from(messageReadsTable)
    .where(eq(messageReadsTable.room, room));
  const reads: Record<string, number> = {};
  for (const r of rows) reads[r.username] = r.lastMessageId;
  res.json({ reads });
});

// ── POST /api/messages/read ── upsert read position for a user ────────────
router.post("/messages/read", async (req: Request, res: Response) => {
  const { sessionId, room, messageId } = req.body as { sessionId?: string; room?: string; messageId?: number };
  if (!sessionId || !room || !messageId) { res.status(400).json({ error: "Invalid input" }); return; }

  const [session] = await db
    .select({ username: onlineUsersTable.username })
    .from(onlineUsersTable)
    .where(eq(onlineUsersTable.id, sessionId));

  if (!session) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { username } = session;

  await db.insert(messageReadsTable)
    .values({ username, room, lastMessageId: messageId, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: [messageReadsTable.username, messageReadsTable.room],
      set: { lastMessageId: messageId, updatedAt: new Date() },
    });

  broadcastMessage({ type: "read_receipt", data: { username, room, messageId } });
  res.json({ ok: true });
});

// ── GET /api/radio/stations ── list working Turkish pop stream URLs ────────
router.get("/radio/stations", async (_req: Request, res: Response) => {
  const hardcoded = [
    "https://playerservices.streamtheworld.com/api/livestream-redirect/KRALFM_SC",
    "https://cast2.radyolar.com.tr:8900/kralfm",
    "https://n3.radyolar.com/kralfm",
    "https://listen.powerapp.com.tr/powertürk/mp3-128/icecast.audio",
  ];
  // Try Radio Browser for dynamic Turkish pop stations
  try {
    const rbRes = await fetch(
      "https://de1.api.radio-browser.info/json/stations/search?countrycode=TR&tag=pop&limit=8&hidebroken=true&order=clickcount&reverse=true",
      { headers: { "User-Agent": "Sohbetix/1.0" }, signal: AbortSignal.timeout(4000) }
    );
    if (rbRes.ok) {
      const stations = await rbRes.json() as Array<{ url_resolved?: string }>;
      const dynamic = stations.map((s) => s.url_resolved ?? "").filter(Boolean);
      res.json({ stations: [...dynamic, ...hardcoded] });
      return;
    }
  } catch { /* fallback */ }
  res.json({ stations: hardcoded });
});

// ── GET /api/radio/stream ── persistent relay, no gaps when upstream drops ──
router.get("/radio/stream", (req: Request, res: Response) => {
  // Disable all timeouts — this is an indefinite streaming response
  req.socket.setTimeout(0);
  req.socket.setKeepAlive(true, 5000);
  res.socket?.setTimeout(0);

  res.setHeader("Content-Type", "audio/mpeg");
  res.setHeader("Cache-Control", "no-cache, no-store");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // prevent reverse-proxy buffering

  const sink = res as unknown as import("../lib/radio").Sink;
  radioRelay.subscribe(sink);
  req.on("close", () => radioRelay.unsubscribe(sink));
});

export default router;
