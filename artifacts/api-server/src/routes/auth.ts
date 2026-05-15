import { Router } from "express";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";

const router = Router();

const GOOGLE_CLIENT_ID = process.env["GOOGLE_CLIENT_ID"]?.trim();
const GOOGLE_CLIENT_SECRET = process.env["GOOGLE_CLIENT_SECRET"]?.trim();
const REPLIT_DOMAINS = process.env["REPLIT_DOMAINS"] || "";
const BASE_DOMAIN = REPLIT_DOMAINS.split(",")[0]?.trim() || "localhost";
const CALLBACK_URL = process.env["GOOGLE_CALLBACK_URL"] || `https://${BASE_DOMAIN}/api/auth/google/callback`;

if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: CALLBACK_URL,
      },
      (_accessToken, _refreshToken, profile, done) => {
        done(null, {
          googleId: profile.id,
          displayName: profile.displayName,
          email: profile.emails?.[0]?.value || "",
          photo: profile.photos?.[0]?.value || "",
        });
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
  const user = (req.session as Record<string, unknown>)?.["passport"] as
    | { user: { displayName: string; email: string } }
    | undefined;
  const u = user?.user || (req as Record<string, unknown>)["user"];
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

export { passport };
export default router;
