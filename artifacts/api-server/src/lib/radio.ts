import { logger } from "./logger";

const FALLBACK_URLS = [
  "https://listen.powerapp.com.tr/powert%C3%BCrk/mp3-128/icecast.audio",
  "https://playerservices.streamtheworld.com/api/livestream-redirect/KRALFM_SC",
  "https://cast2.radyolar.com.tr:8900/kralfmpop",
];

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

export interface Sink {
  write: (chunk: Buffer) => boolean;
  destroyed: boolean;
}

/**
 * RadioRelay — self-starting singleton.
 *
 * Starts the upstream connection in its constructor so audio is READY before
 * the first HTTP subscriber arrives.  The browser's <audio> element issues
 * short-lived "probe" requests before the real stream request; if the relay
 * stopped on every disconnect, those probes would kill the upstream and force
 * a slow 3-8 s reconnect.  By never stopping, audio flows instantly.
 */
class RadioRelay {
  private sinks = new Set<Sink>();

  constructor() {
    void this.run(); // warm up immediately on module load
  }

  subscribe(sink: Sink) {
    this.sinks.add(sink);
  }

  unsubscribe(sink: Sink) {
    this.sinks.delete(sink);
    // Intentionally keep running — upstream stays connected for next subscriber
  }

  private broadcast(chunk: Buffer) {
    for (const s of [...this.sinks]) {
      if (s.destroyed) { this.sinks.delete(s); continue; }
      try { s.write(chunk); } catch { this.sinks.delete(s); }
    }
  }

  private async run() {
    for (;;) {
      await this.stream();
      await sleep(800);
    }
  }

  private async stream(): Promise<void> {
    const candidates = await this.getCandidates();
    for (const url of candidates) {
      try {
        const ctrl = new AbortController();
        const upstream = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0 Sohbetix/1.0", "Icy-MetaData": "0" },
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(8000)]),
          redirect: "follow",
        });
        if (!upstream.ok || !upstream.body) continue;
        const ct = upstream.headers.get("content-type") ?? "";
        if (ct.includes("mpegurl") || ct.includes("x-pls") || ct.includes("x-scpls")) continue;

        logger.info({ url }, "[RadioRelay] upstream connected");
        const reader = upstream.body.getReader();
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done || !value) break;
            if (this.sinks.size > 0) this.broadcast(Buffer.from(value));
          }
        } finally {
          reader.releaseLock();
          ctrl.abort();
        }
        logger.info({ url }, "[RadioRelay] upstream disconnected, reconnecting");
        return;
      } catch { continue; }
    }
    logger.warn("[RadioRelay] all candidates failed, waiting 2s");
    await sleep(2000);
  }

  private async getCandidates(): Promise<string[]> {
    try {
      const res = await fetch(
        "https://de1.api.radio-browser.info/json/stations/search?countrycode=TR&tag=pop&codec=MP3&limit=8&hidebroken=true&order=clickcount&reverse=true",
        { headers: { "User-Agent": "Sohbetix/1.0" }, signal: AbortSignal.timeout(3000) }
      );
      if (res.ok) {
        const stations = await res.json() as Array<{ url_resolved?: string }>;
        return [...stations.map((s) => s.url_resolved ?? "").filter(Boolean), ...FALLBACK_URLS];
      }
    } catch { /* use fallbacks */ }
    return FALLBACK_URLS;
  }
}

export const radioRelay = new RadioRelay();
