import { useState, useEffect, useRef, useCallback } from "react";
import type { RoomMember, SecretMsg } from "./types";

interface RoomMeta {
  id: number;
  kind: "voice" | "video";
  name: string;
  isVip: boolean;
  isCustom: boolean;
  createdBy: string | null;
  capacity: number;
}

interface Props {
  room: RoomMeta;
  initialMembers: RoomMember[];
  myUsername: string;
  sessionId: string;
  sendWs: (payload: object) => void;
  registerListener: (cb: (msg: Record<string, unknown>) => void) => () => void;
  onLeave: () => void;
}

interface WsSignal {
  type?: string;
  from?: string;
  to?: string;
  roomId?: number;
  signalType?: "offer" | "answer" | "ice";
  payload?: unknown;
  username?: string;
  kind?: "mic" | "cam";
  muted?: boolean;
  text?: string;
  ts?: number;
}

interface PeerEntry {
  pc: RTCPeerConnection;
  stream: MediaStream | null;
}

export function RoomView({
  room, initialMembers, myUsername, sessionId, sendWs, registerListener, onLeave,
}: Props) {
  const [members, setMembers] = useState<RoomMember[]>(initialMembers);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [micMuted, setMicMuted] = useState(false);
  const [camMuted, setCamMuted] = useState(false);
  // Local-only mute (mute a specific peer's audio/video for my own playback)
  const [peerAudioMuted, setPeerAudioMuted] = useState<Record<string, boolean>>({});
  const [peerVideoHidden, setPeerVideoHidden] = useState<Record<string, boolean>>({});

  // Secret chat inside room
  const [secretMsgs, setSecretMsgs] = useState<SecretMsg[]>([]);
  const [secretInput, setSecretInput] = useState("");
  const [showSecretChat, setShowSecretChat] = useState(false);
  const [unreadSecret, setUnreadSecret] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [mediaReady, setMediaReady] = useState(false);

  // ── Refs (don't trigger re-render) ──
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const iceServersRef = useRef<RTCIceServer[]>([{ urls: "stun:stun.l.google.com:19302" }]);
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const myUsernameRef = useRef(myUsername);
  useEffect(() => { myUsernameRef.current = myUsername; }, [myUsername]);
  const sendWsRef = useRef(sendWs);
  useEffect(() => { sendWsRef.current = sendWs; }, [sendWs]);

  // ── Get TURN credentials ──
  useEffect(() => {
    void (async () => {
      try {
        const r = await fetch("/api/turn-credentials");
        const d = await r.json() as { iceServers: RTCIceServer[] };
        iceServersRef.current = d.iceServers;
      } catch {
        // Fallback: just Google STUN
      }
    })();
  }, []);

  // ── Get user media ──
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: room.kind === "video"
            ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }
            : false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        setMediaReady(true);
      } catch (err) {
        setError(
          room.kind === "video"
            ? "Kamera ve mikrofona erişim reddedildi. Tarayıcı izinlerini kontrol edin."
            : "Mikrofon erişimi reddedildi. Tarayıcı izinlerini kontrol edin."
        );
        // Even without media we can still listen — but we won't send anything
      }
    })();

    return () => {
      cancelled = true;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Create or get peer ──
  const createPeer = useCallback((peerName: string): RTCPeerConnection => {
    const existing = peersRef.current.get(peerName);
    if (existing) return existing.pc;

    const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });

    // Add local tracks if available
    const localStream = localStreamRef.current;
    if (localStream) {
      for (const track of localStream.getTracks()) {
        pc.addTrack(track, localStream);
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        sendWsRef.current({
          type: "webrtc-signal",
          to: peerName,
          roomId: room.id,
          signalType: "ice",
          payload: e.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (e) => {
      const [stream] = e.streams;
      if (!stream) return;
      setRemoteStreams((prev) => ({ ...prev, [peerName]: stream }));
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        // Clean up
        const entry = peersRef.current.get(peerName);
        if (entry?.pc === pc) {
          peersRef.current.delete(peerName);
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[peerName];
            return next;
          });
        }
      }
    };

    peersRef.current.set(peerName, { pc, stream: null });
    return pc;
  }, [room.id]);

  const closePeer = useCallback((peerName: string) => {
    const entry = peersRef.current.get(peerName);
    if (entry) {
      try { entry.pc.close(); } catch { /* ignore */ }
      peersRef.current.delete(peerName);
    }
    setRemoteStreams((prev) => {
      const next = { ...prev };
      delete next[peerName];
      return next;
    });
    pendingIceRef.current.delete(peerName);
  }, []);

  // ── On media ready: initiate offers to all existing members ──
  useEffect(() => {
    if (!mediaReady) return;
    const others = initialMembers.filter((m) => m.username !== myUsername);
    void (async () => {
      for (const m of others) {
        const pc = createPeer(m.username);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendWsRef.current({
            type: "webrtc-signal",
            to: m.username,
            roomId: room.id,
            signalType: "offer",
            payload: offer,
          });
        } catch {
          // ignore
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaReady]);

  // ── WebSocket listener for room events ──
  useEffect(() => {
    const off = registerListener((rawMsg) => {
      const msg = rawMsg as WsSignal;

      // Member joined this room — existing members wait for new joiner to offer
      if (msg.type === "room-member-joined" && msg.roomId === room.id && typeof msg.username === "string") {
        const newName = msg.username;
        if (newName !== myUsernameRef.current) {
          setMembers((prev) => prev.some((m) => m.username === newName) ? prev : [...prev, { username: newName, micMuted: false, camMuted: false }]);
        }
        return;
      }

      if (msg.type === "room-member-left" && msg.roomId === room.id && typeof msg.username === "string") {
        const leftName = msg.username;
        setMembers((prev) => prev.filter((m) => m.username !== leftName));
        closePeer(leftName);
        return;
      }

      if (msg.type === "room-toggle" && msg.roomId === room.id && typeof msg.from === "string") {
        const who = msg.from;
        const muted = !!msg.muted;
        setMembers((prev) => prev.map((m) => m.username === who
          ? { ...m, ...(msg.kind === "mic" ? { micMuted: muted } : { camMuted: muted }) }
          : m
        ));
        return;
      }

      if (msg.type === "room-secret-msg" && msg.roomId === room.id && typeof msg.from === "string" && typeof msg.text === "string") {
        const newMsg: SecretMsg = { from: msg.from, text: msg.text, ts: msg.ts ?? Date.now() };
        setSecretMsgs((prev) => [...prev.slice(-200), newMsg]);
        if (msg.from !== myUsernameRef.current) {
          setUnreadSecret((u) => showSecretChat ? 0 : u + 1);
        }
        return;
      }

      if (msg.type === "webrtc-signal" && msg.roomId === room.id && typeof msg.from === "string") {
        const fromPeer = msg.from;
        void (async () => {
          if (msg.signalType === "offer" && msg.payload) {
            const pc = createPeer(fromPeer);
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit));
              // Drain any queued ICE
              const queued = pendingIceRef.current.get(fromPeer);
              if (queued) {
                for (const c of queued) {
                  try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch { /* ignore */ }
                }
                pendingIceRef.current.delete(fromPeer);
              }
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              sendWsRef.current({
                type: "webrtc-signal",
                to: fromPeer,
                roomId: room.id,
                signalType: "answer",
                payload: answer,
              });
            } catch {
              // ignore
            }
          } else if (msg.signalType === "answer" && msg.payload) {
            const entry = peersRef.current.get(fromPeer);
            if (entry) {
              try {
                await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit));
                const queued = pendingIceRef.current.get(fromPeer);
                if (queued) {
                  for (const c of queued) {
                    try { await entry.pc.addIceCandidate(new RTCIceCandidate(c)); } catch { /* ignore */ }
                  }
                  pendingIceRef.current.delete(fromPeer);
                }
              } catch { /* ignore */ }
            }
          } else if (msg.signalType === "ice" && msg.payload) {
            const entry = peersRef.current.get(fromPeer);
            const cand = msg.payload as RTCIceCandidateInit;
            if (entry && entry.pc.remoteDescription) {
              try { await entry.pc.addIceCandidate(new RTCIceCandidate(cand)); } catch { /* ignore */ }
            } else {
              const arr = pendingIceRef.current.get(fromPeer) ?? [];
              arr.push(cand);
              pendingIceRef.current.set(fromPeer, arr);
            }
          }
        })();
      }
    });

    return () => off();
  }, [registerListener, room.id, createPeer, closePeer, showSecretChat]);

  // ── Cleanup on unmount ──
  useEffect(() => {
    return () => {
      for (const [, entry] of peersRef.current) {
        try { entry.pc.close(); } catch { /* ignore */ }
      }
      peersRef.current.clear();
    };
  }, []);

  // ── Mic / cam toggle ──
  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micMuted;
    for (const t of stream.getAudioTracks()) t.enabled = !next;
    setMicMuted(next);
    sendWsRef.current({ type: "room-toggle", roomId: room.id, kind: "mic", muted: next });
  };

  const toggleCam = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !camMuted;
    for (const t of stream.getVideoTracks()) t.enabled = !next;
    setCamMuted(next);
    sendWsRef.current({ type: "room-toggle", roomId: room.id, kind: "cam", muted: next });
  };

  const togglePeerAudio = (peerName: string) => {
    setPeerAudioMuted((prev) => ({ ...prev, [peerName]: !prev[peerName] }));
  };
  const togglePeerVideo = (peerName: string) => {
    setPeerVideoHidden((prev) => ({ ...prev, [peerName]: !prev[peerName] }));
  };

  const leaveRoom = async () => {
    try {
      await fetch(`/api/voice-rooms/${room.id}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
    } catch { /* ignore */ }
    onLeave();
  };

  const sendSecret = () => {
    const text = secretInput.trim();
    if (!text) return;
    sendWsRef.current({ type: "room-secret-msg", roomId: room.id, text });
    setSecretInput("");
  };

  const otherMembers = members.filter((m) => m.username !== myUsername);

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 5000,
      background: room.isVip ? "linear-gradient(135deg, #1a0f00 0%, #2d1810 50%, #4a2c10 100%)" : "#1a1a1a",
      display: "flex", flexDirection: "column", color: "white",
    }}>
      {/* Header */}
      <div style={{
        background: room.isVip ? "rgba(255,152,0,0.25)" : "rgba(255,255,255,0.08)",
        padding: "10px 14px",
        display: "flex", alignItems: "center", gap: "10px",
        borderBottom: "1px solid rgba(255,255,255,0.1)", flexShrink: 0,
      }}>
        <button
          onClick={leaveRoom}
          style={{ background: "#d32f2f", color: "white", border: "none", padding: "6px 12px", borderRadius: "5px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}
        >
          ← Çık
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "14px", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
            {room.isVip && <span>👑</span>}
            <span>{room.kind === "voice" ? "🎙️" : "📹"} {room.name}</span>
          </div>
          <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.6)" }}>
            {members.length} / {room.capacity} kişi
          </div>
        </div>
        <button
          onClick={() => { setShowSecretChat((v) => !v); if (!showSecretChat) setUnreadSecret(0); }}
          style={{
            position: "relative", background: showSecretChat ? "#1976d2" : "rgba(255,255,255,0.15)",
            color: "white", border: "none", padding: "6px 10px", borderRadius: "5px",
            cursor: "pointer", fontSize: "12px", fontWeight: 700,
          }}
        >
          💬 Gizli Sohbet
          {unreadSecret > 0 && (
            <span style={{ position: "absolute", top: "-4px", right: "-4px", background: "#e53935", color: "white", fontSize: "9px", padding: "1px 5px", borderRadius: "8px", fontWeight: 700 }}>
              {unreadSecret}
            </span>
          )}
        </button>
      </div>

      {error && (
        <div style={{ background: "#c62828", color: "white", padding: "10px 14px", fontSize: "13px" }}>
          ⚠️ {error}
        </div>
      )}

      {/* Main content: media tiles + optional secret chat */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Media area */}
        <div style={{ flex: 1, overflow: "auto", padding: "12px" }}>
          {room.kind === "video" ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
              {/* My local tile */}
              <VideoTile
                title={`${myUsername} (sen)`}
                stream={localStreamRef.current}
                isMe
                micMuted={micMuted}
                camMuted={camMuted}
                muted // local always muted to prevent echo
              />
              {/* Remote tiles */}
              {otherMembers.map((m) => (
                <VideoTile
                  key={m.username}
                  title={m.username}
                  stream={remoteStreams[m.username] ?? null}
                  micMuted={m.micMuted}
                  camMuted={m.camMuted || (peerVideoHidden[m.username] ?? false)}
                  muted={peerAudioMuted[m.username] ?? false}
                  onMuteAudio={() => togglePeerAudio(m.username)}
                  onHideVideo={() => togglePeerVideo(m.username)}
                  audioMutedLocally={peerAudioMuted[m.username] ?? false}
                  videoHiddenLocally={peerVideoHidden[m.username] ?? false}
                />
              ))}
            </div>
          ) : (
            // Voice room: avatars + audio elements
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "12px", maxWidth: "700px", margin: "0 auto" }}>
              <AudioTile title={`${myUsername} (sen)`} isMe micMuted={micMuted} isVip={room.isVip} />
              {otherMembers.map((m) => (
                <AudioTile
                  key={m.username}
                  title={m.username}
                  micMuted={m.micMuted}
                  stream={remoteStreams[m.username] ?? null}
                  audioMutedLocally={peerAudioMuted[m.username] ?? false}
                  onMuteAudio={() => togglePeerAudio(m.username)}
                  isVip={room.isVip}
                />
              ))}
            </div>
          )}

          {otherMembers.length === 0 && (
            <p style={{ textAlign: "center", color: "rgba(255,255,255,0.5)", marginTop: "30px", fontSize: "14px" }}>
              Henüz başka kimse yok. Birinin katılmasını bekleyin.
            </p>
          )}
        </div>

        {/* Secret chat panel */}
        {showSecretChat && (
          <div style={{
            width: "min(320px, 80vw)", borderLeft: "1px solid rgba(255,255,255,0.15)",
            display: "flex", flexDirection: "column", background: "rgba(0,0,0,0.4)", flexShrink: 0,
          }}>
            <div style={{ padding: "10px", borderBottom: "1px solid rgba(255,255,255,0.1)", fontWeight: 700, fontSize: "13px" }}>
              🤫 Oda Gizli Sohbet
              <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.5)", fontWeight: 400 }}>
                Sadece bu odadaki kullanıcılar görür
              </div>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
              {secretMsgs.length === 0 && (
                <p style={{ color: "rgba(255,255,255,0.4)", textAlign: "center", fontSize: "12px", marginTop: "20px" }}>
                  Henüz mesaj yok
                </p>
              )}
              {secretMsgs.map((m, i) => (
                <div key={i} style={{ marginBottom: "6px", fontSize: "12px" }}>
                  <span style={{ fontWeight: 700, color: m.from === myUsername ? "#90caf9" : "#ffcc80" }}>
                    {m.from}:
                  </span>{" "}
                  <span style={{ color: "rgba(255,255,255,0.9)" }}>{m.text}</span>
                </div>
              ))}
            </div>
            <div style={{ padding: "8px", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", gap: "6px" }}>
              <input
                type="text"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendSecret()}
                placeholder="Mesaj yaz..."
                maxLength={500}
                style={{ flex: 1, background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", color: "white", padding: "6px 8px", borderRadius: "4px", fontSize: "12px", outline: "none" }}
              />
              <button
                onClick={sendSecret}
                style={{ background: "#1976d2", color: "white", border: "none", padding: "6px 10px", borderRadius: "4px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}
              >
                Gönder
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div style={{
        background: "rgba(0,0,0,0.5)", padding: "10px",
        display: "flex", justifyContent: "center", gap: "10px",
        borderTop: "1px solid rgba(255,255,255,0.1)", flexShrink: 0,
      }}>
        <button
          onClick={toggleMic}
          disabled={!localStreamRef.current}
          title={micMuted ? "Mikrofonu aç" : "Mikrofonu kapat"}
          style={{
            background: micMuted ? "#c62828" : "#43a047", border: "none", color: "white",
            width: "48px", height: "48px", borderRadius: "50%", cursor: "pointer",
            fontSize: "20px", display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          {micMuted ? "🔇" : "🎙️"}
        </button>
        {room.kind === "video" && (
          <button
            onClick={toggleCam}
            disabled={!localStreamRef.current}
            title={camMuted ? "Kamerayı aç" : "Kamerayı kapat"}
            style={{
              background: camMuted ? "#c62828" : "#43a047", border: "none", color: "white",
              width: "48px", height: "48px", borderRadius: "50%", cursor: "pointer",
              fontSize: "20px", display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            {camMuted ? "📷" : "📹"}
          </button>
        )}
        <button
          onClick={leaveRoom}
          title="Odadan ayrıl"
          style={{
            background: "#d32f2f", border: "none", color: "white",
            width: "48px", height: "48px", borderRadius: "50%", cursor: "pointer",
            fontSize: "18px",
          }}
        >
          🚪
        </button>
      </div>
    </div>
  );
}

// ── Video tile (used in video rooms) ────────────────────────────────────────
function VideoTile({
  title, stream, isMe, micMuted, camMuted, muted, onMuteAudio, onHideVideo, audioMutedLocally, videoHiddenLocally,
}: {
  title: string;
  stream: MediaStream | null;
  isMe?: boolean;
  micMuted: boolean;
  camMuted: boolean;
  muted: boolean;
  onMuteAudio?: () => void;
  onHideVideo?: () => void;
  audioMutedLocally?: boolean;
  videoHiddenLocally?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div style={{
      background: "#000", borderRadius: "8px", overflow: "hidden",
      position: "relative", aspectRatio: "4 / 3",
      border: isMe ? "2px solid #43a047" : "1px solid rgba(255,255,255,0.15)",
    }}>
      {stream && !camMuted ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      ) : (
        <div style={{
          width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
          background: "linear-gradient(135deg, #424242, #212121)", fontSize: "40px",
        }}>
          {videoHiddenLocally ? "🚫" : (camMuted ? "📷" : "👤")}
        </div>
      )}
      <div style={{
        position: "absolute", left: 0, right: 0, bottom: 0,
        background: "linear-gradient(transparent, rgba(0,0,0,0.8))",
        padding: "20px 8px 6px", color: "white", fontSize: "11px", fontWeight: 700,
        display: "flex", alignItems: "center", gap: "5px",
      }}>
        {micMuted && <span title="Mikrofon kapalı">🔇</span>}
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</span>
      </div>
      {!isMe && (onMuteAudio || onHideVideo) && (
        <div style={{ position: "absolute", top: "5px", right: "5px", display: "flex", gap: "4px" }}>
          {onMuteAudio && (
            <button
              onClick={onMuteAudio}
              title={audioMutedLocally ? "Sesini aç (sadece sen)" : "Sesini kıs (sadece sen)"}
              style={{
                background: audioMutedLocally ? "#c62828" : "rgba(0,0,0,0.6)", border: "none", color: "white",
                width: "24px", height: "24px", borderRadius: "50%", cursor: "pointer", fontSize: "11px",
              }}
            >
              {audioMutedLocally ? "🔇" : "🔊"}
            </button>
          )}
          {onHideVideo && (
            <button
              onClick={onHideVideo}
              title={videoHiddenLocally ? "Görüntüsünü göster" : "Görüntüsünü gizle (sadece sen)"}
              style={{
                background: videoHiddenLocally ? "#c62828" : "rgba(0,0,0,0.6)", border: "none", color: "white",
                width: "24px", height: "24px", borderRadius: "50%", cursor: "pointer", fontSize: "11px",
              }}
            >
              {videoHiddenLocally ? "🚫" : "👁"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── Audio tile (used in voice rooms) ────────────────────────────────────────
function AudioTile({
  title, isMe, micMuted, stream, audioMutedLocally, onMuteAudio, isVip,
}: {
  title: string;
  isMe?: boolean;
  micMuted: boolean;
  stream?: MediaStream | null;
  audioMutedLocally?: boolean;
  onMuteAudio?: () => void;
  isVip?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div style={{
      background: isVip
        ? "linear-gradient(135deg, rgba(255,193,7,0.25), rgba(255,87,34,0.25))"
        : "rgba(255,255,255,0.08)",
      borderRadius: "12px", padding: "16px 10px",
      display: "flex", flexDirection: "column", alignItems: "center", gap: "8px",
      border: isMe ? "2px solid #43a047" : "1px solid rgba(255,255,255,0.1)",
      position: "relative",
      animation: isVip && !micMuted ? "vipGlow 2s ease-in-out infinite" : undefined,
    }}>
      <style>{`@keyframes vipGlow { 0%,100%{box-shadow:0 0 8px rgba(255,193,7,0.5);} 50%{box-shadow:0 0 20px rgba(255,193,7,1);} }`}</style>
      <div style={{
        width: "60px", height: "60px", borderRadius: "50%",
        background: isVip
          ? "linear-gradient(135deg, #ffd54f, #ff9800)"
          : "linear-gradient(135deg, #5c6bc0, #3949ab)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "28px", color: "white", fontWeight: 700,
        animation: !micMuted && !audioMutedLocally ? "tilePulse 1.5s ease-in-out infinite" : undefined,
      }}>
        {title.charAt(0).toUpperCase()}
      </div>
      <style>{`@keyframes tilePulse { 0%,100%{transform:scale(1);} 50%{transform:scale(1.05);} }`}</style>
      <div style={{ fontSize: "12px", fontWeight: 700, color: "white", textAlign: "center", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {title}
      </div>
      <div style={{ display: "flex", gap: "6px", alignItems: "center", fontSize: "14px" }}>
        {micMuted ? <span title="Mikrofon kapalı">🔇</span> : <span>🎙️</span>}
        {!isMe && onMuteAudio && (
          <button
            onClick={onMuteAudio}
            title={audioMutedLocally ? "Sesini aç" : "Sesini kıs"}
            style={{
              background: audioMutedLocally ? "#c62828" : "rgba(255,255,255,0.15)",
              border: "none", color: "white", width: "26px", height: "26px",
              borderRadius: "50%", cursor: "pointer", fontSize: "11px",
            }}
          >
            {audioMutedLocally ? "🔇" : "🔊"}
          </button>
        )}
      </div>
      {!isMe && stream && (
        <audio ref={audioRef} autoPlay playsInline muted={audioMutedLocally ?? false} />
      )}
    </div>
  );
}
