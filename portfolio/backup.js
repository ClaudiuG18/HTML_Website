const fs = require("node:fs"),
  path = require("node:path"),
  { DatabaseSync } = require("node:sqlite");
process.umask(0o077);
const root = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const daily = process.argv[2] === "--daily",
  now = new Date(),
  date = now.toISOString().slice(0, 10);
const parent = path.join(root, "backups", "daily");
const target = daily
  ? path.join(parent, date)
  : path.resolve(
      process.argv[2] ||
        path.join(root, "backups", now.toISOString().replaceAll(":", "-")),
    );
if (daily && fs.existsSync(path.join(target, ".cg-daily"))) {
  console.log("Există deja copia zilei.");
  process.exit(0);
}
if (
  fs.existsSync(target) ||
  target.startsWith(path.join(root, "uploads") + path.sep)
)
  throw Error("Destinație invalidă sau ocupată");
fs.mkdirSync(path.dirname(target), { recursive: true });
const tmp = fs.mkdtempSync(path.join(path.dirname(target), ".cg-tmp-"));
try {
  const source = new DatabaseSync(path.join(root, "portfolio.db"), {
    readOnly: true,
  });
  source.exec("PRAGMA busy_timeout=5000");
  source.prepare("VACUUM INTO ?").run(path.join(tmp, "portfolio.db"));
  source.close();
  const copy = new DatabaseSync(path.join(tmp, "portfolio.db"));
  copy.exec("PRAGMA secure_delete=ON; DELETE FROM sessions");
  if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
    throw Error("SQLite integrity check failed");
  const config = JSON.parse(
    copy.prepare("SELECT v FROM config WHERE k='settings'").get().v,
  );
  fs.mkdirSync(path.join(tmp, "uploads"));
  function save(file) {
    const f = path.join(root, file);
    if (!fs.lstatSync(f).isFile()) throw Error("Fișier invalid");
    fs.copyFileSync(f, path.join(tmp, file));
    if (fs.statSync(f).size !== fs.statSync(path.join(tmp, file)).size)
      throw Error("Transfer incomplet");
  }
  for (const { file } of copy.prepare("SELECT file FROM media").all()) {
    if (!/^[a-zA-Z0-9_-]+\.(jpg|webp)$/.test(file)) throw Error("Nume invalid");
    save(path.join("uploads", file));
  }
  if (config.cv) save("cv.pdf");
  copy.close();
  if (daily) fs.writeFileSync(path.join(tmp, ".cg-daily"), "cg-v2 " + date);
  fs.renameSync(tmp, target);
} catch (err) {
  fs.rmSync(tmp, { recursive: true, force: true });
  throw err;
}
console.log("Backup: " + target);
if (daily) {
  const oldest = new Date(now.getTime() - 13 * 86400000)
    .toISOString()
    .slice(0, 10);
  for (const entry of fs.readdirSync(parent, { withFileTypes: true })) {
    const n = entry.name,
      dir = path.join(parent, n),
      marker = path.join(dir, ".cg-daily");
    if (
      entry.isDirectory() &&
      /^\d{4}-\d{2}-\d{2}$/.test(n) &&
      n < oldest &&
      fs.existsSync(marker) &&
      fs.readFileSync(marker, "utf8") === "cg-v2 " + n
    )
      fs.rmSync(dir, { recursive: true });
  }
}
