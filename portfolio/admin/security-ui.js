let expiresAt = 0,
  lastSent = 0,
  active = false;
const warning = document.createElement("dialog");
document.body.append(warning);
warning.innerHTML =
  '<h2>Sesiunea expiră în <span></span> secunde</h2><p>Salvează modificările. La 8 ore de la conectare este necesară o nouă autentificare.</p><button class="primary">Continuă sesiunea</button>';
warning.oncancel = (e) => e.preventDefault();
warning.querySelector("button").onclick = async () => {
  await api("activity", {});
  warning.close();
  if (expiresAt - Date.now() <= 60000)
    toast("Limita de 8 ore este aproape. Salvează acum.", true);
};
function timed(response) {
  const left = Number(response.headers.get("X-Session-Left"));
  if (left > 0) {
    expiresAt = Date.now() + left;
    if (left > 60000) warning.close();
  }
}
for (const ev of ["pointerdown", "keydown", "input", "wheel", "touchstart"])
  document.addEventListener(
    ev,
    (e) => {
      if (e.isTrusted) active = true;
    },
    { passive: true },
  );
let busy = false;
setInterval(async () => {
  if (!expiresAt || busy || document.querySelector("#login")) return;
  const left = expiresAt - Date.now();
  if (left <= 60000 || (active && Date.now() - lastSent > 20000)) {
    busy = true;
    try {
      if (active && left > 60000) {
        active = false;
        lastSent = Date.now();
        await api("activity", {});
      } else if (
        left <= 60000 &&
        (!warning.open || left <= 0 || Date.now() - lastSent > 10000)
      ) {
        lastSent = Date.now();
        await api("session");
      }
    } catch (err) {
      if (err.status === 401 || left <= 0) {
        login();
        toast("Sesiunea a expirat.", true);
      }
    } finally {
      busy = false;
    }
  }
  if (expiresAt && expiresAt - Date.now() <= 60000) {
    warning.querySelector("span").textContent = Math.max(
      0,
      Math.ceil((expiresAt - Date.now()) / 1000),
    );
    if (!warning.open) warning.showModal();
  }
}, 1000);
async function securityPage() {
  const el = $("#view"),
    { otp } = await api("session");
  if (page !== "security") return;
  const password =
    '<label>Parola actuală<input name="password" type="password" required autocomplete="current-password"></label>';
  const code =
    '<label>Cod din aplicație<input name="code" inputmode="numeric" pattern="[0-9]{6}" required autocomplete="one-time-code"></label>';
  el.innerHTML =
    '<div class="split"><div><form id="mfa" class="panel"><h2>Autentificare în doi pași</h2><p>' +
    (otp
      ? "Activă. Ai nevoie de cod la fiecare conectare."
      : "Opțională. Poți folosi Google Authenticator sau Microsoft Authenticator.") +
    "</p>" +
    password +
    (otp ? code : "") +
    "<button>" +
    (otp ? "Dezactivează 2FA" : "Configurează 2FA") +
    '</button></form><form id="pwd" class="panel"><h2>Schimbă parola</h2>' +
    password +
    '<label>Parola nouă · minimum 14 caractere<input name="newPassword" type="password" required minlength="14" autocomplete="new-password"></label><label>Repetă parola nouă<input type="password" name="repeat" required autocomplete="new-password"></label>' +
    (otp ? code : "") +
    '<button class="primary">Schimbă parola</button></form></div><div class="panel"><h2>Sesiuni</h2><p>Deconectare după 30 de minute de inactivitate sau după 8 ore de la autentificare. Salvează ciornele înainte de deconectare.</p><button id="everywhere">Deconectează toate dispozitivele</button></div></div>';
  function bind(form, op) {
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      if (op === "password" && values.repeat !== values.newPassword)
        return toast("Parolele nu coincid.", true);
      delete values.repeat;
      form.inert = true;
      try {
        const result = await api("security", { op, ...values });
        if (op === "enroll") {
          form.innerHTML =
            '<h2>Scanează codul QR</h2><p>Adaugă un cont în aplicația de autentificare. Nu distribui cheia sau codul QR.</p><img alt="Cod QR de activare" style="max-width:100%"><p class="key" style="overflow-wrap:anywhere"></p>' +
            code +
            '<button class="primary">Confirmă activarea</button>';
          form.querySelector("img").src = result.qr;
          form.querySelector(".key").textContent = result.secret;
          bind(form, "confirm");
        } else {
          login();
          toast(
            op === "confirm"
              ? "2FA activă. Folosește următorul cod la conectare."
              : "Modificare salvată. Autentifică-te din nou.",
          );
        }
      } finally {
        form.inert = false;
      }
    };
  }
  bind($("#pwd"), "password");
  bind($("#mfa"), otp ? "disable" : "enroll");
  $("#everywhere").onclick = async () => {
    if (confirm("Închizi toate sesiunile, inclusiv aceasta?")) {
      await api("security", { op: "logoutAll" });
      login();
    }
  };
}
// Build HTML from the supported Delta formats instead of Quill HTML export.
function projectHTML(q) {
  let html = "",
    line = "",
    list = "";
  function close() {
    if (list) html += "</" + list + ">";
    list = "";
  }
  function flush(a) {
    const kind = a.list === "bullet" ? "ul" : a.list === "ordered" ? "ol" : "";
    if (kind !== list) {
      close();
      if (kind) {
        html += "<" + kind + ">";
        list = kind;
      }
    }
    const tag = kind
      ? "li"
      : a.header === 2
        ? "h2"
        : a.header === 3
          ? "h3"
          : a.blockquote
            ? "blockquote"
            : a["code-block"]
              ? "pre"
              : "p";
    html += "<" + tag + ">" + (line || "<br>") + "</" + tag + ">";
    line = "";
  }
  for (const { insert, attributes: a = {} } of q.getContents().ops) {
    if (typeof insert !== "string") {
      if (/^\/media\/[\w.-]+$/.test(insert?.image))
        line += '<img src="' + esc(insert.image) + '">';
      continue;
    }
    insert.split("\n").forEach((value, i) => {
      if (i) flush(a);
      if (!value) return;
      let text = esc(value);
      if (a.bold) text = "<strong>" + text + "</strong>";
      if (a.italic) text = "<em>" + text + "</em>";
      if (/^https?:\/\/|^mailto:/i.test(a.link))
        text = '<a href="' + esc(a.link) + '">' + text + "</a>";
      line += text;
    });
  }
  if (line) flush({});
  close();
  return html;
}
