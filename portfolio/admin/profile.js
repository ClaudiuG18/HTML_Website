const profileKeys = [
  "role",
  "roleDE",
  "intro",
  "introDE",
  "about",
  "aboutDE",
  "skills",
];
function parseProfile(raw) {
  const data = JSON.parse(raw);
  if (
    !data ||
    Object.keys(data).length !== profileKeys.length ||
    !profileKeys.every(
      (k) =>
        Object.hasOwn(data, k) &&
        typeof data[k] === "string" &&
        data[k].length <= 5000 &&
        (k.startsWith("about") ||
          k.startsWith("intro") ||
          !/[\r\n]/.test(data[k])),
    )
  )
    throw new Error("Structură de profil invalidă.");
  return data;
}
if (typeof module !== "undefined") module.exports = { parseProfile };

function profileTools(form) {
  form.insertAdjacentHTML(
    "beforebegin",
    `<div class="panel"><h2>Textele profilului</h2>
  <p>Exportul include textele din formular în ambele limbi și competențele. Importul devine public doar după ce apeși „Salvează modificările”.</p>
  <div class="row"><button id="exportProfile">Exportă profil</button>
  <button id="importProfile">Importă profil</button><input id="profileFile" type="file" accept=".json,application/json" hidden>
  <button id="previewDE">Previzualizează DE</button><button id="previewEN">Previzualizează EN</button></div></div>`,
  );
  const read = () =>
    Object.fromEntries(profileKeys.map((k) => [k, form.elements[k].value]));
  $("#exportProfile").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(read(), null, 2)], { type: "application/json" }),
    );
    a.download = "profil-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  const input = $("#profileFile");
  $("#importProfile").onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    if (file.size > 256 * 1024)
      return toast("Fișierul depășește 256 KB.", true);
    let data;
    try {
      data = parseProfile(await file.text());
    } catch {
      return toast(
        "Profil invalid. Verifică formatul JSON folosind un profil exportat.",
        true,
      );
    }
    if (
      !form.isConnected ||
      !confirm(
        "Înlocuiești textele DE și EN și competențele din formular? Modificările nesalvate din aceste câmpuri se vor pierde.",
      )
    )
      return;
    for (const k of profileKeys) form.elements[k].value = data[k];
    dirty = true;
    toast(
      "Profil importat în formular. Verifică ambele limbi înainte de salvare.",
    );
  };
  for (const lang of ["DE", "EN"])
    $("#preview" + lang).onclick = () => {
      const data = read(),
        key = lang === "DE" ? "DE" : "";
      dlg.innerHTML = `<div class="head"><strong>Previzualizare · ${lang}</strong><button id="dismiss">Închide</button></div>
    <article lang="${lang.toLowerCase()}" style="white-space:pre-line;overflow-wrap:anywhere"><h2>${esc(form.elements.name.value)}</h2><strong>${esc(data["role" + key])}</strong><p>${esc(data["intro" + key])}</p><h3>${key ? "Über mich" : "About me"}</h3><p>${esc(data["about" + key])}</p><strong>${key ? "Kenntnisse & Werkzeuge" : "Skills & tools"}</strong><p>${esc(data.skills)}</p></article>`;
      $("#dismiss").onclick = () => dlg.close();
      dlg.showModal();
    };
}
