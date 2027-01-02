const seo = require("./seo");
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  express = require("express"),
  helmet = require("helmet"),
  session = require("express-session"),
  bcrypt = require("bcryptjs"),
  sharp = require("sharp"),
  multer = require("multer"),
  { rateLimit } = require("express-rate-limit");
const {
  root,
  uploads,
  run,
  one,
  all,
  get,
  set,
  tx,
  check,
  str,
  link,
  image,
  save,
} = require("./store");
const render = require("./render");
const app = express(),
  prod = process.env.NODE_ENV === "production";
if (!get("password")) throw Error("Rulează npm run setup înainte de pornire.");
if (prod) app.set("trust proxy", "loopback");
app.use(
  helmet({
    strictTransportSecurity: prod ? undefined : false,
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": prod ? [] : null,
        "img-src": ["'self'", "data:"],
        "frame-ancestors": ["'self'"],
        "form-action": ["'self'"],
      },
    },
  }),
);
app.use(["/admin", "/preview", "/api", "/cv.pdf"], (_, res, next) => {
  res.set("X-Robots-Tag", "noindex");
  next();
});
app.get("/robots.txt", (_, res) =>
  res
    .type("text/plain")
    .send("User-agent: *\nAllow: /\nSitemap: " + seo.origin + "/sitemap.xml\n"),
);
app.get("/sitemap.xml", (_, res) => {
  const projects = all(
    "SELECT live FROM projects WHERE live IS NOT NULL ORDER BY id",
  ).map((row) => JSON.parse(row.live));
  res.type("application/xml").send(seo.sitemap(get("settings"), projects));
});
class Sessions extends session.Store {
  get(id, cb) {
    try {
      const r = one(
        "SELECT data FROM sessions WHERE id=? AND expires>?",
        id,
        Date.now(),
      );
      const s = r ? JSON.parse(r.data) : null;
      cb(null, valid(s) ? s : null);
    } catch (e) {
      cb(e);
    }
  }
  set(id, s, cb) {
    try {
      if (!valid(s)) return cb();
      run("DELETE FROM sessions WHERE expires<=?", Date.now());
      run(
        "INSERT OR REPLACE INTO sessions VALUES(?,?,?)",
        id,
        Math.min(s.until, s.last + 1800000),
        JSON.stringify(s),
      );
      cb();
    } catch (e) {
      cb(e);
    }
  }
  destroy(id, cb) {
    try {
      run("DELETE FROM sessions WHERE id=?", id);
      cb();
    } catch (e) {
      cb(e);
    }
  }
}
const webSession = session({
    name: prod ? "__Host-cg" : "cg.local",
    secret: get("secret"),
    store: new Sessions(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: prod,
      sameSite: "strict",
      maxAge: 8 * 3600000,
    },
  });

// Access to the four games and their room API is independent of the room code.
const gameDir = path.join(__dirname, "public", "Games");
const gameTemplates = Object.fromEntries(["index", "play","access"].map(id =>
  [id, fs.readFileSync(path.join(gameDir, id+".html"), "utf8")]));
const invites=require("./game-invites")(path.join(root,"game-invites.db"));
const guestKey=prod?"__Host-onyx":"onyx.local";
const guestOptions={httpOnly:true,secure:prod,sameSite:"strict",path:"/"};
const guestToken=req=>(req.get("cookie")||"").split(";").map(v=>v.trim())
  .find(v=>v.startsWith(guestKey+"="))?.slice(guestKey.length+1);
const redeemLimit=rateLimit({windowMs:60000,limit:12});
function ownPost(req,res,next){
  if(!req.is("application/json")||req.get("X-Onyx")!=="access"||
     (req.get("Origin")&&req.get("Origin")!==req.protocol+"://"+req.get("host")))
    return res.sendStatus(403);
  next();
}
app.use((req,res,next)=>{
  let file;
  try { file=path.posix.normalize(decodeURIComponent(req.path)); }
  catch { return res.sendStatus(400); }
  if(!/^\/Games(?:\/|$)/i.test(file))return next();
  res.set({"Referrer-Policy":"no-referrer","Cache-Control":"private, no-store","X-Robots-Tag":"noindex"});
  if(/^\/Games\/(play|index|access)\.html$/i.test(file))return res.sendStatus(404);
  if(/^\/Games\/(Privacy\/?|privacy\.css|access\.js|access\.css|redeem|signout)$/i.test(file))return next();
  const allowOrGate=()=>{
    if(valid(req.session))return next();
    if(invites.active(guestToken(req))){req.onyxGuest=true;return next()}
    if(/^\/Games(?:\/(?:Cruce|Poker|Blackjack|Jack))?\/?$/i.test(file)&&req.method==="GET")
      return res.status(/^\/Games\/?$/i.test(file)?200:403).type("html").send(gameTemplates.access);
    return res.status(403).json({error:"private"});
  };
  if(!(req.get("cookie")||"").includes(prod?"__Host-cg=":"cg.local="))return allowOrGate();
  webSession(req,res,err=>err?next(err):allowOrGate());
});
app.post("/Games/redeem",redeemLimit,ownPost,express.json({limit:"1kb"}),(req,res)=>{
  if(invites.active(guestToken(req)))return res.status(409).json({error:"active"});
  const result=invites.redeem(req.body?.code);
  if(!result)return res.status(403).json({error:"invalid"});
  res.cookie(guestKey,result.ticket,{...guestOptions,expires:new Date(result.expires)});
  res.json({ok:true});
});
app.post("/Games/signout",ownPost,(req,res)=>{
  invites.logout(guestToken(req));
  res.clearCookie(guestKey,guestOptions).sendStatus(204);
});
app.get("/Games/status",(req,res)=>res.sendStatus(204));
const rooms = require("./cruce-rooms").createService(path.join(root, "cruce.db"));
const roomLimit = rateLimit({ windowMs: 60000, limit: 900 });
const joinLimit = rateLimit({ windowMs: 60000, limit: 40 });
app.post("/Games/Cruce/room", roomLimit, express.json({ limit: "36kb" }),
  (req, res, next) => ["create", "join", "avatar"].includes(req.body?.op) ? joinLimit(req,res,next) : next(),
  async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!req.is("application/json") || req.get("Sec-Fetch-Site") === "cross-site")
      return res.status(403).json({error:"invalid"});
    if (req.body?.avatar != null) {
      try { req.body.avatar = await require("./cruce-avatar")(req.body.avatar); }
      catch { return res.status(400).json({error:"avatar"}); }
    }
    try { res.json(rooms.request(req.body)); }
    catch (e) {
      if (e.codeName) return res.status(400).json({error:e.codeName});
      next(e);
    }
  });
app.use(express.json({ limit: "2mb" }));
app.get("/Games/Privacy",(req,res)=>res.type("html").send(require("./games-notice")(get("settings"),req.query.lang)));
app.get(["/Games","/Games/Cruce","/Games/Blackjack","/Games/Poker","/Games/Jack"],(req,res,next)=>{
  const lobby=/^\/Games\/?$/i.test(req.path);
  const settings=get("settings");
    const escape=value=>String(value||"").replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const html=gameTemplates[lobby?"index":"play"];
  res.type("html").send(html.replace("<html ",()=>'<html data-email="'+escape(settings.email)+'" data-guest="'+(req.onyxGuest?'yes':'no')+'" '));
});
app.use(express.static(path.join(__dirname, "public"), { index: false }));
app.use(
  "/admin",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  express.static(path.join(__dirname, "admin")),
);
for (const file of ["quill.js", "quill.snow.css"])
  app.get("/vendor/" + file, (_, res) =>
    res.sendFile(path.join(__dirname, "node_modules/quill/dist", file)),
  );
app.use(webSession);
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET")
    check(
      req.get("X-Portfolio") === "cms" &&
        (!req.get("Origin") ||
          req.get("Origin") === req.protocol + "://" + req.get("host")),
      "Origine neacceptată",
      403,
    );
  next();
});
const { routes, valid, auth } = require("./security");
routes(app);
// security.routes already protects /api. Keep auth explicit for this control panel.
app.get("/api/onyx-invites",auth,(_,res)=>res.json(invites.list()));
app.post("/api/onyx-invites",auth,(req,res)=>{
  const {op,id,label,days}=req.body||{};
  if(op==="revoke"){
    if(!invites.revoke(id))return res.status(404).json({error:"Invitația nu mai este activă."});
    return res.json({ok:true});
  }
  const created=op==="issue"&&invites.issue(label,days);
  if(!created)return res.status(400).json({error:"Verifică eticheta, durata și limita de 40 de invitații."});
  res.json(created);
});
app.post("/api/logout", (req, res) =>
  req.session.destroy(() => res.json({ ok: true })),
);
app.get("/api/state", (req, res) => {
  const projects = all("SELECT * FROM projects ORDER BY ord,id").map((r) => ({
    ...JSON.parse(r.draft || r.live),
    id: r.id,
    rev: r.rev,
    published: !!r.live,
    dirty: !!r.draft,
  }));
  const views = all(
    "SELECT day,page,n FROM views WHERE day>=date('now','-29 days') ORDER BY day",
  );
  res.json({
    settings: get("settings"),
    projects,
    views,
    media: all("SELECT * FROM media ORDER BY rowid DESC"),
  });
});
app.post("/api/project", (req, res) => res.json({ id: save(req.body) }));
app.post("/api/order", (req, res) => {
  const ids = req.body.ids;
  check(
    Array.isArray(ids) &&
      ids.length === one("SELECT count(*) n FROM projects").n &&
      new Set(ids).size === ids.length,
    "Lista s-a schimbat.",
  );
  tx(() =>
    ids.forEach((id, i) =>
      check(
        run("UPDATE projects SET ord=? WHERE id=?", i, id).changes,
        "Proiect necunoscut",
      ),
    ),
  );
  res.json({ ok: true });
});
app.post("/api/unpublish", (req, res) => {
  check(
    run(
      "UPDATE projects SET draft=coalesce(draft,live),live=NULL,rev=rev+1 WHERE id=? AND rev=?",
      req.body.id,
      req.body.rev,
    ).changes,
    "Reîncarcă lista.",
    409,
  );
  res.json({ ok: true });
});
app.delete("/api/project/:id", (req, res) => {
  check(
    run(
      "DELETE FROM projects WHERE id=? AND rev=?",
      req.params.id,
      req.body.rev,
    ).changes,
    "Reîncarcă lista.",
    409,
  );
  res.json({ ok: true });
});
app.post("/api/settings", (req, res) => {
  const s = get("settings"),
    v = req.body;
  for (const k of [
    "name",
    "email",
    "intro",
    "introDE",
    "about",
    "aboutDE",
    "role",
    "roleDE",
    "skills",
    "legal",
    "privacy",
  ])
    if (k in v)
      s[k] = str(v[k], k === "legal" || k === "privacy" ? 30000 : 5000);
  if ("github" in v) s.github = link(v.github);
  if (v.photo) s.photo = image(v.photo);
  if (v.lang) s.lang = v.lang === "de" ? "de" : "en";
  if ("stats" in v) s.stats = !!v.stats;
  check(
    s.name && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(s.email),
    "Nume sau e-mail invalid.",
  );
  set("settings", s);
  res.json({ ok: true });
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 1, fields: 1 },
}).single("file");
app.post("/api/media", upload, async (req, res) => {
  check(req.file, "Selectează o imagine.");
  let buf;
  try {
    const img = sharp(req.file.buffer, { limitInputPixels: 40000000 });
    const m = await img.metadata();
    if (!["jpeg", "png", "webp", "avif", "heif"].includes(m.format))
      throw Error();
    buf = await img
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 86 })
      .toBuffer();
  } catch {
    check(
      false,
      "Imagine neacceptată. Folosește JPEG, PNG sau WebP sub 40 MP.",
    );
  }
  const file = crypto.randomUUID() + ".webp",
    label = Buffer.from(req.file.originalname, "latin1")
      .toString("utf8")
      .slice(0, 200);
  fs.writeFileSync(path.join(uploads, file), buf);
  run("INSERT INTO media VALUES(?,?)", file, label);
  res.json({ file, label });
});
app.delete("/api/media/:file", (req, res) => {
  const f = image(req.params.file);
  check(
    get("settings").photo !== f &&
      !one(
        "SELECT 1 FROM projects WHERE instr(live,?) OR instr(draft,?)",
        '"' + f + '"',
        '"' + f + '"',
      ) &&
      !one(
        "SELECT 1 FROM projects WHERE instr(live,?) OR instr(draft,?)",
        "/media/" + f,
        "/media/" + f,
      ),
    "Imaginea este folosită într-un proiect sau profil.",
    409,
  );
  run("DELETE FROM media WHERE file=?", f);
  fs.rmSync(path.join(uploads, f), { force: true });
  res.json({ ok: true });
});
app.post("/api/cv", upload, (req, res) => {
  const b = req.file?.buffer;
  check(
    b &&
      b.subarray(0, 5).toString() === "%PDF-" &&
      b.subarray(-2048).includes("%%EOF"),
    "Selectează un document PDF.",
  );
  fs.writeFileSync(path.join(root, "cv.tmp"), b);
  fs.renameSync(path.join(root, "cv.tmp"), path.join(root, "cv.pdf"));
  set("settings", { ...get("settings"), cv: true });
  res.json({ ok: true });
});
app.delete("/api/cv", (_, res) => {
  set("settings", { ...get("settings"), cv: false });
  fs.rmSync(path.join(root, "cv.pdf"), { force: true });
  res.json({ ok: true });
});
app.get("/cv.pdf", (_, res) => {
  check(get("settings").cv, "CV indisponibil", 404);
  res.set("Cache-Control", "no-store");
  res.download(path.join(root, "cv.pdf"), "Claudiu-Ghise-CV.pdf");
});
app.get("/media/:file", (req, res) => {
  const f = image(req.params.file);
  res.set("Cache-Control", "private, no-store");
  check(
    valid(req.session) ||
      get("settings").photo === f ||
      one(
        "SELECT 1 FROM projects WHERE instr(live,?) OR instr(live,?)",
        '"' + f + '"',
        "/media/" + f,
      ),
    "Imagine indisponibilă",
    404,
  );
  res.sendFile(path.join(uploads, f));
});
app.get("/preview/:id", auth, (req, res) => {
  const r = one("SELECT * FROM projects WHERE id=?", req.params.id);
  check(r, "Proiect inexistent", 404);
  res.set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
  res.send(
    render(
      get("settings"),
      req.query.lang,
      [],
      JSON.parse(r.draft || r.live),
      req.path,
    ),
  );
});
app.get(["/", "/projects/:slug", "/impressum", "/privacy"], (req, res) => {
  const s = get("settings"),
    list = all(
      "SELECT live FROM projects WHERE live IS NOT NULL ORDER BY ord,id",
    ).map((r) => JSON.parse(r.live));
  const p = list.find((v) => v.slug === req.params.slug);
  if (req.params.slug) check(p, "Project not found", 404);
  const page = p ? p.slug : "/";
  if (
    s.stats &&
    !valid(req.session) &&
    req.method === "GET" &&
    (p || req.path === "/") &&
    !/bot|crawler|spider/i.test(req.get("user-agent") || "")
  ) {
    run(
      "INSERT INTO views VALUES(date('now'),?,1) ON CONFLICT(day,page) DO UPDATE SET n=n+1",
      page,
    );
    run("DELETE FROM views WHERE day<date('now','-29 days')");
  }
  res.send(
    render(
      s,
      req.query.lang,
      list,
      p,
      req.path,
      req.path === "/" ? seo.verification(root) : "",
    ),
  );
});
app.get(
  [
    "/index.html",
    "/HTML/projects.html",
    "/HTML/impressum.html",
    "/HTML/grammar_game.html",
    "/HTML/:file",
  ],
  (req, res) => {
    const target = {
      "/index.html": "/",
      "/HTML/projects.html": "/#projects",
      "/HTML/impressum.html": "/impressum",
      "/HTML/grammar_game.html": "/artikel.html",
    }[req.path];
    if (target) return res.redirect(301, target);
    const slug = req.params.file.replace(/\.html$/, "").replaceAll("_", "-");
    check(
      one("SELECT 1 FROM projects WHERE slug=? AND live IS NOT NULL", slug),
      "Not found",
      404,
    );
    res.redirect(301, "/projects/" + slug);
  },
);
app.use((e, req, res, next) => {
  if (res.headersSent) return next(e);
  const status = e instanceof multer.MulterError ? 413 : e.status || 500;
  if (status >= 500) console.error(e.message);
  const error = e.visible
    ? e.message
    : status === 413
      ? "Fișier prea mare sau cerere prea lungă."
      : "Cererea nu a putut fi procesată.";
  if (req.path.startsWith("/api/")) res.status(status).json({ error });
  else res.status(status).type("text").send(error);
});
if (require.main === module)
  app.listen(Number(process.env.PORT || 3080), "127.0.0.1", () =>
    console.log(
      "Portfolio http://127.0.0.1:" + (process.env.PORT || 3080) + "/admin/",
    ),
  );
module.exports = app;
