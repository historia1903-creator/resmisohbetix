import { useState, useEffect, useRef, useCallback } from "react";
import { useGetMessages, useGetOnlineUsers, useSendMessage, useJoinChat, useLeaveChat } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMessagesQueryKey, getGetOnlineUsersQueryKey } from "@workspace/api-client-react";
import Header from "@/components/Header";
import LoginModal from "@/components/LoginModal";
import ChatArea from "@/components/ChatArea";
import MessageInput from "@/components/MessageInput";
import OnlineUsers from "@/components/OnlineUsers";

const SESSION_KEY = "sohbet_session";
const USERNAME_KEY = "sohbet_username";
const ROOM = "sohbet";

function getStoredSession() {
  return {
    sessionId: sessionStorage.getItem(SESSION_KEY) || "",
    username: sessionStorage.getItem(USERNAME_KEY) || "",
  };
}

export default function ChatPage() {
  const [showLogin, setShowLogin] = useState(false);
  const [sessionId, setSessionId] = useState(() => getStoredSession().sessionId);
  const [username, setUsername] = useState(() => getStoredSession().username);
  const [userSearch, setUserSearch] = useState("");
  const [showUsers, setShowUsers] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const queryClient = useQueryClient();

  const isLoggedIn = !!sessionId && !!username;

  const { data: messages = [] } = useGetMessages(
    { room: ROOM },
    { query: { queryKey: getGetMessagesQueryKey({ room: ROOM }), refetchInterval: 0 } }
  );

  const { data: onlineUsers = [] } = useGetOnlineUsers({
    query: { queryKey: getGetOnlineUsersQueryKey(), refetchInterval: 15000 }
  });

  const joinChat = useJoinChat();
  const leaveChat = useLeaveChat();
  const sendMessage = useSendMessage();

  // WebSocket connection
  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const ws = new WebSocket(`${proto}//${host}/ws`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "message") {
          queryClient.setQueryData(
            getGetMessagesQueryKey({ room: ROOM }),
            (old: typeof messages) => [...(old ?? []), payload.data]
          );
        } else if (payload.type === "users") {
          queryClient.setQueryData(getGetOnlineUsersQueryKey(), payload.data);
        }
      } catch {}
    };

    ws.onerror = () => {};
    return () => ws.close();
  }, [queryClient]);

  // Leave on unmount
  useEffect(() => {
    const handleUnload = () => {
      if (sessionId) {
        navigator.sendBeacon("/api/users/leave", JSON.stringify({ sessionId }));
      }
    };
    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [sessionId]);

  const handleJoin = useCallback(async (name: string) => {
    const result = await joinChat.mutateAsync({ data: { username: name } });
    const sid = result.sessionId;
    const uname = result.username;
    sessionStorage.setItem(SESSION_KEY, sid);
    sessionStorage.setItem(USERNAME_KEY, uname);
    setSessionId(sid);
    setUsername(uname);
    setShowLogin(false);
    queryClient.invalidateQueries({ queryKey: getGetOnlineUsersQueryKey() });
  }, [joinChat, queryClient]);

  const handleSend = useCallback(async (text: string) => {
    if (!isLoggedIn) {
      setShowLogin(true);
      return;
    }
    await sendMessage.mutateAsync({ data: { username, text, room: ROOM } });
  }, [isLoggedIn, sendMessage, username]);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-white">
      <Header
        username={username || undefined}
        onLoginClick={() => setShowLogin(true)}
      />

      {/* Sub-toolbar */}
      <div className="flex items-center justify-between px-2 py-1.5 border-b border-gray-200 bg-white flex-shrink-0">
        <div className="flex gap-2 items-center">
          <button className="tab-btn text-xs px-3 py-1">
            <span>↙</span>sohbet<span>↗</span>
          </button>
        </div>
        <div className="flex items-center gap-2">
          {/* Mobile toggle for users panel */}
          <button
            className="sm:hidden text-xs text-purple-700 border border-purple-300 px-2 py-1 rounded"
            onClick={() => setShowUsers(!showUsers)}
          >
            {showUsers ? "Chat" : `Online (${onlineUsers.length})`}
          </button>
        </div>
      </div>

      {/* Main content area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Chat area */}
        <div className={`flex flex-col flex-1 min-w-0 min-h-0 ${showUsers ? "hidden sm:flex" : "flex"}`}>
          <div className="flex-1 min-h-0 chat-bg overflow-hidden">
            <ChatArea
              messages={messages}
              currentUser={username}
              isLoggedIn={isLoggedIn}
              onLoginClick={() => setShowLogin(true)}
            />
          </div>
          {isLoggedIn && (
            <MessageInput onSend={handleSend} disabled={sendMessage.isPending} />
          )}
          {!isLoggedIn && (
            <div className="border-t border-gray-200 p-2 bg-white flex-shrink-0">
              <button
                onClick={() => setShowLogin(true)}
                className="w-full py-2 text-sm font-bold rounded text-white"
                style={{ background: "linear-gradient(135deg, #00aadd, #0088bb)" }}
              >
                Chata girin
              </button>
            </div>
          )}
        </div>

        {/* Online users panel */}
        <div className={`flex-shrink-0 w-32 sm:w-36 min-h-0 p-1 ${showUsers ? "flex" : "hidden sm:flex"} flex-col`}>
          <OnlineUsers
            users={onlineUsers}
            searchQuery={userSearch}
            onSearchChange={setUserSearch}
          />
        </div>
      </div>

      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onJoin={handleJoin}
        />
      )}
    </div>
  );
}
