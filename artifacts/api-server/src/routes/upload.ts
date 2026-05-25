import { Router, type Request, type Response } from "express";
import multer from "multer";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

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
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB (videos)
  fileFilter: (_req, file, cb) => {
    const allowedImages = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    const allowedVideos = ["video/mp4", "video/webm", "video/quicktime"];
    if (allowedImages.includes(file.mimetype) || allowedVideos.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Sadece resim ve video dosyaları yüklenebilir"));
    }
  },
});

type SessionUser = { dbUserId: number; accountId: string };
function getSessionUser(req: Request): SessionUser | null {
  const p = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> } | undefined;
  const u = p?.user ?? (req as unknown as Record<string, unknown>)["user"];
  if (!u || !(u as Record<string, unknown>)["dbUserId"]) return null;
  return u as unknown as SessionUser;
}

// POST /api/upload — chat photo/video upload (VIP / admin / moderator only)
router.post("/upload", upload.single("image"), async (req: Request, res: Response) => {
  const su = getSessionUser(req);
  if (!su) {
    if (req.file) { try { fs.unlinkSync(req.file.path); } catch {} }
    res.status(401).json({ error: "Giriş gerekli" });
    return;
  }
  const me = await db.query.usersTable.findFirst({ where: eq(usersTable.id, su.dbUserId) });
  const activeVip = !!me && me.isVip === 1 && (!me.vipExpiresAt || me.vipExpiresAt.getTime() > Date.now());
  const isStaff = !!me && (me.role === "administrator" || me.role === "moderator");
  if (!activeVip && !isStaff) {
    if (req.file) { try { fs.unlinkSync(req.file.path); } catch {} }
    res.status(403).json({ error: "Bu özellik yalnızca VIP, moderatör ve yöneticiler içindir." });
    return;
  }
  if (!req.file) { res.status(400).json({ error: "Dosya yüklenemedi" }); return; }
  res.json({ url: `/api/files/${req.file.filename}`, mime: req.file.mimetype });
});

export { uploadsDir };
export default router;
