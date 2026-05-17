import { Router, type Request, type Response } from "express";
import { db, usersTable, onlineUsersTable, bansTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { broadcastMessage } from "../lib/websocket";
import { broadcastUsersWithRoles } from "./users";

const router = Router();

// ── Helpers ────────────────────────────────────────────────────────
function getSessionUser(req: Request): { dbUserId: number; accountId: string } | null {
  const p = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> }
    | undefined;
  const u = p?.user ?? (req as unknown as Record<string, unknown>)["user"];
  if (!u || !(u as Record<string, unknown>)["dbUserId"]) return null;
  return u as unknown as { dbUserId: number; accountId: string };
}

function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (fwd) {
    const first = Array.isArray(fwd) ? fwd[0] : fwd.split(",")[0];
    return first?.trim() ?? req.ip ?? "unknown";
  }
  return req.ip ?? "unknown";
}

function durationToExpiry(duration: string): Date | null {
  const now = Date.now();
  switch (duration) {
    case "5min":     return new Date(now + 5 * 60_000);
    case "30min":    return new Date(now + 30 * 60_000);
    case "1hour":    return new Date(now + 60 * 60_000);
    case "24hours":  return new Date(now + 24 * 60 * 60_000);
    case "48hours":  return new Date(now + 48 * 60 * 60_000);
    case "permanent": return null;
    default:         return new Date(now + 24 * 60 * 60_000);
  }
}

async function requireMod(
  req: Request,
  res: Response,
): Promise<{ id: number; username: string; role: string } | null> {
  // Path 1: Google OAuth passport session
  const sessionUser = getSessionUser(req);
  if (sessionUser) {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, sessionUser.dbUserId),
    });
    if (user && ["moderator", "administrator"].includes(user.role ?? "user")) {
      return { id: user.id, username: user.username, role: user.role ?? "user" };
    }
  }

  // Path 2: Chat sessionId (stored in online_users while user is connected)
  const body = req.body as Record<string, unknown>;
  const chatSessionId = String(body["sessionId"] ?? "");
  if (chatSessionId) {
    const online = await db.query.onlineUsersTable.findFirst({
      where: eq(onlineUsersTable.id, chatSessionId),
    });
    if (online) {
      const user = await db.query.usersTable.findFirst({
        where: eq(usersTable.username, online.username),
      });
      if (user && ["moderator", "administrator"].includes(user.role ?? "user")) {
        return { id: user.id, username: user.username, role: user.role ?? "user" };
      }
    }
  }

  res.status(403).json({ error: "Yetkiniz yok" });
  return null;
}

// ── POST /api/moderation/kick ─────────────────────────────────────
router.post("/moderation/kick", async (req: Request, res: Response) => {
  const caller = await requireMod(req, res);
  if (!caller) return;

  const body = req.body as Record<string, unknown>;
  const targetUsername = String(body["targetUsername"] ?? "");
  if (!targetUsername) { res.status(400).json({ error: "targetUsername gerekli" }); return; }

  // Check target is not an admin (mods can't kick admins)
  const targetDbUser = await db.query.usersTable.findFirst({
    where: eq(usersTable.username, targetUsername),
  });
  if (targetDbUser?.role === "administrator") {
    res.status(403).json({ error: "Yönetici kovulamaz" }); return;
  }
  // Mods can only kick regular users
  if (caller.role === "moderator" && targetDbUser?.role === "moderator") {
    res.status(403).json({ error: "Moderatör başka moderatörü kovamaz" }); return;
  }

  // Remove from online users
  await db.delete(onlineUsersTable).where(eq(onlineUsersTable.username, targetUsername));

  // Signal kick to target client (all clients receive, only target reacts)
  broadcastMessage({ type: "kicked", data: { username: targetUsername } });
  // Update user list for everyone
  await broadcastUsersWithRoles();

  res.json({ ok: true });
});

// ── POST /api/moderation/ban ──────────────────────────────────────
router.post("/moderation/ban", async (req: Request, res: Response) => {
  const caller = await requireMod(req, res);
  if (!caller) return;

  const body = req.body as Record<string, unknown>;
  const targetUsername = String(body["targetUsername"] ?? "");
  const duration = String(body["duration"] ?? "24hours");
  const reason = String(body["reason"] ?? "");
  if (!targetUsername) { res.status(400).json({ error: "targetUsername gerekli" }); return; }

  // Role restrictions
  const targetDbUser = await db.query.usersTable.findFirst({
    where: eq(usersTable.username, targetUsername),
  });
  if (targetDbUser?.role === "administrator") {
    res.status(403).json({ error: "Yönetici banlanamaz" }); return;
  }
  if (caller.role === "moderator" && targetDbUser?.role === "moderator") {
    res.status(403).json({ error: "Moderatör başka moderatörü banlayamaz" }); return;
  }

  // Grab target's IP from online table (if currently online)
  const onlineTarget = await db.query.onlineUsersTable.findFirst({
    where: eq(onlineUsersTable.username, targetUsername),
  });
  const targetIp = onlineTarget?.ip ?? getClientIp(req); // fallback to caller's IP won't happen

  const expiresAt = durationToExpiry(duration);

  // Insert ban record
  await db.insert(bansTable).values({
    username: targetUsername,
    ip: targetIp,
    bannedBy: caller.username,
    reason: reason || null,
    expiresAt,
    active: 1,
  });

  // Remove from online users if online
  if (onlineTarget) {
    await db.delete(onlineUsersTable).where(eq(onlineUsersTable.username, targetUsername));
  }

  // Signal ban to all clients
  broadcastMessage({
    type: "banned",
    data: {
      username: targetUsername,
      reason: reason || null,
      expiresAt: expiresAt?.toISOString() ?? null,
    },
  });
  await broadcastUsersWithRoles();

  res.json({ ok: true });
});

export default router;
