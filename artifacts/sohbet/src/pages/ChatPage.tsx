import { useState, useEffect, useRef, useCallback } from "react";
import {
  useGetMessages,
  useGetOnlineUsers,
  useSendMessage,
  useJoinChat,
  getGetMessagesQueryKey,
  getGetOnlineUsersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import Header from "@/components/Header";
import { MembersModal } from "@/components/MembersModal";
import { YouTubePanel, type YtItem } from "@/components/YouTubePanel";
import { RoomsPanel } from "@/components/rooms/RoomsPanel";
import { RoomView } from "@/components/rooms/RoomView";
import { CinemaRoom, type CinemaState, type CinemaMsg } from "@/components/CinemaRoom";
import type { RoomMember } from "@/components/rooms/types";
import AdminModal from "@/components/AdminModal";
import LoginModal from "@/components/LoginModal";
import MenuDrawer from "@/components/MenuDrawer";
import EmojiPanel from "@/components/EmojiPanel";
import VIPModal from "@/components/VIPModal";
import GoldModal from "@/components/GoldModal";
import AccountModal from "@/components/AccountModal";
import ProfileModal from "@/components/ProfileModal";

const SESSION_KEY = "sohbet_session";
const USERNAME_KEY = "sohbet_username";
const ROOM = "sohbet";

function getStoredSession() {
  return {
    sessionId: sessionStorage.getItem(SESSION_KEY) || "",
    username: sessionStorage.getItem(USERNAME_KEY) || "",
  };
}

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

interface Msg {
  id: number;
  username: string;
  text: string;
  room: string;
  createdAt: string;
}

type UserStatus = "online" | "away" | "busy";

interface User {
  id: string;
  username: string;
  joinedAt: string;
  status?: UserStatus;
  role?: string;
}

// Status helpers
const STATUS_LABEL: Record<UserStatus, string> = { online: "Online", away: "Bir yana", busy: "Meşgul" };
const STATUS_COLOR: Record<UserStatus, string> = { online: "#00b050", away: "#f5a623", busy: "#e53935" };

function StatusIcon({ status, size = 14 }: { status?: UserStatus; size?: number }) {
  const color = STATUS_COLOR[status ?? "online"];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ flexShrink: 0 }}>
      <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
      {status === "away" && <circle cx="19" cy="19" r="5" fill="#f5a623" stroke="white" strokeWidth="1.5"/>}
      {status === "busy" && <circle cx="19" cy="19" r="5" fill="#e53935" stroke="white" strokeWidth="1.5"/>}
    </svg>
  );
}

// Default avatar initials
function avatarLetter(name: string) {
  return name.charAt(0).toUpperCase();
}

function UserAvatar({ name, photoUrl, size = 36, square = false }: { name: string; photoUrl?: string | null; size?: number; square?: boolean }) {
  const radius = square ? "4px" : "50%";
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: radius,
          objectFit: "cover",
          flexShrink: 0,
          display: "block",
          border: "1px solid #ddd",
        }}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
    );
  }
  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: radius,
        background: "#4a6cd4",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: `${Math.floor(size * 0.42)}px`,
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {avatarLetter(name)}
    </div>
  );
}

// System/event message row
function SystemMsg({ text }: { text: string }) {
  return (
    <div style={{ fontStyle: "italic", color: "#888", fontSize: "12px", padding: "2px 8px 2px 40px", lineHeight: 1.4 }}>
      {text}
    </div>
  );
}

// Join / Leave styled message
function JoinLeaveMsg({ action, uname, time, onClickUser }: { action: "join" | "leave"; uname: string; time: string; onClickUser: (e: React.MouseEvent, name: string) => void }) {
  return (
    <div style={{ fontStyle: "italic", color: "#888", fontSize: "12px", padding: "2px 8px 2px 16px", lineHeight: 1.6 }}>
      {action === "join" ? "Bize katılıyor " : ""}
      <span
        onClick={(e) => onClickUser(e, uname)}
        style={{ color: "#7b4fc9", fontWeight: 700, fontStyle: "normal", cursor: "pointer", textDecoration: "underline dotted" }}
      >
        {uname}
      </span>
      {action === "leave" ? " bizi terkediyor." : "."}
      {" "}
      <span style={{ fontSize: "10px", color: "#bbb", fontStyle: "normal" }}>{time}</span>
    </div>
  );
}

// Welcome content inline in chat — admin notice only (flags/Besmele only on main page)
function WelcomeInline() {
  return (
    <div style={{ padding: "8px 8px 4px" }}>
      <div className="admin-notice">
        <p style={{ margin: "0 0 3px", fontWeight: 800, fontSize: "13px" }}>Dilek Ve Şikayetler İçin..!</p>
        <p style={{ margin: "0 0 3px", fontSize: "12px", fontWeight: 600 }}>Tek Tabanca · Burak</p>
        <p style={{ margin: 0, fontSize: "12px", fontWeight: 600 }}>Adminlere Ulaşabilirsiniz..</p>
      </div>
    </div>
  );
}

// Main page welcome — flags, Besmele, site info (only shown on logged-out landing)
function MainPageWelcome() {
  return (
    <>
      <div style={{ display: "flex", justifyContent: "center", gap: "8px", marginBottom: "4px" }}>
        <span style={{ fontSize: "28px" }}>🇹🇷</span>
        <span style={{ fontSize: "28px" }}>🇹🇷</span>
        <span style={{ fontSize: "28px" }}>🇹🇷</span>
      </div>
      <p style={{ textAlign: "center", fontSize: "13px", fontWeight: 700, color: "#5b3a8a", fontFamily: "serif", margin: "4px 0" }}>
        .Bīsmīllāhīrraḥmāṇīrraḥīm.
      </p>
      <div style={{ display: "flex", justifyContent: "center", gap: "8px", margin: "4px 0 10px" }}>
        <span style={{ fontSize: "28px" }}>🇹🇷</span>
        <span style={{ fontSize: "28px" }}>🇹🇷</span>
        <span style={{ fontSize: "28px" }}>🇹🇷</span>
      </div>
      <p style={{ fontWeight: 700, fontSize: "14px", color: "#222", margin: "0 0 2px" }}>GOOGLE: SOHBETİX</p>
      <a href="https://sohbetix.com/" target="_blank" rel="noreferrer" style={{ color: "#0066cc", fontSize: "13px", display: "block", margin: "0 0 10px" }}>
        https://sohbetix.com/
      </a>
    </>
  );
}

function MsgTick({ seen }: { seen: boolean }) {
  return (
    <span
      title={seen ? "Görüldü" : "Gönderildi"}
      style={{ display: "inline", marginLeft: "3px", fontSize: "11px", fontWeight: 700, letterSpacing: "-1.5px", color: seen ? "#25D366" : "#bbb" }}
    >
      {seen ? "✓✓" : "✓"}
    </span>
  );
}

interface GoogleUser {
  displayName: string;
  email: string;
}

const ddItemStyle: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: "10px",
  width: "100%", padding: "10px 14px", textAlign: "left",
  background: "none", border: "none", cursor: "pointer",
  fontSize: "14px", color: "#222", fontWeight: 400,
  transition: "background 0.1s",
};

const ddIconStyle: React.CSSProperties = {
  width: "20px", height: "20px", borderRadius: "50%",
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  flexShrink: 0,
};

// ── Spam detection helpers ────────────────────────────────────────────────────
function isGibberish(text: string): boolean {
  const cleaned = text.toLowerCase().replace(/[^a-zçğıöşü]/g, "");
  if (cleaned.length < 3) return true;
  const vowels = (cleaned.match(/[aeıioöuüAEIİOÖUÜ]/gi) ?? []).length;
  return vowels / cleaned.length < 0.18;
}
function strSimilarity(a: string, b: string): number {
  const sa = new Set(a.toLowerCase().split(""));
  const sb = new Set(b.toLowerCase().split(""));
  const inter = [...sa].filter((c) => sb.has(c)).length;
  const union = new Set([...a.toLowerCase().split(""), ...b.toLowerCase().split("")]).size;
  return union === 0 ? 1 : inter / union;
}

const STATION_LIST = [
  { key: "kralfm",        name: "Kral FM",        genre: "Türkçe Pop",   flag: "🇹🇷" },
  { key: "powerturk",     name: "Power Türk",     genre: "Pop / Dans",   flag: "🇹🇷" },
  { key: "superfm",       name: "Süper FM",       genre: "Pop Mix",      flag: "🇹🇷" },
  { key: "radyod",        name: "Radyo D",        genre: "Hit Müzik",    flag: "🇹🇷" },
  { key: "ntv",           name: "NTV Radyo",      genre: "Mix",          flag: "🇹🇷" },
  { key: "radyoeksen",    name: "Radyo Eksen",    genre: "Alternatif",   flag: "🇹🇷" },
  { key: "bbcradio1",     name: "BBC Radio 1",    genre: "Pop / Hits",   flag: "🇬🇧" },
  { key: "radioparadise", name: "Radio Paradise", genre: "Mix",          flag: "🌍" },
  { key: "jazzfm",        name: "Jazz FM",        genre: "Jazz",         flag: "🌍" },
  { key: "classicfm",     name: "Classic FM",     genre: "Klasik",       flag: "🌍" },
];

export default function ChatPage() {
  const [showLogin, setShowLogin] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sessionId, setSessionId] = useState(() => getStoredSession().sessionId);
  const [username, setUsername] = useState(() => getStoredSession().username);
  const [userSearch, setUserSearch] = useState("");
  const [msgText, setMsgText] = useState("");
  const [isCaps, setIsCaps] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [googleUser, setGoogleUser] = useState<GoogleUser | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ msgId: number; msgUsername: string; x: number; y: number } | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showVIP, setShowVIP] = useState(false);
  const [showGold, setShowGold] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [viewProfile, setViewProfile] = useState<{ username: string } | null>(null);
  const [targetMenu, setTargetMenu] = useState<{ uname: string; isOwn: boolean; x: number; y: number; photoUrl?: string | null } | null>(null);
  const [activeRoom, setActiveRoom] = useState<string>("sohbet");
  const [privateTabs, setPrivateTabs] = useState<Array<{ room: string; otherUser: string }>>([]);
  const [dmUnread, setDmUnread] = useState<Record<string, number>>({});
  const [dmNotice, setDmNotice] = useState<{ room: string; otherUser: string; count: number } | null>(null);
  const [profileVisuals, setProfileVisuals] = useState<Record<string, { nickColor: string; textColor: string; boldNick: boolean; boldText: boolean; isVip: boolean; photoUrl?: string | null; role?: string }>>({});
  const [showAdmin, setShowAdmin] = useState(false);
  const [showBanModal, setShowBanModal] = useState(false);
  const [banTarget, setBanTarget] = useState("");
  const [banDuration, setBanDuration] = useState("24hours");
  const [banReason, setBanReason] = useState("");
  const [kickedNotice, setKickedNotice] = useState(false);
  const [bannedNotice, setBannedNotice] = useState<{ reason?: string | null; expiresAt?: string | null } | null>(null);
  const [modToast, setModToast] = useState<string | null>(null);
  const [mentionedUsers, setMentionedUsers] = useState<Set<string>>(new Set());
  const [mentionNotice, setMentionNotice] = useState<string | null>(null);
  const [isGoogleUser, setIsGoogleUser] = useState(false);
  const [readReceipts, setReadReceipts] = useState<Record<string, Record<string, number>>>({});
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicError, setMusicError] = useState(false);
  const [currentStation, setCurrentStation] = useState("kralfm");
  const [showStationList, setShowStationList] = useState(false);
  const [spamBlockedUntil, setSpamBlockedUntil] = useState(0);
  const [spamSecsLeft, setSpamSecsLeft] = useState(0);
  const recentSentRef = useRef<{ text: string; time: number }[]>([]);
  const [myStatus, setMyStatus] = useState<UserStatus>(() => (localStorage.getItem("sohbet_status") as UserStatus) ?? "online");
  const [blockedUsers, setBlockedUsers] = useState<Set<string>>(new Set());
  const [showBlockList, setShowBlockList] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [showYoutube, setShowYoutube] = useState(false);
  const [showCinema, setShowCinema] = useState(false);
  const [currentYtVideo, setCurrentYtVideo] = useState<YtItem | null>(null);
  const [cinemaState, setCinemaState] = useState<CinemaState>({ members: [], seats: {}, video: null, hands: [], granted: [] });
  const [cinemaMessages, setCinemaMessages] = useState<CinemaMsg[]>([]);
  const cinemaMsgIdRef = useRef(0);
  const [lastCinemaReaction, setLastCinemaReaction] = useState<{ emoji: string; username: string; id: number } | null>(null);
  const [lastCinemaControl, setLastCinemaControl] = useState<{ action: string; currentTime: number; isPlaying: boolean; id: number } | null>(null);
  // ── Voice/Video rooms state ──
  const [roomsPanelKind, setRoomsPanelKind] = useState<"voice" | "video" | null>(null);
  const [roomsRefreshSignal, setRoomsRefreshSignal] = useState(0);
  const [currentRoom, setCurrentRoom] = useState<{
    id: number; kind: "voice" | "video"; name: string; isVip: boolean; isCustom: boolean; createdBy: string | null; capacity: number;
    initialMembers: RoomMember[];
  } | null>(null);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [passwordPrompt, setPasswordPrompt] = useState<{ roomId: number } | null>(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wsPendingRef = useRef<string[]>([]);   // queue for messages sent before WS is OPEN
  const roomEventListenersRef = useRef<((m: Record<string, unknown>) => void)[]>([]);

  const sendWs = useCallback((payload: object) => {
    const ws = wsRef.current;
    const msg = JSON.stringify(payload);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    } else {
      const type = (payload as { type?: string }).type ?? "";
      if (type === "cinema_join" || type === "cinema_leave") {
        // Only keep the LATEST of join/leave (they cancel each other out)
        wsPendingRef.current = wsPendingRef.current.filter(
          m => !m.includes('"cinema_join"') && !m.includes('"cinema_leave"')
        );
        wsPendingRef.current.push(msg);
      } else if (type === "cinema_sync") {
        // Skip queuing sync requests — they're heartbeats, not critical
      } else {
        wsPendingRef.current.push(msg);
      }
    }
  }, []);

  const registerRoomListener = useCallback((cb: (m: Record<string, unknown>) => void) => {
    roomEventListenersRef.current.push(cb);
    return () => {
      roomEventListenersRef.current = roomEventListenersRef.current.filter((x) => x !== cb);
    };
  }, []);

  const joinRoom = useCallback(async (roomId: number, password?: string) => {
    setJoiningRoom(true);
    setJoinError(null);
    try {
      const r = await fetch(`/api/voice-rooms/${roomId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: getStoredSession().sessionId, password: password ?? "" }),
      });
      const d = await r.json() as {
        ok?: boolean; needsPassword?: boolean; error?: string;
        room?: { id: number; kind: "voice" | "video"; name: string; isVip: boolean; isCustom: boolean; createdBy: string | null; capacity: number };
        members?: RoomMember[];
      };
      if (r.status === 401 && d.needsPassword) {
        setPasswordPrompt({ roomId });
        setJoiningRoom(false);
        return;
      }
      if (!r.ok || !d.ok || !d.room) {
        setJoinError(d.error ?? "Katılınamadı");
        setJoiningRoom(false);
        return;
      }
      setCurrentRoom({
        id: d.room.id, kind: d.room.kind, name: d.room.name, isVip: d.room.isVip,
        isCustom: d.room.isCustom, createdBy: d.room.createdBy, capacity: d.room.capacity,
        initialMembers: d.members ?? [],
      });
      setPasswordPrompt(null);
      setPasswordInput("");
      setRoomsPanelKind(null);
    } catch {
      setJoinError("Bağlantı hatası");
    } finally {
      setJoiningRoom(false);
    }
  }, []);
  const [recoveredNotice, setRecoveredNotice] = useState<string | null>(null);
  const [isLoggedInView, setIsLoggedInView] = useState(
    () => !!(getStoredSession().sessionId && getStoredSession().username)
  );
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const activeRoomRef = useRef<string>("sohbet");
  const privateTabsRef = useRef<Array<{ room: string; otherUser: string }>>([]);
  const usernameRef = useRef<string>("");
  const onlineUsersRef = useRef<User[]>([]);
  const showCinemaRef = useRef(false);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const musicReconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMarkedRef = useRef<Record<string, number>>({});
  const queryClient = useQueryClient();

  const isLoggedIn = !!sessionId && !!username;

  // Back button fix — prevent navigating back to Google OAuth pages
  useEffect(() => {
    window.history.replaceState({ sohbet: true }, "");
    window.history.pushState({ sohbet: true }, "");
    const onPop = () => { window.history.pushState({ sohbet: true }, ""); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // F5 fix — restore active modal from sessionStorage after page reload
  const MODAL_KEY = "sohbet_modal";
  useEffect(() => {
    const m = sessionStorage.getItem(MODAL_KEY);
    if (m === "gold") setShowGold(true);
    else if (m === "account") setShowAccount(true);
    else if (m === "vip") setShowVIP(true);
    else if (m === "admin") setShowAdmin(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (showGold) sessionStorage.setItem(MODAL_KEY, "gold");
    else if (showAccount) sessionStorage.setItem(MODAL_KEY, "account");
    else if (showVIP) sessionStorage.setItem(MODAL_KEY, "vip");
    else if (showAdmin) sessionStorage.setItem(MODAL_KEY, "admin");
    else sessionStorage.removeItem(MODAL_KEY);
  }, [showGold, showAccount, showVIP, showAdmin]);

  // Keep refs in sync so WS closure can read latest values without re-creating the effect
  useEffect(() => { activeRoomRef.current = activeRoom; }, [activeRoom]);
  useEffect(() => { privateTabsRef.current = privateTabs; }, [privateTabs]);
  useEffect(() => { usernameRef.current = username; }, [username]);
  useEffect(() => { showCinemaRef.current = showCinema; }, [showCinema]);

  // ── Cinema room join/leave via WS ──
  useEffect(() => {
    if (!username) return;
    if (showCinema) {
      sendWs({ type: "cinema_join" });
    } else {
      sendWs({ type: "cinema_leave" });
      // Reset local cinema state when leaving so stale data doesn't persist
      setCinemaState({ members: [], seats: {}, video: null, hands: [], granted: [] });
      setCinemaMessages([]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCinema, username]);

  // ── Cinema state heartbeat — request full sync every 5 s while cinema is open ──
  useEffect(() => {
    if (!showCinema || !username) return;
    const id = setInterval(() => {
      sendWs({ type: "cinema_sync" });
    }, 5000);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCinema, username]);

  // ── Sync video to cinema when admin picks one ──
  useEffect(() => {
    if (!showCinema || !currentYtVideo || !username) return;
    const role = profileVisuals[username]?.role ?? "user";
    if (role === "administrator" || role === "moderator") {
      sendWs({ type: "cinema_video", videoId: currentYtVideo.videoId, title: currentYtVideo.title });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentYtVideo?.videoId, showCinema]);

  // Detect existing Google session (for users who logged in before current page load)
  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((u: { dbUserId?: number } | null) => { if (u?.dbUserId) setIsGoogleUser(true); })
      .catch(() => {});
  }, [sessionId]);

  // Load blocked users when session is set
  useEffect(() => {
    if (!sessionId) return;
    fetch(`/api/blocks?sessionId=${sessionId}`)
      .then((r) => r.ok ? r.json() : [])
      .then((data: { username: string }[]) => setBlockedUsers(new Set(data.map((d) => d.username))))
      .catch(() => {});
  }, [sessionId]);

  // Block / unblock handlers
  const blockUser = async (target: string) => {
    setTargetMenu(null);
    await fetch("/api/blocks", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, target }),
    }).catch(() => {});
    setBlockedUsers((prev) => new Set([...prev, target]));
  };
  const unblockUser = async (target: string) => {
    await fetch(`/api/blocks/${encodeURIComponent(target)}?sessionId=${sessionId}`, { method: "DELETE" }).catch(() => {});
    setBlockedUsers((prev) => { const next = new Set(prev); next.delete(target); return next; });
  };
  const clearAllBlocks = async () => {
    await fetch(`/api/blocks?sessionId=${sessionId}`, { method: "DELETE" }).catch(() => {});
    setBlockedUsers(new Set());
  };

  // Kick / ban handlers (mod & admin only)
  const showToast = (msg: string) => {
    setModToast(msg);
    setTimeout(() => setModToast(null), 3500);
  };

  const kickUser = async (targetUsername: string) => {
    setTargetMenu(null);
    if (!confirm(`"${targetUsername}" sohbetten kovulsun mu?`)) return;
    const r = await fetch("/api/moderation/kick", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUsername, sessionId }),
    });
    if (!r.ok) {
      const d = await r.json() as { error?: string };
      showToast(`❌ ${d.error ?? "Bir hata oluştu."}`);
    } else {
      showToast(`✅ "${targetUsername}" sohbetten kovuldu.`);
    }
  };

  const banUser = async () => {
    const r = await fetch("/api/moderation/ban", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUsername: banTarget, duration: banDuration, reason: banReason, sessionId }),
    });
    setShowBanModal(false);
    if (!r.ok) {
      const d = await r.json() as { error?: string };
      setBanReason("");
      showToast(`❌ ${d.error ?? "Bir hata oluştu."}`);
    } else {
      const durLabel: Record<string, string> = { "5min": "5 dk", "30min": "30 dk", "1hour": "1 saat", "24hours": "24 saat", "48hours": "48 saat", permanent: "süresiz" };
      showToast(`✅ "${banTarget}" banlandı (${durLabel[banDuration] ?? banDuration})${banReason ? ` — ${banReason}` : ""}`);
      setBanReason("");
    }
  };

  // Status change handler
  const handleStatusChange = async (status: UserStatus) => {
    setMyStatus(status);
    localStorage.setItem("sohbet_status", status);
    if (sessionId) {
      await fetch("/api/users/status", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, status }),
      }).catch(() => {});
    }
    setShowProfileMenu(false);
  };

  const { data: messages = [] } = useGetMessages(
    { room: activeRoom },
    { query: { queryKey: getGetMessagesQueryKey({ room: activeRoom }), refetchInterval: 0, refetchOnWindowFocus: false, staleTime: Infinity } }
  );

  const { data: onlineUsers = [] } = useGetOnlineUsers({
    query: {
      queryKey: getGetOnlineUsersQueryKey(),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      enabled: isLoggedIn,
    },
  });

  // Keep onlineUsersRef in sync (must be after onlineUsers is declared above)
  useEffect(() => { onlineUsersRef.current = onlineUsers as User[]; }, [onlineUsers]);

  const joinChat = useJoinChat();
  const sendMessage = useSendMessage();

  // Auto-scroll
  useEffect(() => {
    if (isLoggedInView) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoggedInView]);

  // WebSocket with auto-reconnect
  useEffect(() => {
    let destroyed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    function attachHandlers(socket: WebSocket) {
      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          // Server confirmed our identity — immediately join cinema if it's open
          if (payload.type === "identified") {
            if (showCinemaRef.current) {
              try { socket.send(JSON.stringify({ type: "cinema_join" })); } catch { /* ignore */ }
            }
            return;
          }
          if (payload.type === "message") {
            const msg = payload.data as Msg;
            queryClient.setQueryData(
              getGetMessagesQueryKey({ room: msg.room }),
              (old: Msg[]) => [...(old ?? []), msg]
            );

            // Handle incoming DM — auto-open tab and track unread
            const me = usernameRef.current;
            if (msg.room.startsWith("dm_") && me && msg.room.includes(me) && msg.username !== me) {
              const otherUser = msg.username;
              const room = msg.room;

              // Add tab if not already open
              setPrivateTabs((prev) => {
                if (prev.find((t) => t.room === room)) return prev;
                return [...prev, { room, otherUser }];
              });

              // If not currently viewing this DM, increment unread and show notice
              if (activeRoomRef.current !== room) {
                setDmUnread((prev) => {
                  const next = { ...prev, [room]: (prev[room] ?? 0) + 1 };
                  setDmNotice({ room, otherUser, count: next[room] });
                  return next;
                });
              }
            }

            // Detect @mentions in new messages
            const mentionMatches = msg.text.match(/@([\w\u00C0-\u024F\u0400-\u04FF\u00B2-\u00B3!?*♥♦♠♣★☆«»™©®]+)/g);
            if (mentionMatches && mentionMatches.length > 0) {
              const nicks = mentionMatches.map((m) => m.slice(1));
              setMentionedUsers((prev) => {
                const next = new Set(prev);
                nicks.forEach((n) => next.add(n));
                return next;
              });
              setTimeout(() => {
                setMentionedUsers((prev) => {
                  const next = new Set(prev);
                  nicks.forEach((n) => next.delete(n));
                  return next;
                });
              }, 4000);
              // Notify current user if they were mentioned by someone else
              const me = usernameRef.current;
              if (me && nicks.includes(me) && msg.username !== me) {
                setMentionNotice(msg.username);
                setTimeout(() => setMentionNotice(null), 5000);
              }
            }
          } else if (payload.type === "delete") {
            queryClient.setQueryData(
              getGetMessagesQueryKey({ room: ROOM }),
              (old: Msg[]) => (old ?? []).filter((m) => m.id !== payload.data.id)
            );
          } else if (payload.type === "users") {
            queryClient.setQueryData(getGetOnlineUsersQueryKey(), payload.data);
          } else if (payload.type === "kicked") {
            const kData = payload.data as { username: string };
            if (kData.username === usernameRef.current) {
              sessionStorage.removeItem(SESSION_KEY);
              sessionStorage.removeItem(USERNAME_KEY);
              setSessionId("");
              setUsername("");
              setIsLoggedInView(false);
              setKickedNotice(true);
            }
          } else if (payload.type === "banned") {
            const bData = payload.data as { username: string; reason?: string | null; expiresAt?: string | null };
            if (bData.username === usernameRef.current) {
              sessionStorage.removeItem(SESSION_KEY);
              sessionStorage.removeItem(USERNAME_KEY);
              setSessionId("");
              setUsername("");
              setIsLoggedInView(false);
              setBannedNotice({ reason: bData.reason, expiresAt: bData.expiresAt });
            }
          } else if (payload.type === "profile_updated") {
            // Immediately refresh profile visuals for all users
            fetch("/api/profile/visuals")
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => { if (data) setProfileVisuals(data as Record<string, { nickColor: string; textColor: string; boldNick: boolean; boldText: boolean; isVip: boolean; photoUrl?: string | null; role?: string }>); })
              .catch(() => {});
          } else if (payload.type === "read_receipt") {
            const r = payload.data as { username: string; room: string; messageId: number };
            setReadReceipts((prev) => ({
              ...prev,
              [r.room]: {
                ...(prev[r.room] ?? {}),
                [r.username]: Math.max((prev[r.room]?.[r.username] ?? 0), r.messageId),
              },
            }));
          } else if (payload.type === "voice-rooms-changed") {
            setRoomsRefreshSignal((n) => n + 1);
          } else if (payload.type === "cinema_state") {
            const cs = payload as { members: string[]; seats: Record<string, string>; video: { videoId: string; title: string } | null; videoPlayback: { isPlaying: boolean; currentTime: number } | null; hands: string[]; granted: string[] };
            setCinemaState({ members: cs.members, seats: cs.seats, video: cs.video, hands: cs.hands, granted: cs.granted });
            if (cs.video) setCurrentYtVideo(cs.video as YtItem);
            // Sync video position for late-joiners and reconnects
            if (cs.videoPlayback) {
              setLastCinemaControl({ action: cs.videoPlayback.isPlaying ? "play" : "seek", currentTime: cs.videoPlayback.currentTime, isPlaying: cs.videoPlayback.isPlaying, id: Date.now() + Math.random() });
            }
          } else if (payload.type === "cinema_control") {
            const cc = payload as { action: string; currentTime: number; isPlaying: boolean };
            setLastCinemaControl({ ...cc, id: Date.now() + Math.random() });
          } else if (payload.type === "cinema_event") {
            const ev = payload as { event: string; username: string; state: CinemaState };
            setCinemaState(ev.state);
            if (ev.event === "video") {
              if (ev.state.video) setCurrentYtVideo(ev.state.video as unknown as YtItem);
              else setCurrentYtVideo(null);
            }
            if (ev.event === "join") {
              setCinemaMessages((prev) => [
                ...prev.slice(-200),
                { id: ++cinemaMsgIdRef.current, username: ev.username, text: `${ev.username} odaya katıldı`, type: "join" as const, ts: Date.now() },
              ]);
            } else if (ev.event === "leave") {
              setCinemaMessages((prev) => [
                ...prev.slice(-200),
                { id: ++cinemaMsgIdRef.current, username: ev.username, text: `${ev.username} odadan ayrıldı`, type: "leave" as const, ts: Date.now() },
              ]);
            } else if (ev.event === "grant") {
              setCinemaMessages((prev) => [
                ...prev.slice(-200),
                { id: ++cinemaMsgIdRef.current, username: ev.username, text: `${ev.username} söz hakkı aldı`, type: "grant" as const, ts: Date.now() },
              ]);
            }
          } else if (payload.type === "cinema_chat") {
            const cm = payload as { username: string; text: string; ts: number };
            setCinemaMessages((prev) => [
              ...prev.slice(-200),
              { id: ++cinemaMsgIdRef.current, username: cm.username, text: cm.text, type: "chat" as const, ts: cm.ts },
            ]);
          } else if (payload.type === "cinema_reaction") {
            const cr = payload as { username: string; emoji: string; ts: number };
            setLastCinemaReaction({ emoji: cr.emoji, username: cr.username, id: cr.ts + Math.random() });
          } else if (
            payload.type === "webrtc-signal" ||
            payload.type === "room-member-joined" ||
            payload.type === "room-member-left" ||
            payload.type === "room-toggle" ||
            payload.type === "room-secret-msg"
          ) {
            // Dispatch to all registered room listeners
            for (const cb of roomEventListenersRef.current) {
              try { cb(payload as Record<string, unknown>); } catch { /* ignore */ }
            }
          }
        } catch {}
      };

      socket.onopen = () => {
        // On connect: refresh online users + trigger rejoin in case session expired
        queryClient.invalidateQueries({ queryKey: getGetOnlineUsersQueryKey() });
        const { sessionId: sid, username: uname } = getStoredSession();
        if (sid && uname) {
          fetch("/api/users/join", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: uname, sessionId: sid }),
          }).catch(() => {});
          // Identify immediately
          try { socket.send(JSON.stringify({ type: "identify", sessionId: sid })); } catch { /* ignore */ }
          // After server processes identify (~400ms), flush queue + re-join cinema if open
          setTimeout(() => {
            if (socket.readyState !== WebSocket.OPEN) return;
            // Flush queued messages
            const pending = wsPendingRef.current.splice(0);
            for (const m of pending) {
              try { socket.send(m); } catch { /* ignore */ }
            }
            // Always re-join cinema if it was open (idempotent on server)
            if (showCinemaRef.current) {
              try { socket.send(JSON.stringify({ type: "cinema_join" })); } catch { /* ignore */ }
            }
          }, 500);
        } else {
          // Not logged in — still flush any non-auth pending messages
          const pending = wsPendingRef.current.splice(0);
          for (const m of pending) {
            try { socket.send(m); } catch { /* ignore */ }
          }
        }
      };

      socket.onerror = () => {};

      socket.onclose = () => {
        if (destroyed) return;
        // Auto-reconnect after 3 seconds
        reconnectTimer = setTimeout(connect, 3000);
      };
    }

    function connect() {
      if (destroyed) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;
      attachHandlers(ws);
    }

    // Reconnect immediately when tab becomes visible again (mobile browsers freeze tabs)
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
        connect();
      } else if (ws.readyState === WebSocket.OPEN) {
        // WS is alive — refresh online list and re-identify (server may have dropped session)
        queryClient.invalidateQueries({ queryKey: getGetOnlineUsersQueryKey() });
        const { sessionId: sid, username: uname } = getStoredSession();
        if (sid && uname) {
          fetch("/api/users/join", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: uname, sessionId: sid }),
          }).catch(() => {});
          // Re-identify so server knows this socket is still us
          try { ws.send(JSON.stringify({ type: "identify", sessionId: sid })); } catch { /* ignore */ }
          // Re-join cinema if open (gets fresh state from server)
          setTimeout(() => {
            if (!ws || ws.readyState !== WebSocket.OPEN) return;
            if (showCinemaRef.current) {
              try { ws.send(JSON.stringify({ type: "cinema_join" })); } catch { /* ignore */ }
            }
          }, 400);
        }
      }
    };

    connect();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      destroyed = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [queryClient]);

  // Fetch profile visuals (nick/text colors) for all users
  useEffect(() => {
    const fetchVisuals = async () => {
      try {
        const r = await fetch("/api/profile/visuals");
        if (r.ok) setProfileVisuals(await r.json() as typeof profileVisuals);
      } catch { /* ignore */ }
    };
    fetchVisuals();
    const id = setInterval(fetchVisuals, 60_000);
    return () => clearInterval(id);
  }, []);

  // Load read receipts when room changes
  useEffect(() => {
    if (!isLoggedIn || !activeRoom) return;
    fetch(`/api/messages/reads?room=${encodeURIComponent(activeRoom)}`)
      .then((r) => r.ok ? r.json() : null)
      .then((data: { reads: Record<string, number> } | null) => {
        if (data?.reads) setReadReceipts((prev) => ({ ...prev, [activeRoom]: data.reads }));
      })
      .catch(() => {});
  }, [activeRoom, isLoggedIn]);

  // Auto-mark messages as read when viewing
  useEffect(() => {
    const msgList = messages as Msg[];
    if (!isLoggedIn || !username || !sessionId || !msgList.length) return;
    const lastMsg = msgList[msgList.length - 1];
    if (!lastMsg || (lastMarkedRef.current[activeRoom] ?? 0) >= lastMsg.id) return;
    if (document.visibilityState !== "visible") return;
    lastMarkedRef.current[activeRoom] = lastMsg.id;
    fetch("/api/messages/read", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, room: activeRoom, messageId: lastMsg.id }),
    }).catch(() => {});
  }, [messages, activeRoom, isLoggedIn, username, sessionId]);

  // Music player with auto-reconnect — restarts stream if it cuts out
  useEffect(() => {
    let stopped = false;

    function startStream() {
      if (stopped) return;
      if (musicReconnectRef.current) clearTimeout(musicReconnectRef.current);
      if (musicRef.current) { musicRef.current.pause(); musicRef.current.src = ""; }
      const audio = new Audio();
      audio.preload = "none";
      audio.src = `/api/radio/stream?station=${currentStation}`;
      audio.volume = 0.7;
      musicRef.current = audio;
      setMusicError(false);

      const scheduleReconnect = (delay = 2500) => {
        if (stopped) return;
        musicReconnectRef.current = setTimeout(startStream, delay);
      };

      // Reconnect when stream ends (upstream dropped) — no stalled handler to avoid false triggers
      audio.addEventListener("ended", () => scheduleReconnect(800));
      audio.addEventListener("error", () => {
        if (stopped) return;
        setMusicError(true);
        scheduleReconnect(3000);
      });

      audio.play().catch(() => {
        if (!stopped) { setMusicError(true); setMusicPlaying(false); }
      });
    }

    if (musicPlaying) {
      startStream();
    } else {
      if (musicReconnectRef.current) clearTimeout(musicReconnectRef.current);
      if (musicRef.current) { musicRef.current.pause(); musicRef.current.src = ""; }
    }

    return () => {
      stopped = true;
      if (musicReconnectRef.current) clearTimeout(musicReconnectRef.current);
    };
  }, [musicPlaying, currentStation]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (musicReconnectRef.current) clearTimeout(musicReconnectRef.current);
      if (musicRef.current) { musicRef.current.pause(); musicRef.current = null; }
    };
  }, []);

  // Check URL for ?recovered=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("recovered") === "1") {
      const nick = params.get("nick") ?? "";
      setRecoveredNotice(`✅ Chatte nik kaydınız başarı ile geri alındı!${nick ? ` (${nick})` : ""}`);
      window.history.replaceState({}, "", "/");
      setTimeout(() => setRecoveredNotice(null), 6000);
    }
  }, []);

  // Re-join on mount — covers refresh / back-button re-entry.
  // No unload listener: heartbeat timeout (25 s) handles stale cleanup.
  // beforeunload/pagehide both fire on refresh → caused session deletion race.
  useEffect(() => {
    const { sessionId: sid, username: uname } = getStoredSession();
    if (!sid || !uname) return;
    fetch("/api/users/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: uname, sessionId: sid }),
    }).then(async (r) => {
      if (r.status === 403) {
        const d = await r.json() as { error?: string; reason?: string | null; expiresAt?: string | null };
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(USERNAME_KEY);
        setSessionId("");
        setUsername("");
        setIsLoggedInView(false);
        setBannedNotice({ reason: d.reason ?? null, expiresAt: d.expiresAt ?? null });
      }
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Heartbeat — keep session alive while user is on the page
  useEffect(() => {
    if (!sessionId || !username) return;
    const beat = async () => {
      try {
        const r = await fetch("/api/users/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        if (r.ok) {
          const json = await r.json() as { ok: boolean; rejoin?: boolean };
          if (json.rejoin) {
            // Server lost our session (restart) — re-join automatically
            void fetch("/api/users/join", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ username, sessionId }),
            }).catch(() => {});
          }
        }
      } catch { /* ignore */ }
    };
    beat();
    const id = setInterval(beat, 10_000);
    return () => clearInterval(id);
  }, [sessionId, username]);

  // Watchdog: fires every time onlineUsers updates — if user is missing, start an 8s
  // countdown. If they reappear before 8s (reconnect/rejoin), timer is cancelled.
  // 8s is enough for WS auto-reconnect (3s) + rejoin + broadcast cycle.
  useEffect(() => {
    if (!isLoggedIn) return;
    const uname = usernameRef.current;
    if (!uname) return;
    const inList = (onlineUsers as User[]).some((u) => u.username === uname);
    if (inList) return; // user is visible — nothing to do

    // User not in list; give 8s for reconnect/rejoin before logging out
    const timer = setTimeout(() => {
      if (!onlineUsersRef.current.some((u) => u.username === usernameRef.current)) {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(USERNAME_KEY);
        setSessionId("");
        setUsername("");
        setIsLoggedInView(false);
      }
    }, 8000);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlineUsers, isLoggedIn]);

  // Google OAuth callback detection
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ga = params.get("ga");
    if (ga === "1") {
      fetch("/api/auth/me", { credentials: "include" })
        .then((r) => (r.ok ? r.json() : null))
        .then((u) => {
          if (u?.displayName) {
            setGoogleUser(u);
            setIsGoogleUser(true);
            setShowLogin(true);
          }
        })
        .catch(() => {});
      const url = new URL(window.location.href);
      url.searchParams.delete("ga");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const handleJoin = useCallback(
    async (name: string) => {
      const result = await joinChat.mutateAsync({ data: { username: name } });
      sessionStorage.setItem(SESSION_KEY, result.sessionId);
      sessionStorage.setItem(USERNAME_KEY, result.username);
      setSessionId(result.sessionId);
      setUsername(result.username);
      setShowLogin(false);
      setIsLoggedInView(true);
      queryClient.invalidateQueries({ queryKey: getGetOnlineUsersQueryKey() });
    },
    [joinChat, queryClient]
  );

  const switchRoom = useCallback((room: string) => {
    setActiveRoom(room);
    setDmUnread((prev) => { if (!prev[room]) return prev; const next = { ...prev }; delete next[room]; return next; });
    setDmNotice((n) => n?.room === room ? null : n);
  }, []);

  const openPrivateChat = useCallback((otherUser: string) => {
    const room = `dm_${[username, otherUser].sort().join("__")}`;
    setPrivateTabs((prev) => prev.find((t) => t.room === room) ? prev : [...prev, { room, otherUser }]);
    switchRoom(room);
    setTargetMenu(null);
  }, [username, switchRoom]);

  const closePrivateTab = useCallback((room: string) => {
    setPrivateTabs((prev) => prev.filter((t) => t.room !== room));
    setDmUnread((prev) => { const next = { ...prev }; delete next[room]; return next; });
    setActiveRoom((cur) => cur === room ? "sohbet" : cur);
  }, []);

  // Spam countdown ticker
  useEffect(() => {
    if (spamBlockedUntil === 0) return;
    setSpamSecsLeft(Math.ceil((spamBlockedUntil - Date.now()) / 1000));
    const iv = setInterval(() => {
      const left = Math.ceil((spamBlockedUntil - Date.now()) / 1000);
      if (left <= 0) { setSpamBlockedUntil(0); setSpamSecsLeft(0); clearInterval(iv); }
      else { setSpamSecsLeft(left); }
    }, 500);
    return () => clearInterval(iv);
  }, [spamBlockedUntil]);

  const handleSend = useCallback(async () => {
    const text = msgText.trim();
    if (!text) return;
    if (!isLoggedIn) { setShowLogin(true); return; }
    if (Date.now() < spamBlockedUntil) return;

    // Spam detection
    const now = Date.now();
    recentSentRef.current = [...recentSentRef.current.slice(-5), { text, time: now }];
    const recent = recentSentRef.current;
    if (recent.length >= 4) {
      const last4 = recent.slice(-4);
      const timeSpan = last4[3]!.time - last4[0]!.time;
      if (timeSpan < 12000) {
        const allGibberish = last4.every((m) => isGibberish(m.text));
        const allSimilar = last4.slice(1).every((m, i) => strSimilarity(m.text, last4[i]!.text) >= 0.6);
        if (allGibberish || allSimilar) {
          setSpamBlockedUntil(Date.now() + 20000);
          recentSentRef.current = [];
          setMsgText("");
          return;
        }
      }
    }

    setMsgText("");
    await sendMessage.mutateAsync({ data: { username, text, room: activeRoom } });
  }, [msgText, isLoggedIn, sendMessage, username, activeRoom, spamBlockedUntil]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSend();
  };

  // For DM tabs, only show the 2 participants
  const activeDmTab = privateTabs.find((t) => t.room === activeRoom);

  // Photo permission: only administrator / moderator / VIP can send photos
  const myOwnRole = (onlineUsers as User[]).find((u) => u.username === username)?.role ?? profileVisuals[username]?.role ?? "user";
  const myVip = profileVisuals[username]?.isVip ?? false;
  const canSendPhoto = isLoggedIn && (myOwnRole === "administrator" || myOwnRole === "moderator" || myVip);
  const baseUsers = activeDmTab
    ? (onlineUsers as User[]).filter((u) => u.username === username || u.username === activeDmTab.otherUser)
    : (onlineUsers as User[]);
  const filteredUsers = baseUsers.filter((u) =>
    u.username.toLowerCase().includes(userSearch.toLowerCase())
  );

  // Sort: administrator → moderator → VIP → regular (alphabetical within each group)
  const sortedUsers = [...filteredUsers].sort((a, b) => {
    const aRole = (a as User).role ?? profileVisuals[a.username]?.role ?? "user";
    const bRole = (b as User).role ?? profileVisuals[b.username]?.role ?? "user";
    const aVip = profileVisuals[a.username]?.isVip ?? false;
    const bVip = profileVisuals[b.username]?.isVip ?? false;
    const rankOf = (role: string, vip: boolean) =>
      role === "administrator" ? 0 : role === "moderator" ? 1 : vip ? 2 : 3;
    const diff = rankOf(aRole, aVip) - rankOf(bRole, bVip);
    if (diff !== 0) return diff;
    return a.username.localeCompare(b.username, "tr", { sensitivity: "base" });
  });

  // Handler: show user popup from any click (user list or message)
  const handleOpenUserMenu = (e: React.MouseEvent, uname: string) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setTargetMenu({
      uname,
      isOwn: uname === username,
      x: Math.min(rect.left, window.innerWidth - 200),
      y: Math.min(rect.bottom + 2, window.innerHeight - 180),
      photoUrl: profileVisuals[uname]?.photoUrl,
    });
  };

  const PANEL_W = 110;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        overflow: "hidden",
        background: "#fff",
        maxWidth: "100vw",
      }}
    >
      {/* ── Header ── */}
      <div
        className="sohbet-header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 10px",
          height: "44px",
          flexShrink: 0,
          color: "white",
        }}
      >
        <span style={{ fontWeight: 700, fontSize: "20px", letterSpacing: "0.5px" }}>Sohbetix</span>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {/* Hamburger */}
          <button
            onClick={() => setMenuOpen(true)}
            style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", flexDirection: "column", gap: "4px" }}
          >
            <span style={{ display: "block", width: "20px", height: "2px", background: "white", borderRadius: "2px" }}></span>
            <span style={{ display: "block", width: "20px", height: "2px", background: "white", borderRadius: "2px" }}></span>
            <span style={{ display: "block", width: "20px", height: "2px", background: "white", borderRadius: "2px" }}></span>
          </button>
        </div>
      </div>

      {/* ── User profile bar (only when logged in, between header and tab strip) ── */}
      {isLoggedInView && username && (
        <div style={{ position: "relative" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              height: "32px",
              flexShrink: 0,
              paddingRight: "8px",
              paddingLeft: "8px",
              background: "linear-gradient(to right, #e8e4f8 0%, #ddd8f0 50%, #e8e0d0 100%)",
              borderBottom: "1px solid #ccc8e0",
            }}
          >
            {/* Üyeler button — left side of profile bar */}
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <button
                onClick={() => setShowMembers(true)}
                style={{
                  background: "#5bc0de", color: "white", border: "none",
                  borderRadius: "4px", padding: "3px 10px",
                  fontSize: "12px", fontWeight: 600, cursor: "pointer",
                  height: "22px", lineHeight: "16px",
                }}
              >
                Üyeler
              </button>
              {/* YouTube / Sinema Modu button */}
              <button
                onClick={() => setShowCinema(true)}
                title="🎬 Sinema Modu — YouTube Birlikte İzle"
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center",
                  background: "#ff0000", border: "none", borderRadius: "4px",
                  padding: "0 7px", height: "22px", cursor: "pointer",
                }}
              >
                <svg width="18" height="13" viewBox="0 0 18 13" fill="none">
                  <rect width="18" height="13" rx="3" fill="#FF0000"/>
                  <path d="M7.2 9.1V3.9L12.3 6.5L7.2 9.1Z" fill="white"/>
                </svg>
              </button>
              {/* Sesli Sohbet Odaları */}
              <button
                onClick={() => setRoomsPanelKind("voice")}
                title="Sesli Sohbet Odaları"
                style={{
                  background: "#1565c0", color: "white", border: "none",
                  borderRadius: "4px", padding: "3px 8px",
                  fontSize: "11px", fontWeight: 700, cursor: "pointer",
                  height: "22px", lineHeight: "16px",
                  display: "flex", alignItems: "center", gap: "3px",
                }}
              >
                🎙️ <span style={{ display: "none" }} className="rooms-btn-label">Sesli</span>
              </button>
              {/* Görüntülü Sohbet Odaları */}
              <button
                onClick={() => setRoomsPanelKind("video")}
                title="Görüntülü Sohbet Odaları"
                style={{
                  background: "#7b1fa2", color: "white", border: "none",
                  borderRadius: "4px", padding: "3px 8px",
                  fontSize: "11px", fontWeight: 700, cursor: "pointer",
                  height: "22px", lineHeight: "16px",
                  display: "flex", alignItems: "center", gap: "3px",
                }}
              >
                📹 <span style={{ display: "none" }} className="rooms-btn-label">Görüntülü</span>
              </button>
            </div>

            <div
              onClick={() => setShowProfileMenu((v) => !v)}
              style={{
                display: "flex", alignItems: "center", gap: "5px",
                cursor: "pointer", padding: "2px 8px", borderRadius: "4px",
                background: showProfileMenu ? "rgba(0,0,0,0.08)" : "transparent",
                userSelect: "none",
              }}
            >
              <div style={{ position: "relative", width: "20px", height: "20px", flexShrink: 0 }}>
                <div style={{
                  width: "20px", height: "20px", borderRadius: "3px",
                  background: STATUS_COLOR[myStatus], display: "flex", alignItems: "center",
                  justifyContent: "center",
                }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="white">
                    <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
                  </svg>
                </div>
                {myStatus !== "online" && (
                  <span style={{
                    position: "absolute", bottom: "-2px", right: "-2px",
                    width: "7px", height: "7px", borderRadius: "50%",
                    background: myStatus === "away" ? "#f5a623" : "#e53935",
                    border: "1px solid white",
                  }} />
                )}
              </div>
              <span style={{ fontSize: "13px", color: "#222", fontWeight: 500, maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {username}
              </span>
              <span style={{ fontSize: "10px", color: "#555" }}>{showProfileMenu ? "▲" : "▼"}</span>
            </div>
          </div>

          {/* ── Profile dropdown menu ── */}
          {showProfileMenu && (
            <>
              {/* backdrop */}
              <div style={{ position: "fixed", inset: 0, zIndex: 1998 }} onClick={() => setShowProfileMenu(false)} />
              <div style={{
                position: "absolute", right: "6px", top: "34px", zIndex: 1999,
                background: "white", border: "1px solid #d0d0d0",
                borderRadius: "6px", boxShadow: "0 4px 20px rgba(0,0,0,0.18)",
                minWidth: "210px", overflow: "hidden",
              }}>
                {/* Profil */}
                <button onClick={() => { setShowProfileMenu(false); setShowProfile(true); }} style={ddItemStyle}>
                  <span style={{ ...ddIconStyle, background: "#1a9ee0" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="white"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
                  </span>
                  Profil
                </button>
                {/* VIP */}
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    if (!isGoogleUser) { showToast("VIP için Google hesabı ile giriş gereklidir 🔑"); return; }
                    setShowVIP(true);
                  }}
                  style={ddItemStyle}
                >
                  <span style={{ fontSize: "16px", lineHeight: 1 }}>🪄</span>
                  VIP
                </button>
                {/* ── Status seçici ── */}
                <div style={{ padding: "6px 14px 4px", fontSize: "11px", color: "#888", fontWeight: 600, letterSpacing: "0.5px", borderBottom: "1px solid #f0f0f0" }}>DURUM</div>
                {(["online", "away", "busy"] as UserStatus[]).map((s) => (
                  <button key={s} onClick={() => handleStatusChange(s)} style={{ ...ddItemStyle, background: myStatus === s ? "#f0ecff" : "none", fontWeight: myStatus === s ? 700 : 400 }}>
                    <StatusIcon status={s} size={18} />
                    {STATUS_LABEL[s]}
                    {myStatus === s && <span style={{ marginLeft: "auto", fontSize: "10px", color: "#7c4dff" }}>✔</span>}
                  </button>
                ))}
                <div style={{ height: "1px", background: "#eee", margin: "2px 0" }} />
                {/* Engellenenler listesi */}
                <button onClick={() => { setShowProfileMenu(false); setShowBlockList(true); }} style={ddItemStyle}>
                  <span style={{ ...ddIconStyle, background: "#fff", border: "1.5px solid #999" }}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="#777"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15H9V8h2v9zm4 0h-2V8h2v9z"/></svg>
                  </span>
                  Engellenenler listesi
                </button>
                {/* Hesap */}
                <button onClick={() => {
                  setShowProfileMenu(false);
                  if (!isGoogleUser) { showToast("Hesap için Google hesabı ile giriş gereklidir 🔑"); return; }
                  setShowAccount(true);
                }} style={ddItemStyle}>
                  <span style={{ width: "20px", height: "20px", flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24">
                      <rect x="2" y="2" width="9" height="9" rx="1.5" fill="#4285F4"/>
                      <rect x="13" y="2" width="9" height="9" rx="1.5" fill="#EA4335"/>
                      <rect x="2" y="13" width="9" height="9" rx="1.5" fill="#34A853"/>
                      <rect x="13" y="13" width="9" height="9" rx="1.5" fill="#FBBC05"/>
                    </svg>
                  </span>
                  Hesap
                </button>
                {/* Altın */}
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    if (!isGoogleUser) { showToast("Altın için Google hesabı ile giriş gereklidir 🔑"); return; }
                    setShowGold(true);
                  }}
                  style={ddItemStyle}
                >
                  <span style={{ fontSize: "16px", lineHeight: 1 }}>🪙</span>
                  Altın
                </button>
                {/* Divider */}
                <div style={{ height: "1px", background: "#eee", margin: "2px 0" }} />
                {/* Chatdan çıkış yapın */}
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    sessionStorage.removeItem(SESSION_KEY);
                    sessionStorage.removeItem(USERNAME_KEY);
                    setSessionId("");
                    setUsername("");
                    setIsLoggedInView(false);
                    if (sessionId) {
                      fetch("/api/users/leave", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ sessionId }),
                      }).catch(() => {});
                    }
                  }}
                  style={{ ...ddItemStyle, color: "#1a73e8" }}
                >
                  <span style={{ ...ddIconStyle, background: "#1a73e8" }}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="white"><path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/></svg>
                  </span>
                  Chatdan çıkış yapın
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Tab strip ── */}
      <div
        className="tab-strip"
        style={{ display: "flex", alignItems: "center", height: "36px", flexShrink: 0, padding: "0 4px" }}
      >
        {/* Scroll-left arrow — only shown when there are private tabs */}
        {privateTabs.length > 0 && (
          <button
            onClick={() => tabsScrollRef.current?.scrollBy({ left: -80, behavior: "smooth" })}
            style={{ flexShrink: 0, width: "20px", height: "26px", background: "rgba(255,255,255,0.3)", border: "1px solid rgba(255,255,255,0.5)", borderRadius: "4px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", color: "#444", padding: 0 }}
          >‹</button>
        )}

        {/* Scrollable tabs area */}
        <div
          ref={tabsScrollRef}
          style={{ flex: 1, display: "flex", alignItems: "center", paddingLeft: "4px", gap: "2px", overflowX: "auto", scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          <button
            className="tab-btn"
            onClick={() => switchRoom("sohbet")}
            style={{ fontWeight: activeRoom === "sohbet" ? 700 : 400, opacity: activeRoom === "sohbet" ? 1 : 0.7, flexShrink: 0 }}
          >⊢sohbet⊣</button>
          {privateTabs.map((tab) => {
            const unread = dmUnread[tab.room] ?? 0;
            return (
              <div
                key={tab.room}
                onClick={() => switchRoom(tab.room)}
                style={{
                  display: "flex", alignItems: "center", gap: "3px", flexShrink: 0,
                  padding: "3px 6px 3px 8px", borderRadius: "4px", cursor: "pointer",
                  background: activeRoom === tab.room ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.18)",
                  border: `1px solid ${unread > 0 ? "#e91e8c" : "rgba(255,255,255,0.4)"}`,
                  fontSize: "12px", color: "#222", maxWidth: "110px", position: "relative",
                }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill={unread > 0 ? "#e91e8c" : "currentColor"} style={{ flexShrink: 0 }}>
                  <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
                </svg>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "52px", fontWeight: activeRoom === tab.room ? 700 : 400 }}>
                  {tab.otherUser}
                </span>
                {unread > 0 && (
                  <span style={{ background: "#e91e8c", color: "white", borderRadius: "8px", fontSize: "10px", fontWeight: 700, padding: "0 4px", minWidth: "16px", textAlign: "center", flexShrink: 0 }}>
                    {unread}
                  </span>
                )}
                <span
                  onClick={(e) => { e.stopPropagation(); closePrivateTab(tab.room); }}
                  style={{ fontSize: "14px", color: "#666", lineHeight: 1, cursor: "pointer", padding: "0 1px", flexShrink: 0 }}
                >×</span>
              </div>
            );
          })}
        </div>

        {/* Scroll-right arrow */}
        {privateTabs.length > 0 && (
          <button
            onClick={() => tabsScrollRef.current?.scrollBy({ left: 80, behavior: "smooth" })}
            style={{ flexShrink: 0, width: "20px", height: "26px", background: "rgba(255,255,255,0.3)", border: "1px solid rgba(255,255,255,0.5)", borderRadius: "4px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", color: "#444", padding: 0 }}
          >›</button>
        )}

      </div>

      {/* ── Main body ── */}
      <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>

        {/* ── LEFT: Chat column ── */}
        <div
          className="chat-bg"
          style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden" }}
        >
          {isLoggedInView ? (
            /* ── Logged-in chat view ── */
            <>
              {/* ── Spam warning banner — only visible to spammer ── */}
              {spamBlockedUntil > 0 && (
                <div style={{
                  flexShrink: 0,
                  background: "linear-gradient(135deg, #b71c1c 0%, #e53935 100%)",
                  color: "white",
                  padding: "12px 16px",
                  borderBottom: "2px solid #7f0000",
                }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                    <span style={{ fontSize: "22px", flexShrink: 0 }}>🚫</span>
                    <div style={{ flex: 1 }}>
                      <p style={{ margin: "0 0 4px", fontWeight: 800, fontSize: "14px", letterSpacing: "0.3px" }}>
                        SPAM UYARISI — MESAJ GÖNDERİM ENGELLENDİ!
                      </p>
                      <p style={{ margin: "0 0 5px", fontSize: "12px", lineHeight: 1.5 }}>
                        Kısa süre içinde üst üste anlamsız veya tekrarlayan mesajlar gönderdiğiniz tespit edildi.
                        Mesaj gönderme işleminiz <strong style={{ fontSize: "14px" }}>{spamSecsLeft} saniye</strong> süreyle geçici olarak engellendi.
                      </p>
                      <p style={{ margin: 0, fontSize: "11px", opacity: 0.85, lineHeight: 1.5 }}>
                        ⚠️ Lütfen sohbet kurallarına uygun, anlamlı mesajlar gönderin. Tekrarlanan ihlaller durumunda hesabınız kalıcı olarak yasaklanabilir.
                      </p>
                    </div>
                    <div style={{ flexShrink: 0, background: "rgba(0,0,0,0.3)", borderRadius: "50%", width: "44px", height: "44px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: 800, flexDirection: "column" }}>
                      <span style={{ fontSize: "16px", lineHeight: 1 }}>{spamSecsLeft}</span>
                      <span style={{ fontSize: "8px", opacity: 0.8 }}>sn</span>
                    </div>
                  </div>
                </div>
              )}
              <div className="chat-scroll" style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
                {/* Welcome inline */}
                <WelcomeInline />

                {/* Messages */}
                {(messages as Msg[]).map((msg) => {
                  // Hide blocked users' messages (except system)
                  if (msg.username !== "system" && blockedUsers.has(msg.username)) return null;

                  const isSystem = msg.username === "system";
                  const isJoin = msg.text.startsWith("__join__");
                  const isLeave = msg.text.startsWith("__leave__");
                  const isImage = msg.text.startsWith("__img__:");
                  const isGif = msg.text.startsWith("__gif__:");
                  const isVideo = msg.text.startsWith("__vid__:");

                  if (isJoin) {
                    return (
                      <JoinLeaveMsg
                        key={msg.id}
                        action="join"
                        uname={msg.text.replace("__join__", "").trim()}
                        time={formatTime(msg.createdAt)}
                        onClickUser={handleOpenUserMenu}
                      />
                    );
                  }
                  if (isLeave) {
                    return (
                      <JoinLeaveMsg
                        key={msg.id}
                        action="leave"
                        uname={msg.text.replace("__leave__", "").trim()}
                        time={formatTime(msg.createdAt)}
                        onClickUser={handleOpenUserMenu}
                      />
                    );
                  }
                  if (isSystem) {
                    return <SystemMsg key={msg.id} text={msg.text} />;
                  }

                  const imgUrl = isImage ? msg.text.replace("__img__:", "") : null;
                  const gifUrl = isGif ? msg.text.replace("__gif__:", "") : null;
                  const vidUrl = isVideo ? msg.text.replace("__vid__:", "") : null;

                  return (
                    <div
                      key={msg.id}
                      onContextMenu={(e) => {
                        if (isLoggedIn) {
                          e.preventDefault();
                          setCtxMenu({ msgId: msg.id, msgUsername: msg.username, x: e.clientX, y: e.clientY });
                        }
                      }}
                      style={{ display: "flex", gap: "6px", padding: "4px 6px 2px", alignItems: "flex-start", cursor: "context-menu" }}
                    >
                      <div
                        onClick={(e) => isLoggedIn && handleOpenUserMenu(e, msg.username)}
                        style={{ cursor: isLoggedIn ? "pointer" : "default", flexShrink: 0 }}
                      >
                        <UserAvatar
                          name={msg.username}
                          photoUrl={profileVisuals[msg.username]?.photoUrl}
                          size={36}
                          square={true}
                        />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "baseline", gap: "6px", flexWrap: "wrap" }}>
                          {(() => {
                            const vis = profileVisuals[msg.username];
                            const isVip = vis?.isVip ?? false;
                            const nick = (
                              <span
                                className={isVip ? "vip-nick-gold" : undefined}
                                style={{
                                  fontWeight: isVip ? 800 : (vis?.boldNick ? 700 : 600),
                                  fontSize: "13px",
                                  color: isVip ? undefined : (vis?.nickColor ? `#${vis.nickColor}` : "#3366cc"),
                                }}
                              >
                                {msg.username}
                              </span>
                            );
                            return (
                              <span
                                onClick={(e) => isLoggedIn && handleOpenUserMenu(e, msg.username)}
                                style={{
                                  display: "inline-flex", alignItems: "center", gap: 4,
                                  cursor: isLoggedIn ? "pointer" : "default",
                                }}
                              >
                                {isVip ? <span className="vip-nick-frame">{nick}</span> : nick}
                                {isVip && <img src="/vip-logo.png" className="vip-logo-glow" alt="VIP" width={16} height={16} loading="lazy" />}
                                {vis?.role === "moderator" && <span style={{ fontSize: "12px" }}>👤</span>}
                                {vis?.role === "administrator" && <span style={{ fontSize: "12px" }}>👑</span>}
                              </span>
                            );
                          })()}
                          <span style={{ fontSize: "11px", color: "#aaa" }}>
                            {formatTime(msg.createdAt)}
                          </span>
                          {msg.username === username && (
                            <MsgTick
                              seen={Object.entries(readReceipts[activeRoom] ?? {}).some(
                                ([u, id]) => u !== username && id >= msg.id
                              )}
                            />
                          )}
                        </div>
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt="resim"
                            style={{ maxWidth: "200px", maxHeight: "200px", borderRadius: "6px", marginTop: "4px", display: "block", border: "1px solid #ddd" }}
                            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                          />
                        ) : gifUrl ? (
                          <img
                            src={gifUrl}
                            alt="gif"
                            style={{ maxWidth: "200px", maxHeight: "160px", borderRadius: "8px", marginTop: "4px", display: "block", border: "1px solid #e0e0e0" }}
                            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                          />
                        ) : vidUrl ? (
                          <video
                            src={vidUrl}
                            controls
                            preload="metadata"
                            style={{ maxWidth: "260px", maxHeight: "220px", borderRadius: "8px", marginTop: "4px", display: "block", border: "1px solid #e0e0e0", background: "#000" }}
                          />
                        ) : (
                          <p
                            className={profileVisuals[msg.username]?.isVip ? "vip-msg-text" : undefined}
                            style={{
                              margin: "1px 0 0",
                              fontSize: profileVisuals[msg.username]?.isVip ? undefined : "13px",
                              wordBreak: "break-word",
                              lineHeight: 1.4,
                              color: profileVisuals[msg.username]?.isVip ? undefined : (profileVisuals[msg.username]?.textColor ? `#${profileVisuals[msg.username].textColor}` : "#111"),
                              fontWeight: profileVisuals[msg.username]?.boldText ? 700 : 400,
                            }}>
                            {msg.text.split(/(@[\w\u00C0-\u024F\u0400-\u04FFğüşöçıİĞÜŞÖÇ]+)/g).map((part, pi) =>
                              /^@/.test(part) ? (
                                <span key={pi} className="at-mention">{part}</span>
                              ) : part
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {/* ── @Mention notification banner ── */}
              {mentionNotice && (
                <div
                  style={{
                    flexShrink: 0, cursor: "pointer",
                    background: "linear-gradient(90deg, #7b2ff7, #a855f7)",
                    color: "white", fontSize: "12px", fontWeight: 600,
                    padding: "5px 10px", display: "flex", alignItems: "center", gap: "8px",
                    boxShadow: "0 -2px 8px rgba(123,47,247,0.35)",
                    animation: "mentionPulse 0.4s ease",
                  }}
                >
                  <span style={{ fontSize: "15px" }}>📣</span>
                  <span style={{ flex: 1 }}>
                    <strong>{mentionNotice}</strong> seni etiketledi — <strong>@{username}</strong>
                  </span>
                  <span
                    onClick={() => setMentionNotice(null)}
                    style={{ fontSize: "16px", opacity: 0.8, lineHeight: 1, padding: "0 2px" }}
                  >×</span>
                </div>
              )}

              {/* ── DM notification banner ── */}
              {dmNotice && (
                <div
                  onClick={() => switchRoom(dmNotice.room)}
                  style={{
                    flexShrink: 0, cursor: "pointer",
                    background: "linear-gradient(90deg, #e91e8c, #9c27b0)",
                    color: "white", fontSize: "12px", fontWeight: 600,
                    padding: "5px 10px", display: "flex", alignItems: "center", gap: "8px",
                    boxShadow: "0 -2px 8px rgba(233,30,140,0.3)",
                    animation: "dmPulse 0.6s ease",
                  }}
                >
                  <span style={{ fontSize: "15px" }}>💬</span>
                  <span style={{ flex: 1 }}>
                    <strong>{dmNotice.otherUser}</strong> sana {dmNotice.count} yeni mesaj gönderdi — aç
                  </span>
                  <span
                    onClick={(e) => { e.stopPropagation(); setDmNotice(null); }}
                    style={{ fontSize: "16px", opacity: 0.8, lineHeight: 1, padding: "0 2px" }}
                  >×</span>
                </div>
              )}

              {/* ── Message input bar (position relative for emoji panel) ── */}
              <div style={{ position: "relative", flexShrink: 0 }}>
                {/* Emoji panel — floats above input bar */}
                {showEmoji && (
                  <EmojiPanel
                    onSelect={(value) => {
                      if (value.startsWith("__gif__:")) {
                        setShowEmoji(false);
                        if (isLoggedIn) {
                          void sendMessage.mutateAsync({ data: { username, text: value, room: activeRoom } });
                        }
                      } else {
                        setMsgText((t) => t + value);
                        inputRef.current?.focus();
                      }
                    }}
                    onClose={() => setShowEmoji(false)}
                  />
                )}

                <div
                  style={{
                    borderTop: "1px solid #d0cce8",
                    backgroundColor: "#dff0fb",
                    backgroundImage: "repeating-linear-gradient(-55deg, transparent, transparent 18px, rgba(135,206,250,0.35) 18px, rgba(135,206,250,0.35) 19px)",
                    padding: "5px 6px 5px 6px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  {/* Top row: full-width text input */}
                  <div style={{
                    display: "flex", alignItems: "center",
                    background: "white", border: "1px solid #ccc",
                    borderRadius: "4px", padding: "0 6px", minWidth: 0, height: "34px",
                  }}>
                    <input
                      ref={inputRef}
                      type="text"
                      value={msgText}
                      onChange={(e) => setMsgText(isCaps ? e.target.value.toUpperCase() : e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder=""
                      style={{
                        flex: 1, border: "none", outline: "none", fontSize: "14px",
                        background: "transparent", color: "#222", minWidth: 0,
                        textTransform: isCaps ? "uppercase" : "none",
                      }}
                    />
                  </div>

                  {/* Bottom toolbar: A | 📷 | ▾  —  😊 | Gönder */}
                  <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    {/* Left tools */}
                    <button
                      onClick={() => { setIsCaps((c) => !c); inputRef.current?.focus(); }}
                      title={isCaps ? "Büyük harf AÇIK — kapat" : "Büyük harf aç"}
                      style={{
                        background: isCaps ? "#3366cc" : "none", border: "none",
                        borderRadius: "3px", cursor: "pointer", fontSize: "15px",
                        color: isCaps ? "white" : "#444", fontWeight: 700,
                        padding: isCaps ? "1px 5px" : "0 2px", transition: "all 0.15s",
                        lineHeight: "22px",
                      }}
                    >
                      A
                    </button>

                    {canSendPhoto && (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingPhoto}
                      style={{
                        background: "none", border: "none", cursor: isUploadingPhoto ? "default" : "pointer",
                        fontSize: "17px", color: isUploadingPhoto ? "#bbb" : "#444",
                        padding: "0 2px", lineHeight: 1,
                      }}
                      title="Fotoğraf gönder"
                    >
                      {isUploadingPhoto ? "⏳" : "📷"}
                    </button>
                    )}

                    <button
                      style={{ background: "none", border: "none", cursor: "pointer", fontSize: "14px", color: "#555", padding: "0 2px", lineHeight: 1 }}
                      title="Daha fazla"
                    >
                      ▾
                    </button>

                    {/* Spacer */}
                    <div style={{ flex: 1 }} />

                    {/* Emoji toggle */}
                    <button
                      onClick={() => setShowEmoji((v) => !v)}
                      style={{
                        background: showEmoji ? "#f0edff" : "none",
                        border: "none", cursor: "pointer", fontSize: "19px",
                        flexShrink: 0, padding: "0 4px", lineHeight: 1, borderRadius: "4px",
                      }}
                      title="Emoji"
                    >
                      😊
                    </button>

                    {/* Gönder */}
                    <button
                      onClick={handleSend}
                      disabled={sendMessage.isPending || !msgText.trim()}
                      style={{
                        background: "linear-gradient(135deg, #7b4fc9, #5533aa)",
                        color: "white", border: "none", borderRadius: "18px",
                        padding: "0 16px", height: "30px", fontSize: "14px",
                        fontWeight: 700, cursor: "pointer", flexShrink: 0,
                        opacity: !msgText.trim() ? 0.6 : 1, whiteSpace: "nowrap",
                        letterSpacing: "0.3px",
                      }}
                    >
                      Gönder
                    </button>
                  </div>

                  {/* Hidden file input — real upload */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file || !isLoggedIn) return;
                      // Client-side 1-minute video duration cap (VIP feature requirement)
                      if (file.type.startsWith("video/")) {
                        const duration = await new Promise<number>((resolve) => {
                          const v = document.createElement("video");
                          v.preload = "metadata";
                          v.onloadedmetadata = () => resolve(v.duration || 0);
                          v.onerror = () => resolve(0);
                          v.src = URL.createObjectURL(file);
                        });
                        if (duration > 61) {
                          alert("Video en fazla 1 dakika olabilir.");
                          return;
                        }
                      }
                      setIsUploadingPhoto(true);
                      try {
                        const form = new FormData();
                        form.append("image", file);
                        const res = await fetch("/api/upload", { method: "POST", credentials: "include", body: form });
                        if (!res.ok) {
                          const err = await res.json().catch(() => ({})) as { error?: string };
                          throw new Error(err.error ?? "upload failed");
                        }
                        const { url, mime } = await res.json() as { url: string; mime?: string };
                        const marker = (mime ?? file.type).startsWith("video/") ? "__vid__" : "__img__";
                        await sendMessage.mutateAsync({ data: { username, text: `${marker}:${url}`, room: activeRoom } });
                      } catch (err) {
                        alert(err instanceof Error ? err.message : "Dosya yüklenemedi. Lütfen tekrar deneyin.");
                      } finally {
                        setIsUploadingPhoto(false);
                      }
                    }}
                  />
                </div>
              </div>
            </>
          ) : (
            /* ── Logged-out view ── */
            <>
              <div style={{ flex: 1, minHeight: 0, overflow: "hidden", padding: "8px 8px 0" }}>
                <div className="welcome-card-full">
                  <MainPageWelcome />
                  <p style={{ color: "#cc0000", fontWeight: 700, fontSize: "13px", margin: "0 0 12px" }}>
                    Giriş yasaktır Siz chata giriş<br />yapmak zorundasınız
                  </p>
                  <div className="admin-notice">
                    <p style={{ margin: "0 0 3px", fontWeight: 800, fontSize: "13px" }}>Dilek Ve Şikayetler İçin..!</p>
                    <p style={{ margin: "0 0 3px", fontSize: "12px", fontWeight: 600 }}>Tek Tabanca · Burak</p>
                    <p style={{ margin: 0, fontSize: "12px", fontWeight: 600 }}>Adminlere Ulaşabilirsiniz..</p>
                  </div>
                </div>
              </div>
              <div style={{ flexShrink: 0, padding: "8px" }}>
                <button className="chata-girin-btn" onClick={() => setShowLogin(true)}>
                  Chata girin
                </button>
              </div>
            </>
          )}
        </div>

        {/* ── RIGHT: Users panel ── */}
        <div
          style={{
            flexShrink: 0,
            width: `${PANEL_W}px`,
            display: "flex",
            flexDirection: "column",
            minHeight: 0,
            padding: "4px 4px 4px 0",
          }}
        >
          <div
            className="users-panel"
            style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}
          >
            {/* Search (only when logged in) */}
            {isLoggedInView && (
              <div style={{ padding: "4px", borderBottom: "1px solid rgba(0,0,0,0.15)", flexShrink: 0 }}>
                <input
                  className="nik-input"
                  placeholder="Nik arama"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
            )}

            <div className="chat-scroll" style={{ flex: 1, overflowY: "auto", padding: "4px 2px" }}>
              {/* Radyo kaldırıldı — yerini Sesli/Görüntülü Sohbet Odaları aldı (profile bar üstündeki butonlar) */}
              {false && (
                <div
                  style={{
                    padding: "5px 4px 4px",
                    borderBottom: "1px solid rgba(0,0,0,0.1)",
                    marginBottom: "3px",
                    background: musicPlaying ? "rgba(255,200,50,0.18)" : "rgba(255,255,255,0.06)",
                    borderRadius: "4px",
                  }}
                >
                  {/* Header row */}
                  <div style={{ display: "flex", alignItems: "center", gap: "3px", marginBottom: "4px" }}>
                    <span style={{ fontSize: "12px", flexShrink: 0 }}>🎵</span>
                    <span style={{ flex: 1, fontSize: "9px", fontWeight: 700, color: musicPlaying ? "#e67e00" : "#aaa", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {STATION_LIST.find((s) => s.key === currentStation)?.name ?? "Müzik"}
                    </span>
                    {musicError && <span style={{ fontSize: "9px", color: "#e53935" }} title="Bağlantı hatası">⚠</span>}
                  </div>
                  {/* Controls */}
                  <div style={{ display: "flex", gap: "3px", marginBottom: showStationList ? "4px" : 0 }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (musicPlaying) { setMusicPlaying(false); }
                        else { setMusicError(false); setMusicPlaying(true); }
                      }}
                      style={{ flex: 2, border: "none", borderRadius: "3px", padding: "3px 0", fontSize: "9px", fontWeight: 700, cursor: "pointer", background: musicPlaying ? "#e53935" : "#43a047", color: "white" }}
                    >
                      {musicPlaying ? "⏹ Durdur" : "▶ Başlat"}
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setShowStationList((v) => !v); }}
                      style={{ flex: 1, border: "none", borderRadius: "3px", padding: "3px 0", fontSize: "9px", fontWeight: 700, cursor: "pointer", background: showStationList ? "#1a73e8" : "#666", color: "white" }}
                      title="İstasyon listesi"
                    >
                      ☰
                    </button>
                  </div>
                  {/* Station list dropdown */}
                  {showStationList && (
                    <div style={{ borderRadius: "4px", overflow: "hidden", border: "1px solid rgba(255,255,255,0.15)" }}>
                      {STATION_LIST.map((s) => (
                        <div
                          key={s.key}
                          onClick={(e) => {
                            e.stopPropagation();
                            const isNew = s.key !== currentStation;
                            setCurrentStation(s.key);
                            setShowStationList(false);
                            if (!musicPlaying) {
                              setMusicError(false);
                              setMusicPlaying(true);
                            } else if (isNew) {
                              setMusicPlaying(false);
                              setTimeout(() => { setMusicError(false); setMusicPlaying(true); }, 80);
                            }
                          }}
                          style={{
                            display: "flex", alignItems: "center", gap: "4px",
                            padding: "5px 6px", cursor: "pointer",
                            background: currentStation === s.key ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.07)",
                            borderBottom: "1px solid rgba(0,0,0,0.06)",
                          }}
                        >
                          <span style={{ fontSize: "11px", flexShrink: 0 }}>{s.flag}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: "9px", fontWeight: currentStation === s.key ? 700 : 500, color: currentStation === s.key ? "#ffcc00" : "rgba(255,255,255,0.85)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.name}</div>
                            <div style={{ fontSize: "8px", color: "rgba(255,255,255,0.45)" }}>{s.genre}</div>
                          </div>
                          {currentStation === s.key && <span style={{ fontSize: "8px", color: "#66bb6a" }}>●</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {isLoggedInView
                ? sortedUsers.map((user) => {
                    const isOwn = user.username === username;
                    return (
                      <div
                        key={user.id}
                        onClick={(e) => {
                          if (!isLoggedIn) return;
                          handleOpenUserMenu(e, user.username);
                        }}
                        className={mentionedUsers.has(user.username) ? "mention-glow" : ""}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "5px 4px",
                          cursor: "pointer",
                          borderRadius: "4px",
                          fontSize: "12px",
                          transition: "background 0.15s",
                          opacity: blockedUsers.has(user.username) ? 0.45 : 1,
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.4)")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "")}
                      >
                        <StatusIcon status={(user as User).status ?? "online"} size={16} />
                        {(() => {
                          const vis = profileVisuals[user.username];
                          const role = (user as User).role ?? vis?.role ?? "user";
                          const isVip = vis?.isVip ?? (user as User & { isVip?: boolean }).isVip ?? false;
                          const nameNode = (
                            <span
                              className={isVip ? "vip-nick-gold" : undefined}
                              style={{
                                color: isVip ? undefined : (isOwn ? "#2e7d32" : (vis?.nickColor ? `#${vis.nickColor}` : "#111")),
                                fontWeight: isVip ? 800 : (isOwn ? 700 : (vis?.boldNick ? 700 : 400)),
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                wordBreak: "break-word",
                              }}
                            >
                              {user.username}
                            </span>
                          );
                          return (
                            <span style={{
                              flex: 1, minWidth: 0, fontSize: "11px", lineHeight: 1.3,
                              display: "inline-flex", alignItems: "center", gap: 3,
                              overflow: "hidden",
                            }}>
                              {isVip ? <span className="vip-nick-frame">{nameNode}</span> : nameNode}
                              {isVip && <img src="/vip-logo.png" className="vip-logo-glow" alt="VIP" width={14} height={14} loading="lazy" />}
                              {role === "moderator" && <span style={{ fontSize: "11px" }}>👤</span>}
                              {role === "administrator" && <span style={{ fontSize: "11px" }}>👑</span>}
                            </span>
                          );
                        })()}
                      </div>
                    );
                  })
                : null}
            </div>

            {/* Footer */}
            {isLoggedInView && (
              <div style={{
                flexShrink: 0, borderTop: "1px solid rgba(0,0,0,0.15)",
                background: "rgba(255,255,255,0.2)", padding: "2px 6px", fontSize: "11px", color: "#555",
              }}>
                {onlineUsers.length} online
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Menu drawer */}
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />

      {/* ── Context menu (right-click on message) ── */}
      {ctxMenu && (
        <>
          {/* backdrop */}
          <div
            style={{ position: "fixed", inset: 0, zIndex: 999 }}
            onClick={() => setCtxMenu(null)}
          />
          {/* menu box */}
          <div
            style={{
              position: "fixed",
              left: Math.min(ctxMenu.x, window.innerWidth - 160),
              top: Math.min(ctxMenu.y, window.innerHeight - 90),
              zIndex: 1000,
              background: "white",
              border: "1px solid #ccc",
              borderRadius: "6px",
              boxShadow: "0 4px 16px rgba(0,0,0,0.18)",
              overflow: "hidden",
              minWidth: "140px",
            }}
          >
            {/* Only show delete if it's own message */}
            {ctxMenu.msgUsername === username && (
              <button
                onClick={async () => {
                  setCtxMenu(null);
                  try {
                    await fetch(`/api/messages/${ctxMenu.msgId}`, {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ username }),
                    });
                    queryClient.setQueryData(
                      getGetMessagesQueryKey({ room: ROOM }),
                      (old: Msg[]) => (old ?? []).filter((m) => m.id !== ctxMenu.msgId)
                    );
                  } catch {}
                }}
                style={{
                  display: "block", width: "100%", padding: "11px 16px",
                  textAlign: "left", background: "none", border: "none",
                  cursor: "pointer", fontSize: "14px", color: "#cc2200", fontWeight: 600,
                  borderBottom: "1px solid #f0f0f0",
                }}
              >
                Seçileni sil
              </button>
            )}
            <button
              onClick={() => setCtxMenu(null)}
              style={{
                display: "block", width: "100%", padding: "11px 16px",
                textAlign: "left", background: "none", border: "none",
                cursor: "pointer", fontSize: "14px", color: "#444",
              }}
            >
              İptal
            </button>
          </div>
        </>
      )}

      {/* VIP modal */}
      {showVIP && <VIPModal onClose={() => setShowVIP(false)} />}

      {/* Gold modal */}
      {showGold && <GoldModal onClose={() => setShowGold(false)} />}

      {/* Account modal */}
      {showAccount && (
        <AccountModal
          onClose={() => setShowAccount(false)}
          userEmail={googleUser?.email}
          onOpenAdmin={() => setShowAdmin(true)}
        />
      )}

      {/* Admin panel modal */}
      {showAdmin && <AdminModal onClose={() => setShowAdmin(false)} />}

      {/* Mod action toast */}
      {modToast && (
        <div style={{
          position: "fixed", bottom: "80px", left: "50%", transform: "translateX(-50%)",
          zIndex: 9000, background: modToast.startsWith("✅") ? "#1b5e20" : "#b71c1c",
          color: "white", borderRadius: "8px", padding: "10px 20px",
          fontSize: "14px", fontWeight: 600, boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
          maxWidth: "90vw", textAlign: "center", pointerEvents: "none",
        }}>
          {modToast}
        </div>
      )}

      {/* Kicked notice */}
      {kickedNotice && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 8000, background: "rgba(0,0,0,0.7)" }} />
          <div style={{ position: "fixed", inset: 0, zIndex: 8001, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
            <div style={{ background: "white", borderRadius: "12px", padding: "32px 28px", maxWidth: "380px", width: "100%", textAlign: "center", boxShadow: "0 8px 40px rgba(0,0,0,0.4)" }}>
              <div style={{ fontSize: "52px", marginBottom: "12px" }}>🚪</div>
              <h2 style={{ margin: "0 0 10px", color: "#e67e00", fontSize: "20px" }}>Sohbetten Kovuldunuz</h2>
              <p style={{ color: "#555", fontSize: "14px", margin: "0 0 24px" }}>
                Bir moderatör veya yönetici tarafından sohbetten çıkarıldınız.
              </p>
              <button
                onClick={() => { setKickedNotice(false); setShowLogin(true); }}
                style={{ background: "#e67e00", color: "white", border: "none", borderRadius: "8px", padding: "11px 28px", fontSize: "15px", fontWeight: 700, cursor: "pointer" }}
              >Yeniden Gir</button>
            </div>
          </div>
        </>
      )}

      {/* Banned notice */}
      {bannedNotice && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 8000, background: "rgba(0,0,0,0.75)" }} />
          <div style={{ position: "fixed", inset: 0, zIndex: 8001, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
            <div style={{ background: "white", borderRadius: "12px", padding: "32px 28px", maxWidth: "400px", width: "100%", textAlign: "center", boxShadow: "0 8px 40px rgba(0,0,0,0.4)" }}>
              <div style={{ fontSize: "52px", marginBottom: "12px" }}>🚫</div>
              <h2 style={{ margin: "0 0 10px", color: "#d32f2f", fontSize: "20px" }}>Banlandınız</h2>
              {bannedNotice.reason && (
                <p style={{ color: "#555", fontSize: "14px", margin: "0 0 8px" }}>
                  <strong>Sebep:</strong> {bannedNotice.reason}
                </p>
              )}
              <p style={{ color: bannedNotice.expiresAt ? "#c62828" : "#555", fontSize: "14px", margin: "0 0 24px", fontWeight: bannedNotice.expiresAt ? 600 : 400 }}>
                {bannedNotice.expiresAt
                  ? `Ban bitiş: ${new Date(bannedNotice.expiresAt).toLocaleString("tr-TR")}`
                  : "Bu ban süresizdir."}
              </p>
              <button
                onClick={() => setBannedNotice(null)}
                style={{ background: "#757575", color: "white", border: "none", borderRadius: "8px", padding: "11px 28px", fontSize: "15px", cursor: "pointer" }}
              >Kapat</button>
            </div>
          </div>
        </>
      )}

      {/* Ban modal */}
      {showBanModal && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 5000, background: "rgba(0,0,0,0.5)" }} onClick={() => setShowBanModal(false)} />
          <div style={{ position: "fixed", inset: 0, zIndex: 5001, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
            <div style={{ background: "white", borderRadius: "10px", padding: "24px", width: "100%", maxWidth: "400px", boxShadow: "0 8px 40px rgba(0,0,0,0.3)" }}>
              <h3 style={{ margin: "0 0 16px", fontSize: "17px", color: "#d32f2f" }}>🚫 Ban: {banTarget}</h3>
              <div style={{ marginBottom: "14px" }}>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#555", marginBottom: "8px" }}>Ban Süresi:</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {[
                    { val: "5min",     label: "5 Dakika" },
                    { val: "30min",    label: "30 Dakika" },
                    { val: "1hour",    label: "1 Saat" },
                    { val: "24hours",  label: "24 Saat" },
                    { val: "48hours",  label: "48 Saat" },
                    { val: "permanent",label: "Süresiz" },
                  ].map(({ val, label }) => (
                    <button
                      key={val}
                      onClick={() => setBanDuration(val)}
                      style={{
                        padding: "6px 12px", borderRadius: "5px", fontSize: "13px", cursor: "pointer",
                        border: banDuration === val ? "2px solid #d32f2f" : "1px solid #ccc",
                        background: banDuration === val ? "#fdecea" : "white",
                        fontWeight: banDuration === val ? 700 : 400,
                        color: banDuration === val ? "#d32f2f" : "#333",
                      }}
                    >{label}</button>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: "18px" }}>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#555", marginBottom: "6px" }}>Sebep (isteğe bağlı):</div>
                <input
                  type="text"
                  value={banReason}
                  onChange={e => setBanReason(e.target.value)}
                  placeholder="Ban sebebini yazın…"
                  style={{ width: "100%", padding: "9px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>
              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  onClick={() => void banUser()}
                  style={{ flex: 1, background: "#d32f2f", color: "white", border: "none", borderRadius: "6px", padding: "10px", fontSize: "15px", fontWeight: 700, cursor: "pointer" }}
                >Banla</button>
                <button
                  onClick={() => { setShowBanModal(false); setBanReason(""); }}
                  style={{ flex: 1, background: "#f5f5f5", color: "#555", border: "1px solid #ddd", borderRadius: "6px", padding: "10px", fontSize: "15px", cursor: "pointer" }}
                >İptal</button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* User / Message popup — unified for all users */}
      {targetMenu && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 2000 }} onClick={() => setTargetMenu(null)} />
          <div style={{
            position: "fixed",
            left: Math.min(targetMenu.x, window.innerWidth - 185),
            top: Math.min(targetMenu.y, window.innerHeight - 175),
            zIndex: 2001,
            background: "white",
            border: "1px solid #d0c8e8",
            borderRadius: "10px",
            boxShadow: "0 8px 32px rgba(100,60,180,0.18)",
            minWidth: "175px",
            overflow: "hidden",
          }}>
            {/* Header with photo + name */}
            <div style={{ padding: "10px 14px 8px", borderBottom: "1px solid #eee", background: "linear-gradient(135deg,#f8f4ff,#f0ecff)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <UserAvatar
                  name={targetMenu.uname}
                  photoUrl={targetMenu.photoUrl}
                  size={38}
                  square={false}
                />
                <span style={{ fontSize: "13px", fontWeight: 700, color: targetMenu.isOwn ? "#2e7d32" : "#5533aa", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100px" }}>
                  {targetMenu.uname}
                </span>
              </div>
            </div>
            {/* @Bahset */}
            <button
              onClick={() => {
                setMsgText((t) => `@${targetMenu.uname} ${t}`);
                setTargetMenu(null);
                inputRef.current?.focus();
              }}
              style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 14px", background: "none", border: "none", cursor: "pointer", fontSize: "13px", color: "#222", textAlign: "left" }}
              onMouseEnter={e => (e.currentTarget.style.background = "#f5f0ff")}
              onMouseLeave={e => (e.currentTarget.style.background = "")}
            >
              <span style={{ fontSize: "15px", color: "#5533aa", fontWeight: 700, width: "18px", textAlign: "center" }}>@</span>
              Bahset
            </button>
            {/* Gizli — only for other users, not if blocked */}
            {!targetMenu.isOwn && !blockedUsers.has(targetMenu.uname) && (
              <button
                onClick={() => openPrivateChat(targetMenu.uname)}
                style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 14px", background: "none", border: "none", cursor: "pointer", fontSize: "13px", color: "#222", textAlign: "left" }}
                onMouseEnter={e => (e.currentTarget.style.background = "#f5f0ff")}
                onMouseLeave={e => (e.currentTarget.style.background = "")}
              >
                <span style={{ width: "16px", height: "16px", borderRadius: "50%", background: "#e91e8c", display: "inline-block", flexShrink: 0 }} />
                Gizli
              </button>
            )}
            {/* Engelle / Engeli kaldır — only for other users */}
            {!targetMenu.isOwn && (
              <button
                onClick={() => blockedUsers.has(targetMenu.uname) ? unblockUser(targetMenu.uname) : blockUser(targetMenu.uname)}
                style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 14px", background: "none", border: "none", cursor: "pointer", fontSize: "13px", color: "#e53935", textAlign: "left" }}
                onMouseEnter={e => (e.currentTarget.style.background = "#fff0f0")}
                onMouseLeave={e => (e.currentTarget.style.background = "")}
              >
                <span style={{ width: "16px", height: "16px", borderRadius: "50%", background: blockedUsers.has(targetMenu.uname) ? "#aaa" : "#e53935", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="white"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15H9V8h2v9zm4 0h-2V8h2v9z"/></svg>
                </span>
                {blockedUsers.has(targetMenu.uname) ? "Engeli kaldır" : "Engelle"}
              </button>
            )}
            {/* Ban / Kov — visible to mods & admins, NOT against admins */}
            {(() => {
              const myRole = (onlineUsers as unknown as User[]).find(u => u.username === username)?.role
                ?? profileVisuals[username]?.role ?? "user";
              const canMod = myRole === "moderator" || myRole === "administrator";
              const targetRole = (onlineUsers as unknown as User[]).find(u => u.username === targetMenu.uname)?.role
                ?? profileVisuals[targetMenu.uname]?.role ?? "user";
              const canAct = !targetMenu.isOwn && canMod && targetRole !== "administrator"
                && (myRole === "administrator" || targetRole === "user");
              return canAct ? (
                <>
                  <button
                    onClick={() => { setTargetMenu(null); setBanTarget(targetMenu.uname); setBanDuration("24hours"); setShowBanModal(true); }}
                    style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 14px", background: "none", border: "none", cursor: "pointer", fontSize: "13px", color: "#d32f2f", textAlign: "left", fontWeight: 600 }}
                    onMouseEnter={e => (e.currentTarget.style.background = "#ffeaea")}
                    onMouseLeave={e => (e.currentTarget.style.background = "")}
                  >
                    <span style={{ width: "16px", height: "16px", borderRadius: "3px", background: "#d32f2f", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: "10px", color: "white", fontWeight: 700 }}>B</span>
                    Ban
                  </button>
                  <button
                    onClick={() => void kickUser(targetMenu.uname)}
                    style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 14px", background: "none", border: "none", cursor: "pointer", fontSize: "13px", color: "#e67e00", textAlign: "left", fontWeight: 600 }}
                    onMouseEnter={e => (e.currentTarget.style.background = "#fff8e1")}
                    onMouseLeave={e => (e.currentTarget.style.background = "")}
                  >
                    <span style={{ width: "16px", height: "16px", borderRadius: "3px", background: "#e67e00", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: "10px", color: "white", fontWeight: 700 }}>K</span>
                    Kov
                  </button>
                </>
              ) : null;
            })()}
            {/* Profil */}
            <button
              onClick={() => {
                setTargetMenu(null);
                if (targetMenu.isOwn) setShowProfile(true);
                else setViewProfile({ username: targetMenu.uname });
              }}
              style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 14px", background: "none", border: "none", cursor: "pointer", fontSize: "13px", color: "#222", textAlign: "left" }}
              onMouseEnter={e => (e.currentTarget.style.background = "#f5f0ff")}
              onMouseLeave={e => (e.currentTarget.style.background = "")}
            >
              <span style={{ width: "16px", height: "16px", borderRadius: "50%", background: "#1a9ee0", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="white"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
              </span>
              Profil
            </button>
          </div>
        </>
      )}

      {/* ── Engellenenler listesi modal ── */}
      {/* ── Üyeler / Members modal ── */}
      {showMembers && <MembersModal onClose={() => setShowMembers(false)} />}

      {/* ── Voice/Video Rooms Panel ── */}
      {roomsPanelKind && username && (
        <RoomsPanel
          kind={roomsPanelKind}
          myUsername={username}
          myIsVip={!!profileVisuals[username]?.isVip}
          sessionId={getStoredSession().sessionId}
          onClose={() => { setRoomsPanelKind(null); setJoinError(null); }}
          onJoin={(roomId) => { void joinRoom(roomId); }}
          refreshSignal={roomsRefreshSignal}
        />
      )}

      {/* Password prompt for entering a protected room */}
      {passwordPrompt && (
        <div style={{ position: "fixed", inset: 0, zIndex: 7000, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ background: "white", borderRadius: "10px", padding: "20px", width: "100%", maxWidth: "320px" }}>
            <h3 style={{ margin: "0 0 12px", fontSize: "15px" }}>🔒 Oda Şifresi</h3>
            <input
              type="text"
              autoFocus
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void joinRoom(passwordPrompt.roomId, passwordInput); }}
              placeholder="Şifreyi girin"
              style={{ width: "100%", padding: "8px 10px", border: "1px solid #ccc", borderRadius: "5px", fontSize: "13px", boxSizing: "border-box", marginBottom: "10px" }}
            />
            {joinError && <p style={{ color: "#d32f2f", fontSize: "12px", margin: "4px 0" }}>{joinError}</p>}
            <div style={{ display: "flex", gap: "8px" }}>
              <button onClick={() => { setPasswordPrompt(null); setPasswordInput(""); setJoinError(null); }} style={{ flex: 1, padding: "8px", border: "1px solid #ccc", background: "white", borderRadius: "5px", cursor: "pointer", fontWeight: 600 }}>İptal</button>
              <button onClick={() => void joinRoom(passwordPrompt.roomId, passwordInput)} disabled={joiningRoom} style={{ flex: 1, padding: "8px", border: "none", background: "#1976d2", color: "white", borderRadius: "5px", cursor: "pointer", fontWeight: 600 }}>Katıl</button>
            </div>
          </div>
        </div>
      )}

      {joinError && !passwordPrompt && (
        <div style={{ position: "fixed", top: "20px", left: "50%", transform: "translateX(-50%)", zIndex: 8000, background: "#c62828", color: "white", padding: "10px 16px", borderRadius: "6px", fontSize: "13px", boxShadow: "0 4px 12px rgba(0,0,0,0.3)" }}>
          ⚠️ {joinError}
          <button onClick={() => setJoinError(null)} style={{ marginLeft: "10px", background: "transparent", border: "none", color: "white", cursor: "pointer", fontSize: "16px" }}>×</button>
        </div>
      )}

      {/* ── Room view (in-room WebRTC) ── */}
      {currentRoom && username && (
        <RoomView
          room={currentRoom}
          initialMembers={currentRoom.initialMembers}
          myUsername={username}
          sessionId={getStoredSession().sessionId}
          sendWs={sendWs}
          registerListener={registerRoomListener}
          onLeave={() => { setCurrentRoom(null); setRoomsRefreshSignal((n) => n + 1); }}
        />
      )}

      {/* ── Cinema Room (watch party) ── */}
      {showCinema && username && (
        <CinemaRoom
          myUsername={username}
          myRole={myOwnRole}
          profileVisuals={profileVisuals}
          cinemaState={cinemaState}
          cinemaMessages={cinemaMessages}
          currentVideo={currentYtVideo}
          sendWs={sendWs}
          onPickVideo={() => setShowYoutube(true)}
          onClose={() => setShowCinema(false)}
          lastCinemaReaction={lastCinemaReaction}
          lastCinemaControl={lastCinemaControl}
          onlineUsernames={(onlineUsers as User[]).map(u => u.username)}
        />
      )}

      {/* ── YouTube panel (persistent so video keeps playing while panel closed).
              When cinema is open it owns the iframe, so only render the panel for search. ── */}
      {(showYoutube || (currentYtVideo && !showCinema)) && (
        <YouTubePanel
          open={showYoutube}
          currentVideo={currentYtVideo}
          onClosePanel={() => setShowYoutube(false)}
          onPlay={(v) => setCurrentYtVideo(v)}
          onStop={() => setCurrentYtVideo(null)}
          onExpand={() => setShowYoutube(true)}
        />
      )}

      {showBlockList && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(0,0,0,0.35)" }} onClick={() => setShowBlockList(false)} />
          <div style={{
            position: "fixed", inset: 0, zIndex: 3001,
            display: "flex", alignItems: "flex-start", justifyContent: "center",
            paddingTop: "0",
          }}>
            <div style={{
              width: "100%", maxWidth: "480px", height: "100%", maxHeight: "100dvh",
              background: "white", overflow: "hidden", display: "flex", flexDirection: "column",
            }}>
              {/* Header bar */}
              <div style={{ background: "#5bc0de", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ color: "white", fontSize: "16px", fontWeight: 400 }}> </span>
              </div>
              {/* Content */}
              <div style={{ padding: "20px 16px", flex: 1, overflowY: "auto" }}>
                <h2 style={{ fontSize: "20px", fontWeight: 400, margin: "0 0 6px", color: "#333" }}>Engellenenler listesi</h2>
                <p style={{ fontSize: "14px", color: "#555", margin: "0 0 16px" }}>
                  Bu sohbette engellediğiniz kullanıcıların listesini yönetebilirsiniz.
                </p>
                {blockedUsers.size > 0 && (
                  <button
                    onClick={() => { void clearAllBlocks(); }}
                    style={{
                      background: "#f0a500", color: "white", border: "none",
                      padding: "8px 18px", borderRadius: "4px", fontSize: "14px",
                      cursor: "pointer", fontWeight: 600, marginBottom: "16px",
                    }}
                  >
                    Hepsini temizle
                  </button>
                )}
                {blockedUsers.size === 0 ? (
                  <p style={{ color: "#999", fontSize: "14px", textAlign: "center", marginTop: "40px" }}>
                    Engellediğiniz kullanıcı bulunmuyor.
                  </p>
                ) : (
                  <div style={{ border: "1px solid #e0e0e0", borderRadius: "4px", overflow: "hidden" }}>
                    {[...blockedUsers].map((uname, i) => (
                      <div key={uname} style={{
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        padding: "12px 16px",
                        background: i % 2 === 0 ? "white" : "#fafafa",
                        borderBottom: i < blockedUsers.size - 1 ? "1px solid #eee" : "none",
                      }}>
                        <span style={{ fontSize: "15px", color: "#333", fontWeight: 500 }}>
                          {uname.length > 12 ? uname.slice(0, 12) + "..." : uname}
                        </span>
                        <button
                          onClick={() => { void unblockUser(uname); }}
                          style={{
                            background: "#d9534f", color: "white", border: "none",
                            padding: "6px 14px", borderRadius: "4px", fontSize: "13px",
                            cursor: "pointer", fontWeight: 500,
                          }}
                        >
                          Yoksaymayı kaldır
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Close button */}
              <div style={{ padding: "12px 16px", borderTop: "1px solid #eee" }}>
                <button
                  onClick={() => setShowBlockList(false)}
                  style={{
                    width: "100%", padding: "10px", background: "#eee",
                    border: "none", borderRadius: "4px", cursor: "pointer",
                    fontSize: "14px", color: "#555",
                  }}
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Profile modal — own */}
      {showProfile && (
        <ProfileModal
          onClose={() => setShowProfile(false)}
          username={username}
          onDeleteAccount={() => { setIsLoggedInView(false); sessionStorage.clear(); }}
          onVisualsRefresh={() => {
            fetch("/api/profile/visuals")
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => { if (data) setProfileVisuals(data as typeof profileVisuals); })
              .catch(() => {});
          }}
        />
      )}

      {/* Profile modal — view other user */}
      {viewProfile && (
        <ProfileModal
          onClose={() => setViewProfile(null)}
          username={viewProfile.username}
          viewUsername={viewProfile.username}
        />
      )}

      {/* Recovered notice */}
      {recoveredNotice && (
        <div style={{
          position: "fixed", bottom: "24px", left: "50%", transform: "translateX(-50%)",
          zIndex: 9999, background: "#2e7d32", color: "white", padding: "14px 24px",
          borderRadius: "8px", fontSize: "15px", fontWeight: 600, boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
          maxWidth: "90vw", textAlign: "center",
        }}>
          {recoveredNotice}
        </div>
      )}

      {/* Login modal */}
      {showLogin && (
        <LoginModal
          onClose={() => { setShowLogin(false); setGoogleUser(null); }}
          onJoin={handleJoin}
          googleUser={googleUser}
          onGoogleLogout={async () => {
            await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
            setGoogleUser(null);
            setShowLogin(false);
          }}
        />
      )}
    </div>
  );
}
