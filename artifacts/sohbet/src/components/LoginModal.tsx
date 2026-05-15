import { useState } from "react";

interface LoginModalProps {
  onClose: () => void;
  onJoin: (username: string) => void;
}

export default function LoginModal({ onClose, onJoin }: LoginModalProps) {
  const [guestName, setGuestName] = useState("");
  const [notRobot, setNotRobot] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleJoin = async () => {
    if (!guestName.trim()) {
      setError("Lütfen bir misafir adı girin.");
      return;
    }
    if (!notRobot) {
      setError("Lütfen robot olmadığınızı onaylayın.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await onJoin(guestName.trim());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <div className="modal-header">
          <span>Çata giriş</span>
          <button onClick={onClose} className="text-white/80 hover:text-white text-xl leading-none">✕</button>
        </div>

        <div className="p-5">
          <p className="font-bold text-gray-800 mb-3">Hesapla giriş yap</p>

          <div className="flex items-center gap-3 mb-4">
            <button className="flex items-center justify-center w-10 h-10 border border-gray-300 rounded-full hover:bg-gray-50 transition-colors text-gray-600 font-bold text-sm">
              @
            </button>
            <button
              className="flex items-center justify-center w-10 h-10 border border-gray-300 rounded-full hover:bg-gray-50 transition-colors"
              title="Google ile giriş"
            >
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            </button>
            <button className="flex items-center justify-center w-10 h-10 border border-gray-300 rounded-full hover:bg-gray-50 transition-colors text-gray-500">
              ···
            </button>
          </div>

          <div className="relative flex items-center mb-4">
            <div className="flex-1 border-t border-gray-200"></div>
            <span className="px-3 text-gray-400 text-sm">veya</span>
            <div className="flex-1 border-t border-gray-200"></div>
          </div>

          <p className="font-bold text-gray-800 mb-2">Misafir girişi</p>

          <input
            type="text"
            placeholder="Misafir adı"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm outline-none focus:border-purple-500 mb-3 transition-colors"
            maxLength={20}
          />

          <label className="flex items-center gap-2 cursor-pointer mb-4">
            <input
              type="checkbox"
              checked={notRobot}
              onChange={(e) => setNotRobot(e.target.checked)}
              className="w-4 h-4 border-gray-400 rounded"
            />
            <span className="font-bold text-gray-800">Ben robot değilim</span>
          </label>

          {error && (
            <p className="text-red-600 text-sm mb-3">{error}</p>
          )}

          <button
            onClick={handleJoin}
            disabled={loading}
            className="w-full py-2.5 rounded font-bold text-white text-sm transition-opacity"
            style={{ background: "linear-gradient(135deg, #00aadd, #0088bb)" }}
          >
            {loading ? "Giriliyor..." : "Chata girin"}
          </button>

          <p className="text-center text-xs text-gray-500 mt-3">
            By using this platform, you agree to our{" "}
            <a href="/gizlilik-politikasi" className="text-blue-600 hover:underline">privacy policy</a>
            {" "}and{" "}
            <a href="/kullanim-sozlesmesi" className="text-blue-600 hover:underline">terms of service</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
