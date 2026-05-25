import { pgTable, text, serial, timestamp, integer, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const messagesTable = pgTable("messages", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  text: text("text").notNull(),
  room: text("room").notNull().default("sohbet"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const onlineUsersTable = pgTable("online_users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
  status: text("status").notNull().default("online"),
  ip: text("ip"),
});

export const bansTable = pgTable("bans", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  ip: text("ip"),
  bannedBy: text("banned_by").notNull(),
  reason: text("reason"),
  expiresAt: timestamp("expires_at"),
  active: integer("active").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  googleId: text("google_id").unique(),
  facebookId: text("facebook_id").unique(),
  username: text("username").notNull(),
  googleDisplayName: text("google_display_name"),
  email: text("email"),
  accountId: text("account_id").notNull().unique(),
  coins: integer("coins").notNull().default(0),
  // profile
  gender: text("gender"),
  birthDay: integer("birth_day"),
  birthMonth: integer("birth_month"),
  birthYear: integer("birth_year"),
  country: text("country"),
  maritalStatus: text("marital_status"),
  about: text("about"),
  nickColor: text("nick_color").notNull().default("333333"),
  textColor: text("text_color").notNull().default("333333"),
  boldNick: integer("bold_nick").notNull().default(0),
  boldText: integer("bold_text").notNull().default(0),
  isVip: integer("is_vip").notNull().default(0),
  vipExpiresAt: timestamp("vip_expires_at"),
  role: text("role").notNull().default("user"),
  photoUrl: text("photo_url"),
  lastUsernameChange: timestamp("last_username_change"),
  // account lifecycle
  deletedAt: timestamp("deleted_at"),
  recoveryToken: text("recovery_token").unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const goldTransactionsTable = pgTable("gold_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  type: text("type").notNull(),
  amount: integer("amount").notNull(),
  commission: integer("commission").notNull().default(0),
  description: text("description"),
  counterpartAccountId: text("counterpart_account_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const loginEventsTable = pgTable("login_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  event: text("event").notNull(),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const emailChangeTokensTable = pgTable("email_change_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  newEmail: text("new_email").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const chatProfilesTable = pgTable("chat_profiles", {
  id: serial("id").primaryKey(),
  accountId: text("account_id").notNull(),
  nickname: text("nickname").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const goldRequestsTable = pgTable("gold_requests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  username: text("username").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  goldAmount: integer("gold_amount").notNull(),
  tryAmount: integer("try_amount").notNull(),
  iban: text("iban").notNull(),
  dekontUrl: text("dekont_url"),
  status: text("status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const voiceRoomsTable = pgTable("voice_rooms", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),           // 'voice' | 'video'
  isVip: integer("is_vip").notNull().default(0),
  isCustom: integer("is_custom").notNull().default(0),
  slotIndex: integer("slot_index").notNull().default(0),
  name: text("name").notNull(),
  capacity: integer("capacity").notNull().default(10),
  passwordHash: text("password_hash"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const voiceRoomMembersTable = pgTable("voice_room_members", {
  id: serial("id").primaryKey(),
  roomId: integer("room_id").notNull().references(() => voiceRoomsTable.id, { onDelete: "cascade" }),
  username: text("username").notNull(),
  micMuted: integer("mic_muted").notNull().default(0),
  camMuted: integer("cam_muted").notNull().default(0),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
}, (t) => [
  unique("voice_room_members_room_user").on(t.roomId, t.username),
]);

export type VoiceRoom = typeof voiceRoomsTable.$inferSelect;
export type VoiceRoomMember = typeof voiceRoomMembersTable.$inferSelect;

export const messageReadsTable = pgTable("message_reads", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  room: text("room").notNull(),
  lastMessageId: integer("last_message_id").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  unique("message_reads_user_room").on(t.username, t.room),
]);

export const insertMessageSchema = createInsertSchema(messagesTable).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type ChatMessage = typeof messagesTable.$inferSelect;

export const insertOnlineUserSchema = createInsertSchema(onlineUsersTable).omit({ joinedAt: true });
export type InsertOnlineUser = z.infer<typeof insertOnlineUserSchema>;
export type OnlineUser = typeof onlineUsersTable.$inferSelect;

export type DbUser = typeof usersTable.$inferSelect;
export type GoldTransaction = typeof goldTransactionsTable.$inferSelect;
export type LoginEvent = typeof loginEventsTable.$inferSelect;
