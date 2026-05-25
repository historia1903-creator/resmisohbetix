import { useState } from "react";

interface EmojiPanelProps {
  onSelect: (value: string) => void;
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

const GIF_LIST = [
  // User provided
  { url: "https://media.tenor.com/vbFle4JdrAsAAAAM/happy-brothers-day-siblings-day.gif", label: "Kardeşler" },
  { url: "https://media.tenor.com/yfjiLD4LgsQAAAAM/on-it-yes-sir.gif", label: "Evet Efendim" },
  { url: "https://media.tenor.com/Om7cyHSSwpgAAAAM/goodnight-good-night.gif", label: "İyi Geceler" },
  { url: "https://media.tenor.com/ipvXRG7s_hQAAAAM/only-you.gif", label: "Sadece Sen" },
  // Additional reaction GIFs
  { url: "https://media.tenor.com/GXZxXsBPJrQAAAAM/thumbs-up.gif", label: "Süper 👍" },
  { url: "https://media.tenor.com/N1qpjzXmQusAAAAM/clap-clapping.gif", label: "Alkış 👏" },
  { url: "https://media.tenor.com/2fzNaQCJxsgAAAAM/laugh-funny.gif", label: "Gülme 😂" },
  { url: "https://media.tenor.com/I3EpKMCKaJkAAAAM/hi-hello.gif", label: "Merhaba 👋" },
  { url: "https://media.tenor.com/m3_DqveBVfYAAAAM/love-heart.gif", label: "Sevgi ❤️" },
  { url: "https://media.tenor.com/7LS_0vy2r40AAAAC/crying-cry.gif", label: "Ağlıyorum 😢" },
  { url: "https://media.tenor.com/BZEouKFDNHQAAAAM/sorry-im-sorry.gif", label: "Özür 🙏" },
  { url: "https://media.tenor.com/CcH4FgSHVGMAAAAM/idk-shrug.gif", label: "Bilmiyorum 🤷" },
  { url: "https://media.tenor.com/Kn8g3iMQwFYAAAAM/yay-happy.gif", label: "Heyecanlı 🎉" },
  { url: "https://media.tenor.com/9Lh5c8fOBMYAAAAM/thumbs-up.gif", label: "Tamam ✅" },
  { url: "https://media.tenor.com/bkBFmhNS4KEAAAAM/good-morning.gif", label: "Günaydın 🌅" },
  { url: "https://media.tenor.com/e3oXMW9wplYAAAAM/goodnight-sweet-dreams.gif", label: "Tatlı Rüyalar 🌙" },
];

export default function EmojiPanel({ onSelect, onClose }: EmojiPanelProps) {
  const [tab, setTab] = useState<"emoji" | "gif">("emoji");

  const tabStyle = (t: "emoji" | "gif"): React.CSSProperties => ({
    padding: "6px 16px",
    border: "none",
    borderBottom: tab === t ? "2px solid #1a73e8" : "2px solid transparent",
    background: "none",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: tab === t ? 700 : 500,
    color: tab === t ? "#1a73e8" : "#666",
    transition: "all 0.15s",
  });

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
      {/* Header with tabs */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 10px 0 4px",
        borderBottom: "1px solid #eee",
        flexShrink: 0,
      }}>
        <div style={{ display: "flex" }}>
          <button style={tabStyle("emoji")} onClick={() => setTab("emoji")}>😊 EMOJİLER</button>
          <button style={tabStyle("gif")} onClick={() => setTab("gif")}>🎬 GİFLER</button>
        </div>
        <button
          onClick={onClose}
          style={{ background: "none", border: "none", cursor: "pointer", fontSize: "18px", color: "#888", lineHeight: 1 }}
        >
          ✕
        </button>
      </div>

      {tab === "emoji" ? (
        /* Emoji grid */
        <div style={{ overflowY: "auto", padding: "8px", flex: 1 }}>
          {EMOJI_ROWS.map((row, ri) => (
            <div key={ri} style={{ display: "flex", flexWrap: "wrap", gap: "1px", marginBottom: "2px" }}>
              {row.map((emoji, ei) => (
                <button
                  key={ei}
                  onClick={() => onSelect(emoji)}
                  style={{
                    background: "none", border: "none", cursor: "pointer",
                    fontSize: "24px", width: "38px", height: "38px",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    borderRadius: "4px", transition: "background 0.1s", lineHeight: 1,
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
      ) : (
        /* GIF grid */
        <div style={{ overflowY: "auto", padding: "8px", flex: 1 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: "6px" }}>
            {GIF_LIST.map((gif, i) => (
              <button
                key={i}
                onClick={() => onSelect(`__gif__:${gif.url}`)}
                style={{
                  background: "#f5f5f5", border: "2px solid transparent", borderRadius: "8px",
                  padding: 0, cursor: "pointer", overflow: "hidden",
                  transition: "border-color 0.15s, transform 0.1s",
                  display: "flex", flexDirection: "column",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#1a73e8"; e.currentTarget.style.transform = "scale(1.03)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "transparent"; e.currentTarget.style.transform = ""; }}
                title={gif.label}
              >
                <img
                  src={gif.url}
                  alt={gif.label}
                  loading="lazy"
                  style={{ width: "100%", height: "80px", objectFit: "cover", display: "block" }}
                  onError={(e) => { (e.currentTarget.closest("button") as HTMLButtonElement).style.display = "none"; }}
                />
                <span style={{ fontSize: "9px", padding: "3px 4px", color: "#444", fontWeight: 600, textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", background: "white" }}>
                  {gif.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
