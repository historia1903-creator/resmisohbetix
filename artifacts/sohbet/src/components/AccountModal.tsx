import { useState, useEffect, useCallback } from "react";
import PrivacyModal from "./PrivacyModal";
import TermsModal from "./TermsModal";

interface AccountModalProps {
  onClose: () => void;
  userEmail?: string;
  onOpenAdmin?: () => void;
}

type Lang = "tr" | "en" | "ru";
type SubPage = null | "emailChange" | "history";

const LANG_KEY = "sohbetix_lang";

const LANGS: { value: Lang; label: string }[] = [
  { value: "tr", label: "Türk" },
  { value: "en", label: "English" },
  { value: "ru", label: "Русский" },
];

const T: Record<Lang, Record<string, string>> = {
  tr: {
    title: "Sohbetix", accountId: "Hesap Kimliği:", email: "Email:",
    changeEmail: "E-posta değiştirmek", language: "Dil:",
    save: "Kaydet", editWarning: "Düzenleme uyarısı", infoTitle: "Hesap",
    infoBody1: "Bu sizin Sohbetix hizmetinde temel kayıt yazınız.",
    infoBody2: "Bir kez hesapda yazar olsanız siz otomatik olarak istediğinize giriş yapa bilir tüm chatlar Ve Sohbetix servişinin başka sitelerine şifre yazmadan.",
    infoBody3: "Bir hesapda birkaç nik olabilir, onlarida farklı chatlarda kullanabilirsiniz.",
    googleBox: "Sadece yetki kullanarak bu hesaba oturum açabilirsiniz google.com.",
    accountHistory: "Hesap tarihi", referral: "Yönlendirme Programı",
    footer: "© 2026 Sohbetix", terms: "Kullanım koşulları", privacy: "Gizlilik politikası",
    notLoggedIn: "Google ile giriş yapmanız gerekiyor.", saved: "Kaydedildi!",
    // email change
    emailChangeTitle: "E-posta değiştirmek",
    newEmail: "Yeni e-posta", captchaLabel: "Resimdeki kodu tekrarlayın:",
    captchaPlaceholder: "kod", changeBtn: "E-posta değiştirmek",
    back: "← Geri",
    // history
    historyTitle: "Hesap tarihi", last30: "Son 30 gün",
    colTime: "zaman", colEvent: "Olay", colIp: "IP",
    eventLogin: "Başarılı giriş", eventLogout: "Çıkış",
    noHistory: "Henüz kayıt yok.",
  },
  en: {
    title: "Sohbetix", accountId: "Account ID:", email: "Email:",
    changeEmail: "Change email", language: "Language:",
    save: "Save", editWarning: "Edit warning", infoTitle: "Account",
    infoBody1: "This is your main registration record on the Sohbetix service.",
    infoBody2: "Once registered, you can automatically log in to all chats and other Sohbetix sites without a password.",
    infoBody3: "One account can have multiple nicknames, which can be used in different chats.",
    googleBox: "You can only log in to this account via google.com.",
    accountHistory: "Account history", referral: "Referral Program",
    footer: "© 2026 Sohbetix", terms: "Terms of use", privacy: "Privacy policy",
    notLoggedIn: "You need to sign in with Google.", saved: "Saved!",
    emailChangeTitle: "Change email", newEmail: "New email",
    captchaLabel: "Enter the code from the image:",
    captchaPlaceholder: "code", changeBtn: "Change email",
    back: "← Back",
    historyTitle: "Account history", last30: "Last 30 days",
    colTime: "Time", colEvent: "Event", colIp: "IP",
    eventLogin: "Successful login", eventLogout: "Logout",
    noHistory: "No records yet.",
  },
  ru: {
    title: "Sohbetix", accountId: "ID аккаунта:", email: "Email:",
    changeEmail: "Изменить email", language: "Язык:",
    save: "Сохранить", editWarning: "Предупреждение о редактировании", infoTitle: "Аккаунт",
    infoBody1: "Это ваша основная учётная запись в сервисе Sohbetix.",
    infoBody2: "Зарегистрировавшись один раз, вы можете автоматически входить во все чаты и другие сайты Sohbetix без пароля.",
    infoBody3: "В одном аккаунте может быть несколько никнеймов.",
    googleBox: "Войти в этот аккаунт можно только через google.com.",
    accountHistory: "История аккаунта", referral: "Реферальная программа",
    footer: "© 2026 Sohbetix", terms: "Условия использования", privacy: "Политика конфиденциальности",
    notLoggedIn: "Вам необходимо войти через Google.", saved: "Сохранено!",
    emailChangeTitle: "Изменить email", newEmail: "Новый email",
    captchaLabel: "Введите код с картинки:",
    captchaPlaceholder: "код", changeBtn: "Изменить email",
    back: "← Назад",
    historyTitle: "История аккаунта", last30: "Последние 30 дней",
    colTime: "Время", colEvent: "Событие", colIp: "IP",
    eventLogin: "Успешный вход", eventLogout: "Выход",
    noHistory: "Записей пока нет.",
  },
};

interface LoginEvent {
  id: number;
  event: string;
  ip: string | null;
  createdAt: string;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const months: Record<string, Record<Lang, string>> = {
    "0": { tr: "Oca", en: "Jan", ru: "Янв" }, "1": { tr: "Şub", en: "Feb", ru: "Фев" },
    "2": { tr: "Mar", en: "Mar", ru: "Мар" }, "3": { tr: "Nis", en: "Apr", ru: "Апр" },
    "4": { tr: "May", en: "May", ru: "Май" }, "5": { tr: "Haz", en: "Jun", ru: "Июн" },
    "6": { tr: "Tem", en: "Jul", ru: "Июл" }, "7": { tr: "Ağu", en: "Aug", ru: "Авг" },
    "8": { tr: "Eyl", en: "Sep", ru: "Сен" }, "9": { tr: "Eki", en: "Oct", ru: "Окт" },
    "10": { tr: "Kas", en: "Nov", ru: "Ноя" }, "11": { tr: "Ara", en: "Dec", ru: "Дек" },
  };
  const monthKey = String(d.getMonth());
  return `${d.getDate()} ${months[monthKey]!["tr"]} ${d.getFullYear()}\n${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}:${String(d.getSeconds()).padStart(2,"0")}`;
}

export default function AccountModal({ onClose, userEmail, onOpenAdmin }: AccountModalProps) {
  const storedLang = (localStorage.getItem(LANG_KEY) as Lang) || "tr";
  const [lang, setLang] = useState<Lang>(storedLang);
  const [pendingLang, setPendingLang] = useState<Lang>(storedLang);
  const [accountId, setAccountId] = useState("");
  const [email, setEmail] = useState(userEmail || "");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [subPage, setSubPage] = useState<SubPage>(null);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  // Email change state
  const [newEmailVal, setNewEmailVal] = useState("");
  const [captchaInput, setCaptchaInput] = useState("");
  const [captchaTs, setCaptchaTs] = useState(Date.now());
  const [emailChangeMsg, setEmailChangeMsg] = useState("");
  const [emailChanging, setEmailChanging] = useState(false);

  // History state
  const [events, setEvents] = useState<LoginEvent[]>([]);
  const [histLoading, setHistLoading] = useState(false);

  const t = T[lang];
  const BASE = import.meta.env.BASE_URL ?? "/";
  const blue = "#1a73e8";

  // Fetch user info
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${BASE}api/auth/me`, { credentials: "include" });
        if (r.ok) {
          const me = await r.json() as { email?: string; accountId?: string; dbUserId?: number };
          if (me.email) setEmail(me.email);
          if (me.accountId) { setAccountId(me.accountId); setIsLoggedIn(true); }
        }
      } catch { /* ignore */ }
    })();
  }, [BASE]);

  const fetchHistory = useCallback(async () => {
    setHistLoading(true);
    try {
      const r = await fetch(`${BASE}api/account/history`, { credentials: "include" });
      if (r.ok) {
        const d = await r.json() as { events: LoginEvent[] };
        setEvents(d.events ?? []);
      }
    } catch { setEvents([]); } finally { setHistLoading(false); }
  }, [BASE]);

  useEffect(() => {
    if (subPage === "history") fetchHistory();
  }, [subPage, fetchHistory]);

  function handleSave() {
    localStorage.setItem(LANG_KEY, pendingLang);
    setLang(pendingLang);
    setSaveMsg(T[pendingLang].saved);
    setTimeout(() => setSaveMsg(""), 2000);
  }

  async function handleEmailChange() {
    setEmailChangeMsg("");
    if (!newEmailVal.trim()) { setEmailChangeMsg("E-posta adresi giriniz."); return; }
    if (!captchaInput.trim()) { setEmailChangeMsg("Resimdeki kodu giriniz."); return; }
    setEmailChanging(true);
    try {
      const r = await fetch(`${BASE}api/account/change-email`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newEmail: newEmailVal, captcha: captchaInput }),
      });
      const d = await r.json() as { ok?: boolean; message?: string; error?: string };
      setEmailChangeMsg(d.message ?? d.error ?? "");
      if (d.ok) { setNewEmailVal(""); setCaptchaInput(""); }
      setCaptchaTs(Date.now()); // refresh captcha
    } catch { setEmailChangeMsg("Bir hata oluştu."); }
    finally { setEmailChanging(false); }
  }

  const captchaUrl = `${BASE}api/account/captcha?t=${captchaTs}`;

  // ── SUB-PAGE: Email Change ──────────────────────────────────────
  if (subPage === "emailChange") {
    return (
      <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "white", display: "flex", flexDirection: "column", fontFamily: "system-ui,sans-serif" }}>
        <div style={{ background: blue, height: "4px" }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px", borderBottom: "1px solid #eee" }}>
          <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>{t.title}</span>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#666" }}>✕</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px", maxWidth: "560px", width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "28px" }}>
            <button onClick={() => setSubPage(null)} style={{ background: "none", border: "none", cursor: "pointer", color: orange, fontWeight: 700, fontSize: "18px", padding: 0 }}>
              Hesab
            </button>
            <span style={{ color: "#888" }}>→</span>
            <span style={{ fontSize: "18px", color: "#333" }}>{t.emailChangeTitle}</span>
          </div>

          {!isLoggedIn ? (
            <div style={{ color: "#c62828", fontSize: "14px" }}>{t.notLoggedIn}</div>
          ) : (
            <>
              <div style={{ marginBottom: "20px" }}>
                <label style={{ display: "block", fontWeight: 600, fontSize: "15px", color: "#222", marginBottom: "8px" }}>{t.newEmail}</label>
                <input
                  type="email" value={newEmailVal} onChange={e => setNewEmailVal(e.target.value)}
                  style={{ width: "100%", padding: "12px 14px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "15px", boxSizing: "border-box" }}
                />
              </div>
              <div style={{ marginBottom: "24px" }}>
                <label style={{ display: "block", fontWeight: 600, fontSize: "15px", color: "#222", marginBottom: "8px" }}>{t.captchaLabel}</label>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <input
                    type="text" value={captchaInput} onChange={e => setCaptchaInput(e.target.value)}
                    placeholder={t.captchaPlaceholder}
                    style={{ width: "90px", padding: "10px 12px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "15px" }}
                  />
                  <img src={captchaUrl} alt="captcha" style={{ height: "60px", borderRadius: "4px", border: "1px solid #ddd" }} />
                  <button
                    onClick={() => setCaptchaTs(Date.now())}
                    style={{ background: "none", border: "none", cursor: "pointer", fontSize: "22px", color: blue }}
                    title="Yenile"
                  >↻</button>
                </div>
              </div>
              <button
                onClick={handleEmailChange} disabled={emailChanging}
                style={{ background: blue, color: "white", border: "none", borderRadius: "6px", padding: "12px 28px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}
              >
                {emailChanging ? "..." : t.changeBtn}
              </button>
              {emailChangeMsg && (
                <div style={{ marginTop: "14px", padding: "12px 16px", background: emailChangeMsg.includes("gönderildi") || emailChangeMsg.includes("sent") || emailChangeMsg.includes("отправлена") ? "#e8f5e9" : "#fce8e6", borderRadius: "6px", fontSize: "14px", color: "#333", lineHeight: 1.5 }}>
                  {emailChangeMsg}
                </div>
              )}
            </>
          )}
        </div>
        {/* Footer */}
        <div style={{ borderTop: "1px solid #ddd", background: "white", padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "13px", color: "#888" }}>{t.footer}</span>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span>🌐</span>
            <select value={lang} onChange={e => { const l = e.target.value as Lang; setLang(l); setPendingLang(l); localStorage.setItem(LANG_KEY, l); }} style={{ border: "1px solid #ccc", borderRadius: "4px", fontSize: "13px", padding: "2px 6px" }}>
              {LANGS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </div>
        </div>
        <div style={{ padding: "6px 20px 10px", background: "white", fontSize: "12px", color: blue, display: "flex", gap: "12px" }}>
          <span style={{ cursor: "pointer" }} onClick={() => setShowTerms(true)}>{t.terms}</span>
          <span style={{ color: "#ccc" }}>·</span>
          <span style={{ cursor: "pointer" }} onClick={() => setShowPrivacy(true)}>{t.privacy}</span>
        </div>
        {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} lang={lang} />}
        {showTerms && <TermsModal onClose={() => setShowTerms(false)} lang={lang} />}
      </div>
    );
  }

  // ── SUB-PAGE: Account History ───────────────────────────────────
  if (subPage === "history") {
    return (
      <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "white", display: "flex", flexDirection: "column", fontFamily: "system-ui,sans-serif" }}>
        <div style={{ background: blue, height: "4px" }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px", borderBottom: "1px solid #eee" }}>
          <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>{t.title}</span>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#666" }}>✕</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto" }}>
          <div style={{ maxWidth: "560px", margin: "0 auto", padding: "24px 20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
              <button onClick={() => setSubPage(null)} style={{ background: "none", border: "none", cursor: "pointer", color: orange, fontWeight: 700, fontSize: "18px", padding: 0 }}>
                Hesab
              </button>
              <span style={{ color: "#888" }}>→</span>
              <span style={{ fontSize: "18px", color: "#333" }}>{t.historyTitle}</span>
            </div>
            <div style={{ fontSize: "14px", color: "#666", marginBottom: "16px" }}>{t.last30}</div>

            {/* Table header */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", padding: "8px 0", borderBottom: "2px solid #eee", fontSize: "14px", fontWeight: 600, color: "#333" }}>
              <span>{t.colTime}</span>
              <span>{t.colEvent}</span>
              <span>{t.colIp}</span>
            </div>

            {histLoading && <div style={{ padding: "20px 0", color: "#888", fontSize: "14px" }}>Yükleniyor...</div>}
            {!histLoading && events.length === 0 && <div style={{ padding: "20px 0", color: "#888", fontSize: "14px" }}>{t.noHistory}</div>}
            {!histLoading && events.map(ev => {
              const lines = formatDateTime(ev.createdAt).split("\n");
              const evLabel = ev.event === "login" ? t.eventLogin : t.eventLogout;
              return (
                <div key={ev.id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", padding: "10px 0", borderBottom: "1px solid #f0f0f0", fontSize: "13px", color: "#333", alignItems: "start" }}>
                  <span style={{ lineHeight: 1.5 }}>{lines[0]}<br /><span style={{ color: "#666" }}>{lines[1]}</span></span>
                  <span style={{ color: ev.event === "login" ? "#2e7d32" : "#c62828" }}>{evLabel}</span>
                  <span style={{ color: "#555", fontFamily: "monospace", fontSize: "12px" }}>{ev.ip ?? "—"}</span>
                </div>
              );
            })}
          </div>
        </div>
        {/* Footer */}
        <div style={{ borderTop: "1px solid #ddd", background: "white", padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "13px", color: "#888" }}>{t.footer}</span>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span>🌐</span>
            <select value={lang} onChange={e => { const l = e.target.value as Lang; setLang(l); setPendingLang(l); localStorage.setItem(LANG_KEY, l); }} style={{ border: "1px solid #ccc", borderRadius: "4px", fontSize: "13px", padding: "2px 6px" }}>
              {LANGS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </div>
        </div>
        <div style={{ padding: "6px 20px 10px", background: "white", fontSize: "12px", color: blue, display: "flex", gap: "12px" }}>
          <span style={{ cursor: "pointer" }} onClick={() => setShowTerms(true)}>{t.terms}</span>
          <span style={{ color: "#ccc" }}>·</span>
          <span style={{ cursor: "pointer" }} onClick={() => setShowPrivacy(true)}>{t.privacy}</span>
        </div>
        {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} lang={lang} />}
        {showTerms && <TermsModal onClose={() => setShowTerms(false)} lang={lang} />}
      </div>
    );
  }

  // ── MAIN PAGE ───────────────────────────────────────────────────
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "#f5f5f5", display: "flex", flexDirection: "column", fontFamily: "system-ui,sans-serif", overflowY: "auto" }}>
      <div style={{ background: blue, height: "4px", flexShrink: 0 }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "white", borderBottom: "1px solid #e0e0e0", flexShrink: 0 }}>
        <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>{t.title}</span>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "20px", color: "#666", padding: "4px 8px" }}>✕</button>
      </div>

      <div style={{ flex: 1, padding: "24px 20px 32px", maxWidth: "560px", width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
        {/* Hesap Kimliği */}
        <div style={{ marginBottom: "22px" }}>
          <div style={{ fontSize: "15px", fontWeight: 700, color: "#222", marginBottom: "8px" }}>{t.accountId}</div>
          {isLoggedIn
            ? <span style={{ display: "inline-block", background: "#fce8e6", color: "#c62828", fontWeight: 600, fontSize: "15px", padding: "4px 12px", borderRadius: "4px" }}>{accountId}</span>
            : <span style={{ color: "#aaa", fontSize: "14px" }}>{t.notLoggedIn}</span>}
        </div>

        {/* Email */}
        <div style={{ marginBottom: "24px" }}>
          <div style={{ fontSize: "15px", fontWeight: 700, color: "#222", marginBottom: "6px" }}>{t.email}</div>
          {email
            ? <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", flexWrap: "wrap" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#34a853"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
                <strong style={{ color: "#222" }}>{email}</strong>
                <span
                  style={{ color: blue, cursor: "pointer", fontSize: "14px" }}
                  onClick={() => { setEmailChangeMsg(""); setNewEmailVal(""); setCaptchaInput(""); setCaptchaTs(Date.now()); setSubPage("emailChange"); }}
                >({t.changeEmail})</span>
              </div>
            : <span style={{ color: "#aaa", fontSize: "14px" }}>{t.notLoggedIn}</span>}
        </div>

        {/* Dil */}
        <div style={{ marginBottom: "18px" }}>
          <div style={{ fontSize: "15px", fontWeight: 700, color: "#222", marginBottom: "8px" }}>{t.language}</div>
          <select value={pendingLang} onChange={e => setPendingLang(e.target.value as Lang)}
            style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #ccc", borderRadius: "6px", fontSize: "15px", background: "white" }}>
            {LANGS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        </div>

        {/* Kaydet */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
          <button onClick={handleSave} style={{ background: blue, color: "white", border: "none", borderRadius: "6px", padding: "10px 24px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}>{t.save}</button>
          <button style={{ background: "white", color: "#333", border: "1.5px solid #ccc", borderRadius: "6px", padding: "10px 20px", fontSize: "15px", cursor: "pointer" }}>{t.editWarning}</button>
          {onOpenAdmin && (
            <button
              onClick={() => { onClose(); onOpenAdmin(); }}
              style={{ background: "#c0392b", color: "white", border: "none", borderRadius: "6px", padding: "10px 20px", fontSize: "15px", fontWeight: 700, cursor: "pointer" }}
            >
              🔐 Admin Paneli
            </button>
          )}
          {saveMsg && <span style={{ color: "#34a853", fontWeight: 600, fontSize: "14px" }}>{saveMsg}</span>}
        </div>

        {/* Info box */}
        <div style={{ background: "#e8f4fc", border: "1px solid #c5dff7", borderRadius: "8px", padding: "16px 18px", marginBottom: "16px", fontSize: "14px", lineHeight: 1.65, color: "#222" }}>
          <span style={{ fontWeight: 700, color: blue }}>{t.infoTitle}</span>
          {" — "}{t.infoBody1}<br /><br />
          {t.infoBody2}<br /><br />
          {t.infoBody3}
        </div>

        {/* Google box */}
        <div style={{ background: "#fef9e7", border: "1px solid #f0e0a0", borderRadius: "8px", padding: "16px 18px", marginBottom: "16px", textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", marginBottom: "10px", fontSize: "14px", color: "#555" }}>
            <svg width="18" height="18" viewBox="0 0 24 24">
              <rect x="2" y="2" width="9" height="9" rx="1.5" fill="#4285F4"/>
              <rect x="13" y="2" width="9" height="9" rx="1.5" fill="#EA4335"/>
              <rect x="2" y="13" width="9" height="9" rx="1.5" fill="#34A853"/>
              <rect x="13" y="13" width="9" height="9" rx="1.5" fill="#FBBC05"/>
            </svg>
            <span>{t.googleBox}</span>
          </div>
          <button
            onClick={() => setSubPage("history")}
            style={{ background: "white", border: "1.5px solid #ccc", borderRadius: "5px", padding: "7px 18px", fontSize: "14px", cursor: "pointer", color: "#333" }}
          >{t.accountHistory}</button>
        </div>

        {/* Referral */}
        <div style={{ background: "#f0faf0", border: "1px solid #a8d5a2", borderRadius: "8px", padding: "14px 18px" }}>
          <button style={{ background: "white", border: "1.5px solid #ccc", borderRadius: "6px", padding: "10px 24px", fontSize: "15px", cursor: "pointer", color: "#333", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/>
              <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
            </svg>
            {t.referral}
          </button>
        </div>
      </div>

      {/* Footer */}
      <div style={{ borderTop: "1px solid #ddd", background: "white", padding: "12px 20px", flexShrink: 0 }}>
        <div style={{ maxWidth: "560px", margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontSize: "13px", color: "#888" }}>{t.footer}</span>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <span>🌐</span>
              <select value={lang} onChange={e => { const l = e.target.value as Lang; setLang(l); setPendingLang(l); localStorage.setItem(LANG_KEY, l); }} style={{ border: "1px solid #ccc", borderRadius: "4px", fontSize: "13px", padding: "2px 6px" }}>
                {LANGS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </div>
          </div>
          <div style={{ fontSize: "12px", color: blue, display: "flex", gap: "12px" }}>
            <span style={{ cursor: "pointer" }} onClick={() => setShowTerms(true)}>{t.terms}</span>
            <span style={{ color: "#ccc" }}>·</span>
            <span style={{ cursor: "pointer" }} onClick={() => setShowPrivacy(true)}>{t.privacy}</span>
          </div>
        </div>
      </div>

      {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} lang={lang} />}
      {showTerms && <TermsModal onClose={() => setShowTerms(false)} lang={lang} />}
    </div>
  );
}

const orange = "#e67e00";
