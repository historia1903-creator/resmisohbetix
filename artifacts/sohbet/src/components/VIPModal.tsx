import { useEffect, useState } from "react";

interface VIPModalProps {
  onClose: () => void;
}

type PlanKey = "weekly" | "monthly" | "yearly";

interface StatusResponse {
  isVip: boolean;
  expiresAt: string | null;
  coins: number;
  plans: Record<PlanKey, { coins: number; days: number; label: string }>;
}

const FEATURES = [
  "Kullanıcı listesinde altın renkli, parlayan animasyonlu nick",
  "Sohbette büyük ve renkli animasyonlu mesaj yazısı",
  "Nick ve mesaj yazısını kalın yazma hakkı",
  "1 yerine 10 adet sohbet profili oluşturma",
  "Hareketli GIF profil fotoğrafı yükleme",
  "Sohbette ve özelde fotoğraf + 1 dakikalık video gönderme",
  "Kullanıcı listesinde en üst sırada görünme",
  "Nick yanında parlayan altın VIP logosu",
  "VIP nick’in etrafında özel altın çerçeve",
];

export default function VIPModal({ onClose }: VIPModalProps) {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState<PlanKey | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function refresh() {
    try {
      const r = await fetch("/api/vip/status", { credentials: "include" });
      if (r.ok) setStatus(await r.json() as StatusResponse);
    } catch {/* ignore */}
    setLoading(false);
  }

  useEffect(() => { void refresh(); }, []);

  async function buy(plan: PlanKey) {
    setBuying(plan);
    setMsg(null);
    try {
      const r = await fetch("/api/vip/buy", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await r.json() as { ok?: boolean; error?: string; plan?: string; expiresAt?: string };
      if (!r.ok || !data.ok) {
        setMsg({ type: "err", text: data.error ?? "Satın alma başarısız." });
      } else {
        setMsg({ type: "ok", text: `🎉 ${data.plan ?? "VIP"} aktif!` });
        await refresh();
      }
    } catch {
      setMsg({ type: "err", text: "Bağlantı hatası, tekrar deneyin." });
    } finally {
      setBuying(null);
    }
  }

  const expiresDate = status?.expiresAt ? new Date(status.expiresAt) : null;
  const daysLeft = expiresDate
    ? Math.max(0, Math.ceil((expiresDate.getTime() - Date.now()) / 86400000))
    : 0;

  const card = (key: PlanKey, title: string, price: number, sub: string, highlight = false) => {
    const enough = (status?.coins ?? 0) >= price;
    return (
      <div
        key={key}
        style={{
          border: highlight ? "2px solid #f9c200" : "1.5px solid #ddd",
          borderRadius: 10,
          padding: "16px 14px",
          background: highlight
            ? "linear-gradient(180deg,#fffbe6 0%, #fff 70%)"
            : "white",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          position: "relative",
          flex: 1,
          minWidth: 0,
        }}
      >
        {highlight && (
          <span style={{
            position: "absolute", top: -10, right: 12,
            background: "linear-gradient(90deg,#f9c200,#ffb700)", color: "white",
            fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 10,
          }}>
            EN POPÜLER
          </span>
        )}
        <div style={{ fontWeight: 800, fontSize: 15, color: "#333" }}>{title}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
          <span style={{ fontSize: 26, fontWeight: 800, color: "#e6a700" }}>{price}</span>
          <span style={{ fontSize: 13, color: "#666", fontWeight: 600 }}>🪙 coin</span>
        </div>
        <div style={{ fontSize: 11, color: "#888" }}>{sub}</div>
        <button
          disabled={!enough || buying !== null}
          onClick={() => void buy(key)}
          style={{
            marginTop: "auto",
            padding: "10px 12px",
            border: "none",
            borderRadius: 6,
            cursor: enough && buying === null ? "pointer" : "not-allowed",
            background: enough ? "linear-gradient(90deg,#f9c200,#ffb700)" : "#ccc",
            color: "white",
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          {buying === key ? "Aktive ediliyor…" : enough ? "Satın Al" : `${price - (status?.coins ?? 0)} coin gerekli`}
        </button>
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 1000,
        display: "flex", alignItems: "center", justifyContent: "center", padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "white", borderRadius: 12, maxWidth: 560, width: "100%",
          maxHeight: "92vh", overflowY: "auto", padding: "20px 18px",
          boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <img src="/vip-logo.png" className="vip-logo-glow" alt="VIP" width={28} height={28} />
            <h2 style={{ margin: 0, fontSize: 20, color: "#333" }}>VIP Üyelik</h2>
          </div>
          <button onClick={onClose} style={{ border: "none", background: "none", fontSize: 22, cursor: "pointer", color: "#666" }}>×</button>
        </div>

        {loading ? (
          <div style={{ padding: 30, textAlign: "center", color: "#888" }}>Yükleniyor…</div>
        ) : (
          <>
            <div style={{
              background: status?.isVip ? "linear-gradient(90deg,#fff7c0,#ffe680)" : "#f5f5f5",
              borderRadius: 8, padding: "10px 12px", marginBottom: 14, fontSize: 13, color: "#444",
            }}>
              <div>Mevcut bakiye: <b>{status?.coins ?? 0} 🪙</b></div>
              {status?.isVip && expiresDate ? (
                <div style={{ marginTop: 4 }}>
                  ✨ VIP aktif — bitiş: <b>{expiresDate.toLocaleDateString("tr-TR")}</b> ({daysLeft} gün kaldı)
                </div>
              ) : (
                <div style={{ marginTop: 4, color: "#888" }}>Henüz VIP değilsiniz.</div>
              )}
            </div>

            {msg && (
              <div style={{
                marginBottom: 12, padding: "8px 12px", borderRadius: 6,
                background: msg.type === "ok" ? "#e6f4ea" : "#fde8e8",
                color: msg.type === "ok" ? "#1e7e34" : "#cc2200",
                fontSize: 13, fontWeight: 600,
              }}>
                {msg.text}
              </div>
            )}

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {card("weekly", "Haftalık", 80, "7 gün VIP")}
              {card("monthly", "Aylık", 250, "30 gün VIP", true)}
              {card("yearly", "Yıllık", 2500, "365 gün VIP")}
            </div>

            <div style={{ marginTop: 18 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: "#333", marginBottom: 8 }}>VIP Avantajları</div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "#444", lineHeight: 1.6 }}>
                {FEATURES.map((f) => <li key={f}>{f}</li>)}
              </ul>
            </div>

            <p style={{ color: "#aaa", fontSize: 11, marginTop: 18, textAlign: "center" }}>
              Ödemeler anında coin bakiyenizden düşülür. Süre uzatımı mevcut bitişinize eklenir. © 2026 Sohbetix
            </p>
          </>
        )}
      </div>
    </div>
  );
}
