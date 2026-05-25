import { useState } from "react";

interface Props {
  kind: "voice" | "video";
  isVip: boolean;
  sessionId: string;
  onClose: () => void;
  onCreated: (roomId: number) => void;
}

export function CreateRoomModal({ kind, isVip, sessionId, onClose, onCreated }: Props) {
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState<2 | 3 | 4 | 5>(5);
  const [password, setPassword] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setCreating(true);
    try {
      const r = await fetch("/api/voice-rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          name: name.trim(),
          kind,
          capacity,
          password: usePassword ? password : "",
          isVip,
        }),
      });
      const d = await r.json() as { ok?: boolean; roomId?: number; error?: string };
      if (!r.ok || !d.ok || !d.roomId) {
        setError(d.error ?? "Oda oluşturulamadı");
        return;
      }
      onCreated(d.roomId);
    } catch {
      setError("Bağlantı hatası");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 6000, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
      <div style={{ background: "white", borderRadius: "10px", width: "100%", maxWidth: "380px", padding: "20px", boxShadow: "0 10px 40px rgba(0,0,0,0.3)" }}>
        <h3 style={{ margin: "0 0 14px", fontSize: "16px", color: "#333" }}>
          {isVip ? "👑 VIP " : ""}{kind === "voice" ? "Sesli" : "Görüntülü"} Oda Oluştur
        </h3>

        <label style={{ display: "block", fontSize: "12px", color: "#555", marginBottom: "4px", fontWeight: 600 }}>Oda Adı</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder="Oda adı (2-40 karakter)"
          style={{ width: "100%", padding: "8px 10px", border: "1px solid #ccc", borderRadius: "5px", fontSize: "13px", boxSizing: "border-box", marginBottom: "12px" }}
        />

        <label style={{ display: "block", fontSize: "12px", color: "#555", marginBottom: "4px", fontWeight: 600 }}>Kapasite</label>
        <div style={{ display: "flex", gap: "6px", marginBottom: "12px" }}>
          {[2, 3, 4, 5].map((c) => (
            <button
              key={c}
              onClick={() => setCapacity(c as 2 | 3 | 4 | 5)}
              style={{
                flex: 1, padding: "8px", borderRadius: "5px", cursor: "pointer", fontSize: "13px", fontWeight: 600,
                border: "1px solid " + (capacity === c ? "#1976d2" : "#ccc"),
                background: capacity === c ? "#1976d2" : "white",
                color: capacity === c ? "white" : "#333",
              }}
            >
              {c} Kişi
            </button>
          ))}
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#555", marginBottom: "8px", cursor: "pointer" }}>
          <input type="checkbox" checked={usePassword} onChange={(e) => setUsePassword(e.target.checked)} />
          <span>Şifre ile koru</span>
        </label>
        {usePassword && (
          <input
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={32}
            placeholder="Şifre"
            style={{ width: "100%", padding: "8px 10px", border: "1px solid #ccc", borderRadius: "5px", fontSize: "13px", boxSizing: "border-box", marginBottom: "12px" }}
          />
        )}

        {error && <p style={{ color: "#d32f2f", fontSize: "12px", margin: "6px 0" }}>{error}</p>}

        <div style={{ display: "flex", gap: "8px", marginTop: "14px" }}>
          <button
            onClick={onClose}
            style={{ flex: 1, padding: "9px", border: "1px solid #ccc", background: "white", borderRadius: "5px", cursor: "pointer", fontSize: "13px", fontWeight: 600 }}
          >
            İptal
          </button>
          <button
            onClick={submit}
            disabled={creating || name.trim().length < 2}
            style={{
              flex: 1, padding: "9px", border: "none", background: creating || name.trim().length < 2 ? "#bbb" : "#1976d2",
              color: "white", borderRadius: "5px", cursor: creating ? "wait" : "pointer", fontSize: "13px", fontWeight: 600,
            }}
          >
            {creating ? "Oluşturuluyor..." : "Oluştur"}
          </button>
        </div>
      </div>
    </div>
  );
}
