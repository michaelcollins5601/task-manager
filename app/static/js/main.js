import { read, showError } from "./api.js";
import { insertIcons } from "./icons.js";
import { setupTasks } from "./tasks.js";

async function start() {
  const loading = document.querySelector("#loading");
  loading.hidden = false;
  try {
    const items = await read("/api/items");
    setupTasks(items);
    document.querySelector("main").hidden = false;
  } catch {
    showError("לא ניתן לטעון את הרשימה. כדאי לבדוק שהשרת המקומי פועל.", start);
  } finally {
    loading.hidden = true;
  }
}

insertIcons();
start();
