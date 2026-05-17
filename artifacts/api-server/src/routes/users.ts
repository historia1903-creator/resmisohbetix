import { Router, type Request } from "express";
import { db, usersTable, chatProfilesTable } from "@workspace/db";
import { onlineUsersTable } from "@workspace/db";
import { JoinChatBody, LeaveChatBody } from "@workspace/api-zod";
import { broadcastMessage } from "../lib/websocket";
import { v4 as uuidv4 } from "uuid";
import { eq, and, isNotNull } from "drizzle-orm";

const router = Router();

// In-memory heartbeat tracker: sessionId → last ping timestamp
const lastSeen = new Map<string, number>();

function mapUser(u: typeof onlineUsersTable.$inferSelect) {
  return { id: u.id, username: u.username, joinedAt: u.joinedAt.toISOString(), status: u.status ?? "online" };
}

// Cleanup stale sessions every 15s (removes sessions not seen in 25s)
setInterval(async () => {
  const cutoff = Date.now() - 25_000;
  const staleIds: string[] = [];
  for (const [id, ts] of lastSeen.entries()) {
    if (ts < cutoff) staleIds.push(id);
  }
  if (staleIds.length === 0) return;
  for (const id of staleIds) {
    await db.delete(onlineUsersTable).where(eq(onlineUsersTable.id, id));
    lastSeen.delete(id);
  }
  const users = await db.select().from(onlineUsersTable);
  broadcastMessage({ type: "users", data: users.map(mapUser) });
}, 15_000);

type SessionUser = { dbUserId: number; accountId: string };

function getSessionUser(req: Request): SessionUser | null {
  const p = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> }
    | undefined;
  const u = p?.user ?? (req as unknown as Record<string, unknown>)["user"];
  if (!u || !(u as Record<string, unknown>)["dbUserId"]) return null;
  return u as unknown as SessionUser;
}

router.get("/users/online", async (_req, res) => {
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

  const sessionUser = getSessionUser(req);

  // Check if username is reserved by a deleted account
  const reservedUser = await db.query.usersTable.findFirst({
    where: and(eq(usersTable.username, username), isNotNull(usersTable.deletedAt)),
  });
  if (reservedUser) {
    res.status(400).json({ error: "Bu kullanıcı adı rezerve edilmiş. Farklı bir kullanıcı adı seçin." });
    return;
  }

  // Check if username is reserved in chat_profiles by a different Google account
  const reservedProfile = await db.query.chatProfilesTable.findFirst({
    where: eq(chatProfilesTable.nickname, username),
  });
  if (reservedProfile && reservedProfile.accountId !== (sessionUser?.accountId ?? "")) {
    res.status(400).json({ error: "Bu kullanıcı adı rezervedir. Farklı bir kullanıcı adı seçin." });
    return;
  }

  // If joining with an owned chat_profile, update users.username so visuals stay in sync
  if (reservedProfile && sessionUser && reservedProfile.accountId === sessionUser.accountId) {
    await db
      .update(usersTable)
      .set({ username })
      .where(eq(usersTable.accountId, sessionUser.accountId));
  }

  await db
    .insert(onlineUsersTable)
    .values({ id: sessionId, username })
    .onConflictDoNothing();

  // Track heartbeat
  lastSeen.set(sessionId, Date.now());

  const users = await db.select().from(onlineUsersTable);
  broadcastMessage({ type: "users", data: users.map(mapUser) });
  res.json({ sessionId, username });
});

router.post("/users/status", async (req, res) => {
  const body = req.body as Record<string, unknown>;
  const sessionId = String(body["sessionId"] ?? "");
  const status = String(body["status"] ?? "online");
  if (!sessionId || !["online", "away", "busy"].includes(status)) { res.json({ ok: false }); return; }
  await db.update(onlineUsersTable).set({ status }).where(eq(onlineUsersTable.id, sessionId));
  const users = await db.select().from(onlineUsersTable);
  broadcastMessage({ type: "users", data: users.map(mapUser) });
  res.json({ ok: true });
});

router.post("/users/heartbeat", async (req, res) => {
  const body = req.body as Record<string, unknown>;
  const sessionId = String(body["sessionId"] ?? "");
  if (!sessionId) { res.json({ ok: false }); return; }

  // Always refresh — if session is in DB (valid), mark it alive in memory too
  const existing = await db.query.onlineUsersTable.findFirst({
    where: (t, { eq }) => eq(t.id, sessionId),
  });
  if (existing) {
    lastSeen.set(sessionId, Date.now());
    res.json({ ok: true });
  } else {
    // Session no longer exists (was cleaned), tell client to re-join
    res.json({ ok: false, rejoin: true });
  }
});

router.post("/users/leave", async (req, res) => {
  const parsed = LeaveChatBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { sessionId } = parsed.data;
  lastSeen.delete(sessionId);
  await db.delete(onlineUsersTable).where(eq(onlineUsersTable.id, sessionId));

  const users = await db.select().from(onlineUsersTable);
  broadcastMessage({ type: "users", data: users.map(mapUser) });
  res.json({ success: true });
});

export default router;
