import { useState, useEffect, useRef } from "react";

export interface YtItem {
  videoId: string;
  title: string;
  channel: string;
  publishedAt: string;
  thumbnail: string;
  views: string;
  duration: string;
}

interface Props {
  open: boolean;
  currentVideo: YtItem | null;
  onClosePanel: () => void;
  onPlay: (v: YtItem) => void;
  onStop: () => void;
  onExpand: () => void;
}

// Parse ISO 8601 duration
function parseDuration(iso: string): string {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso);
  if (!m) return "";
  const h = parseInt(m[1] ?? "0", 10);
  const min = parseInt(m[2] ?? "0", 10);
  const s = parseInt(m[3] ?? "0", 10);
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${min}:${String(s).padStart(2, "0")}`;
}

function formatViews(viewsStr: string): string {
  const n = parseInt(viewsStr, 10);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M görüntüleme`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}B görüntüleme`;
  return `${n} görüntüleme`;
}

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

export function YouTubePanel({ open, currentVideo, onClosePanel, onPlay, onStop, onExpand }: Props) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<YtItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Load trending on first panel open
  useEffect(() => {
    if (open && !loadedOnce) {
      void loadTrending();
      setLoadedOnce(true);
    }
    if (open && !currentVideo) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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

  // ── Persistent iframe — mounted whenever currentVideo is set ────────────────
  // Position/size changes based on `open` (full panel) vs mini-player
  // Using inline styles on container, iframe never re-mounts (audio persists)
  const playerContainerStyle: React.CSSProperties = currentVideo
    ? (open
      ? {
          // ── Full mode: top of panel, 16:9 aspect ──
          position: "fixed",
          top: "44px", // below header
          left: 0,
          right: 0,
          width: "100%",
          aspectRatio: "16 / 9",
          maxHeight: "50vh",
          zIndex: 6002,
          background: "black",
        }
      : {
          // ── Mini mode: bottom-right floating ──
          position: "fixed",
          bottom: "70px",
          right: "10px",
          width: "min(280px, 75vw)",
          aspectRatio: "16 / 9",
          zIndex: 5800,
          background: "black",
          borderRadius: "8px",
          overflow: "hidden",
          boxShadow: "0 8px 28px rgba(0,0,0,0.6), 0 0 0 2px rgba(255,0,0,0.6)",
        })
    : { display: "none" };

  return (
    <>
      {/* ── Persistent player iframe — only one instance, never re-mounts ── */}
      {currentVideo && (
        <div style={playerContainerStyle}>
          <iframe
            key={currentVideo.videoId}
            src={`https://www.youtube.com/embed/${currentVideo.videoId}?autoplay=1&rel=0`}
            style={{ width: "100%", height: "100%", border: "none", display: "block" }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            title={currentVideo.title}
          />
        </div>
      )}

      {/* ── Mini-player chrome (only when panel closed AND video playing) ── */}
      {!open && currentVideo && (
        <div
          style={{
            position: "fixed",
            bottom: "70px",
            right: "10px",
            width: "min(280px, 75vw)",
            zIndex: 5801,
            pointerEvents: "none", // chrome buttons get their own pointerEvents
          }}
        >
          {/* Spacer matching iframe height */}
          <div style={{ aspectRatio: "16 / 9" }} />
          {/* Title bar UNDER mini iframe */}
          <div
            style={{
              background: "#212121",
              borderRadius: "0 0 8px 8px",
              padding: "6px 8px 8px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              pointerEvents: "auto",
              boxShadow: "0 8px 28px rgba(0,0,0,0.6)",
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{
                margin: 0, color: "white", fontSize: "11px", fontWeight: 600,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}>
                {currentVideo.title}
              </p>
              <p style={{
                margin: 0, color: "#aaa", fontSize: "10px",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}>
                {currentVideo.channel}
              </p>
            </div>
            <button
              onClick={onExpand}
              title="Genişlet"
              style={{
                background: "rgba(255,255,255,0.1)", border: "none", color: "white",
                width: "26px", height: "26px", borderRadius: "4px", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
                <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/>
              </svg>
            </button>
            <button
              onClick={onStop}
              title="Kapat"
              style={{
                background: "rgba(255,0,0,0.7)", border: "none", color: "white",
                width: "26px", height: "26px", borderRadius: "4px", cursor: "pointer",
                fontSize: "16px", lineHeight: 1, flexShrink: 0,
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ── Full panel UI ── */}
      {open && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 6000,
          display: "flex", flexDirection: "column",
          background: "#0f0f0f",
        }}>
          {/* Header */}
          <div style={{
            display: "flex", alignItems: "center", gap: "10px",
            background: "#212121", padding: "8px 12px", flexShrink: 0,
            borderBottom: "1px solid #303030", height: "44px", boxSizing: "border-box",
          }}>
            <button
              onClick={onClosePanel}
              title="Sohbete dön"
              style={{
                background: "transparent", border: "none", color: "white",
                fontSize: "22px", cursor: "pointer", padding: "0 6px",
                display: "flex", alignItems: "center",
              }}
            >←</button>

            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <svg width="26" height="18" viewBox="0 0 28 20" fill="none">
                <rect width="28" height="20" rx="4" fill="#FF0000"/>
                <path d="M11.2 14.3V5.7L19.6 10L11.2 14.3Z" fill="white"/>
              </svg>
              <span style={{ color: "white", fontWeight: 700, fontSize: "15px" }}>YouTube</span>
            </div>

            {/* Search input */}
            <div style={{
              flex: 1, marginLeft: "6px",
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
                  color: "white", padding: "7px 12px", fontSize: "13px", minWidth: 0,
                }}
              />
              <button
                onClick={doSearch}
                title="Ara"
                style={{
                  background: "#303030", border: "none", color: "white",
                  padding: "7px 12px", cursor: "pointer", borderLeft: "1px solid #303030",
                  display: "flex", alignItems: "center",
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="white">
                  <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                </svg>
              </button>
            </div>

            {currentVideo && (
              <button
                onClick={onStop}
                title="Videoyu durdur"
                style={{
                  background: "rgba(255,0,0,0.7)", border: "none", color: "white",
                  padding: "6px 10px", borderRadius: "4px", cursor: "pointer",
                  fontSize: "12px", fontWeight: 600,
                }}
              >
                Durdur
              </button>
            )}
          </div>

          {/* Spacer for the absolutely-positioned player above the list */}
          {currentVideo && (
            <div style={{
              width: "100%", aspectRatio: "16 / 9", maxHeight: "50vh", flexShrink: 0,
            }} />
          )}

          {/* Video info — shown right below player when playing */}
          {currentVideo && (
            <div style={{
              padding: "10px 14px", color: "white", flexShrink: 0,
              borderBottom: "1px solid #1a1a1a", background: "#0f0f0f",
            }}>
              <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600, lineHeight: 1.3 }}>
                {currentVideo.title}
              </h3>
              <p style={{ margin: "4px 0 0", color: "#aaa", fontSize: "12px" }}>
                {currentVideo.channel}
                {currentVideo.views && <> · {formatViews(currentVideo.views)}</>}
                {currentVideo.publishedAt && <> · {relativeTime(currentVideo.publishedAt)}</>}
              </p>
            </div>
          )}

          {/* Search/list area */}
          <div style={{ flex: 1, overflowY: "auto", background: "#0f0f0f" }}>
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
            {!loading && items.map((it) => {
              const isActive = currentVideo?.videoId === it.videoId;
              return (
                <div
                  key={it.videoId}
                  onClick={() => onPlay(it)}
                  style={{
                    cursor: "pointer", borderBottom: "1px solid #1a1a1a",
                    paddingBottom: "12px", marginBottom: "4px",
                    background: isActive ? "rgba(255,0,0,0.08)" : "transparent",
                  }}
                >
                  {/* Thumbnail row */}
                  <div style={{ display: "flex", gap: "10px", padding: "8px 10px" }}>
                    <div style={{
                      position: "relative", width: "160px", flexShrink: 0,
                      aspectRatio: "16 / 9", background: "#222", overflow: "hidden", borderRadius: "4px",
                    }}>
                      <img
                        src={it.thumbnail}
                        alt={it.title}
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        loading="lazy"
                      />
                      {it.duration && (
                        <span style={{
                          position: "absolute", bottom: "4px", right: "4px",
                          background: "rgba(0,0,0,0.85)", color: "white",
                          padding: "1px 5px", borderRadius: "3px",
                          fontSize: "10px", fontWeight: 600,
                        }}>
                          {parseDuration(it.duration)}
                        </span>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0, color: "white" }}>
                      <p style={{
                        margin: 0, fontSize: "13px", fontWeight: 600, lineHeight: 1.3,
                        display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}>
                        {it.title}
                      </p>
                      <p style={{ margin: "4px 0 0", color: "#aaa", fontSize: "11px" }}>
                        {it.channel}
                      </p>
                      <p style={{ margin: "2px 0 0", color: "#aaa", fontSize: "11px" }}>
                        {it.views && formatViews(it.views)}
                        {it.views && it.publishedAt && " · "}
                        {it.publishedAt && relativeTime(it.publishedAt)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
