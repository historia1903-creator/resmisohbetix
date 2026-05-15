import { useState, useRef, useEffect } from "react";

interface MessageInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function MessageInput({ onSend, disabled, placeholder }: MessageInputProps) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-gray-200 bg-white p-2 flex gap-2 items-end flex-shrink-0">
      <textarea
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKey}
        disabled={disabled}
        placeholder={placeholder ?? "Mesajınızı yazın..."}
        rows={1}
        className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm outline-none focus:border-purple-500 resize-none transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed"
        style={{ maxHeight: "80px", overflowY: "auto" }}
      />
      <button
        onClick={handleSend}
        disabled={disabled || !text.trim()}
        className="px-3 py-2 rounded text-white font-bold text-sm transition-opacity disabled:opacity-50"
        style={{ background: "linear-gradient(135deg, #7b2ff7, #9b59b6)" }}
      >
        Gönder
      </button>
    </div>
  );
}
