import Header from "@/components/Header";

export default function PrivacyPage() {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      <div className="flex-1 overflow-y-auto p-4">
        <h1 className="text-xl font-bold text-purple-700 mb-4">Gizlilik Politikası</h1>
        <div className="bg-white rounded-lg border border-gray-200 p-4 max-w-2xl mx-auto space-y-4 text-sm text-gray-700">
          <section>
            <h2 className="font-bold text-gray-900 mb-2">Toplanan Bilgiler</h2>
            <p>Platform üzerinde kullanıcı adı ve sohbet mesajları gibi minimum düzeyde veri toplanmaktadır.</p>
          </section>
          <section>
            <h2 className="font-bold text-gray-900 mb-2">Bilgilerin Kullanımı</h2>
            <p>Toplanan veriler yalnızca platformun işlevselliği için kullanılmakta, üçüncü şahıslarla paylaşılmamaktadır.</p>
          </section>
          <section>
            <h2 className="font-bold text-gray-900 mb-2">Çerezler</h2>
            <p>Platform, oturum bilgilerini yönetmek için çerezler kullanabilir. Tarayıcı ayarlarından çerezleri devre dışı bırakabilirsiniz.</p>
          </section>
          <section>
            <h2 className="font-bold text-gray-900 mb-2">Veri Güvenliği</h2>
            <p>Kullanıcı verilerinin güvenliği için gerekli teknik önlemler alınmaktadır.</p>
          </section>
          <section>
            <h2 className="font-bold text-gray-900 mb-2">İletişim</h2>
            <p>Gizlilik politikası hakkında sorularınız için platform yöneticileriyle iletişime geçebilirsiniz.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
