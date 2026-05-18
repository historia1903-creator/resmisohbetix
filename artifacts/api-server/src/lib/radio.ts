import { logger } from "./logger";

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

export interface Sink {
  write: (chunk: Buffer) => boolean;
  destroyed: boolean;
}

// ── Station catalogue ────────────────────────────────────────────────────────
export interface StationInfo {
  key: string;
  name: string;
  genre: string;
  flag: string;
}

const STATION_CATALOGUE: Record<string, StationInfo & { urls: string[] }> = {
  kralfm:       { key: "kralfm",       name: "Kral FM",        genre: "Türkçe Pop",   flag: "🇹🇷", urls: ["https://playerservices.streamtheworld.com/api/livestream-redirect/KRALFM_SC", "https://cast2.radyolar.com.tr:8900/kralfm"] },
  powerturk:    { key: "powerturk",    name: "Power Türk",     genre: "Pop / Dans",   flag: "🇹🇷", urls: ["https://listen.powerapp.com.tr/powert%C3%BCrk/mp3-128/icecast.audio", "https://playerservices.streamtheworld.com/api/livestream-redirect/POWERTURK_SC"] },
  superfm:      { key: "superfm",      name: "Süper FM",       genre: "Pop Mix",      flag: "🇹🇷", urls: ["https://playerservices.streamtheworld.com/api/livestream-redirect/SUPERFM_SC", "https://cast2.radyolar.com.tr:8900/superfm"] },
  radyod:       { key: "radyod",       name: "Radyo D",        genre: "Hit Müzik",    flag: "🇹🇷", urls: ["https://playerservices.streamtheworld.com/api/livestream-redirect/RADYOD_SC", "https://radyod.radyolar.com.tr/radyod"] },
  ntv:          { key: "ntv",          name: "NTV Radyo",      genre: "Mix",          flag: "🇹🇷", urls: ["https://playerservices.streamtheworld.com/api/livestream-redirect/NTVRADYO_SC"] },
  radyoeksen:   { key: "radyoeksen",   name: "Radyo Eksen",    genre: "Alternatif",   flag: "🇹🇷", urls: ["https://radyoeksen.radyolar.com.tr/radyoeksen", "https://cast2.radyolar.com.tr:8900/radyoeksen"] },
  bbcradio1:    { key: "bbcradio1",    name: "BBC Radio 1",    genre: "Pop / Hits",   flag: "🇬🇧", urls: ["https://stream.live.vc.bbcmedia.co.uk/bbc_radio_one"] },
  radioparadise:{ key: "radioparadise",name: "Radio Paradise", genre: "Mix",          flag: "🌍", urls: ["https://stream.radioparadise.com/mp3-192", "https://stream.radioparadise.com/mp3-128"] },
  jazzfm:       { key: "jazzfm",       name: "Jazz FM",        genre: "Jazz",         flag: "🌍", urls: ["https://edge-bauerse03.sharp-stream.com/jazzfmuk_mp3_128"] },
  classicfm:    { key: "classicfm",    name: "Classic FM",     genre: "Klasik",       flag: "🌍", urls: ["https://media-ice.musicradio.com/ClassicFMMP3"] },
};

export function getStationList(): StationInfo[] {
  return Object.values(STATION_CATALOGUE).map(({ key, name, genre, flag }) => ({ key, name, genre, flag }));
}

// ── Per-station relay ────────────────────────────────────────────────────────
class RadioRelay {
  private sinks = new Set<Sink>();

  constructor(private readonly urls: string[]) {
    void this.run();
  }

  subscribe(sink: Sink) { this.sinks.add(sink); }
  unsubscribe(sink: Sink) { this.sinks.delete(sink); }

  private broadcast(chunk: Buffer) {
    for (const s of [...this.sinks]) {
      if (s.destroyed) { this.sinks.delete(s); continue; }
      try { s.write(chunk); } catch { this.sinks.delete(s); }
    }
  }

  private async run() {
    for (;;) { await this.stream(); await sleep(800); }
  }

  private async stream(): Promise<void> {
    for (const url of this.urls) {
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
        } finally { reader.releaseLock(); ctrl.abort(); }
        logger.info({ url }, "[RadioRelay] upstream disconnected, reconnecting");
        return;
      } catch { continue; }
    }
    await sleep(2000);
  }
}

// ── Relay map — one relay instance per station, started lazily ───────────────
const relayMap = new Map<string, RadioRelay>();

export function getRelay(stationKey: string): RadioRelay | null {
  const station = STATION_CATALOGUE[stationKey];
  if (!station) return null;
  if (!relayMap.has(stationKey)) {
    relayMap.set(stationKey, new RadioRelay(station.urls));
  }
  return relayMap.get(stationKey)!;
}

// Warm up the default station immediately on module load
void getRelay("kralfm");
