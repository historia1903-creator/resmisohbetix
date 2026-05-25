import { useState, useEffect, useRef } from "react";

interface Props {
  onClose: () => void;
}

interface YtItem {
  videoId: string;
  title: string;
  channel: string;
  publishedAt: string;
  thumbnail: string;
  views: string;
  duration: string;
}

// Parse ISO 8601 duration (PT1H2M30S → "1:02:30")
function parseDuration(iso: string): string {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso);
  if (!m) return "";
  const h = parseInt(m[1] ?? "0", 10);
  const min = parseInt(m[2] ?? "0", 10);
  const s = parseInt(m[3] ?? "0", 10);
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${min}:${String(s).padStart(2, "0")}`;
}

// Format view count (1234567 → "1.2M görüntüleme")
function formatViews(viewsStr: string): string {
  const n = parseInt(viewsStr, 10);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M görüntüleme`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}B görüntüleme`;
  return `${n} görüntüleme`;
}

// Relative time (e.g. "3 gün önce")
function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Date.now() - t;
  const day = 86_400_000;
  if (diff < day) return "Bugün";
  const days = Math.floor(diff / day);
  if (days < 7) return `${days} gün önce`;
  if (days < 30) return `${Math.floor(days / 7)} hafta önce`;
  if (days < 365) return `${Math.floor(days / 30)} ay önce`;
  return `${Math.floor(days / 365)} yıl önce`;
}

export function YouTubePanel({ onClose }: Props) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<YtItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<YtItem | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Load trending on mount
  useEffect(() => {
    void loadTrending();
    setTimeout(() => searchInputRef.current?.focus(), 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadTrending = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/youtube/trending", { credentials: "include" });
      const d = (await r.json()) as { items?: YtItem[]; error?: string };
      if (!r.ok) { setError(d.error ?? "Trend yüklenemedi."); return; }
      setItems(d.items ?? []);
    } catch {
      setError("Bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  };

  const doSearch = async () => {
    const q = query.trim();
    if (!q) { void loadTrending(); return; }
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`, { credentials: "include" });
      const d = (await r.json()) as { items?: YtItem[]; error?: string };
      if (!r.ok) { setError(d.error ?? "Arama başarısız."); return; }
      setItems(d.items ?? []);
    } catch {
      setError("Bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 4000,
      display: "flex", flexDirection: "column",
      background: "#0f0f0f",
    }}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center", gap: "10px",
        background: "#212121", padding: "8px 12px", flexShrink: 0,
        borderBottom: "1px solid #303030",
      }}>
        <button
          onClick={() => playing ? setPlaying(null) : onClose()}
          title={playing ? "Geri" : "Kapat"}
          style={{
            background: "transparent", border: "none", color: "white",
            fontSize: "22px", cursor: "pointer", padding: "4px 8px",
            display: "flex", alignItems: "center",
          }}
        >
          {playing ? "←" : "✕"}
        </button>

        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <svg width="28" height="20" viewBox="0 0 28 20" fill="none">
            <rect width="28" height="20" rx="4" fill="#FF0000"/>
            <path d="M11.2 14.3V5.7L19.6 10L11.2 14.3Z" fill="white"/>
          </svg>
          <span style={{ color: "white", fontWeight: 700, fontSize: "16px", letterSpacing: "0.3px" }}>YouTube</span>
        </div>

        {/* Search input (hide while playing) */}
        {!playing && (
          <div style={{
            flex: 1, marginLeft: "8px",
            display: "flex", alignItems: "center",
            background: "#121212", border: "1px solid #303030", borderRadius: "20px",
            overflow: "hidden",
          }}>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Ara"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doSearch()}
              style={{
                flex: 1, background: "transparent", border: "none", outline: "none",
                color: "white", padding: "8px 14px", fontSize: "14px",
              }}
            />
            <button
              onClick={doSearch}
              title="Ara"
              style={{
                background: "#303030", border: "none", color: "white",
                padding: "8px 14px", cursor: "pointer", borderLeft: "1px solid #303030",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
              </svg>
            </button>
          </div>
        )}

        {playing && (
          <div style={{ flex: 1, color: "white", fontSize: "14px", fontWeight: 600,
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {playing.title}
          </div>
        )}
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: "auto", background: "#0f0f0f" }}>
        {playing ? (
          /* ── Player view ── */
          <div>
            <div style={{ position: "relative", width: "100%", paddingBottom: "56.25%", background: "black" }}>
              <iframe
                src={`https://www.youtube.com/embed/${playing.videoId}?autoplay=1&rel=0`}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none" }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                title={playing.title}
              />
            </div>
            <div style={{ padding: "14px 16px", color: "white" }}>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 600, lineHeight: 1.3 }}>
                {playing.title}
              </h3>
              <p style={{ margin: "6px 0 0", color: "#aaa", fontSize: "13px" }}>
                {playing.channel}
                {playing.views && <> · {formatViews(playing.views)}</>}
                {playing.publishedAt && <> · {relativeTime(playing.publishedAt)}</>}
              </p>
            </div>
          </div>
        ) : (
          /* ── List view ── */
          <>
            {loading && (
              <p style={{ textAlign: "center", color: "#aaa", padding: "30px", fontSize: "14px" }}>
                Yükleniyor...
              </p>
            )}
            {error && (
              <p style={{ textAlign: "center", color: "#ff6b6b", padding: "30px", fontSize: "14px" }}>
                {error}
              </p>
            )}
            {!loading && !error && items.length === 0 && (
              <p style={{ textAlign: "center", color: "#aaa", padding: "30px", fontSize: "14px" }}>
                Sonuç bulunamadı.
              </p>
            )}
            {!loading && items.map((it) => (
              <div
                key={it.videoId}
                onClick={() => setPlaying(it)}
                style={{
                  cursor: "pointer", borderBottom: "1px solid #1a1a1a",
                  paddingBottom: "12px", marginBottom: "4px",
                }}
              >
                {/* Thumbnail */}
                <div style={{ position: "relative", width: "100%", paddingBottom: "56.25%", background: "#222", overflow: "hidden" }}>
                  <img
                    src={it.thumbnail}
                    alt={it.title}
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                    loading="lazy"
                  />
                  {it.duration && (
                    <span style={{
                      position: "absolute", bottom: "6px", right: "6px",
                      background: "rgba(0,0,0,0.85)", color: "white",
                      padding: "1px 5px", borderRadius: "3px",
                      fontSize: "11px", fontWeight: 600,
                    }}>
                      {parseDuration(it.duration)}
                    </span>
                  )}
                </div>
                {/* Info */}
                <div style={{ padding: "10px 12px 0", color: "white" }}>
                  <p style={{
                    margin: 0, fontSize: "14px", fontWeight: 600, lineHeight: 1.3,
                    display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                  }}>
                    {it.title}
                  </p>
                  <p style={{ margin: "4px 0 0", color: "#aaa", fontSize: "12px" }}>
                    {it.channel}
                    {it.views && <> · {formatViews(it.views)}</>}
                    {it.publishedAt && <> · {relativeTime(it.publishedAt)}</>}
                  </p>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
