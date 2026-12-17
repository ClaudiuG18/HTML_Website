try {
  document.documentElement.dataset.theme =
    localStorage.getItem("cg.theme") || "dark";
} catch {}
