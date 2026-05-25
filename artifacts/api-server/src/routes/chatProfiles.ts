import { Router, type Request, type Response } from "express";
import { db, chatProfilesTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

type SessionUser = { dbUserId: number; accountId: string; email?: string; displayName?: string };

function getSessionUser(req: Request): SessionUser | null {
  const p = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> }
    | undefined;
  const u = p?.user ?? (req as unknown as Record<string, unknown>)["user"];
  if (!u || !(u as Record<string, unknown>)["dbUserId"]) return null;
  return u as unknown as SessionUser;
}

router.get("/chat-profiles", async (req: Request, res: Response) => {
  const su = getSessionUser(req);
  if (!su) { res.status(401).json({ error: "Giriş yapmanız gerekiyor" }); return; }
  const profiles = await db
    .select()
    .from(chatProfilesTable)
    .where(eq(chatProfilesTable.accountId, su.accountId));
  res.json(profiles);
});

router.post("/chat-profiles", async (req: Request, res: Response) => {
  const su = getSessionUser(req);
  if (!su) { res.status(401).json({ error: "Giriş yapmanız gerekiyor" }); return; }

  const body = req.body as { nickname?: unknown };
  const nickname = typeof body.nickname === "string" ? body.nickname.trim() : "";
  if (!nickname) { res.status(400).json({ error: "Geçerli bir kullanıcı adı girin." }); return; }
  if (nickname.length < 2 || nickname.length > 20) {
    res.status(400).json({ error: "Kullanıcı adı 2-20 karakter arasında olmalı." }); return;
  }

  const existing = await db
    .select()
    .from(chatProfilesTable)
    .where(eq(chatProfilesTable.accountId, su.accountId));

  // VIP kullanıcılar 10, normal kullanıcılar 1 profil oluşturabilir
  const me = await db.query.usersTable.findFirst({ where: eq(usersTable.accountId, su.accountId) });
  const isActiveVip = !!me && me.isVip === 1 && (!me.vipExpiresAt || me.vipExpiresAt.getTime() > Date.now());
  const maxProfiles = isActiveVip ? 10 : 1;
  if (existing.length >= maxProfiles) {
    res.status(400).json({
      error: isActiveVip
        ? "En fazla 10 profil oluşturabilirsiniz."
        : "Normal üyeler en fazla 1 profil oluşturabilir. Daha fazla profil için VIP olun.",
    });
    return;
  }

  try {
    const [profile] = await db
      .insert(chatProfilesTable)
      .values({ accountId: su.accountId, nickname })
      .returning();
    res.json(profile);
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "23505") {
      res.status(400).json({ error: "Bu kullanıcı adı zaten kullanılıyor." });
    } else {
      throw e;
    }
  }
});

router.delete("/chat-profiles/:id", async (req: Request, res: Response) => {
  const su = getSessionUser(req);
  if (!su) { res.status(401).json({ error: "Giriş yapmanız gerekiyor" }); return; }

  const { id: idStr } = req.params as { id: string };
  const id = parseInt(idStr ?? "", 10);
  if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

  const profile = await db.query.chatProfilesTable.findFirst({
    where: and(eq(chatProfilesTable.id, id), eq(chatProfilesTable.accountId, su.accountId)),
  });
  if (!profile) { res.status(404).json({ error: "Profil bulunamadı" }); return; }

  await db.delete(chatProfilesTable).where(eq(chatProfilesTable.id, id));
  res.json({ ok: true });
});

export default router;
