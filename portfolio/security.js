const { TOTP, Secret } = require("./vendor/otpauth.node.cjs");
const qr = require("./vendor/qrcode");
const { get, set, run, check, tx } = require("./store");
const crypto = require("node:crypto"),
  bcrypt = require("bcryptjs"),
  { rateLimit } = require("express-rate-limit");
const idle = 30 * 60000,
  maximum = 8 * 3600000;
const generation = () => get("authVersion") || "v2";
function valid(s) {
  return !!(
    s?.admin &&
    s.generation === generation() &&
    s.until > Date.now() &&
    s.last + idle > Date.now()
  );
}
function auth(req, res, next) {
  const s = req.session;
  check(valid(s), "Sesiune expirată. Autentifică-te din nou.", 401);
  if (req.path != "/session") s.last = Date.now();
  res.set(
    "X-Session-Left",
    String(Math.min(s.until, s.last + idle) - Date.now()),
  );
  next();
}
function invalidate() {
  set("authVersion", crypto.randomUUID());
  run("DELETE FROM sessions");
}
function totp(secret) {
  return new TOTP({
    issuer: "Claudiu Portfolio",
    label: "admin",
    secret,
    period: 30,
    digits: 6,
    algorithm: "SHA1",
  });
}
function verify(secret, code) {
  const fail = "Cod invalid sau deja folosit. Așteaptă următorul cod.";
  check(typeof code === "string" && /^\d{6}$/.test(code), fail, 400);
  const timestamp = Date.now(),
    delta = totp(secret).validate({ token: code, window: 1, timestamp });
  const step = Math.floor(timestamp / 30000) + delta;
  check(delta !== null && step > (get("lastOTP") || 0), fail, 400);
  set("lastOTP", step);
}
async function match(password) {
  const hash = get("password"),
    gen = generation();
  const ok =
    typeof password === "string" &&
    Buffer.byteLength(password) <= 72 &&
    (await bcrypt.compare(password, hash));
  check(ok && generation() === gen, "Date de conectare incorecte", 401);
  return gen;
}
function routes(app) {
  const limit = () =>
    rateLimit({
      windowMs: 900000,
      limit: 10,
      skipSuccessfulRequests: true,
      message: { error: "Prea multe încercări. Revino peste 15 minute." },
    });
  app.post("/api/login", limit(), async (req, res, next) => {
    const { username, password, code } = req.body || {};
    check(username === "admin", "Date de conectare incorecte", 401);
    const epoch = await match(password);
    if (get("otp")) verify(get("otp"), code);
    req.session.regenerate((err) => {
      if (err) return next(err);
      Object.assign(req.session, {
        admin: true,
        last: Date.now(),
        until: Date.now() + maximum,
        generation: epoch,
      });
      res.json({ ok: true });
    });
  });
  app.use("/api", auth);
  app.get("/api/session", (req, res) => res.json({ otp: !!get("otp") }));
  app.post("/api/activity", (_, res) => res.json({ ok: true }));
  app.post("/api/security", limit(), async (req, res) => {
    const { op, password, code, newPassword } = req.body;
    if (op !== "confirm" && op !== "logoutAll") {
      try {
        await match(password);
      } catch (err) {
        if (err.status === 401) check(false, "Parola actuală este greșită.");
        throw err;
      }
    }
    const s = req.session;
    check(valid(s), "Sesiune expirată", 401);
    if (op === "enroll") {
      check(!get("otp"), "2FA este deja activă.");
      const secret = new Secret({ size: 20 }).base32;
      s.enrollment = { secret, expires: Date.now() + 600000 };
      const q = qr(0, "M");
      q.addData(totp(secret).toString());
      q.make();
      return res.json({ secret, qr: q.createDataURL(5, 20) });
    }
    let hash;
    if (op === "password") {
      check(
        typeof newPassword === "string" &&
          newPassword.trim().length >= 14 &&
          Buffer.byteLength(newPassword) <= 72 &&
          newPassword !== password,
        "Alege o parolă diferită, de minimum 14 caractere și maximum 72 de octeți.",
      );
      hash = await bcrypt.hash(newPassword, 12);
    }
    check(valid(s), "Sesiune expirată", 401);
    tx(() => {
      if (op === "confirm") {
        check(
          !get("otp") && s.enrollment?.expires > Date.now(),
          "Reia activarea 2FA.",
        );
        set("lastOTP", 0);
        verify(s.enrollment.secret, code);
        set("otp", s.enrollment.secret);
      } else if (op === "disable") {
        check(get("otp"), "2FA nu este activă.");
        verify(get("otp"), code);
        set("otp", null);
      } else if (op === "password") {
        if (get("otp")) verify(get("otp"), code);
        set("password", hash);
      } else check(op === "logoutAll", "Acțiune necunoscută.");
      invalidate();
    });
    req.session.destroy(() => res.json({ ok: true }));
  });
}
module.exports = { routes, valid, auth, invalidate };
