(function () {
  try {
    var pref = localStorage.getItem("qb-theme") || "system";
    var isDark =
      pref === "dark" ||
      (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (isDark) document.documentElement.dataset.theme = "dark";
  } catch (e) {}
})();
