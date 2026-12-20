// Apply a saved override before first paint. In system mode the browser
// follows changes to the OS appearance through CSS color-scheme.
(() => {
  const key = "task-manager.theme";
  const root = document.documentElement;
  let theme = "system";
  try {
    const stored = localStorage.getItem(key);
    if (stored === "light" || stored === "dark") theme = stored;
  } catch {
    // Browser storage can be disabled.
  }
  root.dataset.theme = theme;

  document.addEventListener("DOMContentLoaded", () => {
    const selector = document.querySelector("#theme");
    selector.value = theme;
    selector.onchange = () => {
      root.dataset.theme = selector.value;
      try {
        localStorage.setItem(key, selector.value);
      } catch {
        // The choice still applies to the current page.
      }
    };
  });
})();
