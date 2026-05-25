import { Router, type Request, type Response } from "express";
import { db, usersTable, goldTransactionsTable } from "@workspace/db";
import { eq, and, gte, sql } from "drizzle-orm";
import { broadcastMessage } from "../lib/websocket";
import { broadcastUsersWithRoles } from "./users";

const router = Router();

export const VIP_PLANS = {
  weekly:  { coins: 80,   days: 7,   label: "1 Haftalık VIP" },
  monthly: { coins: 250,  days: 30,  label: "1 Aylık VIP" },
  yearly:  { coins: 2500, days: 365, label: "1 Yıllık VIP" },
} as const;

type SessionUser = { dbUserId: number; accountId: string };

function getSessionUser(req: Request): SessionUser | null {
  const p = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> } | undefined;
  const u = p?.user ?? (req as unknown as Record<string, unknown>)["user"];
  if (!u || !(u as Record<string, unknown>)["dbUserId"]) return null;
  return u as unknown as SessionUser;
}

// Canonical helper — auto-expires stale VIP rows. Use everywhere we need
// authoritative VIP status for a user.
export async function getCanonicalVipStatus(userId: number): Promise<{ isVip: boolean; expiresAt: Date | null }> {
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
  if (!user) return { isVip: false, expiresAt: null };
  if (user.isVip === 1 && user.vipExpiresAt && user.vipExpiresAt.getTime() < Date.now()) {
    await db.update(usersTable).set({ isVip: 0 }).where(eq(usersTable.id, userId));
    return { isVip: false, expiresAt: user.vipExpiresAt };
  }
  return { isVip: user.isVip === 1, expiresAt: user.vipExpiresAt };
}

// GET /api/vip/status
router.get("/vip/status", async (req: Request, res: Response) => {
  const su = getSessionUser(req);
  if (!su) { res.status(401).json({ error: "Giriş gerekli" }); return; }
  const { isVip, expiresAt } = await getCanonicalVipStatus(su.dbUserId);
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, su.dbUserId) });
  res.json({
    isVip,
    expiresAt: expiresAt?.toISOString() ?? null,
    coins: user?.coins ?? 0,
    plans: VIP_PLANS,
  });
});

// POST /api/vip/buy — fully atomic: single transaction with DB-side arithmetic
router.post("/vip/buy", async (req: Request, res: Response) => {
  const su = getSessionUser(req);
  if (!su) { res.status(401).json({ error: "Giriş gerekli" }); return; }

  const body = req.body as Record<string, unknown>;
  const planKey = String(body["plan"] ?? "");
  if (!(planKey in VIP_PLANS)) { res.status(400).json({ error: "Geçersiz paket" }); return; }
  const { coins: price, days, label } = VIP_PLANS[planKey as keyof typeof VIP_PLANS];

  try {
    const result = await db.transaction(async (tx) => {
      // 1. Atomically deduct coins, activate VIP, extend expiry — all in one SQL
      //    statement using DB-side arithmetic so concurrent buys cannot read
      //    stale balances. Expiry is extended from MAX(now, current_expires).
      const updated = await tx
        .update(usersTable)
        .set({
          coins: sql`${usersTable.coins} - ${price}`,
          isVip: 1,
          vipExpiresAt: sql`GREATEST(COALESCE(${usersTable.vipExpiresAt}, NOW()), NOW()) + (${days} || ' days')::interval`,
        })
        .where(and(eq(usersTable.id, su.dbUserId), gte(usersTable.coins, price)))
        .returning({
          id: usersTable.id,
          username: usersTable.username,
          coins: usersTable.coins,
          vipExpiresAt: usersTable.vipExpiresAt,
        });

      if (updated.length === 0) {
        // either user gone or insufficient coins
        throw new Error("INSUFFICIENT");
      }

      // 2. Log transaction in same tx
      await tx.insert(goldTransactionsTable).values({
        userId: updated[0]!.id,
        type: `vip_${planKey}`,
        amount: price,
        commission: 0,
        description: `${label} satın alındı`,
      });

      return updated[0]!;
    });

    broadcastMessage({ type: "profile_updated", data: { username: result.username } });
    void broadcastUsersWithRoles();

    res.json({
      ok: true,
      isVip: true,
      expiresAt: result.vipExpiresAt?.toISOString() ?? null,
      newCoins: result.coins,
      plan: label,
    });
  } catch (e) {
    if (e instanceof Error && e.message === "INSUFFICIENT") {
      const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, su.dbUserId) });
      const have = user?.coins ?? 0;
      res.status(400).json({ error: `Yetersiz coin. ${Math.max(0, price - have)} coin daha gerekli.` });
      return;
    }
    throw e;
  }
});

export default router;
