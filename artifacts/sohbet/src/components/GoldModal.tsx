interface GoldModalProps {
  onClose: () => void;
}

const menuItems = [
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/>
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
      </svg>
    ),
    label: "Güncelleştirme",
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="#1a73e8">
        <path d="M12 5v14M5 12h14" stroke="#1a73e8" strokeWidth="2.5" strokeLinecap="round"/>
      </svg>
    ),
    label: "Altın satın",
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="5 12 12 5 19 12"/><line x1="12" y1="5" x2="12" y2="19"/>
      </svg>
    ),
    label: "Altın Çevir",
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
      </svg>
    ),
    label: "Tarih",
  },
];

export default function GoldModal({ onClose }: GoldModalProps) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 3000,
        background: "#f7f7f7",
        display: "flex",
        flexDirection: "column",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* Top bar */}
      <div style={{ background: "#4a90d9", height: "4px", flexShrink: 0 }} />

      {/* Header */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 16px",
        background: "white",
        borderBottom: "1px solid #e0e0e0",
        flexShrink: 0,
      }}>
        <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>
          Sohbetix
        </span>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "1px solid #ccc",
            borderRadius: "5px",
            padding: "5px 10px",
            cursor: "pointer",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
          }}
        >
          <span style={{ display: "block", width: "18px", height: "2px", background: "#555", borderRadius: "2px" }} />
          <span style={{ display: "block", width: "18px", height: "2px", background: "#555", borderRadius: "2px" }} />
          <span style={{ display: "block", width: "18px", height: "2px", background: "#555", borderRadius: "2px" }} />
        </button>
      </div>

      {/* Content */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: "28px 24px 24px",
        maxWidth: "560px",
        width: "100%",
        margin: "0 auto",
        boxSizing: "border-box",
      }}>
        {/* Coin balance */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          marginBottom: "28px",
        }}>
          <span style={{ fontSize: "24px" }}>🪙</span>
          <span style={{ fontWeight: 700, fontSize: "22px", color: "#e67e00" }}>3</span>
        </div>

        {/* Menu items */}
        {menuItems.map((item) => (
          <div
            key={item.label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              marginBottom: "22px",
              cursor: "pointer",
            }}
          >
            <span style={{ flexShrink: 0, display: "flex", alignItems: "center" }}>
              {item.icon}
            </span>
            <span style={{
              fontSize: "16px",
              color: "#1a73e8",
              fontWeight: 400,
            }}>
              {item.label}
            </span>
          </div>
        ))}

        {/* Referral program */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
          marginBottom: "28px",
          cursor: "pointer",
        }}>
          <span style={{ flexShrink: 0, display: "flex", alignItems: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/>
              <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
            </svg>
          </span>
          <span style={{ fontSize: "16px", color: "#1a73e8", fontWeight: 400 }}>
            Yönlendirme Programı
          </span>
        </div>

        {/* Info box */}
        <div style={{
          background: "#e8f4fc",
          borderRadius: "8px",
          padding: "18px 20px",
          fontSize: "15px",
          color: "#333",
          lineHeight: 1.6,
        }}>
          Burada, altın satın ücretli hizmetleri harcamalarının tarihine bakmak, hem de sistemden kazanılan altın getirmek için olabilir.
        </div>
      </div>

      {/* Footer */}
      <div style={{
        flexShrink: 0,
        borderTop: "1px solid #ddd",
        background: "white",
        padding: "14px 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        fontSize: "13px",
        color: "#888",
      }}>
        <span>© 2026 Sohbetix</span>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
          <span>🌐</span>
          <span style={{ color: "#444" }}>Türk</span>
          <span>▾</span>
        </div>
      </div>
    </div>
  );
}
