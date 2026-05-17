import { useState } from "react";

interface MemberUser {
  id: number;
  username: string;
  gender: string | null;
  age: number | null;
  country: string | null;
  photoUrl: string | null;
  isVip: boolean;
}

interface Props {
  onClose: () => void;
}

function CameraPlaceholder() {
  return (
    <svg width="44" height="44" viewBox="0 0 24 24" fill="#c0c0c0">
      <path d="M12 9c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3zm8-4h-2.17l-1.24-1.35A2 2 0 0 0 15.14 3H8.86a2 2 0 0 0-1.45.65L6.17 5H4C2.9 5 2 5.9 2 7v13c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-8 13a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"/>
    </svg>
  );
}

function GenderIcon({ gender }: { gender: string | null }) {
  const color = gender === "female" ? "#e91e8c" : "#1565c0";
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill={color} style={{ flexShrink: 0 }}>
      <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
    </svg>
  );
}

function UserCard({ user }: { user: MemberUser }) {
  return (
    <div style={{
      display: "flex", borderBottom: "1px solid #e8e8e8",
      background: "white", minHeight: "110px",
    }}>
      <div style={{
        width: "110px", height: "110px", flexShrink: 0,
        background: "#e8e8e8", display: "flex",
        alignItems: "center", justifyContent: "center",
        overflow: "hidden",
      }}>
        {user.photoUrl ? (
          <img src={user.photoUrl} alt={user.username} style={{ width: "110px", height: "110px", objectFit: "cover" }} />
        ) : (
          <CameraPlaceholder />
        )}
      </div>
      <div style={{ padding: "14px 12px", flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "5px", marginBottom: "5px", flexWrap: "wrap" }}>
          <GenderIcon gender={user.gender} />
          <span style={{ fontWeight: 700, fontSize: "15px", color: "#222" }}>
            {user.username}
          </span>
          {user.age && (
            <span style={{ fontSize: "14px", color: "#555", fontWeight: 400 }}>, {user.age}</span>
          )}
          {user.isVip && <span style={{ fontSize: "15px", marginLeft: "2px" }}>👑</span>}
        </div>
        {user.country && (
          <div style={{ fontSize: "13px", color: "#777" }}>{user.country}</div>
        )}
      </div>
    </div>
  );
}

export function MembersModal({ onClose }: Props) {
  const [gender, setGender] = useState("");
  const [ageMin, setAgeMin] = useState("");
  const [ageMax, setAgeMax] = useState("");
  const [nick, setNick] = useState("");
  const [hasPhoto, setHasPhoto] = useState(false);
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [adminOnly, setAdminOnly] = useState(false);
  const [allChats, setAllChats] = useState(false);
  const [results, setResults] = useState<MemberUser[] | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (gender) params.set("gender", gender);
      if (ageMin) params.set("ageMin", ageMin);
      if (ageMax) params.set("ageMax", ageMax);
      if (nick) params.set("nick", nick);
      if (hasPhoto) params.set("hasPhoto", "1");
      if (onlineOnly) params.set("onlineOnly", "1");
      if (adminOnly) params.set("adminOnly", "1");
      const r = await fetch(`/api/members?${params.toString()}`);
      const data = await r.json() as { total: number; users: MemberUser[] };
      setResults(data.users);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") void handleSearch();
  };

  const inputStyle: React.CSSProperties = {
    padding: "5px 7px", fontSize: "13px",
    border: "1px solid #ccc", borderRadius: "3px",
    outline: "none", width: "100%", boxSizing: "border-box",
  };
  const labelStyle: React.CSSProperties = {
    fontSize: "13px", color: "#333",
    display: "block", marginBottom: "3px", fontWeight: 500,
  };
  const cbLabel: React.CSSProperties = {
    display: "flex", alignItems: "flex-start", gap: "6px",
    fontSize: "13px", color: "#333", cursor: "pointer", userSelect: "none",
  };

  return (
    <>
      <div
        style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(0,0,0,0.45)" }}
        onClick={onClose}
      />
      <div style={{
        position: "fixed", inset: 0, zIndex: 4001,
        display: "flex", flexDirection: "column",
        background: "#f0f0f0",
        maxWidth: "700px", margin: "0 auto",
        boxShadow: "0 0 30px rgba(0,0,0,0.3)",
      }}>
        {/* Header */}
        <div style={{
          background: "#5bc0de",
          padding: "10px 16px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          flexShrink: 0,
        }}>
          <span style={{ color: "white", fontWeight: 700, fontSize: "16px", letterSpacing: "0.3px" }}>
            Üyeler
          </span>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", color: "white", fontSize: "22px", cursor: "pointer", lineHeight: 1, padding: "0 4px" }}
          >
            ×
          </button>
        </div>

        {/* Body: two columns */}
        <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
          {/* ── Left filter panel ── */}
          <div style={{
            width: "190px", flexShrink: 0,
            background: "white",
            padding: "14px 12px",
            overflowY: "auto",
            borderRight: "1px solid #ddd",
          }}>
            {/* Kullanıcılar top button */}
            <button
              onClick={() => void handleSearch()}
              style={{
                width: "100%", background: "#428bca", color: "white",
                border: "none", borderRadius: "4px",
                padding: "9px 0", fontSize: "14px",
                fontWeight: 600, cursor: "pointer",
                marginBottom: "14px",
              }}
            >
              Kullanıcılar
            </button>

            {/* Arıyor */}
            <div style={{ marginBottom: "12px" }}>
              <label style={labelStyle}>Arıyor:</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                style={{ ...inputStyle }}
              >
                <option value="">Tümü</option>
                <option value="erkek">Erkek</option>
                <option value="bayan">Bayan</option>
              </select>
            </div>

            {/* Yaş */}
            <div style={{ marginBottom: "12px" }}>
              <label style={labelStyle}>Yaş:</label>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <input
                  type="number" min={14} max={99} value={ageMin}
                  onChange={(e) => setAgeMin(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder=""
                  style={{ ...inputStyle, width: "47%" }}
                />
                <span style={{ color: "#888", fontSize: "14px" }}>-</span>
                <input
                  type="number" min={14} max={99} value={ageMax}
                  onChange={(e) => setAgeMax(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder=""
                  style={{ ...inputStyle, width: "47%" }}
                />
              </div>
            </div>

            {/* Nick */}
            <div style={{ marginBottom: "14px" }}>
              <label style={labelStyle}>Nick:</label>
              <input
                type="text" value={nick}
                onChange={(e) => setNick(e.target.value)}
                onKeyDown={handleKeyDown}
                style={inputStyle}
              />
            </div>

            {/* Checkboxes */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "16px" }}>
              <label style={cbLabel}>
                <input type="checkbox" checked={hasPhoto} onChange={(e) => setHasPhoto(e.target.checked)} style={{ marginTop: "1px" }} />
                Fotoğraflı
              </label>
              <label style={cbLabel}>
                <input type="checkbox" checked={onlineOnly} onChange={(e) => setOnlineOnly(e.target.checked)} style={{ marginTop: "1px" }} />
                Çevrimiçi
              </label>
              <label style={cbLabel}>
                <input type="checkbox" checked={adminOnly} onChange={(e) => setAdminOnly(e.target.checked)} style={{ marginTop: "1px" }} />
                Yöneticiler
              </label>
              <label style={cbLabel}>
                <input type="checkbox" checked={allChats} onChange={(e) => setAllChats(e.target.checked)} style={{ marginTop: "1px" }} />
                Tüm sohbetlerde
              </label>
            </div>

            {/* Aramak */}
            <button
              onClick={() => void handleSearch()}
              disabled={loading}
              style={{
                width: "100%", background: loading ? "#8bc98b" : "#5cb85c",
                color: "white", border: "none", borderRadius: "4px",
                padding: "9px 0", fontSize: "14px", fontWeight: 700,
                cursor: loading ? "default" : "pointer",
                transition: "background 0.15s",
              }}
            >
              {loading ? "Aranıyor…" : "Aramak"}
            </button>
          </div>

          {/* ── Right results panel ── */}
          <div style={{ flex: 1, overflowY: "auto", background: "#f5f5f5" }}>
            {results === null ? (
              <div style={{ padding: "40px 20px", color: "#999", fontSize: "14px", textAlign: "center" }}>
                Filtreleri ayarlayın ve <strong>Aramak</strong> butonuna basın.
              </div>
            ) : (
              <>
                {/* Count bar */}
                <div style={{
                  padding: "9px 14px", fontSize: "14px", color: "#333",
                  background: "white", borderBottom: "1px solid #ddd",
                  fontWeight: 500,
                }}>
                  bulundu: {results.length.toLocaleString("tr-TR")}
                </div>
                {results.length === 0 && (
                  <div style={{ padding: "40px 20px", color: "#999", fontSize: "14px", textAlign: "center" }}>
                    Kullanıcı bulunamadı.
                  </div>
                )}
                {results.map((user) => (
                  <UserCard key={user.id} user={user} />
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
