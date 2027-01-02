const $ = (s) => document.querySelector(s),
  root = $("#root"),
  dlg = $("#library");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
let state,
  page = "dashboard",
  dirty = false,
  timer,
  uploads = 0;
const brand =
  '<div class="brand"><b>&lt;</b>CG<b>/&gt;</b><span>Studio</span></div>';
function toast(msg, error = false) {
  clearTimeout(timer);
  const el = $("#toast");
  el.hidden = false;
  el.textContent = msg;
  el.className = error ? "err" : "";
  timer = setTimeout(() => (el.hidden = true), 4500);
}
function handle(err) {
  if (err.status === 401 && !$("#login")) login();
  toast(err.message, true);
}
window.addEventListener("unhandledrejection", (e) => {
  e.preventDefault();
  handle(e.reason);
});
window.addEventListener("beforeunload", (e) => {
  if (dirty || uploads) {
    e.preventDefault();
    e.returnValue = true;
  }
});
async function api(url, body, method) {
  const file = body instanceof FormData;
  const r = await fetch("/api/" + url, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "X-Portfolio": "cms",
      ...(!file && body ? { "Content-Type": "application/json" } : {}),
    },
    body: file ? body : JSON.stringify(body),
  });
  timed(r);
  const data = await r
    .json()
    .catch(() => ({ error: "Verifică serverul și limita de upload." }));
  if (!r.ok) throw Object.assign(Error(data.error), { status: r.status });
  return data;
}
async function refresh() {
  state = await api("state");
}
function login() {
  expiresAt = 0;
  warning.close();
  dirty = false;
  state = null;
  root.onclick = null;
  dlg.replaceChildren();
  page = "login";
  dlg.close();
  root.innerHTML = `<form id="login" class="panel">${brand}<h1>Autentificare</h1><p>Administrarea portofoliului</p><label>Utilizator<input name="username" value="admin" required autocomplete="username"></label><label>Parolă<input type="password" name="password" required autocomplete="current-password"></label><label>Cod 2FA · doar dacă ai activat opțiunea<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}"></label><button class="primary">Conectare</button></form>`;
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    await api("login", Object.fromEntries(new FormData(e.target)));
    await refresh();
    go("dashboard", true);
  };
}
const pages = {
  invites: ["Invitații ONYX", "M3 5h18v14H3z M3 5l9 8 9-8"],
  dashboard: ["Panou", "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"],
  projects: ["Proiecte", "M2 5h8l2 3h10v12H2z"],
  media: ["Imagini", "M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5 M15 7h1v1h-1z"],
  about: [
    "Despre mine",
    "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0",
  ],
  security: ["Securitate", "M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 12l3 3 5-6"],
  settings: ["Setări", "M3 7h8m4 0h6M3 17h3m4 0h11 M11 5h4v4h-4z M6 15h4v4H6z"],
};
const action = (text, id, css = "") =>
  `<button type="button" class="${css}" data-action="${id}">${text}</button>`;
function allow() {
  return !uploads && (!dirty || confirm("Renunți la modificările nesalvate?"));
}
function shell(tab, title, tools = "") {
  page = tab;
  dirty = false;
  root.innerHTML = `<aside>${brand}${Object.entries(pages)
    .map(([k, [name, path]]) =>
      action(
        `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>${name}`,
        k,
        k === tab ? "current" : "",
      ),
    )
    .join("")}
 <a class="button end" href="/" target="_blank" rel="noopener">Vezi site-ul</a>${action("Deconectare", "logout")}</aside><section><div class="head"><h1>${title}</h1>${tools}</div><div id="view"></div></section>`;
  root.onclick = async (ev) => {
    const id = ev.target.closest("[data-action]")?.dataset.action;
    if (!id) return;
    if (id === "logout" && allow()) {
      await api("logout", {});
      dirty = false;
      login();
    }
    if (Object.hasOwn(pages, id)) go(id);
    if (id === "new" && allow()) edit();
  };
  scrollTo(0, 0);
}
const img = (file, cls = "") =>
  file
    ? `<img class="${cls}" src="/media/${esc(file)}" alt="">`
    : '<div class="empty">&lt;/&gt;</div>';
const field = (key, label, value = "", kind = "text", extra = "") =>
  `<label>${label}${kind === "area" ? `<textarea name="${key}" ${extra}>${esc(value)}</textarea>` : `<input type="${kind}" name="${key}" value="${esc(value)}" ${extra}>`}</label>`;
const check = (key, label, value) =>
  `<label><input type="checkbox" name="${key}" ${value ? "checked" : ""}>${label}</label>`;
function go(tab, force = false) {
  if (!force && !allow()) return;
  shell(
    tab,
    tab === "dashboard" ? "Privire de ansamblu" : pages[tab][0],
    ["dashboard", "projects"].includes(tab)
      ? action("＋ Proiect nou", "new", "primary")
      : "",
  );
  if (tab === "dashboard") dashboard();
  if (tab === "invites") invitePanel();
  if (tab === "projects") projectList();
  if (tab === "media") library();
  if (tab === "security") securityPage();
  if (tab === "settings" || tab === "about") settings(tab === "about");
}
function dashboard() {
  const { projects, views, media } = state;
  const totals = {},
    days = Array.from({ length: 30 }, (_, i) =>
      new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10),
    );
  for (const v of views) totals[v.day] = (totals[v.day] || 0) + v.n;
  const max = Math.max(1, ...Object.values(totals));
  const ranking = projects
    .map((p) => [
      p.title,
      views.filter((v) => v.page === p.slug).reduce((a, v) => a + v.n, 0),
    ])
    .sort((a, b) => b[1] - a[1]);
  $("#view").innerHTML = `<div class="metrics">${[
    ["Proiecte publicate", projects.filter((p) => p.published).length],
    ["Ciorne", projects.filter((p) => p.dirty).length],
    ["Imagini", media.length],
  ]
    .map(
      ([k, n]) =>
        `<div class="panel"><span class="hint">${k}</span><strong>${n}</strong></div>`,
    )
    .join("")}</div>
 <div class="split"><div class="panel"><h2>Afișări în ultimele 30 de zile</h2><strong>${Object.values(totals).reduce((a, b) => a + b, 0)}</strong><div class="graph">${days.map((day) => `<i title="${day} · ${totals[day] || 0}" style="height:${((totals[day] || 0) * 100) / max}%"></i>`).join("")}</div><div class="row hint"><span>${days[0]}</span><span>Azi · ${totals[days.at(-1)] || 0}</span></div><p class="hint">${state.settings.stats ? "Se numără afișările, inclusiv reîncărcările, fără identificarea vizitatorilor." : "Contorizarea este oprită."}</p></div>
 <div class="panel"><h2>Afișări pe proiect</h2>${ranking
   .slice(0, 5)
   .map(
     ([name, n]) =>
       `<div class="item"><span class="grow">${esc(name)}</span><b class="accent">${n}</b></div>`,
   )
   .join("")}</div></div>
 <div class="panel"><div class="row"><h2>Proiectele mele</h2>${action("Toate proiectele", "projects")}</div><div id="list"></div></div>`;
  rows(true);
}
function projectList() {
  $("#view").innerHTML =
    '<div class="panel"><p>Mută proiectele prin tragere sau cu butoanele de ordine. Proiectele recomandate apar primele pe site.</p><div id="list"></div></div>';
  rows();
}
function drag(el, i, move) {
  el.draggable = true;
  el.ondragstart = (e) => e.dataTransfer.setData("text/plain", String(i));
  el.ondragover = (e) => e.preventDefault();
  el.ondrop = (e) => {
    e.preventDefault();
    const n = e.dataTransfer.getData("text/plain");
    if (/^\d+$/.test(n)) move(Number(n), i);
  };
}
function reorder(arr, a, b) {
  if (b < 0 || b >= arr.length || a < 0 || a >= arr.length) return;
  arr.splice(b, 0, arr.splice(a, 1)[0]);
}
function arrows(i, n) {
  return `<button type="button" class="tiny" title="Mută mai sus" ${i ? "" : "disabled"} data-do="up">↑</button><button type="button" class="tiny" title="Mută mai jos" ${i === n - 1 ? "disabled" : ""} data-do="down">↓</button>`;
}
function rows(short = false) {
  const projects = state.projects;
  $("#list").innerHTML = projects.length ? "" : "<p>Adaugă primul proiect.</p>";
  async function move(a, b) {
    const ids = projects.map((p) => p.id);
    reorder(ids, a, b);
    await api("order", { ids });
    await refresh();
    rows();
    toast("Ordine salvată");
  }
  projects.slice(0, short ? 5 : projects.length).forEach((p, i) => {
    const el = document.createElement("div");
    el.className = "item";
    el.innerHTML = `${img(p.cover)}<div class="grow"><h3>${p.featured ? "★ " : ""}${esc(p.title)}</h3><span class="hint">${esc(p.categories)}</span></div><span class="badge ${p.dirty ? "draft" : ""}">${p.dirty ? (p.published ? "Modificări nepublicate" : "Ciornă") : "Publicat"}</span><div class="tools">${short ? "" : arrows(i, projects.length)}<a class="button" href="/preview/${p.id}" target="_blank" rel="noopener">Preview</a><button data-do="edit">Editează</button>${short ? "" : (p.published ? '<button data-do="hide">Retrage</button>' : "") + '<button class="danger" data-do="delete">Șterge</button>'}</div>`;
    if (!short) drag(el, i, move);
    el.onclick = async (ev) => {
      const cmd = ev.target.dataset.do;
      if (cmd === "up" || cmd === "down")
        return move(i, i + (cmd === "up" ? -1 : 1));
      if (cmd === "edit") return edit(p);
      if (
        ["hide", "delete"].includes(cmd) &&
        confirm(
          (cmd === "delete"
            ? "Ștergi definitiv proiectul "
            : "Retragi de pe site proiectul ") +
            p.title +
            "?",
        )
      ) {
        await api(
          cmd === "delete" ? "project/" + p.id : "unpublish",
          { id: p.id, rev: p.rev },
          cmd === "delete" ? "DELETE" : "POST",
        );
        await refresh();
        projectList();
      }
    };
    $("#list").append(el);
  });
}
function drop(target, done) {
  target.innerHTML =
    '<label class="drop">＋ Adaugă fotografii<br><span class="hint">Trage aici sau selectează mai multe. JPG, PNG, WebP · 12 MB / fișier</span><input type="file" multiple accept="image/jpeg,image/png,image/webp" hidden></label><p class="hint" role="status"></p>';
  const label = target.querySelector("label"),
    input = target.querySelector("input"),
    status = target.querySelector("p");
  async function send(files) {
    if (!files.length || input.disabled) return;
    input.disabled = true;
    uploads++;
    let errors = [];
    try {
      for (const [i, f] of [...files].entries()) {
        status.textContent = `Se încarcă ${i + 1} din ${files.length}…`;
        try {
          const data = new FormData();
          data.append("file", f);
          const m = await api("media", data);
          state.media.unshift(m);
          done(m.file);
        } catch (e) {
          errors.push(f.name + " — " + e.message);
        }
      }
    } finally {
      uploads--;
      input.disabled = false;
      input.value = "";
      status.textContent = errors.join(" · ") || "Imagini încărcate.";
    }
  }
  input.onchange = () => send(input.files);
  label.ondragover = (e) => {
    e.preventDefault();
    label.classList.add("over");
  };
  label.ondragleave = () => label.classList.remove("over");
  label.ondrop = (e) => {
    e.preventDefault();
    label.classList.remove("over");
    send(e.dataTransfer.files);
  };
}
function library(pick) {
  const el = pick ? dlg : $("#view");
  el.innerHTML = `<div class="row"><h2>Biblioteca de imagini</h2>${pick ? '<button type="button" id="dismiss">Închide</button>' : ""}</div><div class="upload"></div><label>Caută după nume<input type="search"></label><div class="tiles"></div>`;
  if (pick) {
    dlg.showModal();
    $("#dismiss").onclick = () => dlg.close();
  }
  const search = el.querySelector("[type=search]");
  function display() {
    const tiles = el.querySelector(".tiles");
    tiles.replaceChildren();
    state.media
      .filter((m) => m.label.toLowerCase().includes(search.value.toLowerCase()))
      .forEach((m) => {
        const tile = document.createElement("div");
        tile.className = "tile";
        tile.innerHTML =
          img(m.file) +
          `<span class="hint" title="${esc(m.label)}">${esc(m.label)}</span>${pick ? '<button type="button">Alege</button>' : '<button class="danger">Șterge</button>'}`;
        tile.querySelector("button").onclick = async () => {
          if (pick) {
            dlg.close();
            pick(m.file);
          } else if (confirm("Ștergi imaginea " + m.label + "?")) {
            await api("media/" + m.file, {}, "DELETE");
            state.media = state.media.filter((x) => x !== m);
            display();
          }
        };
        tiles.append(tile);
      });
  }
  drop(el.querySelector(".upload"), () => {
    search.value = "";
    display();
  });
  search.oninput = display;
  display();
}

function edit(p = { images: [] }) {
  shell(
    "projects",
    p.id ? "Editează proiectul" : "Proiect nou",
    action("Înapoi la proiecte", "projects"),
  );
  const images = [...p.images];
  let cover = p.cover || "";
  const f = (k, label, type, more) => field(k, label, p[k], type, more);
  $("#view").innerHTML =
    `<form id="edit"><div class="split"><div><div class="panel"><h2>Detalii</h2>${f("title", "Titlu (EN)", "text", 'required maxlength="150"')}${f("slug", "Adresă · /projects/", "text", p.id ? "readonly" : 'required maxlength="120" pattern="[a-z0-9]+(-[a-z0-9]+)*"')}${f("intro", "Rezumat (EN)", "area", 'maxlength="800"')}<div class="fields">${f("categories", "Categorii · IoT, Web")}${f("tags", "Tehnologii · C#, .NET")}</div>${f("github", "GitHub", "url")}${f("demo", "Demo · URL complet sau /artikel.html")}${check("featured", "Recomandat pe prima pagină", p.featured)}</div>
 <div class="panel"><h2>Descriere în engleză</h2><div id="body"></div><h2>Traducere în germană</h2><p class="hint">Câmpurile lăsate libere preiau textul în engleză.</p>${f("titleDE", "Titlu (DE)")}${f("introDE", "Rezumat (DE)", "area")}<div id="bodyDE"></div></div></div>
 <div><div class="panel"><h2>Copertă</h2><div id="cover"></div><button type="button" id="chooseCover">Alege coperta</button></div><div class="panel"><h2>Galerie</h2><div id="drop"></div><button type="button" id="pick">Alege din bibliotecă</button><div id="gallery" class="tiles"></div><p class="hint">Prima fotografie devine copertă automat. Trage imaginile pentru a le reordona.</p></div></div></div>
 <div class="save tools"><button type="submit" value="draft">Salvează ciorna</button><button type="submit" value="preview">Preview</button><button class="primary" type="submit" value="publish">Publică</button></div></form>`;
  const form = $("#edit");
  form.oninput = () => (dirty = true);
  if (!p.id)
    form.elements.title.oninput = () =>
      (form.elements.slug.value = form.elements.title.value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 120));
  const editors = {};
  for (const k of ["body", "bodyDE"]) {
    const q = new Quill("#" + k, {
      theme: "snow",
      formats: [
        "header",
        "bold",
        "italic",
        "list",
        "code-block",
        "blockquote",
        "link",
        "image",
      ],
      modules: {
        toolbar: {
          container: [
            [{ header: [2, 3, false] }],
            ["bold", "italic", "blockquote", "code-block"],
            [{ list: "ordered" }, { list: "bullet" }],
            ["link", "image", "clean"],
          ],
          handlers: {
            image() {
              const range = this.quill.getSelection(true);
              library((file) =>
                this.quill.insertEmbed(range.index, "image", "/media/" + file),
              );
            },
          },
        },
        uploader: {
          handler() {
            toast("Folosește biblioteca pentru a introduce imagini.");
          },
        },
      },
    });
    q.clipboard.dangerouslyPasteHTML(p[k] || "");
    q.on("text-change", () => (dirty = true));
    editors[k] = q;
  }
  function paint() {
    $("#cover").innerHTML = cover
      ? img(cover, "photo")
      : "<p>Nicio copertă aleasă</p>";
    $("#gallery").replaceChildren();
    const move = (a, b) => {
      reorder(images, a, b);
      dirty = true;
      paint();
    };
    images.forEach((file, i) => {
      const el = document.createElement("div");
      el.className = "tile" + (cover === file ? " selected" : "");
      el.innerHTML =
        img(file) +
        arrows(i, images.length) +
        `<button type="button" data-do="remove" title="Elimină din galerie">×</button><button type="button" data-do="cover">${cover === file ? "✓ Copertă" : "Copertă"}</button>`;
      drag(el, i, move);
      el.onclick = (ev) => {
        const key = ev.target.dataset.do;
        if (!key) return;
        if (key === "up" || key === "down")
          return move(i, i + (key === "up" ? -1 : 1));
        if (key === "remove") {
          images.splice(i, 1);
          if (cover === file) cover = images[0] || "";
        }
        if (key === "cover") cover = file;
        dirty = true;
        paint();
      };
      $("#gallery").append(el);
    });
  }
  const add = (file) => {
    if (!images.includes(file)) images.push(file);
    cover ||= file;
    dirty = true;
    paint();
  };
  drop($("#drop"), add);
  $("#pick").onclick = () => library(add);
  $("#chooseCover").onclick = () =>
    library((file) => {
      cover = file;
      add(file);
    });
  paint();
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (uploads) return toast("Așteaptă terminarea încărcării.", true);
    const mode = ev.submitter?.value || "draft";
    const data = {
      ...Object.fromEntries(new FormData(form)),
      id: p.id,
      rev: p.rev,
      cover,
      images,
      featured: form.elements.featured.checked,
      action: mode,
    };
    for (const [k, q] of Object.entries(editors))
      data[k] =
        q.getText().trim() || q.root.querySelector("img") ? projectHTML(q) : "";
    const preview =
      mode === "preview" ? window.open("about:blank", "_blank") : null;
    form.inert = true;
    try {
      const { id } = await api("project", data);
      dirty = false;
      await refresh();
      if (mode === "publish") {
        go("projects", true);
        toast("Proiect publicat.");
      } else {
        p = state.projects.find((x) => x.id === id);
        form.elements.slug.readOnly = true;
        form.elements.title.oninput = null;
        if (preview) preview.location = "/preview/" + id;
        if (mode === "preview" && !preview) {
          const a = document.createElement("a");
          a.href = "/preview/" + id;
          a.target = "_blank";
          a.textContent = "Deschide preview";
          form.querySelector(".save").prepend(a);
        }
        toast("Ciornă salvată.");
      }
    } catch (err) {
      preview?.close();
      throw err;
    } finally {
      form.inert = false;
    }
  };
}
function settings(about) {
  const s = state.settings;
  let photo = s.photo;
  const f = (k, label, type, extra) => field(k, label, s[k], type, extra);
  $("#view").innerHTML =
    `<form id="prefs"><div class="panel">${about ? `<h2>Profil</h2><div id="photo">${img(photo, "photo")}</div><button type="button" id="choose">Schimbă fotografia</button>${f("name", "Nume", "text", "required")}${f("skills", "Competențe și instrumente, separate prin virgulă")}<div class="fields">${["", "DE"].map((x) => `<div><h2>${x || "EN"}</h2>${f("role" + x, "Specializare")}${f("intro" + x, "Prezentare scurtă", "area")}${f("about" + x, "Despre mine", "area", 'rows="10"')}</div>`).join("")}</div>` : `<h2>Site și contact</h2>${f("email", "E-mail public", "email", "required")}${f("github", "GitHub", "url")}<label>Limba implicită<select name="lang"><option value="en">English</option><option value="de" ${s.lang === "de" ? "selected" : ""}>Deutsch</option></select></label>${check("stats", "Numără afișările pe pagină", s.stats)}${f("legal", "Impressum", "area", 'rows="9"')}${f("privacy", "Text pentru pagina de confidențialitate (opțional)", "area", 'rows="6"')}`}<button class="primary">Salvează modificările</button></div></form>${about ? '<div class="panel" id="cv"></div>' : ""}`;
  const form = $("#prefs");
  form.oninput = () => (dirty = true);
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (about) data.photo = photo;
    else data.stats = form.elements.stats.checked;
    await api("settings", data);
    await refresh();
    dirty = false;
    toast("Modificările sunt vizibile pe site.");
  };
  if (!about) return;
  profileTools(form);
  $("#choose").onclick = () =>
    library((file) => {
      photo = file;
      $("#photo").innerHTML = img(photo, "photo");
      dirty = true;
    });
  function cv() {
    $("#cv").innerHTML =
      `<h2>CV public</h2><p>Documentul poate fi descărcat de orice vizitator al site-ului.</p>${state.settings.cv ? '<a class="button" href="/cv.pdf">Descarcă PDF</a> <button class="danger" id="removeCV">Retrage CV-ul</button>' : ""}<label class="drop">${state.settings.cv ? "Înlocuiește" : "Încarcă"} documentul PDF<input id="pdf" type="file" accept="application/pdf" hidden></label>`;
    if ($("#removeCV"))
      $("#removeCV").onclick = async () => {
        if (confirm("Elimini CV-ul de pe site?")) {
          await api("cv", {}, "DELETE");
          await refresh();
          cv();
        }
      };
    $("#pdf").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file || !confirm("Publici documentul " + file.name + "?")) return;
      const data = new FormData();
      data.append("file", file);
      await api("cv", data);
      await refresh();
      cv();
      toast("CV publicat.");
    };
  }
  cv();
}
refresh()
  .then(() => go("dashboard", true))
  .catch((e) => {
    login();
    if (e.status !== 401) handle(e);
  });

async function invitePanel() {
  const view = $("#view");
  view.innerHTML = `<form class="panel">
    <h2>Invită un prieten adult</h2>
    <p>Un singur browser pentru toate cele patru jocuri. Durata începe la emitere. Trimite separat codul camerei. Limita totală rămâne de 10 camere.</p>
    <label>Pseudonim pentru evidența ta<input name="alias" maxlength="32" required autocomplete="off" placeholder="Ex. Prieten 1"></label>
    <label>Valabilitate<select name="days"><option value="1">24 de ore</option><option value="7" selected>7 zile</option><option value="30">30 de zile</option></select></label>
    <label>Domeniul linkului<select name="domain"><option value="">${esc(location.host)}</option><option value="https://games.claudiu-ghise.de">games.claudiu-ghise.de (doar după configurare)</option></select></label>
    <button class="primary">Generează invitație</button>
    </form><div id="issued" aria-live="polite"></div><div class="panel" id="invites"></div>`;
  const form = view.querySelector("form"), output = view.querySelector("#issued");
  const list = view.querySelector("#invites");
  const date = t => new Date(t).toLocaleString("ro-RO");
  let version = 0;
  async function refreshList() {
    const current = ++version;
    const rows = await api("onyx-invites");
    if (current !== version || !view.isConnected) return;
    list.innerHTML = `<h2>Invitații valabile · ${rows.length}/40</h2>` +
      rows.map(r => `<div class="row"><strong>${esc(r.label)}</strong>
        <span>${r.used ? "Activată la " + date(r.used) : "Neutilizată"} · Expiră la ${date(r.expires)}</span>
        <button data-revoke="${r.id}">Revocă</button></div>`).join("");
  }
  form.onsubmit = async e => {
    e.preventDefault();
    const button = form.querySelector("button");
    const data = new FormData(form);
    const origin = data.get("domain") || location.origin;
    button.disabled = true;
    try {
      const result = await api("onyx-invites", {op:"issue",label:data.get("alias").trim(),days:Number(data.get("days"))});
      if (!view.isConnected) return;
      output.dataset.id = result.id;
      output.innerHTML = `<div class="panel"><h2>${esc(data.get("alias"))}</h2>
        <p>Expiră la ${date(result.expires)}. Copiază acum linkul sau codul. După închidere nu mai poți recupera codul.</p>
        <label>Link privat<input readonly value="${esc(origin)}/Games#invite=${esc(result.code)}"></label><button>Copiează linkul</button>
        <label>Cod personal<input readonly value="${esc(result.code)}"></label><button>Copiează codul</button>
        <button id="dismissInvite">Închide</button></div>`;
      output.querySelectorAll("label + button").forEach(b => b.onclick = async () => {
        const input = b.previousElementSibling.querySelector("input");
        try { await navigator.clipboard.writeText(input.value); toast("Copiat"); }
        catch { input.focus(); input.select(); toast("Copiază manual textul selectat."); }
      });
      output.querySelector("#dismissInvite").onclick = () => output.replaceChildren();
      form.elements.alias.value = "";
      await refreshList();
    } finally { button.disabled = false; }
  };
  list.onclick = async e => {
    const id = e.target.dataset.revoke;
    if (!id || !confirm("Revoci invitația și închizi accesul acestui prieten?")) return;
    await api("onyx-invites", {op:"revoke",id:Number(id)});
    if (output.dataset.id === id) output.replaceChildren();
    await refreshList();
  };
  await refreshList();
}
