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
import LoginModal from "@/components/LoginModal";
import MessageInput from "@/components/MessageInput";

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

interface User {
  id: string;
  username: string;
  joinedAt: string;
}

export default function ChatPage() {
  const [showLogin, setShowLogin] = useState(false);
  const [sessionId, setSessionId] = useState(() => getStoredSession().sessionId);
  const [username, setUsername] = useState(() => getStoredSession().username);
  const [userSearch, setUserSearch] = useState("");
  const [isLoggedInView, setIsLoggedInView] = useState(
    () => !!(getStoredSession().sessionId && getStoredSession().username)
  );
  const bottomRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const isLoggedIn = !!sessionId && !!username;

  const { data: messages = [] } = useGetMessages(
    { room: ROOM },
    { query: { queryKey: getGetMessagesQueryKey({ room: ROOM }), refetchInterval: 0 } }
  );

  // Only fetch online users when logged in
  const { data: onlineUsers = [] } = useGetOnlineUsers({
    query: {
      queryKey: getGetOnlineUsersQueryKey(),
      refetchInterval: isLoggedIn ? 15000 : false,
      enabled: isLoggedIn,
    },
  });

  const joinChat = useJoinChat();
  const sendMessage = useSendMessage();

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (isLoggedInView) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoggedInView]);

  // WebSocket
  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "message") {
          queryClient.setQueryData(
            getGetMessagesQueryKey({ room: ROOM }),
            (old: Msg[]) => [...(old ?? []), payload.data]
          );
        } else if (payload.type === "users" && isLoggedIn) {
          queryClient.setQueryData(getGetOnlineUsersQueryKey(), payload.data);
        }
      } catch {}
    };
    ws.onerror = () => {};
    return () => ws.close();
  }, [queryClient, isLoggedIn]);

  // Leave on page unload
  useEffect(() => {
    const handleUnload = () => {
      if (sessionId) {
        navigator.sendBeacon("/api/users/leave", JSON.stringify({ sessionId }));
      }
    };
    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [sessionId]);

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

  const handleSend = useCallback(
    async (text: string) => {
      if (!isLoggedIn) { setShowLogin(true); return; }
      await sendMessage.mutateAsync({ data: { username, text, room: ROOM } });
    },
    [isLoggedIn, sendMessage, username]
  );

  const filteredUsers = (onlineUsers as User[]).filter((u) =>
    u.username.toLowerCase().includes(userSearch.toLowerCase())
  );

  // Users panel width — responsive
  const PANEL_W = 110;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",          /* dynamic viewport height — no address-bar jump on mobile */
        overflow: "hidden",
        background: "#fff",
        maxWidth: "100vw",
      }}
    >
      {/* ── Header ── */}
      <Header username={username || undefined} onLoginClick={() => setShowLogin(true)} />

      {/* ── Tab strip + Nik arama ── */}
      <div
        className="tab-strip flex items-center flex-shrink-0 px-1"
        style={{ height: "36px" }}
      >
        <div style={{ flex: 1, display: "flex", alignItems: "center", paddingLeft: "4px" }}>
          <button className="tab-btn">⊢sohbet⊣</button>
        </div>
        {/* Nik arama — aligned over users panel */}
        <div style={{ width: `${PANEL_W}px`, paddingLeft: "4px", paddingRight: "4px" }}>
          {isLoggedInView ? (
            <input
              className="nik-input"
              placeholder="Nik arama"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          ) : (
            /* Logged-out: show placeholder text only, not interactive */
            <div
              style={{
                fontSize: "13px",
                color: "#999",
                textAlign: "center",
                padding: "3px 0",
              }}
            >
              Nik arama
            </div>
          )}
        </div>
      </div>

      {/* ── Main body (flex row, fills remaining height) ── */}
      <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>

        {/* ── LEFT: Chat column ── */}
        <div
          className="chat-bg"
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            overflow: "hidden",
          }}
        >
          {isLoggedInView ? (
            /* Logged-in: messages + input */
            <>
              <div
                className="chat-scroll"
                style={{ flex: 1, overflowY: "auto", padding: "4px 4px 2px" }}
              >
                {(messages as Msg[]).map((msg) => {
                  const isOwn = msg.username === username;
                  const isAdmin = msg.username === "admin" || msg.username === "system";
                  return (
                    <div
                      key={msg.id}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "4px",
                        padding: "2px 4px",
                        fontSize: "13px",
                        borderRadius: "4px",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(0,0,0,0.04)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "")}
                    >
                      <span
                        style={{
                          color: "#aaa",
                          fontSize: "11px",
                          flexShrink: 0,
                          marginTop: "2px",
                          width: "34px",
                        }}
                      >
                        {formatTime(msg.createdAt)}
                      </span>
                      <span
                        style={{
                          fontWeight: 700,
                          flexShrink: 0,
                          color: isAdmin ? "#cc0000" : isOwn ? "#7b2ff7" : "#0055aa",
                        }}
                      >
                        {msg.username}:
                      </span>
                      <span
                        style={{
                          color: "#222",
                          wordBreak: "break-word",
                          minWidth: 0,
                          marginLeft: "2px",
                        }}
                      >
                        {msg.text}
                      </span>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              <MessageInput onSend={handleSend} disabled={sendMessage.isPending} />
            </>
          ) : (
            /* Logged-out: full-height welcome card, no messages */
            <>
              <div style={{ flex: 1, minHeight: 0, overflow: "hidden", padding: "8px 8px 0 8px" }}>
                <div className="welcome-card-full">
                  <div style={{ display: "flex", justifyContent: "center", gap: "8px", marginBottom: "4px" }}>
                    <span style={{ fontSize: "28px" }}>🇹🇷</span>
                    <span style={{ fontSize: "28px" }}>🇹🇷</span>
                    <span style={{ fontSize: "28px" }}>🇹🇷</span>
                  </div>
                  <p
                    style={{
                      textAlign: "center",
                      fontSize: "13px",
                      fontWeight: 700,
                      color: "#5b3a8a",
                      fontFamily: "serif",
                      margin: "4px 0",
                    }}
                  >
                    .Bīsmīllāhīrraḥmāṇīrraḥīm.
                  </p>
                  <div style={{ display: "flex", justifyContent: "center", gap: "8px", marginBottom: "10px" }}>
                    <span style={{ fontSize: "28px" }}>🇹🇷</span>
                    <span style={{ fontSize: "28px" }}>🇹🇷</span>
                    <span style={{ fontSize: "28px" }}>🇹🇷</span>
                  </div>
                  <p style={{ fontWeight: 700, fontSize: "14px", color: "#222", margin: "0 0 2px" }}>
                    GOOGLE: SOHBETABİ
                  </p>
                  <p style={{ color: "#0066cc", fontSize: "13px", margin: "0 0 10px" }}>
                    https://www.sohbetabi.com/
                  </p>
                  <p style={{ color: "#cc0000", fontWeight: 700, fontSize: "13px" }}>
                    Giriş yasaktır Siz chata giriş<br />yapmak zorundasınız
                  </p>
                </div>
              </div>

              {/* Chata girin button — bottom left, small outlined */}
              <div style={{ flexShrink: 0, padding: "8px" }}>
                <button
                  className="chata-girin-btn"
                  onClick={() => setShowLogin(true)}
                >
                  Chata girin
                </button>
              </div>
            </>
          )}
        </div>

        {/* ── RIGHT: Online users panel ── */}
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
            <div className="chat-scroll" style={{ flex: 1, overflowY: "auto", padding: "4px" }}>
              {/* Only show users when logged in */}
              {isLoggedInView && filteredUsers.length > 0
                ? filteredUsers.map((user) => (
                    <div
                      key={user.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "4px 2px",
                        fontSize: "12px",
                        cursor: "pointer",
                        borderRadius: "4px",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.4)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "")}
                    >
                      <span
                        style={{
                          width: "7px",
                          height: "7px",
                          borderRadius: "50%",
                          background: "#22c55e",
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#222" }}>
                        {user.username}
                      </span>
                    </div>
                  ))
                : null /* empty panel when logged-out or no users */ }
            </div>
            {isLoggedInView && (
              <div
                style={{
                  flexShrink: 0,
                  borderTop: "1px solid rgba(0,0,0,0.15)",
                  background: "rgba(255,255,255,0.2)",
                  padding: "2px 6px",
                  fontSize: "11px",
                  color: "#555",
                }}
              >
                {onlineUsers.length} online
              </div>
            )}
          </div>
        </div>
      </div>

      {showLogin && (
        <LoginModal onClose={() => setShowLogin(false)} onJoin={handleJoin} />
      )}
    </div>
  );
}
