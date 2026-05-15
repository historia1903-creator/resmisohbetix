import Header from "@/components/Header";

const rules = [
  "Sohbet odalarında hakaret, küfür ve argo kullanmak kesinlikle yasaktır.",
  "Siyasi tartışmalar ve provokasyon yasaktır.",
  "Reklam, spam ve flood yapmak yasaktır.",
  "Kişisel bilgileri (telefon, adres vb.) paylaşmak yasaktır.",
  "Başkalarının haklarına saygı gösterin.",
  "Cinsel içerikli paylaşımlar kesinlikle yasaktır.",
  "Yaş sınırı: 18 yaş ve üzeri kullanıcılar için tasarlanmıştır.",
  "Moderatörlerin uyarılarına uymak zorunludur.",
  "Birden fazla hesap açmak yasaktır.",
  "Kuralları ihlal edenler uyarısız banlanacaktır.",
];

export default function RulesPage() {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      <div className="flex-1 overflow-y-auto p-4">
        <h1 className="text-xl font-bold text-purple-700 mb-4">Kurallar</h1>
        <div className="bg-white rounded-lg border border-gray-200 p-4 max-w-2xl mx-auto">
          <ol className="space-y-3">
            {rules.map((rule, i) => (
              <li key={i} className="flex gap-3 text-sm text-gray-700">
                <span className="font-bold text-purple-600 flex-shrink-0">{i + 1}.</span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
