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
    const picker = document.querySelector(".theme-picker");
    const trigger = document.querySelector("#theme");
    const options = document.querySelector("#theme-options");

    function display(value) {
      root.dataset.theme = value;
      for (const button of options.children) {
        const active = button.value === value;
        button.setAttribute("aria-pressed", active);
        if (active) trigger.replaceChildren(button.firstElementChild.cloneNode(true));
      }
    }

    function toggle(open) {
      options.hidden = !open;
      trigger.setAttribute("aria-expanded", open);
    }

    display(theme);
    trigger.onclick = () => toggle(options.hidden);
    for (const button of options.children) {
      button.onclick = () => {
        display(button.value);
        toggle(false);
        trigger.focus();
        try {
          localStorage.setItem(key, button.value);
        } catch {
          // The choice still applies to the current page.
        }
      };
    }
    picker.addEventListener("keydown", event => {
      if (event.key === "Escape" && !options.hidden) {
        toggle(false);
        trigger.focus();
      }
    });
    for (const type of ["pointerdown", "focusin"]) {
      document.addEventListener(type, event => {
        if (!options.hidden && !picker.contains(event.target)) toggle(false);
      });
    }
  });
})();
