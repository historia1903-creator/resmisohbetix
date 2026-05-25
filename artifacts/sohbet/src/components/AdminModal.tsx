import { useState, useEffect, useCallback } from "react";

interface BanRecord {
  id: number; username: string; ip: string | null; bannedBy: string;
  reason: string | null; expiresAt: string | null; createdAt: string;
}
interface AdminUser {
  id: number; username: string; email: string | null; googleId: string | null;
  googleDisplayName: string | null; role: string; isVip: boolean; photoUrl: string | null;
  createdAt: string; registrationIp: string | null; lastLogin: string | null; lastLoginIp: string | null;
}
interface GoldRequest {
  id: number; username: string; fullName: string; email: string;
  goldAmount: number; tryAmount: number; iban: string; dekontUrl: string | null;
  status: "pending" | "approved" | "rejected"; rejectionReason: string | null; createdAt: string;
}
interface Props { onClose: () => void; }

function fmtDate(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "—", time: "" };
  const d = new Date(iso);
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
  const ampm = h >= 12 ? "PM" : "AM";
  return { date: `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`, time: `${h % 12 || 12}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")} ${ampm}` };
}
function fmtTr(iso: string) {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2,"0")}.${String(d.getMonth()+1).padStart(2,"0")}.${d.getFullYear()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; color: string; label: string }> = {
    pending:  { bg: "#fff3e0", color: "#e65100", label: "⏳ Beklemede" },
    approved: { bg: "#e8f5e9", color: "#2e7d32", label: "✅ Onaylandı" },
    rejected: { bg: "#fce8e6", color: "#c62828", label: "❌ Reddedildi" },
  };
  const s = map[status] ?? { bg: "#eee", color: "#555", label: status };
  return <span style={{ background: s.bg, color: s.color, borderRadius: "10px", padding: "2px 10px", fontSize: "12px", fontWeight: 600, whiteSpace: "nowrap" }}>{s.label}</span>;
}

export default function AdminModal({ onClose }: Props) {
  const [phase, setPhase] = useState<"password" | "panel">("password");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<"users" | "bans" | "gold">("users");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [nickFilter, setNickFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [roleUpdating, setRoleUpdating] = useState<Set<number>>(new Set());
  const [bans, setBans] = useState<BanRecord[]>([]);
  const [bansLoading, setBansLoading] = useState(false);

  // Gold requests
  const [goldRequests, setGoldRequests] = useState<GoldRequest[]>([]);
  const [goldLoading, setGoldLoading] = useState(false);
  const [goldFilter, setGoldFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [pendingGoldCount, setPendingGoldCount] = useState(0);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const BASE = "/";

  const handleAuth = async () => {
    setAuthError(""); setAuthLoading(true);
    try {
      const r = await fetch(`${BASE}api/admin/auth`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (!r.ok) { setAuthError("Geçersiz şifre."); return; }
      const data = await r.json() as { token: string };
      setToken(data.token); setPhase("panel");
    } catch { setAuthError("Bağlantı hatası."); }
    finally { setAuthLoading(false); }
  };

  const loadUsers = useCallback(async (tk: string, q = "") => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ token: tk });
      if (q) params.set("q", q);
      const r = await fetch(`${BASE}api/admin/users?${params.toString()}`);
      if (!r.ok) return;
      const data = await r.json() as { total: number; users: AdminUser[] };
      setUsers(data.users); setTotalCount(data.total);
    } finally { setLoading(false); }
  }, [BASE]);

  useEffect(() => {
    if (phase !== "panel" || !token) return undefined;
    void loadUsers(token);
    // Pre-load pending gold request count for badge
    fetch(`${BASE}api/admin/gold-requests?token=${token}&status=pending`)
      .then((r) => r.json())
      .then((d: { requests: GoldRequest[] }) => setPendingGoldCount(d.requests?.length ?? 0))
      .catch(() => {});
    const interval = setInterval(() => void loadUsers(token, nickFilter), 120_000);
    return () => clearInterval(interval);
  }, [phase, token, loadUsers, nickFilter, BASE]);

  const loadBans = useCallback(async (tk: string) => {
    setBansLoading(true);
    try {
      const r = await fetch(`${BASE}api/admin/bans?token=${tk}`);
      if (!r.ok) return;
      const data = await r.json() as { bans: BanRecord[] };
      setBans(data.bans);
    } finally { setBansLoading(false); }
  }, [BASE]);

  const loadGoldRequests = useCallback(async (tk: string, status: string) => {
    setGoldLoading(true);
    try {
      const r = await fetch(`${BASE}api/admin/gold-requests?token=${tk}&status=${status}`);
      if (!r.ok) return;
      const data = await r.json() as { requests: GoldRequest[] };
      setGoldRequests(data.requests);
    } finally { setGoldLoading(false); }
  }, [BASE]);

  useEffect(() => {
    if (phase === "panel" && token && activeTab === "bans") void loadBans(token);
  }, [phase, token, activeTab, loadBans]);

  useEffect(() => {
    if (phase === "panel" && token && activeTab === "gold") void loadGoldRequests(token, goldFilter);
  }, [phase, token, activeTab, goldFilter, loadGoldRequests]);

  const handleApprove = async (id: number) => {
    if (!confirm("Bu talebi onaylamak istediğinize emin misiniz? Kullanıcının hesabına altın eklenecektir.")) return;
    setActionLoading(id);
    try {
      const r = await fetch(`${BASE}api/admin/gold-requests/${id}/approve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      if (r.ok) {
        setGoldRequests((prev) => prev.map((req) => req.id === id ? { ...req, status: "approved" } : req));
      }
    } finally { setActionLoading(null); }
  };

  const handleReject = async (id: number) => {
    if (!rejectReason.trim()) { alert("Red sebebi giriniz."); return; }
    setActionLoading(id);
    try {
      const r = await fetch(`${BASE}api/admin/gold-requests/${id}/reject`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, reason: rejectReason.trim() }) });
      if (r.ok) {
        setGoldRequests((prev) => prev.map((req) => req.id === id ? { ...req, status: "rejected", rejectionReason: rejectReason.trim() } : req));
        setRejectingId(null); setRejectReason("");
      }
    } finally { setActionLoading(null); }
  };

  const handleRemoveBan = async (id: number) => {
    await fetch(`${BASE}api/admin/bans/${id}?token=${token}`, { method: "DELETE" });
    setBans((prev) => prev.filter((b) => b.id !== id));
  };

  const handleCreditCoins = async (user: AdminUser) => {
    const raw = prompt(
      `${user.username} kullanıcısına yüklenecek coin miktarını girin.\n(Düşürmek için negatif sayı yazın, örn: -50)`,
      "100"
    );
    if (raw === null) return;
    const amount = Math.floor(Number(raw));
    if (!Number.isFinite(amount) || amount === 0) { alert("Geçersiz miktar."); return; }
    const note = prompt("Açıklama (opsiyonel):", amount > 0 ? "Admin tarafından yüklendi" : "Admin tarafından düşüldü") ?? "";
    if (!confirm(`${user.username} kullanıcısına ${amount > 0 ? "+" : ""}${amount} coin uygulanacak. Onaylıyor musunuz?`)) return;
    try {
      const r = await fetch(`${BASE}api/admin/users/${user.id}/credit-coins?token=${token}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, note }),
      });
      const data = await r.json() as { ok?: boolean; newBalance?: number; error?: string };
      if (!r.ok || !data.ok) { alert(data.error ?? "Bir hata oluştu."); return; }
      alert(`✅ Başarılı. ${user.username} yeni bakiye: 🪙 ${data.newBalance}`);
    } catch { alert("Bağlantı hatası."); }
  };

  const handleRoleChange = async (userId: number, role: string) => {
    setRoleUpdating((prev) => new Set([...prev, userId]));
    try {
      await fetch(`${BASE}api/admin/users/${userId}/role?token=${token}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
      setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, role } : u));
    } finally { setRoleUpdating((prev) => { const n = new Set(prev); n.delete(userId); return n; }); }
  };

  const handleDelete = async (ids: number[]) => {
    if (!confirm(`${ids.length} kullanıcı silinecek. Emin misiniz?`)) return;
    for (const id of ids) await fetch(`${BASE}api/admin/users/${id}?token=${token}`, { method: "DELETE" });
    setSelected(new Set()); await loadUsers(token, nickFilter);
  };

  const toggleSelect = (id: number) => setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => { if (selected.size === users.length) setSelected(new Set()); else setSelected(new Set(users.map((u) => u.id))); };

  if (phase === "password") {
    return (
      <>
        <div style={{ position: "fixed", inset: 0, zIndex: 5000, background: "rgba(0,0,0,0.5)" }} onClick={onClose} />
        <div style={{ position: "fixed", inset: 0, zIndex: 5001, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "white", borderRadius: "8px", padding: "32px 28px", width: "320px", boxShadow: "0 4px 32px rgba(0,0,0,0.25)" }}>
            <h2 style={{ margin: "0 0 20px", fontSize: "20px", color: "#333", textAlign: "center" }}>🔐 Admin Paneli</h2>
            <input type="password" placeholder="Şifre" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void handleAuth()} autoFocus style={{ width: "100%", padding: "10px 14px", fontSize: "15px", border: "1.5px solid #ccc", borderRadius: "6px", boxSizing: "border-box", marginBottom: "12px", outline: "none" }} />
            {authError && <div style={{ color: "#c62828", fontSize: "13px", marginBottom: "10px" }}>{authError}</div>}
            <button onClick={() => void handleAuth()} disabled={authLoading} style={{ width: "100%", background: "#1a73e8", color: "white", border: "none", borderRadius: "6px", padding: "10px", fontSize: "15px", fontWeight: 700, cursor: authLoading ? "default" : "pointer" }}>
              {authLoading ? "Giriş yapılıyor…" : "Giriş"}
            </button>
            <button onClick={onClose} style={{ width: "100%", marginTop: "8px", background: "none", border: "none", color: "#888", fontSize: "14px", cursor: "pointer" }}>İptal</button>
          </div>
        </div>
      </>
    );
  }

  const tabStyle = (t: string): React.CSSProperties => ({
    padding: "8px 20px", background: "none", border: "none", cursor: "pointer", fontSize: "14px",
    fontWeight: activeTab === t ? 700 : 400,
    color: activeTab === t ? "#e67e00" : "#666",
    borderBottom: activeTab === t ? "3px solid #e67e00" : "3px solid transparent",
    marginBottom: "-2px",
  });

  const pendingCount = goldFilter === "all" ? goldRequests.filter(r => r.status === "pending").length : 0;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 5000, background: "white", overflowY: "auto", fontFamily: "system-ui,Arial,sans-serif" }}>
      <div style={{ background: "#f5f5f5", borderBottom: "1px solid #ddd", padding: "8px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: "14px", color: "#555", fontWeight: 600 }}>Sohbetix Admin</span>
        <button onClick={onClose} style={{ background: "none", border: "none", fontSize: "22px", cursor: "pointer", color: "#888" }}>☰</button>
      </div>

      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "28px 20px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 400, color: "#e67e00", margin: "0 0 16px" }}>Control panel</h1>

        <div style={{ display: "flex", gap: "0", marginBottom: "24px", borderBottom: "2px solid #ddd", overflowX: "auto" }}>
          <button style={tabStyle("users")} onClick={() => setActiveTab("users")}>👤 Kullanıcılar</button>
          <button style={tabStyle("bans")} onClick={() => setActiveTab("bans")}>🚫 Banlar</button>
          <button style={tabStyle("gold")} onClick={() => { setActiveTab("gold"); setPendingGoldCount(0); }}>
            💰 Yatırımlar
            {activeTab !== "gold" && pendingGoldCount > 0 && (
              <span style={{ marginLeft: "6px", background: "#d32f2f", color: "white", borderRadius: "10px", padding: "1px 7px", fontSize: "11px", fontWeight: 700 }}>{pendingGoldCount}</span>
            )}
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "13px", background: "#eee", borderRadius: "4px", padding: "4px 10px", color: "#333" }}>Admin</span>
          <span style={{ color: "#888" }}>→</span>
          <button style={{ background: "#eee", border: "none", borderRadius: "4px", padding: "4px 10px", fontSize: "13px", cursor: "pointer", color: "#333" }}>
            {activeTab === "users" ? "Users ▼" : activeTab === "bans" ? "Bans ▼" : "Yatırımlar ▼"}
          </button>
          <button onClick={onClose} style={{ background: "none", border: "1px solid #ccc", borderRadius: "4px", padding: "4px 12px", fontSize: "13px", cursor: "pointer", color: "#333" }}>↗ Open chat</button>
        </div>

        {/* ── GOLD REQUESTS TAB ── */}
        {activeTab === "gold" && (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
              {(["pending", "approved", "rejected", "all"] as const).map((s) => (
                <button key={s} onClick={() => setGoldFilter(s)} style={{ padding: "6px 14px", borderRadius: "20px", border: "none", cursor: "pointer", fontSize: "13px", fontWeight: goldFilter === s ? 700 : 400, background: goldFilter === s ? "#e67e00" : "#f0f0f0", color: goldFilter === s ? "white" : "#555" }}>
                  {s === "pending" ? "⏳ Bekleyen" : s === "approved" ? "✅ Onaylanan" : s === "rejected" ? "❌ Reddedilen" : "📋 Tümü"}
                </button>
              ))}
              <button onClick={() => void loadGoldRequests(token, goldFilter)} style={{ padding: "6px 14px", background: "#eee", border: "1px solid #ccc", borderRadius: "4px", fontSize: "13px", cursor: "pointer" }}>↻ Yenile</button>
              <span style={{ fontSize: "13px", color: "#888" }}>{goldLoading ? "Yükleniyor…" : `${goldRequests.length} talep`}</span>
            </div>

            {!goldLoading && goldRequests.length === 0 && (
              <div style={{ padding: "40px 0", textAlign: "center", color: "#888", fontSize: "14px" }}>Bu filtrede talep bulunamadı.</div>
            )}

            {goldRequests.map((req) => (
              <div key={req.id} style={{ background: "white", border: "1px solid #e0e0e0", borderRadius: "10px", padding: "16px 18px", marginBottom: "12px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px", flexWrap: "wrap", gap: "8px" }}>
                  <div>
                    <span style={{ fontWeight: 700, fontSize: "15px", color: "#222" }}>{req.username}</span>
                    <span style={{ marginLeft: "8px", fontSize: "13px", color: "#888" }}>{fmtTr(req.createdAt)}</span>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "8px", marginBottom: "12px" }}>
                  {[
                    { label: "Ad Soyad", val: req.fullName },
                    { label: "E-posta", val: req.email },
                    { label: "Altın", val: `${req.goldAmount} Altın = ${req.tryAmount} TRY` },
                    { label: "IBAN", val: req.iban },
                  ].map(({ label, val }) => (
                    <div key={label} style={{ background: "#f8f8f8", borderRadius: "6px", padding: "8px 10px" }}>
                      <div style={{ fontSize: "11px", color: "#888", marginBottom: "2px", fontWeight: 600, textTransform: "uppercase" }}>{label}</div>
                      <div style={{ fontSize: "13px", color: "#222", fontWeight: 500, wordBreak: "break-all" }}>{val}</div>
                    </div>
                  ))}
                </div>

                {req.dekontUrl && (
                  <div style={{ marginBottom: "12px" }}>
                    <a href={req.dekontUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 14px", background: "#e8f0fe", border: "1px solid #c5d0e8", borderRadius: "6px", fontSize: "13px", color: "#1a73e8", fontWeight: 600, textDecoration: "none" }}>
                      🖼 Dekontu Görüntüle
                    </a>
                  </div>
                )}

                {req.status === "rejected" && req.rejectionReason && (
                  <div style={{ marginBottom: "10px", padding: "8px 12px", background: "#fce8e6", borderRadius: "6px", fontSize: "13px", color: "#c62828" }}>
                    <strong>Red Sebebi:</strong> {req.rejectionReason}
                  </div>
                )}

                {req.status === "pending" && (
                  <div>
                    {rejectingId === req.id ? (
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                        <input
                          autoFocus
                          placeholder="Red sebebini yazın..."
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && void handleReject(req.id)}
                          style={{ flex: 1, minWidth: "200px", padding: "8px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "14px", outline: "none" }}
                        />
                        <button onClick={() => void handleReject(req.id)} disabled={actionLoading === req.id} style={{ padding: "8px 16px", background: "#d32f2f", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px", fontWeight: 700 }}>
                          {actionLoading === req.id ? "..." : "Reddet"}
                        </button>
                        <button onClick={() => { setRejectingId(null); setRejectReason(""); }} style={{ padding: "8px 12px", background: "#eee", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>İptal</button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: "10px" }}>
                        <button onClick={() => void handleApprove(req.id)} disabled={actionLoading === req.id} style={{ padding: "9px 20px", background: "#2e7d32", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "14px", fontWeight: 700 }}>
                          {actionLoading === req.id ? "..." : "✅ Onayla"}
                        </button>
                        <button onClick={() => { setRejectingId(req.id); setRejectReason(""); }} style={{ padding: "9px 20px", background: "#c62828", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "14px", fontWeight: 700 }}>
                          ❌ Reddet
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── BANS TAB ── */}
        {activeTab === "bans" && (
          <div style={{ overflowX: "auto" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
              <button onClick={() => void loadBans(token)} style={{ background: "#eee", border: "1px solid #ccc", borderRadius: "4px", padding: "6px 14px", fontSize: "13px", cursor: "pointer" }}>↻ Yenile</button>
              <span style={{ fontSize: "13px", color: "#888" }}>{bansLoading ? "Yükleniyor…" : `${bans.length} aktif ban`}</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #ddd", background: "#fafafa" }}>
                  {["Nick","IP","Banlayan","Sebep","Bitiş","Tarih",""].map((h) => (
                    <th key={h} style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bans.length === 0 && !bansLoading && (
                  <tr><td colSpan={7} style={{ padding: "20px", textAlign: "center", color: "#888" }}>Aktif ban yok.</td></tr>
                )}
                {bans.map((ban, i) => {
                  const created = fmtDate(ban.createdAt);
                  const expires = ban.expiresAt ? fmtDate(ban.expiresAt) : null;
                  return (
                    <tr key={ban.id} style={{ borderBottom: "1px solid #eee", background: i % 2 === 0 ? "white" : "#fafafa" }}>
                      <td style={{ padding: "10px 8px", fontWeight: 700, color: "#d32f2f" }}>{ban.username}</td>
                      <td style={{ padding: "10px 8px", fontFamily: "monospace", fontSize: "12px", color: "#555" }}>{ban.ip ?? "—"}</td>
                      <td style={{ padding: "10px 8px", color: "#444" }}>{ban.bannedBy}</td>
                      <td style={{ padding: "10px 8px", color: "#666" }}>{ban.reason ?? "—"}</td>
                      <td style={{ padding: "10px 8px", color: expires ? "#c62828" : "#888", fontSize: "12px" }}>{expires ? <>{expires.date}<br /><span style={{ color: "#888" }}>{expires.time}</span></> : "Süresiz"}</td>
                      <td style={{ padding: "10px 8px", color: "#888", fontSize: "12px" }}>{created.date}<br />{created.time}</td>
                      <td style={{ padding: "10px 8px" }}>
                        <button onClick={() => void handleRemoveBan(ban.id)} style={{ background: "#d9534f", color: "white", border: "none", borderRadius: "4px", padding: "5px 12px", fontSize: "12px", cursor: "pointer", fontWeight: 600 }}>Kaldır</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── USERS TAB ── */}
        {activeTab === "users" && (
          <>
            <div style={{ display: "inline-block", background: "#f0f0f0", border: "1px solid #ddd", borderRadius: "4px", padding: "6px 14px", fontSize: "14px", color: "#444", marginBottom: "14px", fontWeight: 500 }}>
              Registered users ({loading ? "…" : totalCount})
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px", flexWrap: "wrap" }}>
              <button onClick={() => selected.size > 0 && void handleDelete([...selected])} disabled={selected.size === 0} style={{ background: selected.size > 0 ? "#d9534f" : "#e8a8a8", color: "white", border: "none", borderRadius: "4px", padding: "7px 16px", fontSize: "13px", cursor: selected.size > 0 ? "pointer" : "default" }}>
                ✕ Delete selected nicks
              </button>
              <button onClick={() => { window.location.href = `${BASE}api/admin/export-emails?token=${token}`; }} style={{ background: "#eee", color: "#333", border: "1px solid #ccc", borderRadius: "4px", padding: "7px 16px", fontSize: "13px", cursor: "pointer" }}>
                ⬇ Export email database
              </button>
            </div>
            <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
              <input type="text" placeholder="Nickname filter" value={nickFilter} onChange={(e) => setNickFilter(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void loadUsers(token, nickFilter)} style={{ flex: 1, maxWidth: "400px", padding: "7px 12px", border: "1px solid #ccc", borderRadius: "4px", fontSize: "14px" }} />
              <button onClick={() => void loadUsers(token, nickFilter)} style={{ background: "#428bca", color: "white", border: "none", borderRadius: "4px", padding: "7px 16px", fontSize: "13px", cursor: "pointer" }}>Ara</button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr style={{ borderBottom: "2px solid #ddd", background: "#fafafa" }}>
                    <th style={{ padding: "8px", textAlign: "left", width: "30px" }}><input type="checkbox" checked={selected.size === users.length && users.length > 0} onChange={toggleAll} /></th>
                    {["Nick","Registration","Last enter","Group","Account","Coin"].map((h) => (
                      <th key={h} style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading && <tr><td colSpan={7} style={{ padding: "20px", textAlign: "center", color: "#888" }}>Yükleniyor…</td></tr>}
                  {!loading && users.length === 0 && <tr><td colSpan={7} style={{ padding: "20px", textAlign: "center", color: "#888" }}>Kullanıcı bulunamadı.</td></tr>}
                  {!loading && users.map((user, i) => {
                    const regDt = fmtDate(user.createdAt);
                    const lastDt = fmtDate(user.lastLogin);
                    const isSel = selected.has(user.id);
                    return (
                      <tr key={user.id} style={{ borderBottom: "1px solid #eee", background: isSel ? "#fff3cd" : i % 2 === 0 ? "white" : "#fafafa" }}>
                        <td style={{ padding: "10px 8px", verticalAlign: "top" }}><input type="checkbox" checked={isSel} onChange={() => toggleSelect(user.id)} /></td>
                        <td style={{ padding: "10px 8px", verticalAlign: "top", minWidth: "140px" }}>
                          <div style={{ fontWeight: 700, color: "#1a73e8", fontSize: "14px" }}>{user.username}{user.role === "moderator" && " 👤"}{user.role === "administrator" && " 👑"}</div>
                          <div style={{ color: "#888", fontSize: "12px", marginTop: "2px" }}>id: {user.id}</div>
                        </td>
                        <td style={{ padding: "10px 8px", verticalAlign: "top", color: "#444", lineHeight: 1.5 }}><div>{regDt.date}</div><div style={{ color: "#666" }}>{regDt.time}</div>{user.registrationIp && <div style={{ color: "#888", fontSize: "11px" }}>ip: {user.registrationIp}</div>}</td>
                        <td style={{ padding: "10px 8px", verticalAlign: "top", color: "#444", lineHeight: 1.5 }}><div>{lastDt.date}</div><div style={{ color: "#666" }}>{lastDt.time}</div>{user.lastLoginIp && <div style={{ color: "#888", fontSize: "11px" }}>ip: {user.lastLoginIp}</div>}</td>
                        <td style={{ padding: "10px 8px", verticalAlign: "top" }}>
                          <select value={user.role ?? "user"} disabled={roleUpdating.has(user.id)} onChange={(e) => void handleRoleChange(user.id, e.target.value)} style={{ background: "white", border: "1px solid #ccc", borderRadius: "4px", padding: "5px 8px", fontSize: "13px", cursor: "pointer", minWidth: "120px", opacity: roleUpdating.has(user.id) ? 0.5 : 1 }}>
                            <option value="user">User</option>
                            <option value="moderator">Moderator</option>
                            <option value="administrator">Administrator</option>
                          </select>
                        </td>
                        <td style={{ padding: "10px 8px", verticalAlign: "top", fontSize: "12px", color: "#444", lineHeight: 1.6, minWidth: "200px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "5px", marginBottom: "2px" }}>
                            {user.photoUrl ? <img src={user.photoUrl} alt="" style={{ width: "18px", height: "18px", borderRadius: "50%" }} /> : <svg width="16" height="16" viewBox="0 0 24 24" fill="#888"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>}
                            <span style={{ fontWeight: 500 }}>{user.googleDisplayName ?? user.username}</span>
                          </div>
                          <div style={{ color: "#888" }}>id: {user.googleId?.slice(0, 10)}…</div>
                          {user.email && <div style={{ color: "#888", wordBreak: "break-all" }}>{user.email}</div>}
                        </td>
                        <td style={{ padding: "10px 8px", verticalAlign: "top", minWidth: "120px" }}>
                          <button
                            onClick={() => void handleCreditCoins(user)}
                            disabled={!user.googleId}
                            title={user.googleId ? "Bu kullanıcıya coin yükle / düş" : "Yalnızca Google ile giriş yapan kullanıcılara coin yüklenebilir"}
                            style={{
                              background: user.googleId ? "linear-gradient(135deg, #f9a825, #e67e00)" : "#ddd",
                              color: "white", border: "none", borderRadius: "6px",
                              padding: "7px 12px", fontSize: "12px", fontWeight: 700,
                              cursor: user.googleId ? "pointer" : "not-allowed",
                              whiteSpace: "nowrap",
                            }}
                          >
                            🪙 Coin Yükle
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
