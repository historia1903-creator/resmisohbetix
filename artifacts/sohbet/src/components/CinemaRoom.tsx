import { useState, useEffect, useRef, useMemo } from "react";
import type { YtItem } from "./YouTubePanel";

interface OnlineUser {
  id: string;
  username: string;
  status?: string;
}

interface ChatMessage {
  id: number;
  username: string;
  text: string;
  timestamp: string;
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

interface Props {
  myUsername: string;
  onlineUsers: OnlineUser[];
  messages: ChatMessage[];
  profileVisuals: Record<string, ProfileVisual>;
  currentVideo: YtItem | null;
  onPickVideo: () => void;
  onStopVideo: () => void;
  onSendMessage: (text: string) => void;
  onClose: () => void;
}

const COLORS = {
  bgFar: "#0d0418",
  bgMid: "#1a0930",
  bgNear: "#2a0d4d",
  accent: "#a855f7",
  accentSoft: "rgba(168,85,247,0.35)",
  rose: "#ec4899",
  card: "rgba(30,12,55,0.85)",
  cardBorder: "rgba(168,85,247,0.25)",
  text: "#ede9fe",
  textDim: "rgba(237,233,254,0.65)",
  textFaint: "rgba(237,233,254,0.4)",
};

export function CinemaRoom({
  myUsername, onlineUsers, messages, profileVisuals, currentVideo,
  onPickVideo, onStopVideo, onSendMessage, onClose,
}: Props) {
  const [chatInput, setChatInput] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "members">("chat");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" && window.innerWidth < 900);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 900);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Build seats — distribute users across 3 rows (5 + 5 + 7)
  const seats = useMemo(() => {
    const all = [...onlineUsers].slice(0, 17);
    // Ensure I'm in the list
    if (!all.some((u) => u.username === myUsername)) {
      all.unshift({ id: "self", username: myUsername });
    }
    return all;
  }, [onlineUsers, myUsername]);

  const row1 = seats.slice(0, 5);
  const row2 = seats.slice(5, 10);
  const row3 = seats.slice(10, 17);

  const send = () => {
    const t = chatInput.trim();
    if (!t) return;
    onSendMessage(t);
    setChatInput("");
  };

  const myVisual = profileVisuals[myUsername];

  const ytId = currentVideo?.videoId;

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 5500,
      background: `radial-gradient(ellipse at top, ${COLORS.bgNear} 0%, ${COLORS.bgMid} 40%, ${COLORS.bgFar} 100%)`,
      color: COLORS.text, display: "flex", overflow: "hidden",
      fontFamily: "system-ui, -apple-system, sans-serif",
    }}>
      <style>{`
        @keyframes cinemaGlow { 0%,100% { box-shadow: 0 0 30px ${COLORS.accentSoft}, inset 0 0 40px rgba(168,85,247,0.08); } 50% { box-shadow: 0 0 50px rgba(168,85,247,0.55), inset 0 0 60px rgba(168,85,247,0.15); } }
        @keyframes seatFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes heartFloat { 0% { transform: translateY(0) scale(1); opacity: 0.9; } 100% { transform: translateY(-30px) scale(0.5); opacity: 0; } }
        @keyframes seatPulse { 0%,100% { box-shadow: 0 0 12px rgba(168,85,247,0.5), inset 0 4px 8px rgba(0,0,0,0.5); } 50% { box-shadow: 0 0 22px rgba(168,85,247,0.85), inset 0 4px 8px rgba(0,0,0,0.5); } }
        .cinema-scrollbar::-webkit-scrollbar { width: 6px; }
        .cinema-scrollbar::-webkit-scrollbar-thumb { background: ${COLORS.accentSoft}; border-radius: 3px; }
        .cinema-scrollbar::-webkit-scrollbar-track { background: transparent; }
        @media (max-width: 899px) {
          .cinema-left-nav.cinema-mobile-hidden { transform: translateX(-100%); }
          .cinema-right-chat.cinema-mobile-hidden { transform: translateX(100%); }
        }
      `}</style>

      {/* ── LEFT NAV ──────────────────────────────────────── */}
      <aside
        className={`cinema-left-nav ${isMobile && !navOpen ? "cinema-mobile-hidden" : ""}`}
        style={{
          width: isMobile ? "230px" : "210px",
          background: "rgba(13,4,24,0.92)",
          borderRight: `1px solid ${COLORS.cardBorder}`,
          display: "flex", flexDirection: "column",
          flexShrink: 0,
          backdropFilter: "blur(12px)",
          transition: "transform 0.3s",
          position: isMobile ? "absolute" : "relative",
          top: 0, bottom: 0, left: 0, zIndex: 20,
        }}
      >
        {/* Logo */}
        <div style={{ padding: "16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: `1px solid ${COLORS.cardBorder}` }}>
          <div style={{
            width: "32px", height: "32px", borderRadius: "8px",
            background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.rose})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: `0 0 14px ${COLORS.accentSoft}`,
          }}>
            <span style={{ fontSize: "16px" }}>▶</span>
          </div>
          <span style={{ fontSize: "16px", fontWeight: 800, letterSpacing: "0.5px" }}>Sohbetix</span>
        </div>

        {/* Nav items */}
        <nav style={{ flex: 1, padding: "12px 8px", display: "flex", flexDirection: "column", gap: "4px" }}>
          {[
            { icon: "🏠", label: "Odalar", active: true },
            { icon: "🧭", label: "Keşfet" },
            { icon: "👥", label: "Arkadaşlar" },
            { icon: "🔔", label: "Bildirimler" },
            { icon: "⚙️", label: "Ayarlar" },
          ].map((it) => (
            <button
              key={it.label}
              style={{
                background: it.active ? "rgba(168,85,247,0.18)" : "transparent",
                border: it.active ? `1px solid ${COLORS.cardBorder}` : "1px solid transparent",
                color: it.active ? COLORS.text : COLORS.textDim,
                padding: "10px 12px", borderRadius: "8px",
                cursor: "pointer", textAlign: "left",
                display: "flex", alignItems: "center", gap: "10px",
                fontSize: "13px", fontWeight: 600,
              }}
            >
              <span style={{ fontSize: "16px" }}>{it.icon}</span>
              <span>{it.label}</span>
            </button>
          ))}
        </nav>

        {/* Premium button */}
        <div style={{ padding: "10px" }}>
          <button style={{
            width: "100%", padding: "10px",
            background: `linear-gradient(135deg, #fbbf24, #f59e0b)`,
            color: "#3d2400", border: "none", borderRadius: "8px",
            cursor: "pointer", fontWeight: 800, fontSize: "13px",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            boxShadow: "0 4px 12px rgba(251,191,36,0.4)",
          }}>
            👑 Premium'a Geç
          </button>
        </div>

        {/* User profile */}
        <div style={{
          padding: "12px", borderTop: `1px solid ${COLORS.cardBorder}`,
          display: "flex", alignItems: "center", gap: "10px",
        }}>
          <div style={{
            width: "36px", height: "36px", borderRadius: "50%",
            background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.rose})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "14px", fontWeight: 700, color: "white",
            overflow: "hidden", flexShrink: 0,
            border: `2px solid ${COLORS.accent}`,
          }}>
            {myVisual?.photoUrl
              ? <img src={myVisual.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : myUsername.charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "12px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {myUsername}
            </div>
            <div style={{ fontSize: "10px", color: "#4ade80", display: "flex", alignItems: "center", gap: "4px" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#4ade80", display: "inline-block" }} />
              Çevrimiçi
            </div>
          </div>
        </div>
      </aside>

      {/* ── CENTER STAGE ──────────────────────────────────── */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, position: "relative" }}>
        {/* Top bar with mobile toggles */}
        <div style={{
          padding: "10px 14px", display: "flex", alignItems: "center", gap: "10px",
          borderBottom: `1px solid ${COLORS.cardBorder}`, background: "rgba(13,4,24,0.5)",
          flexShrink: 0, backdropFilter: "blur(8px)",
        }}>
          {isMobile && (
            <button onClick={() => setNavOpen((v) => !v)} style={iconBtnStyle} aria-label="Menüyü aç" title="Menü">☰</button>
          )}
          <div style={{ flex: 1, fontSize: "14px", fontWeight: 700 }}>
            🎬 {currentVideo?.title ?? "Sinema Modu"}
          </div>
          <button onClick={onPickVideo} style={{ ...pillBtnStyle, background: "#dc2626" }} title="YouTube'dan video seç">
            ▶ Video Seç
          </button>
          {currentVideo && (
            <button onClick={onStopVideo} style={pillBtnStyle} title="Videoyu durdur">⏹</button>
          )}
          {isMobile && (
            <button onClick={() => setChatOpen((v) => !v)} style={iconBtnStyle} aria-label="Sohbeti aç" title="Sohbet">💬</button>
          )}
        </div>

        {/* Stage area */}
        <div className="cinema-scrollbar" style={{ flex: 1, overflow: "auto", padding: isMobile ? "10px" : "18px 24px" }}>
          {/* Theater screen */}
          <div style={{
            position: "relative",
            background: "linear-gradient(180deg, #0a0418 0%, #1a0930 100%)",
            borderRadius: "14px",
            padding: isMobile ? "12px 12px 18px" : "22px 28px 30px",
            border: `1px solid ${COLORS.cardBorder}`,
            animation: "cinemaGlow 4s ease-in-out infinite",
            marginBottom: isMobile ? "16px" : "24px",
          }}>
            {/* Curtain hints — left/right purple side lights */}
            <div style={{
              position: "absolute", left: 0, top: "10%", bottom: "10%", width: "8px",
              background: `linear-gradient(180deg, transparent, ${COLORS.accent}, transparent)`,
              opacity: 0.4, filter: "blur(4px)",
            }} />
            <div style={{
              position: "absolute", right: 0, top: "10%", bottom: "10%", width: "8px",
              background: `linear-gradient(180deg, transparent, ${COLORS.accent}, transparent)`,
              opacity: 0.4, filter: "blur(4px)",
            }} />

            {/* YouTube screen */}
            <div style={{
              width: "100%", aspectRatio: "16 / 9", background: "#000",
              borderRadius: "8px", overflow: "hidden",
              boxShadow: "0 0 40px rgba(168,85,247,0.4), inset 0 0 60px rgba(0,0,0,0.8)",
              border: "1px solid rgba(168,85,247,0.3)",
              position: "relative",
            }}>
              {ytId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${currentVideo!.videoId}?autoplay=1&rel=0`}
                  title={currentVideo?.title ?? "video"}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  style={{ width: "100%", height: "100%", border: 0 }}
                />
              ) : (
                <div style={{
                  width: "100%", height: "100%", display: "flex", flexDirection: "column",
                  alignItems: "center", justifyContent: "center", gap: "14px",
                  background: "radial-gradient(ellipse, #1a0930, #0a0418)",
                }}>
                  <div style={{ fontSize: "48px" }}>🎬</div>
                  <p style={{ color: COLORS.textDim, fontSize: "13px", margin: 0 }}>Birlikte izlemek için bir video seçin</p>
                  <button onClick={onPickVideo} style={{
                    background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.rose})`,
                    color: "white", border: "none", padding: "10px 20px", borderRadius: "8px",
                    cursor: "pointer", fontWeight: 700, fontSize: "13px",
                    boxShadow: `0 4px 14px ${COLORS.accentSoft}`,
                  }}>▶ YouTube'dan Seç</button>
                </div>
              )}
            </div>

            {/* Theater floor lights (decorative) */}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "16px", padding: "0 16px" }}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} style={{
                  width: "6px", height: "16px",
                  background: `linear-gradient(180deg, #fbbf24, transparent)`,
                  borderRadius: "3px", filter: "blur(1px)",
                  boxShadow: "0 0 10px #fbbf24",
                }} />
              ))}
            </div>
          </div>

          {/* Seats — 3 rows */}
          <div style={{ display: "flex", flexDirection: "column", gap: isMobile ? "14px" : "22px", padding: isMobile ? "0 4px" : "0 20px" }}>
            <SeatRow seats={row1} myUsername={myUsername} profileVisuals={profileVisuals} />
            <SeatRow seats={row2} myUsername={myUsername} profileVisuals={profileVisuals} />
            <SeatRow seats={row3} myUsername={myUsername} profileVisuals={profileVisuals} />
          </div>
        </div>

        {/* Bottom controls */}
        <div style={{
          padding: "10px 14px", borderTop: `1px solid ${COLORS.cardBorder}`,
          background: "rgba(13,4,24,0.7)", backdropFilter: "blur(8px)",
          display: "flex", alignItems: "center", justifyContent: "center", gap: isMobile ? "8px" : "20px",
          flexShrink: 0,
        }}>
          <ControlBtn icon="🎙" label="Mikrofon" active={micOn} onClick={() => setMicOn((v) => !v)} mobile={isMobile} />
          <ControlBtn icon="📹" label="Kamera" active={camOn} onClick={() => setCamOn((v) => !v)} mobile={isMobile} />
          <ControlBtn icon="✋" label="Söz Al" active={handRaised} onClick={() => setHandRaised((v) => !v)} mobile={isMobile} />
          {isMobile && (
            <ControlBtn icon="💬" label="Sohbet" active={chatOpen} onClick={() => setChatOpen((v) => !v)} mobile={isMobile} />
          )}
          <div style={{ flex: isMobile ? 0 : 1 }} />
          <button
            onClick={onClose}
            style={{
              background: "linear-gradient(135deg, #ef4444, #b91c1c)",
              color: "white", border: "none", padding: isMobile ? "9px 12px" : "10px 18px",
              borderRadius: "8px", cursor: "pointer", fontWeight: 700,
              fontSize: isMobile ? "12px" : "13px",
              boxShadow: "0 4px 14px rgba(220,38,38,0.4)",
            }}
          >
            {isMobile ? "🚪 Çık" : "🚪 Odayı Terk Et"}
          </button>
        </div>

        {/* Mobile backdrop when nav/chat open */}
        {isMobile && (navOpen || chatOpen) && (
          <div
            onClick={() => { setNavOpen(false); setChatOpen(false); }}
            style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 10 }}
          />
        )}
      </main>

      {/* ── RIGHT CHAT ────────────────────────────────────── */}
      <aside
        className={`cinema-right-chat ${isMobile && !chatOpen ? "cinema-mobile-hidden" : ""}`}
        style={{
          width: isMobile ? "min(340px, 88vw)" : "330px",
          background: "rgba(13,4,24,0.92)",
          borderLeft: `1px solid ${COLORS.cardBorder}`,
          display: "flex", flexDirection: "column",
          flexShrink: 0,
          backdropFilter: "blur(12px)",
          transition: "transform 0.3s",
          position: isMobile ? "absolute" : "relative",
          top: 0, bottom: 0, right: 0, zIndex: 20,
        }}
      >
        {/* Tabs */}
        <div style={{ display: "flex", borderBottom: `1px solid ${COLORS.cardBorder}` }}>
          <button
            onClick={() => setActiveTab("chat")}
            style={{
              flex: 1, padding: "12px", background: "transparent", border: "none",
              color: activeTab === "chat" ? COLORS.text : COLORS.textDim,
              borderBottom: activeTab === "chat" ? `2px solid ${COLORS.accent}` : "2px solid transparent",
              cursor: "pointer", fontWeight: 700, fontSize: "13px",
            }}
          >
            Sohbet
          </button>
          <button
            onClick={() => setActiveTab("members")}
            style={{
              flex: 1, padding: "12px", background: "transparent", border: "none",
              color: activeTab === "members" ? COLORS.text : COLORS.textDim,
              borderBottom: activeTab === "members" ? `2px solid ${COLORS.accent}` : "2px solid transparent",
              cursor: "pointer", fontWeight: 700, fontSize: "13px",
            }}
          >
            Katılımcılar ({seats.length})
          </button>
        </div>

        {/* Content */}
        {activeTab === "chat" ? (
          <>
            <div className="cinema-scrollbar" style={{ flex: 1, overflowY: "auto", padding: "10px 12px" }}>
              {messages.slice(-100).map((m) => {
                const vis = profileVisuals[m.username];
                const time = new Date(m.timestamp).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
                return (
                  <div key={m.id} style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
                    <div style={{
                      width: "30px", height: "30px", borderRadius: "50%",
                      background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.rose})`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: "12px", fontWeight: 700, color: "white",
                      overflow: "hidden", flexShrink: 0,
                    }}>
                      {vis?.photoUrl
                        ? <img src={vis.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        : m.username.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
                        <span style={{ fontSize: "12px", fontWeight: 700, color: vis?.nickColor ?? COLORS.text }}>
                          {m.username}
                        </span>
                        <span style={{ fontSize: "10px", color: COLORS.textFaint }}>{time}</span>
                      </div>
                      <div style={{
                        background: "rgba(168,85,247,0.12)",
                        padding: "7px 10px", borderRadius: "10px",
                        fontSize: "12px", color: COLORS.text, lineHeight: 1.4,
                        wordBreak: "break-word",
                      }}>
                        {m.text}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={chatBottomRef} />
            </div>
            <div style={{ padding: "10px", borderTop: `1px solid ${COLORS.cardBorder}`, display: "flex", gap: "6px" }}>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") send(); }}
                placeholder="Mesajınızı yazın..."
                maxLength={500}
                style={{
                  flex: 1, background: "rgba(168,85,247,0.1)",
                  border: `1px solid ${COLORS.cardBorder}`,
                  color: COLORS.text, padding: "8px 12px", borderRadius: "20px",
                  fontSize: "12px", outline: "none",
                }}
              />
              <button onClick={send} aria-label="Mesaj gönder" title="Gönder" style={{
                background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.rose})`,
                border: "none", color: "white",
                width: "36px", height: "36px", borderRadius: "50%",
                cursor: "pointer", fontSize: "14px",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: `0 4px 12px ${COLORS.accentSoft}`,
              }}>➤</button>
            </div>
          </>
        ) : (
          <div className="cinema-scrollbar" style={{ flex: 1, overflowY: "auto", padding: "10px" }}>
            {seats.map((u) => {
              const vis = profileVisuals[u.username];
              return (
                <div key={u.id} style={{
                  display: "flex", alignItems: "center", gap: "10px",
                  padding: "8px 10px", borderRadius: "8px",
                  marginBottom: "4px",
                  background: u.username === myUsername ? "rgba(168,85,247,0.15)" : "transparent",
                }}>
                  <div style={{
                    width: "32px", height: "32px", borderRadius: "50%",
                    background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.rose})`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: "12px", fontWeight: 700, color: "white",
                    overflow: "hidden", flexShrink: 0,
                  }}>
                    {vis?.photoUrl
                      ? <img src={vis.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : u.username.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: vis?.nickColor ?? COLORS.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {u.username} {vis?.isVip && "👑"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
}

// ── Seat row ─────────────────────────────────────────────────────────────────
function SeatRow({
  seats, myUsername, profileVisuals,
}: {
  seats: OnlineUser[];
  myUsername: string;
  profileVisuals: Record<string, ProfileVisual>;
}) {
  if (seats.length === 0) return null;
  return (
    <div style={{
      display: "flex", justifyContent: "center", gap: "clamp(8px, 2vw, 20px)",
      flexWrap: "wrap",
    }}>
      {seats.map((u, idx) => (
        <Seat key={u.id} user={u} isMe={u.username === myUsername} visual={profileVisuals[u.username]} delay={idx * 0.2} />
      ))}
    </div>
  );
}

// ── Single seat (avatar on cushion) ──────────────────────────────────────────
function Seat({
  user, isMe, visual, delay,
}: {
  user: OnlineUser;
  isMe: boolean;
  visual?: ProfileVisual;
  delay: number;
}) {
  // Deterministic-ish heart based on username hash so it's stable per render
  const showHeart = user.username.length % 3 === 0;
  const showCrown = !!visual?.isVip;
  const micOn = (user.username.length + user.username.charCodeAt(0)) % 3 !== 0;

  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
      position: "relative",
      animation: `seatFloat 3s ease-in-out ${delay}s infinite`,
    }}>
      {/* Floating heart */}
      {showHeart && (
        <div style={{
          position: "absolute", top: "-10px", right: "-6px",
          fontSize: "13px", filter: "drop-shadow(0 0 4px #ec4899)",
          animation: `heartFloat 2.5s ease-out ${delay}s infinite`,
        }}>💜</div>
      )}

      {/* Avatar circle */}
      <div style={{
        width: "clamp(48px, 8vw, 64px)", height: "clamp(48px, 8vw, 64px)",
        borderRadius: "50%", position: "relative",
        background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.rose})`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "20px", fontWeight: 800, color: "white",
        overflow: "hidden",
        border: isMe ? "2px solid #4ade80" : `2px solid rgba(168,85,247,0.6)`,
        boxShadow: isMe
          ? "0 0 18px rgba(74,222,128,0.7)"
          : "0 0 14px rgba(168,85,247,0.45)",
      }}>
        {visual?.photoUrl
          ? <img src={visual.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : user.username.charAt(0).toUpperCase()}

        {/* Crown */}
        {showCrown && (
          <div style={{
            position: "absolute", top: "-12px", left: "50%", transform: "translateX(-50%)",
            fontSize: "14px", filter: "drop-shadow(0 0 4px #fbbf24)",
          }}>👑</div>
        )}
      </div>

      {/* Name */}
      <div style={{
        fontSize: "10px", fontWeight: 700, color: COLORS.text,
        maxWidth: "70px", overflow: "hidden", textOverflow: "ellipsis",
        whiteSpace: "nowrap", textAlign: "center",
        textShadow: "0 1px 4px rgba(0,0,0,0.8)",
      }}>
        {user.username}
      </div>

      {/* Cushion / pedestal */}
      <div style={{
        width: "clamp(60px, 10vw, 78px)", height: "10px",
        background: `linear-gradient(180deg, #4c1d6e, #2a0d4d)`,
        borderRadius: "50%",
        animation: `seatPulse 3s ease-in-out ${delay}s infinite`,
        position: "relative",
        marginTop: "-2px",
      }}>
        {/* Mic indicator on cushion */}
        <div style={{
          position: "absolute", right: "-2px", top: "-12px",
          width: "18px", height: "18px", borderRadius: "50%",
          background: micOn ? "#16a34a" : "#dc2626",
          border: "2px solid #0d0418",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "8px",
        }}>
          {micOn ? "🎙" : "🔇"}
        </div>
      </div>
    </div>
  );
}

// ── Reusable styles ──────────────────────────────────────────────────────────
const iconBtnStyle: React.CSSProperties = {
  background: "rgba(168,85,247,0.15)",
  border: "1px solid rgba(168,85,247,0.3)",
  color: "white", width: "36px", height: "36px",
  borderRadius: "8px", cursor: "pointer", fontSize: "16px",
  display: "flex", alignItems: "center", justifyContent: "center",
  flexShrink: 0,
};

const pillBtnStyle: React.CSSProperties = {
  background: "rgba(168,85,247,0.15)",
  border: "1px solid rgba(168,85,247,0.3)",
  color: "white", padding: "7px 12px",
  borderRadius: "8px", cursor: "pointer", fontSize: "12px", fontWeight: 700,
  flexShrink: 0,
};

function ControlBtn({
  icon, label, active, onClick, mobile,
}: { icon: string; label: string; active: boolean; onClick: () => void; mobile: boolean }) {
  return (
    <button
      onClick={onClick}
      title={label}
      style={{
        background: active
          ? "linear-gradient(135deg, rgba(168,85,247,0.3), rgba(236,72,153,0.3))"
          : "rgba(255,255,255,0.06)",
        border: `1px solid ${active ? COLORS.accent : "rgba(255,255,255,0.15)"}`,
        color: "white", padding: mobile ? "8px 10px" : "8px 14px",
        borderRadius: "10px", cursor: "pointer",
        display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
        minWidth: mobile ? "52px" : "64px",
        boxShadow: active ? `0 0 12px ${COLORS.accentSoft}` : "none",
      }}
    >
      <span style={{ fontSize: "16px" }}>{icon}</span>
      {!mobile && <span style={{ fontSize: "10px", fontWeight: 600 }}>{label}</span>}
    </button>
  );
}
