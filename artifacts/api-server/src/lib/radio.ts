import { logger } from "./logger";

// Minimal silent MP3 frame: MPEG1, Layer 3, 128kbps, 44100Hz, Stereo
// Frame size at 128kbps / 44100Hz (no padding) = floor(144 * 128000 / 44100) = 417 bytes
function makeSilenceFrame(): Buffer {
  const buf = Buffer.alloc(417, 0);
  buf[0] = 0xff; // sync
  buf[1] = 0xfb; // MPEG1, Layer III, no CRC
  buf[2] = 0x90; // 128kbps, 44100Hz, no padding
  buf[3] = 0x00; // stereo, no copyright, no emphasis
  return buf;
}

const SILENCE = makeSilenceFrame();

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
 * RadioRelay maintains a single upstream connection and fans audio data out to
 * all subscribed HTTP response streams.
 *
 * Key design: a `setInterval` heartbeat fires every 40 ms and sends a silent
 * MP3 frame whenever the relay is NOT actively streaming.  This keeps every
 * client's HTTP connection and browser audio-buffer alive during reconnects,
 * so playback never stalls regardless of how long the upstream takes.
 */
class RadioRelay {
  private sinks = new Set<Sink>();
  private running = false;
  private streaming = false; // true only while actively reading upstream data

  subscribe(sink: Sink) {
    this.sinks.add(sink);
    if (!this.running) {
      this.running = true;
      void this.run();
    }
  }

  unsubscribe(sink: Sink) {
    this.sinks.delete(sink);
  }

  private broadcast(chunk: Buffer) {
    for (const s of [...this.sinks]) {
      if (s.destroyed) { this.sinks.delete(s); continue; }
      try { s.write(chunk); } catch { this.sinks.delete(s); }
    }
  }

  private async run() {
    // Silence heartbeat runs CONCURRENTLY with reconnect attempts.
    // Every 40 ms (25 fps) a silent frame is pushed when not streaming.
    // This prevents the browser audio buffer from draining during reconnects.
    const heartbeat = setInterval(() => {
      if (!this.streaming && this.sinks.size > 0) {
        this.broadcast(SILENCE);
      }
    }, 40);

    while (this.sinks.size > 0) {
      await this.stream();
    }

    clearInterval(heartbeat);
    this.running = false;
  }

  private async stream(): Promise<void> {
    const candidates = await this.getCandidates();
    for (const url of candidates) {
      if (this.sinks.size === 0) return;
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
        this.streaming = true;
        try {
          while (this.sinks.size > 0) {
            const { done, value } = await reader.read();
            if (done || !value) break;
            this.broadcast(Buffer.from(value));
          }
        } finally {
          this.streaming = false;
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
