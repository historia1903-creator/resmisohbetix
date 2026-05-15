import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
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
});

export const insertMessageSchema = createInsertSchema(messagesTable).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type ChatMessage = typeof messagesTable.$inferSelect;

export const insertOnlineUserSchema = createInsertSchema(onlineUsersTable).omit({ joinedAt: true });
export type InsertOnlineUser = z.infer<typeof insertOnlineUserSchema>;
export type OnlineUser = typeof onlineUsersTable.$inferSelect;
