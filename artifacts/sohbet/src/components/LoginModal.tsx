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
      const data = await r.json() as { profile?: ChatProfile; error?: string };
      if (!r.ok) { setError(data.error ?? "Profil oluşturulamadı."); return null; }
      return data.profile ?? null;
    } catch { setError("Bağlantı hatası."); return null; }
    finally { setCreating(false); }
  };

  const handleCreate = async () => {
    const nick = newNick.trim();
    if (!nick) { setError("Bir takma ad girin."); return; }
    const profile = await createProfile(nick);
    if (profile) {
      await fetchProfiles();
      setSelectedId(profile.id);
      setShowCreate(false);
      setNewNick("");
    }
  };

  const handleDelete = async (id: number) => {
    setDeleting(id);
    try {
      await fetch(`/api/chat-profiles/${id}`, { method: "DELETE", credentials: "include" });
      await fetchProfiles();
      if (selectedId === id) setSelectedId(null);
    } finally { setDeleting(null); setProfileMenu(null); }
  };

  const handleJoin = async () => {
    setError("");
    if (!captchaVerified) { setError("Lütfen robot olmadığınızı onaylayın."); return; }

    if (googleUser) {
      if (!selectedId) { setError("Bir profil seçin veya oluşturun."); return; }
      const profile = profiles?.find((p) => p.id === selectedId);
      if (!profile) { setError("Profil bulunamadı."); return; }
      setLoading(true);
      try {
        const r = await fetch("/api/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profileId: selectedId }),
        });
        const data = await r.json() as { sessionId?: string; username?: string; error?: string };
        if (!r.ok) { setError(data.error ?? "Giriş yapılamadı."); return; }
        onJoin(data.username ?? profile.nickname);
      } catch { setError("Bağlantı hatası."); }
      finally { setLoading(false); }
    } else {
      const name = guestName.trim();
      if (!name) { setError("Bir takma ad girin."); return; }
      if (name.length < 2 || name.length > 20) { setError("Takma ad 2-20 karakter olmalı."); return; }
      setLoading(true);
      try {
        const r = await fetch("/api/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: name }),
        });
        const data = await r.json() as { sessionId?: string; username?: string; error?: string };
        if (!r.ok) { setError(data.error ?? "Giriş yapılamadı."); return; }
        onJoin(data.username ?? name);
      } catch { setError("Bağlantı hatası."); }
      finally { setLoading(false); }
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 999, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: "white", borderRadius: "12px", padding: "28px 24px", width: "100%", maxWidth: "400px", boxShadow: "0 8px 40px rgba(0,0,0,0.35)", maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px" }}>
          <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: "#222" }}>
            {googleUser ? "Profil Seç" : "Sohbete Giriş"}
          </h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "20px", color: "#888" }}>✕</button>
        </div>

        {error && (
          <div style={{ background: "#fdecea", border: "1px solid #f5c6cb", borderRadius: "6px", padding: "10px 14px", marginBottom: "16px", color: "#c62828", fontSize: "13px" }}>
            {error}
          </div>
        )}

        {googleUser ? (
          /* ── Google user flow ── */
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "18px", padding: "10px 12px", background: "#f1f8ff", borderRadius: "8px", border: "1px solid #c8dff8" }}>
              <GoogleIcon size={20} />
              <div>
                <p style={{ margin: 0, fontWeight: 600, fontSize: "13px", color: "#333" }}>{googleUser.displayName}</p>
                <p style={{ margin: 0, fontSize: "11px", color: "#888" }}>{googleUser.email}</p>
              </div>
              {onGoogleLogout && (
                <button onClick={onGoogleLogout} style={{ marginLeft: "auto", background: "none", border: "1px solid #ccc", borderRadius: "6px", padding: "3px 10px", fontSize: "12px", cursor: "pointer", color: "#555" }}>
                  Çıkış
                </button>
              )}
            </div>

            {profiles === null ? (
              <p style={{ textAlign: "center", color: "#888", fontSize: "13px" }}>Yükleniyor…</p>
            ) : (
              <div style={{ marginBottom: "16px" }}>
                {profiles.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => { setSelectedId(p.id); setProfileMenu(null); }}
                    style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "8px", marginBottom: "6px", border: selectedId === p.id ? "2px solid #1a73e8" : "2px solid #eee", background: selectedId === p.id ? "#e8f0fe" : "white", cursor: "pointer", transition: "all 0.15s" }}
                  >
                    <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#1a73e8", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: "16px", flexShrink: 0 }}>
                      {p.nickname.charAt(0).toUpperCase()}
                    </div>
                    <span style={{ flex: 1, fontWeight: 600, fontSize: "14px", color: "#222" }}>{p.nickname}</span>
                    <div style={{ position: "relative" }}>
                      <button
                        onClick={(e) => { e.stopPropagation(); setProfileMenu(profileMenu === p.id ? null : p.id); }}
                        style={{ background: "none", border: "none", cursor: "pointer", color: "#888", fontSize: "18px", padding: "2px 6px" }}
                      >⋯</button>
                      {profileMenu === p.id && (
                        <div style={{ position: "absolute", right: 0, top: "100%", background: "white", border: "1px solid #ddd", borderRadius: "6px", boxShadow: "0 4px 12px rgba(0,0,0,0.15)", zIndex: 10, minWidth: "120px" }}>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}
                            disabled={deleting === p.id}
                            style={{ display: "block", width: "100%", padding: "10px 14px", background: "none", border: "none", cursor: "pointer", textAlign: "left", color: "#d32f2f", fontSize: "13px" }}
                          >
                            {deleting === p.id ? "Siliniyor…" : "🗑 Sil"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {profiles.length < 3 && (
                  showCreate ? (
                    <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                      <input
                        ref={newNickRef}
                        value={newNick}
                        onChange={(e) => setNewNick(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                        placeholder="Takma ad"
                        maxLength={20}
                        style={{ flex: 1, padding: "8px 10px", border: "1px solid #ccc", borderRadius: "6px", fontSize: "14px", outline: "none" }}
                      />
                      <button onClick={handleCreate} disabled={creating} style={{ padding: "8px 14px", background: "#1a73e8", color: "white", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
                        {creating ? "…" : "Ekle"}
                      </button>
                      <button onClick={() => setShowCreate(false)} style={{ padding: "8px 12px", background: "#eee", color: "#555", border: "none", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}>İptal</button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowCreate(true)}
                      style={{ width: "100%", padding: "10px", background: "none", border: "2px dashed #ccc", borderRadius: "8px", color: "#888", fontSize: "13px", cursor: "pointer", marginTop: "4px" }}
                    >
                      + Yeni profil ekle
                    </button>
                  )
                )}
              </div>
            )}

            {/* CAPTCHA checkbox */}
            <CaptchaBox verified={captchaVerified} onClick={openCaptcha} />

            <button
              onClick={handleJoin}
              disabled={loading || !selectedId}
              style={{ width: "100%", padding: "12px", background: loading || !selectedId ? "#ccc" : "#1a73e8", color: "white", border: "none", borderRadius: "8px", fontSize: "15px", fontWeight: 700, cursor: loading || !selectedId ? "default" : "pointer", transition: "background 0.2s" }}
            >
              {loading ? "Girilyor…" : "Sohbete Gir"}
            </button>
          </div>
        ) : (
          /* ── Guest flow ── */
          <div>
            <label style={{ display: "block", fontWeight: 600, fontSize: "14px", color: "#333", marginBottom: "6px" }}>Takma Ad</label>
            <input
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleJoin()}
              placeholder="Nickini gir…"
              maxLength={20}
              style={{ width: "100%", padding: "11px 12px", border: "1.5px solid #ccc", borderRadius: "8px", fontSize: "15px", outline: "none", marginBottom: "16px", boxSizing: "border-box" }}
              autoFocus
            />

            {/* CAPTCHA checkbox */}
            <CaptchaBox verified={captchaVerified} onClick={openCaptcha} />

            <button
              onClick={handleJoin}
              disabled={loading}
              style={{ width: "100%", padding: "12px", background: loading ? "#ccc" : "#1a73e8", color: "white", border: "none", borderRadius: "8px", fontSize: "15px", fontWeight: 700, cursor: loading ? "default" : "pointer", transition: "background 0.2s" }}
            >
              {loading ? "Girilyor…" : "Sohbete Gir"}
            </button>
          </div>
        )}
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
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px",
        padding: "12px 14px", border: "1px solid #ddd", borderRadius: "4px",
        background: "#fafafa", cursor: "pointer", userSelect: "none",
      }}
    >
      <div style={{
        width: "22px", height: "22px", borderRadius: "3px",
        border: verified ? "none" : "2px solid #aaa",
        background: verified ? "#1a73e8" : "white",
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0, transition: "all 0.2s",
      }}>
        {verified && <svg width="14" height="10" viewBox="0 0 14 10"><polyline points="1,5 5,9 13,1" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
      </div>
      <span style={{ fontWeight: 700, fontSize: "14px", color: "#222", flex: 1 }}>Ben robot değilim</span>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <span style={{ fontSize: "20px" }}>🛡️</span>
        <span style={{ fontSize: "8px", color: "#666", letterSpacing: "0.3px" }}>reCAPTCHA</span>
      </div>
    </div>
  );
}
