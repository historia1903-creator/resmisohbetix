import { useState, useEffect, useCallback } from "react";
import type { VoiceRoom } from "./types";
import { CreateRoomModal } from "./CreateRoomModal";

interface Props {
  kind: "voice" | "video";
  myUsername: string;
  myIsVip: boolean;
  sessionId: string;
  onClose: () => void;
  onJoin: (roomId: number, needsPassword: boolean) => void;
  refreshSignal: number; // increment to refresh
}

export function RoomsPanel({ kind, myUsername, myIsVip, sessionId, onClose, onJoin, refreshSignal }: Props) {
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState<{ vip: boolean } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/voice-rooms?kind=${kind}`);
      const d = await r.json() as { rooms?: VoiceRoom[] };
      setRooms(d.rooms ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => { void load(); }, [load, refreshSignal]);

  const deleteRoom = async (roomId: number) => {
    if (!confirm("Bu odayı silmek istediğinize emin misiniz?")) return;
    const r = await fetch(`/api/voice-rooms/${roomId}?sessionId=${encodeURIComponent(sessionId)}`, { method: "DELETE" });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      alert((d as { error?: string }).error ?? "Silinemedi");
      return;
    }
    void load();
  };

  const presetVoice = rooms.filter((r) => !r.isCustom && !r.isVip);
  const presetVip = rooms.filter((r) => !r.isCustom && r.isVip);
  const customRooms = rooms.filter((r) => r.isCustom);

  const renderCard = (r: VoiceRoom) => {
    const isFull = r.members.length >= r.capacity;
    const amIn = r.members.some((m) => m.username === myUsername);
    const isCreator = r.createdBy === myUsername;
    return (
      <div
        key={r.id}
        style={{
          background: r.isVip ? "linear-gradient(135deg, #fff3a0 0%, #ffd54f 50%, #ff9800 100%)" : "white",
          border: "1px solid " + (r.isVip ? "#f57c00" : "#ddd"),
          borderRadius: "8px",
          padding: "10px",
          boxShadow: r.isVip ? "0 0 12px rgba(255,152,0,0.4)" : "0 1px 3px rgba(0,0,0,0.1)",
          animation: r.isVip ? "vipPulse 2s ease-in-out infinite" : undefined,
          position: "relative",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px" }}>
          <span style={{ fontSize: "16px" }}>{kind === "voice" ? "🎙️" : "📹"}</span>
          {r.isVip && <span style={{ fontSize: "13px" }}>👑</span>}
          {r.hasPassword && <span style={{ fontSize: "12px" }} title="Şifreli">🔒</span>}
          <span style={{
            flex: 1, fontSize: "13px", fontWeight: 700,
            color: r.isVip ? "#5d4037" : "#222",
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>
            {r.name}
          </span>
        </div>
        <div style={{ fontSize: "11px", color: r.isVip ? "#5d4037" : "#666", marginBottom: "6px" }}>
          👥 {r.members.length} / {r.capacity}
          {r.isCustom && r.createdBy && <> · 👤 {r.createdBy}</>}
        </div>
        {r.members.length > 0 && (
          <div style={{ fontSize: "10px", color: r.isVip ? "#5d4037" : "#777", marginBottom: "6px", maxHeight: "30px", overflow: "hidden" }}>
            {r.members.map((m) => m.username).join(", ")}
          </div>
        )}
        <div style={{ display: "flex", gap: "5px" }}>
          <button
            onClick={() => onJoin(r.id, r.hasPassword)}
            disabled={isFull && !amIn}
            style={{
              flex: 1, padding: "6px", borderRadius: "4px", border: "none",
              cursor: isFull && !amIn ? "not-allowed" : "pointer",
              fontSize: "12px", fontWeight: 700,
              background: isFull && !amIn ? "#aaa" : (amIn ? "#43a047" : "#1976d2"),
              color: "white",
            }}
          >
            {amIn ? "Geri Dön" : (isFull ? "Dolu" : "Katıl")}
          </button>
          {isCreator && r.members.length === 0 && (
            <button
              onClick={() => deleteRoom(r.id)}
              title="Odayı sil"
              style={{
                padding: "6px 9px", borderRadius: "4px", border: "none",
                background: "#e53935", color: "white", cursor: "pointer", fontSize: "12px",
              }}
            >
              🗑
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <style>{`
        @keyframes vipPulse {
          0%, 100% { box-shadow: 0 0 12px rgba(255,152,0,0.4); }
          50% { box-shadow: 0 0 22px rgba(255,152,0,0.85); }
        }
      `}</style>
      <div style={{
        position: "fixed", inset: 0, zIndex: 4500,
        background: "#f5f5f5", display: "flex", flexDirection: "column",
      }}>
        {/* Header */}
        <div style={{
          background: kind === "voice" ? "#1565c0" : "#7b1fa2",
          color: "white", padding: "10px 14px",
          display: "flex", alignItems: "center", gap: "10px", flexShrink: 0,
        }}>
          <button
            onClick={onClose}
            style={{ background: "transparent", border: "none", color: "white", fontSize: "22px", cursor: "pointer", padding: "0 4px" }}
          >←</button>
          <span style={{ flex: 1, fontSize: "15px", fontWeight: 700 }}>
            {kind === "voice" ? "🎙️ Sesli Sohbet Odaları" : "📹 Görüntülü Sohbet Odaları"}
          </span>
          <button
            onClick={() => setCreateOpen({ vip: false })}
            style={{ background: "rgba(255,255,255,0.2)", border: "1px solid rgba(255,255,255,0.4)", color: "white", padding: "5px 10px", borderRadius: "4px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}
          >
            + Yeni Oda
          </button>
          {myIsVip && (
            <button
              onClick={() => setCreateOpen({ vip: true })}
              style={{ background: "linear-gradient(135deg, #ffd54f, #ff9800)", border: "none", color: "#5d4037", padding: "5px 10px", borderRadius: "4px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}
            >
              + VIP Oda
            </button>
          )}
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "10px" }}>
          {loading && <p style={{ textAlign: "center", color: "#666", padding: "30px" }}>Yükleniyor...</p>}

          {!loading && (
            <>
              {presetVip.length > 0 && (
                <>
                  <h4 style={{ margin: "4px 4px 8px", fontSize: "12px", color: "#5d4037", fontWeight: 700 }}>👑 VIP ODALAR</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "8px", marginBottom: "16px" }}>
                    {presetVip.map(renderCard)}
                  </div>
                </>
              )}

              <h4 style={{ margin: "4px 4px 8px", fontSize: "12px", color: "#555", fontWeight: 700 }}>STANDART ODALAR</h4>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "8px", marginBottom: "16px" }}>
                {presetVoice.map(renderCard)}
              </div>

              {customRooms.length > 0 && (
                <>
                  <h4 style={{ margin: "4px 4px 8px", fontSize: "12px", color: "#555", fontWeight: 700 }}>🛠 ÖZEL ODALAR</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "8px" }}>
                    {customRooms.map(renderCard)}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {createOpen && (
        <CreateRoomModal
          kind={kind}
          isVip={createOpen.vip}
          sessionId={sessionId}
          onClose={() => setCreateOpen(null)}
          onCreated={(roomId) => {
            setCreateOpen(null);
            void load();
            onJoin(roomId, false);
          }}
        />
      )}
    </>
  );
}
