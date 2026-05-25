import { Router, type Request, type Response } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, isNull } from "drizzle-orm";
import { broadcastMessage } from "../lib/websocket";
import { randomBytes } from "crypto";
import multer from "multer";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import { sendDeletionEmail, sendRestoredEmail } from "../lib/email";

const router = Router();

// ── Storage ─────────────────────────────────────────────────────
const uploadsDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    cb(null, `${uuidv4()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error("Sadece resim yüklenebilir"));
  },
});

// ── Auth helper ──────────────────────────────────────────────────
type SessionUser = { dbUserId: number; accountId: string; email?: string; displayName?: string };

function getSessionUser(req: Request): SessionUser | null {
  const p = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> }
    | undefined;
  const u = p?.user ?? (req as unknown as Record<string, unknown>)["user"];
  if (!u || !(u as Record<string, unknown>)["dbUserId"]) return null;
  return u as unknown as SessionUser;
}

function requireAuth(req: Request, res: Response, next: () => void) {
  if (!getSessionUser(req)) {
    res.status(401).json({ error: "Giriş yapmanız gerekiyor" });
    return;
  }
  next();
}

function getBaseUrl(req: Request): string {
  const domain =
    process.env["REPLIT_DOMAINS"]?.split(",")[0]?.trim() ||
    req.get("x-forwarded-host") ||
    req.get("host") ||
    "localhost";
  const proto = domain.includes("localhost") ? "http" : "https";
  return `${proto}://${domain}`;
}

// ── GET /api/profile/me ──────────────────────────────────────────
router.get("/profile/me", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, su.dbUserId) });
  if (!user) { res.status(404).json({ error: "Kullanıcı bulunamadı" }); return; }
  const activeVip = user.isVip === 1 && (!user.vipExpiresAt || user.vipExpiresAt.getTime() > Date.now());
  if (user.isVip === 1 && !activeVip) {
    await db.update(usersTable).set({ isVip: 0 }).where(eq(usersTable.id, user.id));
  }
  res.json({
    id: user.id,
    username: user.username,
    googleDisplayName: user.googleDisplayName ?? user.username,
    email: user.email,
    accountId: user.accountId,
    coins: user.coins,
    gender: user.gender,
    birthDay: user.birthDay,
    birthMonth: user.birthMonth,
    birthYear: user.birthYear,
    country: user.country,
    maritalStatus: user.maritalStatus,
    about: user.about,
    nickColor: user.nickColor,
    textColor: user.textColor,
    boldNick: user.boldNick === 1,
    boldText: user.boldText === 1,
    isVip: activeVip,
    vipExpiresAt: user.vipExpiresAt?.toISOString() ?? null,
    photoUrl: user.photoUrl,
    lastUsernameChange: user.lastUsernameChange?.toISOString() ?? null,
  });
});

// ── GET /api/profile/visuals — nick colors for all active users ──
router.get("/profile/visuals", async (_req: Request, res: Response) => {
  const users = await db.query.usersTable.findMany({ where: isNull(usersTable.deletedAt) });
  const map: Record<string, { nickColor: string; textColor: string; boldNick: boolean; boldText: boolean; isVip: boolean; photoUrl?: string | null; role?: string }> = {};
  const now = Date.now();
  const expiredIds: number[] = [];
  for (const u of users) {
    const vipExpired = u.isVip === 1 && u.vipExpiresAt && u.vipExpiresAt.getTime() < now;
    if (vipExpired) expiredIds.push(u.id);
    const activeVip = u.isVip === 1 && !vipExpired;
    map[u.username] = {
      nickColor: u.nickColor ?? "333333",
      textColor: u.textColor ?? "333333",
      boldNick: u.boldNick === 1 && activeVip,
      boldText: u.boldText === 1 && activeVip,
      isVip: activeVip,
      photoUrl: u.photoUrl,
      role: u.role ?? "user",
    };
  }
  // Lazy auto-expire VIPs whose subscription elapsed
  if (expiredIds.length > 0) {
    void (async () => {
      for (const id of expiredIds) {
        await db.update(usersTable).set({ isVip: 0 }).where(eq(usersTable.id, id));
      }
    })();
  }
  res.json(map);
});

// ── GET /api/profile/username/:username — lookup by chat nickname ─
router.get("/profile/username/:username", async (req: Request, res: Response) => {
  const { username } = req.params as { username: string };
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.username, username) });
  if (!user || user.deletedAt) { res.status(404).json({ error: "Profil bulunamadı" }); return; }
  res.json({
    id: user.id,
    username: user.username,
    googleDisplayName: user.googleDisplayName ?? user.username,
    email: "",
    accountId: user.accountId,
    coins: user.coins,
    gender: user.gender,
    birthDay: user.birthDay,
    birthMonth: user.birthMonth,
    birthYear: user.birthYear,
    country: user.country,
    maritalStatus: user.maritalStatus,
    about: user.about,
    nickColor: user.nickColor,
    textColor: user.textColor,
    boldNick: user.boldNick === 1 && user.isVip === 1 && (!user.vipExpiresAt || user.vipExpiresAt.getTime() > Date.now()),
    boldText: user.boldText === 1 && user.isVip === 1 && (!user.vipExpiresAt || user.vipExpiresAt.getTime() > Date.now()),
    isVip: user.isVip === 1 && (!user.vipExpiresAt || user.vipExpiresAt.getTime() > Date.now()),
    photoUrl: user.photoUrl,
    lastUsernameChange: user.lastUsernameChange?.toISOString() ?? null,
  });
});

// ── GET /api/profile/:accountId — public profile ─────────────────
router.get("/profile/:accountId", async (req: Request, res: Response) => {
  const { accountId } = req.params as { accountId: string };
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.accountId, accountId) });
  if (!user || user.deletedAt) { res.status(404).json({ error: "Profil bulunamadı" }); return; }
  const activeVip = user.isVip === 1 && (!user.vipExpiresAt || user.vipExpiresAt.getTime() > Date.now());
  res.json({
    username: user.username,
    accountId: user.accountId,
    about: user.about,
    photoUrl: user.photoUrl,
    nickColor: user.nickColor,
    boldNick: user.boldNick === 1 && activeVip,
    isVip: activeVip,
    gender: user.gender,
    country: user.country,
  });
});

// ── PUT /api/profile — save profile ──────────────────────────────
router.put("/profile", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, su.dbUserId) });
  if (!user) { res.status(404).json({ error: "Kullanıcı bulunamadı" }); return; }

  const body = req.body as Record<string, unknown>;
  const update: Partial<typeof usersTable.$inferInsert> = {};

  // Username change — once per week
  const newUsername = String(body["username"] ?? "").trim();
  if (newUsername && newUsername !== user.username) {
    const lastChange = user.lastUsernameChange;
    const oneWeek = 7 * 24 * 60 * 60 * 1000;
    if (lastChange && Date.now() - lastChange.getTime() < oneWeek) {
      const daysLeft = Math.ceil((oneWeek - (Date.now() - lastChange.getTime())) / 86400000);
      res.status(400).json({ error: `Kullanıcı adını ${daysLeft} gün sonra değiştirebilirsiniz.` });
      return;
    }
    // Check if username is taken by another user
    const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.username, newUsername) });
    if (existing && existing.id !== user.id) {
      res.status(400).json({ error: "Bu kullanıcı adı zaten alınmış." });
      return;
    }
    update.username = newUsername;
    update.lastUsernameChange = new Date();
  }

  if (body["gender"] !== undefined) update.gender = String(body["gender"]) || null as unknown as string;
  if (body["birthDay"] !== undefined) update.birthDay = body["birthDay"] ? Number(body["birthDay"]) : null as unknown as number;
  if (body["birthMonth"] !== undefined) update.birthMonth = body["birthMonth"] ? Number(body["birthMonth"]) : null as unknown as number;
  if (body["birthYear"] !== undefined) update.birthYear = body["birthYear"] ? Number(body["birthYear"]) : null as unknown as number;
  if (body["country"] !== undefined) update.country = String(body["country"]) || null as unknown as string;
  if (body["maritalStatus"] !== undefined) update.maritalStatus = String(body["maritalStatus"]) || null as unknown as string;
  if (body["about"] !== undefined) update.about = String(body["about"]);
  if (body["nickColor"] !== undefined) update.nickColor = String(body["nickColor"]).replace(/^#/, "").slice(0, 6) || "333333";
  if (body["textColor"] !== undefined) update.textColor = String(body["textColor"]).replace(/^#/, "").slice(0, 6) || "333333";
  if (body["boldNick"] !== undefined) update.boldNick = body["boldNick"] ? 1 : 0;
  if (body["boldText"] !== undefined) update.boldText = body["boldText"] ? 1 : 0;

  await db.update(usersTable).set(update).where(eq(usersTable.id, user.id));
  const updatedUsername = update.username ?? user.username;
  broadcastMessage({ type: "profile_updated", data: { username: updatedUsername } });
  res.json({ ok: true });
});

// ── POST /api/profile/photo — upload profile photo (GIF: VIP only) ───────────
router.post("/profile/photo", requireAuth, upload.single("photo"), async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  if (!req.file) { res.status(400).json({ error: "Dosya yüklenemedi" }); return; }

  // VIP gate for animated GIF profile photos
  if (req.file.mimetype === "image/gif") {
    const me = await db.query.usersTable.findFirst({ where: eq(usersTable.id, su.dbUserId) });
    const activeVip = !!me && me.isVip === 1 && (!me.vipExpiresAt || me.vipExpiresAt.getTime() > Date.now());
    if (!activeVip) {
      // remove the just-uploaded file
      try { fs.unlinkSync(req.file.path); } catch {}
      res.status(403).json({ error: "Hareketli GIF profil fotoğrafı yalnızca VIP üyeler içindir." });
      return;
    }
  }

  const photoUrl = `/api/files/${req.file.filename}`;
  await db.update(usersTable).set({ photoUrl }).where(eq(usersTable.id, su.dbUserId));
  res.json({ photoUrl });
});

// ── POST /api/profile/delete — soft delete account ───────────────
router.post("/profile/delete", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, su.dbUserId) });
  if (!user) { res.status(404).json({ error: "Kullanıcı bulunamadı" }); return; }

  const recoveryToken = randomBytes(32).toString("hex");
  await db.update(usersTable)
    .set({ deletedAt: new Date(), recoveryToken })
    .where(eq(usersTable.id, user.id));

  const baseUrl = getBaseUrl(req);
  const recoveryUrl = `${baseUrl}/api/profile/recover/${recoveryToken}`;

  // Logout
  req.logout(() => { req.session.destroy(() => {}); });

  // Send deletion email
  if (user.email) {
    await sendDeletionEmail(user.email, user.username, recoveryUrl);
  }

  res.json({ ok: true, message: "Hesabınız silindi." });
});

// ── GET /api/profile/recover/:token — restore account ────────────
router.get("/profile/recover/:token", async (req: Request, res: Response) => {
  const { token } = req.params as { token: string };
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.recoveryToken, token) });
  if (!user || !user.deletedAt) {
    res.redirect("/?recovered=invalid");
    return;
  }
  await db.update(usersTable)
    .set({ deletedAt: null, recoveryToken: null })
    .where(eq(usersTable.id, user.id));

  if (user.email) {
    await sendRestoredEmail(user.email, user.username);
  }

  res.redirect("/?recovered=1&nick=" + encodeURIComponent(user.username));
});

export default router;
