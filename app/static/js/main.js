import { read, showError } from "./api.js";
import { insertIcons } from "./icons.js";
import { setupTasks } from "./tasks.js";
import { setupJournal, dayKey } from "./journal.js";

async function start() {
  const loading = document.querySelector("#loading");
  loading.hidden = false;
  try {
    const date = new Date();
    const [items, entry, categories] = await Promise.all([
      read("/api/items"), read("/api/days/" + dayKey(date)), read("/api/categories"),
    ]);
    const journal = setupJournal(items, date, entry);
    setupTasks(items, categories, journal);
    document.querySelector("main").hidden = false;
  } catch {
    showError("לא ניתן לטעון את הרשימה. כדאי לבדוק שהשרת המקומי פועל.", start);
  } finally {
    loading.hidden = true;
  }
}

insertIcons();
start();
