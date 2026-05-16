interface TermsModalProps {
  onClose: () => void;
  lang?: string;
}

export default function TermsModal({ onClose, lang = "tr" }: TermsModalProps) {
  const isTr = lang !== "en" && lang !== "ru";
  const isRu = lang === "ru";
  const orange = "#e67e00";

  const sections = isTr ? [
    { title: "1. Hizmet Koşullarının Kabulü", icon: "📋", text: "Sohbetix platformunu kullanarak aşağıdaki kullanım koşullarını kabul etmiş sayılırsınız. Bu koşulları kabul etmiyorsanız hizmeti kullanmayınız. Sohbetix, bu koşulları önceden haber vermeksizin değiştirme hakkını saklı tutar." },
    { title: "2. Hesap Oluşturma ve Güvenlik", icon: "👤", text: "Sohbetix'e Google hesabınızla giriş yaparak hesap oluşturabilirsiniz. Hesabınızın güvenliğinden siz sorumlusunuz. Hesabınızı üçüncü şahıslara devredemez veya paylaşamazsınız. Şüpheli etkinlik tespit etmeniz durumunda derhal bizimle iletişime geçiniz." },
    { title: "3. Kabul Edilemez Kullanım", icon: "🚫", text: "Aşağıdaki kullanımlar kesinlikle yasaktır: hakaret, iftira veya nefret söylemi içeren mesajlar; başkalarını taciz etme veya tehdit etme; sahte kimlik oluşturma; spam veya reklam içerikli mesaj gönderme; sistemi kötüye kullanmaya yönelik her türlü eylem. Bu kurallara uymayan kullanıcılar kalıcı olarak yasaklanabilir." },
    { title: "4. Altın (🪙) Sistemi", icon: "🪙", text: "Sohbetix altın sistemi sanal bir değer transferi aracıdır. Altın satın alma işlemleri Havale/EFT yöntemiyle gerçekleştirilir. Tüm altın transferlerinde %3 komisyon uygulanır. Satın alınan altınlar iade edilmez. Altın işlemlerinden doğan anlaşmazlıklar için müşteri hizmetlerimizle iletişime geçiniz." },
    { title: "5. İçerik Hakları", icon: "©️", text: "Sohbetix platformunda paylaşılan içeriklerden kullanıcılar sorumludur. Telif hakkı ihlali içeren içerikler kaldırılacaktır. Sohbetix, içerikleri moderasyon amacıyla inceleme hakkını saklı tutar." },
    { title: "6. Hizmet Kesintileri", icon: "⚡", text: "Sohbetix, planlı bakım çalışmaları veya teknik sorunlar nedeniyle zaman zaman kesintiye uğrayabilir. Bu tür kesintiler için önceden bildirim yapılmaya çalışılacaktır. Hizmet kesintilerinden doğan zararlardan Sohbetix sorumlu tutulamaz." },
    { title: "7. Sorumluluk Sınırlaması", icon: "⚖️", text: "Sohbetix, kullanıcılar arasında gerçekleşen iletişimlerden, kullanıcı kaynaklı içeriklerden veya üçüncü taraf hizmetlerin kullanımından doğan zararlardan sorumlu değildir. Platform 'olduğu gibi' sunulmaktadır." },
    { title: "8. Hesap Feshi", icon: "🔒", text: "Sohbetix, kullanım koşullarını ihlal eden kullanıcıların hesaplarını önceden bildirim yapmaksızın askıya alma veya kalıcı olarak silme hakkını saklı tutar. Kullanıcı da istediği zaman hesabını silebilir." },
  ] : isRu ? [
    { title: "1. Принятие условий", icon: "📋", text: "Используя платформу Sohbetix, вы соглашаетесь с настоящими условиями использования. Если вы не согласны с условиями, не используйте сервис." },
    { title: "2. Создание аккаунта", icon: "👤", text: "Вы можете создать аккаунт, войдя через Google. Вы несёте ответственность за безопасность своего аккаунта." },
    { title: "3. Запрещённое использование", icon: "🚫", text: "Запрещается: оскорбления, угрозы, преследование, создание фальшивых личностей, спам. Нарушители могут быть заблокированы навсегда." },
    { title: "4. Система золота (🪙)", icon: "🪙", text: "Система золота Sohbetix — инструмент виртуального перевода ценности. При всех переводах золота взимается комиссия 3%. Купленное золото не возвращается." },
    { title: "5. Права на контент", icon: "©️", text: "Пользователи несут ответственность за публикуемый контент. Контент, нарушающий авторские права, будет удалён." },
    { title: "6. Перебои в работе", icon: "⚡", text: "Sohbetix может периодически прерываться из-за технических работ. Sohbetix не несёт ответственности за убытки, связанные с перебоями." },
    { title: "7. Ограничение ответственности", icon: "⚖️", text: "Sohbetix не несёт ответственности за ущерб, возникший в результате общения между пользователями. Платформа предоставляется «как есть»." },
    { title: "8. Прекращение действия аккаунта", icon: "🔒", text: "Sohbetix оставляет за собой право заблокировать или удалить аккаунт без предупреждения в случае нарушения правил." },
  ] : [
    { title: "1. Acceptance of Terms", icon: "📋", text: "By using the Sohbetix platform, you agree to these terms of use. If you do not agree, please do not use the service." },
    { title: "2. Account Creation", icon: "👤", text: "You can create an account by signing in with Google. You are responsible for the security of your account." },
    { title: "3. Prohibited Use", icon: "🚫", text: "The following are strictly prohibited: harassment, threats, hate speech, fake identities, spam. Violators may be permanently banned." },
    { title: "4. Gold (🪙) System", icon: "🪙", text: "The Sohbetix gold system is a virtual value transfer tool. A 3% commission applies to all gold transfers. Purchased gold is non-refundable." },
    { title: "5. Content Rights", icon: "©️", text: "Users are responsible for content they share. Copyright-infringing content will be removed." },
    { title: "6. Service Interruptions", icon: "⚡", text: "Sohbetix may occasionally experience downtime. Sohbetix is not liable for damages resulting from interruptions." },
    { title: "7. Limitation of Liability", icon: "⚖️", text: "Sohbetix is not responsible for damages arising from user communications. The platform is provided 'as is'." },
    { title: "8. Account Termination", icon: "🔒", text: "Sohbetix reserves the right to suspend or delete accounts without notice for violations of these terms." },
  ];

  const title = isTr ? "Kullanım Koşulları" : isRu ? "Условия использования" : "Terms of Use";
  const lastUpdated = isTr ? "Son güncelleme: 16 Mayıs 2026" : isRu ? "Последнее обновление: 16 мая 2026" : "Last updated: May 16, 2026";

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 4000, background: "white", display: "flex", flexDirection: "column", fontFamily: "system-ui,sans-serif", overflowY: "auto" }}>
      <div style={{ background: orange, height: "4px", flexShrink: 0 }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px", borderBottom: "1px solid #eee", flexShrink: 0 }}>
        <span style={{ fontWeight: 700, fontSize: "18px", color: "#333" }}>Sohbetix</span>
        <button onClick={onClose} style={{ background: "none", border: "none", fontSize: "22px", cursor: "pointer", color: "#666" }}>✕</button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "0 0 40px" }}>
        <div style={{ background: `linear-gradient(135deg, ${orange} 0%, #b35900 100%)`, padding: "40px 24px", textAlign: "center", color: "white" }}>
          <div style={{ fontSize: "48px", marginBottom: "12px" }}>📜</div>
          <h1 style={{ margin: 0, fontSize: "26px", fontWeight: 700 }}>{title}</h1>
          <p style={{ margin: "8px 0 0", opacity: 0.85, fontSize: "14px" }}>{lastUpdated}</p>
        </div>

        <div style={{ maxWidth: "560px", margin: "0 auto", padding: "24px 20px" }}>
          <div style={{ background: "#fff8e1", borderRadius: "10px", padding: "18px 20px", marginBottom: "28px", fontSize: "15px", color: "#333", lineHeight: 1.65, borderLeft: `4px solid ${orange}` }}>
            {isTr
              ? "Bu kullanım koşulları, Sohbetix platformunu kullanımınıza ilişkin hak ve sorumluluklarınızı düzenlemektedir. Lütfen dikkatlice okuyunuz."
              : isRu
              ? "Настоящие условия использования регулируют ваши права и обязанности при использовании платформы Sohbetix."
              : "These terms of use govern your rights and responsibilities when using the Sohbetix platform. Please read carefully."}
          </div>

          {sections.map((s) => (
            <div key={s.title} style={{ marginBottom: "24px", background: "#fafafa", borderRadius: "10px", padding: "18px 20px", borderLeft: `3px solid ${orange}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                <span style={{ fontSize: "22px" }}>{s.icon}</span>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#222" }}>{s.title}</h3>
              </div>
              <p style={{ margin: 0, fontSize: "14px", color: "#444", lineHeight: 1.7 }}>{s.text}</p>
            </div>
          ))}

          <div style={{ textAlign: "center", padding: "20px", background: "#fff3e0", borderRadius: "10px", fontSize: "14px", color: "#555" }}>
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
