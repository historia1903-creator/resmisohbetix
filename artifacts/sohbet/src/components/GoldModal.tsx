import { useState, useEffect, useCallback, useRef } from "react";
import coinPackImg from "@assets/file_00000000f7447246b9d2e92a71498a19_1779745688024.png";

interface CardPackage {
  id: string;
  coins: number;
  priceTRY: number;
  label: string;
  popular?: boolean;
}
interface CardPackageWithLink extends CardPackage {
  buyUrl: string;
}
const CARD_PACKAGES: readonly CardPackageWithLink[] = [
  { id: "starter",  coins: 80,   priceTRY: 79.99,   label: "Başlangıç", buyUrl: "https://www.shopier.com/sohbetix/47546768" },
  { id: "standard", coins: 250,  priceTRY: 249.99,  label: "Standart", popular: true, buyUrl: "https://www.shopier.com/sohbetix/47547006" },
  { id: "premium",  coins: 2500, priceTRY: 2499.99, label: "Premium",  buyUrl: "https://www.shopier.com/sohbetix/47547023" },
];

interface GoldModalProps {
  onClose: () => void;
}

type Section = null | "buy" | "transfer" | "history";
type Lang = "tr" | "en";
type CommissionPayer = "sender" | "recipient";
type BuyStep = "select" | "loading" | "form" | "done";
type HistTab = "txns" | "requests";

interface Transaction {
  id: number;
  type: string;
  amount: number;
  commission: number;
  description: string | null;
  counterpartAccountId: string | null;
  createdAt: string;
}

interface GoldRequest {
  id: number;
  goldAmount: number;
  tryAmount: number;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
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
    footer: "© 2026 Sohbetix",
    paymentMethod: "Ödeme yöntemi seçin",
    havaleEft: "Havale/EFT",
    other: "Diğer",
    coinsFor: "altın için",
    try: "TRY",
    pay: "Öde",
    yourId: "Hesabınızın ID:",
    recipientLabel: "Alıcının hesap numarası:",
    amountLabel: "Altın sayısı:",
    commissionLabel: "Kim komisyon (3%) öder:",
    me: "Ben",
    recipient: "Alıcı",
    sendBtn: "Gönder altın",
    loginRequired: "Bu özellik için Google ile giriş yapmanız gerekiyor.",
    dateLabel: "Tarih:",
    descLabel: "Tanım",
    typeLabel: "Tip:",
    all: "Tüm",
    purchase: "Satın alma",
    transfer: "Transfer",
    noOps: "İşlem bulundu.",
    noOpsEmpty: "İşlem bulunamadı.",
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
    footer: "© 2026 Sohbetix",
    paymentMethod: "Select payment method",
    havaleEft: "Bank Transfer",
    other: "Other",
    coinsFor: "gold for",
    try: "TRY",
    pay: "Pay",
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
function isoDate(d: Date) { return d.toISOString().split("T")[0]!; }

const blue = "#1a73e8";
const GOLD_PRICE_PER_UNIT = 1;
const BANK_NAME = "Garanti BBVA";
const BANK_FULLNAME = "Salih Can Özcan";
const BANK_IBAN = "TR09 0006 2000 0050 0006 8917 05";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}
      style={{ background: copied ? "#e8f5e9" : "#f0f4ff", border: `1px solid ${copied ? "#66bb6a" : "#c5d0e8"}`, borderRadius: "4px", padding: "2px 8px", cursor: "pointer", fontSize: "11px", color: copied ? "#2e7d32" : blue, fontWeight: 600, flexShrink: 0 }}
    >
      {copied ? "✓ Kopyalandı" : "Kopyala"}
    </button>
  );
}

function SpinnerIcon({ color = "white" }: { color?: string }) {
  return (
    <span style={{ display: "inline-block", width: "18px", height: "18px", border: `2.5px solid ${color === "white" ? "rgba(255,255,255,0.35)" : "#ccc"}`, borderTopColor: color, borderRadius: "50%", animation: "goldSpin 0.7s linear infinite", verticalAlign: "middle" }} />
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; color: string; label: string }> = {
    pending: { bg: "#fff3e0", color: "#e65100", label: "⏳ Beklemede" },
    approved: { bg: "#e8f5e9", color: "#2e7d32", label: "✅ Onaylandı" },
    rejected: { bg: "#fce8e6", color: "#c62828", label: "❌ Reddedildi" },
  };
  const s = map[status] ?? { bg: "#eee", color: "#555", label: status };
  return <span style={{ background: s.bg, color: s.color, borderRadius: "10px", padding: "2px 10px", fontSize: "12px", fontWeight: 600 }}>{s.label}</span>;
}

export default function GoldModal({ onClose }: GoldModalProps) {
  const [lang] = useState<Lang>("tr");
  const [section, setSection] = useState<Section>(null);
  const [coins, setCoins] = useState<number>(0);
  const [accountId, setAccountId] = useState<string>("");
  const [myUsername, setMyUsername] = useState<string>("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Buy state
  const [buyGoldAmount, setBuyGoldAmount] = useState<number>(200);
  const [paymentMethod, setPaymentMethod] = useState<"havale" | "card" | "other">("havale");
  const [cardMsg, setCardMsg] = useState<string>("");
  const [buyStep, setBuyStep] = useState<BuyStep>("select");
  const [buyMsg, setBuyMsg] = useState("");
  const [buyLoading, setBuyLoading] = useState(false);
  const loadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Havale form
  const [formAdSoyad, setFormAdSoyad] = useState("");
  const [formKullanici, setFormKullanici] = useState("");
  const [formEposta, setFormEposta] = useState("");
  const [formDekontName, setFormDekontName] = useState("");
  const [formDekontFile, setFormDekontFile] = useState<File | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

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
  const [histTab, setHistTab] = useState<HistTab>("requests");
  const [myRequests, setMyRequests] = useState<GoldRequest[]>([]);
  const [reqLoading, setReqLoading] = useState(false);

  const t = T[lang];
  const BASE = import.meta.env.BASE_URL ?? "/";
  const tryPrice = buyGoldAmount * GOLD_PRICE_PER_UNIT;

  const fetchBalance = useCallback(async (forceRefresh = false) => {
    try {
      setRefreshing(forceRefresh);
      const url = forceRefresh ? `${BASE}api/gold/refresh` : `${BASE}api/gold/balance`;
      const resp = await fetch(url, { method: forceRefresh ? "POST" : "GET", credentials: "include", headers: { "Content-Type": "application/json" } });
      if (resp.ok) {
        const data = (await resp.json()) as { coins: number; accountId: string; username?: string };
        setCoins(data.coins ?? 0);
        setAccountId(data.accountId ?? "");
        if (data.username) { setMyUsername(data.username); setFormKullanici(data.username); }
        setIsLoggedIn(true);
      } else { setIsLoggedIn(false); }
    } catch { setIsLoggedIn(false); }
    finally { setRefreshing(false); }
  }, [BASE]);

  useEffect(() => { fetchBalance(false); }, [fetchBalance]);
  useEffect(() => { return () => { if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current); }; }, []);

  const fetchHistory = useCallback(async () => {
    if (!isLoggedIn) return;
    setHistLoading(true);
    try {
      const params = new URLSearchParams({ from: histFrom, to: histTo, type: histType });
      const resp = await fetch(`${BASE}api/gold/history?${params}`, { credentials: "include" });
      if (resp.ok) { const d = (await resp.json()) as { transactions: Transaction[] }; setTransactions(d.transactions ?? []); }
    } catch { setTransactions([]); }
    finally { setHistLoading(false); }
  }, [BASE, isLoggedIn, histFrom, histTo, histType]);

  const fetchMyRequests = useCallback(async () => {
    if (!isLoggedIn) return;
    setReqLoading(true);
    try {
      const resp = await fetch(`${BASE}api/gold/my-requests`, { credentials: "include" });
      if (resp.ok) { const d = (await resp.json()) as { requests: GoldRequest[] }; setMyRequests(d.requests ?? []); }
    } catch { setMyRequests([]); }
    finally { setReqLoading(false); }
  }, [BASE, isLoggedIn]);

  useEffect(() => {
    if (section === "history") {
      if (histTab === "txns") fetchHistory();
      else fetchMyRequests();
    }
  }, [section, histTab, fetchHistory, fetchMyRequests]);

  function handlePayClick() {
    if (paymentMethod === "havale") {
      setBuyStep("loading");
      loadingTimerRef.current = setTimeout(() => setBuyStep("form"), 3500);
    } else {
      setBuyMsg(""); setBuyLoading(true);
      fetch(`${BASE}api/gold/buy`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount: buyGoldAmount }) })
        .then((r) => r.json()).then((d: { message?: string; error?: string }) => setBuyMsg(d.message ?? d.error ?? ""))
        .catch(() => setBuyMsg("Bir hata oluştu.")).finally(() => setBuyLoading(false));
    }
  }

  async function handleFormSubmit() {
    setFormError("");
    if (!formAdSoyad.trim()) { setFormError("Ad Soyad zorunludur."); return; }
    if (!formKullanici.trim()) { setFormError("Kullanıcı adı zorunludur."); return; }
    if (!formEposta.trim()) { setFormError("E-posta zorunludur."); return; }
    setFormSubmitting(true);
    try {
      let dekontUrl: string | null = null;
      if (formDekontFile) {
        const fd = new FormData();
        fd.append("image", formDekontFile);
        const upRes = await fetch(`${BASE}api/upload`, { method: "POST", credentials: "include", body: fd });
        if (upRes.ok) { const ud = (await upRes.json()) as { url?: string }; dekontUrl = ud.url ?? null; }
      }
      const res = await fetch(`${BASE}api/gold/havale-request`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: formAdSoyad.trim(), email: formEposta.trim(), goldAmount: buyGoldAmount, tryAmount: tryPrice, iban: BANK_IBAN, dekontUrl }),
      });
      if (res.ok) {
        setBuyStep("done");
      } else {
        const err = (await res.json()) as { error?: string };
        setFormError(err.error ?? "Bir hata oluştu.");
      }
    } catch { setFormError("Bağlantı hatası."); }
    finally { setFormSubmitting(false); }
  }

  async function handleTransfer() {
    setTransferMsg("");
    if (!recipientId.trim()) { setTransferMsg("Alıcı hesap numarası gerekli."); return; }
    if (!transferAmount || Number(transferAmount) < 1) { setTransferMsg("Geçersiz altın miktarı."); return; }
    setTransferLoading(true);
    try {
      const resp = await fetch(`${BASE}api/gold/transfer`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recipientAccountId: recipientId.trim(), amount: Number(transferAmount), commissionPayer }) });
      const data = (await resp.json()) as { ok?: boolean; error?: string; sent?: number; commission?: number };
      if (data.ok) { setTransferMsg(`✓ ${data.sent} altın gönderildi. Komisyon: ${data.commission} altın`); fetchBalance(false); setRecipientId(""); setTransferAmount(""); }
      else { setTransferMsg(data.error ?? "Bir hata oluştu."); }
    } catch { setTransferMsg("Bir hata oluştu."); }
    finally { setTransferLoading(false); }
  }

  function menuItemStyle(sec: Section): React.CSSProperties {
    const active = section === sec;
    return { display: "flex", alignItems: "center", gap: "14px", marginBottom: "0", padding: "12px 14px", cursor: "pointer", borderRadius: "6px", background: active ? blue : "transparent", color: active ? "white" : blue, fontSize: "16px", fontWeight: 400, width: "100%", border: "none", textAlign: "left" };
  }
  function svgColor(sec: Section) { return section === sec ? "white" : blue; }

  const refreshIcon = (c: string) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>;
  const plusIcon = (c: string) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>;
  const arrowIcon = (c: string) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>;
  const calIcon = (c: string) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>;
  const thumbIcon = (c: string) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>;

  const inp: React.CSSProperties = { width: "100%", padding: "10px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "15px", boxSizing: "border-box", outline: "none", fontFamily: "inherit" };
  const lbl: React.CSSProperties = { fontSize: "13px", color: "#555", display: "block", marginBottom: "5px", fontWeight: 500 };

  return (
    <>
      <style>{`@keyframes goldSpin { to { transform: rotate(360deg); } }`}</style>
      <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "#f7f7f7", display: "flex", flexDirection: "column", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ background: blue, height: "4px", flexShrink: 0 }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "white", borderBottom: "1px solid #e0e0e0", flexShrink: 0 }}>
          <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>{t.title}</span>
          <button onClick={onClose} style={{ background: "none", border: "1px solid #ccc", borderRadius: "5px", padding: "5px 10px", cursor: "pointer", display: "flex", flexDirection: "column", gap: "4px" }}>
            {[0,1,2].map(i => <span key={i} style={{ display: "block", width: "18px", height: "2px", background: "#555", borderRadius: "2px" }} />)}
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px", maxWidth: "560px", width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "20px" }}>
            <span style={{ fontSize: "24px" }}>🪙</span>
            <span style={{ fontWeight: 700, fontSize: "22px", color: "#e67e00" }}>{coins}</span>
          </div>

          <button style={menuItemStyle(null)} onClick={() => { setSection(null); fetchBalance(true); }}>
            <span style={{ flexShrink: 0 }}>{refreshIcon(svgColor(null))}</span>
            <span>{refreshing ? "..." : t.refresh}</span>
          </button>
          <button style={menuItemStyle("buy")} onClick={() => { setBuyMsg(""); setBuyStep("select"); setSection("buy"); }}>
            <span style={{ flexShrink: 0 }}>{plusIcon(svgColor("buy"))}</span>
            <span>{t.buySec}</span>
          </button>
          <button style={menuItemStyle("transfer")} onClick={() => { setTransferMsg(""); setSection("transfer"); }}>
            <span style={{ flexShrink: 0 }}>{arrowIcon(svgColor("transfer"))}</span>
            <span>{t.transferSec}</span>
          </button>
          <button style={menuItemStyle("history")} onClick={() => setSection("history")}>
            <span style={{ flexShrink: 0 }}>{calIcon(svgColor("history"))}</span>
            <span>{t.historySec}</span>
          </button>
          <button style={{ ...menuItemStyle(null), marginTop: "8px", background: "#f5f5f5", color: blue }} onClick={() => setSection(null)}>
            <span style={{ flexShrink: 0 }}>{thumbIcon(blue)}</span>
            <span>{t.referral}</span>
          </button>

          {/* ── BUY ── */}
          {section === "buy" && (
            <div style={{ marginTop: "20px" }}>
              {buyStep === "select" && (
                <>
                  <div style={{ fontSize: "17px", fontWeight: 600, color: "#222", marginBottom: "18px" }}>{t.paymentMethod}</div>
                  <div style={{ display: "flex", gap: "10px", marginBottom: "20px", flexWrap: "wrap" }}>
                    {(["havale", "card", "other"] as const).map((m) => {
                      const active = paymentMethod === m;
                      const icon = m === "havale" ? "🏦" : m === "card" ? "💳" : "•••";
                      const label = m === "havale" ? t.havaleEft : m === "card" ? "Kredi Kartı" : t.other;
                      return (
                        <button
                          key={m}
                          onClick={() => { setPaymentMethod(m); setCardMsg(""); }}
                          style={{
                            display: "flex", alignItems: "center", gap: "8px",
                            padding: "10px 16px", borderRadius: "8px", cursor: "pointer",
                            border: active ? `2px solid ${blue}` : "1.5px solid #ccc",
                            background: active ? "#e8f0fe" : "white",
                            color: active ? blue : "#555",
                            fontWeight: active ? 600 : 500, fontSize: "14px",
                          }}
                        >
                          <span style={{ fontSize: "16px" }}>{icon}</span>
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* ── KREDİ KARTI: 3 paket ── */}
                  {paymentMethod === "card" ? (
                    <div>
                      <div style={{ fontSize: "16px", fontWeight: 700, color: "#222", marginBottom: "6px" }}>
                        💳 Coin Paketleri
                      </div>
                      <div style={{ fontSize: "13px", color: "#666", marginBottom: "18px" }}>
                        1 Coin = 1 TL · Size uygun paketi seçin
                      </div>
                      <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                        gap: "14px",
                      }}>
                        {CARD_PACKAGES.map((pkg) => (
                          <div key={pkg.id} style={{
                            position: "relative",
                            border: "2px solid " + (pkg.popular ? "#f9a825" : "#e0e0e0"),
                            borderRadius: "14px",
                            padding: "16px 14px 14px",
                            background: pkg.popular
                              ? "linear-gradient(180deg, #fffde7, #fff)"
                              : "white",
                            display: "flex", flexDirection: "column", alignItems: "center",
                            boxShadow: pkg.popular
                              ? "0 6px 18px rgba(249,168,37,0.25)"
                              : "0 2px 8px rgba(0,0,0,0.06)",
                          }}>
                            {pkg.popular && (
                              <div style={{
                                position: "absolute", top: "-10px", right: "12px",
                                background: "#f9a825", color: "white",
                                fontSize: "10px", fontWeight: 800,
                                padding: "3px 10px", borderRadius: "10px",
                                letterSpacing: "0.5px",
                              }}>
                                EN POPÜLER
                              </div>
                            )}
                            <img
                              src={coinPackImg}
                              alt={pkg.label}
                              style={{
                                width: "100%", maxWidth: "150px", height: "auto",
                                objectFit: "contain", marginBottom: "10px",
                              }}
                            />
                            <div style={{ fontSize: "13px", color: "#888", fontWeight: 600, marginBottom: "2px" }}>
                              {pkg.label}
                            </div>
                            <div style={{ fontSize: "22px", fontWeight: 800, color: "#e67e00", marginBottom: "2px" }}>
                              🪙 {pkg.coins}
                            </div>
                            <div style={{ fontSize: "13px", color: "#444", marginBottom: "12px" }}>
                              {pkg.priceTRY.toFixed(2)} TL
                            </div>
                            <a
                              href={pkg.buyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "block", width: "100%", boxSizing: "border-box",
                                background: "linear-gradient(135deg, #34a853, #1e8e3e)",
                                color: "white", textDecoration: "none",
                                padding: "10px", borderRadius: "8px",
                                cursor: "pointer", fontSize: "14px", fontWeight: 700,
                                textAlign: "center",
                                boxShadow: "0 3px 8px rgba(52,168,83,0.3)",
                              }}
                            >
                              💳 Satın Al
                            </a>
                          </div>
                        ))}
                      </div>
                      {cardMsg && (
                        <div style={{
                          marginTop: "16px", padding: "12px 16px",
                          background: "#fff3e0", border: "1.5px solid #ffb74d",
                          borderRadius: "8px", fontSize: "13px", color: "#5d4037",
                          lineHeight: 1.5, whiteSpace: "pre-line",
                        }}>
                          {cardMsg}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                        <div>
                          <label style={{ ...lbl, marginBottom: "4px" }}>Altın Miktarı</label>
                          <input type="number" min={1} value={buyGoldAmount} onChange={(e) => setBuyGoldAmount(Math.max(1, Math.floor(Number(e.target.value) || 1)))} style={{ width: "100px", padding: "10px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "16px", outline: "none" }} />
                        </div>
                        <div style={{ paddingTop: "18px", fontSize: "20px", color: "#aaa" }}>=</div>
                        <div style={{ paddingTop: "18px" }}>
                          <span style={{ fontSize: "17px", fontWeight: 700, color: "#e67e00" }}>{tryPrice} TRY</span>
                        </div>
                      </div>
                      <button onClick={handlePayClick} disabled={buyLoading} style={{ background: "#34a853", color: "white", border: "none", borderRadius: "6px", padding: "12px 36px", fontSize: "16px", fontWeight: 600, cursor: "pointer" }}>
                        {buyLoading ? "..." : t.pay}
                      </button>
                      {buyMsg && <div style={{ marginTop: "14px", padding: "12px 16px", background: "#e8f4fc", borderRadius: "6px", fontSize: "14px", color: "#333", lineHeight: 1.5 }}>{buyMsg}</div>}
                    </>
                  )}
                </>
              )}

              {buyStep === "loading" && (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 0", gap: "20px" }}>
                  <div style={{ width: "56px", height: "56px", border: "5px solid #e0e0e0", borderTopColor: blue, borderRadius: "50%", animation: "goldSpin 0.8s linear infinite" }} />
                  <p style={{ fontSize: "16px", color: "#555", fontWeight: 500, margin: 0 }}>Ödeme sayfası hazırlanıyor...</p>
                </div>
              )}

              {buyStep === "form" && (
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "18px" }}>
                    <button onClick={() => setBuyStep("select")} style={{ background: "none", border: "none", cursor: "pointer", color: blue, fontSize: "14px", padding: 0 }}>← Geri</button>
                    <span style={{ fontWeight: 700, fontSize: "17px", color: "#222" }}>Havale / EFT ile Ödeme</span>
                  </div>

                  <div style={{ background: "#fffde7", border: "1.5px solid #f9a825", borderRadius: "10px", padding: "14px 16px", marginBottom: "22px" }}>
                    <p style={{ margin: "0 0 8px", fontWeight: 700, fontSize: "14px", color: "#444" }}>💳 Banka Bilgileri</p>
                    {[{ label: "Banka", val: BANK_NAME, copy: false }, { label: "Ad Soyad", val: BANK_FULLNAME, copy: true }].map(({ label, val, copy }) => (
                      <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                        <span style={{ fontSize: "13px", color: "#555" }}>{label}</span>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <span style={{ fontSize: "13px", fontWeight: 600, color: "#222" }}>{val}</span>
                          {copy && <CopyButton text={val} />}
                        </div>
                      </div>
                    ))}
                    <div style={{ borderTop: "1px solid #f0cc5a", paddingTop: "8px", marginTop: "2px" }}>
                      <div style={{ fontSize: "12px", color: "#777", marginBottom: "3px" }}>IBAN</div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span style={{ fontFamily: "monospace", fontSize: "14px", fontWeight: 700, color: "#1a1a1a", letterSpacing: "1px" }}>{BANK_IBAN}</span>
                        <CopyButton text={BANK_IBAN.replace(/\s/g, "")} />
                      </div>
                    </div>
                    <div style={{ marginTop: "10px", background: "#fff9c4", borderRadius: "6px", padding: "8px 10px", fontSize: "12px", color: "#795548" }}>
                      Açıklama kısmına <strong>kullanıcı adınızı</strong> yazınız. Tutar: <strong>{tryPrice} TRY</strong>
                    </div>
                  </div>

                  <div style={{ marginBottom: "14px" }}>
                    <label style={lbl}>Ad Soyad *</label>
                    <input style={inp} placeholder="Adınız Soyadınız" value={formAdSoyad} onChange={(e) => setFormAdSoyad(e.target.value)} />
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={lbl}>Kullanıcı Adı *</label>
                    <input style={inp} placeholder="Sohbetix kullanıcı adınız" value={formKullanici} onChange={(e) => setFormKullanici(e.target.value)} />
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={lbl}>E-Posta *</label>
                    <input style={inp} type="email" placeholder="ornek@mail.com" value={formEposta} onChange={(e) => setFormEposta(e.target.value)} />
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={lbl}>Altın Miktarı</label>
                    <input style={{ ...inp, background: "#f5f5f5", color: "#888" }} readOnly value={`${buyGoldAmount} Altın — ${tryPrice} TRY`} />
                  </div>
                  <div style={{ marginBottom: "20px" }}>
                    <label style={lbl}>Dekont (Makbuz)</label>
                    <input type="file" accept="image/*" ref={fileInputRef} style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0] ?? null; setFormDekontFile(f); setFormDekontName(f?.name ?? ""); }} />
                    <div onClick={() => fileInputRef.current?.click()} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", border: "1.5px dashed #a0b4e0", borderRadius: "8px", cursor: "pointer", background: formDekontFile ? "#e8f5e9" : "#f5f8ff", fontSize: "14px", color: formDekontFile ? "#2e7d32" : "#5577aa" }}>
                      <span style={{ fontSize: "22px" }}>{formDekontFile ? "✅" : "📎"}</span>
                      <span>{formDekontName || "Galeriden dekont seç"}</span>
                    </div>
                  </div>
                  {formError && <div style={{ marginBottom: "12px", padding: "10px 14px", background: "#fce8e6", borderRadius: "6px", fontSize: "13px", color: "#c62828" }}>{formError}</div>}
                  <button onClick={handleFormSubmit} disabled={formSubmitting} style={{ width: "100%", background: formSubmitting ? "#78b08a" : "#34a853", color: "white", border: "none", borderRadius: "8px", padding: "14px 0", fontSize: "16px", fontWeight: 700, cursor: formSubmitting ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
                    {formSubmitting ? <><SpinnerIcon /> Gönderiliyor...</> : "Talep Gönder"}
                  </button>
                </div>
              )}

              {buyStep === "done" && (
                <div style={{ marginTop: "10px", padding: "22px 20px", background: "#e8f5e9", border: "2px solid #66bb6a", borderRadius: "12px", textAlign: "center" }}>
                  <div style={{ fontSize: "40px", marginBottom: "10px" }}>✅</div>
                  <p style={{ fontSize: "15px", fontWeight: 700, color: "#1b5e20", margin: "0 0 8px", lineHeight: 1.5 }}>Bilgileriniz alınmıştır!</p>
                  <p style={{ fontSize: "14px", color: "#2e7d32", margin: "0 0 14px", lineHeight: 1.6 }}>
                    1 ile 7 saat içinde onaylanacak veya açıklama yazılıp reddedilecektir!<br />
                    <strong>Bilgilerinizi doğru girmenizi önemsiyoruz ✅</strong>
                  </p>
                  <button onClick={() => setBuyStep("select")} style={{ background: "#34a853", color: "white", border: "none", borderRadius: "6px", padding: "10px 24px", fontSize: "14px", fontWeight: 600, cursor: "pointer" }}>Tamam</button>
                </div>
              )}
            </div>
          )}

          {/* ── TRANSFER ── */}
          {section === "transfer" && (
            <div style={{ marginTop: "20px" }}>
              {!isLoggedIn ? (
                <div style={{ padding: "16px", background: "#fff3e0", borderRadius: "8px", color: "#e65100", fontSize: "14px" }}>{t.loginRequired}</div>
              ) : (
                <>
                  <div style={{ marginBottom: "16px" }}>
                    <div style={{ fontSize: "14px", color: "#555", marginBottom: "4px" }}>{t.yourId}</div>
                    <div style={{ fontSize: "16px", fontWeight: 600, color: "#222" }}>{accountId}</div>
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={lbl}>{t.recipientLabel}</label>
                    <input type="text" value={recipientId} onChange={(e) => setRecipientId(e.target.value)} placeholder="00000000" style={inp} />
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={lbl}>{t.amountLabel}</label>
                    <input type="number" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} style={inp} />
                  </div>
                  <div style={{ marginBottom: "20px" }}>
                    <div style={{ fontSize: "14px", color: "#333", marginBottom: "8px" }}>{t.commissionLabel}</div>
                    {(["sender", "recipient"] as CommissionPayer[]).map((v) => (
                      <label key={v} style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px", cursor: "pointer", fontSize: "15px" }}>
                        <input type="radio" name="commPayer" value={v} checked={commissionPayer === v} onChange={() => setCommissionPayer(v)} style={{ accentColor: blue }} />
                        {v === "sender" ? t.me : t.recipient}
                      </label>
                    ))}
                  </div>
                  <button onClick={handleTransfer} disabled={transferLoading} style={{ background: "#34a853", color: "white", border: "none", borderRadius: "6px", padding: "12px 24px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}>
                    {transferLoading ? "..." : t.sendBtn}
                  </button>
                  {transferMsg && <div style={{ marginTop: "12px", padding: "12px 16px", background: transferMsg.startsWith("✓") ? "#e8f5e9" : "#fce8e6", borderRadius: "6px", fontSize: "14px", color: transferMsg.startsWith("✓") ? "#1b5e20" : "#c62828", lineHeight: 1.5 }}>{transferMsg}</div>}
                </>
              )}
            </div>
          )}

          {/* ── HISTORY ── */}
          {section === "history" && (
            <div style={{ marginTop: "20px" }}>
              {/* Tabs */}
              <div style={{ display: "flex", borderBottom: "2px solid #e0e0e0", marginBottom: "18px" }}>
                {([["requests", "💰 Taleplerim"], ["txns", "📋 İşlemler"]] as [HistTab, string][]).map(([tab, label]) => (
                  <button key={tab} onClick={() => setHistTab(tab)} style={{ padding: "8px 16px", background: "none", border: "none", cursor: "pointer", fontSize: "14px", fontWeight: histTab === tab ? 700 : 400, color: histTab === tab ? blue : "#666", borderBottom: histTab === tab ? `3px solid ${blue}` : "3px solid transparent", marginBottom: "-2px" }}>
                    {label}
                  </button>
                ))}
              </div>

              {histTab === "requests" && (
                <div>
                  <button onClick={fetchMyRequests} style={{ marginBottom: "14px", padding: "6px 14px", background: "#eee", border: "1px solid #ccc", borderRadius: "4px", fontSize: "13px", cursor: "pointer" }}>↻ Yenile</button>
                  {reqLoading && <div style={{ color: "#888", fontSize: "14px" }}>Yükleniyor...</div>}
                  {!reqLoading && myRequests.length === 0 && <div style={{ fontSize: "14px", color: "#555" }}>Henüz yatırım talebiniz yok.</div>}
                  {!reqLoading && myRequests.map((r) => (
                    <div key={r.id} style={{ padding: "14px", marginBottom: "10px", background: "white", borderRadius: "8px", border: "1px solid #e0e0e0", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                        <span style={{ fontWeight: 700, fontSize: "16px", color: "#e67e00" }}>🪙 {r.goldAmount} Altın</span>
                        <StatusBadge status={r.status} />
                      </div>
                      <div style={{ fontSize: "13px", color: "#666" }}>{r.tryAmount} TRY · {formatDate(new Date(r.createdAt))}</div>
                      {r.status === "rejected" && r.rejectionReason && (
                        <div style={{ marginTop: "8px", padding: "8px 10px", background: "#fce8e6", borderRadius: "6px", fontSize: "13px", color: "#c62828" }}>
                          <strong>Red Sebebi:</strong> {r.rejectionReason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {histTab === "txns" && (
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", border: "1.5px solid #ccc", borderRadius: "6px", padding: "6px 10px", background: "white", fontSize: "13px" }}>
                      <span style={{ color: "#555" }}>{t.dateLabel}</span>
                      <input type="date" value={histFrom} onChange={(e) => setHistFrom(e.target.value)} style={{ border: "none", outline: "none", fontSize: "13px" }} />
                      <span>-</span>
                      <input type="date" value={histTo} onChange={(e) => setHistTo(e.target.value)} style={{ border: "none", outline: "none", fontSize: "13px" }} />
                    </div>
                    <button onClick={fetchHistory} style={{ padding: "6px 12px", background: blue, color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>▶</button>
                    <select value={histType} onChange={(e) => setHistType(e.target.value)} style={{ padding: "7px 10px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "13px", background: "white" }}>
                      <option value="all">{t.typeLabel} {t.all}</option>
                      <option value="buy">{t.purchase}</option>
                      <option value="transfer">{t.transfer}</option>
                    </select>
                  </div>
                  {histLoading && <div style={{ color: "#888", fontSize: "14px" }}>Yükleniyor...</div>}
                  {!histLoading && transactions.length === 0 && <div style={{ fontSize: "14px", color: "#555" }}>{t.noOpsEmpty}</div>}
                  {!histLoading && transactions.length > 0 && transactions.map((tx) => {
                    const typeLabel = tx.type === "buy_pending" || tx.type === "buy_approved" ? t.typeBuy : tx.type === "transfer_sent" ? t.typeSent : t.typeReceived;
                    const isIncoming = tx.type === "transfer_received" || tx.type === "buy_approved";
                    return (
                      <div key={tx.id} style={{ display: "flex", gap: "16px", padding: "10px 0", borderBottom: "1px solid #f0f0f0", fontSize: "14px" }}>
                        <div style={{ flex: 2 }}>
                          <div style={{ fontWeight: 500, color: "#333" }}>{typeLabel}</div>
                          {tx.description && <div style={{ color: "#888", fontSize: "12px", marginTop: "2px" }}>{tx.description}</div>}
                          <div style={{ color: "#aaa", fontSize: "12px", marginTop: "2px" }}>{formatDate(new Date(tx.createdAt))}</div>
                        </div>
                        <div style={{ flex: 1, textAlign: "right", fontWeight: 600, color: isIncoming ? "#1b5e20" : "#c62828" }}>
                          {isIncoming ? "+" : "-"}{tx.amount}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ textAlign: "center", padding: "10px", fontSize: "12px", color: "#aaa", background: "white", borderTop: "1px solid #eee", flexShrink: 0 }}>{t.footer}</div>
      </div>
    </>
  );
}
