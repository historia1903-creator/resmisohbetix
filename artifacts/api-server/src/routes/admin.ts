import { Router, type Request, type Response } from "express";
import { db, usersTable, loginEventsTable, bansTable } from "@workspace/db";
import { isNull, isNotNull, desc, eq, like, min, max, and, sql } from "drizzle-orm";
import { randomBytes } from "crypto";
import { broadcastUsersWithRoles } from "./users";

const router = Router();

// ── Admin password (server-side only — never sent to client) ──────
const ADMIN_PASSWORD = "bekirburaksalih1907+";

// In-memory token store: token → expiry timestamp
const adminTokens = new Map<string, number>();

function isValidToken(token: string): boolean {
  const exp = adminTokens.get(token);
  if (!exp) return false;
  if (Date.now() > exp) { adminTokens.delete(token); return false; }
  return true;
}

function requireAdminToken(req: Request, res: Response): boolean {
  const token = String(req.query["token"] ?? req.body?.token ?? "");
  if (!isValidToken(token)) {
    res.status(401).json({ error: "Yetkisiz erişim" });
    return false;
  }
  return true;
}

// ── POST /api/admin/auth ─── verify password, return token ────────
router.post("/admin/auth", (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const password = String(body["password"] ?? "");
  if (password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Geçersiz şifre" });
    return;
  }
  const token = randomBytes(32).toString("hex");
  adminTokens.set(token, Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  res.json({ token });
});

// ── GET /api/admin/users ─── list Google users ─────────────────────
router.get("/admin/users", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;

  const q = String(req.query["q"] ?? "");

  const baseWhere = q.trim()
    ? and(isNull(usersTable.deletedAt), isNotNull(usersTable.googleId), like(usersTable.username, `%${q.trim()}%`))
    : and(isNull(usersTable.deletedAt), isNotNull(usersTable.googleId));

  // Fetch users + aggregate first/last login per user in two efficient queries
  const [users, loginAgg] = await Promise.all([
    db.select().from(usersTable).where(baseWhere).orderBy(desc(usersTable.createdAt)),
    db.select({
      userId: loginEventsTable.userId,
      firstAt: min(loginEventsTable.createdAt).as("first_at"),
      lastAt: max(loginEventsTable.createdAt).as("last_at"),
      // IP of first and last login via subquery approach
      firstIp: sql<string | null>`(select ip from login_events le2 where le2.user_id = ${loginEventsTable.userId} and le2.event = 'login' order by le2.created_at asc limit 1)`.as("first_ip"),
      lastIp: sql<string | null>`(select ip from login_events le3 where le3.user_id = ${loginEventsTable.userId} and le3.event = 'login' order by le3.created_at desc limit 1)`.as("last_ip"),
    })
    .from(loginEventsTable)
    .where(eq(loginEventsTable.event, "login"))
    .groupBy(loginEventsTable.userId),
  ]);

  const loginMap = new Map(loginAgg.map((r) => [r.userId, r]));

  res.json({
    total: users.length,
    users: users.map((u) => {
      const agg = loginMap.get(u.id);
      return {
        id: u.id,
        username: u.username,
        email: u.email,
        googleId: u.googleId,
        googleDisplayName: u.googleDisplayName,
        role: u.role ?? "user",
        isVip: u.isVip === 1,
        photoUrl: u.photoUrl,
        createdAt: u.createdAt.toISOString(),
        registrationIp: agg?.firstIp ?? null,
        lastLogin: agg?.lastAt ? agg.lastAt.toISOString() : null,
        lastLoginIp: agg?.lastIp ?? null,
      };
    }),
  });
});

// ── PUT /api/admin/users/:id/role ── change user role ──────────────
router.put("/admin/users/:id/role", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;

  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

  const body = req.body as Record<string, unknown>;
  const role = String(body["role"] ?? "user");
  if (!["user", "moderator", "administrator"].includes(role)) {
    res.status(400).json({ error: "Geçersiz rol" }); return;
  }

  await db.update(usersTable).set({ role }).where(eq(usersTable.id, id));
  // Immediately push updated role to all connected chat clients
  await broadcastUsersWithRoles();
  res.json({ ok: true });
});

// ── DELETE /api/admin/users/:id ── soft delete ─────────────────────
router.delete("/admin/users/:id", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;

  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

  await db.update(usersTable).set({ deletedAt: new Date() }).where(eq(usersTable.id, id));
  res.json({ ok: true });
});

// ── GET /api/admin/bans ── list active bans ────────────────────────
router.get("/admin/bans", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;

  const bans = await db.select().from(bansTable)
    .where(eq(bansTable.active, 1))
    .orderBy(desc(bansTable.createdAt));

  res.json({
    bans: bans.map((b) => ({
      id: b.id,
      username: b.username,
      ip: b.ip,
      bannedBy: b.bannedBy,
      reason: b.reason,
      expiresAt: b.expiresAt?.toISOString() ?? null,
      createdAt: b.createdAt.toISOString(),
    })),
  });
});

// ── DELETE /api/admin/bans/:id ── remove ban ───────────────────────
router.delete("/admin/bans/:id", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;

  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

  await db.update(bansTable).set({ active: 0 }).where(eq(bansTable.id, id));
  res.json({ ok: true });
});

// ── GET /api/admin/export-emails ── CSV export ──────────────────────
router.get("/admin/export-emails", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;

  const users = await db.select({ username: usersTable.username, email: usersTable.email, role: usersTable.role, createdAt: usersTable.createdAt })
    .from(usersTable)
    .where(isNull(usersTable.deletedAt));

  const csv = ["Nick,Email,Role,Kayıt Tarihi",
    ...users.map((u) => `${u.username},${u.email ?? ""},${u.role ?? "user"},${u.createdAt.toISOString()}`),
  ].join("\n");

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=sohbetix-emails.csv");
  res.send(csv);
});

export default router;
