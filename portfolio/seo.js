const fs = require("node:fs");
const path = require("node:path");
const origin = "https://www.claudiu-ghise.de";
const languages = ["en", "de"];
function pagePath(p) {
  return p ? "/projects/" + encodeURIComponent(p.slug) : "/";
}
function urlFor(s, p, lang) {
  return pagePath(p) + (lang === s.lang ? "" : "?lang=" + lang);
}
function localized(p) {
  return !p || !!(p.bodyDE || p.introDE);
}
function sitemap(s, projects) {
  const links = [null, ...projects].flatMap((p) =>
    (localized(p) ? languages : ["en"]).map(
      (lang) => "<url><loc>" + origin + urlFor(s, p, lang) + "</loc></url>",
    ),
  );
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    links.join("\n") +
    "\n</urlset>\n"
  );
}
function verification(root) {
  try {
    const value = fs
      .readFileSync(path.join(root, "google-verification.txt"), "utf8")
      .trim();
    return /^[A-Za-z0-9_-]{10,256}$/.test(value) ? value : "";
  } catch {
    return "";
  }
}
function metadata(s, p, l, escape, token) {
  const lang = localized(p) ? l : "en";
  const field = (k) => (lang === "de" && (p || s)[k + "DE"]) || (p || s)[k];
  const title = p
    ? field("title") + " | " + s.name
    : s.name + " | " + field("role");
  const description =
    field("intro") ||
    [field("title"), p?.tags, s.name].filter(Boolean).join(" · ");
  const url = origin + urlFor(s, p, lang);
  const image = origin + "/media/" + encodeURIComponent(p?.cover || s.photo);
  const person = {
    "@type": "Person",
    name: s.name,
    url: origin + "/",
    ...(s.github ? { sameAs: [s.github] } : {}),
  };
  const data = {
    "@context": "https://schema.org",
    url,
    inLanguage: lang,
    name: title,
    description,
    image,
    ...(p
      ? { "@type": "CreativeWork", author: person, keywords: p.tags }
      : {
          "@type": "ProfilePage",
          mainEntity: {
            ...person,
            image,
            knowsAbout: s.skills
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean),
          },
        }),
  };
  const html = [
    "<title>" + escape(title) + "</title>",
    '<meta name="description" content="' + escape(description) + '">',
    '<link rel="canonical" href="' + escape(url) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
  ];
  if (!p && token)
    html.push(
      '<meta name="google-site-verification" content="' + escape(token) + '">',
    );
  if (localized(p))
    for (const key of [...languages, "x-default"]) {
      const target = origin + urlFor(s, p, key === "x-default" ? s.lang : key);
      html.push(
        '<link rel="alternate" hreflang="' +
          key +
          '" href="' +
          escape(target) +
          '">',
      );
    }
  for (const [key, value] of Object.entries({
    title,
    description,
    url,
    image,
    type: p ? "article" : "website",
    locale: lang === "de" ? "de_DE" : "en_US",
    site_name: s.name,
  })) {
    html.push(
      '<meta property="og:' + key + '" content="' + escape(value) + '">',
    );
  }
  html.push(
    '<script type="application/ld+json">' +
      JSON.stringify(data).replaceAll("<", "\\u003c") +
      "</script>",
  );
  return html.join("\n");
}
module.exports = { origin, sitemap, metadata, verification, urlFor };
