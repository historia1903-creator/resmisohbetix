import { useState } from "react";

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

interface ProfileEditModalProps {
  profile: ProfileData;
  onBack: () => void;
  onClose: () => void;
  onDeleteAccount: () => void;
  onSaved?: () => void;
  BASE: string;
}

const MONTHS = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const YEARS = Array.from({ length: 100 }, (_, i) => new Date().getFullYear() - i);

const blue = "#1a73e8";
const fieldLabel: React.CSSProperties = { display: "block", fontWeight: 600, fontSize: "14px", color: "#333", marginBottom: "8px" };
const fieldInput: React.CSSProperties = { width: "100%", padding: "10px 14px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "14px", background: "white", boxSizing: "border-box" };
const selectStyle: React.CSSProperties = { padding: "10px 14px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "14px", background: "white" };

export default function ProfileEditModal({ profile, onBack, onClose, onDeleteAccount, onSaved, BASE }: ProfileEditModalProps) {
  const [username, setUsername] = useState(profile.username);
  const [gender, setGender] = useState(profile.gender ?? "");
  const [birthDay, setBirthDay] = useState(profile.birthDay ?? 0);
  const [birthMonth, setBirthMonth] = useState(profile.birthMonth ?? 0);
  const [birthYear, setBirthYear] = useState(profile.birthYear ?? 0);
  const [country, setCountry] = useState(profile.country ?? "");
  const [maritalStatus, setMaritalStatus] = useState(profile.maritalStatus ?? "");
  const [about, setAbout] = useState(profile.about ?? "");
  const [nickColor, setNickColor] = useState(profile.nickColor ?? "333333");
  const [textColor, setTextColor] = useState(profile.textColor ?? "333333");
  const [boldNick, setBoldNick] = useState(profile.boldNick);
  const [boldText, setBoldText] = useState(profile.boldText);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Username change limit info
  const lastChange = profile.lastUsernameChange ? new Date(profile.lastUsernameChange) : null;
  const oneWeek = 7 * 24 * 60 * 60 * 1000;
  const canChangeUsername = !lastChange || Date.now() - lastChange.getTime() >= oneWeek;
  const daysLeft = lastChange ? Math.ceil((oneWeek - (Date.now() - lastChange.getTime())) / 86400000) : 0;

  async function handleSave() {
    setSaving(true);
    setSaveMsg("");
    try {
      const r = await fetch(`${BASE}api/profile`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          gender: gender || null,
          birthDay: birthDay || null,
          birthMonth: birthMonth || null,
          birthYear: birthYear || null,
          country: country || null,
          maritalStatus: maritalStatus || null,
          about,
          nickColor: nickColor.replace(/^#/, ""),
          textColor: textColor.replace(/^#/, ""),
          boldNick,
          boldText,
        }),
      });
      const d = await r.json() as { ok?: boolean; error?: string };
      if (d.ok) {
        setSaveMsg("✅ Değişiklikler kaydedildi!");
        onSaved?.();
        setTimeout(() => { setSaveMsg(""); onBack(); }, 1200);
      } else {
        setSaveMsg(`❌ ${d.error ?? "Bir hata oluştu."}`);
      }
    } catch {
      setSaveMsg("❌ Bağlantı hatası.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await fetch(`${BASE}api/profile/delete`, { method: "POST", credentials: "include" });
      sessionStorage.clear();
      onDeleteAccount();
      window.location.reload();
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3100, background: "white", display: "flex", flexDirection: "column", fontFamily: "system-ui,sans-serif" }}>
      <div style={{ background: blue, height: "4px", flexShrink: 0 }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px", borderBottom: "1px solid #eee", flexShrink: 0 }}>
        <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>Sohbetix</span>
        <button onClick={onClose} style={{ background: "none", border: "none", fontSize: "22px", cursor: "pointer", color: "#666" }}>✕</button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "20px 20px 40px" }}>
        <div style={{ maxWidth: "520px", margin: "0 auto" }}>
          {/* Back link */}
          <button onClick={onBack} style={{ background: "none", border: "none", color: blue, cursor: "pointer", fontSize: "14px", fontWeight: 600, padding: "0 0 20px", display: "block" }}>
            ← Profile geri dön
          </button>

          {/* Username */}
          <div style={{ marginBottom: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
              <label style={fieldLabel}>Bu sohbetteki ad</label>
              <button
                onClick={() => setUsername(profile.googleDisplayName)}
                style={{ background: "none", border: "none", color: blue, cursor: "pointer", fontSize: "13px", padding: 0, textDecoration: "underline" }}
              >
                Varsayılan profil adı
              </button>
            </div>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              disabled={!canChangeUsername}
              style={{ ...fieldInput, background: canChangeUsername ? "white" : "#f5f5f5", color: canChangeUsername ? "#222" : "#888" }}
            />
            {!canChangeUsername && (
              <div style={{ fontSize: "12px", color: "#c62828", marginTop: "4px" }}>
                ⏳ Kullanıcı adını {daysLeft} gün sonra değiştirebilirsiniz.
              </div>
            )}
            <div style={{ fontSize: "12px", color: "#888", marginTop: "4px" }}>Bu sohbetteki diğer kişiler bu adı görecek.</div>
          </div>

          {/* Cinsiyet */}
          <div style={{ marginBottom: "18px" }}>
            <label style={fieldLabel}>Cinsiyet</label>
            <select value={gender} onChange={e => setGender(e.target.value)} style={{ ...selectStyle, width: "100%" }}>
              <option value=""></option>
              <option value="erkek">Erkek</option>
              <option value="kadin">Kadın</option>
              <option value="belirsiz">Belirsiz</option>
            </select>
          </div>

          {/* Doğum günü */}
          <div style={{ marginBottom: "18px" }}>
            <label style={fieldLabel}>Doğum günü</label>
            <div style={{ display: "flex", gap: "8px" }}>
              <select value={birthDay} onChange={e => setBirthDay(Number(e.target.value))} style={selectStyle}>
                <option value={0}></option>
                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={birthMonth} onChange={e => setBirthMonth(Number(e.target.value))} style={{ ...selectStyle, flex: 1 }}>
                <option value={0}></option>
                {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
              </select>
              <select value={birthYear} onChange={e => setBirthYear(Number(e.target.value))} style={{ ...selectStyle, width: "100px" }}>
                <option value={0}></option>
                {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>

          {/* Ülke */}
          <div style={{ marginBottom: "18px" }}>
            <label style={fieldLabel}>Ülke</label>
            <select value={country} onChange={e => setCountry(e.target.value)} style={{ ...selectStyle, width: "100%" }}>
              <option value=""></option>
              <option value="TR">🇹🇷 Türkiye</option>
              <option value="GB">🇬🇧 İngiltere</option>
              <option value="RU">🇷🇺 Rusya</option>
            </select>
          </div>

          {/* Medeni Durum */}
          <div style={{ marginBottom: "18px" }}>
            <label style={fieldLabel}>Medeni Durum</label>
            <select value={maritalStatus} onChange={e => setMaritalStatus(e.target.value)} style={{ ...selectStyle, width: "100%" }}>
              <option value=""></option>
              <option value="ariyor">💘 İlişki arıyor</option>
              <option value="bekar">💚 Bekar</option>
              <option value="evli">💍 Evli</option>
              <option value="hepsi">🌐 Hepsi</option>
            </select>
          </div>

          {/* Benim hakkımda */}
          <div style={{ marginBottom: "20px" }}>
            <label style={fieldLabel}>Benim hakkımda</label>
            <textarea
              value={about}
              onChange={e => setAbout(e.target.value)}
              rows={5}
              style={{ ...fieldInput, resize: "vertical", lineHeight: 1.5 }}
              placeholder="Kendiniz hakkında bir şeyler yazın..."
            />
          </div>

          {/* Nick rengi */}
          <div style={{ marginBottom: "14px" }}>
            <label style={fieldLabel}>Nik rengi</label>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ position: "relative", width: "44px", height: "44px" }}>
                <input
                  type="color"
                  value={`#${nickColor}`}
                  onChange={e => setNickColor(e.target.value.replace(/^#/, ""))}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", padding: 0, border: "none" }}
                />
                <div style={{ width: "44px", height: "44px", borderRadius: "8px", background: `#${nickColor}`, border: "2px solid #ccc", pointerEvents: "none" }} />
              </div>
              <span style={{ fontSize: "15px", fontWeight: 700, color: `#${nickColor}` }}>Örnek Nick</span>
              <span style={{ fontSize: "12px", color: "#888" }}>#{nickColor}</span>
            </div>
          </div>
          <div style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
            <input type="checkbox" id="boldNick" checked={boldNick} onChange={e => setBoldNick(e.target.checked)} style={{ width: "16px", height: "16px" }} />
            <label htmlFor="boldNick" style={{ fontSize: "14px", color: "#333", cursor: "pointer" }}>Kalın nik</label>
            <span style={{ background: "#f0a500", color: "white", fontSize: "10px", fontWeight: 700, padding: "1px 5px", borderRadius: "3px" }}>VIP</span>
            {boldNick && !profile.isVip && <span style={{ fontSize: "12px", color: "#c62828" }}>VIP gerektirir</span>}
          </div>

          {/* Yazı rengi */}
          <div style={{ marginBottom: "14px" }}>
            <label style={fieldLabel}>Yazı rengi</label>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ position: "relative", width: "44px", height: "44px" }}>
                <input
                  type="color"
                  value={`#${textColor}`}
                  onChange={e => setTextColor(e.target.value.replace(/^#/, ""))}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", padding: 0, border: "none" }}
                />
                <div style={{ width: "44px", height: "44px", borderRadius: "8px", background: `#${textColor}`, border: "2px solid #ccc", pointerEvents: "none" }} />
              </div>
              <span style={{ fontSize: "14px", color: `#${textColor}` }}>Örnek metin</span>
              <span style={{ fontSize: "12px", color: "#888" }}>#{textColor}</span>
            </div>
          </div>
          <div style={{ marginBottom: "28px", display: "flex", alignItems: "center", gap: "8px" }}>
            <input type="checkbox" id="boldText" checked={boldText} onChange={e => setBoldText(e.target.checked)} style={{ width: "16px", height: "16px" }} />
            <label htmlFor="boldText" style={{ fontSize: "14px", color: "#333", cursor: "pointer" }}>Kalın yazı</label>
            <span style={{ background: "#f0a500", color: "white", fontSize: "10px", fontWeight: 700, padding: "1px 5px", borderRadius: "3px" }}>VIP</span>
            {boldText && !profile.isVip && <span style={{ fontSize: "12px", color: "#c62828" }}>VIP gerektirir</span>}
          </div>

          {/* Save button */}
          <button
            onClick={handleSave}
            disabled={saving}
            style={{ background: blue, color: "white", border: "none", borderRadius: "6px", padding: "14px 28px", fontSize: "15px", fontWeight: 700, cursor: "pointer", width: "100%" }}
          >
            {saving ? "Kaydediliyor..." : "Değişiklikleri kaydet"}
          </button>
          {saveMsg && (
            <div style={{ marginTop: "12px", padding: "10px 14px", background: saveMsg.startsWith("✅") ? "#e8f5e9" : "#fce8e6", borderRadius: "6px", fontSize: "14px", color: "#333" }}>
              {saveMsg}
            </div>
          )}

          {/* Delete section */}
          <div style={{ borderTop: "1px solid #eee", marginTop: "32px", paddingTop: "20px" }}>
            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                style={{ background: "white", color: "#555", border: "1.5px solid #ccc", borderRadius: "6px", padding: "10px 20px", fontSize: "14px", cursor: "pointer", width: "100%" }}
              >
                Bu profili tamamen sil
              </button>
            ) : (
              <div style={{ background: "#fce8e6", border: "1.5px solid #f28b82", borderRadius: "8px", padding: "18px 20px" }}>
                <div style={{ fontWeight: 700, fontSize: "15px", color: "#c62828", marginBottom: "8px" }}>⚠️ Emin misiniz?</div>
                <div style={{ fontSize: "14px", color: "#333", lineHeight: 1.6, marginBottom: "16px" }}>
                  <strong>"{profile.username}"</strong> nikli hesabınız silinecek. Nikınızı kimse kullanamayacak.<br />
                  {profile.email && <>E-posta adresinize (<strong>{profile.email}</strong>) geri yükleme linki gönderilecek.</>}
                </div>
                <div style={{ display: "flex", gap: "10px" }}>
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    style={{ background: "#c62828", color: "white", border: "none", borderRadius: "6px", padding: "10px 20px", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}
                  >
                    {deleting ? "Siliniyor..." : "Evet, sil"}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    style={{ background: "white", color: "#333", border: "1.5px solid #ccc", borderRadius: "6px", padding: "10px 20px", fontSize: "14px", cursor: "pointer" }}
                  >
                    İptal
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
