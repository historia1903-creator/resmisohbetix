import { Router, type Request } from "express";
import { db, usersTable, chatProfilesTable, onlineUsersTable, bansTable, messagesTable } from "@workspace/db";
import { JoinChatBody, LeaveChatBody } from "@workspace/api-zod";
import { broadcastMessage } from "../lib/websocket";
import { v4 as uuidv4 } from "uuid";
import { eq, and, isNotNull, or, gt, isNull, inArray } from "drizzle-orm";

const router = Router();

// In-memory heartbeat tracker: sessionId → last ping timestamp
const lastSeen = new Map<string, number>();

// Extract real client IP (behind Replit proxy)
function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (fwd) {
    const first = Array.isArray(fwd) ? fwd[0] : fwd.split(",")[0];
    return first?.trim() ?? req.ip ?? "unknown";
  }
  return req.ip ?? "unknown";
}

// Broadcast online users with their role + VIP status (joins usersTable)
export async function broadcastUsersWithRoles() {
  const rows = await db
    .select({
      id: onlineUsersTable.id,
      username: onlineUsersTable.username,
      joinedAt: onlineUsersTable.joinedAt,
      status: onlineUsersTable.status,
      role: usersTable.role,
      isVip: usersTable.isVip,
      vipExpiresAt: usersTable.vipExpiresAt,
    })
    .from(onlineUsersTable)
    .leftJoin(usersTable, eq(onlineUsersTable.username, usersTable.username));

  const now = Date.now();
  broadcastMessage({
    type: "users",
    data: rows.map((r) => ({
      id: r.id,
      username: r.username,
      joinedAt: r.joinedAt.toISOString(),
      status: r.status ?? "online",
      role: r.role ?? "user",
      isVip: r.isVip === 1 && (!r.vipExpiresAt || r.vipExpiresAt.getTime() > now),
    })),
  });
}

// Insert a system message and broadcast it via WS
async function broadcastSystemMessage(text: string) {
  const [msg] = await db
    .insert(messagesTable)
    .values({ username: "system", text, room: "sohbet" })
    .returning();
  if (msg) {
    broadcastMessage({
      type: "message",
      data: {
        id: msg.id,
        username: msg.username,
        text: msg.text,
        room: msg.room,
        createdAt: msg.createdAt.toISOString(),
      },
    });
  }
}

// Cleanup stale sessions every 15s (removes sessions not seen in 25s)
setInterval(async () => {
  const cutoff = Date.now() - 25_000;
  const staleIds: string[] = [];
  for (const [id, ts] of lastSeen.entries()) {
    if (ts < cutoff) staleIds.push(id);
  }
  if (staleIds.length === 0) return;

  // Fetch usernames before deleting so we can send leave messages
  const staleRows = staleIds.length > 0
    ? await db
        .select({ id: onlineUsersTable.id, username: onlineUsersTable.username })
        .from(onlineUsersTable)
        .where(inArray(onlineUsersTable.id, staleIds))
    : [];

  for (const id of staleIds) {
    await db.delete(onlineUsersTable).where(eq(onlineUsersTable.id, id));
    lastSeen.delete(id);
  }
  await broadcastUsersWithRoles();

  // Broadcast leave message for each stale user
  for (const row of staleRows) {
    await broadcastSystemMessage(`__leave__ ${row.username}`);
  }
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
  const rows = await db
    .select({
      id: onlineUsersTable.id,
      username: onlineUsersTable.username,
      joinedAt: onlineUsersTable.joinedAt,
      status: onlineUsersTable.status,
      role: usersTable.role,
      isVip: usersTable.isVip,
      vipExpiresAt: usersTable.vipExpiresAt,
    })
    .from(onlineUsersTable)
    .leftJoin(usersTable, eq(onlineUsersTable.username, usersTable.username));
  const now = Date.now();
  res.json(rows.map((u) => ({
    id: u.id,
    username: u.username,
    joinedAt: u.joinedAt.toISOString(),
    status: u.status ?? "online",
    role: u.role ?? "user",
    isVip: u.isVip === 1 && (!u.vipExpiresAt || u.vipExpiresAt.getTime() > now),
  })));
});

// GET /api/users/online — re-fetch with VIP flag (legacy endpoint kept compatible above)


router.post("/users/join", async (req, res) => {
  const parsed = JoinChatBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }

  const sessionId = parsed.data.sessionId || uuidv4();
  const username = parsed.data.username;
  const sessionUser = getSessionUser(req);
  const clientIp = getClientIp(req);

  // ── Ban check (by IP or username) ─────────────────────────────
  const now = new Date();
  const activeBan = await db.select().from(bansTable)
    .where(
      and(
        eq(bansTable.active, 1),
        or(eq(bansTable.username, username), eq(bansTable.ip, clientIp)),
        or(isNull(bansTable.expiresAt), gt(bansTable.expiresAt, now))
      )
    )
    .limit(1);

  if (activeBan.length > 0) {
    const ban = activeBan[0]!;
    const reason = ban.reason ? `Sebep: ${ban.reason}` : "";
    const expiry = ban.expiresAt
      ? `Bitiş: ${ban.expiresAt.toLocaleString("tr-TR")}`
      : "Süresiz";
    res.status(403).json({
      error: `Banlandınız. ${reason} ${expiry}`.trim(),
      reason: ban.reason,
      expiresAt: ban.expiresAt?.toISOString() ?? null,
    });
    return;
  }

  // ── Username reservation checks ────────────────────────────────
  const reservedUser = await db.query.usersTable.findFirst({
    where: and(eq(usersTable.username, username), isNotNull(usersTable.deletedAt)),
  });
  if (reservedUser) {
    res.status(400).json({ error: "Bu kullanıcı adı rezerve edilmiş. Farklı bir kullanıcı adı seçin." });
    return;
  }

  const reservedProfile = await db.query.chatProfilesTable.findFirst({
    where: eq(chatProfilesTable.nickname, username),
  });
  if (reservedProfile && reservedProfile.accountId !== (sessionUser?.accountId ?? "")) {
    res.status(400).json({ error: "Bu kullanıcı adı rezervedir. Farklı bir kullanıcı adı seçin." });
    return;
  }

  if (reservedProfile && sessionUser && reservedProfile.accountId === sessionUser.accountId) {
    await db.update(usersTable).set({ username }).where(eq(usersTable.accountId, sessionUser.accountId));
  }

  // ── Detect truly new join (not a heartbeat-alive session refresh) ──
  const isNewJoin = !lastSeen.has(sessionId);

  // ── Insert online user with IP ─────────────────────────────────
  await db.insert(onlineUsersTable).values({ id: sessionId, username, ip: clientIp }).onConflictDoNothing();
  lastSeen.set(sessionId, Date.now());

  await broadcastUsersWithRoles();

  // Send join system message only for truly new entries
  if (isNewJoin) {
    await broadcastSystemMessage(`__join__ ${username}`);
  }

  res.json({ sessionId, username });
});

router.post("/users/status", async (req, res) => {
  const body = req.body as Record<string, unknown>;
  const sessionId = String(body["sessionId"] ?? "");
  const status = String(body["status"] ?? "online");
  if (!sessionId || !["online", "away", "busy"].includes(status)) { res.json({ ok: false }); return; }
  await db.update(onlineUsersTable).set({ status }).where(eq(onlineUsersTable.id, sessionId));
  await broadcastUsersWithRoles();
  res.json({ ok: true });
});

router.post("/users/heartbeat", async (req, res) => {
  const body = req.body as Record<string, unknown>;
  const sessionId = String(body["sessionId"] ?? "");
  if (!sessionId) { res.json({ ok: false }); return; }

  const existing = await db.query.onlineUsersTable.findFirst({ where: (t, { eq }) => eq(t.id, sessionId) });
  if (existing) {
    lastSeen.set(sessionId, Date.now());
    res.json({ ok: true });
  } else {
    res.json({ ok: false, rejoin: true });
  }
});

router.post("/users/leave", async (req, res) => {
  const parsed = LeaveChatBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }

  const { sessionId } = parsed.data;

  // Fetch username before deleting for the leave message
  const existingUser = await db.query.onlineUsersTable.findFirst({
    where: (t, { eq }) => eq(t.id, sessionId),
  });

  lastSeen.delete(sessionId);
  await db.delete(onlineUsersTable).where(eq(onlineUsersTable.id, sessionId));
  await broadcastUsersWithRoles();

  if (existingUser) {
    await broadcastSystemMessage(`__leave__ ${existingUser.username}`);
  }

  res.json({ success: true });
});

export default router;
