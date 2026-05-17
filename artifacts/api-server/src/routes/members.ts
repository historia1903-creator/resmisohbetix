import { Router, type Request, type Response } from "express";
import { db, usersTable, onlineUsersTable } from "@workspace/db";
import { isNull, isNotNull, like, gte, lte, and, eq } from "drizzle-orm";

const router = Router();

router.get("/members", async (req: Request, res: Response) => {
  const q = req.query as Record<string, string>;
  const gender = q["gender"] ?? "";
  const ageMin = q["ageMin"] ? parseInt(q["ageMin"]) : null;
  const ageMax = q["ageMax"] ? parseInt(q["ageMax"]) : null;
  const nick = q["nick"] ?? "";
  const hasPhoto = q["hasPhoto"] === "1";
  const onlineOnly = q["onlineOnly"] === "1";
  const adminOnly = q["adminOnly"] === "1";

  const currentYear = new Date().getFullYear();

  const conditions = [isNull(usersTable.deletedAt)];

  if (gender === "erkek") conditions.push(eq(usersTable.gender, "male"));
  else if (gender === "bayan") conditions.push(eq(usersTable.gender, "female"));

  if (ageMin !== null) conditions.push(lte(usersTable.birthYear, currentYear - ageMin));
  if (ageMax !== null) conditions.push(gte(usersTable.birthYear, currentYear - ageMax));

  if (nick.trim()) conditions.push(like(usersTable.username, `%${nick.trim()}%`));
  if (hasPhoto) conditions.push(isNotNull(usersTable.photoUrl));
  if (adminOnly) conditions.push(eq(usersTable.isVip, 1));

  let users = await db.select().from(usersTable).where(and(...conditions)).limit(500);

  if (onlineOnly) {
    const rows = await db.select({ username: onlineUsersTable.username }).from(onlineUsersTable);
    const online = new Set(rows.map((r) => r.username));
    users = users.filter((u) => online.has(u.username));
  }

  res.json({
    total: users.length,
    users: users.map((u) => ({
      id: u.id,
      username: u.username,
      gender: u.gender,
      age: u.birthYear ? currentYear - u.birthYear : null,
      country: u.country,
      photoUrl: u.photoUrl,
      isVip: u.isVip === 1,
    })),
  });
});

export default router;
