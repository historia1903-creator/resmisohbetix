import { Router, type Request, type Response } from "express";
import { db, usersTable, loginEventsTable, bansTable, goldRequestsTable, goldTransactionsTable } from "@workspace/db";
import { isNull, isNotNull, desc, eq, like, min, max, and, sql } from "drizzle-orm";
import { randomBytes } from "crypto";
import { broadcastUsersWithRoles } from "./users";

const router = Router();

const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"] ?? "13663241444buraksalih";
const adminTokens = new Map<string, number>();

function isValidToken(token: string): boolean {
  const exp = adminTokens.get(token);
  if (!exp) return false;
  if (Date.now() > exp) { adminTokens.delete(token); return false; }
  return true;
}

function requireAdminToken(req: Request, res: Response): boolean {
  const token = String(req.query["token"] ?? (req.body as Record<string, unknown> | undefined)?.["token"] ?? "");
  if (!isValidToken(token)) {
    res.status(401).json({ error: "Yetkisiz erişim" });
    return false;
  }
  return true;
}

// POST /api/admin/auth
router.post("/admin/auth", (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const password = String(body["password"] ?? "");
  if (password !== ADMIN_PASSWORD) { res.status(401).json({ error: "Geçersiz şifre" }); return; }
  const token = randomBytes(32).toString("hex");
  adminTokens.set(token, Date.now() + 24 * 60 * 60 * 1000);
  res.json({ token });
});

// GET /api/admin/users
router.get("/admin/users", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const q = String(req.query["q"] ?? "");
  const baseWhere = q.trim()
    ? and(isNull(usersTable.deletedAt), isNotNull(usersTable.googleId), like(usersTable.username, `%${q.trim()}%`))
    : and(isNull(usersTable.deletedAt), isNotNull(usersTable.googleId));

  const [users, loginAgg] = await Promise.all([
    db.select().from(usersTable).where(baseWhere).orderBy(desc(usersTable.createdAt)),
    db.select({
      userId: loginEventsTable.userId,
      firstAt: min(loginEventsTable.createdAt).as("first_at"),
      lastAt: max(loginEventsTable.createdAt).as("last_at"),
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
        id: u.id, username: u.username, email: u.email, googleId: u.googleId,
        googleDisplayName: u.googleDisplayName, role: u.role ?? "user",
        isVip: u.isVip === 1, photoUrl: u.photoUrl,
        createdAt: u.createdAt.toISOString(),
        registrationIp: agg?.firstIp ?? null,
        lastLogin: agg?.lastAt ? agg.lastAt.toISOString() : null,
        lastLoginIp: agg?.lastIp ?? null,
      };
    }),
  });
});

// PUT /api/admin/users/:id/role
router.put("/admin/users/:id/role", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }
  const body = req.body as Record<string, unknown>;
  const role = String(body["role"] ?? "user");
  if (!["user", "moderator", "administrator"].includes(role)) { res.status(400).json({ error: "Geçersiz rol" }); return; }
  await db.update(usersTable).set({ role }).where(eq(usersTable.id, id));
  await broadcastUsersWithRoles();
  res.json({ ok: true });
});

// POST /api/admin/users/:id/credit-coins — admin manually adds (or removes) coins
router.post("/admin/users/:id/credit-coins", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

  const body = req.body as Record<string, unknown>;
  const amount = Math.floor(Number(body["amount"] ?? 0));
  const note = String(body["note"] ?? "").trim().slice(0, 200);
  if (!Number.isFinite(amount) || amount === 0) {
    res.status(400).json({ error: "Geçersiz miktar" }); return;
  }

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, id) });
  if (!user) { res.status(404).json({ error: "Kullanıcı bulunamadı" }); return; }

  const newBalance = user.coins + amount;
  if (newBalance < 0) {
    res.status(400).json({ error: `Kullanıcının yetersiz bakiyesi (${user.coins} coin)` }); return;
  }

  await db.update(usersTable).set({ coins: newBalance }).where(eq(usersTable.id, id));
  await db.insert(goldTransactionsTable).values({
    userId: id,
    type: amount > 0 ? "admin_credit" : "admin_debit",
    amount: Math.abs(amount),
    commission: 0,
    description: note || (amount > 0 ? "Admin tarafından coin yüklendi" : "Admin tarafından coin düşüldü"),
  });

  res.json({ ok: true, newBalance, username: user.username });
});

// DELETE /api/admin/users/:id
router.delete("/admin/users/:id", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }
  await db.update(usersTable).set({ deletedAt: new Date() }).where(eq(usersTable.id, id));
  res.json({ ok: true });
});

// GET /api/admin/bans
router.get("/admin/bans", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const bans = await db.select().from(bansTable).where(eq(bansTable.active, 1)).orderBy(desc(bansTable.createdAt));
  res.json({
    bans: bans.map((b) => ({
      id: b.id, username: b.username, ip: b.ip, bannedBy: b.bannedBy,
      reason: b.reason, expiresAt: b.expiresAt?.toISOString() ?? null,
      createdAt: b.createdAt.toISOString(),
    })),
  });
});

// DELETE /api/admin/bans/:id
router.delete("/admin/bans/:id", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }
  await db.update(bansTable).set({ active: 0 }).where(eq(bansTable.id, id));
  res.json({ ok: true });
});

// GET /api/admin/export-emails
router.get("/admin/export-emails", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const users = await db.select({ username: usersTable.username, email: usersTable.email, role: usersTable.role, createdAt: usersTable.createdAt })
    .from(usersTable).where(isNull(usersTable.deletedAt));
  const csv = ["Nick,Email,Role,Kayıt Tarihi",
    ...users.map((u) => `${u.username},${u.email ?? ""},${u.role ?? "user"},${u.createdAt.toISOString()}`),
  ].join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=sohbetix-emails.csv");
  res.send(csv);
});

// ── Gold Request Management ──────────────────────────────────────────────────

// GET /api/admin/gold-requests?status=all|pending|approved|rejected
router.get("/admin/gold-requests", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const statusFilter = String(req.query["status"] ?? "all");
  const rows = statusFilter === "all"
    ? await db.query.goldRequestsTable.findMany({ orderBy: [desc(goldRequestsTable.createdAt)] })
    : await db.query.goldRequestsTable.findMany({
        where: eq(goldRequestsTable.status, statusFilter),
        orderBy: [desc(goldRequestsTable.createdAt)],
      });
  res.json({
    requests: rows.map((r) => ({
      id: r.id, username: r.username, fullName: r.fullName, email: r.email,
      goldAmount: r.goldAmount, tryAmount: r.tryAmount, iban: r.iban,
      dekontUrl: r.dekontUrl, status: r.status,
      rejectionReason: r.rejectionReason,
      createdAt: r.createdAt.toISOString(),
    })),
  });
});

// POST /api/admin/gold-requests/:id/approve
router.post("/admin/gold-requests/:id/approve", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

  const request = await db.query.goldRequestsTable.findFirst({ where: eq(goldRequestsTable.id, id) });
  if (!request) { res.status(404).json({ error: "Talep bulunamadı" }); return; }
  if (request.status !== "pending") { res.status(400).json({ error: "Bu talep zaten işlenmiş" }); return; }

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, request.userId) });
  if (!user) { res.status(404).json({ error: "Kullanıcı bulunamadı" }); return; }

  // Add coins to user
  await db.update(usersTable)
    .set({ coins: user.coins + request.goldAmount })
    .where(eq(usersTable.id, user.id));

  // Record gold transaction
  await db.insert(goldTransactionsTable).values({
    userId: user.id,
    type: "buy_approved",
    amount: request.goldAmount,
    commission: 0,
    description: `Havale/EFT talebi onaylandı (#${request.id})`,
  });

  // Update request status
  await db.update(goldRequestsTable)
    .set({ status: "approved", updatedAt: new Date() })
    .where(eq(goldRequestsTable.id, id));

  res.json({ ok: true, newBalance: user.coins + request.goldAmount });
});

// POST /api/admin/gold-requests/:id/reject
router.post("/admin/gold-requests/:id/reject", async (req: Request, res: Response) => {
  if (!requireAdminToken(req, res)) return;
  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

  const request = await db.query.goldRequestsTable.findFirst({ where: eq(goldRequestsTable.id, id) });
  if (!request) { res.status(404).json({ error: "Talep bulunamadı" }); return; }
  if (request.status !== "pending") { res.status(400).json({ error: "Bu talep zaten işlenmiş" }); return; }

  const body = req.body as Record<string, unknown>;
  const reason = String(body["reason"] ?? "").trim() || "Talep reddedildi";

  await db.update(goldRequestsTable)
    .set({ status: "rejected", rejectionReason: reason, updatedAt: new Date() })
    .where(eq(goldRequestsTable.id, id));

  res.json({ ok: true });
});

export default router;
