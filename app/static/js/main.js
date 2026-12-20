import { setupLanguage, translatePage } from "./i18n.js";
import { read, showError } from "./api.js";
import { insertIcons } from "./icons.js";
import { setupTasks } from "./tasks.js";
import { setupJournal, dayKey } from "./journal.js";

async function start() {
  const loading = document.querySelector("#loading");
  loading.hidden = false;
  try {
    const date = new Date();
    const [items, entry, names] = await Promise.all([
      read("/api/items"), read("/api/days/" + dayKey(date)), read("/api/categories"),
    ]);
    const categories = new Set(names);
    const journal = setupJournal(items, date, entry, categories);
    const renderTasks = setupTasks(items, categories, journal);
    setupLanguage(() => {
      renderTasks();
      journal.refresh();
    });
    document.querySelector("main").hidden = false;
  } catch {
    showError("loadError", start);
  } finally {
    loading.hidden = true;
  }
}

insertIcons();
translatePage();
start();
