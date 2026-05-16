import { useState } from "react";

interface LoginModalProps {
  onClose: () => void;
  onJoin: (username: string) => void;
  googleUser?: { displayName: string; email: string } | null;
  onGoogleLogout?: () => void;
}

export default function LoginModal({ onClose, onJoin, googleUser, onGoogleLogout }: LoginModalProps) {
  const [guestName, setGuestName] = useState(googleUser?.displayName || "");
  const [notRobot, setNotRobot] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleJoin = async () => {
    if (!guestName.trim()) {
      setError("Lütfen bir isim girin.");
      return;
    }
    if (!notRobot) {
      setError("Lütfen robot olmadığınızı onaylayın.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await onJoin(guestName.trim());
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = "/api/auth/google";
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <div className="modal-header">
          <span>Çata giriş</span>
          <button onClick={onClose} className="text-white/80 hover:text-white text-xl leading-none">✕</button>
        </div>

        <div className="p-5">
          {googleUser ? (
            /* ── Google kullanıcısı giriş yaptı ── */
            <>
              <div style={{ textAlign: "center", marginBottom: "16px" }}>
                <p style={{ fontWeight: 700, fontSize: "15px", color: "#5b3a8a" }}>
                  Merhaba{" "}
                  <svg style={{ display: "inline", verticalAlign: "middle", marginRight: "2px" }} width="16" height="16" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  {" "}{googleUser.displayName}!
                </p>
                <button
                  onClick={onGoogleLogout}
                  style={{ color: "#0066cc", fontSize: "13px", background: "none", border: "none", cursor: "pointer", textDecoration: "underline", marginTop: "4px" }}
                >
                  Çıkış yapın
                </button>
              </div>

              <p className="font-bold text-gray-800 mb-2" style={{ fontSize: "14px" }}>Yeni profil oluştur</p>

              <input
                type="text"
                placeholder="Yeni adınız"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                style={{
                  width: "100%",
                  border: "1px solid #ccc",
                  borderRadius: "4px",
                  padding: "8px 12px",
                  fontSize: "14px",
                  outline: "none",
                  marginBottom: "12px",
                  boxSizing: "border-box",
                  textAlign: "center",
                }}
                maxLength={20}
              />

              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", marginBottom: "16px" }}>
                <input
                  type="checkbox"
                  checked={notRobot}
                  onChange={(e) => setNotRobot(e.target.checked)}
                  style={{ width: "16px", height: "16px" }}
                />
                <span style={{ fontWeight: 700, fontSize: "14px", color: "#222" }}>Ben robot değilim</span>
              </label>

              {error && <p style={{ color: "#cc0000", fontSize: "13px", marginBottom: "10px" }}>{error}</p>}

              <button
                onClick={handleJoin}
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "6px",
                  fontWeight: 700,
                  color: "white",
                  fontSize: "14px",
                  border: "none",
                  cursor: "pointer",
                  background: "linear-gradient(135deg, #00aadd, #0088bb)",
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? "Giriliyor..." : "Chata girin"}
              </button>
            </>
          ) : (
            /* ── Normal giriş ── */
            <>
              <p className="font-bold text-gray-800 mb-3">Hesapla giriş yap</p>

              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                <button
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", border: "1px solid #ccc", borderRadius: "50%", background: "white", cursor: "pointer", color: "#555", fontWeight: 700, fontSize: "14px" }}
                >
                  @
                </button>
                {/* Google */}
                <button
                  onClick={handleGoogleLogin}
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", border: "1px solid #ccc", borderRadius: "50%", background: "white", cursor: "pointer" }}
                  title="Google ile giriş"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                </button>
                {/* Facebook — Yakında */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                  <button
                    disabled
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "center",
                      width: "40px", height: "40px", border: "none", borderRadius: "50%",
                      background: "#9ab8e8", cursor: "not-allowed", opacity: 0.75,
                    }}
                    title="Facebook ile giriş — Yakında"
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
                      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
                    </svg>
                  </button>
                  <span style={{ fontSize: "9px", color: "#999", fontWeight: 600, letterSpacing: "0.3px" }}>Yakında</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", marginBottom: "16px" }}>
                <div style={{ flex: 1, height: "1px", background: "#e0e0e0" }} />
                <span style={{ padding: "0 12px", color: "#999", fontSize: "13px" }}>veya</span>
                <div style={{ flex: 1, height: "1px", background: "#e0e0e0" }} />
              </div>

              <p className="font-bold text-gray-800 mb-2">Misafir girişi</p>

              <input
                type="text"
                placeholder="Misafir adı"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm outline-none focus:border-purple-500 mb-3 transition-colors"
                maxLength={20}
              />

              <label className="flex items-center gap-2 cursor-pointer mb-4">
                <input
                  type="checkbox"
                  checked={notRobot}
                  onChange={(e) => setNotRobot(e.target.checked)}
                  className="w-4 h-4"
                />
                <span className="font-bold text-gray-800">Ben robot değilim</span>
              </label>

              {error && <p className="text-red-600 text-sm mb-3">{error}</p>}

              <button
                onClick={handleJoin}
                disabled={loading}
                className="w-full py-2.5 rounded font-bold text-white text-sm transition-opacity"
                style={{ background: "linear-gradient(135deg, #00aadd, #0088bb)" }}
              >
                {loading ? "Giriliyor..." : "Chata girin"}
              </button>

              <p className="text-center text-xs text-gray-500 mt-3">
                Platformu kullanarak{" "}
                <a href="/gizlilik-politikasi" className="text-blue-600 hover:underline">gizlilik politikamızı</a>
                {" "}ve{" "}
                <a href="/kullanim-sozlesmesi" className="text-blue-600 hover:underline">kullanım sözleşmemizi</a>
                {" "}kabul etmiş sayılırsınız.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
