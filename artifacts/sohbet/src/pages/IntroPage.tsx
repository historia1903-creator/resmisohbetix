import Header from "@/components/Header";

export default function IntroPage() {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      <div className="flex-1 overflow-y-auto p-4">
        <h1 className="text-xl font-bold text-purple-700 mb-4">Site Tanıtımı</h1>
        <div className="bg-white rounded-lg border border-gray-200 p-4 max-w-2xl mx-auto text-sm text-gray-700 space-y-4">
          <div className="flex justify-center gap-3 py-4">
            <span className="text-4xl">🇹🇷</span>
            <span className="text-4xl">🇹🇷</span>
            <span className="text-4xl">🇹🇷</span>
          </div>
          <p className="text-center font-bold text-purple-700 text-base">SohbetAbi</p>
          <p>SohbetAbi, Türk kullanıcılar için tasarlanmış ücretsiz bir çevrimiçi sohbet platformudur. Anlık mesajlaşma özelliğiyle insanları bir araya getirir.</p>
          <p>Platformumuzda misafir olarak veya hesabınızla giriş yaparak sohbet odalarına katılabilir, yeni arkadaşlar edinebilir ve keyifli sohbetler yapabilirsiniz.</p>
          <p>SohbetAbi, güvenli ve eğlenceli bir sohbet ortamı sunmayı hedeflemektedir. Moderatör ekibimiz 7/24 platformu denetlemektedir.</p>
          <div className="bg-purple-50 rounded p-3 border border-purple-100">
            <p className="font-bold text-purple-800">Özellikler:</p>
            <ul className="mt-2 space-y-1 list-disc list-inside text-gray-700">
              <li>Anlık sohbet odaları</li>
              <li>Online kullanıcı listesi</li>
              <li>Misafir girişi</li>
              <li>Mobil uyumlu tasarım</li>
              <li>Türkçe arayüz</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
