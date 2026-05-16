interface VIPModalProps {
  onClose: () => void;
}

const sidebarItems = [
  { label: "My profile", icon: "👤" },
  { label: "VIP", icon: "🪄", active: true },
  { label: "Engellenenler listesi", icon: "🚫" },
  { label: "Altın", icon: "🥇" },
  { label: "Hesap", icon: "⚙️" },
  { label: "Üyeler", icon: "👥" },
];

const vipBenefits = [
  { icon: "✨", text: "Seçkin altın profil simgesi" },
  { icon: "🔡", text: "Gelişmiş görünürlük için kalın kullanıcı adı ve mesaj metni" },
  { icon: "🎨", text: "Mesajlarınızı renklerle özelleştirin" },
  { icon: "👤", text: "10 farklı kullanıcı profili oluşturma" },
  { icon: "🖼️", text: "Hareketli GIF avatarlar yükleyin" },
  { icon: "📷", text: "Diğer üyelerle resim paylaşma" },
  { icon: "😎", text: "Kendinizi ifade etmek için özel VIP emojilerine erişin" },
  { icon: "⚡", text: "Daha akıcı konuşmalar için rahatlat\u00fclm\u0131\u015f anti-spam koruması" },
];

const faqItems = [
  {
    title: "User Profiles",
    body: "VIP status applies to your entire account, including all additional profiles — no separate subscriptions needed.",
  },
  {
    title: "Chat owners",
    body: "Chat owners enjoy all VIP features in their chat rooms without buying the subscription. However, they have a crown icon instead of the gold profile icon.",
  },
  {
    title: "Relaxed anti-flood protection",
    body: "Regular users can send 5 messages every 10 seconds, while VIP users can send 10 messages every 10 seconds with fewer anti-flood checks and shorter auto-ban durations.",
  },
  {
    title: "Recurring Payments",
    body: "By subscribing to VIP status, you authorize recurring payments (monthly or yearly) using your chosen payment method until you or Chatovod cancel the subscription.",
  },
  {
    title: "Subscription Period",
    body: "The subscription period is based on the original renewal date, even if you provide new payment information and are successfully charged.",
  },
  {
    title: "Cancellation",
    body: "You can cancel your upcoming VIP subscription renewal at any time through the VIP section in your profile. If automatic renewal is already cancelled or disabled, you will not see a cancellation link.",
  },
  {
    title: "Gifts",
    body: "If you gift a VIP status to another user, it will not be automatically renewed at the end of the subscription period.",
  },
  {
    title: "Refunds",
    body: "Your subscription will remain active until the end of the current billing period, and you will not receive a refund or credit for any remaining days in that period.",
  },
  {
    title: "Access to Features",
    body: "You will lose access to all VIP features at the end of your subscription.",
  },
  {
    title: "No Pause for Inactivity",
    body: "Not opening the chat room for some time does not pause your subscription, and you will be billed on its original renewal date.",
  },
  {
    title: "Cancellation does not mean immediate loss of features",
    body: "When you cancel, you still have access to VIP features until the end of the current billing period.",
  },
];

export default function VIPModal({ onClose }: VIPModalProps) {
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
      {/* Top bar */}
      <div style={{
        background: "#4a90d9",
        height: "4px",
        flexShrink: 0,
      }} />

      {/* Close button */}
      <div style={{
        display: "flex",
        justifyContent: "flex-end",
        padding: "8px 12px",
        flexShrink: 0,
        background: "white",
        borderBottom: "1px solid #ddd",
      }}>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            fontSize: "22px",
            cursor: "pointer",
            color: "#555",
            lineHeight: 1,
            padding: "0 4px",
          }}
          title="Kapat"
        >
          ✕
        </button>
      </div>

      {/* Main layout: sidebar + content */}
      <div style={{
        display: "flex",
        flex: 1,
        maxWidth: "860px",
        width: "100%",
        margin: "0 auto",
        gap: "0",
        alignItems: "flex-start",
      }}>
        {/* Sidebar */}
        <div style={{
          width: "160px",
          flexShrink: 0,
          background: "white",
          borderRight: "1px solid #e0e0e0",
          padding: "12px 0",
          minHeight: "100%",
        }}
          className="vip-sidebar"
        >
          {sidebarItems.map((item) => (
            <div
              key={item.label}
              style={{
                padding: "9px 16px",
                fontSize: "14px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "7px",
                background: item.active ? "#1565c0" : "transparent",
                color: item.active ? "white" : "#333",
                fontWeight: item.active ? 600 : 400,
                borderRadius: "0",
              }}
            >
              {item.label}
            </div>
          ))}
        </div>

        {/* Content */}
        <div style={{
          flex: 1,
          padding: "24px 28px",
          minWidth: 0,
          background: "white",
          minHeight: "600px",
        }}>
          {/* VIP status heading */}
          <h2 style={{ fontSize: "20px", fontWeight: 700, color: "#111", margin: "0 0 20px" }}>
            VIP status
          </h2>

          {/* Benefits list */}
          <ul style={{ listStyle: "none", padding: 0, margin: "0 0 24px" }}>
            {vipBenefits.map((b, i) => (
              <li key={i} style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "8px",
                marginBottom: "9px",
                fontSize: "14px",
                color: "#222",
                lineHeight: 1.45,
              }}>
                <span style={{ fontSize: "16px", flexShrink: 0, marginTop: "0px" }}>{b.icon}</span>
                <span>{b.text}</span>
              </li>
            ))}
          </ul>

          {/* Buy button */}
          <button style={{
            background: "#4caf50",
            color: "white",
            border: "none",
            borderRadius: "5px",
            padding: "10px 22px",
            fontSize: "14px",
            fontWeight: 600,
            cursor: "pointer",
            marginBottom: "36px",
          }}>
            Buy VIP status
          </button>

          {/* FAQ */}
          <h3 style={{ fontSize: "17px", fontWeight: 700, color: "#111", margin: "0 0 16px" }}>
            VIP FAQ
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

          {/* Footer */}
          <p style={{ color: "#aaa", fontSize: "12px", marginTop: "32px" }}>
            © 2026 Sohbetix
          </p>
        </div>
      </div>

      <style>{`
        @media (max-width: 480px) {
          .vip-sidebar { display: none !important; }
        }
      `}</style>
    </div>
  );
}
