export interface RoomMember {
  username: string;
  micMuted: boolean;
  camMuted: boolean;
  joinedAt?: string;
}

export interface VoiceRoom {
  id: number;
  kind: "voice" | "video";
  isVip: boolean;
  isCustom: boolean;
  slotIndex: number;
  name: string;
  capacity: number;
  hasPassword: boolean;
  createdBy: string | null;
  members: RoomMember[];
}

export type SignalType = "offer" | "answer" | "ice";

export interface SecretMsg {
  from: string;
  text: string;
  ts: number;
}
