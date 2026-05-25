import { Router, type Request, type Response } from "express";

const router = Router();

interface YtSearchItem {
  id: { kind: string; videoId?: string; channelId?: string; playlistId?: string };
  snippet: {
    title: string;
    description: string;
    channelTitle: string;
    publishedAt: string;
    thumbnails: {
      default?: { url: string };
      medium?: { url: string };
      high?: { url: string };
    };
  };
}

interface YtSearchResponse {
  items: YtSearchItem[];
  nextPageToken?: string;
  error?: { message: string };
}

interface YtVideoItem {
  id: string;
  statistics?: { viewCount?: string };
  contentDetails?: { duration?: string };
}

interface YtVideosResponse {
  items: YtVideoItem[];
  error?: { message: string };
}

// ── GET /api/youtube/search?q=... ────────────────────────────────────────────
router.get("/youtube/search", async (req: Request, res: Response) => {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "YouTube API anahtarı yapılandırılmamış." });
    return;
  }

  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const pageToken = typeof req.query.pageToken === "string" ? req.query.pageToken : "";
  if (!q) {
    res.status(400).json({ error: "Arama terimi gerekli." });
    return;
  }

  try {
    const searchUrl = new URL("https://www.googleapis.com/youtube/v3/search");
    searchUrl.searchParams.set("part", "snippet");
    searchUrl.searchParams.set("type", "video");
    searchUrl.searchParams.set("maxResults", "20");
    searchUrl.searchParams.set("q", q);
    searchUrl.searchParams.set("key", apiKey);
    if (pageToken) searchUrl.searchParams.set("pageToken", pageToken);

    const sr = await fetch(searchUrl.toString());
    const sd = (await sr.json()) as YtSearchResponse;
    if (!sr.ok) {
      req.log.warn({ status: sr.status, error: sd.error }, "YouTube search failed");
      res.status(sr.status).json({ error: sd.error?.message ?? "Arama başarısız." });
      return;
    }

    const videoIds = sd.items.map((i) => i.id.videoId).filter((v): v is string => !!v);

    // Fetch view counts + durations
    let statsMap: Record<string, { views: string; duration: string }> = {};
    if (videoIds.length > 0) {
      const vUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
      vUrl.searchParams.set("part", "statistics,contentDetails");
      vUrl.searchParams.set("id", videoIds.join(","));
      vUrl.searchParams.set("key", apiKey);
      const vr = await fetch(vUrl.toString());
      const vd = (await vr.json()) as YtVideosResponse;
      if (vr.ok) {
        for (const v of vd.items) {
          statsMap[v.id] = {
            views: v.statistics?.viewCount ?? "0",
            duration: v.contentDetails?.duration ?? "PT0S",
          };
        }
      }
    }

    const items = sd.items
      .filter((i) => i.id.videoId)
      .map((i) => {
        const id = i.id.videoId!;
        return {
          videoId: id,
          title: i.snippet.title,
          channel: i.snippet.channelTitle,
          publishedAt: i.snippet.publishedAt,
          thumbnail:
            i.snippet.thumbnails.medium?.url ??
            i.snippet.thumbnails.high?.url ??
            i.snippet.thumbnails.default?.url ??
            "",
          views: statsMap[id]?.views ?? "0",
          duration: statsMap[id]?.duration ?? "PT0S",
        };
      });

    res.json({ items, nextPageToken: sd.nextPageToken ?? null });
  } catch (err) {
    req.log.error({ err }, "YouTube search exception");
    res.status(500).json({ error: "YouTube aramasında hata oluştu." });
  }
});

// ── GET /api/youtube/trending ── default videos when panel opens ─────────────
router.get("/youtube/trending", async (req: Request, res: Response) => {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "YouTube API anahtarı yapılandırılmamış." });
    return;
  }

  try {
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,statistics,contentDetails");
    url.searchParams.set("chart", "mostPopular");
    url.searchParams.set("regionCode", "TR");
    url.searchParams.set("maxResults", "20");
    url.searchParams.set("key", apiKey);

    const r = await fetch(url.toString());
    const d = (await r.json()) as {
      items: Array<{
        id: string;
        snippet: {
          title: string;
          channelTitle: string;
          publishedAt: string;
          thumbnails: {
            default?: { url: string };
            medium?: { url: string };
            high?: { url: string };
          };
        };
        statistics?: { viewCount?: string };
        contentDetails?: { duration?: string };
      }>;
      error?: { message: string };
    };

    if (!r.ok) {
      req.log.warn({ status: r.status, error: d.error }, "YouTube trending failed");
      res.status(r.status).json({ error: d.error?.message ?? "Trend yüklenemedi." });
      return;
    }

    const items = d.items.map((v) => ({
      videoId: v.id,
      title: v.snippet.title,
      channel: v.snippet.channelTitle,
      publishedAt: v.snippet.publishedAt,
      thumbnail:
        v.snippet.thumbnails.medium?.url ??
        v.snippet.thumbnails.high?.url ??
        v.snippet.thumbnails.default?.url ??
        "",
      views: v.statistics?.viewCount ?? "0",
      duration: v.contentDetails?.duration ?? "PT0S",
    }));

    res.json({ items, nextPageToken: null });
  } catch (err) {
    req.log.error({ err }, "YouTube trending exception");
    res.status(500).json({ error: "YouTube trendlerinde hata oluştu." });
  }
});

export default router;
