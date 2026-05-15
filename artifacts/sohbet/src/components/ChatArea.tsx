import { useEffect, useRef } from "react";

interface Message {
  id: number;
  username: string;
  text: string;
  room: string;
  createdAt: string;
}

interface ChatAreaProps {
  messages: Message[];
  currentUser?: string;
  isLoggedIn: boolean;
  onLoginClick: () => void;
}

const SYSTEM_COLORS: Record<string, string> = {
  system: "#c00",
  admin: "#7b2ff7",
  mod: "#0088bb",
};

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

export default function ChatArea({ messages, currentUser, isLoggedIn, onLoginClick }: ChatAreaProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const welcomeContent = (
    <div className="p-4 text-center">
      <div className="flex justify-center gap-2 mb-2">
        <span className="text-2xl">🇹🇷</span>
        <span className="text-2xl">🇹🇷</span>
        <span className="text-2xl">🇹🇷</span>
      </div>
      <p className="text-sm font-bold" style={{ fontFamily: "serif", color: "#5b3a8a" }}>
        .Bismīllāhīrraḥmāṇīrraḥīm.
      </p>
      <div className="flex justify-center gap-2 mt-2 mb-3">
        <span className="text-2xl">🇹🇷</span>
        <span className="text-2xl">🇹🇷</span>
        <span className="text-2xl">🇹🇷</span>
      </div>
      <p className="font-bold text-sm text-gray-700">GOOGLE: SOHBETABİ</p>
      <p className="text-blue-600 text-sm">https://www.sohbetabi.com/</p>
      {!isLoggedIn && (
        <p className="text-red-600 font-bold text-sm mt-3">
          Giriş yasaktır Siz chata giriş yapmak zorundasınız
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col h-full relative overflow-hidden">
      <div className="flex-1 overflow-y-auto chat-scroll p-2 space-y-0.5">
        {welcomeContent}
        {messages.map((msg) => {
          const isOwn = msg.username === currentUser;
          const isSystem = msg.username === "system" || msg.username === "admin";
          return (
            <div key={msg.id} className="flex items-start gap-1 text-xs py-0.5 px-1 hover:bg-black/5 rounded">
              <span className="text-gray-400 flex-shrink-0 text-[10px] mt-0.5 w-8">
                {formatTime(msg.createdAt)}
              </span>
              <span
                className="font-bold flex-shrink-0"
                style={{ color: isSystem ? SYSTEM_COLORS.system : isOwn ? "#7b2ff7" : "#0066aa" }}
              >
                {msg.username}:
              </span>
              <span className="text-gray-800 break-words min-w-0">{msg.text}</span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

    </div>
  );
}
