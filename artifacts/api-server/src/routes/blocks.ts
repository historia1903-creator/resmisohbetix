import { Router } from "express";
import { db, onlineUsersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

const router = Router();

// Inline blocks table (mirrors schema/chat.ts)
const blocksTable = pgTable("blocks", {
  id: serial("id").primaryKey(),
  blockerUsername: text("blocker_username").notNull(),
  blockedUsername: text("blocked_username").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Resolve username from sessionId
async function getUsername(sessionId: string): Promise<string | null> {
  if (!sessionId) return null;
  const row = await db.query.onlineUsersTable.findFirst({
    where: (t, { eq }) => eq(t.id, sessionId),
  });
  return row?.username ?? null;
}

// GET /api/blocks?sessionId=...
router.get("/blocks", async (req, res) => {
  const sessionId = String(req.query["sessionId"] ?? "");
  const username = await getUsername(sessionId);
  if (!username) { res.status(401).json({ error: "Unauthorized" }); return; }
  const rows = await db
    .select()
    .from(blocksTable)
    .where(eq(blocksTable.blockerUsername, username));
  res.json(rows.map((r) => ({ username: r.blockedUsername, since: r.createdAt })));
});

// POST /api/blocks { sessionId, target }
router.post("/blocks", async (req, res) => {
  const { sessionId, target } = req.body as Record<string, string>;
  const username = await getUsername(sessionId);
  if (!username) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!target || target === username) { res.status(400).json({ error: "Invalid target" }); return; }
  await db
    .insert(blocksTable)
    .values({ blockerUsername: username, blockedUsername: target })
    .onConflictDoNothing();
  res.json({ ok: true });
});

// DELETE /api/blocks/:target?sessionId=...
router.delete("/blocks/:target", async (req, res) => {
  const sessionId = String(req.query["sessionId"] ?? "");
  const username = await getUsername(sessionId);
  if (!username) { res.status(401).json({ error: "Unauthorized" }); return; }
  const target = req.params["target"] ?? "";
  await db
    .delete(blocksTable)
    .where(and(eq(blocksTable.blockerUsername, username), eq(blocksTable.blockedUsername, target)));
  res.json({ ok: true });
});

// DELETE /api/blocks?sessionId=...  — clear all
router.delete("/blocks", async (req, res) => {
  const sessionId = String(req.query["sessionId"] ?? "");
  const username = await getUsername(sessionId);
  if (!username) { res.status(401).json({ error: "Unauthorized" }); return; }
  await db.delete(blocksTable).where(eq(blocksTable.blockerUsername, username));
  res.json({ ok: true });
});

export default router;
