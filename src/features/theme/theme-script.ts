// Runs before hydration so the first paint uses the stored/system theme.
export const themeInitializationScript = `
(function () {
  var key = "portfolio-theme-preference";
  var preference = "system";
  try {
    var stored = localStorage.getItem(key);
    if (stored === "system" || stored === "light" || stored === "dark") {
      preference = stored;
    }
  } catch (e) {}
  var systemDark = false;
  try {
    if (window.matchMedia) {
      systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
    }
  } catch (e) {}
  var resolved =
    preference === "system"
      ? systemDark
        ? "dark"
        : "light"
      : preference;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute(
      "content",
      resolved === "dark" ? "#17243e" : "#f1eace",
    );
  }
})();
`;
