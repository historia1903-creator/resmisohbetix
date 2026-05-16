import { useState, useEffect } from "react";

interface AccountModalProps {
  onClose: () => void;
  userEmail?: string;
}

type Lang = "tr" | "en" | "ru";

const LANG_KEY = "sohbetix_lang";

const LANGS: { value: Lang; label: string }[] = [
  { value: "tr", label: "Türk" },
  { value: "en", label: "English" },
  { value: "ru", label: "Русский" },
];

const T: Record<Lang, Record<string, string>> = {
  tr: {
    title: "Sohbetix",
    accountId: "Hesap Kimliği:",
    email: "Email:",
    changeEmail: "E-posta değiştirmek",
    language: "Dil:",
    save: "Kaydet",
    editWarning: "Düzenleme uyarısı",
    infoTitle: "Hesap",
    infoBody1:
      "Bu sizin Sohbetix hizmetinde temel kayıt yazınız.",
    infoBody2:
      "Bir kez hesapda yazar olsanız siz otomatik olarak istediğinize giriş yapa bilir tüm chatlar Ve Sohbetix servişinin başka sitelerine şifre yazmadan.",
    infoBody3:
      "Bir hesapda birkaç nik olabilir, onlarida farklı chatlarda kullanabilirsiniz.",
    googleBox:
      "Sadece yetki kullanarak bu hesaba oturum açabilirsiniz google.com.",
    accountHistory: "Hesap tarihi",
    referral: "Yönlendirme Programı",
    footer: "© 2026 Sohbetix",
    terms: "Kullanım koşulları",
    privacy: "Gizlilik politikası",
    notLoggedIn: "Google ile giriş yapmanız gerekiyor.",
    saved: "Kaydedildi!",
  },
  en: {
    title: "Sohbetix",
    accountId: "Account ID:",
    email: "Email:",
    changeEmail: "Change email",
    language: "Language:",
    save: "Save",
    editWarning: "Edit warning",
    infoTitle: "Account",
    infoBody1:
      "This is your main registration record on the Sohbetix service.",
    infoBody2:
      "Once registered, you can automatically log in to all chats and other Sohbetix sites without a password.",
    infoBody3:
      "One account can have multiple nicknames, which can be used in different chats.",
    googleBox:
      "You can only log in to this account via google.com.",
    accountHistory: "Account history",
    referral: "Referral Program",
    footer: "© 2026 Sohbetix",
    terms: "Terms of use",
    privacy: "Privacy policy",
    notLoggedIn: "You need to sign in with Google.",
    saved: "Saved!",
  },
  ru: {
    title: "Sohbetix",
    accountId: "ID аккаунта:",
    email: "Email:",
    changeEmail: "Изменить email",
    language: "Язык:",
    save: "Сохранить",
    editWarning: "Предупреждение о редактировании",
    infoTitle: "Аккаунт",
    infoBody1:
      "Это ваша основная учётная запись в сервисе Sohbetix.",
    infoBody2:
      "Зарегистрировавшись один раз, вы автоматически можете входить во все чаты и другие сайты Sohbetix без пароля.",
    infoBody3:
      "В одном аккаунте может быть несколько никнеймов, которые можно использовать в разных чатах.",
    googleBox:
      "Войти в этот аккаунт можно только через google.com.",
    accountHistory: "История аккаунта",
    referral: "Реферальная программа",
    footer: "© 2026 Sohbetix",
    terms: "Условия использования",
    privacy: "Политика конфиденциальности",
    notLoggedIn: "Вам необходимо войти через Google.",
    saved: "Сохранено!",
  },
};

export default function AccountModal({ onClose, userEmail }: AccountModalProps) {
  const storedLang = (localStorage.getItem(LANG_KEY) as Lang) || "tr";
  const [lang, setLang] = useState<Lang>(storedLang);
  const [pendingLang, setPendingLang] = useState<Lang>(storedLang);
  const [accountId, setAccountId] = useState<string>("");
  const [email, setEmail] = useState<string>(userEmail || "");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const t = T[lang];
  const BASE = import.meta.env.BASE_URL ?? "/";
  const blue = "#1a73e8";

  useEffect(() => {
    (async () => {
      try {
        const meResp = await fetch(`${BASE}api/auth/me`, { credentials: "include" });
        if (meResp.ok) {
          const me = (await meResp.json()) as { email?: string; displayName?: string; accountId?: string; dbUserId?: number };
          if (me.email) setEmail(me.email);
          if (me.accountId) {
            setAccountId(me.accountId);
            setIsLoggedIn(true);
          } else {
            // fallback: fetch from gold balance
            const balResp = await fetch(`${BASE}api/gold/balance`, { credentials: "include" });
            if (balResp.ok) {
              const bal = (await balResp.json()) as { accountId?: string };
              if (bal.accountId) { setAccountId(bal.accountId); setIsLoggedIn(true); }
            }
          }
        }
      } catch { /* ignore */ }
    })();
  }, [BASE]);

  function handleSave() {
    localStorage.setItem(LANG_KEY, pendingLang);
    setLang(pendingLang);
    setSaveMsg(T[pendingLang].saved);
    setTimeout(() => setSaveMsg(""), 2000);
  }

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "#f5f5f5", display: "flex", flexDirection: "column", fontFamily: "system-ui, -apple-system, sans-serif", overflowY: "auto" }}>
      {/* Blue top accent */}
      <div style={{ background: blue, height: "4px", flexShrink: 0 }} />

      {/* Header — logo only, no hamburger */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "white", borderBottom: "1px solid #e0e0e0", flexShrink: 0 }}>
        <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>{t.title}</span>
        <button
          onClick={onClose}
          style={{ background: "none", border: "none", cursor: "pointer", fontSize: "20px", color: "#666", padding: "4px 8px", lineHeight: 1 }}
          aria-label="Kapat"
        >
          ✕
        </button>
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: "24px 20px 32px", maxWidth: "560px", width: "100%", margin: "0 auto", boxSizing: "border-box" }}>

        {/* Hesap Kimliği */}
        <div style={{ marginBottom: "22px" }}>
          <div style={{ fontSize: "15px", fontWeight: 700, color: "#222", marginBottom: "8px" }}>{t.accountId}</div>
          {isLoggedIn ? (
            <span style={{ display: "inline-block", background: "#fce8e6", color: "#c62828", fontWeight: 600, fontSize: "15px", padding: "4px 12px", borderRadius: "4px", letterSpacing: "0.5px" }}>
              {accountId}
            </span>
          ) : (
            <span style={{ color: "#aaa", fontSize: "14px" }}>{t.notLoggedIn}</span>
          )}
        </div>

        {/* Email */}
        <div style={{ marginBottom: "24px" }}>
          <div style={{ fontSize: "15px", fontWeight: 700, color: "#222", marginBottom: "6px" }}>{t.email}</div>
          {email ? (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#34a853"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
              <strong style={{ color: "#222" }}>{email}</strong>
              <span style={{ color: blue, cursor: "pointer", fontSize: "14px" }}>({t.changeEmail})</span>
            </div>
          ) : (
            <span style={{ color: "#aaa", fontSize: "14px" }}>{t.notLoggedIn}</span>
          )}
        </div>

        {/* Dil selector */}
        <div style={{ marginBottom: "18px" }}>
          <div style={{ fontSize: "15px", fontWeight: 700, color: "#222", marginBottom: "8px" }}>{t.language}</div>
          <select
            value={pendingLang}
            onChange={(e) => setPendingLang(e.target.value as Lang)}
            style={{
              width: "100%", padding: "10px 14px", border: "1.5px solid #ccc", borderRadius: "6px",
              fontSize: "15px", background: "white", color: "#222", cursor: "pointer",
              appearance: "auto",
            }}
          >
            {LANGS.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
        </div>

        {/* Kaydet + Düzenleme uyarısı */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
          <button
            onClick={handleSave}
            style={{ background: blue, color: "white", border: "none", borderRadius: "6px", padding: "10px 24px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}
          >
            {t.save}
          </button>
          <button
            style={{ background: "white", color: "#333", border: "1.5px solid #ccc", borderRadius: "6px", padding: "10px 20px", fontSize: "15px", cursor: "pointer" }}
          >
            {t.editWarning}
          </button>
          {saveMsg && <span style={{ color: "#34a853", fontWeight: 600, fontSize: "14px" }}>{saveMsg}</span>}
        </div>

        {/* Info box — light blue */}
        <div style={{ background: "#e8f4fc", border: "1px solid #c5dff7", borderRadius: "8px", padding: "16px 18px", marginBottom: "16px", fontSize: "14px", lineHeight: 1.65, color: "#222" }}>
          <span style={{ fontWeight: 700, color: blue }}>{t.infoTitle}</span>
          {" — "}{t.infoBody1}
          <br /><br />
          <span style={{ color: "#222" }}>
            {t.infoBody2.replace("tüm chatlar", "")}<span style={{ color: blue }}>tüm chatlar </span>{t.infoBody2.split("tüm chatlar")[1] ?? ""}
          </span>
          <br /><br />
          {t.infoBody3}
        </div>

        {/* Google box — cream */}
        <div style={{ background: "#fef9e7", border: "1px solid #f0e0a0", borderRadius: "8px", padding: "16px 18px", marginBottom: "16px", textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", marginBottom: "10px", fontSize: "14px", color: "#555" }}>
            {/* Google color icon */}
            <svg width="18" height="18" viewBox="0 0 24 24">
              <rect x="2" y="2" width="9" height="9" rx="1.5" fill="#4285F4"/>
              <rect x="13" y="2" width="9" height="9" rx="1.5" fill="#EA4335"/>
              <rect x="2" y="13" width="9" height="9" rx="1.5" fill="#34A853"/>
              <rect x="13" y="13" width="9" height="9" rx="1.5" fill="#FBBC05"/>
            </svg>
            <span>{t.googleBox}</span>
          </div>
          <button
            style={{ background: "white", border: "1.5px solid #ccc", borderRadius: "5px", padding: "7px 18px", fontSize: "14px", cursor: "pointer", color: "#333" }}
          >
            {t.accountHistory}
          </button>
        </div>

        {/* Referral box — green tint */}
        <div style={{ background: "#f0faf0", border: "1px solid #a8d5a2", borderRadius: "8px", padding: "14px 18px", textAlign: "center" }}>
          <button
            style={{ background: "white", border: "1.5px solid #ccc", borderRadius: "6px", padding: "10px 24px", fontSize: "15px", cursor: "pointer", color: "#333", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
          >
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
            <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "13px" }}>
              <span>🌐</span>
              <select
                value={lang}
                onChange={(e) => {
                  const newLang = e.target.value as Lang;
                  setLang(newLang);
                  setPendingLang(newLang);
                  localStorage.setItem(LANG_KEY, newLang);
                }}
                style={{ border: "1px solid #ccc", borderRadius: "4px", fontSize: "13px", padding: "2px 6px", background: "white", cursor: "pointer" }}
              >
                {LANGS.map((l) => (
                  <option key={l.value} value={l.value}>{l.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ fontSize: "12px", color: "#1a73e8" }}>
            <span style={{ cursor: "pointer" }}>{t.terms}</span>
            <span style={{ color: "#ccc", margin: "0 6px" }}>·</span>
            <span style={{ cursor: "pointer" }}>{t.privacy}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
