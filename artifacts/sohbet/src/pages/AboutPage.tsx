import Header from "@/components/Header";

export default function AboutPage() {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      <div className="flex-1 overflow-y-auto p-4">
        <h1 className="text-xl font-bold text-purple-700 mb-4">Hakkımızda</h1>
        <div className="bg-white rounded-lg border border-gray-200 p-4 max-w-2xl mx-auto text-sm text-gray-700 space-y-4">
          <p>SohbetAbi, Türkiye'nin önde gelen çevrimiçi sohbet platformlarından biridir. Kullanıcılarımıza güvenli, eğlenceli ve kaliteli bir sohbet ortamı sunmak amacıyla kurulmuştur.</p>
          <p>Platformumuz, her yaştan ve her kesimden insanın bir araya gelebileceği, samimi sohbetler yapabileceği bir ortam sunmaktadır.</p>
          <div className="bg-purple-50 border border-purple-100 rounded p-4">
            <p className="font-bold text-purple-800 mb-2">Misyonumuz</p>
            <p>İnsanları birbirine bağlamak, yeni arkadaşlıklar kurulmasına zemin hazırlamak ve çevrimiçi iletişimi güvenli ve eğlenceli kılmak.</p>
          </div>
          <div className="bg-blue-50 border border-blue-100 rounded p-4">
            <p className="font-bold text-blue-800 mb-2">Vizyonumuz</p>
            <p>Türkiye'nin en büyük ve en güvenilir çevrimiçi sohbet topluluğu olmak.</p>
          </div>
          <p className="text-center text-gray-500 text-xs pt-2">
            © 2024 SohbetAbi — Tüm hakları saklıdır.
          </p>
        </div>
      </div>
    </div>
  );
}
