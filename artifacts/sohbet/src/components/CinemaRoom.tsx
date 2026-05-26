import { useState, useEffect, useRef, useCallback } from "react";
import type { YtItem } from "./YouTubePanel";

export interface CinemaState {
  members: string[];
  seats: Record<string, string>;
  video: { videoId: string; title: string } | null;
  hands: string[];
  granted: string[];
}

export interface CinemaMsg {
  id: number;
  username: string;
  text: string;
  type: "chat" | "join" | "leave" | "grant" | "hand";
  ts: number;
}

interface ProfileVisual {
  nickColor: string;
  textColor: string;
  boldNick: boolean;
  boldText: boolean;
  isVip: boolean;
  photoUrl?: string | null;
  role?: string;
}

interface FloatingReaction {
  id: number;
  emoji: string;
  x: number;
  delay: number;
}

interface Props {
  myUsername: string;
  myRole: string;
  profileVisuals: Record<string, ProfileVisual>;
  cinemaState: CinemaState;
  cinemaMessages: CinemaMsg[];
  currentVideo: YtItem | null;
  sendWs: (payload: object) => void;
  onPickVideo: () => void;
  onClose: () => void;
  lastCinemaReaction?: { emoji: string; username: string; id: number } | null;
  lastCinemaControl?: { action: string; currentTime: number; isPlaying: boolean; id: number } | null;
  onlineUsernames?: string[];
}

// ── Colors ──────────────────────────────────────────────────────────
const BG      = "#0d0418";
const SIDEBAR = "rgba(11,4,22,0.98)";
const ACCENT  = "#7c3aed";
const ACCENT2 = "#a855f7";
const ROSE    = "#db2777";
const BORDER  = "rgba(124,58,237,0.18)";
const BORDER2 = "rgba(168,85,247,0.35)";
const TEXT    = "#ede9fe";
const DIM     = "rgba(237,233,254,0.55)";
const FAINT   = "rgba(237,233,254,0.28)";

const QUICK_REACTIONS = ["❤️","🔥","👏","😂","😢","😮"];
const ALL_REACTIONS   = [
  ...QUICK_REACTIONS,
  "🫶","🥹","🫠","🤩","😱","💀","❤️‍🔥","🩷","🩵",
  "🎉","🤣","😭","⚡","💥","✨","🙌","💯","🫰","🤌","🫂","👍","🎬","🍿",
];

// ── Small helpers ────────────────────────────────────────────────────
function Avatar({ username, visuals, size }: { username: string; visuals?: ProfileVisual; size: number }) {
  if (visuals?.photoUrl) {
    return <img src={visuals.photoUrl} alt={username}
      style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />;
  }
  const hue = (username.charCodeAt(0) * 37 + (username.charCodeAt(1) || 0) * 17) % 360;
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", flexShrink: 0,
      background: `hsl(${hue},50%,36%)`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.37, fontWeight: 700, color: "#fff", userSelect: "none",
    }}>{username.slice(0,2).toUpperCase()}</div>
  );
}

function fmtTime(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}

// ── Main Component ───────────────────────────────────────────────────
export function CinemaRoom({
  myUsername, myRole, profileVisuals, cinemaState, cinemaMessages,
  currentVideo, sendWs, onPickVideo, onClose,
  lastCinemaReaction, lastCinemaControl,
}: Props) {
  const [chatInput, setChatInput]   = useState("");
  const [volume, setVolume]         = useState(80);
  const [showPicker, setShowPicker] = useState(false);
  const [floaters, setFloaters]     = useState<FloatingReaction[]>([]);
  const [mobileTab, setMobileTab]   = useState<"theater"|"chat">("theater");
  const [isMobile, setIsMobile]     = useState(() => window.innerWidth < 900);
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth);

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const ytRef         = useRef<HTMLIFrameElement>(null);
  const floatId       = useRef(0);
  const chatInputRef  = useRef<HTMLInputElement>(null);

  // ── YouTube sync refs ─────────────────────────────────────────────
  // Tracks the last known current time reported by YouTube (via infoDelivery)
  const ytCurrentTimeRef  = useRef(0);
  // Prevents admin from reacting to its own cinema_control broadcast
  const adminSendingRef   = useRef(false);
  // True once iframe is loaded and ready to receive postMessage commands
  const ytReadyRef        = useRef(false);
  // Queued sync to apply once player is ready
  const pendingSyncRef    = useRef<{ currentTime: number; isPlaying: boolean } | null>(null);
  // The previous YouTube player state (to detect seek: buffering→playing)
  const prevYtStateRef    = useRef(-1);

  const isAdmin   = myRole === "administrator" || myRole === "moderator";
  const mySeat    = Object.entries(cinemaState.seats).find(([,u]) => u === myUsername);
  const mySeatNum = mySeat ? Number(mySeat[0]) : null;
  const handUp    = cinemaState.hands.includes(myUsername);
  const ytId      = currentVideo?.videoId ?? cinemaState.video?.videoId ?? null;
  const ytTitle   = currentVideo?.title    ?? cinemaState.video?.title    ?? null;
  const seated    = Object.keys(cinemaState.seats).length;

  // ── resize listener ──
  useEffect(() => {
    const fn = () => {
      setIsMobile(window.innerWidth < 900);
      setWindowWidth(window.innerWidth);
    };
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);

  // ── auto-scroll chat ──
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [cinemaMessages.length]);

  // ── volume → YouTube ──
  useEffect(() => {
    try {
      ytRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "setVolume", args: [volume] }), "*"
      );
    } catch { /* ignore */ }
  }, [volume]);

  // ── floating reactions ──
  const addFloat = useCallback((emoji: string) => {
    const id = ++floatId.current;
    setFloaters(p => [...p.slice(-18), { id, emoji, x: 5 + Math.random() * 82, delay: Math.random() * 0.3 }]);
    setTimeout(() => setFloaters(p => p.filter(r => r.id !== id)), 3400);
  }, []);

  useEffect(() => {
    if (lastCinemaReaction) addFloat(lastCinemaReaction.emoji);
  }, [lastCinemaReaction?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── YouTube postMessage helper ──
  const ytCmd = useCallback((func: string, args: unknown[] = []) => {
    try {
      ytRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args }), "*"
      );
    } catch { /* ignore */ }
  }, []);

  // ── Apply sync position to YouTube player ──
  const applySync = useCallback((currentTime: number, isPlaying: boolean) => {
    if (!ytReadyRef.current) {
      // Queue it — will fire once iframe sends onReady or onLoad fires
      pendingSyncRef.current = { currentTime, isPlaying };
      return;
    }
    ytCmd("seekTo", [currentTime, true]);
    setTimeout(() => {
      if (isPlaying) ytCmd("playVideo");
      else ytCmd("pauseVideo");
    }, 350);
  }, [ytCmd]);

  // ── Reset state when a new video is loaded ──
  useEffect(() => {
    ytReadyRef.current     = false;
    ytCurrentTimeRef.current = 0;
    prevYtStateRef.current  = -1;
    pendingSyncRef.current  = null;
  }, [ytId]);

  // ── Apply cinema_control from server (non-admin) or initial join sync (all) ──
  useEffect(() => {
    if (!lastCinemaControl || !ytId) return;
    // Admin: ignore the broadcast that came back from our own action
    if (isAdmin && adminSendingRef.current) return;
    applySync(lastCinemaControl.currentTime, lastCinemaControl.isPlaying);
  }, [lastCinemaControl?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── YouTube iframe → window message listener ──
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (!e.data || typeof e.data !== "string") return;
      try {
        const data = JSON.parse(e.data) as Record<string, unknown>;

        // Update current time from periodic infoDelivery (every ~250ms while playing)
        if (data["event"] === "infoDelivery") {
          const info = data["info"] as Record<string, unknown> | null;
          if (info && typeof info["currentTime"] === "number") {
            ytCurrentTimeRef.current = info["currentTime"] as number;
          }
        }

        // Player ready — apply pending sync (if any)
        if (data["event"] === "onReady") {
          ytReadyRef.current = true;
          if (pendingSyncRef.current) {
            const ps = pendingSyncRef.current;
            pendingSyncRef.current = null;
            applySync(ps.currentTime, ps.isPlaying);
          }
        }

        // Admin detects player state changes and broadcasts them
        if (isAdmin && data["event"] === "onStateChange") {
          const state = Number(data["info"]);
          const ct    = ytCurrentTimeRef.current;

          if (state === 1) {
            // Playing (also fires after seek while playing: 3→1)
            adminSendingRef.current = true;
            const action = prevYtStateRef.current === 3 ? "seek" : "play";
            sendWs({ type: "cinema_control", action, currentTime: ct });
            setTimeout(() => { adminSendingRef.current = false; }, 2500);
          } else if (state === 2) {
            // Paused (also fires after seek while paused: 3→2)
            adminSendingRef.current = true;
            const action = prevYtStateRef.current === 3 ? "seek" : "pause";
            sendWs({ type: "cinema_control", action, currentTime: ct });
            setTimeout(() => { adminSendingRef.current = false; }, 2500);
          }
          prevYtStateRef.current = state;
        }
      } catch { /* ignore */ }
    };

    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [isAdmin, sendWs, applySync]);

  // ── On iframe load: set ready, subscribe to YouTube events, apply pending sync ──
  const handleIframeLoad = useCallback(() => {
    // Tell YouTube we're listening — this enables postMessage events
    try {
      ytRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening" }), "*"
      );
    } catch { /* ignore */ }

    // Give player 800ms to initialize, then mark ready and apply sync
    setTimeout(() => {
      ytReadyRef.current = true;
      if (pendingSyncRef.current) {
        const ps = pendingSyncRef.current;
        pendingSyncRef.current = null;
        applySync(ps.currentTime, ps.isPlaying);
      }
    }, 800);
  }, [applySync]);

  // ── Chat / seat / hand / reaction actions ──
  const sendChat = useCallback(() => {
    const t = chatInput.trim(); if (!t) return;
    sendWs({ type: "cinema_chat", text: t });
    setChatInput("");
  }, [chatInput, sendWs]);

  const takeSeat = useCallback((n: number) => {
    const occ = cinemaState.seats[String(n)];
    if (occ && occ !== myUsername) return;
    sendWs({ type: "cinema_seat", seat: occ === myUsername ? 0 : n });
  }, [cinemaState.seats, myUsername, sendWs]);

  const sitOrLeave = useCallback(() => {
    if (mySeatNum !== null) { sendWs({ type: "cinema_seat", seat: 0 }); return; }
    for (let i = 1; i <= 30; i++) {
      if (!cinemaState.seats[String(i)]) { sendWs({ type: "cinema_seat", seat: i }); break; }
    }
  }, [mySeatNum, cinemaState.seats, sendWs]);

  const sendReaction = useCallback((emoji: string) => {
    sendWs({ type: "cinema_reaction", emoji });
    addFloat(emoji);
    setShowPicker(false);
  }, [sendWs, addFloat]);

  const toggleHand = useCallback(() => {
    sendWs({ type: "cinema_hand", raise: !handUp });
  }, [handUp, sendWs]);

  // ── Seat element ──
  const SEAT_PC = 46;
  // Mobile seat size: calculated so 10 seats + 9 gaps fit exactly in screen width
  const SEAT_GAP_MB = 3;
  const SEAT_MB = isMobile
    ? Math.max(26, Math.min(36, Math.floor((windowWidth - 12 - 9 * SEAT_GAP_MB) / 10)))
    : SEAT_PC;

  const SeatEl = ({ num }: { num: number }) => {
    const occ  = cinemaState.seats[String(num)];
    const isMe = occ === myUsername;
    const vis  = occ ? profileVisuals[occ] : undefined;
    const sz   = isMobile ? SEAT_MB : SEAT_PC;

    if (occ) {
      return (
        <button onClick={() => takeSeat(num)} title={occ} style={{
          background: "none", border: "none", cursor: isMe ? "pointer" : "default",
          display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
          padding: 0, minWidth: 0, flexShrink: 0,
        }}>
          <div style={{
            position: "relative", width: sz, height: sz, borderRadius: "50%",
            border: `2px solid ${isMe ? ACCENT2 : "rgba(124,58,237,0.5)"}`,
            boxShadow: isMe ? `0 0 10px rgba(168,85,247,0.7)` : `0 0 5px rgba(124,58,237,0.25)`,
            overflow: "hidden", flexShrink: 0,
          }}>
            {vis?.photoUrl
              ? <img src={vis.photoUrl} alt={occ} style={{ width:"100%", height:"100%", objectFit:"cover" }} />
              : <div style={{
                  width:"100%", height:"100%",
                  background: `hsl(${(occ.charCodeAt(0)*37+(occ.charCodeAt(1)||0)*17)%360},48%,36%)`,
                  display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize: sz * 0.34, fontWeight: 700, color: "#fff",
                }}>{occ.slice(0,2).toUpperCase()}</div>
            }
            {isMe && (
              <div style={{
                position: "absolute", bottom: 0, right: 0,
                width: 12, height: 12, borderRadius: "50%", background: "#22c55e",
                border: "1.5px solid #0d0418", display:"flex", alignItems:"center", justifyContent:"center", fontSize: 7,
              }}>✓</div>
            )}
          </div>
          {!isMobile && (
            <span style={{
              fontSize: 9, color: isMe ? ACCENT2 : DIM, fontWeight: isMe ? 700 : 400,
              maxWidth: SEAT_PC, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap",
            }}>{occ.length > 6 ? occ.slice(0,5)+"…" : occ}</span>
          )}
        </button>
      );
    }

    return (
      <button onClick={() => takeSeat(num)} title={`Koltuk ${num}`} style={{
        width: sz, height: sz, borderRadius: "50%",
        border: `1.5px solid rgba(124,58,237,0.28)`,
        background: "rgba(124,58,237,0.05)",
        cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: isMobile ? 10 : 11, color: FAINT, fontWeight: 600,
        transition: "all .15s", flexShrink: 0,
      }}
      onTouchStart={e => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(124,58,237,0.22)"; }}
      onTouchEnd={e =>   { (e.currentTarget as HTMLButtonElement).style.background = "rgba(124,58,237,0.05)"; }}
      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(124,58,237,0.18)"; (e.currentTarget as HTMLButtonElement).style.color = DIM; }}
      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(124,58,237,0.05)"; (e.currentTarget as HTMLButtonElement).style.color = FAINT; }}
      >{num}</button>
    );
  };

  // ═══════════════════════════════════════════════════════════════════
  // ── VIDEO PLAYER BLOCK ──
  // ═══════════════════════════════════════════════════════════════════
  const videoBlock = (
    <div style={{
      width: "100%", position: "relative", flexShrink: 0, background: "#000",
      height: isMobile ? `${Math.round(windowWidth * 0.5625)}px` : "min(42vh,420px)",
    }}>
      {ytId ? (
        <>
          <iframe
            ref={ytRef}
            key={ytId}
            src={`https://www.youtube.com/embed/${ytId}?enablejsapi=1&rel=0&modestbranding=1&controls=${isAdmin ? 1 : 0}&disablekb=${isAdmin ? 0 : 1}`}
            allow="autoplay; fullscreen"
            allowFullScreen
            onLoad={handleIframeLoad}
            style={{ width:"100%", height:"100%", border:"none", display:"block" }}
            title={ytTitle ?? "YouTube"}
          />

          {/* Non-admin overlay: blocks all YouTube UI interaction */}
          {!isAdmin && (
            <div style={{
              position: "absolute", inset: 0, zIndex: 2,
              background: "transparent", cursor: "default",
              // Allow two-finger scroll on mobile but block taps
              touchAction: "none",
            }}
              onClick={e => e.preventDefault()}
              onContextMenu={e => e.preventDefault()}
            />
          )}

          {/* Floating reactions overlay (above the blocker) */}
          <div style={{ position:"absolute", inset:0, pointerEvents:"none", overflow:"hidden", zIndex: 3 }}>
            {floaters.map(r => (
              <div key={r.id} style={{
                position:"absolute", bottom:"10%", left:`${r.x}%`,
                fontSize: 28, lineHeight: 1,
                animation: `cinFloat 3.2s ease-out forwards`,
                animationDelay: `${r.delay}s`,
              }}>{r.emoji}</div>
            ))}
          </div>

          {/* Admin indicator badge */}
          {isAdmin && (
            <div style={{
              position: "absolute", top: 8, left: 8, zIndex: 4,
              background: `linear-gradient(135deg,${ACCENT},${ROSE})`,
              borderRadius: 8, padding: "3px 9px",
              fontSize: 11, fontWeight: 800, color: "#fff",
              display: "flex", alignItems: "center", gap: 5,
            }}>🎬 Kontrol Sende</div>
          )}
        </>
      ) : (
        <div style={{
          width:"100%", height:"100%", display:"flex", flexDirection:"column",
          alignItems:"center", justifyContent:"center",
          background:"linear-gradient(135deg,#1a0735,#0d0418)", gap: 12,
          cursor: isAdmin ? "pointer" : "default",
        }} onClick={isAdmin ? onPickVideo : undefined}>
          <div style={{ fontSize: 38 }}>🎬</div>
          <div style={{ color: TEXT, fontSize: 14, fontWeight: 700 }}>
            {isAdmin ? "Video seç" : "Admin bir video seçecek"}
          </div>
          {isAdmin && (
            <button onClick={e => { e.stopPropagation(); onPickVideo(); }} style={{
              background: `linear-gradient(135deg,${ACCENT},${ROSE})`,
              border: "none", borderRadius: 10, color: "#fff",
              padding: "9px 22px", fontSize: 13, fontWeight: 700, cursor: "pointer",
            }}>YouTube'dan Seç</button>
          )}
        </div>
      )}
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════
  // ── SEATS BLOCK ──
  // ═══════════════════════════════════════════════════════════════════
  const rows = [[1,2,3,4,5,6,7,8,9,10],[11,12,13,14,15,16,17,18,19,20],[21,22,23,24,25,26,27,28,29,30]];
  const rowGap = isMobile ? SEAT_GAP_MB : 8;

  const seatsBlock = (
    <div className="cin-scroll" style={{
      flex: 1, overflowY: "auto", overflowX: "hidden",
      padding: isMobile ? "6px 0" : "6px 10px",
      display: "flex", flexDirection: "column", gap: isMobile ? 6 : 10,
      background: "linear-gradient(to bottom,rgba(13,4,24,0.5),rgba(26,7,53,0.35))",
    }}>
      <div style={{ textAlign:"center", color: DIM, fontSize: 11, padding: "2px 0 0" }}>
        Oturmak için bir koltuğa tıkla ⌄
      </div>

      {rows.map((row, ri) => (
        <div key={ri} style={{
          display:"flex", justifyContent:"center",
          gap: rowGap, alignItems:"flex-end",
          width: "100%",
        }}>
          {row.map(n => <SeatEl key={n} num={n} />)}
        </div>
      ))}

      {/* Admin hand panel */}
      {isAdmin && cinemaState.hands.length > 0 && (
        <div style={{
          margin:"4px auto", padding:"8px 12px",
          background:"rgba(219,39,119,0.12)", border:`1px solid ${ROSE}`,
          borderRadius: 10, display:"flex", flexDirection:"column", gap: 5,
          maxWidth: 340, width:"100%",
        }}>
          <div style={{ fontSize: 11, color: ROSE, fontWeight: 700 }}>✋ Söz isteği</div>
          {cinemaState.hands.map(u => (
            <div key={u} style={{ display:"flex", alignItems:"center", gap: 8 }}>
              <Avatar username={u} visuals={profileVisuals[u]} size={22} />
              <span style={{ flex: 1, fontSize: 12, color: TEXT }}>{u}</span>
              <button onClick={() => sendWs({ type: "cinema_grant", to: u })} style={{
                background: ROSE, border:"none", borderRadius: 6,
                color:"#fff", padding:"3px 10px", fontSize: 11, fontWeight: 700, cursor:"pointer",
              }}>Söz Ver</button>
            </div>
          ))}
        </div>
      )}

      <div style={{
        height: 2, flexShrink: 0, margin:"0 10px",
        background: `linear-gradient(90deg,transparent,${ACCENT2},${ROSE},${ACCENT2},transparent)`,
        opacity: 0.5, borderRadius: 2,
      }} />
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════
  // ── BOTTOM CONTROLS ──
  // ═══════════════════════════════════════════════════════════════════
  const bottomControls = (
    <div style={{
      display:"flex", alignItems:"center", gap: isMobile ? 6 : 8,
      padding: isMobile ? "0 10px" : "0 14px",
      height: isMobile ? 50 : 52, flexShrink: 0,
      borderTop: `1px solid ${BORDER}`,
      background: "rgba(10,3,20,0.85)", backdropFilter:"blur(8px)",
    }}>
      {/* Volume */}
      <span style={{ fontSize: 13 }}>{volume === 0 ? "🔇" : volume < 40 ? "🔉" : "🔊"}</span>
      <input type="range" min={0} max={100} value={volume}
        onChange={e => setVolume(Number(e.target.value))}
        style={{ width: isMobile ? 60 : 80, accentColor: ACCENT2, cursor:"pointer", flexShrink: 0 }}
      />
      {!isMobile && <span style={{ fontSize: 11, color: DIM, minWidth: 28 }}>{volume}%</span>}

      <div style={{ flex: 1 }} />

      {/* Otur */}
      <button onClick={sitOrLeave} style={{
        background: mySeatNum !== null ? "rgba(219,39,119,0.18)" : `linear-gradient(135deg,${ACCENT},#5b21b6)`,
        border: mySeatNum !== null ? `1px solid ${ROSE}` : "none",
        borderRadius: 9, color: "#fff",
        padding: isMobile ? "6px 10px" : "7px 14px",
        fontSize: isMobile ? 11 : 12, fontWeight: 700, cursor:"pointer",
        display:"flex", alignItems:"center", gap: 5, whiteSpace:"nowrap",
      }}>
        <span>🛋️</span>
        <span>{mySeatNum !== null ? `${mySeatNum}. Koltuk` : "Otur"}</span>
      </button>

      {/* Söz Al */}
      <button onClick={toggleHand} style={{
        background: handUp ? "rgba(219,39,119,0.22)" : "rgba(255,255,255,0.07)",
        border: `1px solid ${handUp ? ROSE : BORDER2}`,
        borderRadius: 9, color: handUp ? ROSE : DIM,
        padding: isMobile ? "6px 10px" : "7px 14px",
        fontSize: isMobile ? 11 : 12, fontWeight: 700, cursor:"pointer",
        display:"flex", alignItems:"center", gap: 5, whiteSpace:"nowrap",
      }}>
        <span>✋</span>
        <span>{isMobile ? "Söz" : (handUp ? "Eli İndir" : "Söz Al")}</span>
      </button>

      {/* Tepki */}
      <div style={{ position:"relative" }}>
        <button onClick={() => setShowPicker(p => !p)} style={{
          background: "rgba(255,255,255,0.07)", border:`1px solid ${BORDER2}`,
          borderRadius: 9, color: DIM,
          padding: isMobile ? "6px 10px" : "7px 14px",
          fontSize: isMobile ? 11 : 12, fontWeight: 700, cursor:"pointer",
          display:"flex", alignItems:"center", gap: 5,
        }}>
          <span>🎭</span>
          {!isMobile && <span>Tepki</span>}
        </button>
        {showPicker && (
          <div style={{
            position:"fixed",
            bottom: isMobile ? 62 : 72,
            right: isMobile ? 8 : 20,
            background:"rgba(12,4,24,0.98)", border:`1px solid ${BORDER2}`,
            borderRadius: 14, padding: 12,
            display:"grid", gridTemplateColumns:"repeat(6,1fr)", gap: 6,
            width: isMobile ? "min(260px,92vw)" : 280,
            zIndex: 200,
            boxShadow:"0 8px 32px rgba(0,0,0,0.7)",
            animation:"cinPickIn .15s ease",
          }}>
            {ALL_REACTIONS.map(e => (
              <button key={e} onClick={() => sendReaction(e)} style={{
                background:"none", border:"none", cursor:"pointer",
                fontSize: 22, padding: 4, borderRadius: 7, transition:"transform .1s",
              }}
              onTouchStart={el => (el.currentTarget.style.transform = "scale(1.3)")}
              onTouchEnd={el =>   (el.currentTarget.style.transform = "scale(1)")}
              onMouseEnter={el => (el.currentTarget.style.transform = "scale(1.3)")}
              onMouseLeave={el => (el.currentTarget.style.transform = "scale(1)")}
              >{e}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════
  // ── CHAT PANEL ──
  // ═══════════════════════════════════════════════════════════════════
  const chatPanel = (
    <div style={{
      display:"flex", flexDirection:"column",
      width: isMobile ? "100%" : 360, flexShrink: 0,
      background: SIDEBAR, borderLeft: isMobile ? "none" : `1px solid ${BORDER}`,
      height: "100%",
    }}>
      <div style={{
        display:"flex", alignItems:"center", gap: 10,
        padding:"0 14px", height: 48, flexShrink: 0,
        borderBottom:`1px solid ${BORDER}`,
      }}>
        <span style={{ fontWeight: 800, fontSize: 15, flex: 1 }}>Sohbet</span>
        <div style={{
          background:"rgba(255,255,255,0.09)", borderRadius: 20,
          padding:"2px 10px", fontSize: 12, color: DIM,
        }}>{cinemaState.members.length}</div>
      </div>

      <div className="cin-scroll" style={{
        flex: 1, overflowY:"auto", padding:"8px 12px",
        display:"flex", flexDirection:"column", gap: 2,
      }}>
        {cinemaMessages.map(msg => {
          if (msg.type !== "chat") {
            return (
              <div key={msg.id} style={{
                display:"flex", alignItems:"center", gap: 6,
                color: FAINT, fontSize: 11, padding:"3px 0",
              }}>
                <span style={{ flex: 1, height: 1, background: BORDER }} />
                <span>{msg.text}</span>
                <span style={{ flex: 1, height: 1, background: BORDER }} />
              </div>
            );
          }
          const vis   = profileVisuals[msg.username] ?? {} as ProfileVisual;
          const isOwn = msg.username === myUsername;
          return (
            <div key={msg.id} style={{
              display:"flex", gap: 8, padding:"5px 4px", borderRadius: 8,
              background: isOwn ? "rgba(124,58,237,0.07)" : "transparent",
            }}>
              <Avatar username={msg.username} visuals={vis} size={30} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display:"flex", alignItems:"baseline", gap: 6, marginBottom: 2 }}>
                  <span style={{
                    fontSize: 13, fontWeight: vis.boldNick ? 800 : 700,
                    color: vis.nickColor || (isOwn ? ACCENT2 : TEXT),
                  }}>{msg.username}</span>
                  <span style={{ fontSize: 10, color: FAINT }}>{fmtTime(msg.ts)}</span>
                </div>
                <div style={{
                  fontSize: 13, color: vis.textColor || TEXT,
                  lineHeight: 1.45, wordBreak:"break-word",
                  fontWeight: vis.boldText ? 700 : 400,
                }}>{msg.text}</div>
              </div>
            </div>
          );
        })}
        <div ref={chatBottomRef} />
      </div>

      {/* Quick reactions */}
      <div style={{
        display:"flex", alignItems:"center", gap: 4,
        padding:"5px 10px 3px", borderTop:`1px solid ${BORDER}`,
      }}>
        {QUICK_REACTIONS.map(e => (
          <button key={e} onClick={() => sendReaction(e)} style={{
            background:"none", border:"none", cursor:"pointer",
            fontSize: 20, padding:"2px 3px", borderRadius: 6, transition:"transform .1s",
          }}
          onTouchStart={el => (el.currentTarget.style.transform = "scale(1.3)")}
          onTouchEnd={el =>   (el.currentTarget.style.transform = "scale(1)")}
          onMouseEnter={el => (el.currentTarget.style.transform = "scale(1.3)")}
          onMouseLeave={el => (el.currentTarget.style.transform = "scale(1)")}
          >{e}</button>
        ))}
        <button onClick={() => setShowPicker(p => !p)} style={{
          marginLeft:"auto", background:"rgba(255,255,255,0.07)",
          border:`1px solid ${BORDER}`, borderRadius: 6,
          color: DIM, fontSize: 12, padding:"2px 8px", cursor:"pointer",
        }}>+</button>
      </div>

      {/* Input */}
      <div style={{
        display:"flex", gap: 7,
        padding: isMobile ? "6px 10px 8px" : "7px 12px 10px",
        borderTop:`1px solid ${BORDER}`,
      }}>
        <input ref={chatInputRef}
          value={chatInput}
          onChange={e => setChatInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } }}
          placeholder="Mesajınızı yazın..."
          maxLength={400}
          style={{
            flex: 1, background:"rgba(255,255,255,0.06)",
            border:`1px solid ${BORDER2}`, borderRadius: 10,
            color: TEXT, fontSize: isMobile ? 16 : 13,
            padding: isMobile ? "9px 12px" : "8px 12px", outline:"none",
          }}
        />
        <button onClick={sendChat} style={{
          background: chatInput.trim() ? `linear-gradient(135deg,${ACCENT},${ROSE})` : "rgba(255,255,255,0.06)",
          border: chatInput.trim() ? "none" : `1px solid ${BORDER}`,
          borderRadius: 10, color:"#fff",
          width: isMobile ? 42 : 38, flexShrink: 0, cursor:"pointer",
          fontSize: 16, display:"flex", alignItems:"center", justifyContent:"center", transition:"all .15s",
        }}>➤</button>
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════
  // ── LEFT NAV (PC only) ──────────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════
  const leftNav = (
    <aside style={{
      width: 180, flexShrink: 0,
      background: SIDEBAR, borderRight:`1px solid ${BORDER}`,
      display:"flex", flexDirection:"column", overflow:"hidden",
    }}>
      <div style={{
        padding:"14px 14px 12px", borderBottom:`1px solid ${BORDER}`,
        display:"flex", alignItems:"center", gap: 9,
      }}>
        <div style={{
          width: 30, height: 30, borderRadius: 8, flexShrink: 0,
          background:`linear-gradient(135deg,${ACCENT},${ROSE})`,
          display:"flex", alignItems:"center", justifyContent:"center", fontSize: 14,
        }}>▶</div>
        <span style={{ fontSize: 14, fontWeight: 800 }}>WatchTogether</span>
      </div>

      <nav style={{ padding:"8px 7px", display:"flex", flexDirection:"column", gap: 2 }}>
        {([
          { icon:"🏠", label:"Odalar",        active: true },
          { icon:"🔭", label:"Keşfet" },
          { icon:"👥", label:"Arkadaşlar" },
          { icon:"🔔", label:"Bildirimler", badge: cinemaState.hands.length },
          { icon:"⚙️", label:"Ayarlar" },
        ]).map(it => (
          <button key={it.label} style={{
            background: it.active ? "rgba(124,58,237,0.18)" : "transparent",
            border: it.active ? `1px solid ${BORDER2}` : "1px solid transparent",
            borderRadius: 8, color: it.active ? TEXT : DIM,
            padding:"8px 10px", cursor:"pointer", textAlign:"left",
            display:"flex", alignItems:"center", gap: 9,
            fontSize: 13, fontWeight: it.active ? 700 : 500,
            width:"100%", transition:"all .12s",
          }}
          onMouseEnter={e => { if (!it.active) (e.currentTarget.style.background = "rgba(124,58,237,0.1)"); }}
          onMouseLeave={e => { if (!it.active) (e.currentTarget.style.background = "transparent"); }}
          >
            <span style={{ fontSize: 15, width: 17, textAlign:"center" }}>{it.icon}</span>
            <span style={{ flex: 1 }}>{it.label}</span>
            {"badge" in it && (it.badge ?? 0) > 0 && (
              <span style={{ background: ROSE, color:"#fff", fontSize: 10, fontWeight: 800, borderRadius: 10, padding:"1px 5px" }}>{it.badge}</span>
            )}
          </button>
        ))}
      </nav>

      {ytId && (
        <div style={{ padding:"8px 10px", borderTop:`1px solid ${BORDER}` }}>
          <div style={{ fontSize: 10, color: FAINT, marginBottom: 6, textTransform:"uppercase", letterSpacing: 0.5 }}>Şu anki Oda</div>
          <div style={{ borderRadius: 10, overflow:"hidden", background:"rgba(124,58,237,0.1)", border:`1px solid ${BORDER}` }}>
            <img src={`https://img.youtube.com/vi/${ytId}/mqdefault.jpg`} alt=""
              style={{ width:"100%", aspectRatio:"16/9", objectFit:"cover", display:"block" }} />
            {ytTitle && (
              <div style={{ padding:"6px 8px", fontSize: 11, fontWeight: 700, color: TEXT, lineHeight: 1.3 }}>
                {ytTitle.slice(0,28)}{ytTitle.length > 28 ? "…" : ""}
              </div>
            )}
          </div>
          {isAdmin && (
            <button onClick={onPickVideo} style={{
              marginTop: 6, width:"100%",
              background:`linear-gradient(135deg,${ACCENT},${ROSE})`,
              border:"none", borderRadius: 8, color:"#fff",
              fontSize: 11, fontWeight: 700, padding: 7, cursor:"pointer",
            }}>Odayı Yönet</button>
          )}
        </div>
      )}

      <div style={{ padding:"8px 10px", borderTop:`1px solid ${BORDER}`, marginTop:"auto" }}>
        <div style={{ fontSize: 10, color: FAINT, marginBottom: 6, textTransform:"uppercase", letterSpacing: 0.5 }}>Kısayollar</div>
        {([
          { icon:"🛋️", label:"Otur",         action: sitOrLeave },
          { icon:"✋", label:"Söz Al",       action: toggleHand },
          { icon:"📺", label:"Ekran Paylaş", action: () => {} },
          { icon:"📊", label:"Anket",         action: () => {} },
        ]).map(it => (
          <button key={it.label} onClick={it.action} style={{
            background:"transparent", border:"1px solid transparent",
            borderRadius: 7, color: DIM, padding:"6px 8px",
            cursor:"pointer", display:"flex", alignItems:"center",
            gap: 8, fontSize: 12, width:"100%", transition:"all .12s",
          }}
          onMouseEnter={e => { (e.currentTarget.style.background = "rgba(124,58,237,0.1)"); (e.currentTarget.style.color = TEXT); }}
          onMouseLeave={e => { (e.currentTarget.style.background = "transparent"); (e.currentTarget.style.color = DIM); }}
          ><span>{it.icon}</span><span>{it.label}</span></button>
        ))}
      </div>

      <div style={{ padding:"9px 10px", borderTop:`1px solid ${BORDER}`, display:"flex", alignItems:"center", gap: 8 }}>
        <Avatar username={myUsername} visuals={profileVisuals[myUsername]} size={30} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: TEXT, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{myUsername}</div>
          <div style={{ fontSize: 10, color:"#22c55e" }}>Çevrimiçi</div>
        </div>
        <button style={{ background:"none", border:"none", color: DIM, cursor:"pointer", fontSize: 13 }}>⋯</button>
      </div>
    </aside>
  );

  // ═══════════════════════════════════════════════════════════════════
  // CSS
  // ═══════════════════════════════════════════════════════════════════
  const cssBlock = (
    <style>{`
      @keyframes cinFloat {
        0%  { opacity:1; transform:translateY(0) scale(1) }
        15% { transform:translateY(-22px) scale(1.45) }
        70% { opacity:.8; transform:translateY(-110px) scale(1.1) }
        100%{ opacity:0; transform:translateY(-165px) scale(.4) }
      }
      @keyframes cinPickIn {
        from { opacity:0; transform:translateY(8px) scale(.95) }
        to   { opacity:1; transform:translateY(0) scale(1) }
      }
      .cin-scroll::-webkit-scrollbar { width:4px }
      .cin-scroll::-webkit-scrollbar-thumb { background:rgba(124,58,237,.3); border-radius:2px }
      .cin-scroll::-webkit-scrollbar-track { background:transparent }
      input[type=range]::-webkit-slider-runnable-track { height:4px; border-radius:2px; background:rgba(124,58,237,.35) }
      input[type=range]::-webkit-slider-thumb { width:14px; height:14px; margin-top:-5px; border-radius:50%; background:#a855f7; cursor:pointer; -webkit-appearance:none }
      input::placeholder { color:rgba(237,233,254,.28) }
      input:focus { outline:none }
    `}</style>
  );

  // ═══════════════════════════════════════════════════════════════════
  // MOBILE LAYOUT
  // ═══════════════════════════════════════════════════════════════════
  if (isMobile) {
    return (
      <div style={{
        position:"fixed", inset:0, zIndex: 5500,
        background: BG, color: TEXT, display:"flex", flexDirection:"column",
        fontFamily:"'Inter',system-ui,-apple-system,sans-serif",
        overflow:"hidden",
      }}>
        {cssBlock}

        {/* Mobile top bar */}
        <div style={{
          display:"flex", alignItems:"center", gap: 10,
          padding:"0 12px", height: 44, flexShrink: 0,
          borderBottom:`1px solid ${BORDER}`,
          background:"rgba(10,3,20,0.9)", backdropFilter:"blur(8px)",
        }}>
          <span style={{ fontSize: 14 }}>🎬</span>
          <span style={{ fontWeight: 700, fontSize: 14, flex: 1 }}>Sinema Odası</span>
          <span style={{ fontSize: 11, color: DIM }}>👥 {seated}/30</span>
          <button onClick={onClose} style={{
            background:"rgba(255,255,255,0.07)", border:`1px solid ${BORDER}`,
            borderRadius: 7, color: DIM, padding:"4px 9px", cursor:"pointer", fontSize: 13,
          }}>✕</button>
        </div>

        {/* Video always visible at top */}
        {videoBlock}

        {/* Tab content */}
        {mobileTab === "theater" ? (
          <>
            {seatsBlock}
            {bottomControls}
          </>
        ) : (
          <>{chatPanel}</>
        )}

        {/* Bottom tab bar */}
        <div style={{
          display:"flex", flexShrink: 0,
          borderTop:`1px solid ${BORDER}`,
          background:"rgba(8,2,18,0.95)",
        }}>
          {([
            { id:"theater" as const, label:"Salon",  icon:"🎭" },
            { id:"chat"    as const, label:"Sohbet", icon:"💬" },
          ]).map(tab => (
            <button key={tab.id} onClick={() => setMobileTab(tab.id)} style={{
              flex: 1, display:"flex", flexDirection:"column",
              alignItems:"center", justifyContent:"center", gap: 3,
              padding:"8px 0", border:"none", cursor:"pointer",
              background: mobileTab === tab.id ? "rgba(124,58,237,0.15)" : "transparent",
              borderTop: mobileTab === tab.id ? `2px solid ${ACCENT2}` : "2px solid transparent",
              color: mobileTab === tab.id ? ACCENT2 : DIM,
              fontSize: 11, fontWeight: mobileTab === tab.id ? 700 : 400, transition:"all .15s",
            }}>
              <span style={{ fontSize: 18 }}>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════
  // DESKTOP LAYOUT  — 3 columns
  // ═══════════════════════════════════════════════════════════════════
  return (
    <div style={{
      position:"fixed", inset:0, zIndex: 5500,
      background: BG, color: TEXT, display:"flex",
      fontFamily:"'Inter',system-ui,-apple-system,sans-serif",
      overflow:"hidden",
    }}>
      {cssBlock}

      {leftNav}

      <div style={{ display:"flex", flexDirection:"column", flex: 1, overflow:"hidden" }}>
        {/* PC top bar */}
        <div style={{
          display:"flex", alignItems:"center", gap: 10,
          padding:"0 16px", height: 48, flexShrink: 0,
          borderBottom:`1px solid ${BORDER}`,
          background:"rgba(10,3,20,0.7)", backdropFilter:"blur(8px)",
        }}>
          <span style={{ fontSize: 16 }}>🎬</span>
          <span style={{ fontWeight: 700, fontSize: 15, flex: 1 }}>Sinema Odası</span>
          <div style={{ display:"flex", alignItems:"center", gap: 5, color: DIM, fontSize: 12 }}>
            <span>👥</span><span>{seated} / 30</span>
          </div>
          <button style={{
            background:`linear-gradient(135deg,${ACCENT},${ROSE})`,
            border:"none", borderRadius: 8, color:"#fff",
            padding:"5px 12px", fontSize: 12, fontWeight: 700, cursor:"pointer",
            display:"flex", alignItems:"center", gap: 5,
          }}>📨 Davet Et</button>
          <button onClick={onClose} style={{
            background:"rgba(255,255,255,0.07)", border:`1px solid ${BORDER}`,
            borderRadius: 7, color: DIM, padding:"5px 10px", cursor:"pointer", fontSize: 13,
          }} title="Çık">✕</button>
        </div>

        {videoBlock}
        {seatsBlock}
        {bottomControls}
      </div>

      {chatPanel}
    </div>
  );
}
