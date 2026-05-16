import { Router } from "express";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as FacebookStrategy } from "passport-facebook";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function generateAccountId(): string {
  return String(Math.floor(10000000 + Math.random() * 90000000));
}

const GOOGLE_CLIENT_ID = process.env["GOOGLE_CLIENT_ID"]?.trim();
const GOOGLE_CLIENT_SECRET = process.env["GOOGLE_CLIENT_SECRET"]?.trim();

if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: "/api/auth/google/callback",
        proxy: true,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const googleId = profile.id;
          let user = await db.query.usersTable.findFirst({
            where: eq(usersTable.googleId, googleId),
          });
          if (!user) {
            let accountId = generateAccountId();
            // Ensure uniqueness
            let existing = await db.query.usersTable.findFirst({
              where: eq(usersTable.accountId, accountId),
            });
            while (existing) {
              accountId = generateAccountId();
              existing = await db.query.usersTable.findFirst({
                where: eq(usersTable.accountId, accountId),
              });
            }
            const [inserted] = await db
              .insert(usersTable)
              .values({
                googleId,
                username: profile.displayName,
                accountId,
                coins: 0,
              })
              .returning();
            user = inserted;
          }
          done(null, {
            googleId,
            displayName: profile.displayName,
            email: profile.emails?.[0]?.value || "",
            photo: profile.photos?.[0]?.value || "",
            dbUserId: user!.id,
            accountId: user!.accountId,
            coins: user!.coins,
          });
        } catch (err) {
          done(err as Error);
        }
      }
    )
  );

  passport.serializeUser((user, done) => done(null, user));
  passport.deserializeUser((user, done) => done(null, user as Express.User));

  router.get(
    "/auth/google",
    passport.authenticate("google", { scope: ["profile", "email"] })
  );

  router.get(
    "/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/?ga=fail" }),
    (req, res) => {
      res.redirect("/?ga=1");
    }
  );
} else {
  router.get("/auth/google", (_req, res) => {
    res.redirect("/?ga=noconfig");
  });
}

router.get("/auth/me", (req, res) => {
  const passport = (req.session as unknown as Record<string, unknown>)?.["passport"] as
    | { user: Record<string, unknown> }
    | undefined;
  const u = passport?.user || (req as unknown as Record<string, unknown>)["user"];
  if (u) {
    res.json(u);
  } else {
    res.status(401).json({ error: "Not authenticated" });
  }
});

router.post("/auth/logout", (req, res) => {
  req.logout(() => {
    req.session.destroy(() => {
      res.json({ ok: true });
    });
  });
});

// ── Facebook OAuth ──
const FB_APP_ID = process.env["FACEBOOK_APP_ID"]?.trim();
const FB_APP_SECRET = process.env["FACEBOOK_APP_SECRET"]?.trim();

if (FB_APP_ID && FB_APP_SECRET) {
  passport.use(
    new FacebookStrategy(
      {
        clientID: FB_APP_ID,
        clientSecret: FB_APP_SECRET,
        callbackURL: "/api/auth/facebook/callback",
        profileFields: ["id", "displayName", "photos", "email"],
        proxy: true,
      },
      (_accessToken, _refreshToken, profile, done) => {
        done(null, {
          facebookId: profile.id,
          displayName: profile.displayName,
          email: (profile.emails?.[0]?.value) || "",
          photo: (profile.photos?.[0]?.value) || "",
        });
      }
    )
  );

  router.get("/auth/facebook", passport.authenticate("facebook", { scope: ["email"] }));

  router.get(
    "/auth/facebook/callback",
    passport.authenticate("facebook", { failureRedirect: "/?fb=fail" }),
    (_req, res) => { res.redirect("/?ga=1"); }
  );
} else {
  router.get("/auth/facebook", (_req, res) => res.redirect("/?fb=noconfig"));
}

export { passport };
export default router;
