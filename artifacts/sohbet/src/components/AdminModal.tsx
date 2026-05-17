import { useState, useEffect, useCallback } from "react";

interface BanRecord {
  id: number;
  username: string;
  ip: string | null;
  bannedBy: string;
  reason: string | null;
  expiresAt: string | null;
  createdAt: string;
}

interface AdminUser {
  id: number;
  username: string;
  email: string | null;
  googleId: string | null;
  googleDisplayName: string | null;
  role: string;
  isVip: boolean;
  photoUrl: string | null;
  createdAt: string;
  registrationIp: string | null;
  lastLogin: string | null;
  lastLoginIp: string | null;
}

interface Props {
  onClose: () => void;
}

function fmtDate(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "—", time: "" };
  const d = new Date(iso);
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
  const ampm = h >= 12 ? "PM" : "AM";
  const hh = h % 12 || 12;
  return {
    date: `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`,
    time: `${hh}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")} ${ampm}`,
  };
}

const ROLE_LABELS: Record<string, string> = { user: "User", moderator: "Moderator", administrator: "Administrator" };

export default function AdminModal({ onClose }: Props) {
  const [phase, setPhase] = useState<"password" | "panel">("password");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<"users" | "bans">("users");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [nickFilter, setNickFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [openDropdown, setOpenDropdown] = useState<number | null>(null);
  const [roleUpdating, setRoleUpdating] = useState<Set<number>>(new Set());
  const [bans, setBans] = useState<BanRecord[]>([]);
  const [bansLoading, setBansLoading] = useState(false);

  const handleAuth = async () => {
    setAuthError("");
    setAuthLoading(true);
    try {
      const r = await fetch("/api/admin/auth", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!r.ok) { setAuthError("Geçersiz şifre."); return; }
      const data = await r.json() as { token: string };
      setToken(data.token);
      setPhase("panel");
    } catch { setAuthError("Bağlantı hatası."); }
    finally { setAuthLoading(false); }
  };

  const loadUsers = useCallback(async (tk: string, q = "") => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ token: tk });
      if (q) params.set("q", q);
      const r = await fetch(`/api/admin/users?${params.toString()}`);
      if (!r.ok) return;
      const data = await r.json() as { total: number; users: AdminUser[] };
      setUsers(data.users);
      setTotalCount(data.total);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (phase !== "panel" || !token) return undefined;
    void loadUsers(token);
    const interval = setInterval(() => { void loadUsers(token, nickFilter); }, 30_000);
    return () => clearInterval(interval);
  }, [phase, token, loadUsers, nickFilter]);

  const loadBans = useCallback(async (tk: string) => {
    setBansLoading(true);
    try {
      const r = await fetch(`/api/admin/bans?token=${tk}`);
      if (!r.ok) return;
      const data = await r.json() as { bans: BanRecord[] };
      setBans(data.bans);
    } finally { setBansLoading(false); }
  }, []);

  useEffect(() => {
    if (phase === "panel" && token && activeTab === "bans") {
      void loadBans(token);
    }
  }, [phase, token, activeTab, loadBans]);

  const handleRemoveBan = async (id: number) => {
    await fetch(`/api/admin/bans/${id}?token=${token}`, { method: "DELETE" });
    setBans((prev) => prev.filter((b) => b.id !== id));
  };

  const handleSearch = () => void loadUsers(token, nickFilter);

  const handleRoleChange = async (userId: number, role: string) => {
    setOpenDropdown(null);
    setRoleUpdating((prev) => new Set([...prev, userId]));
    try {
      await fetch(`/api/admin/users/${userId}/role?token=${token}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, role } : u));
    } finally { setRoleUpdating((prev) => { const next = new Set(prev); next.delete(userId); return next; }); }
  };

  const handleDelete = async (ids: number[]) => {
    if (!confirm(`${ids.length} kullanıcı silinecek. Emin misiniz?`)) return;
    for (const id of ids) {
      await fetch(`/api/admin/users/${id}?token=${token}`, { method: "DELETE" });
    }
    setSelected(new Set());
    await loadUsers(token, nickFilter);
  };

  const handleExport = () => {
    window.location.href = `/api/admin/export-emails?token=${token}`;
  };

  const toggleSelect = (id: number) => {
    setSelected((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  };
  const toggleAll = () => {
    if (selected.size === users.length) setSelected(new Set());
    else setSelected(new Set(users.map((u) => u.id)));
  };

  // ── Password gate ────────────────────────────────────────────────
  if (phase === "password") {
    return (
      <>
        <div style={{ position: "fixed", inset: 0, zIndex: 5000, background: "rgba(0,0,0,0.5)" }} onClick={onClose} />
        <div style={{
          position: "fixed", inset: 0, zIndex: 5001,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <div style={{
            background: "white", borderRadius: "8px", padding: "32px 28px",
            width: "320px", boxShadow: "0 4px 32px rgba(0,0,0,0.25)",
          }}>
            <h2 style={{ margin: "0 0 20px", fontSize: "20px", color: "#333", textAlign: "center" }}>
              🔐 Admin Paneli
            </h2>
            <input
              type="password"
              placeholder="Şifre"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleAuth()}
              autoFocus
              style={{
                width: "100%", padding: "10px 14px", fontSize: "15px",
                border: "1.5px solid #ccc", borderRadius: "6px",
                boxSizing: "border-box", marginBottom: "12px", outline: "none",
              }}
            />
            {authError && <div style={{ color: "#c62828", fontSize: "13px", marginBottom: "10px" }}>{authError}</div>}
            <button
              onClick={() => void handleAuth()}
              disabled={authLoading}
              style={{
                width: "100%", background: "#1a73e8", color: "white", border: "none",
                borderRadius: "6px", padding: "10px", fontSize: "15px", fontWeight: 700,
                cursor: authLoading ? "default" : "pointer",
              }}
            >
              {authLoading ? "Giriş yapılıyor…" : "Giriş"}
            </button>
            <button
              onClick={onClose}
              style={{ width: "100%", marginTop: "8px", background: "none", border: "none", color: "#888", fontSize: "14px", cursor: "pointer" }}
            >İptal</button>
          </div>
        </div>
      </>
    );
  }

  // ── Admin Panel ──────────────────────────────────────────────────
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 5000,
      background: "white", overflowY: "auto",
      fontFamily: "system-ui,Arial,sans-serif",
    }}>
      {/* Top nav */}
      <div style={{ background: "#f5f5f5", borderBottom: "1px solid #ddd", padding: "8px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: "14px", color: "#555", fontWeight: 600 }}>Sohbetix</span>
        <button onClick={onClose} style={{ background: "none", border: "none", fontSize: "22px", cursor: "pointer", color: "#888" }}>☰</button>
      </div>

      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "28px 20px" }}>
        {/* Title */}
        <h1 style={{ fontSize: "28px", fontWeight: 400, color: "#e67e00", margin: "0 0 16px" }}>Control panel</h1>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "0", marginBottom: "24px", borderBottom: "2px solid #ddd" }}>
          {(["users", "bans"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: "8px 20px", background: "none", border: "none", cursor: "pointer",
                fontSize: "14px", fontWeight: activeTab === tab ? 700 : 400,
                color: activeTab === tab ? "#e67e00" : "#666",
                borderBottom: activeTab === tab ? "3px solid #e67e00" : "3px solid transparent",
                marginBottom: "-2px",
              }}
            >
              {tab === "users" ? "👤 Kullanıcılar" : "🚫 Banlar"}
            </button>
          ))}
        </div>

        {/* Breadcrumb row */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "13px", background: "#eee", borderRadius: "4px", padding: "4px 10px", color: "#333" }}>
            Admin
          </span>
          <span style={{ color: "#888" }}>→</span>
          <button style={{ background: "#eee", border: "none", borderRadius: "4px", padding: "4px 10px", fontSize: "13px", cursor: "pointer", color: "#333" }}>
            Users ▼
          </button>
          <button
            onClick={onClose}
            style={{ background: "none", border: "1px solid #ccc", borderRadius: "4px", padding: "4px 12px", fontSize: "13px", cursor: "pointer", color: "#333", display: "flex", alignItems: "center", gap: "4px" }}
          >
            ↗ Open chat
          </button>
        </div>

        {activeTab === "bans" && (
          <div style={{ overflowX: "auto" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
              <button onClick={() => void loadBans(token)} style={{ background: "#eee", border: "1px solid #ccc", borderRadius: "4px", padding: "6px 14px", fontSize: "13px", cursor: "pointer" }}>
                ↻ Yenile
              </button>
              <span style={{ fontSize: "13px", color: "#888" }}>
                {bansLoading ? "Yükleniyor…" : `${bans.length} aktif ban`}
              </span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #ddd", background: "#fafafa" }}>
                  <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Nick</th>
                  <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>IP</th>
                  <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Banlayan</th>
                  <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Sebep</th>
                  <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Bitiş</th>
                  <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Tarih</th>
                  <th style={{ padding: "8px" }}></th>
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
                      <td style={{ padding: "10px 8px", color: expires ? "#c62828" : "#888", fontSize: "12px" }}>
                        {expires ? <>{expires.date}<br /><span style={{ color: "#888" }}>{expires.time}</span></> : "Süresiz"}
                      </td>
                      <td style={{ padding: "10px 8px", color: "#888", fontSize: "12px" }}>
                        {created.date}<br />{created.time}
                      </td>
                      <td style={{ padding: "10px 8px" }}>
                        <button
                          onClick={() => void handleRemoveBan(ban.id)}
                          style={{ background: "#d9534f", color: "white", border: "none", borderRadius: "4px", padding: "5px 12px", fontSize: "12px", cursor: "pointer", fontWeight: 600 }}
                        >Kaldır</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "users" && (<>
        {/* Count */}
        <div style={{
          display: "inline-block", background: "#f0f0f0", border: "1px solid #ddd",
          borderRadius: "4px", padding: "6px 14px", fontSize: "14px", color: "#444", marginBottom: "14px", fontWeight: 500,
        }}>
          Registered users ({loading ? "…" : totalCount})
        </div>

        {/* Action buttons */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px", flexWrap: "wrap" }}>
          <button
            onClick={() => selected.size > 0 && void handleDelete([...selected])}
            disabled={selected.size === 0}
            style={{
              background: selected.size > 0 ? "#d9534f" : "#e8a8a8", color: "white", border: "none",
              borderRadius: "4px", padding: "7px 16px", fontSize: "13px", cursor: selected.size > 0 ? "pointer" : "default",
              display: "flex", alignItems: "center", gap: "6px",
            }}
          >
            ✕ Delete selected nicks
          </button>
          <button
            onClick={handleExport}
            style={{ background: "#eee", color: "#333", border: "1px solid #ccc", borderRadius: "4px", padding: "7px 16px", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
          >
            ⬇ Export email database
          </button>
        </div>

        {/* Nick filter */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
          <input
            type="text"
            placeholder="Nickname filter"
            value={nickFilter}
            onChange={(e) => setNickFilter(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            style={{ flex: 1, maxWidth: "400px", padding: "7px 12px", border: "1px solid #ccc", borderRadius: "4px", fontSize: "14px" }}
          />
          <button onClick={handleSearch} style={{ background: "#428bca", color: "white", border: "none", borderRadius: "4px", padding: "7px 16px", fontSize: "13px", cursor: "pointer" }}>
            Ara
          </button>
        </div>

        {/* Table */}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #ddd", background: "#fafafa" }}>
                <th style={{ padding: "8px", textAlign: "left", width: "30px" }}>
                  <input type="checkbox" checked={selected.size === users.length && users.length > 0} onChange={toggleAll} />
                </th>
                <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Nick</th>
                <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Registration</th>
                <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Last enter</th>
                <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Group</th>
                <th style={{ padding: "8px", textAlign: "left", fontWeight: 600, color: "#333" }}>Account</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} style={{ padding: "20px", textAlign: "center", color: "#888" }}>Yükleniyor…</td></tr>
              )}
              {!loading && users.length === 0 && (
                <tr><td colSpan={6} style={{ padding: "20px", textAlign: "center", color: "#888" }}>Kullanıcı bulunamadı.</td></tr>
              )}
              {!loading && users.map((user, i) => {
                const regDt = fmtDate(user.createdAt);
                const lastDt = fmtDate(user.lastLogin);
                const isSelected = selected.has(user.id);
                return (
                  <tr key={user.id} style={{ borderBottom: "1px solid #eee", background: isSelected ? "#fff3cd" : i % 2 === 0 ? "white" : "#fafafa" }}>
                    {/* Checkbox */}
                    <td style={{ padding: "10px 8px", verticalAlign: "top" }}>
                      <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(user.id)} />
                    </td>

                    {/* Nick + id */}
                    <td style={{ padding: "10px 8px", verticalAlign: "top", minWidth: "140px" }}>
                      <div style={{ fontWeight: 700, color: "#1a73e8", fontSize: "14px" }}>
                        {user.username}
                        {user.role === "moderator" && <span style={{ marginLeft: "4px" }}>👤</span>}
                        {user.role === "administrator" && <span style={{ marginLeft: "4px" }}>👑</span>}
                      </div>
                      <div style={{ color: "#888", fontSize: "12px", marginTop: "2px" }}>id: {user.id}</div>
                    </td>

                    {/* Registration */}
                    <td style={{ padding: "10px 8px", verticalAlign: "top", color: "#444", lineHeight: 1.5 }}>
                      <div>{regDt.date}</div>
                      <div style={{ color: "#666" }}>{regDt.time}</div>
                      {user.registrationIp && <div style={{ color: "#888", fontSize: "11px" }}>ip: {user.registrationIp}</div>}
                    </td>

                    {/* Last enter */}
                    <td style={{ padding: "10px 8px", verticalAlign: "top", color: "#444", lineHeight: 1.5 }}>
                      <div>{lastDt.date}</div>
                      <div style={{ color: "#666" }}>{lastDt.time}</div>
                      {user.lastLoginIp && <div style={{ color: "#888", fontSize: "11px" }}>ip: {user.lastLoginIp}</div>}
                    </td>

                    {/* Group dropdown */}
                    <td style={{ padding: "10px 8px", verticalAlign: "top", position: "relative" }}>
                      <button
                        onClick={() => setOpenDropdown(openDropdown === user.id ? null : user.id)}
                        disabled={roleUpdating.has(user.id)}
                        style={{
                          background: "white", border: "1px solid #ccc", borderRadius: "4px",
                          padding: "4px 10px", fontSize: "13px", cursor: "pointer",
                          minWidth: "110px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4px",
                        }}
                      >
                        <span>{roleUpdating.has(user.id) ? "…" : ROLE_LABELS[user.role] ?? "User"}</span>
                        <span style={{ fontSize: "10px", color: "#888" }}>▼</span>
                      </button>
                      {openDropdown === user.id && (
                        <>
                          <div style={{ position: "fixed", inset: 0, zIndex: 200 }} onClick={() => setOpenDropdown(null)} />
                          <div style={{
                            position: "absolute", top: "100%", left: 0, zIndex: 201,
                            background: "white", border: "1px solid #ccc", borderRadius: "4px",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.15)", minWidth: "130px",
                          }}>
                            {["user", "moderator", "administrator"].map((r) => (
                              <button
                                key={r}
                                onClick={() => void handleRoleChange(user.id, r)}
                                style={{
                                  display: "block", width: "100%", padding: "9px 14px",
                                  background: user.role === r ? "#f0f0f0" : "none",
                                  border: "none", textAlign: "left", cursor: "pointer",
                                  fontSize: "13px", fontWeight: user.role === r ? 700 : 400, color: "#333",
                                }}
                              >
                                {ROLE_LABELS[r]}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </td>

                    {/* Account */}
                    <td style={{ padding: "10px 8px", verticalAlign: "top", fontSize: "12px", color: "#444", lineHeight: 1.6, minWidth: "200px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "5px", marginBottom: "2px" }}>
                        {user.photoUrl ? (
                          <img src={user.photoUrl} alt="" style={{ width: "18px", height: "18px", borderRadius: "50%" }} />
                        ) : (
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="#888"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
                        )}
                        <span style={{ fontWeight: 500 }}>{user.googleDisplayName ?? user.username}</span>
                      </div>
                      <div style={{ color: "#888" }}>id: {user.googleId?.slice(0, 10)}…</div>
                      {user.email && <div style={{ color: "#888", wordBreak: "break-all" }}>{user.email}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>)}
      </div>
    </div>
  );
}
