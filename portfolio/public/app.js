const $ = (s) => document.querySelector(s);
let traces =
  '<circle r="178" opacity=".65"/><circle r="189" stroke-dasharray="2 8" opacity=".6"/>';
for (let side of [-1, 1])
  for (let i = -5; i <= 5; i++) {
    let x = 235 + (((i + 6) * 59 + (side + 1) * 23) % 166),
      y = i * 38 + (side === 1 ? 10 : 0),
      d = Math.sign(i) * (30 + Math.abs(i) * 7),
      c = i % 3 === 0;
    traces +=
      '<g transform="scale(' +
      side +
      ' 1)" opacity="' +
      (c ? 0.95 : 0.48) +
      '"><path d="M75 ' +
      (y - d) +
      "H" +
      (x - Math.abs(d) - 38) +
      " L" +
      (x - 38) +
      " " +
      y +
      "H" +
      x +
      '"/><circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="3.6" fill="' +
      (c ? "#53e4bd" : "#0a1a1b") +
      '"/></g>';
  }
if ($("#circuit")) $("#circuit").innerHTML = traces;
const all = (s) => document.querySelectorAll(s);
$("#theme").onclick = () => {
  const el = document.documentElement;
  el.dataset.theme = el.dataset.theme === "light" ? "dark" : "light";
  try {
    localStorage.setItem("cg.theme", el.dataset.theme);
  } catch {}
};
$("#menu").onclick = () =>
  $("#menu").setAttribute("aria-expanded", $("nav").classList.toggle("open"));
$("nav").onclick = () => {
  if ($("nav").classList.contains("open")) $("#menu").click();
};
all("[data-filter]").forEach(
  (b) =>
    (b.onclick = () => {
      all("[data-filter]").forEach((x) =>
        x.setAttribute("aria-pressed", x === b),
      );
      all(".card").forEach(
        (a) =>
          (a.hidden =
            !!b.dataset.filter &&
            !a.dataset.cats
              .split(",")
              .map((t) => t.trim())
              .includes(b.dataset.filter)),
      );
    }),
);
all(".thumbs button").forEach(
  (b) =>
    (b.onclick = () => {
      $("#mainpic").src = b.firstElementChild.src;
      all(".thumbs button").forEach((x) =>
        x.setAttribute("aria-pressed", x === b),
      );
    }),
);
if ($("#enlarge")) {
  $("#enlarge").onclick = () => {
    $("dialog img").src = $("#mainpic").src;
    $("dialog").showModal();
  };
  $("dialog").onclick = () => $("dialog").close();
}
const active = () => {
  const section = !$("#projects")
    ? "projects"
    : scrollY + innerHeight >= document.documentElement.scrollHeight - 3
      ? "about"
      : $("#projects").getBoundingClientRect().top < 140
        ? "projects"
        : "home";
  all("nav a").forEach((a) =>
    a.classList.toggle("active", a.hash === "#" + section),
  );
};
active();
addEventListener("scroll", active);
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) =>
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) {
        target.classList.add("appear");
        io.unobserve(target);
      }
    }),
  );
  all(".card,#about,.detail,.intro").forEach((el) => io.observe(el));
}
