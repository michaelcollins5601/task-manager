const error = document.querySelector("#error");
const retry = error.querySelector("button");
const pending = [];
let busy = false;

export async function read(path) {
  // A day can be reopened before its last edit reaches SQLite.
  const draft = pending.findLast(edit => edit.path === path && edit.method === "PUT");
  if (draft) return JSON.parse(draft.body);
  const response = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Load failed");
  return response.json();
}

export function showError(message, tryAgain) {
  error.querySelector("span").textContent = message;
  error.hidden = false;
  retry.onclick = () => {
    error.hidden = true;
    tryAgain();
  };
}

// Snapshot each edit before another click can change it. Writes are idempotent,
// so even a lost response can be retried without creating a second row.
export function save(path, data) {
  enqueue({ path, method: "PUT", body: JSON.stringify(data) });
}

export function remove(path) {
  enqueue({ path, method: "DELETE" });
}

function enqueue(edit) {
  pending.push(edit);
  if (!busy && error.hidden) flush();
}

async function flush() {
  busy = true;
  try {
    while (pending.length) {
      const { path, method, body } = pending[0];
      const response = await fetch(path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : {},
        body,
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("Save failed");
      pending.shift();
    }
  } catch {
    showError("השינויים עדיין לא נשמרו. כדאי לבדוק שהשרת המקומי פועל.", flush);
  } finally {
    busy = false;
  }
}

window.addEventListener("beforeunload", (event) => {
  if (pending.length) event.preventDefault();
});

// A bulk deletion needs a fresh confirmation if the set of tasks changed.
// Keep its dialog open until the server acknowledges the entire operation.
export async function deleteCategory(name, items) {
  if (pending.length) {
    throw new Error("יש שינויים שטרם נשמרו. יש להשלים את השמירה לפני המחיקה.");
  }
  const response = await fetch("/api/categories", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, item_ids: items.map(item => item.id) }),
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 409) {
    throw new Error("רשימת המשימות השתנתה. יש לרענן את הדף ולבדוק את הרשימה לפני המחיקה.");
  }
  if (!response.ok) throw new Error("המחיקה נכשלה. אפשר לנסות שוב.");
}

export async function renameCategory(name, newName) {
  if (pending.length) throw new Error("יש להמתין לשמירת השינויים ולנסות שוב.");
  const response = await fetch("/api/categories", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, new_name: newName }),
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 409) throw new Error("כבר קיימת קטגוריה בשם הזה.");
  if (response.status === 404) throw new Error("הקטגוריה השתנתה. יש לרענן את הדף.");
  if (!response.ok) throw new Error("שינוי השם נכשל. אפשר לנסות שוב.");
}
