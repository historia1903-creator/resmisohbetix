import { useState, useEffect, useRef } from "react";
import ProfileEditModal from "./ProfileEditModal";

interface ProfileModalProps {
  onClose: () => void;
  username: string;
  onDeleteAccount?: () => void;
  onVisualsRefresh?: () => void;
  viewAccountId?: string;
  viewUsername?: string;
}

interface ProfileData {
  id: number;
  username: string;
  googleDisplayName: string;
  email: string;
  accountId: string;
  coins: number;
  gender: string | null;
  birthDay: number | null;
  birthMonth: number | null;
  birthYear: number | null;
  country: string | null;
  maritalStatus: string | null;
  about: string | null;
  nickColor: string;
  textColor: string;
  boldNick: boolean;
  boldText: boolean;
  isVip: boolean;
  photoUrl: string | null;
  lastUsernameChange: string | null;
}

export default function ProfileModal({ onClose, username, onDeleteAccount, onVisualsRefresh, viewAccountId, viewUsername }: ProfileModalProps) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const BASE = (import.meta.env.BASE_URL as string) ?? "/";

  const isOwnProfile = !viewAccountId && !viewUsername;

  const fetchProfile = async () => {
    try {
      let url: string;
      let opts: RequestInit = {};
      if (isOwnProfile) {
        url = `${BASE}api/profile/me`;
        opts = { credentials: "include" };
      } else if (viewUsername) {
        url = `${BASE}api/profile/username/${encodeURIComponent(viewUsername)}`;
      } else {
        url = `${BASE}api/profile/${viewAccountId}`;
      }
      const r = await fetch(url, opts);
      if (r.ok) setProfile(await r.json() as ProfileData);
    } catch { /* ignore */ }
  };

  useEffect(() => { fetchProfile(); }, [viewAccountId, viewUsername]);

  const handlePhotoUpload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("photo", file);
      const r = await fetch(`${BASE}api/profile/photo`, { method: "POST", credentials: "include", body: form });
      if (r.ok) {
        const d = await r.json() as { photoUrl: string };
        setProfile(prev => prev ? { ...prev, photoUrl: d.photoUrl } : prev);
      }
    } catch { /* ignore */ }
    finally { setUploading(false); }
  };

  if (showEdit && profile && isOwnProfile) {
    return (
      <ProfileEditModal
        profile={profile}
        onBack={() => { setShowEdit(false); fetchProfile(); }}
        onClose={onClose}
        onDeleteAccount={() => { onClose(); onDeleteAccount?.(); }}
        onSaved={onVisualsRefresh}
        BASE={BASE}
      />
    );
  }

  const nickColor = profile ? `#${profile.nickColor}` : "#333";
  const isBoldNick = profile?.boldNick && profile?.isVip;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "white", display: "flex", flexDirection: "column", fontFamily: "system-ui,sans-serif" }}>
      <div style={{ background: "#1a9ee0", height: "4px", flexShrink: 0 }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: "1px solid #eee", flexShrink: 0 }}>
        <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>Sohbetix</span>
        <button onClick={onClose} style={{ background: "none", border: "none", fontSize: "22px", cursor: "pointer", color: "#666" }}>✕</button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px" }}>
        {!profile ? (
          <div style={{ color: "#999", fontSize: "15px", padding: "40px 0", textAlign: "center" }}>
            Yükleniyor...
          </div>
        ) : (
          <div style={{ maxWidth: "560px", margin: "0 auto" }}>
            <div style={{ display: "flex", gap: "20px", alignItems: "flex-start", marginBottom: "24px", flexWrap: "wrap" }}>
              {/* Left: photo */}
              <div style={{ flexShrink: 0 }}>
                <div style={{
                  width: "200px", height: "190px", background: "#ddd", borderRadius: "4px",
                  overflow: "hidden", border: "1px solid #ccc", display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  {profile.photoUrl ? (
                    <img src={profile.photoUrl} alt="profil" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="#bbb">
                      <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
                    </svg>
                  )}
                </div>

                {/* Photo/edit buttons — only for own profile */}
                {isOwnProfile && (
                  <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    <button
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                      style={{ background: "#34a853", color: "white", border: "none", borderRadius: "4px", padding: "8px 12px", fontSize: "13px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
                    >
                      <span>🖼</span> {uploading ? "Yükleniyor..." : "Fotoğrafı değiştirin"}
                    </button>
                    <button
                      onClick={() => setShowEdit(true)}
                      style={{ background: "#1a73e8", color: "white", border: "none", borderRadius: "4px", padding: "8px 12px", fontSize: "13px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
                    >
                      <span>🔧</span> Profili Düzenle
                    </button>
                  </div>
                )}

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  style={{ display: "none" }}
                  onChange={e => { const f = e.target.files?.[0]; if (f) handlePhotoUpload(f); e.target.value = ""; }}
                />
              </div>

              {/* Right: info */}
              <div style={{ flex: 1, minWidth: "180px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="#555">
                    <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
                  </svg>
                  <span style={{ fontSize: "17px", fontWeight: isBoldNick ? 700 : 500, color: nickColor }}>
                    "{profile.username}"
                    {profile.isVip && <span style={{ marginLeft: "6px", background: "#f0a500", color: "white", fontSize: "11px", fontWeight: 700, padding: "1px 5px", borderRadius: "3px" }}>VIP</span>}
                  </span>
                  <span style={{ background: "#34a853", color: "white", fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "3px" }}>ONLİNE</span>
                </div>

                {profile.about && (
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "#555", marginBottom: "6px" }}>Benim hakkımda:</div>
                    <div style={{ fontSize: "14px", color: "#333", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                      {profile.about}
                    </div>
                  </div>
                )}

                {(profile.country || profile.gender || profile.maritalStatus) && (
                  <div style={{ marginTop: "12px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {profile.country && <span style={{ fontSize: "13px", color: "#666", background: "#f5f5f5", padding: "3px 8px", borderRadius: "4px" }}>
                      {profile.country === "TR" ? "🇹🇷 Türkiye" : profile.country === "GB" ? "🇬🇧 İngiltere" : profile.country === "RU" ? "🇷🇺 Rusya" : profile.country}
                    </span>}
                    {profile.gender && <span style={{ fontSize: "13px", color: "#666", background: "#f5f5f5", padding: "3px 8px", borderRadius: "4px" }}>
                      {profile.gender === "erkek" ? "👨 Erkek" : profile.gender === "kadin" ? "👩 Kadın" : "🔍 Belirsiz"}
                    </span>}
                    {profile.maritalStatus && <span style={{ fontSize: "13px", color: "#666", background: "#f5f5f5", padding: "3px 8px", borderRadius: "4px" }}>
                      {profile.maritalStatus === "ariyor" ? "💘 İlişki arıyor" : profile.maritalStatus === "bekar" ? "💚 Bekar" : profile.maritalStatus === "evli" ? "💍 Evli" : "🌐 Hepsi"}
                    </span>}
                  </div>
                )}

                {(profile.birthDay || profile.birthMonth || profile.birthYear) && (
                  <div style={{ marginTop: "8px", fontSize: "13px", color: "#888" }}>
                    🎂 {[profile.birthDay, profile.birthMonth, profile.birthYear].filter(Boolean).join(".")}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
