// Read-only import from the original CMS. Existing content is never overwritten.
const { get, one, run, tx, save, uploads } = require("./store"),
  path = require("node:path"),
  fs = require("node:fs"),
  sharp = require("sharp"),
  crypto = require("node:crypto");
async function main() {
  const [dir, images] = process.argv.slice(2);
  if (!dir || !images || !get("password"))
    throw Error("După setup execută npm run import -- <cms/data> <site/Image>");
  const json = (file) =>
    JSON.parse(
      fs.readFileSync(path.join(dir, file), "utf8").replace(/^\uFEFF/, ""),
    );
  const projects = json("projects.json"),
    pages = fs.existsSync(path.join(dir, "pages.json"))
      ? json("pages.json")
      : {};
  const files = new Map();
  async function convert(url) {
    if (!url) return "";
    try {
      const name = path.basename(
        decodeURIComponent(new URL(url, "https://local/").pathname),
      );
      if (files.has(name)) return files.get(name);
      const full = path.join(images, name);
      if (!fs.lstatSync(full).isFile()) throw Error("Not a regular file");
      const buf = await sharp(full, { limitInputPixels: 40000000 })
        .rotate()
        .resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 86 })
        .toBuffer();
      const file =
        crypto.createHash("sha256").update(buf).digest("hex") + ".webp";
      fs.writeFileSync(path.join(uploads, file), buf);
      run("INSERT OR IGNORE INTO media VALUES(?,?)", file, name);
      files.set(name, file);
      return file;
    } catch {
      console.warn("Imagine omisă:", url);
      return "";
    }
  }
  for (const v of projects) {
    const page = pages[v.id] || {},
      base = String(v.url || "").includes("/HTML/")
        ? path.basename(v.url).split(".")[0]
        : v.title;
    const slug =
      "import-" +
      String(base || v.id)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 70)
        .replace(/^-|-$/g, "") +
      "-" +
      String(v.id)
        .replace(/[^0-9a-z]/gi, "")
        .toLowerCase();
    if (one("SELECT id FROM projects WHERE slug=?", slug)) {
      console.log("Există deja", slug);
      continue;
    }
    const pics = [];
    for (const src of [v.image, ...(page.images || [])]) {
      const file = await convert(src);
      if (file) pics.push(file);
    }
    let body = page.body || "";
    for (const m of body.matchAll(/<img[^>]*\bsrc=["']([^"']+)["']/gi)) {
      const file = await convert(m[1]);
      if (file) body = body.replaceAll(m[1], "/media/" + file);
    }
    const id = tx(() =>
      save({
        slug,
        title: v.title,
        intro: v.description || "",
        images: pics,
        body,
      }),
    );
    console.log("Ciornă", id, slug);
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
