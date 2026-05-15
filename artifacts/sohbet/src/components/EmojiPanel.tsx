interface EmojiPanelProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

const EMOJI_ROWS: string[][] = [
  ["😀","😁","😂","🤣","😃","😄","😅","😆","😉","😊","😋","😎","😍","😘","🥰"],
  ["😗","😙","😚","🙂","🤗","🤩","😛","😜","😝","🤑","😤","😠","😡","🤬","😈"],
  ["👿","💀","☠️","💩","🤡","👹","👺","👻","👽","👾","🤖","💋","💌","💘","💝"],
  ["💖","💗","💓","💞","💕","💟","❣️","💔","❤️","🧡","💛","💚","💙","💜","🖤"],
  ["💯","💢","💥","💫","💦","💨","🕳️","💬","💭","🗯️","💤","🔥","⭐","🌟","✨"],
  ["😴","😪","😵","🤯","🤠","🥳","🥸","🤑","🤔","🤫","🤭","🧐","😬","🙄","😮"],
  ["😲","🥱","😯","😦","😧","😨","😰","😥","😢","😭","😱","😖","😣","😞","😓"],
  ["😩","😫","🥺","😂","🤣","😤","😠","😡","🤬","😈","👿","🤡","👹","🙈","🙉"],
  ["🙊","💪","🦾","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","☝️","👇","✋","🤚"],
  ["🖐️","👋","🤏","👌","✌️","🤞","🖖","🤜","🤛","👊","✊","🙌","👐","🤲","🙏"],
  ["🦷","👀","👁️","👅","👂","🦴","🦶","🦵","💪","🦿","🦾","🖕","☕","🍺","🎉"],
  ["🎊","🎈","🎀","🎁","🎂","🍰","🧁","🍭","🍬","🍫","🍩","🍪","🌹","🌷","💐"],
  ["🌸","🌺","🌻","🌼","🌝","🌞","☀️","🌤️","⛅","🌈","❄️","☃️","⛄","🌊","🔥"],
  ["🎮","🎯","🎱","🎲","♟️","🃏","🎭","🎨","🖼️","🎬","🎥","📷","📸","📹","🎙️"],
  ["🚀","🛸","✈️","🚁","🚂","🚗","🚕","🏎️","🛺","⛵","🏍️","🚒","🚑","🚓","🛻"],
  ["🌍","🌏","🌎","🗺️","🏔️","🌋","🏕️","🏖️","🏜️","🏝️","🏙️","🌆","🌇","🌉","🌃"],
  ["🦁","🐯","🐻","🐼","🦊","🐺","🦝","🐗","🦄","🐴","🦌","🦔","🐿️","🦦","🦥"],
  ["🐶","🐱","🐭","🐹","🐰","🐸","🐵","🙈","🙉","🙊","🐔","🐧","🐦","🦆","🦅"],
  ["🐠","🐟","🐡","🐬","🦈","🐳","🐋","🦑","🐙","🦞","🦀","🦐","🐚","🐌","🦋"],
  ["😸","😹","😺","😻","😼","😽","🙀","😿","😾","🐾","🌵","🌴","🌲","🌳","🌿"],
];

export default function EmojiPanel({ onSelect, onClose }: EmojiPanelProps) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: "100%",
        left: 0,
        right: 0,
        zIndex: 100,
        background: "white",
        border: "1px solid #ccc",
        borderRadius: "6px 6px 0 0",
        boxShadow: "0 -4px 16px rgba(0,0,0,0.18)",
        display: "flex",
        flexDirection: "column",
        maxHeight: "55vh",
      }}
    >
      {/* Header */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "6px 10px",
        borderBottom: "1px solid #eee",
        flexShrink: 0,
      }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          border: "1px solid #ccc",
          borderRadius: "4px",
          padding: "3px 8px",
          fontSize: "13px",
          fontWeight: 600,
          color: "#333",
          cursor: "pointer",
          background: "white",
        }}>
          <span>EMOJİLER</span>
          <span style={{ fontSize: "10px" }}>▼</span>
        </div>
        <button
          onClick={onClose}
          style={{ background: "none", border: "none", cursor: "pointer", fontSize: "18px", color: "#888", lineHeight: 1 }}
        >
          ✕
        </button>
      </div>

      {/* Emoji grid */}
      <div style={{ overflowY: "auto", padding: "8px", flex: 1 }}>
        {EMOJI_ROWS.map((row, ri) => (
          <div key={ri} style={{ display: "flex", flexWrap: "wrap", gap: "1px", marginBottom: "2px" }}>
            {row.map((emoji, ei) => (
              <button
                key={ei}
                onClick={() => onSelect(emoji)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "24px",
                  width: "38px",
                  height: "38px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "4px",
                  transition: "background 0.1s",
                  lineHeight: 1,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f0f0")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "")}
                title={emoji}
              >
                {emoji}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
