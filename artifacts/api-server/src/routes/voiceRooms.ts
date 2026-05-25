import { Router, type Request, type Response } from "express";
import { db, voiceRoomsTable, voiceRoomMembersTable, onlineUsersTable, usersTable } from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { broadcastMessage, sendToUsers } from "../lib/websocket";

const router = Router();

async function getUsernameFromSession(sessionId: string | undefined): Promise<string | null> {
  if (!sessionId) return null;
  try {
    const row = await db.query.onlineUsersTable.findFirst({
      where: (t, { eq }) => eq(t.id, sessionId),
    });
    return row?.username ?? null;
  } catch {
    return null;
  }
}

async function isVipUser(username: string): Promise<boolean> {
  const u = await db.query.usersTable.findFirst({
    where: (t, { eq }) => eq(t.username, username),
  });
  return !!u && u.isVip === 1;
}

// ── Seed preset rooms on first call ──────────────────────────────────────────
async function ensureSeeded() {
  const existing = await db.select({ id: voiceRoomsTable.id })
    .from(voiceRoomsTable)
    .where(eq(voiceRoomsTable.isCustom, 0));
  if (existing.length >= 26) return;

  const presets: Array<{ kind: string; isVip: number; slot: number; name: string; capacity: number }> = [];
  for (let i = 1; i <= 10; i++) presets.push({ kind: "voice", isVip: 0, slot: i, name: `Sesli Oda ${i}`, capacity: 10 });
  for (let i = 1; i <= 3; i++) presets.push({ kind: "voice", isVip: 1, slot: i, name: `VIP Sesli ${i}`, capacity: 8 });
  for (let i = 1; i <= 10; i++) presets.push({ kind: "video", isVip: 0, slot: i, name: `Görüntülü Oda ${i}`, capacity: 5 });
  for (let i = 1; i <= 3; i++) presets.push({ kind: "video", isVip: 1, slot: i, name: `VIP Görüntülü ${i}`, capacity: 5 });

  for (const p of presets) {
    const dup = await db.query.voiceRoomsTable.findFirst({
      where: (t, { eq, and }) => and(eq(t.isCustom, 0), eq(t.kind, p.kind), eq(t.isVip, p.isVip), eq(t.slotIndex, p.slot)),
    });
    if (dup) continue;
    await db.insert(voiceRoomsTable).values({
      kind: p.kind,
      isVip: p.isVip,
      isCustom: 0,
      slotIndex: p.slot,
      name: p.name,
      capacity: p.capacity,
    });
  }
}

let seedPromise: Promise<void> | null = null;
async function seedOnce() {
  if (!seedPromise) seedPromise = ensureSeeded().catch(() => { seedPromise = null; });
  return seedPromise;
}

// ── GET /api/turn-credentials ────────────────────────────────────────────────
router.get("/turn-credentials", (_req, res) => {
  const app = process.env["METERED_APP_NAME"];
  const username = process.env["METERED_TURN_USERNAME"];
  const credential = process.env["METERED_TURN_CREDENTIAL"];

  const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  if (app && username && credential) {
    iceServers.push({ urls: `stun:${app}.metered.live:80` });
    iceServers.push({ urls: `turn:${app}.metered.live:80`, username, credential });
    iceServers.push({ urls: `turn:${app}.metered.live:80?transport=tcp`, username, credential });
    iceServers.push({ urls: `turn:${app}.metered.live:443`, username, credential });
    iceServers.push({ urls: `turns:${app}.metered.live:443?transport=tcp`, username, credential });
  }

  res.json({ iceServers });
});

// ── GET /api/voice-rooms?kind=voice|video ────────────────────────────────────
router.get("/voice-rooms", async (req: Request, res: Response) => {
  await seedOnce();
  const kind = String(req.query["kind"] ?? "voice");
  if (kind !== "voice" && kind !== "video") {
    res.status(400).json({ error: "Geçersiz oda türü" });
    return;
  }

  const rooms = await db.select().from(voiceRoomsTable)
    .where(eq(voiceRoomsTable.kind, kind))
    .orderBy(asc(voiceRoomsTable.isCustom), asc(voiceRoomsTable.isVip), asc(voiceRoomsTable.slotIndex), asc(voiceRoomsTable.id));

  const members = await db.select().from(voiceRoomMembersTable);
  const byRoom = new Map<number, typeof members>();
  for (const m of members) {
    const arr = byRoom.get(m.roomId) ?? [];
    arr.push(m);
    byRoom.set(m.roomId, arr);
  }

  res.json({
    rooms: rooms.map((r) => ({
      id: r.id,
      kind: r.kind,
      isVip: r.isVip === 1,
      isCustom: r.isCustom === 1,
      slotIndex: r.slotIndex,
      name: r.name,
      capacity: r.capacity,
      hasPassword: !!r.passwordHash,
      createdBy: r.createdBy,
      members: (byRoom.get(r.id) ?? []).map((m) => ({
        username: m.username,
        micMuted: m.micMuted === 1,
        camMuted: m.camMuted === 1,
        joinedAt: m.joinedAt.toISOString(),
      })),
    })),
  });
});

// ── POST /api/voice-rooms — create custom ────────────────────────────────────
router.post("/voice-rooms", async (req: Request, res: Response) => {
  const { sessionId, name, kind, capacity, password, isVip } = req.body as {
    sessionId?: string; name?: string; kind?: string; capacity?: number; password?: string; isVip?: boolean;
  };

  const username = await getUsernameFromSession(sessionId);
  if (!username) { res.status(401).json({ error: "Giriş yapmalısınız" }); return; }

  const trimmedName = (name ?? "").trim().slice(0, 40);
  if (trimmedName.length < 2) { res.status(400).json({ error: "Oda adı en az 2 karakter" }); return; }
  if (kind !== "voice" && kind !== "video") { res.status(400).json({ error: "Geçersiz tür" }); return; }
  const cap = Number(capacity);
  if (!Number.isFinite(cap) || cap < 2 || cap > 5) { res.status(400).json({ error: "Kapasite 2-5 arası olmalı" }); return; }

  const wantsVip = !!isVip;
  if (wantsVip) {
    const vip = await isVipUser(username);
    if (!vip) { res.status(403).json({ error: "Sadece VIP kullanıcılar VIP odası açabilir" }); return; }
  }

  let passwordHash: string | null = null;
  if (password && password.trim().length > 0) {
    if (password.length > 32) { res.status(400).json({ error: "Şifre çok uzun" }); return; }
    passwordHash = await bcrypt.hash(password, 8);
  }

  const [inserted] = await db.insert(voiceRoomsTable).values({
    kind,
    isVip: wantsVip ? 1 : 0,
    isCustom: 1,
    slotIndex: 0,
    name: trimmedName,
    capacity: cap,
    passwordHash,
    createdBy: username,
  }).returning();

  broadcastMessage({ type: "voice-rooms-changed" });
  res.json({ ok: true, roomId: inserted!.id });
});

// ── POST /api/voice-rooms/:id/join ───────────────────────────────────────────
router.post("/voice-rooms/:id/join", async (req: Request, res: Response) => {
  const roomId = Number(req.params["id"]);
  if (!Number.isFinite(roomId)) { res.status(400).json({ error: "Geçersiz oda" }); return; }

  const { sessionId, password } = req.body as { sessionId?: string; password?: string };
  const username = await getUsernameFromSession(sessionId);
  if (!username) { res.status(401).json({ error: "Giriş yapmalısınız" }); return; }

  const room = await db.query.voiceRoomsTable.findFirst({ where: (t, { eq }) => eq(t.id, roomId) });
  if (!room) { res.status(404).json({ error: "Oda bulunamadı" }); return; }

  if (room.isVip === 1) {
    const vip = await isVipUser(username);
    if (!vip) { res.status(403).json({ error: "Bu oda sadece VIP kullanıcılar içindir" }); return; }
  }

  if (room.passwordHash) {
    if (!password) { res.status(401).json({ error: "Şifre gerekli", needsPassword: true }); return; }
    const ok = await bcrypt.compare(password, room.passwordHash);
    if (!ok) { res.status(401).json({ error: "Yanlış şifre" }); return; }
  }

  // Already in this room?
  const existing = await db.query.voiceRoomMembersTable.findFirst({
    where: (t, { eq, and }) => and(eq(t.roomId, roomId), eq(t.username, username)),
  });

  if (!existing) {
    // Check capacity
    const current = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.roomId, roomId));
    if (current.length >= room.capacity) { res.status(409).json({ error: "Oda dolu" }); return; }

    // Find any prior rooms the user was in, so we can notify those rooms after removal
    const priorRows = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.username, username));
    if (priorRows.length > 0) {
      await db.delete(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.username, username));
      for (const pr of priorRows) {
        const remainingOld = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.roomId, pr.roomId));
        if (remainingOld.length > 0) {
          sendToUsers(remainingOld.map((m) => m.username), { type: "room-member-left", roomId: pr.roomId, username });
        } else {
          // Auto-delete empty custom room
          const oldRoom = await db.query.voiceRoomsTable.findFirst({ where: (t, { eq }) => eq(t.id, pr.roomId) });
          if (oldRoom && oldRoom.isCustom === 1) {
            await db.delete(voiceRoomsTable).where(eq(voiceRoomsTable.id, pr.roomId));
          }
        }
      }
    }

    await db.insert(voiceRoomMembersTable).values({ roomId, username });
  }

  // Get current member list for response
  const members = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.roomId, roomId));

  // Notify other room members of new arrival
  const otherUsers = members.filter((m) => m.username !== username).map((m) => m.username);
  if (otherUsers.length > 0) {
    sendToUsers(otherUsers, { type: "room-member-joined", roomId, username });
  }
  broadcastMessage({ type: "voice-rooms-changed" });

  res.json({
    ok: true,
    room: {
      id: room.id,
      kind: room.kind,
      isVip: room.isVip === 1,
      isCustom: room.isCustom === 1,
      name: room.name,
      capacity: room.capacity,
      createdBy: room.createdBy,
    },
    members: members.map((m) => ({
      username: m.username,
      micMuted: m.micMuted === 1,
      camMuted: m.camMuted === 1,
    })),
  });
});

// ── POST /api/voice-rooms/:id/leave ──────────────────────────────────────────
router.post("/voice-rooms/:id/leave", async (req: Request, res: Response) => {
  const roomId = Number(req.params["id"]);
  const { sessionId } = req.body as { sessionId?: string };
  const username = await getUsernameFromSession(sessionId);
  if (!username) { res.status(401).json({ error: "Yetki yok" }); return; }

  await db.delete(voiceRoomMembersTable).where(
    and(eq(voiceRoomMembersTable.roomId, roomId), eq(voiceRoomMembersTable.username, username))
  );

  // Notify remaining members
  const remaining = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.roomId, roomId));
  if (remaining.length > 0) {
    sendToUsers(remaining.map((m) => m.username), { type: "room-member-left", roomId, username });
  }

  // Auto-delete empty custom rooms by creator
  if (remaining.length === 0) {
    const room = await db.query.voiceRoomsTable.findFirst({ where: (t, { eq }) => eq(t.id, roomId) });
    if (room && room.isCustom === 1) {
      await db.delete(voiceRoomsTable).where(eq(voiceRoomsTable.id, roomId));
    }
  }

  broadcastMessage({ type: "voice-rooms-changed" });
  res.json({ ok: true });
});

// ── DELETE /api/voice-rooms/:id — creator only, must be empty ────────────────
router.delete("/voice-rooms/:id", async (req: Request, res: Response) => {
  const roomId = Number(req.params["id"]);
  const sessionId = String(req.query["sessionId"] ?? "");
  const username = await getUsernameFromSession(sessionId);
  if (!username) { res.status(401).json({ error: "Yetki yok" }); return; }

  const room = await db.query.voiceRoomsTable.findFirst({ where: (t, { eq }) => eq(t.id, roomId) });
  if (!room) { res.status(404).json({ error: "Oda yok" }); return; }
  if (room.isCustom !== 1) { res.status(403).json({ error: "Önceden tanımlı oda silinemez" }); return; }
  if (room.createdBy !== username) { res.status(403).json({ error: "Sadece oda kurucusu silebilir" }); return; }

  const members = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.roomId, roomId));
  if (members.length > 0) { res.status(409).json({ error: "Oda boş olmalı" }); return; }

  await db.delete(voiceRoomsTable).where(eq(voiceRoomsTable.id, roomId));
  broadcastMessage({ type: "voice-rooms-changed" });
  res.json({ ok: true });
});

export default router;
