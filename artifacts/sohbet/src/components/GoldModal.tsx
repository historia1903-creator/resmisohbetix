import { useState, useEffect, useCallback, useRef } from "react";

interface GoldModalProps {
  onClose: () => void;
}

type Section = null | "buy" | "transfer" | "history";
type Lang = "tr" | "en";
type CommissionPayer = "sender" | "recipient";
type BuyStep = "select" | "loading" | "form" | "done";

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
    infoBox: "Burada, altın satın ücretli hizmetleri harcamalarının tarihine bakmak, hem de sistemden kazanılan altın getirmek için olabilir.",
    footer: "© 2026 Sohbetix",
    paymentMethod: "Ödeme yöntemi seçin",
    havaleEft: "Havale/EFT",
    other: "Diğer",
    coinsFor: "altın için",
    try: "TRY",
    pay: "Öde",
    buySuccess: (n: number) => `${n} altın için ödeme talebiniz alındı. Havale/EFT onaylandıktan sonra altınınız eklenecektir.`,
    yourId: "Hesabınızın ID:",
    recipientLabel: "Alıcının hesap numarası:",
    amountLabel: "Altın sayısı:",
    commissionLabel: "Kim komisyon (3%): öder",
    me: "Ben",
    recipient: "Alici",
    sendBtn: "Gönder altın",
    loginRequired: "Bu özellik için Google ile giriş yapmanız gerekiyor.",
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
    infoBox: "Here you can buy gold, view your spending history on paid services, and earn gold from the system.",
    footer: "© 2026 Sohbetix",
    paymentMethod: "Select payment method",
    havaleEft: "Bank Transfer",
    other: "Other",
    coinsFor: "gold for",
    try: "TRY",
    pay: "Pay",
    buySuccess: (n: number) => `Your request for ${n} gold has been received. Gold will be added after bank transfer confirmation.`,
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

const blue = "#1a73e8";
const GOLD_PRICE_PER_UNIT = 1; // 1 altın = 1 TRY

const BANK_NAME = "Garanti BBVA";
const BANK_FULLNAME = "Lih Can Özcan";
const BANK_IBAN = "TR09 0006 2000 0050 0006 8917 05";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      onClick={copy}
      title="Kopyala"
      style={{
        background: copied ? "#e8f5e9" : "#f0f4ff",
        border: `1px solid ${copied ? "#66bb6a" : "#c5d0e8"}`,
        borderRadius: "4px",
        padding: "2px 8px",
        cursor: "pointer",
        fontSize: "11px",
        color: copied ? "#2e7d32" : blue,
        fontWeight: 600,
        flexShrink: 0,
        transition: "all 0.15s",
      }}
    >
      {copied ? "✓ Kopyalandı" : "Kopyala"}
    </button>
  );
}

function SpinnerIcon() {
  return (
    <span style={{
      display: "inline-block",
      width: "18px", height: "18px",
      border: "2.5px solid rgba(255,255,255,0.35)",
      borderTopColor: "white",
      borderRadius: "50%",
      animation: "goldSpin 0.7s linear infinite",
      verticalAlign: "middle",
    }} />
  );
}

export default function GoldModal({ onClose }: GoldModalProps) {
  const [lang] = useState<Lang>("tr");
  const [section, setSection] = useState<Section>(null);
  const [coins, setCoins] = useState<number>(0);
  const [accountId, setAccountId] = useState<string>("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // ── Buy state ──
  const [buyGoldAmount, setBuyGoldAmount] = useState<number>(200);
  const [paymentMethod, setPaymentMethod] = useState<"havale" | "other">("havale");
  const [buyStep, setBuyStep] = useState<BuyStep>("select");
  const [buyMsg, setBuyMsg] = useState("");
  const [buyLoading, setBuyLoading] = useState(false);
  const loadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Havale/EFT form state
  const [formAdSoyad, setFormAdSoyad] = useState("");
  const [formKullanici, setFormKullanici] = useState("");
  const [formEposta, setFormEposta] = useState("");
  const [formDekontName, setFormDekontName] = useState("");
  const [formDekontFile, setFormDekontFile] = useState<File | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Transfer state ──
  const [recipientId, setRecipientId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [commissionPayer, setCommissionPayer] = useState<CommissionPayer>("sender");
  const [transferMsg, setTransferMsg] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);

  // ── History state ──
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
  const tryPrice = buyGoldAmount * GOLD_PRICE_PER_UNIT;

  const fetchBalance = useCallback(async (forceRefresh = false) => {
    try {
      setRefreshing(forceRefresh);
      const url = forceRefresh ? `${BASE}api/gold/refresh` : `${BASE}api/gold/balance`;
      const resp = await fetch(url, { method: forceRefresh ? "POST" : "GET", credentials: "include", headers: { "Content-Type": "application/json" } });
      if (resp.ok) {
        const data = (await resp.json()) as { coins: number; accountId: string };
        setCoins(data.coins ?? 0);
        setAccountId(data.accountId ?? "");
        setIsLoggedIn(true);
      } else { setIsLoggedIn(false); }
    } catch { setIsLoggedIn(false); }
    finally { setRefreshing(false); }
  }, [BASE]);

  useEffect(() => { fetchBalance(false); }, [fetchBalance]);

  useEffect(() => {
    return () => { if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current); };
  }, []);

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
    } catch { setTransactions([]); }
    finally { setHistLoading(false); }
  }, [BASE, isLoggedIn, histFrom, histTo, histType]);

  useEffect(() => { if (section === "history") fetchHistory(); }, [section, fetchHistory]);

  function handlePayClick() {
    if (paymentMethod === "havale") {
      setBuyStep("loading");
      loadingTimerRef.current = setTimeout(() => setBuyStep("form"), 3500);
    } else {
      // Other payment method — existing API flow
      setBuyMsg("");
      setBuyLoading(true);
      fetch(`${BASE}api/gold/buy`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: buyGoldAmount }),
      })
        .then((r) => r.json())
        .then((data: { message?: string; error?: string }) => setBuyMsg(data.message ?? data.error ?? ""))
        .catch(() => setBuyMsg("Bir hata oluştu."))
        .finally(() => setBuyLoading(false));
    }
  }

  function handleFormSubmit() {
    if (!formAdSoyad.trim() || !formKullanici.trim() || !formEposta.trim()) {
      alert("Lütfen tüm zorunlu alanları doldurunuz.");
      return;
    }
    setFormSubmitting(true);
    setTimeout(() => {
      setFormSubmitting(false);
      setBuyStep("done");
    }, 1200);
  }

  async function handleTransfer() {
    setTransferMsg("");
    if (!recipientId.trim()) { setTransferMsg("Alıcı hesap numarası gerekli."); return; }
    if (!transferAmount || Number(transferAmount) < 1) { setTransferMsg("Geçersiz altın miktarı."); return; }
    setTransferLoading(true);
    try {
      const resp = await fetch(`${BASE}api/gold/transfer`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientAccountId: recipientId.trim(), amount: Number(transferAmount), commissionPayer }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string; sent?: number; commission?: number };
      if (data.ok) {
        setTransferMsg(`✓ ${data.sent} altın gönderildi. Komisyon: ${data.commission} altın`);
        fetchBalance(false); setRecipientId(""); setTransferAmount("");
      } else { setTransferMsg(data.error ?? "Bir hata oluştu."); }
    } catch { setTransferMsg("Bir hata oluştu."); }
    finally { setTransferLoading(false); }
  }

  function menuItemStyle(sec: Section): React.CSSProperties {
    const active = section === sec;
    return {
      display: "flex", alignItems: "center", gap: "14px", marginBottom: "0",
      padding: "12px 14px", cursor: "pointer", borderRadius: "6px",
      background: active ? blue : "transparent",
      color: active ? "white" : blue,
      fontSize: "16px", fontWeight: 400, width: "100%", border: "none", textAlign: "left",
    };
  }
  function svgColor(sec: Section) { return section === sec ? "white" : blue; }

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

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "10px 12px", border: "1.5px solid #ccc",
    borderRadius: "6px", fontSize: "15px", boxSizing: "border-box",
    outline: "none", fontFamily: "inherit",
  };
  const labelStyle: React.CSSProperties = {
    fontSize: "13px", color: "#555", display: "block", marginBottom: "5px", fontWeight: 500,
  };

  return (
    <>
      <style>{`@keyframes goldSpin { to { transform: rotate(360deg); } }`}</style>
      <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "#f7f7f7", display: "flex", flexDirection: "column", fontFamily: "system-ui, sans-serif" }}>
        {/* Top accent bar */}
        <div style={{ background: blue, height: "4px", flexShrink: 0 }} />

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "white", borderBottom: "1px solid #e0e0e0", flexShrink: 0 }}>
          <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>{t.title}</span>
          <button onClick={onClose} style={{ background: "none", border: "1px solid #ccc", borderRadius: "5px", padding: "5px 10px", cursor: "pointer", display: "flex", flexDirection: "column", gap: "4px" }}>
            {[0,1,2].map(i => <span key={i} style={{ display: "block", width: "18px", height: "2px", background: "#555", borderRadius: "2px" }} />)}
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px 24px", maxWidth: "560px", width: "100%", margin: "0 auto", boxSizing: "border-box" }}>

          {/* Coin balance */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "20px" }}>
            <span style={{ fontSize: "24px" }}>🪙</span>
            <span style={{ fontWeight: 700, fontSize: "22px", color: "#e67e00" }}>{coins}</span>
          </div>

          {/* Menu */}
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

          {/* ── BUY section ── */}
          {section === "buy" && (
            <div style={{ marginTop: "20px" }}>

              {/* ── STEP: select ── */}
              {buyStep === "select" && (
                <>
                  <div style={{ fontSize: "17px", fontWeight: 600, color: "#222", marginBottom: "18px" }}>{t.paymentMethod}</div>

                  {/* Payment method buttons */}
                  <div style={{ display: "flex", gap: "16px", marginBottom: "20px" }}>
                    <button
                      onClick={() => setPaymentMethod("havale")}
                      style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 18px", borderRadius: "6px", cursor: "pointer", border: paymentMethod === "havale" ? `2px solid ${blue}` : "1.5px solid #ccc", background: paymentMethod === "havale" ? "#e8f0fe" : "white", color: blue, fontWeight: 500, fontSize: "15px" }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
                      </svg>
                      {t.havaleEft}
                    </button>
                    <button
                      onClick={() => setPaymentMethod("other")}
                      style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 18px", borderRadius: "6px", cursor: "pointer", border: paymentMethod === "other" ? `2px solid ${blue}` : "1.5px solid #ccc", background: paymentMethod === "other" ? "#e8f0fe" : "white", color: "#555", fontSize: "15px" }}
                    >
                      <span style={{ letterSpacing: "2px", fontSize: "12px" }}>•••</span>
                      {t.other}
                    </button>
                  </div>

                  {/* Gold amount + price */}
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                    <div>
                      <label style={{ ...labelStyle, marginBottom: "4px" }}>Altın Miktarı</label>
                      <input
                        type="number"
                        min={1}
                        value={buyGoldAmount}
                        onChange={(e) => setBuyGoldAmount(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                        style={{ width: "100px", padding: "10px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "16px", outline: "none" }}
                      />
                    </div>
                    <div style={{ paddingTop: "18px" }}>
                      <span style={{ fontSize: "22px", color: "#aaa" }}>=</span>
                    </div>
                    <div style={{ paddingTop: "18px" }}>
                      <span style={{ fontSize: "17px", fontWeight: 700, color: "#e67e00" }}>{tryPrice} TRY</span>
                    </div>
                  </div>

                  {/* Öde button */}
                  <button
                    onClick={handlePayClick}
                    disabled={buyLoading}
                    style={{ background: "#34a853", color: "white", border: "none", borderRadius: "6px", padding: "12px 36px", fontSize: "16px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }}
                  >
                    {buyLoading ? "..." : t.pay}
                  </button>
                  {buyMsg && (
                    <div style={{ marginTop: "14px", padding: "12px 16px", background: "#e8f4fc", borderRadius: "6px", fontSize: "14px", color: "#333", lineHeight: 1.5 }}>
                      {buyMsg}
                    </div>
                  )}
                </>
              )}

              {/* ── STEP: loading ── */}
              {buyStep === "loading" && (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "48px 0", gap: "20px" }}>
                  <div style={{
                    width: "56px", height: "56px",
                    border: "5px solid #e0e0e0",
                    borderTopColor: blue,
                    borderRadius: "50%",
                    animation: "goldSpin 0.8s linear infinite",
                  }} />
                  <p style={{ fontSize: "16px", color: "#555", fontWeight: 500, margin: 0 }}>Ödeme sayfası hazırlanıyor...</p>
                </div>
              )}

              {/* ── STEP: form (Havale/EFT) ── */}
              {buyStep === "form" && (
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
                    <button
                      onClick={() => { setBuyStep("select"); }}
                      style={{ background: "none", border: "none", cursor: "pointer", color: blue, fontSize: "14px", padding: 0, display: "flex", alignItems: "center", gap: "4px" }}
                    >
                      ← Geri
                    </button>
                    <span style={{ fontWeight: 700, fontSize: "17px", color: "#222" }}>Havale / EFT ile Ödeme</span>
                  </div>

                  {/* Bank info block */}
                  <div style={{ background: "#fffde7", border: "1.5px solid #f9a825", borderRadius: "10px", padding: "14px 16px", marginBottom: "22px" }}>
                    <p style={{ margin: "0 0 6px", fontWeight: 700, fontSize: "14px", color: "#444" }}>💳 Banka Bilgileri</p>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                      <span style={{ fontSize: "13px", color: "#555" }}>Banka</span>
                      <span style={{ fontSize: "13px", fontWeight: 600, color: "#222" }}>{BANK_NAME}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "13px", color: "#555" }}>Ad Soyad</span>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ fontSize: "13px", fontWeight: 600, color: "#222" }}>{BANK_FULLNAME}</span>
                        <CopyButton text={BANK_FULLNAME} />
                      </div>
                    </div>
                    <div style={{ borderTop: "1px solid #f0cc5a", paddingTop: "8px" }}>
                      <div style={{ fontSize: "12px", color: "#777", marginBottom: "3px" }}>IBAN</div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span style={{ fontFamily: "monospace", fontSize: "14px", fontWeight: 700, color: "#1a1a1a", letterSpacing: "1px" }}>{BANK_IBAN}</span>
                        <CopyButton text={BANK_IBAN.replace(/\s/g, "")} />
                      </div>
                    </div>
                    <div style={{ marginTop: "10px", background: "#fff9c4", borderRadius: "6px", padding: "8px 10px", fontSize: "12px", color: "#795548" }}>
                      Lütfen açıklama kısmına <strong>kullanıcı adınızı</strong> yazınız. Tutar: <strong>{tryPrice} TRY</strong>
                    </div>
                  </div>

                  {/* Form fields */}
                  <div style={{ marginBottom: "14px" }}>
                    <label style={labelStyle}>Ad Soyad *</label>
                    <input style={inputStyle} placeholder="Adınız Soyadınız" value={formAdSoyad} onChange={(e) => setFormAdSoyad(e.target.value)} />
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={labelStyle}>Kullanıcı Adı *</label>
                    <input style={inputStyle} placeholder="Sohbetix kullanıcı adınız" value={formKullanici} onChange={(e) => setFormKullanici(e.target.value)} />
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={labelStyle}>E-Posta *</label>
                    <input style={inputStyle} type="email" placeholder="ornek@mail.com" value={formEposta} onChange={(e) => setFormEposta(e.target.value)} />
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={labelStyle}>Altın Miktarı</label>
                    <input style={{ ...inputStyle, background: "#f5f5f5", color: "#888" }} readOnly value={`${buyGoldAmount} Altın — ${tryPrice} TRY`} />
                  </div>
                  <div style={{ marginBottom: "20px" }}>
                    <label style={labelStyle}>Dekont (Makbuz) *</label>
                    <input
                      type="file"
                      accept="image/*"
                      ref={fileInputRef}
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        setFormDekontFile(f);
                        setFormDekontName(f?.name ?? "");
                      }}
                    />
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        display: "flex", alignItems: "center", gap: "10px",
                        padding: "10px 14px", border: "1.5px dashed #a0b4e0",
                        borderRadius: "8px", cursor: "pointer",
                        background: formDekontFile ? "#e8f5e9" : "#f5f8ff",
                        fontSize: "14px", color: formDekontFile ? "#2e7d32" : "#5577aa",
                      }}
                    >
                      <span style={{ fontSize: "22px" }}>{formDekontFile ? "✅" : "📎"}</span>
                      <span>{formDekontName || "Galeriden dekont seç"}</span>
                    </div>
                  </div>

                  {/* Submit */}
                  <button
                    onClick={handleFormSubmit}
                    disabled={formSubmitting}
                    style={{
                      width: "100%", background: formSubmitting ? "#78b08a" : "#34a853",
                      color: "white", border: "none", borderRadius: "8px",
                      padding: "14px 0", fontSize: "16px", fontWeight: 700,
                      cursor: formSubmitting ? "default" : "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
                    }}
                  >
                    {formSubmitting ? <><SpinnerIcon /> Gönderiliyor...</> : "Talep Gönder"}
                  </button>
                </div>
              )}

              {/* ── STEP: done ── */}
              {buyStep === "done" && (
                <div style={{
                  marginTop: "10px", padding: "22px 20px",
                  background: "#e8f5e9", border: "2px solid #66bb6a",
                  borderRadius: "12px", textAlign: "center",
                }}>
                  <div style={{ fontSize: "40px", marginBottom: "10px" }}>✅</div>
                  <p style={{ fontSize: "15px", fontWeight: 700, color: "#1b5e20", margin: "0 0 8px", lineHeight: 1.5 }}>
                    Bilgileriniz alınmıştır!
                  </p>
                  <p style={{ fontSize: "14px", color: "#2e7d32", margin: "0 0 14px", lineHeight: 1.6 }}>
                    1 ile 7 saat içinde onaylanacak veya açıklama yazılıp reddedilecektir!<br />
                    <strong>Bilgilerinizi doğru girmenizi önemsiyoruz ✅</strong>
                  </p>
                  <button
                    onClick={() => { setBuyStep("select"); }}
                    style={{ background: "#34a853", color: "white", border: "none", borderRadius: "6px", padding: "10px 24px", fontSize: "14px", fontWeight: 600, cursor: "pointer" }}
                  >
                    Tamam
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── TRANSFER section ── */}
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
                    <label style={labelStyle}>{t.recipientLabel}</label>
                    <input type="text" value={recipientId} onChange={(e) => setRecipientId(e.target.value)} placeholder="00000000" style={inputStyle} />
                  </div>
                  <div style={{ marginBottom: "14px" }}>
                    <label style={labelStyle}>{t.amountLabel}</label>
                    <input type="number" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} style={inputStyle} />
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
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", border: "1.5px solid #ccc", borderRadius: "6px", padding: "6px 10px", background: "white", fontSize: "13px" }}>
                  <span style={{ color: "#555" }}>{t.dateLabel}</span>
                  <input type="date" value={histFrom} onChange={(e) => setHistFrom(e.target.value)} style={{ border: "none", outline: "none", fontSize: "13px", padding: "0" }} />
                  <span>-</span>
                  <input type="date" value={histTo} onChange={(e) => setHistTo(e.target.value)} style={{ border: "none", outline: "none", fontSize: "13px", padding: "0" }} />
                </div>
                <button onClick={fetchHistory} style={{ padding: "6px 12px", background: blue, color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>▶</button>
                <select value={histType} onChange={(e) => setHistType(e.target.value)} style={{ padding: "7px 10px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "13px", background: "white" }}>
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
              {!histLoading && transactions.length === 0 && <div style={{ fontSize: "14px", color: "#555" }}>{t.noOpsEmpty}</div>}
              {!histLoading && transactions.length > 0 && (
                <>
                  <div style={{ fontSize: "13px", color: "#555", marginBottom: "8px" }}>{t.noOps}</div>
                  {transactions.map((tx) => {
                    const dateStr = formatDate(new Date(tx.createdAt));
                    const typeLabel = tx.type === "buy_pending" ? t.typeBuy : tx.type === "transfer_sent" ? t.typeSent : t.typeReceived;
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
                          {amtPrefix}{tx.amount}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>

        <div style={{ textAlign: "center", padding: "10px", fontSize: "12px", color: "#aaa", background: "white", borderTop: "1px solid #eee", flexShrink: 0 }}>
          {t.footer}
        </div>
      </div>
    </>
  );
}
