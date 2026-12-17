const { DatabaseSync } = require("node:sqlite"),
  fs = require("node:fs"),
  path = require("node:path"),
  sanitize = require("sanitize-html");
process.umask(0o077);
const root = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data")),
  uploads = path.join(root, "uploads");
fs.mkdirSync(uploads, { recursive: true });
const db = new DatabaseSync(path.join(root, "portfolio.db"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS config(k TEXT PRIMARY KEY,v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY AUTOINCREMENT,slug TEXT UNIQUE,ord INTEGER,draft TEXT,live TEXT,rev INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS media(file TEXT PRIMARY KEY,label TEXT);
CREATE TABLE IF NOT EXISTS views(day TEXT,page TEXT,n INTEGER,PRIMARY KEY(day,page));
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,expires INTEGER,data TEXT);`);
const run = (q, ...p) => db.prepare(q).run(...p),
  one = (q, ...p) => db.prepare(q).get(...p),
  all = (q, ...p) => db.prepare(q).all(...p);
function get(k) {
  const r = one("SELECT v FROM config WHERE k=?", k);
  return r ? JSON.parse(r.v) : null;
}
const set = (k, v) =>
  run("INSERT OR REPLACE INTO config VALUES(?,?)", k, JSON.stringify(v));
function tx(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
if (!get("settings"))
  tx(() => {
    const init = { ...require("./seed/settings.json") };
    const priv = path.join(__dirname, "private-files");
    if (fs.existsSync(path.join(priv, "cv.pdf"))) {
      fs.copyFileSync(path.join(priv, "cv.pdf"), path.join(root, "cv.pdf"));
      init.cv = true;
    }
    if (fs.existsSync(path.join(priv, "impressum.txt")))
      init.legal = fs.readFileSync(path.join(priv, "impressum.txt"), "utf8");
    set("settings", init);
    for (const file of fs
      .readdirSync(path.join(__dirname, "seed"))
      .filter((f) => /\.(webp|jpg)$/.test(f))) {
      fs.copyFileSync(
        path.join(__dirname, "seed", file),
        path.join(uploads, file),
      );
      const project = require("./seed/projects.json").find((p) =>
        p.images.includes(file),
      );
      run(
        "INSERT INTO media VALUES(?,?)",
        file,
        project ? project.title + " · " + file : file,
      );
    }
    require("./seed/projects.json").forEach((p, i) =>
      run(
        "INSERT INTO projects(slug,ord,live) VALUES(?,?,?)",
        p.slug,
        i,
        JSON.stringify(p),
      ),
    );
  });
function check(ok, msg, status = 400) {
  if (!ok) throw Object.assign(new Error(msg), { status, visible: true });
}
function str(s, n = 500) {
  check(s == null || typeof s === "string", "Text invalid");
  s = (s || "").trim();
  check(s.length <= n, "Text prea lung (max. " + n + ")");
  return s;
}
function link(v) {
  v = str(v, 2000);
  if (v) {
    check(
      /^https?:\/\//i.test(v) && URL.canParse(v),
      "Folosește o adresă completă https://…",
    );
  }
  return v;
}
function image(file) {
  check(
    typeof file === "string" && one("SELECT 1 FROM media WHERE file=?", file),
    "Imagine inexistentă",
  );
  return file;
}
function rich(s) {
  return sanitize(str(s, 200000), {
    allowedTags: [
      "p",
      "br",
      "strong",
      "em",
      "u",
      "s",
      "h2",
      "h3",
      "ul",
      "ol",
      "li",
      "pre",
      "code",
      "blockquote",
      "img",
      "a",
      "sub",
      "sup",
    ],
    allowedAttributes: { a: ["href"], img: ["src", "alt"] },
    allowedSchemes: ["https", "http", "mailto"],
    allowProtocolRelative: false,
    exclusiveFilter: (f) =>
      f.tag === "img" &&
      (!/^\/media\/[\w.-]+$/.test(f.attribs.src) ||
        !one("SELECT 1 FROM media WHERE file=?", f.attribs.src.slice(7))),
  });
}
function project(v) {
  const p = {};
  for (const key of [
    "title",
    "titleDE",
    "intro",
    "introDE",
    "tags",
    "categories",
    "slug",
  ])
    p[key] = str(v[key], 800);
  check(
    p.title && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug) && p.slug.length <= 120,
    "Completează titlul și URL-ul simplificat.",
  );
  p.github = link(v.github);
  p.demo = v.demo === "/artikel.html" ? v.demo : link(v.demo);
  p.body = rich(v.body);
  p.bodyDE = rich(v.bodyDE);
  p.featured = !!v.featured;
  check(Array.isArray(v.images) && v.images.length <= 40, "Maximum 40 imagini");
  p.images = [...new Set(v.images.map(image))];
  p.cover = v.cover ? image(v.cover) : p.images[0] || "";
  return p;
}
function save(v) {
  const p = project(v),
    id = Number(v.id || 0),
    publish = v.action === "publish";
  check(
    !one("SELECT 1 FROM projects WHERE slug=? AND id<>?", p.slug, id),
    "Acest URL există deja.",
  );
  const json = JSON.stringify(p);
  if (!id)
    return Number(
      run(
        "INSERT INTO projects(slug,ord,draft,live) VALUES(?,(SELECT COALESCE(MAX(ord),0)+1 FROM projects),?,?)",
        p.slug,
        publish ? null : json,
        publish ? json : null,
      ).lastInsertRowid,
    );
  const old = one("SELECT * FROM projects WHERE id=?", id);
  check(
    old && v.rev === old.rev,
    "Versiune schimbată. Reîncarcă pagina înainte de a edita.",
    409,
  );
  check(old.slug === p.slug, "Adresa unui proiect salvat rămâne fixă.");
  run(
    "UPDATE projects SET draft=?,live=?,rev=rev+1 WHERE id=?",
    publish ? null : json,
    publish ? json : old.live,
    id,
  );
  return id;
}
module.exports = {
  root,
  uploads,
  db,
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
  project,
  save,
  rich,
};
