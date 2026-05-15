import Header from "@/components/Header";

export default function TermsPage() {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      <div className="flex-1 overflow-y-auto p-4">
        <h1 className="text-xl font-bold text-purple-700 mb-4">Kullanım Sözleşmesi</h1>
        <div className="bg-white rounded-lg border border-gray-200 p-4 max-w-2xl mx-auto space-y-4 text-sm text-gray-700">
          <section>
            <h2 className="font-bold text-gray-900 mb-2">1. Genel Hükümler</h2>
            <p>SohbetAbi platformunu kullanarak bu kullanım sözleşmesini kabul etmiş sayılırsınız. Platform, Türkiye Cumhuriyeti yasalarına tabidir.</p>
          </section>
          <section>
            <h2 className="font-bold text-gray-900 mb-2">2. Üyelik Koşulları</h2>
            <p>Platforma katılmak için 18 yaşını doldurmuş olmanız gerekmektedir. Gerçek olmayan kimlik bilgileri ile üyelik oluşturmak yasaktır.</p>
          </section>
          <section>
            <h2 className="font-bold text-gray-900 mb-2">3. Kullanım Kuralları</h2>
            <p>Platformu yasal amaçlar dışında kullanamazsınız. Hakaret, tehdit, iftira içeren içerik paylaşmak kesinlikle yasaktır.</p>
          </section>
          <section>
            <h2 className="font-bold text-gray-900 mb-2">4. Sorumluluk Reddi</h2>
            <p>SohbetAbi, kullanıcıların paylaştığı içeriklerden sorumlu değildir. Kullanıcılar kendi içeriklerinden tamamen sorumludur.</p>
          </section>
          <section>
            <h2 className="font-bold text-gray-900 mb-2">5. Değişiklikler</h2>
            <p>SohbetAbi, bu sözleşmeyi önceden bildirimde bulunmaksızın değiştirme hakkını saklı tutar.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
