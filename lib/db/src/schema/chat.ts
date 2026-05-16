import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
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

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  googleId: text("google_id").unique(),
  facebookId: text("facebook_id").unique(),
  username: text("username").notNull(),
  accountId: text("account_id").notNull().unique(),
  coins: integer("coins").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const goldTransactionsTable = pgTable("gold_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  type: text("type").notNull(), // 'buy_pending' | 'transfer_sent' | 'transfer_received'
  amount: integer("amount").notNull(),
  commission: integer("commission").notNull().default(0),
  description: text("description"),
  counterpartAccountId: text("counterpart_account_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messagesTable).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type ChatMessage = typeof messagesTable.$inferSelect;

export const insertOnlineUserSchema = createInsertSchema(onlineUsersTable).omit({ joinedAt: true });
export type InsertOnlineUser = z.infer<typeof insertOnlineUserSchema>;
export type OnlineUser = typeof onlineUsersTable.$inferSelect;

export type DbUser = typeof usersTable.$inferSelect;
export type GoldTransaction = typeof goldTransactionsTable.$inferSelect;
