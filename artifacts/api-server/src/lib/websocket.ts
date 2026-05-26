import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage } from "http";
import { Server } from "http";
import { db, onlineUsersTable, usersTable, voiceRoomMembersTable, voiceRoomsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

let wss: WebSocketServer | null = null;
const clients = new Set<WebSocket>();

// Map: username -> set of WebSocket connections (a user can have multiple tabs)
const userClients = new Map<string, Set<WebSocket>>();

// Per-socket metadata
interface SocketMeta { username: string | null; }
const meta = new WeakMap<WebSocket, SocketMeta>();

// ── Cinema room state (ephemeral, in-memory) ─────────────────────
interface CinemaVideoState {
  videoId: string;
  title: string;
  isPlaying: boolean;
  startedAt: number;      // Date.now() when play was last pressed
  offsetAtStart: number;  // seconds position when play was pressed (or current pause position)
}
const cinemaMembers = new Set<string>();
const cinemaSeats = new Map<number, string>(); // seatNum (1-30) -> username
let cinemaVideo: CinemaVideoState | null = null;
const cinemaHands = new Set<string>();
const cinemaGranted = new Set<string>();

function getVideoCurrentTime(): number {
  if (!cinemaVideo) return 0;
  if (!cinemaVideo.isPlaying) return cinemaVideo.offsetAtStart;
  return cinemaVideo.offsetAtStart + (Date.now() - cinemaVideo.startedAt) / 1000;
}

function broadcastCinema(payload: object) {
  const data = JSON.stringify(payload);
  for (const uname of cinemaMembers) {
    const set = userClients.get(uname);
    if (!set) continue;
    for (const c of set) if (c.readyState === WebSocket.OPEN) c.send(data);
  }
}
function getCinemaState() {
  return {
    members: Array.from(cinemaMembers),
    seats: Object.fromEntries(cinemaSeats) as Record<string, string>,
    video: cinemaVideo ? { videoId: cinemaVideo.videoId, title: cinemaVideo.title } : null,
    videoPlayback: cinemaVideo
      ? { isPlaying: cinemaVideo.isPlaying, currentTime: getVideoCurrentTime() }
      : null,
    hands: Array.from(cinemaHands),
    granted: Array.from(cinemaGranted),
  };
}
async function getUserRole(username: string): Promise<string> {
  try {
    const user = await db.query.usersTable.findFirst({ where: eq(usersTable.username, username) });
    return user?.role ?? "user";
  } catch { return "user"; }
}
function removeCinemaMember(username: string) {
  cinemaMembers.delete(username);
  for (const [n, u] of cinemaSeats) if (u === username) cinemaSeats.delete(n);
  cinemaHands.delete(username);
  cinemaGranted.delete(username);
}

async function sendCurrentUsers(ws: WebSocket) {
  try {
    const rows = await db
      .select({
        id: onlineUsersTable.id,
        username: onlineUsersTable.username,
        joinedAt: onlineUsersTable.joinedAt,
        status: onlineUsersTable.status,
        role: usersTable.role,
      })
      .from(onlineUsersTable)
      .leftJoin(usersTable, eq(onlineUsersTable.username, usersTable.username));

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: "users",
        data: rows.map((r) => ({
          id: r.id,
          username: r.username,
          joinedAt: r.joinedAt.toISOString(),
          status: r.status ?? "online",
          role: r.role ?? "user",
        })),
      }));
    }
  } catch {
    // ignore
  }
}

function attachUsername(ws: WebSocket, username: string) {
  const m = meta.get(ws) ?? { username: null };
  if (m.username && m.username !== username) {
    const set = userClients.get(m.username);
    if (set) { set.delete(ws); if (set.size === 0) userClients.delete(m.username); }
  }
  m.username = username;
  meta.set(ws, m);
  const set = userClients.get(username) ?? new Set<WebSocket>();
  set.add(ws);
  userClients.set(username, set);
}

function detachSocket(ws: WebSocket) {
  const m = meta.get(ws);
  if (m?.username) {
    const set = userClients.get(m.username);
    if (set) { set.delete(ws); if (set.size === 0) userClients.delete(m.username); }
  }
}

async function resolveUsername(sessionId: string | undefined): Promise<string | null> {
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

// AuthZ helper — is `username` currently a member of `roomId`?
async function isRoomMember(username: string, roomId: number): Promise<boolean> {
  const row = await db.query.voiceRoomMembersTable.findFirst({
    where: (t, { eq, and }) => and(eq(t.username, username), eq(t.roomId, roomId)),
  });
  return !!row;
}

// On disconnect, remove user from all rooms and notify; auto-delete empty custom rooms
async function cleanupUserRooms(username: string): Promise<void> {
  try {
    const myRows = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.username, username));
    if (myRows.length === 0) return;

    await db.delete(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.username, username));

    for (const r of myRows) {
      const remaining = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.roomId, r.roomId));
      if (remaining.length > 0) {
        const payload = JSON.stringify({ type: "room-member-left", roomId: r.roomId, username });
        for (const m2 of remaining) {
          const set = userClients.get(m2.username);
          if (!set) continue;
          for (const c of set) if (c.readyState === WebSocket.OPEN) c.send(payload);
        }
      } else {
        // Auto-delete empty custom room
        const room = await db.query.voiceRoomsTable.findFirst({ where: (t, { eq }) => eq(t.id, r.roomId) });
        if (room && room.isCustom === 1) {
          await db.delete(voiceRoomsTable).where(eq(voiceRoomsTable.id, r.roomId));
        }
      }
    }
    // Tell all clients to refresh room list
    const changedPayload = JSON.stringify({ type: "voice-rooms-changed" });
    for (const c of clients) if (c.readyState === WebSocket.OPEN) c.send(changedPayload);
  } catch {
    // ignore
  }
}

export function initWebSocket(server: Server) {
  wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket, _req: IncomingMessage) => {
    clients.add(ws);
    meta.set(ws, { username: null });

    void sendCurrentUsers(ws);

    ws.on("message", (raw: Buffer | ArrayBuffer | string) => {
      let msg: Record<string, unknown>;
      try {
        const text = typeof raw === "string" ? raw : raw.toString();
        msg = JSON.parse(text) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg["type"];

      if (type === "identify") {
        void (async () => {
          const sid = msg["sessionId"];
          if (typeof sid === "string") {
            const u = await resolveUsername(sid);
            if (u) {
              attachUsername(ws, u);
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: "identified", username: u }));
              }
            }
          }
        })();
        return;
      }

      // Cinema events (require identification)
      const _m = meta.get(ws);
      if (!_m?.username) return;
      const fromUser = _m.username;

      if (type === "cinema_join") {
        const wasAlreadyMember = cinemaMembers.has(fromUser);
        cinemaMembers.add(fromUser);
        // Auto-assign next free seat (1→30) if the user has no seat yet
        const alreadySeated = [...cinemaSeats.values()].includes(fromUser);
        if (!alreadySeated) {
          for (let n = 1; n <= 30; n++) {
            if (!cinemaSeats.has(n)) { cinemaSeats.set(n, fromUser); break; }
          }
        }
        // Always send full state to the joining user (idempotent — also covers re-joins after reconnect)
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "cinema_state", ...getCinemaState() }));
        }
        // Only broadcast "join" event when it's a genuinely new member (avoid chat spam on re-join)
        if (!wasAlreadyMember) {
          broadcastCinema({ type: "cinema_event", event: "join", username: fromUser, state: getCinemaState() });
        } else {
          // Still notify all others about updated state (seat / hand changes may have accumulated)
          broadcastCinema({ type: "cinema_event", event: "sync", username: fromUser, state: getCinemaState() });
        }
        return;
      }
      if (type === "cinema_leave") {
        removeCinemaMember(fromUser);
        broadcastCinema({ type: "cinema_event", event: "leave", username: fromUser, state: getCinemaState() });
        return;
      }
      if (type === "cinema_chat") {
        const text = String(msg["text"] ?? "").slice(0, 800).trim();
        if (!text || !cinemaMembers.has(fromUser)) return;
        broadcastCinema({ type: "cinema_chat", username: fromUser, text, ts: Date.now() });
        return;
      }
      if (type === "cinema_video") {
        void (async () => {
          const role = await getUserRole(fromUser);
          if (role !== "administrator" && role !== "moderator") return;
          const videoId = String(msg["videoId"] ?? "").trim();
          const title   = String(msg["title"]   ?? "").trim();
          cinemaVideo = videoId
            ? { videoId, title, isPlaying: false, startedAt: 0, offsetAtStart: 0 }
            : null;
          broadcastCinema({ type: "cinema_event", event: "video", username: fromUser, state: getCinemaState() });
        })();
        return;
      }
      if (type === "cinema_control") {
        void (async () => {
          const role = await getUserRole(fromUser);
          if (role !== "administrator" && role !== "moderator") return;
          if (!cinemaVideo) return;
          const action      = String(msg["action"] ?? "");
          const currentTime = Math.max(0, Number(msg["currentTime"] ?? 0));
          if (action === "play") {
            cinemaVideo = { ...cinemaVideo, isPlaying: true,  startedAt: Date.now(), offsetAtStart: currentTime };
          } else if (action === "pause") {
            cinemaVideo = { ...cinemaVideo, isPlaying: false, offsetAtStart: currentTime };
          } else if (action === "seek") {
            if (cinemaVideo.isPlaying) {
              cinemaVideo = { ...cinemaVideo, startedAt: Date.now(), offsetAtStart: currentTime };
            } else {
              cinemaVideo = { ...cinemaVideo, offsetAtStart: currentTime };
            }
          } else { return; }
          broadcastCinema({ type: "cinema_control", action, currentTime, isPlaying: cinemaVideo.isPlaying });
        })();
        return;
      }
      if (type === "cinema_seat") {
        const seatNum = Number(msg["seat"]);
        if (!cinemaMembers.has(fromUser)) return;
        // Release previous seat
        for (const [n, u] of cinemaSeats) if (u === fromUser) cinemaSeats.delete(n);
        if (Number.isFinite(seatNum) && seatNum >= 1 && seatNum <= 30) {
          // Take seat only if empty
          if (!cinemaSeats.has(seatNum)) cinemaSeats.set(seatNum, fromUser);
        }
        // seatNum=0 means just leave seat
        broadcastCinema({ type: "cinema_event", event: "seat", username: fromUser, state: getCinemaState() });
        return;
      }
      if (type === "cinema_hand") {
        if (!cinemaMembers.has(fromUser)) return;
        const raise = msg["raise"] === true;
        if (raise) cinemaHands.add(fromUser);
        else { cinemaHands.delete(fromUser); cinemaGranted.delete(fromUser); }
        broadcastCinema({ type: "cinema_event", event: "hand", username: fromUser, state: getCinemaState() });
        return;
      }
      if (type === "cinema_grant") {
        void (async () => {
          const role = await getUserRole(fromUser);
          if (role !== "administrator" && role !== "moderator") return;
          const toUser = String(msg["to"] ?? "");
          if (!toUser || !cinemaMembers.has(toUser)) return;
          cinemaGranted.add(toUser);
          cinemaHands.delete(toUser);
          broadcastCinema({ type: "cinema_event", event: "grant", username: toUser, state: getCinemaState() });
        })();
        return;
      }
      if (type === "cinema_reaction") {
        if (!cinemaMembers.has(fromUser)) return;
        const emoji = String(msg["emoji"] ?? "").slice(0, 8);
        if (!emoji) return;
        broadcastCinema({ type: "cinema_reaction", username: fromUser, emoji, ts: Date.now() });
        return;
      }
      if (type === "cinema_sync") {
        // Any identified user can request fresh state; also joins them if they somehow missed cinema_join
        if (ws.readyState === WebSocket.OPEN) {
          const wasAlreadyMember = cinemaMembers.has(fromUser);
          if (!wasAlreadyMember) {
            // Silently recover missed join — add them and notify everyone
            cinemaMembers.add(fromUser);
            broadcastCinema({ type: "cinema_event", event: "join", username: fromUser, state: getCinemaState() });
          }
          // Send fresh state directly to the requesting user
          ws.send(JSON.stringify({ type: "cinema_state", ...getCinemaState() }));
        }
        return;
      }

      // For all other messages, require identification
      const m = meta.get(ws);
      if (!m?.username) return;

      // ── WebRTC signaling: forward to target user (both must be in same room) ──
      if (type === "webrtc-signal") {
        const to = msg["to"];
        const roomId = Number(msg["roomId"]);
        if (typeof to !== "string" || !Number.isFinite(roomId)) return;
        void (async () => {
          // AuthZ: both sender and recipient must be in this room
          const [senderOk, recipientOk] = await Promise.all([
            isRoomMember(fromUser, roomId),
            isRoomMember(to, roomId),
          ]);
          if (!senderOk || !recipientOk) return;

          const data = JSON.stringify({
            type: "webrtc-signal",
            from: fromUser,
            signalType: msg["signalType"],
            payload: msg["payload"],
            roomId,
          });
          const set = userClients.get(to);
          if (set) {
            for (const c of set) if (c.readyState === WebSocket.OPEN) c.send(data);
          }
        })();
        return;
      }

      // ── Room mic/cam toggle ──
      if (type === "room-toggle") {
        const roomId = Number(msg["roomId"]);
        const kind = msg["kind"];
        if (!Number.isFinite(roomId) || (kind !== "mic" && kind !== "cam")) return;
        const muted = msg["muted"] === true;
        void (async () => {
          // AuthZ: must be a room member
          if (!(await isRoomMember(fromUser, roomId))) return;

          // Persist toggle state — only for THIS user's row in this room
          await db.update(voiceRoomMembersTable)
            .set(kind === "mic" ? { micMuted: muted ? 1 : 0 } : { camMuted: muted ? 1 : 0 })
            .where(and(eq(voiceRoomMembersTable.roomId, roomId), eq(voiceRoomMembersTable.username, fromUser)));

          const members = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.roomId, roomId));
          const data = JSON.stringify({ type: "room-toggle", roomId, from: fromUser, kind, muted });
          for (const target of members.map((m2) => m2.username)) {
            const set = userClients.get(target);
            if (!set) continue;
            for (const c of set) if (c.readyState === WebSocket.OPEN) c.send(data);
          }
        })();
        return;
      }

      // ── Room secret chat ──
      if (type === "room-secret-msg") {
        const roomId = Number(msg["roomId"]);
        const text = String(msg["text"] ?? "").slice(0, 1000);
        if (!Number.isFinite(roomId) || !text) return;
        void (async () => {
          // AuthZ: must be a room member
          if (!(await isRoomMember(fromUser, roomId))) return;

          const members = await db.select().from(voiceRoomMembersTable).where(eq(voiceRoomMembersTable.roomId, roomId));
          const data = JSON.stringify({ type: "room-secret-msg", roomId, from: fromUser, text, ts: Date.now() });
          for (const target of members.map((m2) => m2.username)) {
            const set = userClients.get(target);
            if (!set) continue;
            for (const c of set) if (c.readyState === WebSocket.OPEN) c.send(data);
          }
        })();
        return;
      }
    });

    ws.on("close", () => {
      clients.delete(ws);
      const m = meta.get(ws);
      const wasUser = m?.username ?? null;
      detachSocket(ws);
      if (wasUser && !userClients.has(wasUser)) {
        // Remove from cinema room on disconnect
        if (cinemaMembers.has(wasUser)) {
          removeCinemaMember(wasUser);
          broadcastCinema({ type: "cinema_event", event: "leave", username: wasUser, state: getCinemaState() });
        }
        void cleanupUserRooms(wasUser);
      }
    });

    ws.on("error", () => {
      clients.delete(ws);
      const m = meta.get(ws);
      const wasUser = m?.username ?? null;
      detachSocket(ws);
      if (wasUser && !userClients.has(wasUser)) {
        if (cinemaMembers.has(wasUser)) {
          removeCinemaMember(wasUser);
          broadcastCinema({ type: "cinema_event", event: "leave", username: wasUser, state: getCinemaState() });
        }
        void cleanupUserRooms(wasUser);
      }
    });
  });

  return wss;
}

export function broadcastMessage(payload: object) {
  const data = JSON.stringify(payload);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

export function sendToUsers(usernames: string[], payload: object) {
  const data = JSON.stringify(payload);
  for (const u of usernames) {
    const set = userClients.get(u);
    if (!set) continue;
    for (const c of set) if (c.readyState === WebSocket.OPEN) c.send(data);
  }
}
