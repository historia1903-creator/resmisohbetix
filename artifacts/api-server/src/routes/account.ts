import { Router, type Request, type Response } from "express";
import { db, usersTable, loginEventsTable, emailChangeTokensTable } from "@workspace/db";
import { eq, desc, and, gte } from "drizzle-orm";
import { randomBytes } from "crypto";
import { sendEmailChangeActivation } from "../lib/email";

const router = Router();

// ── Session helper ──────────────────────────────────────────────
type SessionUser = { dbUserId: number; accountId: string; googleId?: string };

function getSessionUser(req: Request): SessionUser | null {
  const p = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> }
    | undefined;
  const u = p?.user ?? (req as unknown as Record<string, unknown>)["user"];
  if (!u || !(u as Record<string, unknown>)["dbUserId"]) return null;
  return u as unknown as SessionUser;
}

function requireAuth(req: Request, res: Response, next: () => void) {
  if (!getSessionUser(req)) { res.status(401).json({ error: "Giriş yapmanız gerekiyor" }); return; }
  next();
}

function getClientIp(req: Request): string {
  const xff = req.headers["x-forwarded-for"];
  if (xff) return (Array.isArray(xff) ? xff[0] : xff.split(",")[0]!).trim();
  return req.socket.remoteAddress ?? "unknown";
}

// ── CAPTCHA ─────────────────────────────────────────────────────
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateCaptchaCode(): string {
  let code = "";
  for (let i = 0; i < 5; i++) code += CHARS[Math.floor(Math.random() * CHARS.length)];
  return code;
}

function makeCaptchaSvg(code: string): string {
  const w = 160, h = 60;
  const colors = ["#333", "#555", "#1a73e8", "#c62828", "#2e7d32"];
  let lines = "";
  for (let i = 0; i < 6; i++) {
    const x1 = Math.random() * w, y1 = Math.random() * h;
    const x2 = Math.random() * w, y2 = Math.random() * h;
    const col = colors[Math.floor(Math.random() * colors.length)]!;
    lines += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="1.5" opacity="0.4"/>`;
  }
  let chars = "";
  for (let i = 0; i < code.length; i++) {
    const x = 14 + i * 28;
    const y = 36 + (Math.random() * 8 - 4);
    const rot = Math.random() * 20 - 10;
    const col = colors[Math.floor(Math.random() * colors.length)]!;
    chars += `<text x="${x}" y="${y}" font-family="monospace" font-size="26" font-weight="bold" fill="${col}" transform="rotate(${rot.toFixed(1)},${x},${y})">${code[i]}</text>`;
  }
  let dots = "";
  for (let i = 0; i < 20; i++) {
    dots += `<circle cx="${(Math.random()*w).toFixed(1)}" cy="${(Math.random()*h).toFixed(1)}" r="${(Math.random()*2+0.5).toFixed(1)}" fill="#999" opacity="0.5"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="background:#f8f8f8;border-radius:4px">${lines}${dots}${chars}</svg>`;
}

// GET /api/account/captcha
router.get("/account/captcha", (req: Request, res: Response) => {
  const code = generateCaptchaCode();
  (req.session as unknown as Record<string, unknown>)["captchaCode"] = code;
  const svg = makeCaptchaSvg(code);
  res.setHeader("Content-Type", "image/svg+xml");
  res.setHeader("Cache-Control", "no-store");
  res.send(svg);
});

// POST /api/account/change-email
router.post("/account/change-email", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const body = req.body as Record<string, unknown>;
  const newEmail = String(body["newEmail"] ?? "").trim().toLowerCase();
  const captchaInput = String(body["captcha"] ?? "").trim().toUpperCase();
  const sessionCode = String(
    (req.session as unknown as Record<string, unknown>)["captchaCode"] ?? ""
  ).toUpperCase();

  if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    res.status(400).json({ error: "Geçerli bir e-posta adresi giriniz." });
    return;
  }
  if (!captchaInput || captchaInput !== sessionCode) {
    res.status(400).json({ error: "Resimdeki kod yanlış. Lütfen tekrar deneyin." });
    return;
  }

  // Invalidate old tokens for this user
  const existing = await db.query.emailChangeTokensTable.findMany({
    where: eq(emailChangeTokensTable.userId, su.dbUserId),
  });
  for (const t of existing) {
    if (!t.usedAt) {
      await db.update(emailChangeTokensTable)
        .set({ usedAt: new Date() })
        .where(eq(emailChangeTokensTable.id, t.id));
    }
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await db.insert(emailChangeTokensTable).values({
    userId: su.dbUserId,
    newEmail,
    token,
    expiresAt,
  });

  // Build activation URL
  const domain =
    process.env["REPLIT_DOMAINS"]?.split(",")[0]?.trim() ||
    req.get("x-forwarded-host") ||
    req.get("host") ||
    "localhost";
  const proto = domain.includes("localhost") ? "http" : "https";
  const activationUrl = `${proto}://${domain}/api/account/activate-email/${token}`;

  // Clear captcha
  delete (req.session as unknown as Record<string, unknown>)["captchaCode"];

  const sent = await sendEmailChangeActivation(newEmail, activationUrl);

  if (sent) {
    res.json({ ok: true, message: `Aktivasyon linki ${newEmail} adresine gönderildi.` });
  } else {
    res.json({
      ok: true,
      message: `Aktivasyon linki oluşturuldu (e-posta servisi aktif değil). Geliştirici modu: ${activationUrl}`,
      devUrl: activationUrl,
    });
  }
});

// GET /api/account/activate-email/:token
router.get("/account/activate-email/:token", async (req: Request, res: Response) => {
  const { token } = req.params as { token: string };
  const record = await db.query.emailChangeTokensTable.findFirst({
    where: eq(emailChangeTokensTable.token, token),
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    res.redirect("/?email_activation=expired");
    return;
  }

  await db.update(usersTable)
    .set({ email: record.newEmail })
    .where(eq(usersTable.id, record.userId));

  await db.update(emailChangeTokensTable)
    .set({ usedAt: new Date() })
    .where(eq(emailChangeTokensTable.id, record.id));

  res.redirect("/?email_activation=success");
});

// GET /api/account/history — last 30 days of login events
router.get("/account/history", requireAuth, async (req: Request, res: Response) => {
  const su = getSessionUser(req)!;
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const events = await db.query.loginEventsTable.findMany({
    where: and(
      eq(loginEventsTable.userId, su.dbUserId),
      gte(loginEventsTable.createdAt, since)
    ),
    orderBy: [desc(loginEventsTable.createdAt)],
    limit: 100,
  });
  res.json({ events });
});

export default router;
