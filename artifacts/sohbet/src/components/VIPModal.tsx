import { useState } from "react";

interface VIPModalProps {
  onClose: () => void;
}

const sidebarItems = [
  { label: "My profile" },
  { label: "VIP", active: true },
  { label: "Engellenenler listesi" },
  { label: "Altın" },
  { label: "Hesap" },
  { label: "Üyeler" },
];

const vipBenefits = [
  { icon: "✨", text: "Seçkin altın profil simgesi" },
  { icon: "🔡", text: "Gelişmiş görünürlük için kalın kullanıcı adı ve mesaj metni" },
  { icon: "🎨", text: "Mesajlarınızı renklerle özelleştirin" },
  { icon: "👤", text: "10 farklı kullanıcı profili oluşturma" },
  { icon: "🖼️", text: "Hareketli GIF avatarlar yükleyin" },
  { icon: "📷", text: "Diğer üyelerle resim paylaşma" },
  { icon: "😎", text: "Kendinizi ifade etmek için özel VIP emojilerine erişin" },
  { icon: "⚡", text: "Daha akıcı konuşmalar için rahatlatılmış anti-spam koruması" },
];

const faqItems = [
  {
    title: "Kullanıcı Profilleri",
    body: "VIP statüsü, tüm ek profiller dahil olmak üzere tüm hesabınıza uygulanır — ayrı abonelik gerekmez.",
  },
  {
    title: "Sohbet sahipleri",
    body: "Sohbet sahipleri, abonelik satın almadan sohbet odalarında tüm VIP özelliklerinden yararlanır. Ancak altın profil ikonu yerine taç ikonu görüntülenir.",
  },
  {
    title: "Rahatlatılmış anti-flood koruması",
    body: "Normal kullanıcılar her 10 saniyede 5 mesaj gönderebilirken, VIP kullanıcılar daha az anti-flood kontrolü ve daha kısa otomatik yasaklama süreleriyle her 10 saniyede 10 mesaj gönderebilir.",
  },
  {
    title: "Yinelenen Ödemeler",
    body: "VIP statüsüne abone olarak, siz veya Sohbetix aboneliği iptal edene kadar seçtiğiniz ödeme yöntemiyle aylık veya yıllık yinelenen ödemelere yetki vermiş olursunuz.",
  },
  {
    title: "Abonelik Süresi",
    body: "Abonelik süresi, yeni ödeme bilgisi girseniz ve ödeme başarılı olsa dahi orijinal yenileme tarihine göre hesaplanır.",
  },
  {
    title: "İptal",
    body: "Gelecek VIP abonelik yenilemesini profiliinizdeki VIP bölümünden istediğiniz zaman iptal edebilirsiniz. Otomatik yenileme zaten iptal edilmişse veya devre dışıysa iptal bağlantısını göremezsiniz.",
  },
  {
    title: "Hediyeler",
    body: "Başka bir kullanıcıya VIP statüsü hediye ederseniz, abonelik dönemi sonunda otomatik olarak yenilenmez.",
  },
  {
    title: "İadeler",
    body: "Aboneliğiniz mevcut fatura dönemi sonuna kadar aktif kalır ve kalan günler için herhangi bir iade veya kredi almazsınız.",
  },
  {
    title: "Özelliklere Erişim",
    body: "Aboneliğinizin sona ermesiyle birlikte tüm VIP özelliklerine erişiminizi kaybedersiniz.",
  },
  {
    title: "Hareketsizlik Nedeniyle Duraklatma Yok",
    body: "Sohbet odasını bir süre açmamanız aboneliğinizi duraklatmaz; orijinal yenileme tarihinde ücretlendirilmeye devam edersiniz.",
  },
  {
    title: "İptal, özelliklerin hemen kaybolması anlamına gelmez",
    body: "İptal ettiğinizde, mevcut fatura dönemi sonuna kadar VIP özelliklerine erişmeye devam edersiniz.",
  },
];

export default function VIPModal({ onClose }: VIPModalProps) {
  const [showPricing, setShowPricing] = useState(false);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 3000,
        background: "#f5f5f5",
        display: "flex",
        flexDirection: "column",
        fontFamily: "system-ui, sans-serif",
        overflowY: "auto",
      }}
    >
      {/* Top blue bar */}
      <div style={{ background: "#4a90d9", height: "4px", flexShrink: 0 }} />

      {/* Close bar */}
      <div style={{
        display: "flex", justifyContent: "flex-end",
        padding: "8px 12px", flexShrink: 0,
        background: "white", borderBottom: "1px solid #ddd",
      }}>
        <button onClick={onClose} style={{
          background: "none", border: "none", fontSize: "22px",
          cursor: "pointer", color: "#555", lineHeight: 1, padding: "0 4px",
        }}>✕</button>
      </div>

      {/* Main layout */}
      <div style={{
        display: "flex", flex: 1, maxWidth: "860px",
        width: "100%", margin: "0 auto", alignItems: "flex-start",
      }}>
        {/* Sidebar */}
        <div className="vip-sidebar" style={{
          width: "160px", flexShrink: 0, background: "white",
          borderRight: "1px solid #e0e0e0", padding: "12px 0", minHeight: "100%",
        }}>
          {sidebarItems.map((item) => (
            <div key={item.label} style={{
              padding: "9px 16px", fontSize: "14px", cursor: "pointer",
              background: item.active ? "#1565c0" : "transparent",
              color: item.active ? "white" : "#333",
              fontWeight: item.active ? 600 : 400,
            }}>
              {item.label}
            </div>
          ))}
        </div>

        {/* Content */}
        <div style={{
          flex: 1, padding: "24px 28px", minWidth: 0,
          background: "white", minHeight: "600px",
        }}>
          <h2 style={{ fontSize: "20px", fontWeight: 700, color: "#111", margin: "0 0 20px" }}>
            VIP status
          </h2>

          {/* Benefits */}
          <ul style={{ listStyle: "none", padding: 0, margin: "0 0 24px" }}>
            {vipBenefits.map((b, i) => (
              <li key={i} style={{
                display: "flex", alignItems: "flex-start", gap: "8px",
                marginBottom: "9px", fontSize: "14px", color: "#222", lineHeight: 1.45,
              }}>
                <span style={{ fontSize: "16px", flexShrink: 0 }}>{b.icon}</span>
                <span>{b.text}</span>
              </li>
            ))}
          </ul>

          {/* Buy button */}
          <button
            onClick={() => setShowPricing(true)}
            style={{
              background: "#4caf50", color: "white", border: "none",
              borderRadius: "5px", padding: "10px 22px", fontSize: "14px",
              fontWeight: 600, cursor: "pointer", marginBottom: "36px",
            }}
          >
            Buy VIP status
          </button>

          {/* FAQ */}
          <h3 style={{ fontSize: "17px", fontWeight: 700, color: "#111", margin: "0 0 16px" }}>
            VIP SSS
          </h3>
          {faqItems.map((faq, i) => (
            <div key={i} style={{ marginBottom: "14px" }}>
              <p style={{ fontWeight: 700, fontSize: "14px", color: "#111", margin: "0 0 3px" }}>
                {faq.title}
              </p>
              <p style={{ fontSize: "14px", color: "#444", margin: 0, lineHeight: 1.55 }}>
                {faq.body}
              </p>
            </div>
          ))}

          <p style={{ color: "#aaa", fontSize: "12px", marginTop: "32px" }}>© 2026 Sohbetix</p>
        </div>
      </div>

      {/* ── Pricing popup ── */}
      {showPricing && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 4000,
          background: "rgba(0,0,0,0.45)",
          display: "flex", alignItems: "center", justifyContent: "center",
          padding: "20px",
        }}>
          <div style={{
            background: "white", borderRadius: "10px",
            width: "100%", maxWidth: "320px",
            boxShadow: "0 8px 32px rgba(0,0,0,0.28)",
            overflow: "hidden",
          }}>
            {/* Popup header */}
            <div style={{
              padding: "16px 20px 12px",
              borderBottom: "1px solid #f0f0f0",
            }}>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#111" }}>
                VIP status
              </h3>
            </div>

            {/* Monthly option */}
            <div style={{
              margin: "16px 16px 10px",
              border: "2px solid #e0e0e0",
              borderRadius: "8px",
              padding: "16px 20px",
              cursor: "pointer",
              textAlign: "center",
            }}>
              <div style={{ fontSize: "22px", fontWeight: 700, color: "#111" }}>
                $4,99 per month
              </div>
              <div style={{ fontSize: "13px", color: "#888", marginTop: "4px" }}>
                or 199 coins
              </div>
            </div>

            {/* Yearly option */}
            <div style={{
              margin: "0 16px 16px",
              border: "2px solid #e0e0e0",
              borderRadius: "8px",
              padding: "16px 20px",
              cursor: "pointer",
              textAlign: "center",
              position: "relative",
            }}>
              {/* -35% badge */}
              <div style={{
                position: "absolute",
                top: "-10px",
                right: "14px",
                background: "#e53935",
                color: "white",
                fontSize: "12px",
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: "10px",
              }}>
                -35%
              </div>
              <div style={{ fontSize: "22px", fontWeight: 700, color: "#111" }}>
                $38,99 per year
              </div>
              <div style={{ fontSize: "13px", color: "#888", marginTop: "4px" }}>
                or 1.559 coins
              </div>
            </div>

            {/* Bottom: coin balance + Kapat */}
            <div style={{
              padding: "12px 20px",
              borderTop: "1px solid #f0f0f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "14px", color: "#555" }}>
                <span style={{ fontSize: "18px" }}>🪙</span>
                <span style={{ fontWeight: 600 }}>3</span>
              </div>
              <button
                onClick={() => setShowPricing(false)}
                style={{
                  background: "none", border: "none",
                  color: "#1a73e8", fontSize: "14px",
                  fontWeight: 600, cursor: "pointer", padding: "4px 8px",
                }}
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 480px) {
          .vip-sidebar { display: none !important; }
        }
      `}</style>
    </div>
  );
}
