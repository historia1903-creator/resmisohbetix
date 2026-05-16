import { Router, type Request, type Response } from "express";
import { db, usersTable, goldTransactionsTable } from "@workspace/db";
import { eq, and, gte, lte, desc } from "drizzle-orm";

const router = Router();

type SessionUser = {
  dbUserId: number;
  accountId: string;
  googleId?: string;
  displayName?: string;
};

function getSessionUser(req: Request): SessionUser | null {
  const passport = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> }
    | undefined;
  const u = (passport?.user ?? (req as unknown as Record<string, unknown>)["user"]) as Record<string, unknown> | undefined;
  if (!u || !u["dbUserId"]) return null;
  return u as unknown as SessionUser;
}

async function getDbUser(userId: number) {
  return db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
}

function requireAuth(req: Request, res: Response, next: () => void) {
  if (!getSessionUser(req)) {
    res.status(401).json({ error: "Giriş yapmanız gerekiyor" });
    return;
  }
  next();
}

// GET /api/gold/balance
router.get("/gold/balance", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const user = await getDbUser(su.dbUserId);
  res.json({ coins: user?.coins ?? 0, accountId: user?.accountId ?? "" });
});

// POST /api/gold/refresh (same as balance, re-fetches)
router.post("/gold/refresh", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const user = await getDbUser(su.dbUserId);
  res.json({ coins: user?.coins ?? 0, accountId: user?.accountId ?? "" });
});

// POST /api/gold/buy — records a pending Havale/EFT request
router.post("/gold/buy", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const amount = Number((req.body as Record<string, unknown>)["amount"] ?? 200);
  if (!amount || amount < 1) {
    res.status(400).json({ error: "Geçersiz miktar" });
    return;
  }
  await db.insert(goldTransactionsTable).values({
    userId: su.dbUserId,
    type: "buy_pending",
    amount,
    commission: 0,
    description: `Havale/EFT ile ${amount} altın satın alma talebi`,
  });
  res.json({ ok: true, message: `${amount} altın için ödeme talebiniz alındı. Havale/EFT onaylandıktan sonra altınınız eklenecektir.` });
});

// POST /api/gold/transfer — transfer coins with 3% commission
router.post("/gold/transfer", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const body = req.body as Record<string, unknown>;
  const recipientAccountId = String(body["recipientAccountId"] ?? "").trim();
  const rawAmount = Number(body["amount"] ?? 0);
  const commissionPayer = String(body["commissionPayer"] ?? "sender"); // 'sender' | 'recipient'

  if (!recipientAccountId) {
    res.status(400).json({ error: "Alıcı hesap numarası gerekli" });
    return;
  }
  if (!rawAmount || rawAmount < 1) {
    res.status(400).json({ error: "Geçersiz altın miktarı" });
    return;
  }

  const sender = await getDbUser(su.dbUserId);
  if (!sender) {
    res.status(404).json({ error: "Gönderici bulunamadı" });
    return;
  }
  if (sender.accountId === recipientAccountId) {
    res.status(400).json({ error: "Kendi hesabınıza transfer yapamazsınız" });
    return;
  }

  const recipient = await db.query.usersTable.findFirst({
    where: eq(usersTable.accountId, recipientAccountId),
  });
  if (!recipient) {
    res.status(404).json({ error: "Alıcı hesap bulunamadı" });
    return;
  }

  const commission = Math.ceil(rawAmount * 0.03);
  let senderDeduct = rawAmount;
  let recipientReceive = rawAmount;

  if (commissionPayer === "sender") {
    senderDeduct = rawAmount + commission;
  } else {
    recipientReceive = rawAmount - commission;
  }

  if (sender.coins < senderDeduct) {
    res.status(400).json({ error: `Yetersiz altın. Gerekli: ${senderDeduct}, Mevcut: ${sender.coins}` });
    return;
  }

  await db.update(usersTable)
    .set({ coins: sender.coins - senderDeduct })
    .where(eq(usersTable.id, sender.id));

  await db.update(usersTable)
    .set({ coins: recipient.coins + recipientReceive })
    .where(eq(usersTable.id, recipient.id));

  await db.insert(goldTransactionsTable).values({
    userId: sender.id,
    type: "transfer_sent",
    amount: rawAmount,
    commission,
    description: `${recipient.accountId} hesabına transfer`,
    counterpartAccountId: recipient.accountId,
  });

  await db.insert(goldTransactionsTable).values({
    userId: recipient.id,
    type: "transfer_received",
    amount: recipientReceive,
    commission: commissionPayer === "recipient" ? commission : 0,
    description: `${sender.accountId} hesabından transfer`,
    counterpartAccountId: sender.accountId,
  });

  res.json({ ok: true, sent: rawAmount, commission, received: recipientReceive });
});

// GET /api/gold/history?from=YYYY-MM-DD&to=YYYY-MM-DD&type=all|buy|transfer
router.get("/gold/history", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const query = req.query as Record<string, string>;

  const fromStr = query["from"];
  const toStr = query["to"];
  const typeFilter = query["type"] ?? "all";

  const conditions = [eq(goldTransactionsTable.userId, su.dbUserId)];

  if (fromStr) {
    conditions.push(gte(goldTransactionsTable.createdAt, new Date(fromStr)));
  }
  if (toStr) {
    const toDate = new Date(toStr);
    toDate.setHours(23, 59, 59, 999);
    conditions.push(lte(goldTransactionsTable.createdAt, toDate));
  }
  if (typeFilter === "buy") {
    conditions.push(eq(goldTransactionsTable.type, "buy_pending"));
  } else if (typeFilter === "transfer") {
    // we'll filter in JS since OR isn't trivial with the and() helper
  }

  const txns = await db.query.goldTransactionsTable.findMany({
    where: and(...conditions),
    orderBy: [desc(goldTransactionsTable.createdAt)],
  });

  const filtered =
    typeFilter === "transfer"
      ? txns.filter((t) => t.type === "transfer_sent" || t.type === "transfer_received")
      : txns;

  res.json({ transactions: filtered });
});

export default router;
