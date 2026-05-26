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
  onlineUsernames?: string[];
}

const BG = "#0d0418";
const SIDEBAR_BG = "rgba(11,4,22,0.98)";
const CHAT_BG = "rgba(11,4,22,0.98)";
const ACCENT = "#7c3aed";
const ACCENT2 = "#a855f7";
const ROSE = "#db2777";
const BORDER = "rgba(124,58,237,0.18)";
const BORDER2 = "rgba(168,85,247,0.35)";
const TEXT = "#ede9fe";
const DIM = "rgba(237,233,254,0.55)";
const FAINT = "rgba(237,233,254,0.28)";

const QUICK_REACTIONS = ["❤️", "🔥", "👏", "😂", "😢", "😮"];
const EXTRA_REACTIONS = [
  "🫶","🥹","🫠","🫡","🤩","😱","💀","❤️‍🔥",
  "🩷","🩵","🎉","🤣","😭","⚡","💥","✨","🙌","💯","🫰","🤌","🫂","👍","🎬","🍿",
];

function Avatar({ username, visuals, size = 36 }: { username: string; visuals?: ProfileVisual; size?: number }) {
  if (visuals?.photoUrl) {
    return (
      <img
        src={visuals.photoUrl}
        alt={username}
        style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
      />
    );
  }
  const initials = username.slice(0, 2).toUpperCase();
  const hue = (username.charCodeAt(0) * 37 + username.charCodeAt(1) * 17) % 360;
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", flexShrink: 0,
      background: `hsl(${hue},55%,38%)`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.37, fontWeight: 700, color: "#fff", userSelect: "none",
    }}>{initials}</div>
  );
}

function fmtTime(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}

export function CinemaRoom({
  myUsername, myRole, profileVisuals, cinemaState, cinemaMessages,
  currentVideo, sendWs, onPickVideo, onClose,
  lastCinemaReaction, onlineUsernames = [],
}: Props) {
  const [chatInput, setChatInput] = useState("");
  const [volume, setVolume] = useState(80);
  const [showExtraReactions, setShowExtraReactions] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [showOturTooltip, setShowOturTooltip] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 900);
  const [mobilePanel, setMobilePanel] = useState<"theater"|"chat">("theater");

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const ytRef = useRef<HTMLIFrameElement>(null);
  const reactionIdRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const isAdmin = myRole === "administrator" || myRole === "moderator";
  const mySeatEntry = Object.entries(cinemaState.seats).find(([, u]) => u === myUsername);
  const mySeatNum = mySeatEntry ? Number(mySeatEntry[0]) : null;
  const myHandRaised = cinemaState.hands.includes(myUsername);
  const ytId = currentVideo?.videoId ?? cinemaState.video?.videoId ?? null;
  const videoTitle = currentVideo?.title ?? cinemaState.video?.title ?? null;
  const totalSeats = 30;
  const occupiedCount = Object.keys(cinemaState.seats).length;

  useEffect(() => {
    const fn = () => setIsMobile(window.innerWidth < 900);
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [cinemaMessages.length]);

  useEffect(() => {
    if (!ytRef.current?.contentWindow) return;
    try {
      ytRef.current.contentWindow.postMessage(JSON.stringify({
        event: "command", func: "setVolume", args: [volume],
      }), "*");
    } catch { /* ignore */ }
  }, [volume]);

  const addFloating = useCallback((emoji: string) => {
    const id = ++reactionIdRef.current;
    const x = 5 + Math.random() * 82;
    const delay = Math.random() * 0.4;
    setFloatingReactions(prev => [...prev.slice(-20), { id, emoji, x, delay }]);
    setTimeout(() => setFloatingReactions(prev => prev.filter(r => r.id !== id)), 3500);
  }, []);

  useEffect(() => {
    if (!lastCinemaReaction) return;
    addFloating(lastCinemaReaction.emoji);
  }, [lastCinemaReaction?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendChat = useCallback(() => {
    const t = chatInput.trim();
    if (!t) return;
    sendWs({ type: "cinema_chat", text: t });
    setChatInput("");
  }, [chatInput, sendWs]);

  const takeSeat = useCallback((seatNum: number) => {
    const occupant = cinemaState.seats[String(seatNum)];
    if (occupant && occupant !== myUsername) return;
    sendWs({ type: "cinema_seat", seat: occupant === myUsername ? 0 : seatNum });
  }, [cinemaState.seats, myUsername, sendWs]);

  const sitOrLeave = useCallback(() => {
    if (mySeatNum !== null) {
      sendWs({ type: "cinema_seat", seat: 0 });
    } else {
      for (let i = 1; i <= totalSeats; i++) {
        if (!cinemaState.seats[String(i)]) {
          sendWs({ type: "cinema_seat", seat: i });
          break;
        }
      }
    }
    setShowOturTooltip(false);
  }, [mySeatNum, cinemaState.seats, sendWs]);

  const sendReaction = useCallback((emoji: string) => {
    sendWs({ type: "cinema_reaction", emoji });
    addFloating(emoji);
    setShowExtraReactions(false);
  }, [sendWs, addFloating]);

  const toggleHand = useCallback(() => {
    sendWs({ type: "cinema_hand", raise: !myHandRaised });
  }, [myHandRaised, sendWs]);

  const rows = [
    Array.from({ length: 10 }, (_, i) => i + 1),
    Array.from({ length: 10 }, (_, i) => i + 11),
    Array.from({ length: 10 }, (_, i) => i + 21),
  ];

  const SeatEl = ({ num }: { num: number }) => {
    const occupant = cinemaState.seats[String(num)];
    const isMe = occupant === myUsername;
    const vis = occupant ? profileVisuals[occupant] : undefined;
    const isEmpty = !occupant;

    if (!isEmpty) {
      return (
        <button
          onClick={() => takeSeat(num)}
          title={occupant}
          style={{
            background: "none", border: "none", cursor: isMe ? "pointer" : "default",
            display: "flex", flexDirection: "column", alignItems: "center", gap: "3px",
            padding: "0", minWidth: 0,
          }}
        >
          <div style={{
            position: "relative",
            width: isMobile ? 38 : 46, height: isMobile ? 38 : 46,
            borderRadius: "50%",
            border: `2px solid ${isMe ? "#a855f7" : "rgba(124,58,237,0.5)"}`,
            boxShadow: isMe ? `0 0 12px rgba(168,85,247,0.7)` : `0 0 6px rgba(124,58,237,0.3)`,
            overflow: "hidden", flexShrink: 0,
          }}>
            {vis?.photoUrl ? (
              <img src={vis.photoUrl} alt={occupant} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <div style={{
                width: "100%", height: "100%",
                background: `hsl(${(occupant.charCodeAt(0)*37+occupant.charCodeAt(1)*17)%360},50%,38%)`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: isMobile ? 13 : 16, fontWeight: 700, color: "#fff",
              }}>{occupant.slice(0,2).toUpperCase()}</div>
            )}
            {isMe && (
              <div style={{
                position: "absolute", bottom: 0, right: 0,
                width: 14, height: 14, borderRadius: "50%", background: "#22c55e",
                border: "2px solid #0d0418", fontSize: 7, display: "flex", alignItems: "center", justifyContent: "center",
              }}>✓</div>
            )}
          </div>
          <span style={{
            fontSize: isMobile ? 9 : 10, color: isMe ? ACCENT2 : DIM,
            fontWeight: isMe ? 700 : 400, maxWidth: isMobile ? 38 : 46,
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>{occupant.length > 6 ? occupant.slice(0,5)+"…" : occupant}</span>
        </button>
      );
    }

    return (
      <button
        onClick={() => takeSeat(num)}
        title={`Koltuk ${num}`}
        style={{
          width: isMobile ? 38 : 46, height: isMobile ? 38 : 46,
          borderRadius: "50%", border: `1.5px solid rgba(124,58,237,0.3)`,
          background: "rgba(124,58,237,0.06)",
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: isMobile ? 11 : 12, color: FAINT, fontWeight: 600,
          transition: "all .15s", flexShrink: 0,
        }}
        onMouseEnter={e => {
          (e.currentTarget as HTMLButtonElement).style.background = "rgba(124,58,237,0.18)";
          (e.currentTarget as HTMLButtonElement).style.borderColor = BORDER2;
          (e.currentTarget as HTMLButtonElement).style.color = DIM;
        }}
        onMouseLeave={e => {
          (e.currentTarget as HTMLButtonElement).style.background = "rgba(124,58,237,0.06)";
          (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(124,58,237,0.3)";
          (e.currentTarget as HTMLButtonElement).style.color = FAINT;
        }}
      >{num}</button>
    );
  };

  const theaterBlock = (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
      {/* Top bar */}
      <div style={{
        display: "flex", alignItems: "center", gap: "10px",
        padding: "0 16px", height: "48px", flexShrink: 0,
        borderBottom: `1px solid ${BORDER}`,
        background: "rgba(10,3,20,0.7)", backdropFilter: "blur(8px)",
      }}>
        <span style={{ fontSize: "16px" }}>🎬</span>
        <span style={{ fontWeight: 700, fontSize: "15px", flex: 1 }}>Sinema Odası</span>
        <div style={{ display: "flex", alignItems: "center", gap: "5px", color: DIM, fontSize: "12px" }}>
          <span>👥</span>
          <span>{occupiedCount} / {totalSeats}</span>
        </div>
        <button
          onClick={() => { /* TODO: invite */ }}
          style={{
            background: `linear-gradient(135deg, ${ACCENT}, ${ROSE})`,
            border: "none", borderRadius: "8px", color: "#fff",
            padding: "5px 12px", fontSize: "12px", fontWeight: 700, cursor: "pointer",
            display: "flex", alignItems: "center", gap: "5px",
          }}
        >📨 Davet Et</button>
        <button
          onClick={onClose}
          style={{
            background: "rgba(255,255,255,0.07)", border: `1px solid ${BORDER}`,
            borderRadius: "7px", color: DIM, padding: "5px 10px",
            cursor: "pointer", fontSize: "13px",
          }}
          title="Çık"
        >✕</button>
      </div>

      {/* YouTube Player */}
      <div style={{
        width: "100%", position: "relative", flexShrink: 0,
        background: "#000",
        height: isMobile ? "38vw" : "min(42vh, 420px)",
      }}>
        {ytId ? (
          <>
            <iframe
              ref={ytRef}
              src={`https://www.youtube.com/embed/${ytId}?enablejsapi=1&autoplay=0&rel=0&modestbranding=1`}
              allow="autoplay; fullscreen"
              allowFullScreen
              style={{ width: "100%", height: "100%", border: "none", display: "block" }}
              title={videoTitle ?? "YouTube"}
            />
            {/* Floating reactions over video */}
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
              {floatingReactions.map(r => (
                <div key={r.id} style={{
                  position: "absolute", bottom: "10%", left: `${r.x}%`,
                  fontSize: "30px", lineHeight: 1,
                  animation: `cinReactionFloat 3.2s ease-out forwards`,
                  animationDelay: `${r.delay}s`,
                }}>{r.emoji}</div>
              ))}
            </div>
          </>
        ) : (
          <div style={{
            width: "100%", height: "100%",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            background: "linear-gradient(135deg,#1a0735,#0d0418)",
            gap: "12px", cursor: isAdmin ? "pointer" : "default",
          }} onClick={isAdmin ? onPickVideo : undefined}>
            <div style={{ fontSize: "40px" }}>🎬</div>
            <div style={{ color: TEXT, fontSize: "15px", fontWeight: 700 }}>
              {isAdmin ? "Video seç" : "Admin bir video seçecek"}
            </div>
            {isAdmin && (
              <button
                style={{
                  background: `linear-gradient(135deg,${ACCENT},${ROSE})`,
                  border: "none", borderRadius: "10px", color: "#fff",
                  padding: "10px 24px", fontSize: "14px", fontWeight: 700, cursor: "pointer",
                }}
                onClick={e => { e.stopPropagation(); onPickVideo(); }}
              >YouTube'dan Seç</button>
            )}
          </div>
        )}
      </div>

      {/* Seat hint */}
      <div style={{
        textAlign: "center", padding: "7px 0 4px", flexShrink: 0,
        color: DIM, fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
      }}>
        <span>Oturmak için bir koltuğa tıkla!</span>
        <span style={{ fontSize: "10px" }}>⌄</span>
      </div>

      {/* Seats area */}
      <div style={{
        flex: 1, overflow: "auto", padding: "4px 8px 4px",
        display: "flex", flexDirection: "column", gap: "10px",
        background: `linear-gradient(to bottom, rgba(13,4,24,0.6) 0%, rgba(26,7,53,0.4) 100%)`,
        position: "relative",
      }}>
        {rows.map((row, ri) => (
          <div key={ri} style={{
            display: "flex", justifyContent: "center", gap: isMobile ? "5px" : "8px",
            alignItems: "flex-end",
          }}>
            {row.map(num => <SeatEl key={num} num={num} />)}
          </div>
        ))}

        {/* Admin hands panel */}
        {isAdmin && cinemaState.hands.length > 0 && (
          <div style={{
            margin: "6px auto", padding: "8px 14px",
            background: "rgba(219,39,119,0.12)", border: `1px solid ${ROSE}`,
            borderRadius: "10px", display: "flex", flexDirection: "column", gap: "5px",
            maxWidth: "360px", width: "100%",
          }}>
            <div style={{ fontSize: "12px", color: ROSE, fontWeight: 700 }}>✋ Söz isteği</div>
            {cinemaState.hands.map(u => (
              <div key={u} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Avatar username={u} visuals={profileVisuals[u]} size={24} />
                <span style={{ flex: 1, fontSize: "12px", color: TEXT }}>{u}</span>
                <button
                  onClick={() => sendWs({ type: "cinema_grant", to: u })}
                  style={{
                    background: ROSE, border: "none", borderRadius: "6px",
                    color: "#fff", padding: "3px 10px", fontSize: "11px",
                    fontWeight: 700, cursor: "pointer",
                  }}
                >Söz Ver</button>
              </div>
            ))}
          </div>
        )}

        {/* Purple seat edge glow at bottom */}
        <div style={{
          position: "sticky", bottom: 0, height: "2px",
          background: `linear-gradient(90deg, transparent, ${ACCENT2}, ${ROSE}, ${ACCENT2}, transparent)`,
          borderRadius: "2px", opacity: 0.6, flexShrink: 0,
        }} />
      </div>

      {/* Bottom controls bar */}
      <div style={{
        display: "flex", alignItems: "center", gap: "8px",
        padding: "0 14px", height: "52px", flexShrink: 0,
        borderTop: `1px solid ${BORDER}`,
        background: "rgba(10,3,20,0.8)", backdropFilter: "blur(8px)",
      }}>
        {/* Volume */}
        <div style={{ display: "flex", alignItems: "center", gap: "7px", marginRight: "4px" }}>
          <span style={{ fontSize: "14px" }}>{volume === 0 ? "🔇" : volume < 40 ? "🔉" : "🔊"}</span>
          <input
            type="range" min={0} max={100} value={volume}
            onChange={e => setVolume(Number(e.target.value))}
            style={{ width: isMobile ? "70px" : "90px", accentColor: ACCENT2, cursor: "pointer" }}
          />
          <span style={{ fontSize: "11px", color: DIM, minWidth: "28px" }}>{volume}%</span>
        </div>

        <div style={{ flex: 1 }} />

        {/* Otur */}
        <button
          onClick={sitOrLeave}
          style={{
            background: mySeatNum !== null ? "rgba(219,39,119,0.18)" : `linear-gradient(135deg,${ACCENT},#5b21b6)`,
            border: mySeatNum !== null ? `1px solid ${ROSE}` : "none",
            borderRadius: "9px", color: "#fff",
            padding: "7px 14px", fontSize: "12px", fontWeight: 700, cursor: "pointer",
            display: "flex", alignItems: "center", gap: "6px",
          }}
        >
          <span>🛋️</span>
          <span>{mySeatNum !== null ? `${mySeatNum}. Koltuk` : "Otur"}</span>
        </button>

        {/* Söz Al */}
        <button
          onClick={toggleHand}
          style={{
            background: myHandRaised ? "rgba(219,39,119,0.25)" : "rgba(255,255,255,0.07)",
            border: `1px solid ${myHandRaised ? ROSE : BORDER2}`,
            borderRadius: "9px", color: myHandRaised ? ROSE : DIM,
            padding: "7px 14px", fontSize: "12px", fontWeight: 700, cursor: "pointer",
            display: "flex", alignItems: "center", gap: "6px",
          }}
        >
          <span>✋</span>
          <span>{myHandRaised ? "Eli İndir" : "Söz Al"}</span>
        </button>

        {/* Tepki Gönder */}
        <div style={{ position: "relative" }}>
          <button
            onClick={() => setShowExtraReactions(p => !p)}
            style={{
              background: "rgba(255,255,255,0.07)", border: `1px solid ${BORDER2}`,
              borderRadius: "9px", color: DIM,
              padding: "7px 14px", fontSize: "12px", fontWeight: 700, cursor: "pointer",
              display: "flex", alignItems: "center", gap: "6px",
            }}
          >
            <span>🎭</span>
            <span>{isMobile ? "" : "Tepki"}</span>
          </button>
          {showExtraReactions && (
            <div style={{
              position: "absolute", bottom: "calc(100% + 10px)", right: 0,
              background: "rgba(15,5,30,0.97)", border: `1px solid ${BORDER2}`,
              borderRadius: "14px", padding: "12px",
              display: "grid", gridTemplateColumns: "repeat(8,1fr)", gap: "6px",
              width: "260px", zIndex: 100,
              boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
              animation: "cinPickerIn .15s ease",
            }}>
              {[...QUICK_REACTIONS, ...EXTRA_REACTIONS].map(e => (
                <button key={e} onClick={() => sendReaction(e)} style={{
                  background: "none", border: "none", cursor: "pointer",
                  fontSize: "22px", padding: "4px", borderRadius: "7px",
                  transition: "transform .1s",
                }} onMouseEnter={el => (el.currentTarget.style.transform = "scale(1.3)")}
                   onMouseLeave={el => (el.currentTarget.style.transform = "scale(1)")}
                >{e}</button>
              ))}
            </div>
          )}
        </div>

        {isMobile && (
          <button
            onClick={() => setMobilePanel("chat")}
            style={{
              background: "rgba(124,58,237,0.2)", border: `1px solid ${BORDER2}`,
              borderRadius: "9px", color: ACCENT2,
              padding: "7px 12px", fontSize: "12px", fontWeight: 700, cursor: "pointer",
            }}
          >💬</button>
        )}
      </div>
    </div>
  );

  const chatBlock = (
    <div style={{
      width: isMobile ? "100%" : "360px",
      flexShrink: 0,
      display: "flex", flexDirection: "column",
      background: CHAT_BG,
      borderLeft: isMobile ? "none" : `1px solid ${BORDER}`,
      height: "100%",
    }}>
      {/* Chat header */}
      <div style={{
        display: "flex", alignItems: "center", gap: "10px",
        padding: "0 16px", height: "48px", flexShrink: 0,
        borderBottom: `1px solid ${BORDER}`,
      }}>
        {isMobile && (
          <button
            onClick={() => setMobilePanel("theater")}
            style={{ background: "none", border: "none", color: DIM, cursor: "pointer", fontSize: "16px" }}
          >←</button>
        )}
        <span style={{ fontWeight: 800, fontSize: "15px", flex: 1 }}>Sohbet</span>
        <div style={{
          background: "rgba(255,255,255,0.1)", borderRadius: "20px",
          padding: "2px 10px", fontSize: "12px", color: DIM,
          display: "flex", alignItems: "center", gap: "5px",
        }}>
          <span>{cinemaState.members.length}</span>
        </div>
        <button style={{ background: "none", border: "none", color: DIM, cursor: "pointer", fontSize: "15px" }}>👤</button>
      </div>

      {/* Messages */}
      <div className="cin-scroll" style={{
        flex: 1, overflowY: "auto", padding: "10px 12px",
        display: "flex", flexDirection: "column", gap: "2px",
      }}>
        {cinemaMessages.map(msg => {
          if (msg.type !== "chat") {
            return (
              <div key={msg.id} style={{
                textAlign: "center", color: FAINT, fontSize: "11px",
                padding: "3px 0", display: "flex", alignItems: "center", gap: "6px", justifyContent: "center",
              }}>
                <span style={{ flex: 1, height: "1px", background: BORDER }} />
                <span>{msg.text}</span>
                <span style={{ flex: 1, height: "1px", background: BORDER }} />
              </div>
            );
          }
          const vis = profileVisuals[msg.username] ?? {};
          const isOwn = msg.username === myUsername;
          return (
            <div key={msg.id} style={{
              display: "flex", gap: "9px", padding: "5px 4px",
              borderRadius: "8px",
              background: isOwn ? "rgba(124,58,237,0.07)" : "transparent",
            }}>
              <Avatar username={msg.username} visuals={vis} size={32} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginBottom: "2px" }}>
                  <span style={{
                    fontSize: "13px", fontWeight: vis.boldNick ? 800 : 700,
                    color: vis.nickColor || (isOwn ? ACCENT2 : TEXT),
                  }}>{msg.username}</span>
                  <span style={{ fontSize: "10px", color: FAINT }}>{fmtTime(msg.ts)}</span>
                </div>
                <div style={{
                  fontSize: "13px", color: vis.textColor || TEXT,
                  lineHeight: 1.45, wordBreak: "break-word",
                  fontWeight: vis.boldText ? 700 : 400,
                }}>{msg.text}</div>
              </div>
            </div>
          );
        })}
        <div ref={chatBottomRef} />
      </div>

      {/* Quick reactions row */}
      <div style={{
        display: "flex", alignItems: "center", gap: "6px",
        padding: "6px 12px 4px",
        borderTop: `1px solid ${BORDER}`,
      }}>
        {QUICK_REACTIONS.map(e => (
          <button
            key={e}
            onClick={() => sendReaction(e)}
            style={{
              background: "none", border: "none", cursor: "pointer",
              fontSize: "20px", padding: "3px 4px", borderRadius: "6px",
              transition: "transform .1s",
            }}
            onMouseEnter={el => (el.currentTarget.style.transform = "scale(1.3)")}
            onMouseLeave={el => (el.currentTarget.style.transform = "scale(1)")}
          >{e}</button>
        ))}
        <button
          onClick={() => setShowExtraReactions(p => !p)}
          style={{
            marginLeft: "auto", background: "rgba(255,255,255,0.07)",
            border: `1px solid ${BORDER}`, borderRadius: "6px",
            color: DIM, fontSize: "13px", padding: "3px 8px",
            cursor: "pointer",
          }}
        >+</button>
      </div>

      {/* Input */}
      <div style={{
        display: "flex", gap: "8px", padding: "8px 12px 10px",
        borderTop: `1px solid ${BORDER}`,
      }}>
        <input
          ref={inputRef}
          value={chatInput}
          onChange={e => setChatInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), sendChat())}
          placeholder="Mesajınızı yazın..."
          maxLength={400}
          style={{
            flex: 1, background: "rgba(255,255,255,0.06)",
            border: `1px solid ${BORDER2}`, borderRadius: "10px",
            color: TEXT, fontSize: "13px", padding: "9px 13px",
            outline: "none",
          }}
        />
        <button
          onClick={sendChat}
          style={{
            background: chatInput.trim() ? `linear-gradient(135deg,${ACCENT},${ROSE})` : "rgba(255,255,255,0.06)",
            border: chatInput.trim() ? "none" : `1px solid ${BORDER}`,
            borderRadius: "10px", color: "#fff",
            width: "38px", flexShrink: 0, cursor: "pointer",
            fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center",
            transition: "all .15s",
          }}
        >➤</button>
      </div>
    </div>
  );

  const leftNav = (
    <aside style={{
      width: "180px", flexShrink: 0,
      background: SIDEBAR_BG,
      borderRight: `1px solid ${BORDER}`,
      display: "flex", flexDirection: "column",
      overflow: "hidden",
    }}>
      {/* Logo */}
      <div style={{
        padding: "14px 14px 12px",
        borderBottom: `1px solid ${BORDER}`,
        display: "flex", alignItems: "center", gap: "9px",
      }}>
        <div style={{
          width: "30px", height: "30px", borderRadius: "8px", flexShrink: 0,
          background: `linear-gradient(135deg,${ACCENT},${ROSE})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "14px",
        }}>▶</div>
        <span style={{ fontSize: "14px", fontWeight: 800 }}>WatchTogether</span>
      </div>

      {/* Nav items */}
      <nav style={{ padding: "8px 7px", display: "flex", flexDirection: "column", gap: "2px" }}>
        {([
          { icon: "🏠", label: "Odalar" },
          { icon: "🔭", label: "Keşfet" },
          { icon: "👥", label: "Arkadaşlar" },
          { icon: "🔔", label: "Bildirimler", badge: cinemaState.hands.length },
          { icon: "⚙️", label: "Ayarlar" },
        ]).map(it => (
          <button key={it.label} style={{
            background: it.label === "Odalar" ? "rgba(124,58,237,0.18)" : "transparent",
            border: it.label === "Odalar" ? `1px solid ${BORDER2}` : "1px solid transparent",
            borderRadius: "8px", color: it.label === "Odalar" ? TEXT : DIM,
            padding: "8px 10px", cursor: "pointer", textAlign: "left",
            display: "flex", alignItems: "center", gap: "9px",
            fontSize: "13px", fontWeight: it.label === "Odalar" ? 700 : 500,
            width: "100%", transition: "all .12s",
          }}
          onMouseEnter={e => { if (it.label !== "Odalar") (e.currentTarget.style.background = "rgba(124,58,237,0.1)"); }}
          onMouseLeave={e => { if (it.label !== "Odalar") (e.currentTarget.style.background = "transparent"); }}
          >
            <span style={{ fontSize: "15px", width: "17px", textAlign: "center" }}>{it.icon}</span>
            <span style={{ flex: 1 }}>{it.label}</span>
            {"badge" in it && (it as { badge: number }).badge > 0 && (
              <span style={{
                background: ROSE, color: "#fff", fontSize: "10px", fontWeight: 800,
                borderRadius: "10px", padding: "1px 5px",
              }}>{(it as { badge: number }).badge}</span>
            )}
          </button>
        ))}
      </nav>

      {/* Current room card */}
      {(ytId || videoTitle) && (
        <div style={{ padding: "8px 10px", borderTop: `1px solid ${BORDER}` }}>
          <div style={{ fontSize: "10px", color: FAINT, marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Şu anki Oda</div>
          <div style={{
            borderRadius: "10px", overflow: "hidden",
            background: "rgba(124,58,237,0.1)", border: `1px solid ${BORDER}`,
          }}>
            {ytId && (
              <img
                src={`https://img.youtube.com/vi/${ytId}/mqdefault.jpg`}
                alt="thumb"
                style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", display: "block" }}
              />
            )}
            <div style={{ padding: "7px 8px" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: TEXT, lineHeight: 1.3 }}>
                {videoTitle?.slice(0, 28)}{(videoTitle?.length ?? 0) > 28 ? "…" : ""}
              </div>
            </div>
          </div>
          {isAdmin && (
            <button
              onClick={onPickVideo}
              style={{
                marginTop: "6px", width: "100%",
                background: `linear-gradient(135deg,${ACCENT},${ROSE})`,
                border: "none", borderRadius: "8px",
                color: "#fff", fontSize: "11px", fontWeight: 700,
                padding: "7px", cursor: "pointer",
              }}
            >Odayı Yönet</button>
          )}
        </div>
      )}

      {/* Kısayollar */}
      <div style={{ padding: "8px 10px", borderTop: `1px solid ${BORDER}`, marginTop: "auto" }}>
        <div style={{ fontSize: "10px", color: FAINT, marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Kısayollar</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          {([
            { icon: "🛋️", label: "Otur", action: sitOrLeave },
            { icon: "✋", label: "Söz Al", action: toggleHand },
            { icon: "📺", label: "Ekran Paylaş", action: () => {} },
            { icon: "📊", label: "Anket", action: () => {} },
          ]).map(it => (
            <button key={it.label} onClick={it.action} style={{
              background: "transparent", border: "1px solid transparent",
              borderRadius: "7px", color: DIM, padding: "6px 8px",
              cursor: "pointer", textAlign: "left",
              display: "flex", alignItems: "center", gap: "8px",
              fontSize: "12px", width: "100%", transition: "all .12s",
            }}
            onMouseEnter={e => { (e.currentTarget.style.background = "rgba(124,58,237,0.1)"); (e.currentTarget.style.color = TEXT); }}
            onMouseLeave={e => { (e.currentTarget.style.background = "transparent"); (e.currentTarget.style.color = DIM); }}
            >
              <span>{it.icon}</span>
              <span>{it.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* My user at bottom */}
      <div style={{
        padding: "10px 10px", borderTop: `1px solid ${BORDER}`,
        display: "flex", alignItems: "center", gap: "8px",
      }}>
        <Avatar username={myUsername} visuals={profileVisuals[myUsername]} size={30} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: TEXT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{myUsername}</div>
          <div style={{ fontSize: "10px", color: "#22c55e" }}>Çevrimiçi</div>
        </div>
        <button style={{ background: "none", border: "none", color: DIM, cursor: "pointer", fontSize: "13px" }}>⋯</button>
      </div>
    </aside>
  );

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 5500,
      background: BG,
      color: TEXT,
      display: "flex",
      fontFamily: "'Inter',system-ui,-apple-system,sans-serif",
      overflow: "hidden",
    }}>
      <style>{`
        @keyframes cinReactionFloat {
          0%{opacity:1;transform:translateY(0) scale(1)}
          15%{transform:translateY(-25px) scale(1.5)}
          70%{opacity:.8;transform:translateY(-120px) scale(1.1)}
          100%{opacity:0;transform:translateY(-180px) scale(.4)}
        }
        @keyframes cinPickerIn{from{opacity:0;transform:translateY(8px) scale(.95)}to{opacity:1;transform:translateY(0) scale(1)}}
        .cin-scroll::-webkit-scrollbar{width:4px}
        .cin-scroll::-webkit-scrollbar-thumb{background:rgba(124,58,237,.35);border-radius:2px}
        .cin-scroll::-webkit-scrollbar-track{background:transparent}
        input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:rgba(124,58,237,.35)}
        input[type=range]::-webkit-slider-thumb{width:14px;height:14px;margin-top:-5px;border-radius:50%;background:#a855f7;cursor:pointer;-webkit-appearance:none}
        input::placeholder{color:rgba(237,233,254,.28)}
        input:focus{outline:none}
      `}</style>

      {/* Left nav — hidden on mobile */}
      {!isMobile && leftNav}

      {/* Center theater */}
      {(!isMobile || mobilePanel === "theater") && theaterBlock}

      {/* Right chat */}
      {(!isMobile || mobilePanel === "chat") && chatBlock}
    </div>
  );
}
