import { useState, useEffect, useRef } from "react";

interface LoginModalProps {
  onClose: () => void;
  onJoin: (username: string) => void;
  googleUser?: { displayName: string; email: string } | null;
  onGoogleLogout?: () => void;
}

interface ChatProfile {
  id: number;
  accountId: string;
  nickname: string;
  createdAt: string;
}

function GoogleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg style={{ display: "inline", verticalAlign: "middle" }} width={size} height={size} viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  );
}

// ── Improved CAPTCHA: +, −, ×, ÷ ──────────────────────────────────────────────
type MathOp = "+" | "−" | "×" | "÷";
interface MathQ { a: number; b: number; op: MathOp; answer: number }

function makeMath(): MathQ {
  const ops: MathOp[] = ["+", "−", "×", "÷"];
  const op = ops[Math.floor(Math.random() * ops.length)]!;
  switch (op) {
    case "+": {
      const a = Math.floor(Math.random() * 25) + 5;
      const b = Math.floor(Math.random() * 25) + 5;
      return { a, b, op, answer: a + b };
    }
    case "−": {
      const a = Math.floor(Math.random() * 20) + 10;
      const b = Math.floor(Math.random() * (a - 1)) + 1;
      return { a, b, op, answer: a - b };
    }
    case "×": {
      const a = Math.floor(Math.random() * 9) + 2;
      const b = Math.floor(Math.random() * 9) + 2;
      return { a, b, op, answer: a * b };
    }
    case "÷": {
      const b = Math.floor(Math.random() * 9) + 2;
      const q = Math.floor(Math.random() * 9) + 2;
      return { a: b * q, b, op, answer: q };
    }
  }
}

export default function LoginModal({ onClose, onJoin, googleUser, onGoogleLogout }: LoginModalProps) {
  const [profiles, setProfiles] = useState<ChatProfile[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newNick, setNewNick] = useState("");
  const [profileMenu, setProfileMenu] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // CAPTCHA
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [captchaOpen, setCaptchaOpen] = useState(false);
  const [math, setMath] = useState<MathQ>(makeMath);
  const [captchaInput, setCaptchaInput] = useState("");
  const [captchaErr, setCaptchaErr] = useState(false);

  // Guest (non-Google) state
  const [guestName, setGuestName] = useState("");

  const newNickRef = useRef<HTMLInputElement>(null);

  const fetchProfiles = async () => {
    try {
      const r = await fetch("/api/chat-profiles", { credentials: "include" });
      if (r.ok) {
        const data = await r.json() as ChatProfile[];
        setProfiles(data);
        if (data.length > 0 && selectedId === null) {
          setSelectedId(data[0]!.id);
        }
      } else {
        setProfiles([]);
      }
    } catch {
      setProfiles([]);
    }
  };

  useEffect(() => {
    if (googleUser) fetchProfiles();
  }, [googleUser]);

  useEffect(() => {
    if (showCreate) setTimeout(() => newNickRef.current?.focus(), 50);
  }, [showCreate]);

  const openCaptcha = () => {
    if (captchaVerified) { setCaptchaVerified(false); return; }
    setMath(makeMath());
    setCaptchaInput("");
    setCaptchaErr(false);
    setCaptchaOpen(true);
  };

  const submitCaptcha = () => {
    if (parseInt(captchaInput, 10) === math.answer) {
      setCaptchaVerified(true);
      setCaptchaOpen(false);
    } else {
      setCaptchaErr(true);
      setMath(makeMath());
      setCaptchaInput("");
    }
  };

  const createProfile = async (nick: string): Promise<ChatProfile | null> => {
    setCreating(true);
    setError("");
    try {
      const r = await fetch("/api/chat-profiles", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: nick }),
      });
      const d = await r.json() as ChatProfile & { error?: string };
      if (!r.ok) { setError(d.error ?? "Hata oluştu."); return null; }
      return d;
    } catch {
      setError("Bağlantı hatası.");
      return null;
    } finally {
      setCreating(false);
    }
  };

  const deleteProfile = async (id: number) => {
    setDeleting(id);
    try {
      await fetch(`/api/chat-profiles/${id}`, { method: "DELETE", credentials: "include" });
      setProfiles((prev) => {
        const next = (prev ?? []).filter((p) => p.id !== id);
        if (selectedId === id) setSelectedId(next[0]?.id ?? null);
        return next;
      });
      setProfileMenu(null);
    } finally {
      setDeleting(null);
    }
  };

  const handleJoin = async () => {
    setError("");
    if (!captchaVerified) { setError("Lütfen robot olmadığınızı onaylayın."); return; }

    setLoading(true);
    try {
      if (googleUser) {
        if (profiles !== null && profiles.length > 0 && !showCreate) {
          const profile = profiles.find((p) => p.id === selectedId);
          if (!profile) { setError("Bir profil seçin."); return; }
          await onJoin(profile.nickname);
        } else {
          const nick = newNick.trim();
          if (!nick) { setError("Kullanıcı adı girin."); return; }
          const created = await createProfile(nick);
          if (!created) return;
          await onJoin(created.nickname);
        }
      } else {
        if (!guestName.trim()) { setError("Lütfen bir isim girin."); return; }
        await onJoin(guestName.trim());
      }
    } finally {
      setLoading(false);
    }
  };

  const btn: React.CSSProperties = {
    width: "100%", padding: "11px", borderRadius: "6px", fontWeight: 700,
    color: "white", fontSize: "14px", border: "none", cursor: "pointer",
    background: "linear-gradient(135deg, #00aadd, #0088bb)",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", border: "1.5px solid #ccc", borderRadius: "4px",
    padding: "9px 12px", fontSize: "14px", outline: "none", boxSizing: "border-box",
    textAlign: "center",
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        {/* Header */}
        <div className="modal-header">
          <span>Çhata giriş</span>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "white", fontSize: "20px", cursor: "pointer", lineHeight: 1 }}>✕</button>
        </div>

        <div style={{ padding: "20px" }}>
          {googleUser ? (
            /* ── Google authenticated ── */
            <>
              {/* Greeting */}
              <div style={{ textAlign: "center", marginBottom: "20px" }}>
                <p style={{ fontWeight: 700, fontSize: "15px", color: "#333", marginBottom: "6px" }}>
                  Merhaba <GoogleIcon size={16} /> <span style={{ color: "#5b3a8a" }}>{googleUser.displayName}</span>!
                </p>
                <button
                  onClick={onGoogleLogout}
                  style={{ color: "#0066cc", fontSize: "13px", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}
                >
                  Çıkış yapın
                </button>
              </div>

              {profiles === null ? (
                <p style={{ textAlign: "center", color: "#999", fontSize: "14px", marginBottom: "16px" }}>Yükleniyor...</p>
              ) : profiles.length === 0 && !showCreate ? (
                /* ── No profiles: create form ── */
                <>
                  <p style={{ fontWeight: 700, fontSize: "14px", color: "#222", marginBottom: "10px" }}>Yeni profil oluştur</p>
                  <input
                    type="text"
                    placeholder="Yeni adınız"
                    value={newNick}
                    onChange={(e) => setNewNick(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                    style={{ ...inputStyle, marginBottom: "14px" }}
                    maxLength={20}
                    autoFocus
                  />
                </>
              ) : (
                /* ── Has profiles: profile selector ── */
                <>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                    <p style={{ fontWeight: 700, fontSize: "14px", color: "#222", margin: 0 }}>Profil seçin</p>
                    <button
                      onClick={fetchProfiles}
                      title="Yenile"
                      style={{ background: "none", border: "none", cursor: "pointer", fontSize: "16px", color: "#555", padding: "2px 4px" }}
                    >↺</button>
                  </div>

                  {/* Profile list */}
                  <div style={{ border: "1px solid #ddd", borderRadius: "6px", overflow: "visible", marginBottom: "4px" }}>
                    {profiles.map((p, idx) => (
                      <div
                        key={p.id}
                        onClick={() => { setSelectedId(p.id); setShowCreate(false); }}
                        style={{
                          display: "flex", alignItems: "center", gap: "10px",
                          padding: "10px 12px", cursor: "pointer", position: "relative",
                          background: selectedId === p.id ? "#f0f4ff" : "white",
                          borderBottom: idx < profiles.length - 1 ? "1px solid #eee" : "none",
                        }}
                      >
                        {/* Radio */}
                        <div style={{
                          width: "18px", height: "18px", borderRadius: "50%",
                          border: selectedId === p.id ? "5px solid #1a73e8" : "2px solid #bbb",
                          flexShrink: 0, background: "white",
                        }} />
                        <span style={{ flex: 1, fontSize: "14px", fontWeight: 500, color: "#222" }}>{p.nickname}</span>
                        {/* "..." button */}
                        <div style={{ position: "relative" }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setProfileMenu(profileMenu === p.id ? null : p.id);
                            }}
                            style={{
                              background: "none", border: "1px solid #ddd", borderRadius: "4px",
                              cursor: "pointer", padding: "2px 7px", fontSize: "14px", color: "#555",
                              lineHeight: 1.2,
                            }}
                          >
                            •••
                          </button>
                          {profileMenu === p.id && (
                            <>
                              <div style={{ position: "fixed", inset: 0, zIndex: 100 }} onClick={() => setProfileMenu(null)} />
                              <div style={{
                                position: "absolute", right: 0, top: "26px", zIndex: 101,
                                background: "white", border: "1px solid #ddd", borderRadius: "6px",
                                boxShadow: "0 4px 16px rgba(0,0,0,0.15)", minWidth: "130px", overflow: "hidden",
                              }}>
                                <button
                                  onClick={(e) => { e.stopPropagation(); deleteProfile(p.id); }}
                                  disabled={deleting === p.id}
                                  style={{
                                    display: "block", width: "100%", padding: "10px 14px",
                                    textAlign: "left", background: "none", border: "none",
                                    cursor: "pointer", fontSize: "13px", color: "#c62828", fontWeight: 600,
                                  }}
                                >
                                  {deleting === p.id ? "Siliniyor..." : "Silmek"}
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ))}

                    {/* + Yeni profil oluştur row */}
                    {profiles.length < 10 && (
                      <div
                        onClick={() => { setShowCreate((v) => !v); setSelectedId(null); }}
                        style={{
                          display: "flex", alignItems: "center", gap: "8px",
                          padding: "9px 12px", cursor: "pointer",
                          background: showCreate ? "#f0f4ff" : "white",
                          borderTop: "1px dashed #ddd", color: "#1a73e8",
                          fontSize: "13px", fontWeight: 600,
                        }}
                      >
                        <span style={{ fontSize: "16px", lineHeight: 1 }}>+</span>
                        Yeni profil oluştur
                      </div>
                    )}
                  </div>

                  {/* Inline create form */}
                  {showCreate && (
                    <div style={{ marginTop: "8px", marginBottom: "4px" }}>
                      <input
                        ref={newNickRef}
                        type="text"
                        placeholder="Yeni adınız"
                        value={newNick}
                        onChange={(e) => setNewNick(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                        style={{ ...inputStyle, marginBottom: "4px" }}
                        maxLength={20}
                      />
                    </div>
                  )}
                </>
              )}

              {/* CAPTCHA checkbox */}
              <CaptchaBox verified={captchaVerified} onClick={openCaptcha} />

              {error && <p style={{ color: "#cc0000", fontSize: "13px", marginBottom: "10px" }}>{error}</p>}

              <button
                onClick={handleJoin}
                disabled={loading || creating}
                style={{ ...btn, opacity: loading || creating ? 0.7 : 1 }}
              >
                {loading || creating ? "Giriliyor..." : "Chata girin"}
              </button>
            </>
          ) : (
            /* ── Not Google authenticated ── */
            <>
              <p style={{ fontWeight: 700, fontSize: "14px", color: "#333", marginBottom: "14px" }}>Hesapla giriş yap</p>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                {/* Google */}
                <button
                  onClick={() => { window.location.href = "/api/auth/google"; }}
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", border: "1px solid #ccc", borderRadius: "50%", background: "white", cursor: "pointer" }}
                  title="Google ile giriş"
                >
                  <GoogleIcon size={20} />
                </button>
                {/* Facebook — Yakında */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                  <button
                    disabled
                    style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", border: "none", borderRadius: "50%", background: "#9ab8e8", cursor: "not-allowed", opacity: 0.75 }}
                    title="Facebook ile giriş — Yakında"
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
                      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
                    </svg>
                  </button>
                  <span style={{ fontSize: "9px", color: "#999", fontWeight: 600 }}>Yakında</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", marginBottom: "16px" }}>
                <div style={{ flex: 1, height: "1px", background: "#e0e0e0" }} />
                <span style={{ padding: "0 12px", color: "#999", fontSize: "13px" }}>veya</span>
                <div style={{ flex: 1, height: "1px", background: "#e0e0e0" }} />
              </div>

              <p style={{ fontWeight: 700, fontSize: "14px", color: "#333", marginBottom: "8px" }}>Misafir girişi</p>
              <input
                type="text"
                placeholder="Misafir adı"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                style={{ ...inputStyle, marginBottom: "12px", textAlign: "left" }}
                maxLength={20}
              />

              <CaptchaBox verified={captchaVerified} onClick={openCaptcha} />

              {error && <p style={{ color: "#cc0000", fontSize: "13px", marginBottom: "10px" }}>{error}</p>}

              <button onClick={handleJoin} disabled={loading} style={{ ...btn, opacity: loading ? 0.7 : 1 }}>
                {loading ? "Giriliyor..." : "Chata girin"}
              </button>

              <p style={{ textAlign: "center", fontSize: "11px", color: "#888", marginTop: "12px" }}>
                Platformu kullanarak{" "}
                <a href="/gizlilik-politikasi" style={{ color: "#0066cc" }}>gizlilik politikamızı</a>
                {" "}ve{" "}
                <a href="/kullanim-sozlesmesi" style={{ color: "#0066cc" }}>kullanım sözleşmemizi</a>
                {" "}kabul etmiş sayılırsınız.
              </p>
            </>
          )}
        </div>
      </div>

      {/* Math CAPTCHA modal */}
      {captchaOpen && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }}
          onClick={(e) => e.target === e.currentTarget && setCaptchaOpen(false)}
        >
          <div style={{ background: "white", borderRadius: "10px", padding: "28px 24px", width: "300px", boxShadow: "0 8px 32px rgba(0,0,0,0.3)", textAlign: "center" }}>
            <p style={{ fontWeight: 700, fontSize: "15px", marginBottom: "4px", color: "#333" }}>Robot değil misiniz?</p>
            <p style={{ fontSize: "12px", color: "#888", marginBottom: "18px" }}>Aşağıdaki soruyu cevaplayın</p>
            <div style={{ background: "#f5f5f5", borderRadius: "8px", padding: "14px 10px", marginBottom: "18px" }}>
              <p style={{ fontSize: "30px", fontWeight: 800, color: "#1a73e8", margin: 0, letterSpacing: "3px" }}>
                {math.a} {math.op} {math.b} = ?
              </p>
            </div>
            <input
              type="number"
              value={captchaInput}
              onChange={(e) => { setCaptchaInput(e.target.value); setCaptchaErr(false); }}
              onKeyDown={(e) => e.key === "Enter" && submitCaptcha()}
              autoFocus
              style={{
                width: "100%", padding: "10px", border: captchaErr ? "2px solid #cc0000" : "2px solid #ccc",
                borderRadius: "6px", fontSize: "20px", textAlign: "center", outline: "none",
                marginBottom: "10px", boxSizing: "border-box",
              }}
            />
            {captchaErr && <p style={{ color: "#cc0000", fontSize: "12px", marginBottom: "10px" }}>Yanlış cevap, tekrar deneyin.</p>}
            <button
              onClick={submitCaptcha}
              style={{ width: "100%", padding: "10px", background: "#1a73e8", color: "white", border: "none", borderRadius: "6px", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}
            >
              Onayla
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function CaptchaBox({ verified, onClick }: { verified: boolean; onClick: () => void }) {
  return (
    <div
      style={{
        display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px",
        padding: "12px 14px", border: "1px solid #ddd", borderRadius: "4px",
        background: "#fafafa", cursor: "pointer", userSelect: "none",
      }}
      onClick={onClick}
    >
      <div style={{
        width: "22px", height: "22px", borderRadius: "3px",
        border: verified ? "none" : "2px solid #bbb",
        background: verified ? "#1a73e8" : "white",
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0, transition: "all 0.15s",
      }}>
        {verified && <span style={{ color: "white", fontSize: "14px", fontWeight: 700, lineHeight: 1 }}>✓</span>}
      </div>
      <span style={{ fontWeight: 700, fontSize: "14px", color: "#222", flex: 1 }}>Ben robot değilim</span>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1px", opacity: 0.5 }}>
        <svg width="28" height="28" viewBox="0 0 64 64" fill="none">
          <path d="M32 4C16.536 4 4 16.536 4 32s12.536 28 28 28 28-12.536 28-28S47.464 4 32 4z" fill="#4A90D9" opacity="0.2"/>
          <path d="M32 10c-12.15 0-22 9.85-22 22s9.85 22 22 22 22-9.85 22-22-9.85-22-22-22zm-3 31l-7-7 2.83-2.83L29 35.34l12.17-12.17L44 26l-15 15z" fill="#4A90D9"/>
        </svg>
        <span style={{ fontSize: "8px", color: "#666", letterSpacing: "0.3px" }}>reCAPTCHA</span>
      </div>
    </div>
  );
}
