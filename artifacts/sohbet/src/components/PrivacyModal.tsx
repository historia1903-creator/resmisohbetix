interface PrivacyModalProps {
  onClose: () => void;
  lang?: string;
}

export default function PrivacyModal({ onClose, lang = "tr" }: PrivacyModalProps) {
  const isTr = lang !== "en" && lang !== "ru";
  const isRu = lang === "ru";
  const blue = "#1a73e8";

  const sections = isTr ? [
    {
      title: "1. Kişisel Verilerin Toplanması",
      icon: "🔐",
      text: "Sohbetix, hizmetlerimizi sunmak için aşağıdaki kişisel verileri toplayabilir: Google hesabı ile giriş yapmanız durumunda adınız, e-posta adresiniz ve profil fotoğrafınız. Sohbet mesajlarınız, giriş tarihleri ve IP adresiniz sistem güvenliği amacıyla saklanır. Altın işlem geçmişiniz ve hesap bilgileriniz güvenli veritabanımızda tutulur.",
    },
    {
      title: "2. Verilerin Kullanımı",
      icon: "📊",
      text: "Toplanan veriler yalnızca hizmetin sağlanması, hesap güvenliğinin korunması ve kullanıcı deneyiminin iyileştirilmesi amacıyla kullanılır. Verileriniz hiçbir koşulda üçüncü taraflarla ticari amaçlarla paylaşılmaz. İstatistiksel analizler için veriler anonimleştirilerek kullanılabilir.",
    },
    {
      title: "3. Çerezler ve Oturum Bilgileri",
      icon: "🍪",
      text: "Sohbetix, oturum yönetimi için güvenli HTTP çerezleri kullanır. Bu çerezler yalnızca sizi tanımlamak ve güvenli oturumunuzu sürdürmek için kullanılır. Tarayıcınızdan çerezleri devre dışı bırakabilirsiniz, ancak bu durumda bazı özellikler çalışmayabilir.",
    },
    {
      title: "4. Veri Güvenliği",
      icon: "🛡️",
      text: "Tüm veriler şifreli bağlantılar (HTTPS/TLS) üzerinden iletilir. Veritabanı erişimi kısıtlı ve güvenli sunucularda tutulmaktadır. Şifrelerin açık metin olarak saklanmadığı, Google OAuth ile güvenli kimlik doğrulaması yapıldığı garanti edilmektedir.",
    },
    {
      title: "5. Veri Saklama Süresi",
      icon: "📅",
      text: "Hesabınız aktif olduğu sürece verileriniz saklanır. Hesabı silmeniz durumunda verileriniz 30 gün içinde sistemden kaldırılır. Yasal yükümlülükler kapsamındaki veriler mevzuatta belirtilen süreler boyunca saklanmaya devam edebilir.",
    },
    {
      title: "6. Kullanıcı Hakları",
      icon: "⚖️",
      text: "KVKK kapsamında aşağıdaki haklara sahipsinizdir: Kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenen veriler hakkında bilgi talep etme, verilerinizin düzeltilmesini veya silinmesini isteme, veri işlemeye itiraz etme hakkı. Bu haklarınızı kullanmak için destek@sohbetix.com adresine yazabilirsiniz.",
    },
    {
      title: "7. İletişim",
      icon: "📧",
      text: "Gizlilik politikamız hakkında sorularınız için sohbetix.iletisim@gmail.com adresine ulaşabilirsiniz. Gizlilik ihlali şüphesi durumunda lütfen derhal bizimle iletişime geçin. Politika değişiklikleri bu sayfa üzerinden duyurulacaktır.",
    },
  ] : isRu ? [
    { title: "1. Сбор персональных данных", icon: "🔐", text: "Sohbetix может собирать следующие персональные данные: при входе через Google — ваше имя, адрес электронной почты и фотография профиля. Сообщения в чате, даты входа и IP-адрес хранятся в целях безопасности. История транзакций с золотом и данные аккаунта хранятся в защищённой базе данных." },
    { title: "2. Использование данных", icon: "📊", text: "Собранные данные используются исключительно для предоставления услуг, обеспечения безопасности аккаунта и улучшения пользовательского опыта. Ваши данные ни при каких условиях не передаются третьим лицам в коммерческих целях." },
    { title: "3. Файлы cookie", icon: "🍪", text: "Sohbetix использует защищённые HTTP-файлы cookie для управления сессиями. Эти файлы cookie используются только для идентификации пользователя." },
    { title: "4. Безопасность данных", icon: "🛡️", text: "Все данные передаются по зашифрованным соединениям (HTTPS/TLS). Доступ к базе данных ограничен и осуществляется через защищённые серверы." },
    { title: "5. Срок хранения данных", icon: "📅", text: "Ваши данные хранятся пока ваш аккаунт активен. При удалении аккаунта данные удаляются в течение 30 дней." },
    { title: "6. Права пользователей", icon: "⚖️", text: "Вы имеете право на доступ, исправление и удаление ваших персональных данных. Для этого напишите на support@sohbetix.com." },
    { title: "7. Контакты", icon: "📧", text: "По вопросам конфиденциальности обращайтесь на sohbetix.iletisim@gmail.com." },
  ] : [
    { title: "1. Collection of Personal Data", icon: "🔐", text: "Sohbetix may collect the following personal data: when logging in with Google — your name, email address and profile photo. Chat messages, login dates and IP address are stored for security purposes." },
    { title: "2. Use of Data", icon: "📊", text: "Collected data is used solely to provide the service, protect account security, and improve user experience. Your data is never shared with third parties for commercial purposes." },
    { title: "3. Cookies", icon: "🍪", text: "Sohbetix uses secure HTTP cookies for session management. These cookies are only used to identify you and maintain your secure session." },
    { title: "4. Data Security", icon: "🛡️", text: "All data is transmitted over encrypted connections (HTTPS/TLS). Database access is restricted to secure servers." },
    { title: "5. Data Retention", icon: "📅", text: "Your data is retained as long as your account is active. Upon account deletion, your data will be removed within 30 days." },
    { title: "6. User Rights", icon: "⚖️", text: "You have the right to access, correct, and delete your personal data. Contact support@sohbetix.com to exercise these rights." },
    { title: "7. Contact", icon: "📧", text: "For privacy questions, contact sohbetix.iletisim@gmail.com." },
  ];

  const title = isTr ? "Gizlilik Politikası" : isRu ? "Политика конфиденциальности" : "Privacy Policy";
  const lastUpdated = isTr ? "Son güncelleme: 16 Mayıs 2026" : isRu ? "Последнее обновление: 16 мая 2026" : "Last updated: May 16, 2026";

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 4000, background: "white", display: "flex", flexDirection: "column", fontFamily: "system-ui,sans-serif", overflowY: "auto" }}>
      <div style={{ background: blue, height: "4px", flexShrink: 0 }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px", borderBottom: "1px solid #eee", flexShrink: 0 }}>
        <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>Sohbetix</span>
        <button onClick={onClose} style={{ background: "none", border: "none", fontSize: "22px", cursor: "pointer", color: "#666" }}>✕</button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "0 0 40px" }}>
        {/* Hero */}
        <div style={{ background: `linear-gradient(135deg, ${blue} 0%, #1557b0 100%)`, padding: "40px 24px", textAlign: "center", color: "white" }}>
          <div style={{ fontSize: "48px", marginBottom: "12px" }}>🔒</div>
          <h1 style={{ margin: 0, fontSize: "26px", fontWeight: 700 }}>{title}</h1>
          <p style={{ margin: "8px 0 0", opacity: 0.85, fontSize: "14px" }}>{lastUpdated}</p>
        </div>

        <div style={{ maxWidth: "560px", margin: "0 auto", padding: "24px 20px" }}>
          {/* Intro box */}
          <div style={{ background: "#e8f4fc", borderRadius: "10px", padding: "18px 20px", marginBottom: "28px", fontSize: "15px", color: "#333", lineHeight: 1.65, borderLeft: `4px solid ${blue}` }}>
            {isTr
              ? "Bu gizlilik politikası, Sohbetix platformunun kullanıcı verilerini nasıl topladığını, kullandığını ve koruduğunu açıklamaktadır. Hizmetimizi kullanarak bu politikayı kabul etmiş sayılırsınız."
              : isRu
              ? "Настоящая политика конфиденциальности объясняет, как платформа Sohbetix собирает, использует и защищает данные пользователей."
              : "This privacy policy explains how the Sohbetix platform collects, uses, and protects user data. By using our service, you agree to this policy."}
          </div>

          {sections.map((s) => (
            <div key={s.title} style={{ marginBottom: "24px", background: "#f9f9f9", borderRadius: "10px", padding: "18px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                <span style={{ fontSize: "22px" }}>{s.icon}</span>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#222" }}>{s.title}</h3>
              </div>
              <p style={{ margin: 0, fontSize: "14px", color: "#444", lineHeight: 1.7 }}>{s.text}</p>
            </div>
          ))}

          <div style={{ textAlign: "center", padding: "20px", background: "#f0f4ff", borderRadius: "10px", fontSize: "14px", color: "#555" }}>
            📧 <strong>sohbetix.iletisim@gmail.com</strong>
          </div>
        </div>
      </div>

      <div style={{ borderTop: "1px solid #eee", padding: "12px 20px", background: "#fafafa", flexShrink: 0, textAlign: "center", fontSize: "12px", color: "#aaa" }}>
        © 2026 Sohbetix
      </div>
    </div>
  );
}
