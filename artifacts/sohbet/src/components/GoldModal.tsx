import { useState, useEffect, useCallback } from "react";

interface GoldModalProps {
  onClose: () => void;
}

type Section = null | "buy" | "transfer" | "history";
type Lang = "tr" | "en";
type CommissionPayer = "sender" | "recipient";

interface Transaction {
  id: number;
  type: string;
  amount: number;
  commission: number;
  description: string | null;
  counterpartAccountId: string | null;
  createdAt: string;
}

const T = {
  tr: {
    title: "Sohbetix",
    refresh: "Güncelleştirme",
    buySec: "Altın satın",
    transferSec: "Altın Çevir",
    historySec: "Tarih",
    referral: "Yönlendirme Programı",
    infoBox:
      "Burada, altın satın ücretli hizmetleri harcamalarının tarihine bakmak, hem de sistemden kazanılan altın getirmek için olabilir.",
    footer: "© 2026 Sohbetix",
    // buy
    paymentMethod: "Ödeme yöntemi seçin",
    havaleEft: "Havale/EFT",
    other: "Diğer",
    coinsFor: "altın için",
    try: "TRY",
    pay: "Öde",
    buySuccess: (n: number) =>
      `${n} altın için ödeme talebiniz alındı. Havale/EFT onaylandıktan sonra altınınız eklenecektir.`,
    // transfer
    yourId: "Hesabınızın ID:",
    recipientLabel: "Alıcının hesap numarası:",
    amountLabel: "Altın sayısı:",
    commissionLabel: "Kim komisyon (3%): öder",
    me: "Ben",
    recipient: "Alici",
    sendBtn: "Gönder altın",
    loginRequired: "Bu özellik için Google ile giriş yapmanız gerekiyor.",
    // history
    dateLabel: "Tarih:",
    descLabel: "Tanım",
    typeLabel: "Tip:",
    all: "Tüm",
    purchase: "Satın alma",
    transfer: "Transfer",
    noOps: "Operasyon bulundu.",
    noOpsEmpty: "Operasyon bulunamadı.",
    typeBuy: "Satın alma",
    typeSent: "Transfer Gönderildi",
    typeReceived: "Transfer Alındı",
  },
  en: {
    title: "Sohbetix",
    refresh: "Refresh",
    buySec: "Buy Gold",
    transferSec: "Transfer Gold",
    historySec: "History",
    referral: "Referral Program",
    infoBox:
      "Here you can buy gold, view your spending history on paid services, and earn gold from the system.",
    footer: "© 2026 Sohbetix",
    paymentMethod: "Select payment method",
    havaleEft: "Bank Transfer",
    other: "Other",
    coinsFor: "gold for",
    try: "TRY",
    pay: "Pay",
    buySuccess: (n: number) =>
      `Your request for ${n} gold has been received. Gold will be added after bank transfer confirmation.`,
    yourId: "Your Account ID:",
    recipientLabel: "Recipient account number:",
    amountLabel: "Gold amount:",
    commissionLabel: "Who pays commission (3%):",
    me: "Me",
    recipient: "Recipient",
    sendBtn: "Send Gold",
    loginRequired: "You need to sign in with Google to use this feature.",
    dateLabel: "Date:",
    descLabel: "Description",
    typeLabel: "Type:",
    all: "All",
    purchase: "Purchase",
    transfer: "Transfer",
    noOps: "Operation found.",
    noOpsEmpty: "No operations found.",
    typeBuy: "Purchase",
    typeSent: "Transfer Sent",
    typeReceived: "Transfer Received",
  },
};

function formatDate(d: Date) {
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

function isoDate(d: Date) {
  return d.toISOString().split("T")[0]!;
}

export default function GoldModal({ onClose }: GoldModalProps) {
  const [lang, setLang] = useState<Lang>("tr");
  const [section, setSection] = useState<Section>(null);
  const [coins, setCoins] = useState<number>(0);
  const [accountId, setAccountId] = useState<string>("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Buy state
  const [buyAmount] = useState(200);
  const [paymentMethod, setPaymentMethod] = useState<"havale" | "other">("havale");
  const [buyMsg, setBuyMsg] = useState("");
  const [buyLoading, setBuyLoading] = useState(false);

  // Transfer state
  const [recipientId, setRecipientId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [commissionPayer, setCommissionPayer] = useState<CommissionPayer>("sender");
  const [transferMsg, setTransferMsg] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);

  // History state
  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 6);
  const [histFrom, setHistFrom] = useState(isoDate(weekAgo));
  const [histTo, setHistTo] = useState(isoDate(now));
  const [histType, setHistType] = useState("all");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [histLoading, setHistLoading] = useState(false);

  const t = T[lang];
  const BASE = import.meta.env.BASE_URL ?? "/";

  const fetchBalance = useCallback(async (forceRefresh = false) => {
    try {
      setRefreshing(forceRefresh);
      const url = forceRefresh
        ? `${BASE}api/gold/refresh`
        : `${BASE}api/gold/balance`;
      const resp = await fetch(url, {
        method: forceRefresh ? "POST" : "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { coins: number; accountId: string };
        setCoins(data.coins ?? 0);
        setAccountId(data.accountId ?? "");
        setIsLoggedIn(true);
      } else {
        setIsLoggedIn(false);
      }
    } catch {
      setIsLoggedIn(false);
    } finally {
      setRefreshing(false);
    }
  }, [BASE]);

  useEffect(() => {
    fetchBalance(false);
  }, [fetchBalance]);

  const fetchHistory = useCallback(async () => {
    if (!isLoggedIn) return;
    setHistLoading(true);
    try {
      const params = new URLSearchParams({ from: histFrom, to: histTo, type: histType });
      const resp = await fetch(`${BASE}api/gold/history?${params}`, { credentials: "include" });
      if (resp.ok) {
        const data = (await resp.json()) as { transactions: Transaction[] };
        setTransactions(data.transactions ?? []);
      }
    } catch {
      setTransactions([]);
    } finally {
      setHistLoading(false);
    }
  }, [BASE, isLoggedIn, histFrom, histTo, histType]);

  useEffect(() => {
    if (section === "history") fetchHistory();
  }, [section, fetchHistory]);

  async function handleBuy() {
    setBuyMsg("");
    setBuyLoading(true);
    try {
      const resp = await fetch(`${BASE}api/gold/buy`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: buyAmount }),
      });
      const data = (await resp.json()) as { message?: string; error?: string };
      setBuyMsg(data.message ?? data.error ?? "");
    } catch {
      setBuyMsg("Bir hata oluştu.");
    } finally {
      setBuyLoading(false);
    }
  }

  async function handleTransfer() {
    setTransferMsg("");
    if (!recipientId.trim()) { setTransferMsg("Alıcı hesap numarası gerekli."); return; }
    if (!transferAmount || Number(transferAmount) < 1) { setTransferMsg("Geçersiz altın miktarı."); return; }
    setTransferLoading(true);
    try {
      const resp = await fetch(`${BASE}api/gold/transfer`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientAccountId: recipientId.trim(),
          amount: Number(transferAmount),
          commissionPayer,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string; sent?: number; commission?: number };
      if (data.ok) {
        setTransferMsg(`✓ ${data.sent} altın gönderildi. Komisyon: ${data.commission} altın`);
        fetchBalance(false);
        setRecipientId("");
        setTransferAmount("");
      } else {
        setTransferMsg(data.error ?? "Bir hata oluştu.");
      }
    } catch {
      setTransferMsg("Bir hata oluştu.");
    } finally {
      setTransferLoading(false);
    }
  }

  const blue = "#1a73e8";
  const activeBg = blue;
  const activeText = "white";
  const normalText = blue;

  function menuItemStyle(sec: Section): React.CSSProperties {
    const active = section === sec;
    return {
      display: "flex",
      alignItems: "center",
      gap: "14px",
      marginBottom: "0",
      padding: "12px 14px",
      cursor: "pointer",
      borderRadius: "6px",
      background: active ? activeBg : "transparent",
      color: active ? activeText : normalText,
      fontSize: "16px",
      fontWeight: 400,
      width: "100%",
      border: "none",
      textAlign: "left",
    };
  }

  function svgColor(sec: Section) {
    return section === sec ? "white" : blue;
  }

  const refreshIcon = (col: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/>
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
    </svg>
  );
  const plusIcon = (col: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2.5" strokeLinecap="round">
      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
  const arrowIcon = (col: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
    </svg>
  );
  const calIcon = (col: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
      <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  );
  const thumbIcon = (col: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/>
      <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
    </svg>
  );

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "#f7f7f7", display: "flex", flexDirection: "column", fontFamily: "system-ui, sans-serif" }}>
      {/* Top accent bar */}
      <div style={{ background: blue, height: "4px", flexShrink: 0 }} />

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "white", borderBottom: "1px solid #e0e0e0", flexShrink: 0 }}>
        <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>{t.title}</span>
        <button onClick={onClose} style={{ background: "none", border: "1px solid #ccc", borderRadius: "5px", padding: "5px 10px", cursor: "pointer", display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={{ display: "block", width: "18px", height: "2px", background: "#555", borderRadius: "2px" }} />
          <span style={{ display: "block", width: "18px", height: "2px", background: "#555", borderRadius: "2px" }} />
          <span style={{ display: "block", width: "18px", height: "2px", background: "#555", borderRadius: "2px" }} />
        </button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px 24px", maxWidth: "560px", width: "100%", margin: "0 auto", boxSizing: "border-box" }}>

        {/* Coin balance */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "20px" }}>
          <span style={{ fontSize: "24px" }}>🪙</span>
          <span style={{ fontWeight: 700, fontSize: "22px", color: "#e67e00" }}>{coins}</span>
        </div>

        {/* Menu: Güncelleştirme */}
        <button
          style={menuItemStyle(null)}
          onClick={() => { setSection(null); fetchBalance(true); }}
        >
          <span style={{ flexShrink: 0 }}>{refreshIcon(svgColor(null))}</span>
          <span>{refreshing ? "..." : t.refresh}</span>
        </button>

        {/* Menu: Altın satın */}
        <button style={menuItemStyle("buy")} onClick={() => { setBuyMsg(""); setSection("buy"); }}>
          <span style={{ flexShrink: 0 }}>{plusIcon(svgColor("buy"))}</span>
          <span>{t.buySec}</span>
        </button>

        {/* Menu: Altın Çevir */}
        <button style={menuItemStyle("transfer")} onClick={() => { setTransferMsg(""); setSection("transfer"); }}>
          <span style={{ flexShrink: 0 }}>{arrowIcon(svgColor("transfer"))}</span>
          <span>{t.transferSec}</span>
        </button>

        {/* Menu: Tarih */}
        <button style={menuItemStyle("history")} onClick={() => setSection("history")}>
          <span style={{ flexShrink: 0 }}>{calIcon(svgColor("history"))}</span>
          <span>{t.historySec}</span>
        </button>

        {/* Referral */}
        <button
          style={{ ...menuItemStyle(null), marginTop: "8px", background: section === null && false ? activeBg : "#f5f5f5", color: blue }}
          onClick={() => setSection(null)}
        >
          <span style={{ flexShrink: 0 }}>{thumbIcon(blue)}</span>
          <span>{t.referral}</span>
        </button>

        {/* ── Section Content ── */}

        {/* ── BUY section ── */}
        {section === "buy" && (
          <div style={{ marginTop: "20px" }}>
            <div style={{ fontSize: "18px", fontWeight: 600, color: "#222", marginBottom: "20px" }}>
              {t.paymentMethod}
            </div>
            <div style={{ display: "flex", gap: "16px", marginBottom: "20px" }}>
              <button
                onClick={() => setPaymentMethod("havale")}
                style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  padding: "10px 18px", borderRadius: "6px", cursor: "pointer",
                  border: paymentMethod === "havale" ? `2px solid ${blue}` : "1.5px solid #ccc",
                  background: paymentMethod === "havale" ? "#e8f0fe" : "white",
                  color: blue, fontWeight: 500, fontSize: "15px",
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
                </svg>
                {t.havaleEft}
              </button>
              <button
                onClick={() => setPaymentMethod("other")}
                style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  padding: "10px 18px", borderRadius: "6px", cursor: "pointer",
                  border: paymentMethod === "other" ? `2px solid ${blue}` : "1.5px solid #ccc",
                  background: paymentMethod === "other" ? "#e8f0fe" : "white",
                  color: "#555", fontSize: "15px",
                }}
              >
                <span style={{ letterSpacing: "2px", fontSize: "12px" }}>•••</span>
                {t.other}
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
              <input
                type="number"
                readOnly
                value={buyAmount}
                style={{ width: "90px", padding: "10px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "16px" }}
              />
              <span style={{ fontSize: "15px", color: "#333" }}>
                {t.coinsFor} <strong>{buyAmount} {t.try}</strong>
              </span>
            </div>
            <button
              onClick={handleBuy}
              disabled={buyLoading}
              style={{ background: "#34a853", color: "white", border: "none", borderRadius: "6px", padding: "12px 32px", fontSize: "16px", fontWeight: 600, cursor: "pointer" }}
            >
              {buyLoading ? "..." : t.pay}
            </button>
            {buyMsg && (
              <div style={{ marginTop: "14px", padding: "12px 16px", background: "#e8f4fc", borderRadius: "6px", fontSize: "14px", color: "#333", lineHeight: 1.5 }}>
                {buyMsg}
              </div>
            )}
          </div>
        )}

        {/* ── TRANSFER section ── */}
        {section === "transfer" && (
          <div style={{ marginTop: "20px" }}>
            {!isLoggedIn ? (
              <div style={{ padding: "16px", background: "#fff3e0", borderRadius: "8px", color: "#e65100", fontSize: "14px" }}>
                {t.loginRequired}
              </div>
            ) : (
              <>
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ fontSize: "14px", color: "#555", marginBottom: "4px" }}>{t.yourId}</div>
                  <div style={{ fontSize: "16px", fontWeight: 600, color: "#222" }}>{accountId}</div>
                </div>
                <div style={{ marginBottom: "14px" }}>
                  <label style={{ fontSize: "14px", color: "#333", display: "block", marginBottom: "6px" }}>{t.recipientLabel}</label>
                  <input
                    type="text"
                    value={recipientId}
                    onChange={(e) => setRecipientId(e.target.value)}
                    placeholder="00000000"
                    style={{ width: "100%", padding: "10px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "15px", boxSizing: "border-box" }}
                  />
                </div>
                <div style={{ marginBottom: "14px" }}>
                  <label style={{ fontSize: "14px", color: "#333", display: "block", marginBottom: "6px" }}>{t.amountLabel}</label>
                  <input
                    type="number"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    placeholder=""
                    style={{ width: "100%", padding: "10px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "15px", boxSizing: "border-box" }}
                  />
                </div>
                <div style={{ marginBottom: "20px" }}>
                  <div style={{ fontSize: "14px", color: "#333", marginBottom: "8px" }}>{t.commissionLabel}</div>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px", cursor: "pointer", fontSize: "15px" }}>
                    <input type="radio" name="commPayer" value="sender" checked={commissionPayer === "sender"} onChange={() => setCommissionPayer("sender")} style={{ accentColor: blue }} />
                    {t.me}
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "15px" }}>
                    <input type="radio" name="commPayer" value="recipient" checked={commissionPayer === "recipient"} onChange={() => setCommissionPayer("recipient")} style={{ accentColor: blue }} />
                    {t.recipient}
                  </label>
                </div>
                <button
                  onClick={handleTransfer}
                  disabled={transferLoading}
                  style={{ background: "#34a853", color: "white", border: "none", borderRadius: "6px", padding: "12px 24px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}
                >
                  {transferLoading ? "..." : t.sendBtn}
                </button>
                {transferMsg && (
                  <div style={{ marginTop: "12px", padding: "12px 16px", background: transferMsg.startsWith("✓") ? "#e8f5e9" : "#fce8e6", borderRadius: "6px", fontSize: "14px", color: transferMsg.startsWith("✓") ? "#1b5e20" : "#c62828", lineHeight: 1.5 }}>
                    {transferMsg}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ── HISTORY section ── */}
        {section === "history" && (
          <div style={{ marginTop: "20px" }}>
            {/* Filters row */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", border: "1.5px solid #ccc", borderRadius: "6px", padding: "6px 10px", background: "white", fontSize: "13px" }}>
                <span style={{ color: "#555" }}>{t.dateLabel}</span>
                <input type="date" value={histFrom} onChange={(e) => setHistFrom(e.target.value)} style={{ border: "none", outline: "none", fontSize: "13px", padding: "0" }} />
                <span>-</span>
                <input type="date" value={histTo} onChange={(e) => setHistTo(e.target.value)} style={{ border: "none", outline: "none", fontSize: "13px", padding: "0" }} />
              </div>
              <button onClick={fetchHistory} style={{ padding: "6px 12px", background: blue, color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                ▶
              </button>
              <select
                value={histType}
                onChange={(e) => setHistType(e.target.value)}
                style={{ padding: "7px 10px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "13px", background: "white" }}
              >
                <option value="all">{t.typeLabel} {t.all}</option>
                <option value="buy">{t.purchase}</option>
                <option value="transfer">{t.transfer}</option>
              </select>
            </div>

            <div style={{ borderBottom: "1px solid #e0e0e0", marginBottom: "12px", paddingBottom: "6px", fontSize: "13px", color: "#888", display: "flex", gap: "16px" }}>
              <span style={{ flex: 2 }}>{t.descLabel}</span>
              <span style={{ flex: 1, textAlign: "right" }}>🪙</span>
            </div>

            {histLoading && <div style={{ color: "#888", fontSize: "14px" }}>Yükleniyor...</div>}
            {!histLoading && transactions.length === 0 && (
              <div style={{ fontSize: "14px", color: "#555" }}>{t.noOpsEmpty}</div>
            )}
            {!histLoading && transactions.length > 0 && (
              <>
                <div style={{ fontSize: "13px", color: "#555", marginBottom: "8px" }}>{t.noOps}</div>
                {transactions.map((tx) => {
                  const dateStr = formatDate(new Date(tx.createdAt));
                  const typeLabel =
                    tx.type === "buy_pending" ? t.typeBuy :
                    tx.type === "transfer_sent" ? t.typeSent :
                    t.typeReceived;
                  const amtColor = tx.type === "transfer_received" ? "#1b5e20" : "#c62828";
                  const amtPrefix = tx.type === "transfer_received" ? "+" : "-";
                  return (
                    <div key={tx.id} style={{ display: "flex", gap: "16px", padding: "10px 0", borderBottom: "1px solid #f0f0f0", fontSize: "14px" }}>
                      <div style={{ flex: 2 }}>
                        <div style={{ fontWeight: 500, color: "#333" }}>{typeLabel}</div>
                        {tx.description && <div style={{ color: "#888", fontSize: "12px", marginTop: "2px" }}>{tx.description}</div>}
                        <div style={{ color: "#aaa", fontSize: "12px", marginTop: "2px" }}>{dateStr}</div>
                      </div>
                      <div style={{ flex: 1, textAlign: "right", fontWeight: 600, color: amtColor }}>
                        {amtPrefix}{tx.amount} 🪙
                        {tx.commission > 0 && <div style={{ fontSize: "11px", color: "#888", fontWeight: 400 }}>kom: {tx.commission}</div>}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}

        {/* Info box — only on main view */}
        {section === null && (
          <div style={{ marginTop: "16px", background: "#e8f4fc", borderRadius: "8px", padding: "18px 20px", fontSize: "15px", color: "#333", lineHeight: 1.6 }}>
            {t.infoBox}
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ flexShrink: 0, borderTop: "1px solid #ddd", background: "white", padding: "12px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "13px", color: "#888" }}>
        <span>{t.footer}</span>
        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <span>🌐</span>
          <button
            onClick={() => setLang("tr")}
            style={{ background: lang === "tr" ? blue : "transparent", color: lang === "tr" ? "white" : "#444", border: `1px solid ${lang === "tr" ? blue : "#ccc"}`, borderRadius: "4px 0 0 4px", padding: "4px 10px", cursor: "pointer", fontSize: "13px" }}
          >
            Türkçe
          </button>
          <button
            onClick={() => setLang("en")}
            style={{ background: lang === "en" ? blue : "transparent", color: lang === "en" ? "white" : "#444", border: `1px solid ${lang === "en" ? blue : "#ccc"}`, borderRadius: "0 4px 4px 0", padding: "4px 10px", cursor: "pointer", fontSize: "13px", borderLeft: "none" }}
          >
            English
          </button>
        </div>
      </div>
    </div>
  );
}
