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
  const bottomRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const isLoggedIn = !!sessionId && !!username;

  const { data: messages = [] } = useGetMessages(
    { room: ROOM },
    { query: { queryKey: getGetMessagesQueryKey({ room: ROOM }), refetchInterval: 0 } }
  );

  const { data: onlineUsers = [] } = useGetOnlineUsers({
    query: { queryKey: getGetOnlineUsersQueryKey(), refetchInterval: 15000 },
  });

  const joinChat = useJoinChat();
  const sendMessage = useSendMessage();

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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
        } else if (payload.type === "users") {
          queryClient.setQueryData(getGetOnlineUsersQueryKey(), payload.data);
        }
      } catch {}
    };

    ws.onerror = () => {};
    return () => ws.close();
  }, [queryClient]);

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

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ background: "#fff" }}>
      {/* ── Header ── */}
      <Header username={username || undefined} onLoginClick={() => setShowLogin(true)} />

      {/* ── Tab strip + Nik arama on same row ── */}
      <div className="tab-strip flex items-center flex-shrink-0 px-1" style={{ height: "36px" }}>
        {/* Tab button */}
        <div className="flex-1 flex items-center gap-1 pl-1">
          <button className="tab-btn">
            ⊢sohbet⊣
          </button>
        </div>
        {/* Nik arama — aligned with users panel */}
        <div style={{ width: "110px", paddingRight: "4px", paddingLeft: "4px" }}>
          <input
            className="nik-input"
            placeholder="Nik arama"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
          />
        </div>
      </div>

      {/* ── Main body: chat left, users right ── */}
      <div className="flex flex-1 min-h-0 overflow-hidden" style={{ gap: "0" }}>

        {/* ── LEFT: Chat column ── */}
        <div className="flex flex-col flex-1 min-w-0 min-h-0 chat-bg overflow-hidden">
          {/* Scrollable chat content */}
          <div className="flex-1 overflow-y-auto chat-scroll">
            {/* Welcome card */}
            <div className="welcome-card">
              <div className="flex justify-center gap-2 mb-1">
                <span className="text-2xl">🇹🇷</span>
                <span className="text-2xl">🇹🇷</span>
                <span className="text-2xl">🇹🇷</span>
              </div>
              <p className="text-center text-sm font-bold mb-1" style={{ color: "#5b3a8a", fontFamily: "serif" }}>
                .Bīsmīllāhīrraḥmāṇīrraḥīm.
              </p>
              <div className="flex justify-center gap-2 mb-2">
                <span className="text-2xl">🇹🇷</span>
                <span className="text-2xl">🇹🇷</span>
                <span className="text-2xl">🇹🇷</span>
              </div>
              <p className="font-bold text-sm text-gray-800">GOOGLE: SOHBETABİ</p>
              <p className="text-blue-600 text-sm mb-1">https://www.sohbetabi.com/</p>
              {!isLoggedIn && (
                <p className="text-red-600 font-bold text-sm mt-2">
                  Giriş yasaktır Siz chata giriş<br />yapmak zorundasınız
                </p>
              )}
            </div>

            {/* Messages */}
            {(messages as Msg[]).map((msg) => {
              const isOwn = msg.username === username;
              const isAdmin = msg.username === "admin" || msg.username === "system";
              return (
                <div
                  key={msg.id}
                  className="flex items-start gap-1 px-2 py-0.5 hover:bg-black/5"
                  style={{ fontSize: "13px" }}
                >
                  <span className="text-gray-400 flex-shrink-0 text-[11px] mt-0.5" style={{ width: "34px" }}>
                    {formatTime(msg.createdAt)}
                  </span>
                  <span
                    className="font-bold flex-shrink-0"
                    style={{
                      color: isAdmin ? "#cc0000" : isOwn ? "#7b2ff7" : "#0055aa",
                    }}
                  >
                    {msg.username}:
                  </span>
                  <span className="text-gray-800 break-words min-w-0 ml-1">{msg.text}</span>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          {/* Message input or login button */}
          {isLoggedIn ? (
            <MessageInput onSend={handleSend} disabled={sendMessage.isPending} />
          ) : (
            <div className="flex-shrink-0 px-2 py-2 bg-white border-t border-gray-200">
              <button
                onClick={() => setShowLogin(true)}
                className="chata-girin-btn"
              >
                Chata girin
              </button>
            </div>
          )}
        </div>

        {/* ── RIGHT: Online users panel ── */}
        <div
          className="flex-shrink-0 flex flex-col min-h-0"
          style={{ width: "110px", padding: "4px 4px 4px 0" }}
        >
          <div className="users-panel flex-1 min-h-0 overflow-hidden flex flex-col">
            {/* User list scroll area */}
            <div className="flex-1 overflow-y-auto chat-scroll p-1">
              {filteredUsers.length === 0 ? (
                <div className="text-center text-gray-400 text-xs py-3">—</div>
              ) : (
                filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center gap-1 px-1 py-1 hover:bg-white/40 cursor-pointer rounded text-xs"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0"></span>
                    <span className="truncate text-gray-800">{user.username}</span>
                  </div>
                ))
              )}
            </div>
            {/* Online count footer */}
            <div className="px-1 py-0.5 border-t border-black/20 bg-white/20 flex-shrink-0">
              <span className="text-xs text-gray-600">{onlineUsers.length} online</span>
            </div>
          </div>
        </div>
      </div>

      {/* Login modal */}
      {showLogin && (
        <LoginModal onClose={() => setShowLogin(false)} onJoin={handleJoin} />
      )}
    </div>
  );
}
