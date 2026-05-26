import { useState, useEffect, useRef, useCallback } from "react";
import type { YtItem } from "./YouTubePanel";

interface ProfileVisual {
  nickColor: string;
  textColor: string;
  boldNick: boolean;
  boldText: boolean;
  isVip: boolean;
  photoUrl?: string | null;
  role?: string;
}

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

type NavItem = "odalar" | "arkadaslar" | "bildirimler" | "ayarlar";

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
  onlineUsernames?: string[];
}

const C = {
  bg: "#0d0418",
  bgMid: "#150826",
  bgCard: "rgba(20,8,40,0.9)",
  bgPanel: "rgba(13,4,24,0.95)",
  accent: "#7c3aed",
  accentBright: "#a855f7",
  accentSoft: "rgba(124,58,237,0.3)",
  rose: "#db2777",
  border: "rgba(124,58,237,0.22)",
  borderBright: "rgba(168,85,247,0.45)",
  text: "#ede9fe",
  textDim: "rgba(237,233,254,0.6)",
  textFaint: "rgba(237,233,254,0.35)",
  seatBg: "rgba(20,8,50,0.85)",
  seatEmpty: "rgba(124,58,237,0.08)",
};

const REACTIONS_2026 = [
  "🫶","🥹","🫠","🫡","🫣","🤩","😱","💀",
  "🔥","❤️‍🔥","🩷","🩵","🎉","👏","🤣","😭",
  "⚡","💥","✨","🙌","💯","🫰","🤌","🫂",
];

function getLocalFriends(): string[] {
  try { return JSON.parse(localStorage.getItem("sohbet_friends") ?? "[]"); } catch { return []; }
}

export function CinemaRoom({
  myUsername, myRole, profileVisuals, cinemaState, cinemaMessages,
  currentVideo, sendWs, onPickVideo, onClose,
  lastCinemaReaction, onlineUsernames = [],
}: Props) {
  const [activeNav, setActiveNav] = useState<NavItem>("odalar");
  const [chatInput, setChatInput] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "members">("chat");
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [volume, setVolume] = useState(80);
  const [showSuggest, setShowSuggest] = useState(false);
  const [suggestInput, setSuggestInput] = useState("");
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" && window.innerWidth < 900);
  const [notifSounds, setNotifSounds] = useState(() => localStorage.getItem("cin_notif_sounds") !== "off");
  const [reactionsEnabled, setReactionsEnabled] = useState(() => localStorage.getItem("cin_reactions") !== "off");
  const [selectedQuality, setSelectedQuality] = useState("Otomatik");

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const suggestRef = useRef<HTMLInputElement>(null);
  const ytRef = useRef<HTMLIFrameElement>(null);
  const reactionIdRef = useRef(0);

  const isAdmin = myRole === "administrator" || myRole === "moderator";
  const isGranted = cinemaState.granted.includes(myUsername);
  const myHandRaised = cinemaState.hands.includes(myUsername);
  const mySeatEntry = Object.entries(cinemaState.seats).find(([, u]) => u === myUsername);
  const mySeatNum = mySeatEntry ? Number(mySeatEntry[0]) : null;
  const notifCount = cinemaState.hands.length;
  const ytId = currentVideo?.videoId ?? cinemaState.video?.videoId ?? null;
  const videoTitle = currentVideo?.title ?? cinemaState.video?.title ?? null;

  useEffect(() => {
    const fn = () => setIsMobile(window.innerWidth < 900);
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [cinemaMessages.length]);

  useEffect(() => {
    if (showSuggest) suggestRef.current?.focus();
  }, [showSuggest]);

  // Volume control via YouTube IFrame API postMessage
  useEffect(() => {
    const iframe = ytRef.current;
    if (!iframe?.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(JSON.stringify({
        event: "command", func: "setVolume", args: [volume],
      }), "*");
    } catch { /* ignore */ }
  }, [volume]);

  // Floating reaction when new reaction arrives
  const addFloatingReaction = useCallback((emoji: string) => {
    if (!reactionsEnabled) return;
    const id = ++reactionIdRef.current;
    const x = 8 + Math.random() * 76;
    const delay = Math.random() * 0.3;
    setFloatingReactions(prev => [...prev.slice(-15), { id, emoji, x, delay }]);
    setTimeout(() => setFloatingReactions(prev => prev.filter(r => r.id !== id)), 3200);
  }, [reactionsEnabled]);

  useEffect(() => {
    if (!lastCinemaReaction) return;
    addFloatingReaction(lastCinemaReaction.emoji);
  }, [lastCinemaReaction?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendChat = useCallback(() => {
    const t = chatInput.trim();
    if (!t) return;
    sendWs({ type: "cinema_chat", text: t });
    setChatInput("");
  }, [chatInput, sendWs]);

  const takeSeat = useCallback((seatNum: number) => {
    if (cinemaState.seats[String(seatNum)] && cinemaState.seats[String(seatNum)] !== myUsername) return;
    if (cinemaState.seats[String(seatNum)] === myUsername) {
      sendWs({ type: "cinema_seat", seat: 0 });
    } else {
      sendWs({ type: "cinema_seat", seat: seatNum });
    }
  }, [cinemaState.seats, myUsername, sendWs]);

  const sitInFirstSeat = useCallback(() => {
    if (mySeatNum !== null) {
      sendWs({ type: "cinema_seat", seat: 0 });
    } else {
      for (let i = 1; i <= 30; i++) {
        if (!cinemaState.seats[String(i)]) {
          sendWs({ type: "cinema_seat", seat: i });
          break;
        }
      }
    }
  }, [mySeatNum, cinemaState.seats, sendWs]);

  const toggleHand = useCallback(() => {
    sendWs({ type: "cinema_hand", raise: !myHandRaised });
  }, [myHandRaised, sendWs]);

  const grantSoz = useCallback((toUser: string) => {
    sendWs({ type: "cinema_grant", to: toUser });
  }, [sendWs]);

  const sendSuggest = useCallback(() => {
    const t = suggestInput.trim();
    if (!t) return;
    const text = `🎬 Video Önerisi: ${t}`;
    sendWs({ type: "cinema_chat", text });
    setSuggestInput("");
    setShowSuggest(false);
  }, [suggestInput, sendWs]);

  const sendReaction = useCallback((emoji: string) => {
    sendWs({ type: "cinema_reaction", emoji });
    addFloatingReaction(emoji);
    setShowReactionPicker(false);
  }, [sendWs, addFloatingReaction]);

  const vis = (u: string) => profileVisuals[u] ?? {};

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 5500, overflow: "hidden",
      background: `radial-gradient(ellipse at top, #1a0735 0%, #0d0418 55%, #060210 100%)`,
      color: C.text, display: "flex",
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    }}>
      <style>{`
        @keyframes cinGlow { 0%,100%{box-shadow:0 0 20px rgba(124,58,237,0.35),inset 0 0 30px rgba(124,58,237,0.05)} 50%{box-shadow:0 0 36px rgba(168,85,247,0.55),inset 0 0 50px rgba(124,58,237,0.1)} }
        @keyframes seatFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-3px)} }
        @keyframes handPulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.2)} }
        @keyframes slideIn { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes reactionFloat {
          0%{opacity:1;transform:translateY(0) scale(1)}
          15%{transform:translateY(-20px) scale(1.4)}
          70%{opacity:0.8;transform:translateY(-110px) scale(1.1)}
          100%{opacity:0;transform:translateY(-160px) scale(0.5)}
        }
        @keyframes pickerIn { from{opacity:0;transform:translateY(8px) scale(0.95)} to{opacity:1;transform:translateY(0) scale(1)} }
        .cin-scroll::-webkit-scrollbar{width:4px}
        .cin-scroll::-webkit-scrollbar-thumb{background:${C.accentSoft};border-radius:2px}
        .cin-scroll::-webkit-scrollbar-track{background:transparent}
        .cin-nav-left{transition:transform .3s ease}
        .cin-chat-right{transition:transform .3s ease}
        @media(max-width:899px){
          .cin-nav-left.hidden{transform:translateX(-100%)}
          .cin-chat-right.hidden{transform:translateX(100%)}
        }
        .seat-btn:hover{transform:scale(1.1)!important;transition:transform .15s}
        .seat-empty:hover{background:rgba(124,58,237,0.2)!important;border-color:rgba(168,85,247,0.5)!important}
        .nav-item:hover{background:rgba(124,58,237,0.12)!important;color:${C.text}!important}
        .ctrl-btn:hover{opacity:0.85}
        .react-btn:hover{transform:scale(1.2)!important}
        input::placeholder{color:${C.textFaint}}
        input:focus{outline:none}
      `}</style>

      {/* ── LEFT NAV ──────────────────────────────────────────── */}
      <aside
        className={`cin-nav-left${isMobile && !navOpen ? " hidden" : ""}`}
        style={{
          width: isMobile ? "220px" : "206px", flexShrink: 0,
          background: C.bgPanel, borderRight: `1px solid ${C.border}`,
          display: "flex", flexDirection: "column", backdropFilter: "blur(16px)",
          position: isMobile ? "absolute" : "relative",
          top: 0, bottom: 0, left: 0, zIndex: 30,
        }}
      >
        {/* Logo */}
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: `1px solid ${C.border}` }}>
          <div style={{
            width: "32px", height: "32px", borderRadius: "9px", flexShrink: 0,
            background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: `0 0 16px ${C.accentSoft}`, fontSize: "16px",
          }}>▶</div>
          <span style={{ fontSize: "15px", fontWeight: 800, letterSpacing: "-0.3px" }}>Sohbetix</span>
        </div>

        {/* Nav - Keşfet kaldırıldı */}
        <nav style={{ padding: "10px 8px", display: "flex", flexDirection: "column", gap: "3px" }}>
          {([
            { id: "odalar", icon: "🏠", label: "Odalar" },
            { id: "arkadaslar", icon: "👥", label: "Arkadaşlar" },
            { id: "bildirimler", icon: "🔔", label: "Bildirimler", badge: notifCount },
            { id: "ayarlar", icon: "⚙️", label: "Ayarlar" },
          ] as const).map((it) => (
            <button
              key={it.id}
              className="nav-item"
              onClick={() => { setActiveNav(it.id); if (isMobile) setNavOpen(false); }}
              style={{
                background: activeNav === it.id ? "rgba(124,58,237,0.2)" : "transparent",
                border: activeNav === it.id ? `1px solid ${C.borderBright}` : "1px solid transparent",
                color: activeNav === it.id ? C.text : C.textDim,
                padding: "9px 12px", borderRadius: "8px", cursor: "pointer",
                textAlign: "left", display: "flex", alignItems: "center", gap: "10px",
                fontSize: "13px", fontWeight: activeNav === it.id ? 700 : 500,
                transition: "all .15s", width: "100%", position: "relative",
              }}
            >
              <span style={{ fontSize: "16px", width: "18px", textAlign: "center" }}>{it.icon}</span>
              <span style={{ flex: 1 }}>{it.label}</span>
              {"badge" in it && it.badge > 0 && (
                <span style={{
                  background: C.rose, color: "white", fontSize: "10px", fontWeight: 800,
                  borderRadius: "10px", padding: "1px 6px", minWidth: "18px", textAlign: "center",
                }}>{it.badge}</span>
              )}
            </button>
          ))}
        </nav>

        {/* Şu anki Oda info */}
        {activeNav === "odalar" && (
          <div style={{ padding: "10px", borderTop: `1px solid ${C.border}`, marginTop: "4px" }}>
            <div style={{ fontSize: "10px", fontWeight: 700, color: C.textFaint, textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>
              Şu anki Oda
            </div>
            <div style={{
              borderRadius: "10px", overflow: "hidden", marginBottom: "8px",
              background: "rgba(124,58,237,0.15)", border: `1px solid ${C.border}`,
              aspectRatio: "16/9", display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              {ytId ? (
                <img src={`https://img.youtube.com/vi/${ytId}/mqdefault.jpg`} alt="thumb" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div style={{ fontSize: "24px", opacity: 0.5 }}>🎬</div>
              )}
            </div>
            <div style={{ fontSize: "11px", fontWeight: 700, color: C.text, marginBottom: "2px", lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {videoTitle ?? "Sinema Odası"}
            </div>
            <div style={{ fontSize: "10px", color: C.textFaint, marginBottom: "10px" }}>
              {cinemaState.members.length} katılımcı · {Object.keys(cinemaState.seats).length}/30 koltuk
            </div>
            {isAdmin && (
              <button onClick={onPickVideo} style={{
                background: `linear-gradient(135deg, ${C.accent}, #9333ea)`,
                color: "white", border: "none", padding: "6px 12px",
                borderRadius: "7px", cursor: "pointer", fontWeight: 700, fontSize: "11px",
                width: "100%", textAlign: "center", marginBottom: "6px",
                boxShadow: `0 4px 12px ${C.accentSoft}`,
              }}>🎥 Video Seç</button>
            )}
            <div style={{ display: "flex", gap: "6px" }}>
              <button onClick={sitInFirstSeat} style={{
                flex: 1, padding: "6px 4px", background: mySeatNum ? "rgba(219,39,119,0.2)" : "rgba(124,58,237,0.15)",
                border: `1px solid ${mySeatNum ? C.rose : C.border}`, color: mySeatNum ? C.rose : C.text,
                borderRadius: "6px", cursor: "pointer", fontSize: "10px", fontWeight: 600,
              }}>
                {mySeatNum ? "🚶 Kalk" : "🪑 Otur"}
              </button>
              <button onClick={toggleHand} style={{
                flex: 1, padding: "6px 4px",
                background: myHandRaised ? "rgba(219,39,119,0.2)" : "rgba(124,58,237,0.15)",
                border: `1px solid ${myHandRaised ? C.rose : C.border}`, color: myHandRaised ? C.rose : C.text,
                borderRadius: "6px", cursor: "pointer", fontSize: "10px", fontWeight: 600,
              }}>
                ✋ Söz
              </button>
            </div>
          </div>
        )}

        <div style={{ flex: 1 }} />

        {/* Bottom user */}
        <div style={{ padding: "10px 12px", borderTop: `1px solid ${C.border}`, display: "flex", alignItems: "center", gap: "9px" }}>
          <div style={{
            width: "34px", height: "34px", borderRadius: "50%", flexShrink: 0,
            background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "13px", fontWeight: 700, color: "white", overflow: "hidden",
            border: `2px solid ${C.accentBright}`,
          }}>
            {vis(myUsername)?.photoUrl
              ? <img src={vis(myUsername).photoUrl!} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : myUsername.charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "11px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: vis(myUsername)?.nickColor ?? C.text }}>
              {myUsername}
              {isAdmin && <span style={{ marginLeft: "4px", fontSize: "9px" }}>👑</span>}
              {vis(myUsername)?.isVip && !isAdmin && <span style={{ marginLeft: "4px", fontSize: "9px" }}>⭐</span>}
            </div>
            <div style={{ fontSize: "9px", color: "#4ade80", display: "flex", alignItems: "center", gap: "3px" }}>
              <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#4ade80", display: "inline-block" }} />
              Çevrimiçi
            </div>
          </div>
          <button onClick={onClose} title="Odadan çık" style={{
            background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)",
            color: "#f87171", padding: "5px 7px", borderRadius: "6px", cursor: "pointer", fontSize: "12px",
          }}>✕</button>
        </div>
      </aside>

      {/* ── MAIN STAGE ────────────────────────────────────────── */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, position: "relative", overflow: "hidden" }}>

        {/* Top bar */}
        <div style={{
          padding: "0 14px", height: "50px", display: "flex", alignItems: "center", gap: "10px",
          borderBottom: `1px solid ${C.border}`, background: "rgba(13,4,24,0.7)",
          backdropFilter: "blur(12px)", flexShrink: 0,
        }}>
          {isMobile && (
            <button onClick={() => { setNavOpen(v => !v); setChatOpen(false); }} style={topIconBtn}>☰</button>
          )}
          <div style={{ fontSize: "14px" }}>🎬</div>
          <div style={{ flex: 1, fontWeight: 800, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            Sinema Odası{videoTitle ? ` · ${videoTitle}` : ""}
          </div>
          <div style={{
            display: "flex", alignItems: "center", gap: "5px",
            background: "rgba(124,58,237,0.15)", border: `1px solid ${C.border}`,
            borderRadius: "20px", padding: "4px 10px", fontSize: "12px",
          }}>
            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#4ade80", display: "inline-block" }} />
            <span style={{ fontWeight: 700 }}>{cinemaState.members.length}</span>
            <span style={{ color: C.textDim }}>/30</span>
          </div>
          {isAdmin && (
            <button onClick={onPickVideo} style={{
              background: "linear-gradient(135deg, #dc2626, #b91c1c)",
              color: "white", border: "none", padding: "6px 12px", borderRadius: "7px",
              cursor: "pointer", fontWeight: 700, fontSize: "11px",
              display: "flex", alignItems: "center", gap: "5px",
              boxShadow: "0 4px 12px rgba(220,38,38,0.4)",
            }}>
              ▶ Video Seç
            </button>
          )}
          {isMobile && (
            <button onClick={() => { setChatOpen(v => !v); setNavOpen(false); }} style={topIconBtn}>💬</button>
          )}
        </div>

        {/* Content area — flex col, no overflow on container itself */}
        <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", position: "relative" }}>

          {/* Floating reactions overlay */}
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 50, overflow: "hidden" }}>
            {floatingReactions.map(r => (
              <div key={r.id} style={{
                position: "absolute",
                bottom: "60px",
                left: `${r.x}%`,
                fontSize: isMobile ? "26px" : "32px",
                lineHeight: 1,
                animation: `reactionFloat 3s ease-out ${r.delay}s both`,
                userSelect: "none",
              }}>
                {r.emoji}
              </div>
            ))}
          </div>

          {activeNav === "odalar" && (
            <OdalarView
              ytId={ytId} videoTitle={videoTitle} cinemaState={cinemaState}
              myUsername={myUsername} profileVisuals={profileVisuals}
              isAdmin={isAdmin} mySeatNum={mySeatNum}
              onPickVideo={onPickVideo} onTakeSeat={takeSeat}
              isMobile={isMobile} ytRef={ytRef}
            />
          )}
          {activeNav === "arkadaslar" && (
            <ArkadaslarView
              cinemaState={cinemaState} profileVisuals={profileVisuals}
              myUsername={myUsername} onlineUsernames={onlineUsernames}
            />
          )}
          {activeNav === "bildirimler" && (
            <BildirimlerView cinemaState={cinemaState} onGrant={isAdmin ? grantSoz : undefined} />
          )}
          {activeNav === "ayarlar" && (
            <AyarlarView
              micOn={micOn} camOn={camOn} volume={volume}
              onMic={() => setMicOn(v => !v)} onCam={() => setCamOn(v => !v)}
              onVolume={setVolume}
              notifSounds={notifSounds}
              onNotifSounds={() => {
                const next = !notifSounds;
                setNotifSounds(next);
                localStorage.setItem("cin_notif_sounds", next ? "on" : "off");
              }}
              reactionsEnabled={reactionsEnabled}
              onReactions={() => {
                const next = !reactionsEnabled;
                setReactionsEnabled(next);
                localStorage.setItem("cin_reactions", next ? "on" : "off");
              }}
              selectedQuality={selectedQuality}
              onQuality={setSelectedQuality}
            />
          )}
        </div>

        {/* Bottom controls */}
        <div style={{
          padding: isMobile ? "8px 10px" : "9px 16px",
          borderTop: `1px solid ${C.border}`, background: "rgba(10,3,20,0.9)",
          backdropFilter: "blur(12px)", flexShrink: 0, position: "relative",
          display: "flex", alignItems: "center", gap: isMobile ? "6px" : "10px",
        }}>
          {/* Volume */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
            <span style={{ fontSize: "14px" }}>{volume === 0 ? "🔇" : "🔊"}</span>
            {!isMobile && (
              <>
                <input
                  type="range" min={0} max={100} value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  style={{ width: "78px", accentColor: C.accentBright, cursor: "pointer" }}
                />
                <span style={{ fontSize: "11px", color: C.textDim, minWidth: "30px" }}>{volume}%</span>
              </>
            )}
          </div>

          <div style={{ flex: 1 }} />

          {/* Mic */}
          <button onClick={() => setMicOn(v => !v)} className="ctrl-btn" title={micOn ? "Mikrofonu Kapat" : "Mikrofonu Aç"} style={{
            ...controlBtn,
            background: micOn ? "rgba(124,58,237,0.2)" : "rgba(0,0,0,0.3)",
            border: `1px solid ${micOn ? C.borderBright : "rgba(255,255,255,0.12)"}`,
            color: micOn ? C.accentBright : C.textFaint,
          }}>
            {micOn ? "🎙" : "🔇"}
            {!isMobile && <span style={{ fontSize: "11px" }}>{micOn ? "Mik Açık" : "Sessiz"}</span>}
          </button>

          {/* Cam */}
          <button onClick={() => setCamOn(v => !v)} className="ctrl-btn" title={camOn ? "Kamerayı Kapat" : "Kamerayı Aç"} style={{
            ...controlBtn,
            background: camOn ? "rgba(124,58,237,0.2)" : "rgba(0,0,0,0.3)",
            border: `1px solid ${camOn ? C.borderBright : "rgba(255,255,255,0.12)"}`,
            color: camOn ? C.accentBright : C.textFaint,
          }}>
            {camOn ? "📹" : "📵"}
            {!isMobile && <span style={{ fontSize: "11px" }}>{camOn ? "Kamera" : "Kapalı"}</span>}
          </button>

          {/* Otur/Kalk */}
          <button onClick={sitInFirstSeat} className="ctrl-btn" style={{
            ...controlBtn,
            background: mySeatNum !== null ? "rgba(219,39,119,0.2)" : `linear-gradient(135deg, ${C.accent}, #9333ea)`,
            border: `1px solid ${mySeatNum !== null ? C.rose : C.accentBright}`,
            color: "white", fontWeight: 700,
            boxShadow: mySeatNum !== null ? "" : `0 4px 14px ${C.accentSoft}`,
          }}>
            🪑 {mySeatNum !== null ? "Kalk" : "Otur"}
          </button>

          {/* Söz Al */}
          <button onClick={toggleHand} className="ctrl-btn" style={{
            ...controlBtn,
            background: myHandRaised ? "rgba(219,39,119,0.25)" : "rgba(0,0,0,0.3)",
            border: `1px solid ${myHandRaised ? C.rose : "rgba(255,255,255,0.12)"}`,
            color: myHandRaised ? C.rose : C.textDim,
            animation: myHandRaised ? "handPulse 1.5s ease-in-out infinite" : "none",
          }}>
            ✋ {isMobile ? "" : "Söz Al"}
          </button>

          {/* Tepki picker */}
          <div style={{ position: "relative", flexShrink: 0 }}>
            <button
              className="ctrl-btn"
              onClick={() => setShowReactionPicker(v => !v)}
              style={{
                ...controlBtn,
                background: showReactionPicker ? "rgba(168,85,247,0.2)" : "rgba(0,0,0,0.3)",
                border: `1px solid ${showReactionPicker ? C.borderBright : "rgba(255,255,255,0.1)"}`,
                color: showReactionPicker ? C.accentBright : C.textDim,
              }}
            >
              😊 {isMobile ? "" : "Tepki"}
            </button>
            {showReactionPicker && (
              <div style={{
                position: "absolute", bottom: "calc(100% + 8px)", right: 0,
                background: "rgba(13,4,28,0.97)", border: `1px solid ${C.borderBright}`,
                borderRadius: "14px", padding: "10px",
                boxShadow: `0 8px 32px rgba(0,0,0,0.7), 0 0 0 1px ${C.accentSoft}`,
                display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: "4px",
                animation: "pickerIn .2s ease",
                zIndex: 100, minWidth: isMobile ? "220px" : "280px",
              }}>
                {REACTIONS_2026.map(emoji => (
                  <button
                    key={emoji}
                    className="react-btn"
                    onClick={() => sendReaction(emoji)}
                    style={{
                      background: "transparent", border: "none",
                      fontSize: "22px", cursor: "pointer", padding: "5px",
                      borderRadius: "8px", lineHeight: 1,
                      transition: "transform .1s",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                    title={emoji}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ flex: 1 }} />

          {/* Leave */}
          <button onClick={onClose} style={{
            background: "linear-gradient(135deg, #ef4444, #b91c1c)",
            color: "white", border: "none", padding: isMobile ? "8px 10px" : "9px 16px",
            borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "12px",
            display: "flex", alignItems: "center", gap: "5px",
            boxShadow: "0 4px 14px rgba(220,38,38,0.35)",
          }}>
            🚪 {!isMobile && "Çık"}
          </button>
        </div>

        {/* Mobile overlay */}
        {isMobile && (navOpen || chatOpen) && (
          <div onClick={() => { setNavOpen(false); setChatOpen(false); }}
            style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 20 }}
          />
        )}
      </main>

      {/* ── RIGHT CHAT ────────────────────────────────────────── */}
      <aside
        className={`cin-chat-right${isMobile && !chatOpen ? " hidden" : ""}`}
        style={{
          width: isMobile ? "min(310px, 88vw)" : "300px", flexShrink: 0,
          background: C.bgPanel, borderLeft: `1px solid ${C.border}`,
          display: "flex", flexDirection: "column", backdropFilter: "blur(16px)",
          position: isMobile ? "absolute" : "relative",
          top: 0, bottom: 0, right: 0, zIndex: 30,
        }}
      >
        {/* Chat header */}
        <div style={{ padding: "0 14px", height: "50px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${C.border}` }}>
          <div style={{ display: "flex", gap: "0" }}>
            <button onClick={() => setActiveTab("chat")} style={{
              background: "transparent", border: "none",
              borderBottom: activeTab === "chat" ? `2px solid ${C.accentBright}` : "2px solid transparent",
              color: activeTab === "chat" ? C.text : C.textDim,
              padding: "10px 14px 8px", cursor: "pointer", fontWeight: 700, fontSize: "12px",
            }}>Sohbet</button>
            <button onClick={() => setActiveTab("members")} style={{
              background: "transparent", border: "none",
              borderBottom: activeTab === "members" ? `2px solid ${C.accentBright}` : "2px solid transparent",
              color: activeTab === "members" ? C.text : C.textDim,
              padding: "10px 12px 8px", cursor: "pointer", fontWeight: 700, fontSize: "12px",
            }}>Katılımcılar ({cinemaState.members.length})</button>
          </div>
          {isMobile && (
            <button onClick={() => setChatOpen(false)} style={{ background: "transparent", border: "none", color: C.textDim, cursor: "pointer", fontSize: "16px" }}>✕</button>
          )}
        </div>

        {activeTab === "chat" ? (
          <>
            <div className="cin-scroll" style={{ flex: 1, overflowY: "auto", padding: "10px 12px", display: "flex", flexDirection: "column", gap: "6px" }}>
              {cinemaMessages.length === 0 && (
                <div style={{ color: C.textFaint, fontSize: "12px", textAlign: "center", marginTop: "20px" }}>
                  Henüz mesaj yok. Sohbeti başlatın!
                </div>
              )}
              {cinemaMessages.slice(-120).map((m) => {
                const v = profileVisuals[m.username] ?? {};
                const timeStr = new Date(m.ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
                if (m.type === "join" || m.type === "leave") {
                  return (
                    <div key={m.id} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "3px 0" }}>
                      <div style={{ flex: 1, height: "1px", background: C.border }} />
                      <span style={{ fontSize: "10px", color: C.textFaint, whiteSpace: "nowrap" }}>
                        {m.type === "join" ? "🟢" : "🔴"} {m.text}
                      </span>
                      <div style={{ flex: 1, height: "1px", background: C.border }} />
                    </div>
                  );
                }
                if (m.type === "grant") {
                  return (
                    <div key={m.id} style={{ textAlign: "center", fontSize: "10px", color: "#fbbf24", padding: "2px 0" }}>
                      ✨ {m.text}
                    </div>
                  );
                }
                return (
                  <div key={m.id} style={{ display: "flex", gap: "7px", animation: "slideIn .2s ease" }}>
                    <div style={{
                      width: "28px", height: "28px", borderRadius: "50%", flexShrink: 0,
                      background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: "11px", fontWeight: 700, overflow: "hidden",
                      border: `1.5px solid ${cinemaState.granted.includes(m.username) ? "#fbbf24" : C.border}`,
                    }}>
                      {v.photoUrl ? <img src={v.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : m.username.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "5px", marginBottom: "2px" }}>
                        <span style={{ fontSize: "11px", fontWeight: 700, color: v.nickColor ?? C.text }}>
                          {m.username}
                          {cinemaState.granted.includes(m.username) && <span style={{ marginLeft: "3px" }}>🎙</span>}
                        </span>
                        <span style={{ fontSize: "9px", color: C.textFaint }}>{timeStr}</span>
                      </div>
                      <div style={{
                        background: m.username === myUsername ? "rgba(124,58,237,0.2)" : "rgba(255,255,255,0.05)",
                        border: `1px solid ${m.username === myUsername ? C.borderBright : C.border}`,
                        padding: "6px 10px", borderRadius: "0 10px 10px 10px",
                        fontSize: "12px", color: C.text, lineHeight: 1.45, wordBreak: "break-word",
                      }}>
                        {m.text}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={chatBottomRef} />
            </div>

            {/* Video suggest panel */}
            {showSuggest && (
              <div style={{ padding: "8px 12px", borderTop: `1px solid ${C.border}`, background: "rgba(251,191,36,0.08)", animation: "slideIn .2s ease" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#fbbf24", marginBottom: "6px" }}>🎬 YouTube URL yapıştır</div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <input
                    ref={suggestRef}
                    type="text" value={suggestInput}
                    onChange={(e) => setSuggestInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") sendSuggest(); if (e.key === "Escape") setShowSuggest(false); }}
                    placeholder="https://youtu.be/..."
                    style={{ flex: 1, background: "rgba(251,191,36,0.1)", border: "1px solid rgba(251,191,36,0.35)", color: C.text, padding: "6px 10px", borderRadius: "6px", fontSize: "11px" }}
                  />
                  <button onClick={sendSuggest} style={{ background: "#fbbf24", border: "none", color: "#3d2400", padding: "6px 10px", borderRadius: "6px", cursor: "pointer", fontWeight: 700, fontSize: "11px" }}>Öner</button>
                  <button onClick={() => setShowSuggest(false)} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.1)", color: C.textDim, padding: "6px 8px", borderRadius: "6px", cursor: "pointer", fontSize: "11px" }}>✕</button>
                </div>
              </div>
            )}

            {/* Input */}
            <div style={{ padding: "8px 10px", borderTop: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: "6px" }}>
              {isGranted && !showSuggest && (
                <button onClick={() => setShowSuggest(true)} style={{
                  background: "rgba(251,191,36,0.12)", border: "1px solid rgba(251,191,36,0.3)",
                  color: "#fbbf24", padding: "5px 10px", borderRadius: "6px",
                  cursor: "pointer", fontSize: "11px", fontWeight: 600, alignSelf: "flex-start",
                  display: "flex", alignItems: "center", gap: "5px",
                }}>
                  🎬 Video Öner
                </button>
              )}
              <div style={{ display: "flex", gap: "6px" }}>
                <input
                  type="text" value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") sendChat(); }}
                  placeholder="Sinema sohbeti..."
                  maxLength={500}
                  style={{
                    flex: 1, background: "rgba(124,58,237,0.1)",
                    border: `1px solid ${C.border}`, color: C.text,
                    padding: "8px 12px", borderRadius: "20px", fontSize: "12px",
                  }}
                />
                <button onClick={sendChat} style={{
                  background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
                  border: "none", color: "white", width: "34px", height: "34px",
                  borderRadius: "50%", cursor: "pointer", fontSize: "14px",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  boxShadow: `0 4px 12px ${C.accentSoft}`, flexShrink: 0,
                }}>➤</button>
              </div>
            </div>
          </>
        ) : (
          <MembersTab
            cinemaState={cinemaState} profileVisuals={profileVisuals}
            myUsername={myUsername} isAdmin={isAdmin} onGrant={grantSoz}
          />
        )}
      </aside>
    </div>
  );
}

// ── Odalar (main theater view) ────────────────────────────────────
function OdalarView({
  ytId, videoTitle, cinemaState, myUsername, profileVisuals,
  isAdmin, mySeatNum, onPickVideo, onTakeSeat, isMobile, ytRef,
}: {
  ytId: string | null;
  videoTitle: string | null;
  cinemaState: CinemaState;
  myUsername: string;
  profileVisuals: Record<string, ProfileVisual>;
  isAdmin: boolean;
  mySeatNum: number | null;
  onPickVideo: () => void;
  onTakeSeat: (n: number) => void;
  isMobile: boolean;
  ytRef: React.RefObject<HTMLIFrameElement | null>;
}) {
  const rows = [[1, 10], [11, 20], [21, 30]];
  const rowScales = isMobile ? [1, 0.92, 0.84] : [1, 0.94, 0.88];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>

      {/* ── Theater Screen (fixed height) ── */}
      <div style={{
        flexShrink: 0,
        padding: isMobile ? "8px 8px 0" : "10px 16px 0",
      }}>
        <div style={{
          position: "relative",
          background: "linear-gradient(180deg, #0a0318 0%, #100420 100%)",
          borderRadius: "14px",
          border: `1px solid ${C.border}`,
          animation: "cinGlow 4s ease-in-out infinite",
          overflow: "hidden",
          paddingBottom: "10px",
        }}>
          {/* Purple side curtain lights */}
          <div style={{
            position: "absolute", left: 0, top: 0, bottom: 0, width: "8px",
            background: `linear-gradient(180deg, transparent 10%, ${C.accentBright} 50%, transparent 90%)`,
            opacity: 0.3, filter: "blur(4px)",
          }} />
          <div style={{
            position: "absolute", right: 0, top: 0, bottom: 0, width: "8px",
            background: `linear-gradient(180deg, transparent 10%, ${C.accentBright} 50%, transparent 90%)`,
            opacity: 0.3, filter: "blur(4px)",
          }} />

          {/* Title bar */}
          <div style={{ padding: isMobile ? "8px 10px 6px" : "8px 14px 6px", display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{
              width: "20px", height: "20px", background: "#ff0000",
              borderRadius: "4px", display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "9px", fontWeight: 900, color: "white", flexShrink: 0,
            }}>▶</div>
            <span style={{
              fontSize: "12px", fontWeight: 600, color: C.text,
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1,
            }}>
              {videoTitle ?? "Video seçilmedi"}
            </span>
            {isAdmin && (
              <button onClick={onPickVideo} style={{
                marginLeft: "auto", background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                color: C.textDim, padding: "3px 8px", borderRadius: "5px", cursor: "pointer", fontSize: "10px", flexShrink: 0,
              }}>Değiştir</button>
            )}
          </div>

          {/* YouTube iframe — height constrained so seats are visible */}
          <div style={{
            padding: isMobile ? "0 8px" : "0 14px",
            display: "flex", justifyContent: "center",
          }}>
            <div style={{
              height: isMobile ? "clamp(140px, 28vw, 200px)" : "clamp(190px, 34vh, 265px)",
              aspectRatio: "16/9",
              maxWidth: "100%",
              borderRadius: "10px",
              overflow: "hidden",
              boxShadow: "0 0 40px rgba(124,58,237,0.35), inset 0 0 60px rgba(0,0,0,0.5)",
              border: `1px solid ${C.borderBright}`,
              background: "#000",
            }}>
              {ytId ? (
                <iframe
                  key={ytId}
                  ref={ytRef}
                  src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&enablejsapi=1`}
                  title={videoTitle ?? "video"}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  style={{ width: "100%", height: "100%", border: 0 }}
                />
              ) : (
                <div style={{
                  width: "100%", height: "100%", display: "flex", flexDirection: "column",
                  alignItems: "center", justifyContent: "center", gap: "10px",
                  background: "radial-gradient(ellipse, #1a0735, #060210)",
                }}>
                  <div style={{ fontSize: isMobile ? "36px" : "46px" }}>🎬</div>
                  <p style={{ color: C.textDim, fontSize: "12px", margin: 0, textAlign: "center", padding: "0 16px" }}>
                    Birlikte izlemek için bir video seçin
                  </p>
                  {isAdmin ? (
                    <button onClick={onPickVideo} style={{
                      background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
                      color: "white", border: "none", padding: "8px 18px", borderRadius: "8px",
                      cursor: "pointer", fontWeight: 700, fontSize: "12px",
                      boxShadow: `0 4px 14px ${C.accentSoft}`,
                    }}>▶ YouTube'dan Seç</button>
                  ) : (
                    <p style={{ color: C.textFaint, fontSize: "11px", margin: 0 }}>Yönetici video seçince başlar</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Floor accent lights */}
          <div style={{ display: "flex", justifyContent: "space-around", padding: "8px 15% 0", gap: "4px" }}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} style={{
                width: "3px", height: "10px",
                background: "linear-gradient(180deg, #fbbf24, transparent)",
                borderRadius: "2px", filter: "blur(1px)",
                boxShadow: "0 0 6px #fbbf24", opacity: 0.65,
              }} />
            ))}
          </div>
        </div>
      </div>

      {/* ── Seat instruction + rows (scrollable) ── */}
      <div className="cin-scroll" style={{
        flex: 1, overflowY: "auto",
        padding: isMobile ? "8px 6px 10px" : "10px 14px 12px",
      }}>
        <div style={{ textAlign: "center", marginBottom: isMobile ? "8px" : "10px", color: C.textDim, fontSize: "10px" }}>
          {mySeatNum
            ? `🪑 Koltuk #${mySeatNum}'de oturuyorsunuz — başka koltuğa tıklayarak değiştirebilirsiniz`
            : "Bir koltuğa tıklayarak otur!"}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: isMobile ? "10px" : "14px" }}>
          {rows.map(([start, end], rowIdx) => {
            const scale = rowScales[rowIdx];
            const seatNums = Array.from({ length: end - start + 1 }, (_, i) => start + i);
            return (
              <div key={rowIdx} style={{
                display: "flex", justifyContent: "center",
                gap: isMobile ? "4px" : "8px",
                transform: `scale(${scale})`, transformOrigin: "center top",
              }}>
                {seatNums.map((seatNum) => {
                  const occupant = cinemaState.seats[String(seatNum)];
                  const isMe = occupant === myUsername;
                  const vis = profileVisuals[occupant ?? ""] ?? {};
                  const hasHand = occupant ? cinemaState.hands.includes(occupant) : false;
                  const hasGrant = occupant ? cinemaState.granted.includes(occupant) : false;
                  const isVip = vis.isVip;
                  const isOccAdmin = vis.role === "administrator" || vis.role === "moderator";

                  return (
                    <div
                      key={seatNum}
                      className="seat-btn"
                      onClick={() => onTakeSeat(seatNum)}
                      title={occupant ? `${occupant} · Koltuk #${seatNum}` : `Koltuk #${seatNum} — Boş`}
                      style={{
                        display: "flex", flexDirection: "column", alignItems: "center", gap: "3px",
                        cursor: occupant && !isMe ? "default" : "pointer",
                        position: "relative", transition: "transform .15s",
                        minWidth: isMobile ? "36px" : "48px",
                      }}
                    >
                      {/* Badge */}
                      {occupant && (isOccAdmin || isVip || hasGrant || hasHand) && (
                        <div style={{ position: "absolute", top: "-9px", left: "50%", transform: "translateX(-50%)", fontSize: "9px", zIndex: 2 }}>
                          {isOccAdmin ? "👑" : hasGrant ? "🎙" : hasHand ? "✋" : "⭐"}
                        </div>
                      )}

                      {/* Seat circle */}
                      {occupant ? (
                        <div style={{
                          width: isMobile ? "36px" : "46px", height: isMobile ? "36px" : "46px",
                          borderRadius: "50%", overflow: "hidden",
                          background: vis.photoUrl ? "transparent" : `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: isMobile ? "14px" : "18px", fontWeight: 800, color: "white",
                          border: isMe ? "2.5px solid #4ade80" : hasGrant ? "2.5px solid #fbbf24" : `2px solid ${C.borderBright}`,
                          boxShadow: isMe ? "0 0 16px rgba(74,222,128,0.6)" : hasGrant ? "0 0 16px rgba(251,191,36,0.5)" : `0 0 12px rgba(124,58,237,0.5)`,
                          animation: "seatFloat 3.5s ease-in-out infinite",
                          animationDelay: `${(seatNum % 5) * 0.4}s`,
                        }}>
                          {vis.photoUrl
                            ? <img src={vis.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            : occupant.charAt(0).toUpperCase()}
                        </div>
                      ) : (
                        <div className="seat-empty" style={{
                          width: isMobile ? "36px" : "46px", height: isMobile ? "36px" : "46px",
                          borderRadius: "50%",
                          background: "rgba(124,58,237,0.06)",
                          border: "2px dashed rgba(124,58,237,0.28)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: isMobile ? "11px" : "12px", fontWeight: 700,
                          color: "rgba(124,58,237,0.45)", transition: "all .2s",
                        }}>
                          {seatNum}
                        </div>
                      )}

                      {/* Cushion */}
                      <div style={{
                        width: isMobile ? "32px" : "40px", height: isMobile ? "6px" : "8px",
                        borderRadius: "50%",
                        background: occupant
                          ? `radial-gradient(ellipse, ${isMe ? "rgba(74,222,128,0.4)" : "rgba(124,58,237,0.45)"}, transparent)`
                          : "rgba(124,58,237,0.08)",
                        filter: "blur(2px)",
                      }} />

                      {/* Name */}
                      <div style={{
                        fontSize: isMobile ? "7px" : "8px", fontWeight: 700,
                        color: occupant ? (isMe ? "#4ade80" : (profileVisuals[occupant]?.nickColor ?? C.text)) : C.textFaint,
                        maxWidth: isMobile ? "36px" : "48px",
                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        textAlign: "center",
                      }}>
                        {occupant ?? ""}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div style={{ height: "8px" }} />
      </div>
    </div>
  );
}

// ── Arkadaşlar view ───────────────────────────────────────────────
function ArkadaslarView({
  cinemaState, profileVisuals, myUsername, onlineUsernames,
}: {
  cinemaState: CinemaState;
  profileVisuals: Record<string, ProfileVisual>;
  myUsername: string;
  onlineUsernames: string[];
}) {
  const [friends, setFriends] = useState<string[]>(getLocalFriends);
  const [searchTerm, setSearchTerm] = useState("");

  const addFriend = (u: string) => {
    const next = [...friends.filter(f => f !== u), u];
    setFriends(next);
    localStorage.setItem("sohbet_friends", JSON.stringify(next));
  };
  const removeFriend = (u: string) => {
    const next = friends.filter(f => f !== u);
    setFriends(next);
    localStorage.setItem("sohbet_friends", JSON.stringify(next));
  };

  // All known users (cinema + online), excluding self
  const allKnown = [...new Set([...cinemaState.members, ...onlineUsernames])].filter(u => u !== myUsername);
  const filtered = searchTerm
    ? allKnown.filter(u => u.toLowerCase().includes(searchTerm.toLowerCase()))
    : allKnown;

  const myFriends = friends.filter(f => allKnown.includes(f));
  const others = filtered.filter(u => !friends.includes(u));

  const UserRow = ({ u, isFriend }: { u: string; isFriend: boolean }) => {
    const v = profileVisuals[u] ?? {};
    const inCinema = cinemaState.members.includes(u);
    const seatEntry = Object.entries(cinemaState.seats).find(([, us]) => us === u);
    const seatNum = seatEntry ? Number(seatEntry[0]) : null;
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: "9px",
        background: isFriend ? "rgba(124,58,237,0.12)" : "rgba(124,58,237,0.05)",
        border: `1px solid ${isFriend ? C.borderBright : C.border}`,
        borderRadius: "10px", padding: "9px 11px", marginBottom: "5px",
      }}>
        <div style={{
          width: "36px", height: "36px", borderRadius: "50%", flexShrink: 0,
          background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
          overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "13px", fontWeight: 700, border: `2px solid ${isFriend ? C.accentBright : C.border}`,
        }}>
          {v.photoUrl ? <img src={v.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : u.charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: v.nickColor ?? C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {u}
            {v.role === "administrator" && " 👑"}
            {v.isVip && v.role !== "administrator" && " ⭐"}
          </div>
          <div style={{ fontSize: "10px", color: C.textFaint }}>
            {inCinema ? (seatNum ? `Koltuk #${seatNum}` : "Odada · Ayakta") : "Çevrimiçi"}
          </div>
        </div>
        {isFriend ? (
          <button onClick={() => removeFriend(u)} style={{
            background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.25)",
            color: "#f87171", padding: "4px 8px", borderRadius: "6px",
            cursor: "pointer", fontSize: "10px", fontWeight: 700, flexShrink: 0,
          }}>Çıkar</button>
        ) : (
          <button onClick={() => addFriend(u)} style={{
            background: `linear-gradient(135deg, ${C.accent}, #9333ea)`,
            border: "none", color: "white", padding: "4px 9px", borderRadius: "6px",
            cursor: "pointer", fontSize: "10px", fontWeight: 700, flexShrink: 0,
            boxShadow: `0 2px 8px ${C.accentSoft}`,
          }}>+ Ekle</button>
        )}
      </div>
    );
  };

  return (
    <div className="cin-scroll" style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
      <div style={{ fontSize: "15px", fontWeight: 800, marginBottom: "12px" }}>👥 Arkadaşlar</div>

      {/* Search */}
      <input
        type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
        placeholder="Kullanıcı ara..."
        style={{
          width: "100%", background: "rgba(124,58,237,0.08)", border: `1px solid ${C.border}`,
          color: C.text, padding: "8px 12px", borderRadius: "8px", fontSize: "12px",
          marginBottom: "14px", boxSizing: "border-box",
        }}
      />

      {/* My friends */}
      {myFriends.length > 0 && (
        <>
          <div style={{ fontSize: "10px", fontWeight: 700, color: C.textFaint, textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>
            Arkadaşlarım ({myFriends.length})
          </div>
          {myFriends.map(u => <UserRow key={u} u={u} isFriend />)}
          <div style={{ height: "10px" }} />
        </>
      )}

      {/* Other users */}
      {others.length > 0 && (
        <>
          <div style={{ fontSize: "10px", fontWeight: 700, color: C.textFaint, textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>
            {searchTerm ? "Arama Sonuçları" : "Çevrimiçi Kullanıcılar"} ({others.length})
          </div>
          {others.map(u => <UserRow key={u} u={u} isFriend={false} />)}
        </>
      )}

      {allKnown.length === 0 && (
        <div style={{ textAlign: "center", color: C.textFaint, fontSize: "13px", marginTop: "40px" }}>
          Henüz kimse yok
        </div>
      )}
      {searchTerm && filtered.length === 0 && (
        <div style={{ textAlign: "center", color: C.textFaint, fontSize: "12px", marginTop: "20px" }}>
          "{searchTerm}" bulunamadı
        </div>
      )}
    </div>
  );
}

// ── Bildirimler view ──────────────────────────────────────────────
function BildirimlerView({ cinemaState, onGrant }: { cinemaState: CinemaState; onGrant?: (u: string) => void }) {
  return (
    <div className="cin-scroll" style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
      <div style={{ fontSize: "15px", fontWeight: 800, marginBottom: "14px" }}>🔔 Bildirimler</div>
      {cinemaState.hands.length === 0 && cinemaState.granted.length === 0 && (
        <div style={{ textAlign: "center", color: C.textFaint, fontSize: "13px", marginTop: "40px" }}>
          Bildirim yok
        </div>
      )}
      {cinemaState.hands.length > 0 && (
        <>
          <div style={{ fontSize: "11px", fontWeight: 700, color: "#fbbf24", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "1px" }}>
            ✋ Söz İsteyenler ({cinemaState.hands.length})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "16px" }}>
            {cinemaState.hands.map((u) => (
              <div key={u} style={{
                display: "flex", alignItems: "center", gap: "10px",
                background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.25)",
                borderRadius: "10px", padding: "9px 12px",
              }}>
                <div style={{
                  width: "32px", height: "32px", borderRadius: "50%",
                  background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "12px", fontWeight: 700, color: "white",
                }}>
                  {u.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "12px", fontWeight: 700 }}>{u}</div>
                  <div style={{ fontSize: "10px", color: "#fbbf24" }}>Söz istiyor</div>
                </div>
                {onGrant && (
                  <button onClick={() => onGrant(u)} style={{
                    background: "#fbbf24", border: "none", color: "#3d2400",
                    padding: "5px 10px", borderRadius: "6px", cursor: "pointer", fontSize: "10px", fontWeight: 800,
                  }}>Söz Ver</button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      {cinemaState.granted.length > 0 && (
        <>
          <div style={{ fontSize: "11px", fontWeight: 700, color: "#4ade80", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "1px" }}>
            🎙 Söz Hakkında ({cinemaState.granted.length})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {cinemaState.granted.map((u) => (
              <div key={u} style={{
                display: "flex", alignItems: "center", gap: "10px",
                background: "rgba(74,222,128,0.06)", border: "1px solid rgba(74,222,128,0.2)",
                borderRadius: "10px", padding: "9px 12px",
              }}>
                <div style={{
                  width: "32px", height: "32px", borderRadius: "50%",
                  background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "12px", fontWeight: 700, color: "white",
                }}>
                  {u.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "12px", fontWeight: 700 }}>{u}</div>
                  <div style={{ fontSize: "10px", color: "#4ade80" }}>Söz hakkında 🎙</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Ayarlar view ──────────────────────────────────────────────────
function AyarlarView({
  micOn, camOn, volume, onMic, onCam, onVolume,
  notifSounds, onNotifSounds, reactionsEnabled, onReactions,
  selectedQuality, onQuality,
}: {
  micOn: boolean; camOn: boolean; volume: number;
  onMic: () => void; onCam: () => void; onVolume: (v: number) => void;
  notifSounds: boolean; onNotifSounds: () => void;
  reactionsEnabled: boolean; onReactions: () => void;
  selectedQuality: string; onQuality: (q: string) => void;
}) {
  const Toggle = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
    <div onClick={onClick} style={{
      width: "42px", height: "22px", borderRadius: "11px",
      background: on ? C.accent : "rgba(255,255,255,0.15)",
      cursor: "pointer", position: "relative", transition: "background .2s", flexShrink: 0,
    }}>
      <div style={{
        width: "18px", height: "18px", borderRadius: "50%", background: "white",
        position: "absolute", top: "2px",
        left: on ? "22px" : "2px", transition: "left .2s",
        boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
      }} />
    </div>
  );

  const Row = ({ label, sub, on, onToggle }: { label: string; sub?: string; on: boolean; onToggle: () => void }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
      <div>
        <div style={{ fontSize: "12px", color: C.text }}>{label}</div>
        {sub && <div style={{ fontSize: "10px", color: C.textFaint, marginTop: "2px" }}>{sub}</div>}
      </div>
      <Toggle on={on} onClick={onToggle} />
    </div>
  );

  return (
    <div className="cin-scroll" style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
      <div style={{ fontSize: "15px", fontWeight: 800, marginBottom: "14px" }}>⚙️ Ayarlar</div>

      {/* Ses Ayarları */}
      <div style={{ background: "rgba(124,58,237,0.08)", border: `1px solid ${C.border}`, borderRadius: "12px", padding: "14px", marginBottom: "12px" }}>
        <div style={{ fontSize: "11px", fontWeight: 700, marginBottom: "14px", color: C.textDim, textTransform: "uppercase", letterSpacing: "0.8px" }}>
          🎵 Ses Ayarları
        </div>
        <Row label="Mikrofon" sub={micOn ? "Açık — diğerleri duyabilir" : "Kapalı"} on={micOn} onToggle={onMic} />
        <Row label="Kamera" sub={camOn ? "Açık — diğerleri görebilir" : "Kapalı"} on={camOn} onToggle={onCam} />
        <Row label="Bildirim Sesleri" sub="Yeni mesaj ve söz bildirimleri" on={notifSounds} onToggle={onNotifSounds} />
        <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span style={{ fontSize: "12px", color: C.text }}>Video Ses Seviyesi</span>
            <span style={{ fontSize: "12px", fontWeight: 700, color: C.accentBright }}>{volume}%</span>
          </div>
          <input
            type="range" min={0} max={100} value={volume}
            onChange={(e) => onVolume(Number(e.target.value))}
            style={{ width: "100%", accentColor: C.accentBright, cursor: "pointer" }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: C.textFaint, marginTop: "4px" }}>
            <span>0%</span><span>50%</span><span>100%</span>
          </div>
        </div>
      </div>

      {/* Video Ayarları */}
      <div style={{ background: "rgba(124,58,237,0.08)", border: `1px solid ${C.border}`, borderRadius: "12px", padding: "14px", marginBottom: "12px" }}>
        <div style={{ fontSize: "11px", fontWeight: 700, marginBottom: "14px", color: C.textDim, textTransform: "uppercase", letterSpacing: "0.8px" }}>
          🎬 Video Ayarları
        </div>
        <Row label="Tepki Efektleri" sub="Uçan emoji animasyonları" on={reactionsEnabled} onToggle={onReactions} />
        <div style={{ marginTop: "4px" }}>
          <div style={{ fontSize: "12px", color: C.text, marginBottom: "10px" }}>Video Kalitesi</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {["Otomatik", "1080p", "720p", "480p", "360p"].map((q) => (
              <button key={q} onClick={() => onQuality(q)} style={{
                padding: "5px 12px", borderRadius: "6px", cursor: "pointer",
                fontSize: "11px", fontWeight: 700,
                background: selectedQuality === q ? `linear-gradient(135deg, ${C.accent}, #9333ea)` : "rgba(124,58,237,0.1)",
                border: `1px solid ${selectedQuality === q ? C.accentBright : C.border}`,
                color: selectedQuality === q ? "white" : C.textDim,
                boxShadow: selectedQuality === q ? `0 2px 8px ${C.accentSoft}` : "none",
                transition: "all .15s",
              }}>{q}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Hakkında */}
      <div style={{ background: "rgba(124,58,237,0.05)", border: `1px solid ${C.border}`, borderRadius: "12px", padding: "14px" }}>
        <div style={{ fontSize: "11px", fontWeight: 700, marginBottom: "10px", color: C.textDim, textTransform: "uppercase", letterSpacing: "0.8px" }}>
          ℹ️ Sinema Odası
        </div>
        <div style={{ fontSize: "11px", color: C.textFaint, lineHeight: 1.6 }}>
          Sinema odasında YouTube videolarını eş zamanlı izleyebilirsiniz. Yöneticiler video seçer, 
          kullanıcılar koltuğa oturabilir ve tepki gönderebilir.
        </div>
      </div>
    </div>
  );
}

// ── Members tab ────────────────────────────────────────────────────
function MembersTab({ cinemaState, profileVisuals, myUsername, isAdmin, onGrant }: {
  cinemaState: CinemaState;
  profileVisuals: Record<string, ProfileVisual>;
  myUsername: string;
  isAdmin: boolean;
  onGrant: (u: string) => void;
}) {
  return (
    <div className="cin-scroll" style={{ flex: 1, overflowY: "auto", padding: "8px 10px" }}>
      {cinemaState.members.length === 0 && (
        <div style={{ color: C.textFaint, fontSize: "12px", textAlign: "center", marginTop: "20px" }}>
          Odada kimse yok
        </div>
      )}
      {cinemaState.members.map((m) => {
        const v = profileVisuals[m] ?? {};
        const isMe = m === myUsername;
        const hasHand = cinemaState.hands.includes(m);
        const hasGrant = cinemaState.granted.includes(m);
        const seatEntry = Object.entries(cinemaState.seats).find(([, u]) => u === m);
        const seatNum = seatEntry ? Number(seatEntry[0]) : null;
        return (
          <div key={m} style={{
            display: "flex", alignItems: "center", gap: "8px",
            padding: "7px 8px", borderRadius: "8px", marginBottom: "3px",
            background: isMe ? "rgba(124,58,237,0.15)" : "transparent",
          }}>
            <div style={{
              width: "30px", height: "30px", borderRadius: "50%", flexShrink: 0,
              background: `linear-gradient(135deg, ${C.accent}, ${C.rose})`,
              overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "11px", fontWeight: 700,
              border: `1.5px solid ${hasGrant ? "#fbbf24" : C.borderBright}`,
            }}>
              {v.photoUrl ? <img src={v.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : m.charAt(0).toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: v.nickColor ?? C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {m}
                {v.role === "administrator" && " 👑"}
                {v.isVip && v.role !== "administrator" && " ⭐"}
                {isMe && <span style={{ color: C.textFaint, fontSize: "9px" }}> (Sen)</span>}
              </div>
              <div style={{ fontSize: "9px", color: C.textFaint }}>
                {seatNum ? `Koltuk #${seatNum}` : "Ayakta"}
                {hasHand && " · ✋ Söz istiyor"}
                {hasGrant && " · 🎙 Söz hakkında"}
              </div>
            </div>
            {isAdmin && hasHand && !hasGrant && (
              <button onClick={() => onGrant(m)} style={{
                background: "#fbbf24", border: "none", color: "#3d2400",
                padding: "3px 7px", borderRadius: "5px", cursor: "pointer",
                fontSize: "9px", fontWeight: 800, flexShrink: 0,
              }}>Söz Ver</button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Style helpers ─────────────────────────────────────────────────
const topIconBtn: React.CSSProperties = {
  background: "rgba(124,58,237,0.12)", border: `1px solid ${C.border}`,
  color: C.text, width: "34px", height: "34px", borderRadius: "8px",
  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
  fontSize: "15px", flexShrink: 0,
};
const controlBtn: React.CSSProperties = {
  padding: "7px 11px", borderRadius: "8px", cursor: "pointer",
  display: "flex", alignItems: "center", gap: "5px",
  fontSize: "12px", fontWeight: 600, flexShrink: 0, transition: "opacity .15s",
};
