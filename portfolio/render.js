const { urlFor, metadata } = require("./seo");
const [mail, menu, folder, github] = require("./icons.json");
const e = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const list = (s) =>
  s
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
const tags = (s) =>
  '<div class="tags">' +
  list(s)
    .map((t) => "<span>" + e(t) + "</span>")
    .join("") +
  "</div>";
module.exports = function render(s, lang, projects, p, path, token) {
  const de = (["de", "en"].includes(lang) ? lang : s.lang) === "de",
    l = de ? "de" : "en",
    t = (en, d) => (de ? d : en);
  const field = (obj, k) => (de && obj[k + "DE"]) || obj[k],
    v = (obj, k) => e(field(obj, k));
  const home = urlFor(s, null, l),
    more = t("Projects", "Projekte"),
    about = t("About me", "Über mich"),
    cv = t("Download CV", "Lebenslauf"),
    contact = t("Contact", "Kontakt");
  const heading =
    path === "/impressum"
      ? "Impressum"
      : path === "/privacy"
        ? t("Privacy", "Datenschutz")
        : "";
  const title = p ? v(p, "title") : heading || v(s, "role");
  const link = (url, label, primary = false) =>
    url
      ? `<a class="btn ${primary ? "primary" : ""}" href="${e(url)}">${label}</a>`
      : "";
  const card = (a) => {
    let img = a.cover
        ? `<img loading="lazy" src="/media/${e(a.cover)}" alt="">`
        : "",
      style = "";
    if (a.cover === "0.webp") style = "c2";
    if (a.cover === "9.webp" && a.images.includes("6.webp")) {
      style = "c1";
      img += '<img src="/media/6.webp" alt="">';
    }
    if (!img) {
      style = "c4";
      img =
        a.slug === "grammar-game"
          ? "___ Haus<span>der die das</span>"
          : e(list(a.categories)[0] || "&lt;/&gt;");
    }
    return `<a class="card" data-cats="${e(a.categories)}" href="${e(urlFor(s, a, l))}"><div class="cover ${style}">${img}</div><div class="body">${a.featured ? "<small>" + t("Featured", "Empfohlen") + "</small>" : ""}<h3>${v(a, "title")}</h3><p>${v(a, "intro")}</p>${tags(a.tags)}</div></a>`;
  };
  function main() {
    if (heading)
      return `<section class="wrap reading"><h1>${heading}</h1><p class="plain">${e(path === "/privacy" ? s.privacy : s.legal)}</p></section>`;
    if (p) {
      const pics = [...new Set([p.cover, ...p.images].filter(Boolean))];
      return `<section class="wrap detail"><a class="crumb" href="${home}#projects">${more}</a>
 <div class="detailTop"><div><h1>${title}<b>.</b></h1><p>${v(p, "intro")}</p>${tags(p.tags)}<div class="actions">${link(p.demo, p.demo === "/artikel.html" ? t("Play", "Spielen") : t("Open demo", "Demo öffnen"), true)}${link(p.github, github + " GitHub")}</div></div>
 ${pics.length ? `<div class="gallery"><button id="enlarge" aria-label="${t("Enlarge", "Vergrößern")}"><img id="mainpic" src="/media/${e(pics[0])}" alt="${title}"></button><div class="thumbs">${pics.map((f, i) => `<button aria-pressed="${!i}"><img src="/media/${e(f)}" alt="${title} · ${i + 1}"></button>`).join("")}</div></div>` : ""}</div>
 <article class="reading">${field(p, "body")}</article><dialog><button id="close" aria-label="Close">×</button><img alt="${title}"></dialog></section>`;
    }
    const cats = [...new Set(projects.flatMap((a) => list(a.categories)))];
    return `<div class="hero"><div class="wrap"><div class="intro"><span class="hello">${t("Hello, I'm", "Hallo, ich bin")}</span>
 <h1>${e(s.name)}<b>.</b></h1><div class="role">${v(s, "role")}</div><p>${v(s, "intro")}</p>
 <div class="actions">${link("#projects", folder + t("View projects", "Projekte"), true)}${link(s.github, github + " GitHub")}${s.cv ? link("/cv.pdf", cv) : ""}</div></div>
 <div class="art"><svg viewBox="-420 -250 840 500" aria-hidden="true" id="circuit"></svg><div class="portrait"><img src="/media/${e(s.photo)}" alt="${e(s.name)}"></div></div></div></div>
 <section id="projects" class="wrap"><div class="row"><h2>${t("My projects", "Meine Projekte")}<b>.</b></h2><div class="filters"><button data-filter="" aria-pressed="true">${t("All", "Alle")}</button>${cats.map((c) => `<button data-filter="${e(c)}" aria-pressed="false">${e(c)}</button>`).join("")}</div></div><div class="grid">${projects
   .sort((a, b) => Number(b.featured) - Number(a.featured))
   .map(card)
   .join("")}</div></section>
 <section class="wrap" id="about"><h2>${about}<b>.</b></h2><div><p class="plain">${v(s, "about")}</p><h3>${t("Skills & tools", "Kenntnisse & Werkzeuge")}</h3>${tags(s.skills)}<div class="actions">${s.cv ? link("/cv.pdf", cv, true) : ""}${link("mailto:" + s.email, e(s.email))}</div></div></section>`;
  }
  return `<!doctype html><html lang="${l}"><head><link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48 64x64"><link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any"><link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${heading || path.startsWith("/preview/") ? `<title>${title} | ${e(s.name)}</title><meta name="robots" content="noindex">` : metadata(s, p, l, e, token)}<link rel="stylesheet" href="/portfolio.css"><script src="/theme.js"></script></head>
 <body id="home"><header><div class="wrap"><a href="${home}" class="logo" aria-label="${e(s.name)}"><span>&lt;</span>CG<span>/&gt;</span></a>
 <nav id="nav"><a href="${home}#home">Home</a><a href="${home}#projects">${more}</a><a href="${home}#about">${about}</a><a href="/Games?from=${l}">${t("Games", "Spiele")}</a></nav>
 <div class="actions"><a class="language" href="${e(heading || path.startsWith("/preview/") ? path + "?lang=" + t("de", "en") : urlFor(s, p, t("de", "en")))}" hreflang="${t("de", "en")}">${t("DE", "EN")}</a>
 <button id="theme" aria-label="${t("Switch theme", "Farbschema wechseln")}">☼</button>
 <a class="btn" href="mailto:${e(s.email)}" aria-label="${contact}">${mail}<span>${contact}</span></a><button id="menu" aria-label="Menu" aria-expanded="false">${menu}</button></div></div></header>
 <main>${main()}</main><footer class="wrap"><span>© ${e(s.name)}</span>${s.privacy ? link("/privacy?lang=" + l, t("Privacy", "Datenschutz")) : ""}<a href="/impressum">Impressum</a></footer>
 <script src="/app.js"></script></body></html>`;
};
